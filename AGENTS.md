<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# Project Rules

- `IonPage`, `IonHeader`, and `IonContent` should preferably only be used in app route files under `src/routes`. Exception: `IonContent` may be used inside `IonModal` components.

# Domain Rules

- Schedules: there is NO midweek meeting during weeks that contain a circuit assembly or convention. Schedule/PDF exports intentionally omit meeting assignment rows for those weeks (they show an event banner instead). Do not "fix" this.
- Month-based schedule exports only include weeks whose Monday falls within the selected calendar month. Weekend meetings occurring on the 1st–2nd of the month (when that week began in the previous month) are intentionally excluded from that month's export. Do not "fix" this.
- The branch report's Average Weekend Meeting Attendance uses the same rule: it averages only weeks whose Monday falls within the report month. Weekend meetings on the 1st–2nd (week began in the previous month) are excluded, and weeks starting on the 29th–31st are included even though their weekend falls in the next month. Do not "fix" this.

## Proclaimer WebRTC Sharing

- Sharing uses Supabase Realtime Broadcast (`share-session:<code>`), not Postgres Changes; it does not require table publications.
- All Supabase backend code is maintained in the separate `orderly` repo under `packages/proclaimer/supabase/` (in this workspace: `../orderly/packages/proclaimer/supabase/`). Keep Edge Functions, migrations, and backend tests together there; do not add them to orderlyapps.
- The frontend invokes the `turn-credentials` Edge Function and requires a signed-in, non-anonymous Supabase user on both devices. The backend issues short-lived Cloudflare credentials and limits requests to 10 per user per 10 minutes. Permanent TURN secrets and the Supabase service-role key must never be exposed to the frontend.
- Run frontend WebRTC and sharing UI regression tests with `vp test run` from this repo's `packages/proclaimer`. Backend setup, migration, deployment, and test instructions are in the orderly repo's `AGENTS.md`. Remote changes require explicit user approval.
