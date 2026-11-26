import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { errorMessage } from "@/lib/queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/app/page";
import { ColorBuilder, rowsToInsert, useColorRows, validateRows } from "@/components/app/color-builder";

export function NewJobDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const me = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [jobNumber, setJobNumber] = useState("");
  const [client, setClient] = useState("");
  const [description, setDescription] = useState("");
  const colors = useColorRows(me.company.default_life_meters);

  const m = useMutation({
    mutationFn: async () => {
      if (!jobNumber.trim()) throw new Error("Indica el número de trabajo");
      const err = validateRows(colors.rows);
      if (err) throw new Error(err);
      const { data: job, error } = await supabase
        .from("jobs")
        .insert({
          company_id: me.company.id,
          job_number: jobNumber.trim(),
          client_name: client.trim() || null,
          description: description.trim() || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (colors.rows.length) {
        const { error: e2 } = await supabase.from("cliches").insert(rowsToInsert(colors.rows, me.company.id, job.id));
        if (e2) throw e2;
      }
      return job.id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries();
      toast.success(`Trabajo ${jobNumber.trim()} creado`);
      onOpenChange(false);
      setJobNumber("");
      setClient("");
      setDescription("");
      colors.setRows(() => []);
      navigate({ to: "/trabajos/$jobId", params: { jobId: id } });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Nuevo trabajo</DialogTitle>
          <DialogDescription>Añade un cliché por cada color. Puedes repetir colores (Blanco 1, Blanco 2…).</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
          <Field label="Nº de trabajo">
            <Input autoFocus className="num text-base font-semibold" placeholder="133265" value={jobNumber} onChange={(e) => setJobNumber(e.target.value)} />
          </Field>
          <Field label="Cliente">
            <Input placeholder="Opcional" value={client} onChange={(e) => setClient(e.target.value)} />
          </Field>
        </div>
        <Field label="Descripción">
          <Input placeholder="Opcional (p. ej. caja 40x30 frutas)" value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="grid gap-2">
          <span className="text-sm font-medium">Colores / clichés</span>
          <ColorBuilder rows={colors.rows} setRows={colors.setRows} add={colors.add} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={m.isPending} onClick={() => m.mutate()}>
            {m.isPending && <Loader2 className="animate-spin" />}
            Crear trabajo{colors.rows.length ? ` con ${colors.rows.length} clichés` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AddColorsDialog({
  jobId,
  jobNumber,
  open,
  onOpenChange,
}: {
  jobId: string;
  jobNumber: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const colors = useColorRows(me.company.default_life_meters);
  const m = useMutation({
    mutationFn: async () => {
      if (!colors.rows.length) throw new Error("Añade al menos un color");
      const err = validateRows(colors.rows);
      if (err) throw new Error(err);
      const { error } = await supabase.from("cliches").insert(rowsToInsert(colors.rows, me.company.id, jobId));
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Colores añadidos");
      colors.setRows(() => []);
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Añadir colores al trabajo {jobNumber}</DialogTitle>
          <DialogDescription>Cada color nuevo es un cliché independiente que empieza con su propio contador.</DialogDescription>
        </DialogHeader>
        <ColorBuilder rows={colors.rows} setRows={colors.setRows} add={colors.add} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={m.isPending || colors.rows.length === 0} onClick={() => m.mutate()}>
            {m.isPending && <Loader2 className="animate-spin" />}
            Añadir {colors.rows.length || ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
