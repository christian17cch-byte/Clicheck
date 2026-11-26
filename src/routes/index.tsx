import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

// "/" has no page of its own: signed-in users go to the dashboard, others to sign-in.
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Clicheck — Control de clichés flexográficos" },
      {
        name: "description",
        content: "Aplicación para controlar los metros impresos y la vida útil de cada cliché flexográfico.",
      },
      { property: "og:title", content: "Clicheck — Control de clichés flexográficos" },
      {
        property: "og:description",
        content: "Aplicación para controlar los metros impresos y la vida útil de cada cliché flexográfico.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    throw redirect({ to: data.user ? "/dashboard" : "/auth", replace: true });
  },
  component: () => null,
});
