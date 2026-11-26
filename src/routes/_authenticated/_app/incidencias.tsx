import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Plus, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { errorMessage, incidentsQuery } from "@/lib/queries";
import { incidentTypeLabel } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/app/page";
import { ColorChip } from "@/components/app/cliche-ui";
import { IncidentDialog } from "@/components/app/incident-dialog";

export const Route = createFileRoute("/_authenticated/_app/incidencias")({
  head: () => ({
    meta: [
      { title: "Incidencias — Clicheck" },
      { name: "description", content: "Roturas, defectos y demás incidencias de clichés y máquinas." },
      { property: "og:title", content: "Incidencias — Clicheck" },
      { property: "og:description", content: "Roturas, defectos y demás incidencias de clichés y máquinas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: IncidentsPage,
});

function IncidentsPage() {
  const me = useMe();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(incidentsQuery(me.company.id, { limit: 500 }));
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [open, setOpen] = useState(false);

  const rows = data.filter((i) => (filter === "all" ? true : filter === "open" ? !i.resolved : i.resolved));
  const openCount = data.filter((i) => !i.resolved).length;

  const resolve = useMutation({
    mutationFn: async ({ id, resolved }: { id: string; resolved: boolean }) => {
      const { error } = await supabase.from("incidents").update({ resolved }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries(),
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="animate-rise">
      <PageHeader
        title="Incidencias"
        description="Registra roturas, defectos de impresión o problemas de limpieza. Para retirar un cliché, hazlo desde su ficha."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Nueva incidencia
          </Button>
        }
      />
      <div className="mb-4 flex gap-1.5">
        {(
          [
            ["open", `Abiertas (${openCount})`],
            ["resolved", "Resueltas"],
            ["all", "Todas"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            onClick={() => setFilter(v)}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm font-medium",
              filter === v ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted",
            )}
          >
            {l}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={<AlertTriangle />} title="Sin incidencias" description={filter === "open" ? "No hay incidencias abiertas." : undefined} />
      ) : (
        <ul className="grid gap-2">
          {rows.map((i) => (
            <li key={i.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-card sm:flex-row sm:items-center">
              <AlertTriangle className={cn("size-5 shrink-0", i.resolved ? "text-muted-foreground" : "text-high")} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{incidentTypeLabel(i.incident_type)}</span>
                  {i.resolved ? <Badge variant="green">Resuelta</Badge> : <Badge variant="orange">Abierta</Badge>}
                  <span className="num text-xs text-muted-foreground">{format(parseISO(i.incident_date), "dd/MM/yyyy")}</span>
                </div>
                {i.description && <p className="mt-1 text-sm text-muted-foreground">{i.description}</p>}
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {i.job && (
                    <Link to="/trabajos/$jobId" params={{ jobId: i.job.id }} className="num hover:text-foreground hover:underline">
                      Trabajo {i.job.job_number}
                    </Link>
                  )}
                  {i.cliche && (
                    <Link to="/cliches/$clicheId" params={{ clicheId: i.cliche.id }} className="inline-flex items-center gap-1 hover:text-foreground hover:underline">
                      <ColorChip type={i.cliche.color_type} className="size-3" />
                      {i.cliche.color_name} ({i.cliche.code})
                    </Link>
                  )}
                  {i.machine && <span>{i.machine.name}</span>}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={resolve.isPending}
                onClick={() => resolve.mutate({ id: i.id, resolved: !i.resolved })}
              >
                {i.resolved ? <RotateCcw /> : <CheckCircle2 />}
                {i.resolved ? "Reabrir" : "Marcar resuelta"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <IncidentDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
