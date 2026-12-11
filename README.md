# supabase-rescue-demo

[![verify (main, hardened)](https://github.com/pairaudit/supabase-rescue-demo/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/pairaudit/supabase-rescue-demo/actions/workflows/verify.yml?query=branch%3Amain)
[![verify (vulnerable)](https://github.com/pairaudit/supabase-rescue-demo/actions/workflows/verify.yml/badge.svg?branch=vulnerable)](https://github.com/pairaudit/supabase-rescue-demo/actions/workflows/verify.yml?query=branch%3Avulnerable)

A green badge means the real attack script gave the expected result on that branch: `vulnerable` = 6/6 exploited, `main` = 6/6 blocked.

> **Intentionally vulnerable demo. Local only.** Never point these scripts at a Supabase project you do not own.

A multi-tenant "Client Invoice Portal" built the way AI tools often build Supabase apps, with six common security gaps seeded on purpose. `scripts/verify.mjs` runs **real attack attempts** against a local Supabase stack:

| Branch | State | Result of `verify` |
|---|---|---|
| `vulnerable` | six flaws seeded | `exploited=6/6` |
| `main` | `vulnerable` + one forward migration + two fixed Edge Functions | `blocked=6/6` |

This is a demo I built to show my process, not a client engagement.

## The six gaps

| ID | Gap (branch `vulnerable`) | Fix (branch `main`) |
|---|---|---|
| C1 | `anon` and every signed-in user can read every tenant's invoices (`grant select … to anon`, policy `using (true)`) | Revoke from `anon`; select only for members of the row's org via `private.is_org_member()` (security definer, `search_path = ''`, schema not exposed) |
| C2 | A member can move their invoice into another tenant: the UPDATE policy does not check the new row. *Note: in Postgres an omitted `WITH CHECK` falls back to `USING`, so the demo seeds an explicit permissive `WITH CHECK (true)`; in real apps this usually comes from another permissive policy.* | `WITH CHECK` with the same membership test |
| C3 | `get_org_revenue(uuid)` is `SECURITY DEFINER`, has no membership check, no `search_path`, and `anon` can execute it | Membership check, `set search_path = ''`, execute revoked from `public`/`anon` |
| C4 | "Admin" is read from user-editable `user_metadata.role` and from `profiles.role`, which its owner can update | Admin comes from `org_memberships.role` only; column-level `update (full_name)` on `profiles` |
| C5 | Edge Function `admin-export` relies on `verify_jwt` alone; the gateway accepts a publishable key, and the code (secret-key client) never checks the caller | Authenticate the user with `auth.getClaims()`, require org admin, return only that org's rows; 401 / 403 otherwise |
| C6 | `billing-webhook` has `verify_jwt = false` (correct for a webhook) but no signature check, so a forged POST marks an invoice paid | HMAC-SHA256 over `${timestamp}.${rawBody}`, constant-time compare, 300 s window, idempotency via `webhook_events` |

Grants are written explicitly in every migration, so results do not depend on Supabase's default grants (they changed on 30 Oct 2026).

## Run it

Needs Docker (or OrbStack), Node 20.9+ and the Supabase CLI.

```bash
supabase start                                   # local stack (ports 553xx, see supabase/config.jsonc)
npm run db:reset                                 # apply migrations for the checked-out branch
supabase functions serve --env-file .env.local   # second terminal; restart after switching branch
npm run seed                                     # writes .env.local, creates 2 users and 6 invoices
npm run verify:vuln                              # on branch vulnerable: exits 0 only if 6/6 EXPLOITED
npm run verify:hard                              # on branch main:       exits 0 only if 6/6 BLOCKED
npm run verify -- --mock vulnerable              # sample output, prints "MOCK — NOT EVIDENCE"
```

Order matters on a fresh checkout: `db:reset`, then `seed` (it writes `.env.local` the functions read), then start `functions serve`.

`verify` prints `EXPLOITED`, `BLOCKED` or `INCONCLUSIVE` per check with one-line evidence, then
`SUMMARY state=<branch> exploited=<n>/6 blocked=<n>/6 inconclusive=<n>`. It refuses any host that is not `127.0.0.1` or `localhost`.

## See the fix

```bash
git diff vulnerable main -- supabase/
```

Sample output of a real run: [docs/SAMPLE-DIAGNOSTIC-REPORT.md](docs/SAMPLE-DIAGNOSTIC-REPORT.md). The checks talk to the API directly. A minimal Next.js page (`npm run dev`, then sign in as `bob@beta.test` / `bob-local-pass-1`) shows the effect: on `vulnerable` the list includes every tenant's invoices, on `main` only your own org's. CI (`.github/workflows/verify.yml`) runs the same verify on both branches.

## Need this for your app?

Running an AI-built Supabase app? **[PairAudit](https://pairaudit.com)**: 2-account staging security audits and production hardening for AI-built SaaS.

- Book a 15-minute intro: <https://cal.com/trung-pairaudit/15min>
- Website: <https://pairaudit.com>
- Email: <trung@pairaudit.com>
