import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { myCompanyQuery, useMe } from "@/lib/company";
import { errorMessage } from "@/lib/queries";
import { ALERT_LABELS, computeAlertLevel, formatMeters, formatNumber, parseMeters, type AlertMode } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, PageHeader, Panel } from "@/components/app/page";
import { LifeBar, StatusBadge } from "@/components/app/cliche-ui";

export const Route = createFileRoute("/_authenticated/_app/configuracion")({
  head: () => ({
    meta: [
      { title: "Configuración — Clicheck" },
      { name: "description", content: "Datos de la empresa, vida útil por defecto y límites de alerta." },
      { property: "og:title", content: "Configuración — Clicheck" },
      { property: "og:description", content: "Datos de la empresa, vida útil por defecto y límites de alerta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

const ROLE_LABEL = { owner: "Propietario", admin: "Administrador", operator: "Operario", viewer: "Consulta" } as const;

function MetersInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <Input
        inputMode="numeric"
        className="num pr-8"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => {
          const n = parseMeters(value);
          if (n !== null) onChange(formatNumber(n));
        }}
      />
      <span className="absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">m</span>
    </div>
  );
}

function SettingsPage() {
  const me = useMe();
  const c = me.company;
  const qc = useQueryClient();
  const canEdit = me.role === "owner" || me.role === "admin";
  const [name, setName] = useState(c.name);
  const [life, setLife] = useState(formatNumber(c.default_life_meters));
  const [mode, setMode] = useState<AlertMode>(c.alert_mode);
  const [yp, setYp] = useState(String(c.yellow_percent));
  const [op, setOp] = useState(String(c.orange_percent));
  const [yr, setYr] = useState(formatNumber(c.yellow_remaining));
  const [or, setOr] = useState(formatNumber(c.orange_remaining));

  const settings = {
    alert_mode: mode,
    yellow_percent: Number(yp.replace(",", ".")) || 0,
    orange_percent: Number(op.replace(",", ".")) || 0,
    yellow_remaining: parseMeters(yr) ?? 0,
    orange_remaining: parseMeters(or) ?? 0,
  };
  const exampleLife = parseMeters(life) ?? 850000;
  const samples = [0.5, 0.72, 0.8, 0.92, 1.02].map((f) => Math.round(exampleLife * f));

  const save = useMutation({
    mutationFn: async () => {
      const lifeN = parseMeters(life);
      if (!name.trim()) throw new Error("Indica el nombre de la empresa");
      if (!lifeN || lifeN <= 0) throw new Error("Vida útil por defecto no válida");
      if (settings.yellow_percent <= 0 || settings.yellow_percent >= settings.orange_percent || settings.orange_percent >= 100)
        throw new Error("Los porcentajes deben cumplir: 0 < amarillo < naranja < 100");
      if (settings.orange_remaining < 0 || settings.yellow_remaining <= settings.orange_remaining)
        throw new Error("Los metros de aviso amarillo deben ser mayores que los de naranja");
      const { error } = await supabase
        .from("companies")
        .update({ name: name.trim(), default_life_meters: lifeN, ...settings })
        .eq("id", c.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: myCompanyQuery.queryKey });
      await qc.invalidateQueries();
      toast.success("Configuración guardada");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="animate-rise">
      <PageHeader title="Configuración" description="Ajusta los valores de tu empresa. No son fijos: cada empresa define los suyos." />
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid gap-4">
          <Panel title="Empresa">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre">
                <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} />
              </Field>
              <Field label="Vida útil por defecto" hint="Se propone al dar de alta cada cliché.">
                <MetersInput value={life} onChange={setLife} />
              </Field>
            </div>
          </Panel>

          <Panel title="Alertas de vida útil">
            <div className="mb-4 grid grid-cols-2 gap-2">
              {(
                [
                  ["remaining", "Por metros restantes", "Avisa cuando queden X metros"],
                  ["percent", "Por % consumido", "Avisa al consumir un % de la vida"],
                ] as const
              ).map(([v, l, d]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMode(v)}
                  className={cn(
                    "rounded-md border p-3 text-left transition-colors",
                    mode === v ? "border-primary bg-primary-soft" : "bg-background hover:bg-muted",
                  )}
                >
                  <div className="text-sm font-semibold">{l}</div>
                  <div className="text-xs text-muted-foreground">{d}</div>
                </button>
              ))}
            </div>
            {mode === "remaining" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={<span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-warn" /> Amarillo cuando queden</span>}>
                  <MetersInput value={yr} onChange={setYr} />
                </Field>
                <Field label={<span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-high" /> Naranja cuando queden</span>}>
                  <MetersInput value={or} onChange={setOr} />
                </Field>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={<span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-warn" /> Amarillo desde</span>}>
                  <div className="relative">
                    <Input inputMode="decimal" className="num pr-8" value={yp} onChange={(e) => setYp(e.target.value)} />
                    <span className="absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">%</span>
                  </div>
                </Field>
                <Field label={<span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-high" /> Naranja desde</span>}>
                  <div className="relative">
                    <Input inputMode="decimal" className="num pr-8" value={op} onChange={(e) => setOp(e.target.value)} />
                    <span className="absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">%</span>
                  </div>
                </Field>
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-critical" /> Rojo
              </span>{" "}
              siempre al alcanzar o superar la vida útil del cliché.
            </p>
          </Panel>

          <div className="flex justify-end">
            <Button size="lg" onClick={() => save.mutate()} disabled={!canEdit || save.isPending}>
              {save.isPending && <Loader2 className="animate-spin" />}
              Guardar cambios
            </Button>
          </div>
        </div>

        <div className="grid content-start gap-4">
          <Panel title={`Vista previa · cliché de ${formatMeters(exampleLife)}`}>
            <ul className="grid gap-3">
              {samples.map((acc) => {
                const lvl = computeAlertLevel("active", acc, exampleLife, settings);
                return (
                  <li key={acc}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="num">
                        {formatMeters(acc)} · quedan {formatMeters(exampleLife - acc)}
                      </span>
                      <StatusBadge level={lvl} />
                    </div>
                    <LifeBar accumulated={acc} life={exampleLife} level={lvl} />
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Leyenda: {Object.values(ALERT_LABELS).slice(0, 4).join(" · ")}</p>
          </Panel>
          <Panel title="Cuenta">
            <dl className="grid gap-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="truncate">{me.email}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Rol</dt>
                <dd>{ROLE_LABEL[me.role]}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Plan</dt>
                <dd>Versión inicial</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}
