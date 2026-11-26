import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { myCompanyQuery } from "@/lib/company";
import { errorMessage } from "@/lib/queries";
import { formatNumber, parseMeters } from "@/lib/cliche";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/page";
import { Logo } from "@/components/app/logo";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Configura tu empresa — Clicheck" },
      { name: "description", content: "Crea la cuenta de tu empresa en Clicheck." },
      { property: "og:title", content: "Configura tu empresa — Clicheck" },
      { property: "og:description", content: "Crea la cuenta de tu empresa en Clicheck." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(myCompanyQuery);
    if (me) throw redirect({ to: "/dashboard", replace: true });
  },
  component: Onboarding,
});

function Onboarding() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [life, setLife] = useState("850.000");
  const [machines, setMachines] = useState<string[]>(["Novoflex 1"]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);

  function addMachine() {
    const v = draft.trim();
    if (!v || machines.includes(v)) return;
    setMachines([...machines, v]);
    setDraft("");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const lifeMeters = parseMeters(life);
    if (!lifeMeters || lifeMeters <= 0) {
      toast.error("Indica una vida útil válida");
      return;
    }
    setLoading(true);
    try {
      const { data: companyId, error } = await supabase.rpc("create_company", { _name: name });
      if (error) throw error;
      const { error: e2 } = await supabase.from("companies").update({ default_life_meters: lifeMeters }).eq("id", companyId);
      if (e2) throw e2;
      const list = [...machines, draft.trim()].filter(Boolean);
      if (list.length) {
        const { error: e3 } = await supabase
          .from("machines")
          .insert(Array.from(new Set(list)).map((m) => ({ company_id: companyId, name: m })));
        if (e3) throw e3;
      }
      await qc.invalidateQueries({ queryKey: myCompanyQuery.queryKey });
      toast.success("Empresa creada");
      navigate({ to: "/dashboard", replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-10">
      <form onSubmit={onSubmit} className="w-full max-w-lg rounded-xl border bg-card p-6 shadow-raised sm:p-8">
        <Logo className="mb-6" />
        <h1 className="text-2xl font-bold tracking-tight">Configura tu empresa</h1>
        <p className="mt-1 text-sm text-muted-foreground">Podrás cambiar todo esto más tarde en Configuración.</p>

        <div className="mt-6 grid gap-5">
          <Field label="Nombre de la empresa">
            <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Gráficas Levante S.L." />
          </Field>
          <Field label="Vida útil por defecto de un cliché" hint="Se propone al crear cada cliché; puedes cambiarla individualmente.">
            <div className="relative">
              <Input
                inputMode="numeric"
                value={life}
                onChange={(e) => setLife(e.target.value)}
                onBlur={() => {
                  const n = parseMeters(life);
                  if (n) setLife(formatNumber(n));
                }}
                className="num pr-10"
              />
              <span className="absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">m</span>
            </div>
          </Field>
          <div className="grid gap-2">
            <span className="text-sm font-medium">Máquinas</span>
            <div className="flex flex-wrap gap-2">
              {machines.map((m) => (
                <span key={m} className="inline-flex items-center gap-1 rounded-md border bg-secondary px-2.5 py-1 text-sm">
                  {m}
                  <button type="button" aria-label={`Quitar ${m}`} onClick={() => setMachines(machines.filter((x) => x !== m))}>
                    <X className="size-3.5 text-muted-foreground" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Novoflex 2"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addMachine();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={addMachine}>
                <Plus />
                Añadir
              </Button>
            </div>
          </div>
        </div>

        <Button type="submit" size="lg" className="mt-8 w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}Empezar
        </Button>
      </form>
    </main>
  );
}
