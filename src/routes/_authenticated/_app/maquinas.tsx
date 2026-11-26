import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Factory, Pencil, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/company";
import { errorMessage, machinesQuery, productionsQuery, type Machine } from "@/lib/queries";
import { formatMeters } from "@/lib/cliche";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, Field, PageHeader } from "@/components/app/page";

export const Route = createFileRoute("/_authenticated/_app/maquinas")({
  head: () => ({
    meta: [
      { title: "Máquinas — Clicheck" },
      { name: "description", content: "Máquinas de impresión de la empresa y su producción reciente." },
      { property: "og:title", content: "Máquinas — Clicheck" },
      { property: "og:description", content: "Máquinas de impresión de la empresa y su producción reciente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MachinesPage,
});

function MachinesPage() {
  const me = useMe();
  const cid = me.company.id;
  const qc = useQueryClient();
  const { data: machines } = useSuspenseQuery(machinesQuery(cid));
  const { data: productions } = useSuspenseQuery(productionsQuery(cid, { limit: 1000 }));
  const [editing, setEditing] = useState<Machine | "new" | null>(null);

  const stats = useMemo(() => {
    const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    const m = new Map<string, { meters30: number; runs30: number }>();
    productions.forEach((p) => {
      if (p.status !== "valid" || p.production_date < since) return;
      const cur = m.get(p.machine_id) ?? { meters30: 0, runs30: 0 };
      cur.meters30 += p.meters;
      cur.runs30 += 1;
      m.set(p.machine_id, cur);
    });
    return m;
  }, [productions]);

  const toggle = useMutation({
    mutationFn: async (mm: Machine) => {
      const { error } = await supabase.from("machines").update({ active: !mm.active }).eq("id", mm.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries(),
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="animate-rise">
      <PageHeader
        title="Máquinas"
        description="Cada máquina es independiente aunque sea de la misma marca y modelo."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus /> Nueva máquina
          </Button>
        }
      />
      {machines.length === 0 ? (
        <EmptyState icon={<Factory />} title="Sin máquinas" description="Crea tus máquinas para poder registrar producción." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {machines.map((mm) => {
            const s = stats.get(mm.id);
            return (
              <div key={mm.id} className={cn("rounded-lg border bg-card p-4 shadow-card", !mm.active && "opacity-60")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-md bg-sidebar text-sidebar-primary">
                      <Factory className="size-5" />
                    </span>
                    <div>
                      <div className="font-semibold">{mm.name}</div>
                      <div className="text-xs text-muted-foreground">{mm.description || (mm.active ? "Activa" : "Desactivada")}</div>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="size-8" aria-label="Editar" onClick={() => setEditing(mm)}>
                    <Pencil className="size-4" />
                  </Button>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                  <div className="rounded-md bg-muted px-3 py-2">
                    <div className="eyebrow">Metros 30 días</div>
                    <div className="num font-semibold">{formatMeters(s?.meters30 ?? 0)}</div>
                  </div>
                  <div className="rounded-md bg-muted px-3 py-2">
                    <div className="eyebrow">Registros</div>
                    <div className="num font-semibold">{s?.runs30 ?? 0}</div>
                  </div>
                </div>
                <label className="mt-4 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Disponible para registrar</span>
                  <Switch checked={mm.active} onCheckedChange={() => toggle.mutate(mm)} />
                </label>
              </div>
            );
          })}
        </div>
      )}
      <MachineDialog machine={editing} onClose={() => setEditing(null)} companyId={cid} />
    </div>
  );
}

function MachineDialog({ machine, onClose, companyId }: { machine: Machine | "new" | null; onClose: () => void; companyId: string }) {
  const qc = useQueryClient();
  const isNew = machine === "new";
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [key, setKey] = useState<string | null>(null);
  const k = machine === null ? null : isNew ? "new" : machine.id;
  if (k !== key) {
    setKey(k);
    setName(machine && machine !== "new" ? machine.name : "");
    setDesc(machine && machine !== "new" ? (machine.description ?? "") : "");
  }

  const m = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error("Indica un nombre");
      if (isNew) {
        const { error } = await supabase.from("machines").insert({ company_id: companyId, name: name.trim(), description: desc.trim() || null });
        if (error) throw error;
      } else if (machine) {
        const { error } = await supabase.from("machines").update({ name: name.trim(), description: desc.trim() || null }).eq("id", machine.id);
        if (error) throw error;
      }
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success(isNew ? "Máquina creada" : "Máquina actualizada");
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open={machine !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{isNew ? "Nueva máquina" : "Editar máquina"}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            m.mutate();
          }}
        >
          <Field label="Nombre">
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Novoflex 3" />
          </Field>
          <Field label="Descripción">
            <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Opcional (modelo, nº de cuerpos…)" />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={m.isPending}>
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
