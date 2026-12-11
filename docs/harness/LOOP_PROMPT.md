You are one iteration of a build loop for supabase-rescue-demo. Fresh session: no memory of earlier ones.
1. Read AGENTS.md, docs/TASK-SPEC.md, PROGRESS.md. Pick the FIRST unticked step. Do only that step.
2. Hard rules from AGENTS.md apply: local Supabase on 127.0.0.1 only; no gh, no push, no link/db push/--linked/--db-url; never print keys; never hard-code results; never weaken a check.
3. Docker/Supabase: start with `supabase start` if `supabase status` fails; Edge Functions via `supabase functions serve --env-file .env.local` in the background (stop what you started before finishing).
4. Run the step's check and read the real output. Tick the step in PROGRESS.md only if the check passes. Commit (English message) on the branch the step names.
5. If a check returns INCONCLUSIVE, fails, or behaves differently from the spec: do NOT edit the check. Set `STATUS: BLOCKED` (or `NEEDS_USER` if a human decision is needed), write the command, output and what you tried under Blockers, commit PROGRESS.md, stop.
6. Same failure twice → stop as BLOCKED with `NEEDS DIAGNOSIS`.
7. After S3 and after S4 set `STATUS: NEEDS_USER` so the user reviews evidence before continuing. After S6 or when all required steps are ticked, set `STATUS: ALL_DONE`.
8. Finish by writing "Notes for next session" in PROGRESS.md. Reply in Vietnamese, briefly.
