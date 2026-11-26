import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { format, parseISO, startOfMonth } from "date-fns";
import { es } from "date-fns/locale";
import { AlertTriangle, ArrowRight, ClipboardPlus, FileStack, Layers, Ruler } from "lucide-react";
import { useMe } from "@/lib/company";
import {
  clichesQuery,
  dashboardCountsQuery,
  incidentsQuery,
  productionDailyQuery,
  productionsQuery,
} from "@/lib/queries";
import { formatMeters, formatMetersCompact, formatNumber, incidentTypeLabel } from "@/lib/cliche";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { EmptyState, PageHeader, Panel, StatCard } from "@/components/app/page";
import { ColorChip, LifeBar, PercentText, StatusBadge } from "@/components/app/cliche-ui";

export const Route = createFileRoute("/_authenticated/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Clicheck" },
      { name: "description", content: "Estado de los clichés, producción reciente e incidencias." },
      { property: "og:title", content: "Dashboard — Clicheck" },
      { property: "og:description", content: "Estado de los clichés, producción reciente e incidencias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const bigNumber = (n: number) => (n >= 1_000_000 ? formatMetersCompact(n) : formatNumber(n));

const chartConfig = { meters: { label: "Metros", color: "var(--chart-1)" } } satisfies ChartConfig;

function Dashboard() {
  const me = useMe();
  const cid = me.company.id;
  const { data: counts } = useSuspenseQuery(dashboardCountsQuery(cid));
  const { data: daily } = useSuspenseQuery(productionDailyQuery(cid, 31));
  const { data: active } = useSuspenseQuery(clichesQuery(cid, { status: "active" }));
  const { data: productions } = useSuspenseQuery(productionsQuery(cid, { limit: 8 }));
  const { data: incidents } = useSuspenseQuery(incidentsQuery(cid, { limit: 5 }));

  const todayMeters = daily.at(-1)?.meters ?? 0;
  const weekMeters = daily.slice(-7).reduce((a, d) => a + Number(d.meters), 0);
  const monthStart = format(startOfMonth(new Date()), "yyyy-MM-dd");
  const monthMeters = daily.filter((d) => d.day >= monthStart).reduce((a, d) => a + Number(d.meters), 0);

  const atRisk = active
    .filter((c) => c.alert_level !== "green")
    .sort((a, b) => Number(b.consumed_percent) - Number(a.consumed_percent))
    .slice(0, 8);

  const total = Math.max(1, counts.active);
  const dist = [
    { key: "green", n: counts.green, cls: "bg-ok", label: "Correctos" },
    { key: "yellow", n: counts.yellow, cls: "bg-warn", label: "Próximos" },
    { key: "orange", n: counts.orange, cls: "bg-high", label: "Muy avanzados" },
    { key: "red", n: counts.red, cls: "bg-critical", label: "Al límite" },
  ];

  const chartData = daily.map((d) => ({ ...d, meters: Number(d.meters), label: format(parseISO(d.day), "d MMM", { locale: es }) }));

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={format(new Date(), "EEEE d 'de' MMMM", { locale: es })}
        title="Dashboard"
        actions={
          <Button asChild size="lg">
            <Link to="/produccion">
              <ClipboardPlus />
              Registrar producción
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Trabajos activos" value={formatNumber(counts.jobs)} icon={<FileStack />} tone="primary" />
        <StatCard label="Clichés activos" value={formatNumber(counts.active)} icon={<Layers />} />
        <StatCard
          label="Próximos a fin de vida"
          value={formatNumber(counts.yellow + counts.orange)}
          hint={`${counts.yellow} amarillos · ${counts.orange} naranjas`}
          tone="orange"
        />
        <StatCard label="Límite alcanzado" value={formatNumber(counts.red)} tone="red" icon={<AlertTriangle />} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <StatCard label="Hoy" value={bigNumber(todayMeters)} hint="metros impresos" icon={<Ruler />} />
        <StatCard label="Últimos 7 días" value={bigNumber(weekMeters)} hint="metros impresos" />
        <StatCard label="Este mes" value={bigNumber(monthMeters)} hint="metros impresos" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Producción · últimos 31 días">
          <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
            <BarChart data={chartData} margin={{ left: 0, right: 16, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval={4} fontSize={11} />
              <YAxis tickLine={false} axisLine={false} width={44} fontSize={11} tickFormatter={(v: number) => formatMetersCompact(v)} />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent formatter={(v) => formatMeters(Number(v))} labelKey="label" />}
              />
              <Bar dataKey="meters" fill="var(--color-meters)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </Panel>

        <Panel title="Estado de los clichés activos">
          {counts.active === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay clichés activos.</p>
          ) : (
            <>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                {dist.map((d) => (
                  <div key={d.key} className={d.cls} style={{ width: `${(d.n / total) * 100}%` }} />
                ))}
              </div>
              <ul className="mt-4 grid gap-2.5">
                {dist.map((d) => (
                  <li key={d.key}>
                    <Link to="/cliches" search={{ level: d.key as "green" }} className="flex items-center gap-3 rounded-md px-1 py-1 text-sm hover:bg-muted">
                      <span className={`size-2.5 rounded-full ${d.cls}`} />
                      <span className="flex-1">{d.label}</span>
                      <span className="num font-semibold">{d.n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel
          title="Clichés que requieren atención"
          action={
            <Link to="/cliches" search={{ status: "active" }} className="text-xs font-medium text-primary hover:underline">
              Ver todos
            </Link>
          }
          bodyClassName="p-0"
        >
          {atRisk.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Ningún cliché cerca del límite. Todo en verde.</p>
          ) : (
            <ul className="divide-y">
              {atRisk.map((c) => (
                <li key={c.id}>
                  <Link to="/cliches/$clicheId" params={{ clicheId: c.id! }} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60">
                    <ColorChip type={c.color_type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-semibold">{c.color_name}</span>
                        <span className="num text-xs text-muted-foreground">Trabajo {c.job_number}</span>
                      </div>
                      <LifeBar accumulated={c.accumulated_meters!} life={c.life_meters!} level={c.alert_level} className="mt-1.5" />
                    </div>
                    <div className="hidden text-right text-xs sm:block">
                      <PercentText accumulated={c.accumulated_meters!} life={c.life_meters!} />
                      <div className="num text-muted-foreground">quedan {formatMeters(c.remaining_meters)}</div>
                    </div>
                    <StatusBadge level={c.alert_level} className="hidden md:inline-flex" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Últimas producciones"
          action={
            <Link to="/historial" className="text-xs font-medium text-primary hover:underline">
              Historial
            </Link>
          }
          bodyClassName="p-0"
        >
          {productions.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="Sin producciones"
                description="Registra el primer parte de producción."
                action={
                  <Button asChild size="sm">
                    <Link to="/produccion">Registrar</Link>
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="divide-y">
              {productions.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <div className="num w-14 shrink-0 text-xs text-muted-foreground">
                    {format(parseISO(p.production_date), "dd/MM")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link to="/trabajos/$jobId" params={{ jobId: p.job_id }} className="num font-semibold hover:underline">
                      {p.job?.job_number}
                    </Link>
                    <span className="text-muted-foreground"> · {p.machine?.name}</span>
                    <div className="mt-0.5 flex gap-1">
                      {p.items?.map((i) => <ColorChip key={i.id} type={i.cliche?.color_type} className="size-3" />)}
                    </div>
                  </div>
                  <div className={`num text-right font-semibold ${p.status === "voided" ? "text-muted-foreground line-through" : ""}`}>
                    {formatMeters(p.meters)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        className="mt-4"
        title="Incidencias recientes"
        action={
          <Link to="/incidencias" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Ver todas <ArrowRight className="size-3" />
          </Link>
        }
        bodyClassName="p-0"
      >
        {incidents.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Sin incidencias registradas.</p>
        ) : (
          <ul className="divide-y">
            {incidents.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <AlertTriangle className={`size-4 shrink-0 ${i.resolved ? "text-muted-foreground" : "text-high"}`} />
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{incidentTypeLabel(i.incident_type)}</span>
                  {i.cliche && <span className="text-muted-foreground"> · {i.cliche.color_name} ({i.cliche.code})</span>}
                  {i.description && <div className="truncate text-xs text-muted-foreground">{i.description}</div>}
                </div>
                <span className="num text-xs text-muted-foreground">{format(parseISO(i.incident_date), "dd/MM/yy")}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
