import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field } from "@/components/app/page";
import { Logo } from "@/components/app/logo";
import { SocialButtons } from "@/components/app/auth-buttons";

const searchSchema = z.object({ redirect: z.string().optional() });

function safePath(p: string | undefined): string {
  if (p && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/auth")) return p;
  return "/dashboard";
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Acceder — Clicheck" },
      { name: "description", content: "Inicia sesión o crea la cuenta de tu empresa en Clicheck." },
      { property: "og:title", content: "Acceder — Clicheck" },
      { property: "og:description", content: "Inicia sesión o crea la cuenta de tu empresa en Clicheck." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: safePath(search.redirect), replace: true });
  },
  component: AuthPage,
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"login" | "signup" | "forgot">("login");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  const done = () => navigate({ to: safePath(search.redirect), replace: true });

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      toast.error(error.message === "Invalid login credentials" ? "Email o contraseña incorrectos" : error.message);
      return;
    }
    done();
  }

  async function onSignup(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message.includes("already registered") ? "Ya existe una cuenta con ese email" : error.message);
      return;
    }
    if (!data.session) {
      toast.success("Revisa tu correo para confirmar la cuenta");
      return;
    }
    navigate({ to: "/onboarding", replace: true });
  }

  async function onForgot(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Te hemos enviado un enlace para restablecer la contraseña");
    setTab("login");
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar text-sidebar-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="bg-registration absolute inset-0 opacity-70" />
        <Logo className="relative" />
        <div className="relative max-w-md">
          <div className="mb-8 flex h-40 items-end gap-3">
            {[
              { c: "bg-ink-cyan", h: "h-[85%]" },
              { c: "bg-ink-magenta", h: "h-[62%]" },
              { c: "bg-ink-yellow", h: "h-[94%]" },
              { c: "bg-sidebar-foreground", h: "h-[40%]" },
              { c: "bg-pantone", h: "h-[72%]" },
            ].map((b, i) => (
              <div key={i} className="flex h-full w-12 flex-col justify-end rounded-sm bg-sidebar-accent">
                <div className={`${b.c} ${b.h} animate-rise rounded-sm`} style={{ animationDelay: `${i * 80}ms` }} />
              </div>
            ))}
          </div>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight [font-stretch:110%]">
            Cada cliché cuenta
          </h1>
          <p className="mt-4 text-sidebar-muted">
            Registra el parte diario en segundos y sabe en todo momento qué clichés están cerca del final de su vida útil.
          </p>
        </div>
        <p className="num relative text-xs text-sidebar-muted">C · M · Y · K · PANTONE · BLANCO · BARNIZ</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 lg:hidden" />
          {tab === "forgot" ? (
            <form onSubmit={onForgot} className="grid gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">Recuperar contraseña</h2>
                <p className="mt-1 text-sm text-muted-foreground">Te enviaremos un enlace a tu email.</p>
              </div>
              <Field label="Email">
                <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Button type="submit" size="lg" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}Enviar enlace
              </Button>
              <Button type="button" variant="ghost" onClick={() => setTab("login")}>
                Volver
              </Button>
            </form>
          ) : (
            <Tabs value={tab} onValueChange={(v) => setTab(v as "login" | "signup")}>
              <TabsList className="mb-6 grid w-full grid-cols-2">
                <TabsTrigger value="login">Iniciar sesión</TabsTrigger>
                <TabsTrigger value="signup">Crear cuenta</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={onLogin} className="grid gap-4">
                  <Field label="Email">
                    <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </Field>
                  <Field label="Contraseña">
                    <Input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </Field>
                  <Button type="submit" size="lg" disabled={loading}>
                    {loading && <Loader2 className="animate-spin" />}Entrar
                  </Button>
                  <button type="button" onClick={() => setTab("forgot")} className="justify-self-start text-sm text-primary hover:underline">
                    ¿Has olvidado la contraseña?
                  </button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={onSignup} className="grid gap-4">
                  <Field label="Tu nombre">
                    <Input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                  </Field>
                  <Field label="Email">
                    <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </Field>
                  <Field label="Contraseña" hint="Mínimo 8 caracteres">
                    <Input type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </Field>
                  <Button type="submit" size="lg" disabled={loading}>
                    {loading && <Loader2 className="animate-spin" />}Crear cuenta
                  </Button>
                </form>
              </TabsContent>

              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />o<span className="h-px flex-1 bg-border" />
              </div>
              <SocialButtons onSignedIn={done} />
            </Tabs>
          )}
        </div>
      </main>
    </div>
  );
}
