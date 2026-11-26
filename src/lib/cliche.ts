// Domain rules for clichés: alert levels, meter formatting, color naming, production split.
export type AlertLevel = "green" | "yellow" | "orange" | "red" | "retired";
export type AlertMode = "percent" | "remaining";
export type ClicheStatus = "active" | "retired";

export interface AlertSettings {
  alert_mode: AlertMode;
  yellow_percent: number;
  orange_percent: number;
  yellow_remaining: number;
  orange_remaining: number;
}

/** Mirrors public.cliche_alert_level in the database. */
export function computeAlertLevel(
  status: ClicheStatus,
  accumulated: number,
  life: number,
  s: AlertSettings,
): AlertLevel {
  if (status === "retired") return "retired";
  if (accumulated >= life) return "red";
  if (s.alert_mode === "percent") {
    const pct = (accumulated * 100) / life;
    if (pct >= s.orange_percent) return "orange";
    if (pct >= s.yellow_percent) return "yellow";
    return "green";
  }
  const remaining = life - accumulated;
  if (remaining <= s.orange_remaining) return "orange";
  if (remaining <= s.yellow_remaining) return "yellow";
  return "green";
}

export function consumedPercent(accumulated: number, life: number): number {
  if (life <= 0) return 0;
  return Math.round((accumulated * 1000) / life) / 10;
}

export function remainingMeters(accumulated: number, life: number): number {
  return life - accumulated;
}

/** 850000 -> "850.000" (Spanish thousands separator, always grouped). */
export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(Math.round(n));
  return sign + abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatMeters(n: number | null | undefined): string {
  return `${formatNumber(n)} m`;
}

/** Compact: 1250000 -> "1,25 M m", 85000 -> "85 k m" */
export function formatMetersCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(".", ",")} M`;
  if (abs >= 10_000) return `${Math.round(n / 1000)} k`;
  return formatNumber(n);
}

/** Parses user input like "850.000", "850 000" or "850000" into an integer. Returns null if invalid. */
export function parseMeters(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? Math.round(input) : null;
  const cleaned = input.trim().replace(/[.\s_']/g, "").replace(",", ".");
  if (cleaned === "") return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned));
}

/**
 * Adds a color to a list of color names, numbering duplicates.
 * ["Cyan","Blanco"] + "Blanco" -> ["Cyan","Blanco 1","Blanco 2"].
 */
export function appendColorName(names: string[], base: string): string[] {
  const clean = base.trim();
  if (!clean) return names;
  const re = new RegExp(`^${clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?: (\\d+))?$`, "i");
  const matches = names.map((n) => re.exec(n));
  const count = matches.filter(Boolean).length;
  if (count === 0) return [...names, clean];
  let max = 0;
  matches.forEach((m) => {
    if (m) max = Math.max(max, m[1] ? Number(m[1]) : 1);
  });
  const renamed = names.map((n, i) => (matches[i] && !matches[i]![1] ? `${clean} 1` : n));
  return [...renamed, `${clean} ${Math.max(max, 1) + 1}`];
}

export interface ProductionItemInput {
  cliche_id: string;
  meters: number;
}

/**
 * Default: every active cliché receives the printed meters.
 * Excluded clichés are skipped; an override replaces the meters for that cliché.
 */
export function buildProductionItems(
  clicheIds: string[],
  excluded: ReadonlySet<string>,
  overrides: Readonly<Record<string, string | number | undefined>>,
  defaultMeters: number,
): ProductionItemInput[] {
  return clicheIds
    .filter((id) => !excluded.has(id))
    .map((id) => {
      const o = overrides[id];
      const parsed = o === undefined || o === "" ? null : parseMeters(o);
      return { cliche_id: id, meters: parsed ?? defaultMeters };
    });
}

export const COLOR_TYPES = [
  { value: "cyan", label: "Cyan", defaultName: "Cyan" },
  { value: "magenta", label: "Magenta", defaultName: "Magenta" },
  { value: "yellow", label: "Yellow", defaultName: "Yellow" },
  { value: "black", label: "Black", defaultName: "Black" },
  { value: "pantone", label: "Pantone", defaultName: "Pantone" },
  { value: "white", label: "Blanco", defaultName: "Blanco" },
  { value: "varnish", label: "Barniz", defaultName: "Barniz" },
  { value: "custom", label: "Personalizado", defaultName: "" },
] as const;
export type ColorType = (typeof COLOR_TYPES)[number]["value"];

export function colorTypeLabel(v: string): string {
  return COLOR_TYPES.find((c) => c.value === v)?.label ?? v;
}

export const RETIRE_REASONS = [
  { value: "desgaste", label: "Desgaste" },
  { value: "rotura_pelado", label: "Rotura durante el pelado" },
  { value: "rotura_maquina", label: "Rotura en máquina" },
  { value: "defecto_impresion", label: "Defecto de impresión" },
  { value: "deterioro", label: "Deterioro" },
  { value: "limpieza", label: "Problemas de limpieza" },
  { value: "color_eliminado", label: "Color eliminado del trabajo" },
  { value: "otros", label: "Otros motivos" },
] as const;

export function retireReasonLabel(v: string | null | undefined): string {
  if (!v) return "—";
  return RETIRE_REASONS.find((r) => r.value === v)?.label ?? v;
}

export const INCIDENT_TYPES = [
  { value: "rotura_pelado", label: "Rotura durante el pelado" },
  { value: "rotura_maquina", label: "Rotura en máquina" },
  { value: "defecto_impresion", label: "Defecto de impresión" },
  { value: "deterioro", label: "Deterioro" },
  { value: "limpieza", label: "Problemas de limpieza" },
  { value: "desgaste", label: "Desgaste" },
  { value: "otros", label: "Otros" },
] as const;

export function incidentTypeLabel(v: string): string {
  return INCIDENT_TYPES.find((r) => r.value === v)?.label ?? v;
}

export const ALERT_LABELS: Record<AlertLevel, string> = {
  green: "Correcto",
  yellow: "Próximo al límite",
  orange: "Vida muy avanzada",
  red: "Límite alcanzado",
  retired: "Retirado",
};

export const EVENT_LABELS: Record<string, string> = {
  produccion: "Producción",
  produccion_anulada: "Producción anulada",
  cliche_alta: "Alta de cliché",
  cliche_sustitucion: "Sustitución",
  cliche_retirada: "Retirada",
  vida_util_modificada: "Vida útil modificada",
  color_modificado: "Color modificado",
  trabajo_alta: "Alta de trabajo",
  trabajo_archivado: "Trabajo archivado",
  trabajo_reactivado: "Trabajo reactivado",
  maquina_alta: "Alta de máquina",
  maquina_activada: "Máquina activada",
  maquina_desactivada: "Máquina desactivada",
  incidencia: "Incidencia",
  incidencia_resuelta: "Incidencia resuelta",
};
