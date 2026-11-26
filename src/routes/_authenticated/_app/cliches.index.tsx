import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { z } from "zod";
import { Layers, Search } from "lucide-react";
import { useMe } from "@/lib/company";
import { clichesQuery } from "@/lib/queries";
import { ALERT_LABELS, formatMeters, type AlertLevel } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, PageHeader } from "@/components/app/page";
import { ColorChip, LifeBar, PercentText, StatusBadge, StatusDot } from "@/components/app/cliche-ui";

const searchSchema = z.object({
  q: z.string().optional(),
  status: z.enum(["active", "retired", "all"]).optional(),
  level: z.enum(["green", "yellow", "orange", "red"]).optional(),
});

export const Route = createFileRoute("/_authenticated/_app/cliches/")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Clichés — Clicheck" },
      { name: "description", content: "Todos los clichés con sus metros acumulados, vida útil y estado." },
      { property: "og:title", content: "Clichés — Clicheck" },
      { property: "og:description", content: "Todos los clichés con sus metros acumulados, vida útil y estado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClichesPage,
});

const LEVELS: Exclude<AlertLevel, "retired">[] = ["green", "yellow", "orange", "red"];

function ClichesPage() {
  const me = useMe();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/cliches/" });
  const status = search.status ?? (search.level ? "active" : "active");
  const { data } = useSuspenseQuery(clichesQuery(me.company.id, { status }));

  const rows = useMemo(() => {
    const q = (search.q ?? "").trim().toLowerCase();
    return data.filter((c) => {
      if (search.level && c.alert_level !== search.level) return false;
      if (!q) return true;
      return [c.code, c.color_name, c.job_number, c.client_name].some((v) => v?.toLowerCase().includes(q));
    });
  }, [data, search.q, search.level]);

  const set = (patch: Partial<z.infer<typeof searchSchema>>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  return (
    <div className="animate-rise">
      <PageHeader title="Clichés" description="Cada cliché con su contador individual de metros, vida útil y estado." />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Filtrar por identificador, color, trabajo o cliente"
            value={search.q ?? ""}
            onChange={(e) => set({ q: e.target.value || undefined })}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["active", "retired", "all"] as const).map((s) => (
            <button
              key={s}
              onClick={() => set({ status: s, level: s === "retired" ? undefined : search.level })}
              className={cn(
                "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
                status === s ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted",
              )}
            >
              {s === "active" ? "Activos" : s === "retired" ? "Retirados" : "Todos"}
            </button>
          ))}
          <span className="mx-1 w-px bg-border" />
          {LEVELS.map((l) => (
            <button
              key={l}
              onClick={() => set({ level: search.level === l ? undefined : l, status: status === "retired" ? "active" : status })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm transition-colors",
                search.level === l ? "border-foreground bg-card font-semibold" : "bg-card text-muted-foreground hover:bg-muted",
              )}
              title={ALERT_LABELS[l]}
            >
              <StatusDot level={l} />
              <span className="hidden sm:inline">{ALERT_LABELS[l]}</span>
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Layers />} title="No hay clichés con estos filtros" description="Los clichés se crean desde la ficha de cada trabajo." />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border bg-card shadow-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliché</TableHead>
                  <TableHead>Trabajo</TableHead>
                  <TableHead className="text-right">Acumulados</TableHead>
                  <TableHead className="text-right">Vida útil</TableHead>
                  <TableHead className="text-right">Restantes</TableHead>
                  <TableHead className="w-44">Consumido</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate({ to: "/cliches/$clicheId", params: { clicheId: c.id! } })}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <ColorChip type={c.color_type} />
                        <div>
                          <div className="font-semibold">{c.color_name}</div>
                          <div className="num text-xs text-muted-foreground">{c.code}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/trabajos/$jobId"
                        params={{ jobId: c.job_id! }}
                        onClick={(e) => e.stopPropagation()}
                        className="num font-medium hover:underline"
                      >
                        {c.job_number}
                      </Link>
                      {c.client_name && <div className="text-xs text-muted-foreground">{c.client_name}</div>}
                    </TableCell>
                    <TableCell className="num text-right font-semibold">{formatMeters(c.accumulated_meters)}</TableCell>
                    <TableCell className="num text-right text-muted-foreground">{formatMeters(c.life_meters)}</TableCell>
                    <TableCell className={cn("num text-right", Number(c.remaining_meters) < 0 && "text-critical-ink")}>
                      {formatMeters(c.remaining_meters)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <LifeBar accumulated={c.accumulated_meters!} life={c.life_meters!} level={c.alert_level} />
                        <span className="w-12 text-right text-xs">
                          <PercentText accumulated={c.accumulated_meters!} life={c.life_meters!} />
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge level={c.alert_level} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="grid gap-2 md:hidden">
            {rows.map((c) => (
              <li key={c.id}>
                <Link to="/cliches/$clicheId" params={{ clicheId: c.id! }} className="block rounded-lg border bg-card p-3 shadow-card">
                  <div className="flex items-center gap-2.5">
                    <ColorChip type={c.color_type} />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{c.color_name}</div>
                      <div className="num text-xs text-muted-foreground">
                        {c.code} · Trabajo {c.job_number}
                      </div>
                    </div>
                    <StatusBadge level={c.alert_level} />
                  </div>
                  <LifeBar accumulated={c.accumulated_meters!} life={c.life_meters!} level={c.alert_level} className="mt-3" showLabels />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">{rows.length} clichés</p>
        </>
      )}
    </div>
  );
}
