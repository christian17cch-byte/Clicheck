import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/queries";
import { formatMeters } from "@/lib/cliche";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/app/page";

export function VoidProductionDialog({
  production,
  onOpenChange,
}: {
  production: { id: string; meters: number; job?: { job_number: string } | null } | null;
  onOpenChange: (o: boolean) => void;
}) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      if (!production) return;
      const { error } = await supabase.rpc("void_production", { _production_id: production.id, _reason: reason });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success("Producción anulada. Los metros se han descontado de los clichés.");
      setReason("");
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={!!production} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Anular producción</DialogTitle>
          <DialogDescription>
            {production && (
              <>
                Se descontarán {formatMeters(production.meters)} de los clichés del trabajo {production.job?.job_number}. El registro
                no se borra: queda marcado como anulado en el historial.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <Field label="Motivo">
          <Textarea autoFocus rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="p. ej. metros mal introducidos" />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" disabled={!reason.trim() || m.isPending} onClick={() => m.mutate()}>
            Anular
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
