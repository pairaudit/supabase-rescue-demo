# Task spec (W2-01 / ACT-06 runbook, section 3)

Product: multi-tenant "Client Invoice Portal". Tables in `public`: organizations, org_memberships(user_id, org_id, role in ('member','admin')), profiles(id = auth.users.id, full_name, role text), invoices(id uuid, org_id, created_by, client_name, amount_cents int, status in ('draft','sent','paid')), webhook_events(id text primary key, received_at). Tenants: org_alpha (alice@alpha.test, admin), org_beta (bob@beta.test, member); 3 invoices each. Minimal Next.js App Router page is nice-to-have, built LAST.

| ID | Vulnerable (branch `vulnerable`) | Fix (branch `main`, 0003_hardening.sql + functions) |
|---|---|---|
| C1 | `grant select on invoices to anon, authenticated` + policy `using (true)` | revoke from anon; select only for authenticated members of the row's org via `private.is_org_member(org uuid)` (security definer, `set search_path = ''`, qualified names, schema `private` not exposed) |
| C2 | UPDATE policy USING only, no WITH CHECK (Bob moves his invoice into org_alpha) | add WITH CHECK with the same membership test |
| C3 | `public.get_org_revenue(target_org_id uuid)` SECURITY DEFINER, no check, no search_path, anon can execute | membership check, `set search_path = ''`, revoke execute from anon/public, grant to authenticated |
| C4 | admin policy trusts `auth.jwt()->'user_metadata'->>'role'`; owner can update `profiles.role` | admin check from `org_memberships.role` only; revoke column update on `profiles.role` |
| C5 | Edge Function `admin-export`: verify_jwt = true but secret-key client, never checks caller (publishable key alone returns all invoices) | authenticate user in code (`withSupabase({auth:'user'})` from `npm:@supabase/server` if it works locally, else `getClaims()`), require admin, only that org's rows, 401 without user JWT, 403 non-admin |
| C6 | Edge Function `billing-webhook`: verify_jwt = false, no signature check, forged POST marks invoice paid | HMAC-SHA256 over `${timestamp}.${rawBody}` with `WEBHOOK_SIGNING_SECRET`, constant-time compare, reject > 300 s, idempotency via `webhook_events` (duplicate = 200, no side effect) |

Scripts: `scripts/write-env.mjs`, `scripts/seed-users.mjs` (idempotent), `scripts/verify.mjs` (real attacks; EXPLOITED/BLOCKED/INCONCLUSIVE with one-line evidence; last line exactly `SUMMARY state=<branch> exploited=<n>/6 blocked=<n>/6 inconclusive=<n>`; `--expect vulnerable|hardened`; `--mock vulnerable|hardened`). npm: `db:reset`, `seed`, `verify`, `verify:vuln`, `verify:hard`.
Docs: README (what/how to run/C1..C6 table/`git diff vulnerable main -- supabase/`/"Need this for your app?" with `<WEBSITE>`, `<EMAIL>`, `<BOOKING_LINK>` placeholders), `docs/SAMPLE-DIAGNOSTIC-REPORT.md` (evidence from a real run, stated as a demo), optional `.github/workflows/verify.yml`.

Acceptance (paste real output): A1 vulnerable `SUMMARY state=vulnerable exploited=6/6 blocked=0/6 inconclusive=0`, exit 0 · A2 main `SUMMARY state=main exploited=0/6 blocked=6/6 inconclusive=0`, exit 0 · A3 `git diff --stat vulnerable main` touches only 0003_hardening.sql, the two functions, the Supabase config file, docs · A4 gitleaks "no leaks found" and `git ls-files | grep -i env` only `.env.example` · A5 `npm run verify -- --mock vulnerable` prints the MOCK banner.
