import { createFileRoute, redirect } from "@tanstack/react-router";
import { myCompanyQuery } from "@/lib/company";
import { AppShell } from "@/components/app/app-shell";

export const Route = createFileRoute("/_authenticated/_app")({
  beforeLoad: async ({ context }) => {
    const me = await context.queryClient.ensureQueryData(myCompanyQuery);
    if (!me) throw redirect({ to: "/onboarding", replace: true });
    return { me };
  },
  component: AppShell,
});
