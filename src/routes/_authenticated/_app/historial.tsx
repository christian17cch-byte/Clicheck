import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Ban, Loader2 } from "lucide-react";
import { useMe } from "@/lib/company";
import { eventsQuery, productionsQuery } from "@/lib/queries";
import { EVENT_LABELS, formatMeters, retireReasonLabel } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/app/page";
import { ColorChip } from "@/components/app/cliche-ui";
import { VoidProductionDialog } from "@/components/app/void-production-dialog";

export const Route = createFileRoute("/_authenticated/_app/historial")({
  head: () => ({
    meta: [
      { title: "Historial — Clicheck" },
      { name: "description", content: "Trazabilidad completa: producciones, altas, retiradas, sustituciones e incidencias." },
      { property: "og:title", content: "Historial — Clicheck" },
      { property: "og:description", content: "Trazabilidad completa: producciones, altas, retiradas, sustituciones e incidencias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HistoryPage,
});

const ALL = "__all";
const TONE: Record<string, string> = {
  produccion: "bg-primary",
  produccion_anulada: "bg-retired",
  cliche_alta: "bg-ok",
  cliche_sustitucion: "bg-warn",
  cliche_retirada: "bg-critical",
  vida_util_modificada: "bg-high",
  incidencia: "bg-high",
};

function HistoryPage() {
  const me = useMe();
  const cid = me.company.id;
  const [type, setType] = useState(ALL);
  const [limit, setLimit] = useState(100);
  const [pLimit, setPLimit] = useState(100);
  const [voiding, setVoiding] = useState<{ id: string; meters: number; job?: { job_number: string } | null } | null>(null);

  const events = useQuery({
    ...eventsQuery(cid, { limit, type: type === ALL ? "" : type }),
    placeholderData: keepPreviousData,
  });
  const productions = useQuery({ ...productionsQuery(cid, { limit: pLimit }), placeholderData: keepPreviousData });

  return (
    <div className="animate-rise">
      <PageHeader title="Historial" description="Nada importante se borra: aquí queda cada movimiento de la empresa." />
      <Tabs defaultValue="activity">
        <TabsList className="mb-4">
          <TabsTrigger value="activity">Actividad</TabsTrigger>
          <TabsTrigger value="productions">Producciones</TabsTrigger>
        </TabsList>

        <TabsContent value="activity">
          <div className="mb-3 flex items-center gap-3">
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Todos los movimientos</SelectItem>
                {Object.entries(EVENT_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {events.isFetching && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          </div>
          <div className="overflow-hidden rounded-lg border bg-card shadow-card">
            {events.data?.length === 0 && <p className="p-4 text-sm text-muted-foreground">Sin movimientos.</p>}
            <ul className="divide-y">
              {events.data?.map((e) => (
                <li key={e.id} className="flex items-start gap-3 px-4 py-3 text-sm">
                  <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", TONE[e.event_type] ?? "bg-foreground/30")} />
                  <div className="min-w-0 flex-1">
                    <div className="eyebrow">{EVENT_LABELS[e.event_type] ?? e.event_type}</div>
                    <div className="mt-0.5">
                      {e.cliche_id ? (
                        <Link to="/cliches/$clicheId" params={{ clicheId: e.cliche_id }} className="hover:underline">
                          {e.summary}
                        </Link>
                      ) : e.job_id ? (
                        <Link to="/trabajos/$jobId" params={{ jobId: e.job_id }} className="hover:underline">
                          {e.summary}
                        </Link>
                      ) : (
                        e.summary
                      )}
                    </div>
                    {typeof e.details === "object" && e.details && "reason" in e.details && e.details["reason"] && (
                      <div className="text-xs text-muted-foreground">Motivo: {retireReasonLabel(String(e.details["reason"]))}</div>
                    )}
                  </div>
                  <span className="num shrink-0 text-xs text-muted-foreground">{format(parseISO(e.created_at), "dd/MM/yy HH:mm")}</span>
                </li>
              ))}
            </ul>
          </div>
          {(events.data?.length ?? 0) >= limit && (
            <Button variant="outline" className="mt-3" onClick={() => setLimit((l) => l + 100)}>
              Cargar más
            </Button>
          )}
        </TabsContent>

        <TabsContent value="productions">
          <div className="overflow-x-auto rounded-lg border bg-card shadow-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Trabajo</TableHead>
                  <TableHead>Máquina</TableHead>
                  <TableHead>Clichés</TableHead>
                  <TableHead className="text-right">Metros</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {productions.data?.map((p) => (
                  <TableRow key={p.id} className={cn(p.status === "voided" && "opacity-60")}>
                    <TableCell className="num">{format(parseISO(p.production_date), "dd/MM/yyyy")}</TableCell>
                    <TableCell>
                      <Link to="/trabajos/$jobId" params={{ jobId: p.job_id }} className="num font-semibold hover:underline">
                        {p.job?.job_number}
                      </Link>
                    </TableCell>
                    <TableCell>{p.machine?.name}</TableCell>
                    <TableCell>
                      <div className="flex gap-0.5">
                        {p.items?.map((i) => (
                          <span key={i.id} title={`${i.cliche?.color_name}: ${formatMeters(i.meters)}`}>
                            <ColorChip type={i.cliche?.color_type} className="size-3.5" />
                          </span>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className={cn("num text-right font-semibold", p.status === "voided" && "line-through")}>
                      {formatMeters(p.meters)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {p.status === "voided" ? (
                        <span title={p.void_reason ?? ""}>Anulada · {p.void_reason}</span>
                      ) : (
                        "Válida"
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {p.status === "valid" && (
                        <Button variant="ghost" size="sm" onClick={() => setVoiding(p)}>
                          <Ban /> Anular
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {(productions.data?.length ?? 0) >= pLimit && (
            <Button variant="outline" className="mt-3" onClick={() => setPLimit((l) => l + 100)}>
              Cargar más
            </Button>
          )}
        </TabsContent>
      </Tabs>
      <VoidProductionDialog production={voiding} onOpenChange={(o) => !o && setVoiding(null)} />
    </div>
  );
}
