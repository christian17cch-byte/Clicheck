import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { clichesQuery, errorMessage, jobsQuery, machinesQuery } from "@/lib/queries";
import { INCIDENT_TYPES } from "@/lib/cliche";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/app/page";

const NONE = "__none";
const today = () => new Date().toISOString().slice(0, 10);

export function IncidentDialog({
  open,
  onOpenChange,
  preset,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  preset?: { clicheId?: string; jobId?: string };
}) {
  const me = useMe();
  const cid = me.company.id;
  const qc = useQueryClient();
  const [date, setDate] = useState(today());
  const [type, setType] = useState<string>("defecto_impresion");
  const [jobId, setJobId] = useState<string>(preset?.jobId ?? NONE);
  const [clicheId, setClicheId] = useState<string>(preset?.clicheId ?? NONE);
  const [machineId, setMachineId] = useState<string>(NONE);
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (open) {
      setJobId(preset?.jobId ?? NONE);
      setClicheId(preset?.clicheId ?? NONE);
    }
  }, [open, preset?.jobId, preset?.clicheId]);

  const jobs = useQuery({ ...jobsQuery(cid), enabled: open });
  const machines = useQuery({ ...machinesQuery(cid), enabled: open });
  const cliches = useQuery({ ...clichesQuery(cid, { jobId: jobId === NONE ? "" : jobId }), enabled: open && jobId !== NONE });

  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("incidents").insert({
        company_id: cid,
        incident_date: date,
        incident_type: type,
        description: description.trim() || null,
        job_id: jobId === NONE ? null : jobId,
        cliche_id: clicheId === NONE ? null : clicheId,
        machine_id: machineId === NONE ? null : machineId,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Incidencia registrada");
      setDescription("");
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar incidencia</DialogTitle>
          <DialogDescription>Queda en el historial del cliché, del trabajo y de la empresa.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Tipo">
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INCIDENT_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Trabajo">
            <Select
              value={jobId}
              onValueChange={(v) => {
                setJobId(v);
                setClicheId(NONE);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Sin trabajo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Sin trabajo</SelectItem>
                {jobs.data?.map((j) => (
                  <SelectItem key={j.id} value={j.id}>
                    {j.job_number}
                    {j.client_name ? ` · ${j.client_name}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Cliché">
            <Select value={clicheId} onValueChange={setClicheId} disabled={jobId === NONE}>
              <SelectTrigger>
                <SelectValue placeholder="Sin cliché" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Sin cliché concreto</SelectItem>
                {cliches.data?.map((c) => (
                  <SelectItem key={c.id} value={c.id!}>
                    {c.color_name} · {c.code}
                    {c.status === "retired" ? " (retirado)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Máquina">
            <Select value={machineId} onValueChange={setMachineId}>
              <SelectTrigger>
                <SelectValue placeholder="Sin máquina" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Sin máquina</SelectItem>
                {machines.data?.map((mm) => (
                  <SelectItem key={mm.id} value={mm.id}>
                    {mm.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <Field label="Descripción">
          <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Qué ha pasado" />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={m.isPending} onClick={() => m.mutate()}>
            {m.isPending && <Loader2 className="animate-spin" />}
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
