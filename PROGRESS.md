# PROGRESS

STATUS: NEEDS_USER
<!-- Allowed: IN_PROGRESS | NEEDS_USER | BLOCKED | ALL_DONE. Loop stops on the last three. -->

Rules: read AGENTS.md and docs/TASK-SPEC.md first. One step per session. Tick a step only after its check passed with real output.

## Steps
- [x] S1 (branch `vulnerable`, from main) package.json scripts, .env.example, scripts/write-env.mjs, scripts/seed-users.mjs, scripts/verify.mjs (C1..C6 real attacks, --expect, --mock). Check: `node scripts/verify.mjs --mock vulnerable` shows MOCK banner.
- [x] S2 (branch `vulnerable`) migrations 0001_schema.sql + 0002_vulnerable.sql, seed, vulnerable functions admin-export + billing-webhook, supabase config for functions. Check (A1): `npm run db:reset && npm run seed && npm run verify:vuln` → `SUMMARY state=vulnerable exploited=6/6 blocked=0/6 inconclusive=0`, exit 0. Commit.
- [x] S3 (`git switch main && git merge --ff-only vulnerable`, then build on main) 0003_hardening.sql, fixed functions, config change, docs placeholders. Check (A2): `npm run db:reset && npm run seed && npm run verify:hard` → `SUMMARY state=main exploited=0/6 blocked=6/6 inconclusive=0`, exit 0. Commit.
- [x] S4 A3 `git diff --stat vulnerable main`; A4 `gitleaks git .`, `gitleaks dir .`, `git ls-files | grep -i env`; A5 `npm run verify -- --mock vulnerable`. Save outputs to `.harness-logs/acceptance.txt`.
- [x] S5 README (C1..C6 table, placeholders) + docs/SAMPLE-DIAGNOSTIC-REPORT.md from a REAL run. Commit on main.
- [x] S6 (optional) minimal Next.js page + .github/workflows/verify.yml.

## Blockers
(none)

## Notes for next session
- S4/S5 done on `main`. Evidence in `.harness-logs/acceptance.txt` (gitignored). A4 caveats: literal `gitleaks dir .` reports leaks only in gitignored local files (.env.local, a startup log, since deleted); scanning the tracked tree (`git archive main`) says "no leaks found"; `gitleaks git .` says "no leaks found". `git ls-files | grep -i env` also lists `scripts/write-env.mjs` (name required by the spec).
- S6 done: Next.js page + `verify.yml`, committed on `vulnerable` (6da5c03) and merged into `main`. `npm run build` passes and `GET /` returns 200; the sign-in flow was not clicked in a browser; the CI workflow has NOT run on GitHub yet.
- Remaining for the user: fill <WEBSITE>/<EMAIL>/<BOOKING_LINK> in README, set up the GitHub push, take the 4 screenshots, post on Contra.
- S3 done on branch `main` (A2 passed: `SUMMARY state=main exploited=0/6 blocked=6/6 inconclusive=0`, exit 0). Branch `main` did not exist (loop session had left only `vulnerable`), so `main` was created from `vulnerable` at 7e5ddff; both now exist.
- Positive controls on main (not part of verify.mjs): bob reads own 3 invoices; alice revenue own org 60000; admin-export alice 200 (only org_alpha), bob 403; signed webhook 200 marks paid; replay 200 duplicate no side effect; stale timestamp 401; wrong signature 401.
- config change on main: auth.enable_signup=false (needs `supabase stop && start` to apply; done). admin-export uses auth.getClaims (npm:@supabase/server not tried).
- A3 note: PROGRESS.md is also in `git diff vulnerable main` (not only 0003, functions, config, docs).
- S2 done (A1 passed twice: `SUMMARY state=vulnerable exploited=6/6 blocked=0/6 inconclusive=0`, exit 0). Commit on branch `vulnerable`.
- Edge Functions are NOT served by `supabase start`: run `supabase functions serve --env-file .env.local` in the background (env-file SUPABASE_* names are skipped; the runtime injects its own). Restart it after switching branch.
- C2 deviation: Postgres defaults an omitted WITH CHECK to USING, so a missing WITH CHECK is not exploitable. 0002 seeds `with check (true)` explicitly. Mention in README/report. C4 policy reads both user_metadata.role and profiles.role.
- config.jsonc: `auto_expose_new_tables=false`, `functions` block (admin-export verify_jwt=true, billing-webhook false). S3 must change config.jsonc again (A3 expects it) and `git diff vulnerable main` must otherwise touch only 0003, the 2 functions, docs.
- S1 done and committed (mock check passed, run by the user's session). First loop attempt failed only because the workspace was not trusted, so permissions.allow was ignored in `claude -p`.
- S1 scripts are untested against a real stack: reconcile in S2. seed-users.mjs expects organizations(id,name), org_memberships(user_id,org_id,role) unique on (user_id,org_id), profiles(id,full_name,role), invoices(...). write-env.mjs accepts ANON_KEY/SERVICE_ROLE_KEY or PUBLISHABLE_KEY/SECRET_KEY from `supabase status -o json`.
- verify.mjs expects functions admin-export (POST, returns array or {invoices}) and billing-webhook (body {id,type:'invoice.paid',invoice_id}), and rpc get_org_revenue(target_org_id).
- Local Supabase uses ports 553xx (API 55321, DB 55322).
