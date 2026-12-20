#!/usr/bin/env bash
# Stop: when Claude is about to end its turn, run `npm run check`.
# - Passes, or nothing changed against master: exit 0, Claude stops.
# - Fails: exit 2, Claude reads the errors (stderr) and keeps fixing.
# - Third failure in a row: exit 0 with a warning, so it cannot loop forever.
#   CI still runs the same check on the PR.
input=$(cat)
session=$(printf '%s' "$input" | jq -r '.session_id // "default"')
tries_file="${TMPDIR:-/tmp}/gestor-check-tries-$session"
max_tries=3

cd "$CLAUDE_PROJECT_DIR" || exit 1

# Only chatting, no changes: skip the check.
if git diff --quiet HEAD -- && [ -z "$(git ls-files --others --exclude-standard)" ] \
  && [ -z "$(git log --oneline origin/master..HEAD 2>/dev/null)" ]; then
  exit 0
fi

if output=$(npm run check 2>&1); then
  rm -f "$tries_file"
  exit 0
fi

tries=$(( $(cat "$tries_file" 2>/dev/null || echo 0) + 1 ))
if [ "$tries" -ge "$max_tries" ]; then
  rm -f "$tries_file"
  echo "{\"systemMessage\": \"npm run check sigue fallando tras $max_tries intentos. Claude se detiene: revísalo tú.\"}"
  exit 0
fi

echo "$tries" > "$tries_file"
{
  echo "npm run check failed (attempt $tries of $max_tries). Fix it before finishing:"
  printf '%s\n' "$output" | tail -n 80
} >&2
exit 2
