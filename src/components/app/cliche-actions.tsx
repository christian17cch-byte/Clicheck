import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RETIRE_REASONS, formatMeters, formatNumber, parseMeters } from "@/lib/cliche";
import { errorMessage } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/app/page";
import { ColorChip } from "@/components/app/cliche-ui";

export interface ClicheLite {
  id: string;
  code: string;
  color_name: string;
  color_type: string;
  accumulated_meters: number;
  life_meters: number;
}

const today = () => new Date().toISOString().slice(0, 10);

export function RetireDialog({
  cliche,
  mode,
  open,
  onOpenChange,
  onDone,
  initialReason,
}: {
  cliche: ClicheLite | null;
  mode: "retire" | "replace";
  initialReason?: string | undefined;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onDone?: (newId?: string) => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState<string>(initialReason ?? "desgaste");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(today());
  const [life, setLife] = useState("");

  const m = useMutation({
    mutationFn: async () => {
      if (!cliche) return undefined;
      if (mode === "retire") {
        const { error } = await supabase.rpc("retire_cliche", { _cliche_id: cliche.id, _reason: reason, _notes: notes, _date: date });
        if (error) throw error;
        return undefined;
      }
      const lifeMeters = life ? parseMeters(life) : cliche.life_meters;
      if (!lifeMeters || lifeMeters <= 0) throw new Error("Vida útil no válida");
      const { data, error } = await supabase.rpc("replace_cliche", {
        _cliche_id: cliche.id,
        _reason: reason,
        _notes: notes,
        _date: date,
        _life_meters: lifeMeters,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: async (newId) => {
      await qc.invalidateQueries();
      toast.success(mode === "retire" ? "Cliché retirado. Su historial se conserva." : "Cliché sustituido. El nuevo empieza en 0 m.");
      onOpenChange(false);
      setNotes("");
      setLife("");
      onDone?.(newId);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "retire" ? "Retirar cliché" : "Sustituir cliché"}</DialogTitle>
          <DialogDescription>
            {mode === "retire"
              ? "El cliché deja de recibir metros. Su historial y metros acumulados se conservan."
              : "El cliché actual se retira con su historial y se crea uno nuevo del mismo color con el contador a cero."}
          </DialogDescription>
        </DialogHeader>
        {cliche && (
          <div className="flex items-center gap-3 rounded-md border bg-muted/50 px-3 py-2.5">
            <ColorChip type={cliche.color_type} className="size-5" />
            <div className="min-w-0">
              <div className="font-semibold">{cliche.color_name}</div>
              <div className="num text-xs text-muted-foreground">
                {cliche.code} · {formatMeters(cliche.accumulated_meters)} de {formatMeters(cliche.life_meters)}
              </div>
            </div>
          </div>
        )}
        <div className="grid gap-4">
          <Field label="Motivo">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RETIRE_REASONS.filter((r) => mode === "retire" || r.value !== "color_eliminado").map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {mode === "replace" && (
            <Field label="Vida útil del nuevo cliché" hint={cliche ? `Por defecto, la misma: ${formatNumber(cliche.life_meters)} m` : undefined}>
              <Input inputMode="numeric" className="num" placeholder={cliche ? formatNumber(cliche.life_meters) : ""} value={life} onChange={(e) => setLife(e.target.value)} />
            </Field>
          )}
          <Field label="Observaciones">
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant={mode === "retire" ? "destructive" : "default"} disabled={m.isPending} onClick={() => m.mutate()}>
            {m.isPending && <Loader2 className="animate-spin" />}
            {mode === "retire" ? "Retirar" : "Sustituir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function EditLifeDialog({
  cliche,
  open,
  onOpenChange,
}: {
  cliche: ClicheLite | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const qc = useQueryClient();
  const [life, setLife] = useState("");
  useEffect(() => {
    if (open && cliche) setLife(formatNumber(cliche.life_meters));
  }, [open, cliche]);
  const m = useMutation({
    mutationFn: async () => {
      const n = parseMeters(life);
      if (!cliche || !n || n <= 0) throw new Error("Vida útil no válida");
      const { error } = await supabase.from("cliches").update({ life_meters: n }).eq("id", cliche.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Vida útil actualizada");
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Vida útil estimada</DialogTitle>
          <DialogDescription>El cambio queda registrado en el historial del cliché.</DialogDescription>
        </DialogHeader>
        <Field label="Metros">
          <div className="relative">
            <Input autoFocus inputMode="numeric" className="num pr-8" value={life} onChange={(e) => setLife(e.target.value)} />
            <span className="absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">m</span>
          </div>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={m.isPending} onClick={() => m.mutate()}>
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
