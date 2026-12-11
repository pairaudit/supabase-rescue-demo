# AGENTS.md — supabase-rescue-demo

Shared rules for every coding agent (Claude Code, Codex, Antigravity). Keep it short.
**Talk to the user in Vietnamese. Code, identifiers and commits in English.**

## What this is
An INTENTIONALLY VULNERABLE demo ("Client Invoice Portal", multi-tenant B2B, Supabase + minimal Next.js) for a security case study.
Six seeded flaws C1..C6 are exploited on branch `vulnerable` and blocked on `main` (hardened). Spec: `docs/TASK-SPEC.md`.

## Hard rules
1. **Local only.** Only the local Supabase stack on 127.0.0.1 / localhost. Never run `supabase link`, `supabase db push`, any `--linked`, `--db-url`, `--project-ref`, and never call a non-local host. `.claude/hooks/guard-local-only.mjs` enforces this for all three agents; if it blocks you, stop and tell the user.
2. **Never fake evidence.** Never hard-code results, never weaken or skip a check or test to make it pass. A check that behaves unexpectedly reports `INCONCLUSIVE` and you tell the user. `--mock` output must carry the banner `MOCK — NOT EVIDENCE`.
3. **Secrets.** Never print key values. Keys come from `supabase status -o json` via `scripts/write-env.mjs` into `.env.local` (gitignored). Only `.env.example` (placeholders) is tracked.
4. **Do not publish; no `gh`.** The `gh` CLI is not used in this repo at all. No `git push`, no remote creation, no Contra, no edits to the Google Doc/Sheet. The user does these.
5. **Grants are explicit.** State GRANT/REVOKE in migrations for every table and function; do not rely on Supabase default grants.
6. **Branch layout.** `vulnerable` = 0001 + 0002 + vulnerable functions. `main` = `vulnerable` + ONE forward migration `0003_hardening.sql` + fixed functions + config change + docs. Never edit 0001/0002 on `main`.
7. No commit, branch change or `git init` beyond the work order unless the user asks. Git identity for this repo is set locally; do not use the global one.

## Work order
1. Plan (files, migrations, function outline) → user approves.
2. Build `vulnerable`, commit, run `npm run db:reset && npm run seed && npm run verify:vuln`.
3. Branch `main`, add fixes, commit, run `npm run db:reset && npm run seed && npm run verify:hard`.
4. `gitleaks git .`, `gitleaks dir .`, `git ls-files | grep -i env` (only `.env.example`).
5. Report A1..A5 with real terminal output. Failing item → stop and explain; do not change the checks.

## Review
Independent review is done by a session that did not write the code (Claude `reviewer` agent, Codex `reviewer`, or a fresh agy session). It ends with `VERDICT: READY` or `VERDICT: NOT READY`.

## Tooling notes
- Supabase CLI 3.6.0 writes `supabase/config.jsonc`, not `config.toml`.
- Edge Functions may need a second terminal: `supabase functions serve --env-file .env.local` (restart after switching branch).
