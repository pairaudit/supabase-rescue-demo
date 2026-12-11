#!/usr/bin/env bash
# Headless build loop: each iteration is a FRESH `claude -p` session that does ONE step from PROGRESS.md.
# Usage: MAX_ITER=4 EXEC_MODEL=sonnet bash scripts/loop.sh
# Safety: clean working tree; never pushes (guard hook + settings deny); stops on STATUS: NEEDS_USER|BLOCKED|ALL_DONE
# or when an iteration makes no commit.
set -euo pipefail
cd "$(dirname "$0")/.."

MAX_ITER="${MAX_ITER:-4}"
MAX_TURNS="${MAX_TURNS:-80}"
EXEC_MODEL="${EXEC_MODEL:-sonnet}"

command -v claude >/dev/null || { echo "claude CLI not found." >&2; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is not running." >&2; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo "Working tree not clean. Commit or stash first." >&2; exit 1; }
git rev-parse HEAD >/dev/null 2>&1 || { echo "No commit yet. Commit the harness first." >&2; exit 1; }

mkdir -p .harness-logs
for i in $(seq 1 "$MAX_ITER"); do
  if grep -qE '^STATUS: (ALL_DONE|BLOCKED|NEEDS_USER)' PROGRESS.md; then
    echo "PROGRESS.md: $(grep -E '^STATUS:' PROGRESS.md). Stopping."; break
  fi
  echo "=== Loop iteration $i/$MAX_ITER — $(date '+%H:%M:%S') — branch $(git rev-parse --abbrev-ref HEAD) ==="
  before=$(git rev-parse HEAD)
  claude -p "$(cat docs/harness/LOOP_PROMPT.md)" \
    --model "$EXEC_MODEL" \
    --permission-mode acceptEdits \
    --max-turns "$MAX_TURNS" \
    > ".harness-logs/loop-$i.log" 2>&1 || echo "(claude exited non-zero, see .harness-logs/loop-$i.log)"
  after=$(git rev-parse HEAD)
  if [[ "$before" == "$after" ]]; then
    echo "No commit in iteration $i — stopping to avoid spinning. See .harness-logs/loop-$i.log" >&2; break
  fi
  git log --oneline "$before..$after"
done
echo "Final: $(grep -E '^STATUS:' PROGRESS.md)"
echo "Review the evidence, then let an independent reviewer (Claude reviewer / Codex reviewer / fresh agy) check A1..A5."
