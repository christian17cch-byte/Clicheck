import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { z } from "zod";
import { Ban, Check, Factory, Loader2, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { clichesQuery, errorMessage, jobsQuery, machinesQuery, productionsQuery } from "@/lib/queries";
import { buildProductionItems, computeAlertLevel, formatMeters, formatNumber, parseMeters } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, PageHeader, Panel } from "@/components/app/page";
import { ColorChip, StatusDot } from "@/components/app/cliche-ui";
import { VoidProductionDialog } from "@/components/app/void-production-dialog";

const searchSchema = z.object({ job: z.string().optional() });

export const Route = createFileRoute("/_authenticated/_app/produccion")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Registro de producción — Clicheck" },
      { name: "description", content: "Registra el parte diario: fecha, máquina, trabajo, metros y clichés utilizados." },
      { property: "og:title", content: "Registro de producción — Clicheck" },
      { property: "og:description", content: "Registra el parte diario: fecha, máquina, trabajo, metros y clichés utilizados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProductionPage,
});

const LAST_MACHINE_KEY = "clicheck:last-machine";
const today = () => format(new Date(), "yyyy-MM-dd");

function ProductionPage() {
  const me = useMe();
  const cid = me.company.id;
  const search = Route.useSearch();
  const qc = useQueryClient();
  const { data: machines } = useSuspenseQuery(machinesQuery(cid));
  const { data: jobs } = useSuspenseQuery(jobsQuery(cid));
  const { data: recent } = useSuspenseQuery(productionsQuery(cid, { limit: 15 }));
  const activeMachines = machines.filter((m) => m.active);

  const [date, setDate] = useState(today());
  const [machineId, setMachineId] = useState<string>("");
  const [jobInput, setJobInput] = useState(search.job ?? "");
  const [meters, setMeters] = useState("");
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [voiding, setVoiding] = useState<(typeof recent)[number] | null>(null);
  const jobRef = useRef<HTMLInputElement>(null);
  const metersRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(LAST_MACHINE_KEY);
    if (saved && activeMachines.some((m) => m.id === saved)) setMachineId(saved);
    else if (activeMachines.length === 1) setMachineId(activeMachines[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const job = useMemo(
    () => jobs.find((j) => j.job_number.toLowerCase() === jobInput.trim().toLowerCase()) ?? null,
    [jobs, jobInput],
  );
  const suggestions = useMemo(() => {
    const t = jobInput.trim().toLowerCase();
    if (!t || job) return [];
    return jobs.filter((j) => j.active && j.job_number.toLowerCase().includes(t)).slice(0, 6);
  }, [jobs, jobInput, job]);

  const cliches = useQuery({
    ...clichesQuery(cid, { jobId: job?.id ?? "", status: "active" }),
    enabled: !!job,
  });
  const list = job ? (cliches.data ?? []) : [];

  useEffect(() => {
    setExcluded(new Set());
    setOverrides({});
  }, [job?.id]);

  const m = parseMeters(meters) ?? 0;
  const items = buildProductionItems(
    list.map((c) => c.id!),
    excluded,
    overrides,
    m,
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!machineId) throw new Error("Selecciona la máquina");
      if (!job) throw new Error("Selecciona un trabajo existente");
      if (!m || m <= 0) throw new Error("Introduce los metros impresos");
      if (items.length === 0) throw new Error("Selecciona al menos un cliché");
      const { error } = await supabase.rpc("register_production", {
        _company_id: cid,
        _production_date: date,
        _machine_id: machineId,
        _job_id: job.id,
        _meters: m,
        _items: items as unknown as never,
        _notes: notes,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(`Guardado: ${formatMeters(m)} en trabajo ${job?.job_number}`, {
        description: `${items.length} clichés actualizados`,
      });
      window.localStorage.setItem(LAST_MACHINE_KEY, machineId);
      setJobInput("");
      setMeters("");
      setNotes("");
      setShowNotes(false);
      await qc.invalidateQueries();
      jobRef.current?.focus();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }

  const toggle = (id: string) =>
    setExcluded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (activeMachines.length === 0) {
    return (
      <div className="animate-rise">
        <PageHeader title="Registro de producción" />
        <EmptyState
          icon={<Factory />}
          title="Primero crea una máquina"
          description="Cada registro de producción se asocia a una máquina concreta."
          action={
            <Button asChild>
              <Link to="/maquinas">Ir a Máquinas</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="animate-rise">
      <PageHeader title="Registro de producción" description="Introduce el parte diario. Los metros se suman automáticamente al contador de cada cliché." />

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <form onSubmit={onSubmit} className="rounded-xl border bg-card shadow-card">
          <div className="grid gap-5 p-4 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
              <label className="grid gap-1.5">
                <span className="eyebrow">1 · Fecha</span>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-11" />
              </label>
              <div className="grid gap-1.5">
                <span className="eyebrow">2 · Máquina</span>
                {activeMachines.length <= 6 ? (
                  <div className="flex flex-wrap gap-2">
                    {activeMachines.map((mm) => (
                      <button
                        type="button"
                        key={mm.id}
                        onClick={() => setMachineId(mm.id)}
                        className={cn(
                          "h-11 rounded-md border px-4 text-sm font-semibold transition-colors",
                          machineId === mm.id ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
                        )}
                      >
                        {mm.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Select value={machineId} onValueChange={setMachineId}>
                    <SelectTrigger className="h-11">
                      <SelectValue placeholder="Selecciona máquina" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeMachines.map((mm) => (
                        <SelectItem key={mm.id} value={mm.id}>
                          {mm.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1.5">
                <span className="eyebrow">3 · Nº de trabajo</span>
                <div className="relative">
                  <Input
                    ref={jobRef}
                    autoFocus
                    inputMode="numeric"
                    value={jobInput}
                    onChange={(e) => setJobInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (!job && suggestions[0]) setJobInput(suggestions[0].job_number);
                        metersRef.current?.focus();
                      }
                    }}
                    placeholder="133265"
                    className={cn("num h-14 text-2xl font-bold", job && "border-ok pr-10")}
                  />
                  {job && <Check className="absolute right-3 top-1/2 size-5 -translate-y-1/2 text-ok" />}
                </div>
                {suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => {
                          setJobInput(s.job_number);
                          metersRef.current?.focus();
                        }}
                        className="num rounded border bg-muted px-2 py-1 text-sm font-medium hover:border-primary"
                      >
                        {s.job_number}
                      </button>
                    ))}
                  </div>
                )}
                {jobInput.trim() && !job && suggestions.length === 0 && (
                  <span className="text-xs text-critical-ink">
                    No existe ese trabajo.{" "}
                    <Link to="/trabajos" className="underline">
                      Crear trabajo
                    </Link>
                  </span>
                )}
                {job && (job.client_name || job.description) && (
                  <span className="truncate text-xs text-muted-foreground">{[job.client_name, job.description].filter(Boolean).join(" · ")}</span>
                )}
              </label>
              <label className="grid gap-1.5">
                <span className="eyebrow">4 · Metros impresos</span>
                <div className="relative">
                  <Input
                    ref={metersRef}
                    inputMode="numeric"
                    value={meters}
                    onChange={(e) => setMeters(e.target.value)}
                    onBlur={() => {
                      const n = parseMeters(meters);
                      if (n) setMeters(formatNumber(n));
                    }}
                    placeholder="0"
                    className="num h-14 pr-10 text-2xl font-bold"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">m</span>
                </div>
              </label>
            </div>

            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <span className="eyebrow">5 · Clichés que han participado</span>
                {list.length > 0 && (
                  <div className="flex gap-2 text-xs">
                    <button type="button" className="text-primary hover:underline" onClick={() => setExcluded(new Set())}>
                      Todos
                    </button>
                    <button type="button" className="text-muted-foreground hover:underline" onClick={() => setExcluded(new Set(list.map((c) => c.id!)))}>
                      Ninguno
                    </button>
                  </div>
                )}
              </div>
              {!job ? (
                <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  Introduce un nº de trabajo para ver sus clichés activos.
                </div>
              ) : cliches.isLoading ? (
                <div className="flex justify-center py-8 text-muted-foreground">
                  <Loader2 className="animate-spin" />
                </div>
              ) : list.length === 0 ? (
                <div className="rounded-md border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  Este trabajo no tiene clichés activos.{" "}
                  <Link to="/trabajos/$jobId" params={{ jobId: job.id }} className="text-primary underline">
                    Añadir colores
                  </Link>
                </div>
              ) : (
                <ul className="divide-y overflow-hidden rounded-md border">
                  {list.map((c) => {
                    const off = excluded.has(c.id!);
                    const item = items.find((i) => i.cliche_id === c.id);
                    const add = item?.meters ?? 0;
                    const after = c.accumulated_meters! + add;
                    const lvl = computeAlertLevel("active", after, c.life_meters!, me.company);
                    return (
                      <li key={c.id} className={cn("flex items-center gap-3 px-3 py-2.5 transition-colors", off ? "bg-muted/60" : "bg-background")}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={!off}
                          aria-label={`${c.color_name} incluido`}
                          onClick={() => toggle(c.id!)}
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded border-2 transition-colors",
                            off ? "border-input bg-background" : "border-primary bg-primary text-primary-foreground",
                          )}
                        >
                          {!off && <Check className="size-4" />}
                        </button>
                        <ColorChip type={c.color_type} className="size-5" />
                        <div className={cn("min-w-0 flex-1", off && "opacity-50")}>
                          <div className="truncate text-sm font-semibold">{c.color_name}</div>
                          <div className="num truncate text-xs text-muted-foreground">
                            {formatNumber(c.accumulated_meters)} → <span className="text-foreground">{formatNumber(after)}</span> m
                          </div>
                        </div>
                        {!off && (
                          <>
                            <StatusDot level={lvl} className="hidden sm:inline-block" />
                            <Input
                              inputMode="numeric"
                              aria-label={`Metros para ${c.color_name}`}
                              placeholder={m ? formatNumber(m) : "—"}
                              value={overrides[c.id!] ?? ""}
                              onChange={(e) => setOverrides((o) => ({ ...o, [c.id!]: e.target.value }))}
                              className={cn("num h-9 w-28 text-right", overrides[c.id!] && "border-high")}
                            />
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {list.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Desmarca un cliché si no ha participado. Escribe otra cifra solo si sus metros son distintos.
                </p>
              )}
            </div>

            {showNotes ? (
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observaciones del parte (opcional)" />
            ) : (
              <button type="button" onClick={() => setShowNotes(true)} className="justify-self-start text-sm text-primary hover:underline">
                + Añadir observaciones
              </button>
            )}
          </div>

          <div className="sticky bottom-16 flex flex-col gap-3 rounded-b-xl border-t bg-card/95 p-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:bottom-0">
            <div className="text-sm text-muted-foreground">
              {job && m > 0 ? (
                <>
                  <span className="num font-semibold text-foreground">{formatMeters(m)}</span> en{" "}
                  <span className="font-semibold text-foreground">{items.length}</span> de {list.length} clichés
                </>
              ) : (
                "Completa los pasos para guardar"
              )}
            </div>
            <Button type="submit" size="xl" disabled={save.isPending || !job || !m || !machineId || items.length === 0}>
              {save.isPending ? <Loader2 className="animate-spin" /> : <Save />}
              Guardar registro
            </Button>
          </div>
        </form>

        <Panel title="Últimos registros" bodyClassName="p-0">
          {recent.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aún no hay registros.</p>
          ) : (
            <ul className="divide-y">
              {recent.map((p) => (
                <li key={p.id} className={cn("group flex items-center gap-3 px-4 py-3 text-sm", p.status === "voided" && "opacity-60")}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="num font-semibold">{p.job?.job_number}</span>
                      <span className="text-muted-foreground">{p.machine?.name}</span>
                    </div>
                    <div className="num text-xs text-muted-foreground">
                      {format(parseISO(p.production_date), "dd/MM/yyyy")} · {p.items?.length ?? 0} clichés
                      {p.status === "voided" && " · ANULADA"}
                    </div>
                  </div>
                  <span className={cn("num font-semibold", p.status === "voided" && "line-through")}>{formatMeters(p.meters)}</span>
                  {p.status === "valid" && (
                    <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label="Anular producción" onClick={() => setVoiding(p)}>
                      <Ban className="size-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <VoidProductionDialog production={voiding} onOpenChange={(o) => !o && setVoiding(null)} />
    </div>
  );
}

