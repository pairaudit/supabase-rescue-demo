@AGENTS.md

## Claude Code specifics
- `.claude/hooks/guard-local-only.mjs` runs before every Bash call; `.claude/settings.json` also denies `supabase link|db push`, `--linked`, `--db-url`, `git push`, `gh`.
- Default model `opusplan`: plan on Opus (Shift+Tab plan mode), execute on Sonnet. Plan/review/diagnosis → user-level `planner` and `reviewer` agents; implement steps → `executor`; long logs or wide searches → `Explore`.
- Same failure twice → executor reports `NEEDS DIAGNOSIS`; give it to `planner`, then a fresh `executor`. Do not just retry.

- Loop: `bash scripts/loop.sh` (fresh `claude -p` session per step, state in `PROGRESS.md`, stops on `NEEDS_USER`/`BLOCKED`/`ALL_DONE`). Prompt: `docs/harness/LOOP_PROMPT.md`.
