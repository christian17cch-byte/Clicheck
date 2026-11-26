import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Archive, ArchiveRestore, ArrowLeft, ClipboardPlus, MoreVertical, Plus, RefreshCw, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { clichesQuery, errorMessage, eventsQuery, jobQuery, productionsQuery, type ClicheOverview } from "@/lib/queries";
import { EVENT_LABELS, formatMeters, retireReasonLabel } from "@/lib/cliche";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader, Panel } from "@/components/app/page";
import { ColorChip, LifeBar, PercentText, StatusBadge } from "@/components/app/cliche-ui";
import { RetireDialog, type ClicheLite } from "@/components/app/cliche-actions";
import { AddColorsDialog } from "@/components/app/new-job-dialog";

export const Route = createFileRoute("/_authenticated/_app/trabajos/$jobId")({
  head: () => ({
    meta: [
      { title: "Trabajo — Clicheck" },
      { name: "description", content: "Clichés, producciones e historial de un trabajo." },
      { property: "og:title", content: "Trabajo — Clicheck" },
      { property: "og:description", content: "Clichés, producciones e historial de un trabajo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JobDetail,
  notFoundComponent: () => (
    <EmptyState title="Trabajo no encontrado" action={<Link to="/trabajos" className="text-primary hover:underline">Volver a trabajos</Link>} />
  ),
});

function toLite(c: ClicheOverview): ClicheLite {
  return {
    id: c.id!,
    code: c.code!,
    color_name: c.color_name!,
    color_type: c.color_type!,
    accumulated_meters: c.accumulated_meters!,
    life_meters: c.life_meters!,
  };
}

function JobDetail() {
  const { jobId } = Route.useParams();
  const me = useMe();
  const cid = me.company.id;
  const qc = useQueryClient();
  const { data: job } = useSuspenseQuery(jobQuery(cid, jobId));
  const { data: cliches } = useSuspenseQuery(clichesQuery(cid, { jobId }));
  const { data: productions } = useSuspenseQuery(productionsQuery(cid, { jobId, limit: 30 }));
  const { data: events } = useSuspenseQuery(eventsQuery(cid, { jobId, limit: 40 }));
  const [addOpen, setAddOpen] = useState(false);
  const [action, setAction] = useState<{ mode: "retire" | "replace"; cliche: ClicheLite; reason?: string } | null>(null);

  const toggleActive = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("jobs").update({ active: !job!.active }).eq("id", jobId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success(job!.active ? "Trabajo archivado" : "Trabajo reactivado");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (!job) throw notFound();

  const active = cliches.filter((c) => c.status === "active");
  const retired = cliches.filter((c) => c.status === "retired");
  const totalValid = productions.filter((p) => p.status === "valid").reduce((a, p) => a + p.meters, 0);

  return (
    <div className="animate-rise">
      <Link to="/trabajos" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Trabajos
      </Link>
      <PageHeader
        eyebrow={job.active ? "Trabajo activo" : "Trabajo archivado"}
        title={<span className="num">{job.job_number}</span>}
        description={[job.client_name, job.description].filter(Boolean).join(" · ") || undefined}
        actions={
          <>
            <Button variant="outline" onClick={() => toggleActive.mutate()} disabled={toggleActive.isPending}>
              {job.active ? <Archive /> : <ArchiveRestore />}
              {job.active ? "Archivar" : "Reactivar"}
            </Button>
            <Button variant="outline" onClick={() => setAddOpen(true)}>
              <Plus />
              Añadir color
            </Button>
            <Button asChild>
              <Link to="/produccion" search={{ job: job.job_number }}>
                <ClipboardPlus />
                Registrar producción
              </Link>
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-3 text-sm">
        <div className="rounded-lg border bg-card p-3 shadow-card">
          <div className="eyebrow">Clichés activos</div>
          <div className="num mt-1 text-xl font-semibold">{active.length}</div>
        </div>
        <div className="rounded-lg border bg-card p-3 shadow-card">
          <div className="eyebrow">Retirados</div>
          <div className="num mt-1 text-xl font-semibold">{retired.length}</div>
        </div>
        <div className="rounded-lg border bg-card p-3 shadow-card">
          <div className="eyebrow">Metros registrados</div>
          <div className="num mt-1 text-xl font-semibold">{formatMeters(totalValid)}</div>
        </div>
      </div>

      {active.length === 0 ? (
        <EmptyState
          title="Este trabajo no tiene clichés activos"
          description="Añade sus colores para empezar a registrar producción."
          action={
            <Button onClick={() => setAddOpen(true)}>
              <Plus />
              Añadir color
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((c) => (
            <div key={c.id} className="rounded-lg border bg-card p-4 shadow-card">
              <div className="flex items-start gap-3">
                <ColorChip type={c.color_type} className="mt-0.5 size-6" />
                <Link to="/cliches/$clicheId" params={{ clicheId: c.id! }} className="min-w-0 flex-1">
                  <div className="truncate font-semibold hover:underline">{c.color_name}</div>
                  <div className="num text-xs text-muted-foreground">{c.code}</div>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="-mr-2 -mt-1 size-8" aria-label="Acciones">
                      <MoreVertical />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link to="/cliches/$clicheId" params={{ clicheId: c.id! }}>
                        Ver ficha
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => setAction({ mode: "replace", cliche: toLite(c) })}>
                      <RefreshCw /> Sustituir
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setAction({ mode: "retire", cliche: toLite(c) })}>
                      <Archive /> Retirar
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setAction({ mode: "retire", cliche: toLite(c), reason: "color_eliminado" })}>
                      <Trash2 /> Quitar color del trabajo
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="num text-xl font-semibold">{formatMeters(c.accumulated_meters)}</div>
                  <div className="num text-xs text-muted-foreground">de {formatMeters(c.life_meters)}</div>
                </div>
                <StatusBadge level={c.alert_level} />
              </div>
              <LifeBar accumulated={c.accumulated_meters!} life={c.life_meters!} level={c.alert_level} className="mt-3" />
              <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
                <PercentText accumulated={c.accumulated_meters!} life={c.life_meters!} />
                <span className="num">quedan {formatMeters(c.remaining_meters)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {retired.length > 0 && (
        <Panel title={`Clichés retirados (${retired.length})`} className="mt-6" bodyClassName="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliché</TableHead>
                <TableHead className="text-right">Metros finales</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Fecha</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {retired.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link to="/cliches/$clicheId" params={{ clicheId: c.id! }} className="flex items-center gap-2 hover:underline">
                      <ColorChip type={c.color_type} />
                      <span className="font-medium">{c.color_name}</span>
                      <span className="num text-xs text-muted-foreground">{c.code}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="num text-right">{formatMeters(c.accumulated_meters)}</TableCell>
                  <TableCell className="text-sm">{retireReasonLabel(c.retire_reason)}</TableCell>
                  <TableCell className="num text-sm">{c.retired_at ? format(parseISO(c.retired_at), "dd/MM/yyyy") : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Producciones" bodyClassName="p-0">
          {productions.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Sin producciones registradas.</p>
          ) : (
            <ul className="divide-y">
              {productions.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="num w-20 text-xs text-muted-foreground">{format(parseISO(p.production_date), "dd/MM/yyyy")}</span>
                  <span className="flex-1">{p.machine?.name}</span>
                  <span className="flex gap-0.5">
                    {p.items?.map((i) => <ColorChip key={i.id} type={i.cliche?.color_type} className="size-3" />)}
                  </span>
                  <span className={`num w-28 text-right font-semibold ${p.status === "voided" ? "text-muted-foreground line-through" : ""}`}>
                    {formatMeters(p.meters)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Historial del trabajo" bodyClassName="p-0">
          <ul className="divide-y">
            {events.map((e) => (
              <li key={e.id} className="px-4 py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">{EVENT_LABELS[e.event_type] ?? e.event_type}</span>
                  <span className="num text-xs text-muted-foreground">{format(parseISO(e.created_at), "dd/MM/yy HH:mm")}</span>
                </div>
                <div className="mt-0.5">{e.summary}</div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <AddColorsDialog jobId={job.id} jobNumber={job.job_number} open={addOpen} onOpenChange={setAddOpen} />
      <RetireDialog
        key={action ? `${action.cliche.id}-${action.mode}-${action.reason ?? ""}` : "none"}
        cliche={action?.cliche ?? null}
        mode={action?.mode ?? "retire"}
        initialReason={action?.reason}
        open={!!action}
        onOpenChange={(o) => !o && setAction(null)}
      />
    </div>
  );
}
