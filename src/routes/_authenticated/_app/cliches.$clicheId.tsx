import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { format, parseISO, subDays } from "date-fns";
import { AlertTriangle, Archive, ArrowLeft, Pencil, RefreshCw } from "lucide-react";
import { useMe } from "@/lib/company";
import { clicheProductionsQuery, clicheQuery, clicheReplacementQuery, eventsQuery, incidentsQuery } from "@/lib/queries";
import { EVENT_LABELS, colorTypeLabel, formatMeters, incidentTypeLabel, retireReasonLabel } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState, Panel } from "@/components/app/page";
import { ColorChip, LifeBar, PercentText, StatusBadge } from "@/components/app/cliche-ui";
import { EditLifeDialog, RetireDialog, type ClicheLite } from "@/components/app/cliche-actions";
import { IncidentDialog } from "@/components/app/incident-dialog";

export const Route = createFileRoute("/_authenticated/_app/cliches/$clicheId")({
  head: () => ({
    meta: [
      { title: "Ficha de cliché — Clicheck" },
      { name: "description", content: "Metros acumulados, vida útil, máquinas, incidencias e historial del cliché." },
      { property: "og:title", content: "Ficha de cliché — Clicheck" },
      { property: "og:description", content: "Metros acumulados, vida útil, máquinas, incidencias e historial del cliché." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ClicheDetail,
  notFoundComponent: () => (
    <EmptyState title="Cliché no encontrado" action={<Link to="/cliches" className="text-primary hover:underline">Volver a clichés</Link>} />
  ),
});

function Stat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-md border bg-background/60 p-3", className)}>
      <div className="eyebrow">{label}</div>
      <div className="num mt-1 text-lg font-semibold">{value}</div>
    </div>
  );
}

function ClicheDetail() {
  const { clicheId } = Route.useParams();
  const me = useMe();
  const cid = me.company.id;
  const navigate = useNavigate();
  const { data: c } = useSuspenseQuery(clicheQuery(cid, clicheId));
  const { data: items } = useSuspenseQuery(clicheProductionsQuery(cid, clicheId));
  const { data: incidents } = useSuspenseQuery(incidentsQuery(cid, { clicheId }));
  const { data: events } = useSuspenseQuery(eventsQuery(cid, { clicheId, limit: 100 }));
  const { data: rb } = useSuspenseQuery(clicheReplacementQuery(cid, clicheId));
  const [mode, setMode] = useState<"retire" | "replace" | null>(null);
  const [lifeOpen, setLifeOpen] = useState(false);
  const [incOpen, setIncOpen] = useState(false);

  const machines = useMemo(() => {
    const m = new Map<string, { name: string; meters: number; runs: number; last: string }>();
    items.forEach((i) => {
      const p = i.production;
      if (!p || p.status !== "valid" || !p.machine) return;
      const cur = m.get(p.machine.id) ?? { name: p.machine.name, meters: 0, runs: 0, last: p.production_date };
      cur.meters += i.meters;
      cur.runs += 1;
      if (p.production_date > cur.last) cur.last = p.production_date;
      m.set(p.machine.id, cur);
    });
    return Array.from(m.values()).sort((a, b) => b.meters - a.meters);
  }, [items]);

  if (!c) throw notFound();
  const lite: ClicheLite = {
    id: c.id!,
    code: c.code!,
    color_name: c.color_name!,
    color_type: c.color_type!,
    accumulated_meters: c.accumulated_meters!,
    life_meters: c.life_meters!,
  };
  const isActive = c.status === "active";
  // Previsión de desgaste basada en los últimos 30 días
  const now = new Date();
  const forecastCutoff = subDays(now, 30);
  const recentDailyMeters = new Map<string, number>();

  items.forEach((item) => {
    const p = item.production;

    if (!p || p.status !== "valid" || !p.production_date) return;

    const productionDate = parseISO(p.production_date);

    if (productionDate < forecastCutoff || productionDate > now) return;

    const day = p.production_date;
    const currentMeters = recentDailyMeters.get(day) ?? 0;

    recentDailyMeters.set(day, currentMeters + Number(item.meters || 0));
  });

  const forecastActiveDays = recentDailyMeters.size;

  const forecastTotalMeters = Array.from(recentDailyMeters.values()).reduce(
    (sum, meters) => sum + meters,
    0,
  );

  const forecastAverageMetersPerDay =
    forecastActiveDays > 0 ? forecastTotalMeters / forecastActiveDays : 0;

  const forecastRemainingMeters = Math.max(
    0,
    Number(c.life_meters) - Number(c.accumulated_meters),
  );

  const forecastProductionDays =
    forecastAverageMetersPerDay > 0
      ? Math.ceil(forecastRemainingMeters / forecastAverageMetersPerDay)
      : null;

  const hasEnoughForecastData =
    forecastActiveDays >= 3 && forecastTotalMeters > 0;
  return (
    <div className="animate-rise">
      <Link to="/trabajos/$jobId" params={{ jobId: c.job_id! }} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Trabajo {c.job_number}
      </Link>

      <section className="rounded-xl border bg-card p-5 shadow-card sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <ColorChip type={c.color_type} className="size-12 rounded-md" />
            <div>
              <div className="eyebrow">
                {colorTypeLabel(c.color_type!)} · Trabajo {c.job_number}
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{c.color_name}</h1>
              <div className="num text-sm text-muted-foreground">{c.code}</div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge level={c.alert_level} className="text-sm" />
            {isActive && (
              <>
                <Button variant="outline" size="sm" onClick={() => setIncOpen(true)}>
                  <AlertTriangle /> Incidencia
                </Button>
                <Button variant="outline" size="sm" onClick={() => setMode("replace")}>
                  <RefreshCw /> Sustituir
                </Button>
                <Button variant="outline" size="sm" onClick={() => setMode("retire")}>
                  <Archive /> Retirar
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="eyebrow">Metros acumulados</div>
              <div className="num text-4xl font-bold tracking-tight sm:text-5xl">{formatMeters(c.accumulated_meters)}</div>
            </div>
            <div className="text-right">
              <div className="num text-3xl font-semibold">
                <PercentText accumulated={c.accumulated_meters!} life={c.life_meters!} />
              </div>
              <div className="text-xs text-muted-foreground">vida consumida</div>
            </div>
          </div>
          <LifeBar accumulated={c.accumulated_meters!} life={c.life_meters!} level={c.alert_level} className="mt-4 [&>div]:h-3" />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="relative">
            <Stat label="Vida útil estimada" value={formatMeters(c.life_meters)} />
            {isActive && (
              <Button variant="ghost" size="icon" className="absolute right-1.5 top-1.5 size-7" aria-label="Editar vida útil" onClick={() => setLifeOpen(true)}>
                <Pencil className="size-3.5" />
              </Button>
            )}
          </div>
          <Stat
            label="Metros restantes"
            value={formatMeters(c.remaining_meters)}
            className={cn(Number(c.remaining_meters) < 0 && "text-critical-ink")}
          />
          <Stat label="Incorporación" value={format(parseISO(c.incorporated_at!), "dd/MM/yyyy")} />
          <Stat label={isActive ? "Estado" : "Retirada"} value={isActive ? "Activo" : c.retired_at ? format(parseISO(c.retired_at), "dd/MM/yyyy") : "—"} />
        </div>

        {!isActive && (
          <div className="mt-4 rounded-md border border-retired/30 bg-retired-soft p-3 text-sm text-retired-ink">
            <strong>Retirado:</strong> {retireReasonLabel(c.retire_reason)}
            {c.retire_notes && <> — {c.retire_notes}</>}
            {rb && (
              <>
                {" · Sustituido por "}
                <Link to="/cliches/$clicheId" params={{ clicheId: rb.id }} className="num font-semibold underline">
                  {rb.code}
                </Link>
              </>
            )}
          </div>
        )}
        {c.replaces_id && (
          <p className="mt-3 text-sm text-muted-foreground">
            Sustituye a{" "}
            <Link to="/cliches/$clicheId" params={{ clicheId: c.replaces_id }} className="font-medium text-primary hover:underline">
              el cliché anterior
            </Link>
            .
          </p>
        )}
      </section>
      {isActive && (
        <div className="mt-4">
          <Panel title="Previsión de desgaste">
            {!hasEnoughForecastData ? (
              <div className="text-sm text-muted-foreground">
                <p>
                  Todavía no hay suficientes datos para calcular una previsión fiable.
                </p>
                <p className="mt-2">
                  Necesitamos al menos 3 días de producción registrados durante los últimos 30 días.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat
                  label="Metros últimos 30 días"
                  value={formatMeters(forecastTotalMeters)}
                />

                <Stat
                  label="Días de producción"
                  value={forecastActiveDays}
                />

                <Stat
                  label="Media por día activo"
                  value={formatMeters(forecastAverageMetersPerDay)}
                />

                <Stat
                  label="Días de producción restantes"
                  value={
                    forecastProductionDays !== null
                      ? forecastProductionDays
                      : "—"
                  }
                />
              </div>
            )}

            {hasEnoughForecastData && (
              <div className="mt-3 rounded-md bg-muted/50 p-3 text-sm">
                <strong>Metros restantes:</strong>{" "}
                {formatMeters(forecastRemainingMeters)}
                <p className="mt-1 text-muted-foreground">
                  Esta previsión se calcula utilizando el consumo medio de los
                  últimos 30 días y representa días de producción, no días naturales.
                  Es una estimación y no garantiza la fecha de sustitución.
                </p>
              </div>
            )}
          </Panel>
        </div>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Panel title="Máquinas en las que ha trabajado" bodyClassName="p-0">
          {machines.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aún no ha impreso en ninguna máquina.</p>
          ) : (
            <ul className="divide-y">
              {machines.map((m) => (
                <li key={m.name} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <div className="font-medium">{m.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {m.runs} producciones · última {format(parseISO(m.last), "dd/MM/yy")}
                    </div>
                  </div>
                  <div className="num font-semibold">{formatMeters(m.meters)}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Historial de impresiones" bodyClassName="p-0">
          {items.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Sin impresiones registradas.</p>
          ) : (
            <ul className="max-h-96 divide-y overflow-y-auto">
              {items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="num w-20 text-xs text-muted-foreground">
                    {i.production ? format(parseISO(i.production.production_date), "dd/MM/yyyy") : "—"}
                  </span>
                  <span className="flex-1">{i.production?.machine?.name}</span>
                  {i.production?.status === "voided" && <span className="text-xs text-muted-foreground">Anulada</span>}
                  <span className={cn("num font-semibold", i.production?.status === "voided" && "text-muted-foreground line-through")}>
                    +{formatMeters(i.meters)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel
          title="Incidencias"
          action={
            <Button variant="ghost" size="sm" onClick={() => setIncOpen(true)}>
              Registrar
            </Button>
          }
          bodyClassName="p-0"
        >
          {incidents.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Sin incidencias.</p>
          ) : (
            <ul className="divide-y">
              {incidents.map((i) => (
                <li key={i.id} className="px-4 py-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{incidentTypeLabel(i.incident_type)}</span>
                    <span className="num text-xs text-muted-foreground">{format(parseISO(i.incident_date), "dd/MM/yyyy")}</span>
                  </div>
                  {i.description && <p className="mt-0.5 text-muted-foreground">{i.description}</p>}
                  {i.machine && <p className="text-xs text-muted-foreground">Máquina: {i.machine.name}</p>}
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Trazabilidad" bodyClassName="p-0">
          <ol className="max-h-96 overflow-y-auto">
            {events.map((e) => (
              <li key={e.id} className="relative border-l-2 border-border py-2.5 pl-4 ml-5 pr-4 text-sm">
                <span className="absolute -left-[5px] top-4 size-2 rounded-full bg-primary" />
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">{EVENT_LABELS[e.event_type] ?? e.event_type}</span>
                  <span className="num text-xs text-muted-foreground">{format(parseISO(e.created_at), "dd/MM/yy HH:mm")}</span>
                </div>
                <div className="mt-0.5">{e.summary}</div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <RetireDialog
        cliche={lite}
        mode={mode ?? "retire"}
        open={mode !== null}
        onOpenChange={(o) => !o && setMode(null)}
        onDone={(newId) => {
          if (newId) navigate({ to: "/cliches/$clicheId", params: { clicheId: newId } });
        }}
      />
      <EditLifeDialog cliche={lite} open={lifeOpen} onOpenChange={setLifeOpen} />
      <IncidentDialog open={incOpen} onOpenChange={setIncOpen} preset={{ clicheId: c.id!, jobId: c.job_id! }} />
    </div>
  );
}
