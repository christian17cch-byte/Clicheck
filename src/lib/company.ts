import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Company = Database["public"]["Tables"]["companies"]["Row"];
export type AppRole = Database["public"]["Enums"]["app_role"];

export interface Me {
  userId: string;
  email: string | null;
  fullName: string | null;
  role: AppRole;
  company: Company;
}

export const myCompanyQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me | null> => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) return null;
    const { data, error } = await supabase
      .from("company_members")
      .select("role, company:companies(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data || !data.company) return null;
    return {
      userId: user.id,
      email: user.email ?? null,
      fullName: (user.user_metadata?.["full_name"] as string | undefined) ?? null,
      role: data.role,
      company: data.company as Company,
    };
  },
  staleTime: 60_000,
});

/** Only usable under the /_authenticated/_app layout, which guarantees a company. */
export function useMe(): Me {
  const { data } = useSuspenseQuery(myCompanyQuery);
  if (!data) throw new Error("Sin empresa");
  return data;
}
