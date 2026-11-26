import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Factory, FileStack, Filter } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { formatMeters, type AlertLevel } from "@/lib/cliche";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { ColorChip, StatusDot } from "@/components/app/cliche-ui";

const STATUS_KEYWORDS: { words: string[]; label: string; search: { status?: "active" | "retired"; level?: Exclude<AlertLevel, "retired"> } }[] = [
  { words: ["activo", "activos"], label: "Clichés activos", search: { status: "active" } },
  { words: ["retirado", "retirados", "retirada"], label: "Clichés retirados", search: { status: "retired" } },
  { words: ["verde", "correcto", "normal"], label: "Clichés en estado correcto", search: { level: "green" } },
  { words: ["amarillo", "proximo", "próximo", "aviso"], label: "Clichés próximos al límite", search: { level: "yellow" } },
  { words: ["naranja", "avanzada", "avanzado"], label: "Clichés con vida muy avanzada", search: { level: "orange" } },
  { words: ["rojo", "limite", "límite", "superado", "agotado"], label: "Clichés que han alcanzado el límite", search: { level: "red" } },
];

function useDebounced<T>(v: T, ms = 180) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const me = useMe();
  const companyId = me.company.id;
  const navigate = useNavigate();
  const [term, setTerm] = useState("");
  const q = useDebounced(term.trim());

  useEffect(() => {
    if (!open) setTerm("");
  }, [open]);

  const enabled = open && q.length >= 1;
  const like = `%${q.replace(/[%_,()]/g, " ")}%`;

  const { data } = useQuery({
    queryKey: ["co", companyId, "search", q],
    enabled,
    queryFn: async () => {
      const [jobs, cliches, machines] = await Promise.all([
        supabase
          .from("jobs")
          .select("id, job_number, client_name, active")
          .eq("company_id", companyId)
          .or(`job_number.ilike.${like},client_name.ilike.${like}`)
          .order("job_number", { ascending: false })
          .limit(8),
        supabase
          .from("cliche_overview")
          .select("id, code, color_name, color_type, job_number, accumulated_meters, alert_level, status")
          .eq("company_id", companyId)
          .or(`code.ilike.${like},color_name.ilike.${like},job_number.ilike.${like}`)
          .order("status")
          .limit(12),
        supabase.from("machines").select("id, name").eq("company_id", companyId).ilike("name", like).limit(5),
      ]);
      return { jobs: jobs.data ?? [], cliches: cliches.data ?? [], machines: machines.data ?? [] };
    },
  });

  const lower = q.toLowerCase();
  const statusHits = lower ? STATUS_KEYWORDS.filter((s) => s.words.some((w) => w.startsWith(lower) || lower.startsWith(w))) : [];

  function go(fn: () => void) {
    onOpenChange(false);
    fn();
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
      <CommandInput
        placeholder="Nº de trabajo, color, identificador, máquina o estado…"
        value={term}
        onValueChange={setTerm}
      />
      <CommandList className="max-h-[60vh]">
        {!q && <div className="px-4 py-6 text-center text-sm text-muted-foreground">Escribe para buscar. Prueba «133265», «Pantone», «rojo» o «Novoflex».</div>}
        {q && <CommandEmpty>Sin resultados para «{q}»</CommandEmpty>}

        {statusHits.length > 0 && (
          <CommandGroup heading="Estado">
            {statusHits.map((s) => (
              <CommandItem key={s.label} value={`status-${s.label}`} onSelect={() => go(() => navigate({ to: "/cliches", search: s.search }))}>
                <Filter />
                {s.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {data && data.jobs.length > 0 && (
          <CommandGroup heading="Trabajos">
            {data.jobs.map((j) => (
              <CommandItem key={j.id} value={`job-${j.id}`} onSelect={() => go(() => navigate({ to: "/trabajos/$jobId", params: { jobId: j.id } }))}>
                <FileStack />
                <span className="num font-semibold">{j.job_number}</span>
                {j.client_name && <span className="truncate text-muted-foreground">{j.client_name}</span>}
                {!j.active && <span className="ml-auto text-xs text-muted-foreground">Archivado</span>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {data && data.cliches.length > 0 && (
          <CommandGroup heading="Clichés">
            {data.cliches.map((c) => (
              <CommandItem key={c.id} value={`cliche-${c.id}`} onSelect={() => go(() => navigate({ to: "/cliches/$clicheId", params: { clicheId: c.id! } }))}>
                <ColorChip type={c.color_type} />
                <span className="font-medium">{c.color_name}</span>
                <span className="num text-xs text-muted-foreground">{c.code}</span>
                <span className="num ml-auto text-xs text-muted-foreground">{formatMeters(c.accumulated_meters)}</span>
                <StatusDot level={c.alert_level} />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {data && data.machines.length > 0 && (
          <CommandGroup heading="Máquinas">
            {data.machines.map((m) => (
              <CommandItem key={m.id} value={`machine-${m.id}`} onSelect={() => go(() => navigate({ to: "/maquinas" }))}>
                <Factory />
                {m.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
