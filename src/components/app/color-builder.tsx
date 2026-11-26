import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { COLOR_TYPES, appendColorName, formatNumber, parseMeters, type ColorType } from "@/lib/cliche";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ColorChip } from "@/components/app/cliche-ui";

export interface ColorRow {
  key: string;
  color_name: string;
  color_type: ColorType;
  life: string;
  initial: string;
}

let seq = 0;
const newKey = () => `r${Date.now()}-${seq++}`;

export function useColorRows(defaultLife: number) {
  const [rows, setRows] = useState<ColorRow[]>([]);
  const add = (type: ColorType, base: string) => {
    setRows((prev) => {
      const names = appendColorName(
        prev.map((r) => r.color_name),
        base,
      );
      const updated = prev.map((r, i) => ({ ...r, color_name: names[i] ?? r.color_name }));
      return [
        ...updated,
        { key: newKey(), color_name: names[names.length - 1] ?? base, color_type: type, life: formatNumber(defaultLife), initial: "" },
      ];
    });
  };
  return { rows, setRows, add };
}

export function rowsToInsert(rows: ColorRow[], companyId: string, jobId: string) {
  return rows.map((r) => ({
    company_id: companyId,
    job_id: jobId,
    color_name: r.color_name.trim(),
    color_type: r.color_type,
    life_meters: parseMeters(r.life) ?? 0,
    accumulated_meters: parseMeters(r.initial) ?? 0,
  }));
}

export function validateRows(rows: ColorRow[]): string | null {
  for (const r of rows) {
    if (!r.color_name.trim()) return "Todos los colores necesitan un nombre";
    const life = parseMeters(r.life);
    if (!life || life <= 0) return `Vida útil no válida en ${r.color_name}`;
    if (r.initial && parseMeters(r.initial) === null) return `Metros iniciales no válidos en ${r.color_name}`;
  }
  return null;
}

const QUICK: { type: ColorType; label: string; name: string }[] = [
  { type: "cyan", label: "C", name: "Cyan" },
  { type: "magenta", label: "M", name: "Magenta" },
  { type: "yellow", label: "Y", name: "Yellow" },
  { type: "black", label: "K", name: "Black" },
  { type: "white", label: "Blanco", name: "Blanco" },
  { type: "varnish", label: "Barniz", name: "Barniz" },
];

export function ColorBuilder({
  rows,
  setRows,
  add,
}: {
  rows: ColorRow[];
  setRows: (fn: (r: ColorRow[]) => ColorRow[]) => void;
  add: (type: ColorType, base: string) => void;
}) {
  const [pantone, setPantone] = useState("");
  const [custom, setCustom] = useState("");

  const update = (key: string, patch: Partial<ColorRow>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <Button key={q.type} type="button" variant="outline" size="sm" onClick={() => add(q.type, q.name)}>
            <ColorChip type={q.type} className="size-3.5" />
            {q.label}
          </Button>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            add("cyan", "Cyan");
            add("magenta", "Magenta");
            add("yellow", "Yellow");
            add("black", "Black");
          }}
        >
          <Plus />
          CMYK
        </Button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!pantone.trim()) return;
            add("pantone", `Pantone ${pantone.trim()}`);
            setPantone("");
          }}
        >
          <Input placeholder="Pantone (p. ej. 485)" value={pantone} onChange={(e) => setPantone(e.target.value)} className="h-8" />
          <Button type="submit" size="sm" variant="secondary">
            <ColorChip type="pantone" className="size-3.5" />
            Añadir
          </Button>
        </form>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!custom.trim()) return;
            add("custom", custom.trim());
            setCustom("");
          }}
        >
          <Input placeholder="Color personalizado" value={custom} onChange={(e) => setCustom(e.target.value)} className="h-8" />
          <Button type="submit" size="sm" variant="secondary">
            <ColorChip type="custom" className="size-3.5" />
            Añadir
          </Button>
        </form>
      </div>

      {rows.length > 0 && (
        <div className="overflow-hidden rounded-md border">
          <div className="hidden grid-cols-[1fr_9rem_8rem_8rem_2rem] gap-2 border-b bg-muted px-3 py-2 text-xs font-medium text-muted-foreground sm:grid">
            <span>Color</span>
            <span>Tipo</span>
            <span>Vida útil (m)</span>
            <span>Metros iniciales</span>
            <span />
          </div>
          {rows.map((r) => (
            <div key={r.key} className="grid grid-cols-2 gap-2 border-b px-3 py-2 last:border-b-0 sm:grid-cols-[1fr_9rem_8rem_8rem_2rem] sm:items-center">
              <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                <ColorChip type={r.color_type} />
                <Input value={r.color_name} onChange={(e) => update(r.key, { color_name: e.target.value })} className="h-8" />
              </div>
              <Select value={r.color_type} onValueChange={(v) => update(r.key, { color_type: v as ColorType })}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLOR_TYPES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                inputMode="numeric"
                className="num h-8"
                value={r.life}
                onChange={(e) => update(r.key, { life: e.target.value })}
                onBlur={() => {
                  const n = parseMeters(r.life);
                  if (n) update(r.key, { life: formatNumber(n) });
                }}
                aria-label="Vida útil"
              />
              <Input
                inputMode="numeric"
                className="num h-8"
                placeholder="0"
                value={r.initial}
                onChange={(e) => update(r.key, { initial: e.target.value })}
                aria-label="Metros iniciales"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 justify-self-end"
                aria-label={`Quitar ${r.color_name}`}
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
