import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { FileStack, Plus, Search } from "lucide-react";
import { useMe } from "@/lib/company";
import { clichesQuery, jobsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, PageHeader } from "@/components/app/page";
import { ColorChip, StatusBadge } from "@/components/app/cliche-ui";
import { NewJobDialog } from "@/components/app/new-job-dialog";

export const Route = createFileRoute("/_authenticated/_app/trabajos/")({
  head: () => ({
    meta: [
      { title: "Trabajos — Clicheck" },
      { name: "description", content: "Trabajos de impresión y sus clichés por color." },
      { property: "og:title", content: "Trabajos — Clicheck" },
      { property: "og:description", content: "Trabajos de impresión y sus clichés por color." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JobsPage,
});

const ORDER = { red: 4, orange: 3, yellow: 2, green: 1, retired: 0 } as Record<string, number>;

function JobsPage() {
  const me = useMe();
  const { data: jobs } = useSuspenseQuery(jobsQuery(me.company.id));
  const { data: cliches } = useSuspenseQuery(clichesQuery(me.company.id, { status: "active" }));
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [open, setOpen] = useState(false);

  const byJob = useMemo(() => {
    const m = new Map<string, typeof cliches>();
    cliches.forEach((c) => {
      const list = m.get(c.job_id!) ?? [];
      list.push(c);
      m.set(c.job_id!, list);
    });
    return m;
  }, [cliches]);

  const rows = jobs.filter((j) => {
    if (!showArchived && !j.active) return false;
    const t = q.trim().toLowerCase();
    if (!t) return true;
    return j.job_number.toLowerCase().includes(t) || (j.client_name ?? "").toLowerCase().includes(t);
  });

  return (
    <div className="animate-rise">
      <PageHeader
        title="Trabajos"
        description="Cada trabajo agrupa sus clichés, uno por color de impresión."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus />
            Nuevo trabajo
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por nº de trabajo o cliente" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="size-4 accent-primary" />
          Mostrar archivados
        </label>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<FileStack />}
          title={jobs.length === 0 ? "Aún no hay trabajos" : "Sin resultados"}
          description={jobs.length === 0 ? "Crea tu primer trabajo con sus colores, p. ej. 133265 con CMYK + Pantone + Blanco." : undefined}
          action={
            jobs.length === 0 && (
              <Button onClick={() => setOpen(true)}>
                <Plus />
                Nuevo trabajo
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((j) => {
            const list = byJob.get(j.id) ?? [];
            const worst = list.reduce<string>((w, c) => ((ORDER[c.alert_level ?? "green"] ?? 0) > (ORDER[w] ?? 0) ? c.alert_level! : w), "green");
            return (
              <Link
                key={j.id}
                to="/trabajos/$jobId"
                params={{ jobId: j.id }}
                className={cn(
                  "group rounded-lg border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-raised",
                  !j.active && "opacity-60",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="eyebrow">Trabajo</div>
                    <div className="num text-2xl font-bold">{j.job_number}</div>
                    <div className="truncate text-sm text-muted-foreground">{j.client_name || j.description || "—"}</div>
                  </div>
                  {list.length > 0 ? <StatusBadge level={worst} /> : <span className="text-xs text-muted-foreground">{j.active ? "Sin clichés" : "Archivado"}</span>}
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex flex-wrap gap-1">
                    {list.slice(0, 12).map((c) => (
                      <ColorChip key={c.id} type={c.color_type} className="size-5" />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {list.length} activos · {format(parseISO(j.created_at), "dd/MM/yy")}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <NewJobDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}
