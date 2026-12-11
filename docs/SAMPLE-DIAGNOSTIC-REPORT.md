# Sample diagnostic report: Client Invoice Portal (demo)

> **This is a demo, not a client engagement.** The app is a purpose-built, intentionally vulnerable project. All evidence below comes from real runs of `scripts/verify.mjs` against a local Supabase stack (CLI 3.6.0, `127.0.0.1`) on 2026-12-12. Nothing here was run against a system I do not own.

## Summary

| | Count |
|---|---|
| Findings | 6 (3 Critical, 3 High) |
| Exploited on `vulnerable` | 6 / 6 |
| Blocked on `main` after the fix | 6 / 6 |

`SUMMARY state=vulnerable exploited=6/6 blocked=0/6 inconclusive=0`
`SUMMARY state=main exploited=0/6 blocked=6/6 inconclusive=0`

## Findings

### C1: Anonymous and cross-tenant read of invoices: **Critical**
- **Impact:** any visitor with the public key, and any signed-in tenant, can read every tenant's invoices.
- **Evidence (vulnerable):** `anon read 6 rows (HTTP 200); bob read 3 org_alpha rows (HTTP 200)`
- **Evidence (main):** `anon HTTP 401 0 rows; bob HTTP 200 0 org_alpha rows`
- **Fix:** revoke `select` from `anon`; policy `private.is_org_member(org_id)`.

### C2: Cross-tenant write by moving a row: **High**
- **Impact:** a member can reassign their invoice into another tenant's org, polluting or hiding data across tenants.
- **Evidence (vulnerable):** `bob's invoice moved to org_alpha (HTTP 204)`
- **Evidence (main):** `org_id unchanged (HTTP 403)`
- **Fix:** `WITH CHECK (private.is_org_member(org_id))`. The vulnerable branch uses an explicit `WITH CHECK (true)`, because Postgres defaults an omitted `WITH CHECK` to `USING`; real apps hit this through an extra permissive policy.

### C3: `SECURITY DEFINER` RPC without an access check: **High**
- **Impact:** anyone, including `anon`, can read any tenant's revenue.
- **Evidence (vulnerable):** `get_org_revenue(org_alpha): anon HTTP 200, bob HTTP 200, returned data`
- **Evidence (main):** `anon HTTP 401, bob HTTP 403, no data returned`
- **Fix:** membership check raising `42501`, `set search_path = ''`, execute revoked from `public` and `anon`.

### C4: Privilege escalation to admin: **Critical**
- **Impact:** a member promotes themselves to admin through `auth.updateUser` metadata or by updating `profiles.role`, then writes another tenant's data.
- **Evidence (vulnerable):** `profiles.role self-update persisted=true (HTTP 204); user_metadata admin wrote org_alpha invoice=true`
- **Evidence (main):** `profiles.role self-update HTTP 403 not persisted; user_metadata role gave no org_alpha write`
- **Fix:** admin decided by `org_memberships.role` only; `profiles` allows column update on `full_name` only.

### C5: Edge Function protected only by `verify_jwt`: **Critical**
- **Impact:** a request carrying only the publishable key returns every invoice (the function uses the secret key and never checks the caller).
- **Evidence (vulnerable):** `publishable key alone: HTTP 200, 6 invoices`
- **Evidence (main):** `publishable key alone: HTTP 401`
- **Fix:** `auth.getClaims()` on the bearer token, org-admin check, rows limited to the caller's org.

### C6: Unsigned billing webhook: **High**
- **Impact:** a forged POST marks any invoice as paid.
- **Evidence (vulnerable):** `unsigned POST marked invoice paid (HTTP 200)`
- **Evidence (main):** `unsigned POST rejected HTTP 401, invoice still draft`
- **Fix:** HMAC-SHA256 over `${timestamp}.${rawBody}`, constant-time compare, 300 s window, replay protection through `webhook_events`.

## Regression checks on the hardened branch (not part of `verify`)

Run once with a separate script on `main`: a member still reads their own 3 invoices; an org admin still gets revenue (60000) and exports only their org's rows (a member gets 403); a correctly signed webhook returns 200 and marks the invoice paid; a replay returns 200 `duplicate` with no side effect; a 400-second-old timestamp and a wrong signature both return 401.

## Scope and limits

Six seeded issues in one small app, local stack only. This report does not cover a production deployment, network, or third-party services.
