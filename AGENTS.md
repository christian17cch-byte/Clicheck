<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Clicheck architecture
- Multi-tenancy: every business table carries `company_id`; RLS uses `public.is_company_member()` / `has_company_role()`. Roles live in `company_members`, never on profiles. Why: strict data separation between companies.
- Cliché meters, retirements, replacements and production voids change only through the SECURITY DEFINER RPCs (`register_production`, `void_production`, `retire_cliche`, `replace_cliche`), which set the `clicheck.internal` flag; a trigger rejects direct edits. Why: accumulated meters must always match the production history.
- History is written by database triggers into `events`; productions are voided, never deleted. Why: full traceability regardless of which client writes.
- Alert-level rules exist in SQL (`cliche_alert_level`, used by the `cliche_overview` view) and mirrored in `src/lib/cliche.ts` (tested); change both together.
- App pages live under `src/routes/_authenticated/_app/` (layout ensures a company exists, else `/onboarding`); query keys start with `["co", companyId]`.
