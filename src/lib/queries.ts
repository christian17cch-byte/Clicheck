import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type ClicheOverview = Database["public"]["Views"]["cliche_overview"]["Row"];
export type Job = Database["public"]["Tables"]["jobs"]["Row"];
export type Machine = Database["public"]["Tables"]["machines"]["Row"];
export type Incident = Database["public"]["Tables"]["incidents"]["Row"];
export type EventRow = Database["public"]["Tables"]["events"]["Row"];

function check<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

export const qk = {
  all: (c: string) => ["co", c] as const,
};

export const machinesQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "machines"],
    queryFn: async () =>
      check(
        await supabase.from("machines").select("*").eq("company_id", companyId).order("name"),
      ) as Machine[],
  });

export const jobsQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "jobs"],
    queryFn: async () =>
      check(
        await supabase
          .from("jobs")
          .select("*")
          .eq("company_id", companyId)
          .order("job_number", { ascending: false }),
      ) as Job[],
  });

export const jobQuery = (companyId: string, jobId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "job", jobId],
    queryFn: async () =>
      check(
        await supabase.from("jobs").select("*").eq("company_id", companyId).eq("id", jobId).maybeSingle(),
      ) as Job | null,
  });

export const clichesQuery = (companyId: string, opts: { status?: "active" | "retired" | "all"; jobId?: string } = {}) =>
  queryOptions({
    queryKey: ["co", companyId, "cliches", opts.status ?? "all", opts.jobId ?? "any"],
    queryFn: async () => {
      let q = supabase.from("cliche_overview").select("*").eq("company_id", companyId);
      if (opts.status && opts.status !== "all") q = q.eq("status", opts.status);
      if (opts.jobId) q = q.eq("job_id", opts.jobId);
      return check(await q.order("job_number", { ascending: false }).order("code")) as ClicheOverview[];
    },
  });

export const clicheQuery = (companyId: string, clicheId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "cliche", clicheId],
    queryFn: async () =>
      check(
        await supabase
          .from("cliche_overview")
          .select("*")
          .eq("company_id", companyId)
          .eq("id", clicheId)
          .maybeSingle(),
      ) as ClicheOverview | null,
  });

export const clicheProductionsQuery = (companyId: string, clicheId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "cliche", clicheId, "productions"],
    queryFn: async () =>
      check(
        await supabase
          .from("production_items")
          .select(
            "id, meters, created_at, production:productions(id, production_date, status, meters, machine:machines(id, name))",
          )
          .eq("company_id", companyId)
          .eq("cliche_id", clicheId)
          .order("created_at", { ascending: false }),
      ),
  });

export const productionsQuery = (companyId: string, opts: { limit?: number; jobId?: string } = {}) =>
  queryOptions({
    queryKey: ["co", companyId, "productions", opts.limit ?? 50, opts.jobId ?? "any"],
    queryFn: async () => {
      let q = supabase
        .from("productions")
        .select(
          "*, machine:machines(id, name), job:jobs(id, job_number), items:production_items(id, meters, cliche:cliches(id, code, color_name, color_type))",
        )
        .eq("company_id", companyId);
      if (opts.jobId) q = q.eq("job_id", opts.jobId);
      return check(
        await q
          .order("production_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(opts.limit ?? 50),
      );
    },
  });

export const productionDailyQuery = (companyId: string, days = 31) =>
  queryOptions({
    queryKey: ["co", companyId, "production-daily", days],
    queryFn: async () =>
      check(await supabase.rpc("production_daily", { _company_id: companyId, _days: days })) as {
        day: string;
        meters: number;
      }[],
  });

export const incidentsQuery = (companyId: string, opts: { limit?: number; clicheId?: string } = {}) =>
  queryOptions({
    queryKey: ["co", companyId, "incidents", opts.limit ?? 100, opts.clicheId ?? "any"],
    queryFn: async () => {
      let q = supabase
        .from("incidents")
        .select(
          "*, cliche:cliches(id, code, color_name, color_type), job:jobs(id, job_number), machine:machines(id, name)",
        )
        .eq("company_id", companyId);
      if (opts.clicheId) q = q.eq("cliche_id", opts.clicheId);
      return check(
        await q
          .order("incident_date", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(opts.limit ?? 100),
      );
    },
  });

export const eventsQuery = (
  companyId: string,
  opts: { limit?: number; clicheId?: string; jobId?: string; type?: string } = {},
) =>
  queryOptions({
    queryKey: ["co", companyId, "events", opts.limit ?? 100, opts.clicheId ?? "", opts.jobId ?? "", opts.type ?? ""],
    queryFn: async () => {
      let q = supabase.from("events").select("*").eq("company_id", companyId);
      if (opts.clicheId) q = q.eq("cliche_id", opts.clicheId);
      if (opts.jobId) q = q.eq("job_id", opts.jobId);
      if (opts.type) q = q.eq("event_type", opts.type);
      return check(await q.order("created_at", { ascending: false }).limit(opts.limit ?? 100)) as EventRow[];
    },
  });

export const dashboardCountsQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "dashboard-counts"],
    queryFn: async () => {
      const count = async (p: PromiseLike<{ count: number | null; error: unknown }>) => {
        const r = await p;
        if (r.error) throw r.error;
        return r.count ?? 0;
      };
      const base = () =>
        supabase.from("cliche_overview").select("id", { count: "exact", head: true }).eq("company_id", companyId);
      const [jobs, active, green, yellow, orange, red] = await Promise.all([
        count(
          supabase.from("jobs").select("id", { count: "exact", head: true }).eq("company_id", companyId).eq("active", true),
        ),
        count(base().eq("status", "active")),
        count(base().eq("alert_level", "green")),
        count(base().eq("alert_level", "yellow")),
        count(base().eq("alert_level", "orange")),
        count(base().eq("alert_level", "red")),
      ]);
      return { jobs, active, green, yellow, orange, red };
    },
  });

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: unknown }).message);
    if (m.includes("duplicate key") && m.includes("job_number")) return "Ya existe un trabajo con ese número";
    if (m.includes("duplicate key") && m.includes("machines")) return "Ya existe una máquina con ese nombre";
    if (m.includes("duplicate key") && m.includes("code")) return "Ya existe un cliché con ese identificador";
    return m;
  }
  return "Ha ocurrido un error";
}

export const clicheReplacementQuery = (companyId: string, clicheId: string) =>
  queryOptions({
    queryKey: ["co", companyId, "cliche", clicheId, "replaced-by"],
    queryFn: async () =>
      check(
        await supabase
          .from("cliches")
          .select("id, code")
          .eq("company_id", companyId)
          .eq("replaces_id", clicheId)
          .maybeSingle(),
      ) as { id: string; code: string } | null,
  });
