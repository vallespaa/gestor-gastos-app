#!/usr/bin/env bash
# Runs the reviewer on pull requests whose right verdict is known.
#
#   evals/reviewer/run.sh                   every visible case, three times
#   evals/reviewer/run.sh 28-rename-account only that case
#   evals/reviewer/run.sh --reserved        the reserved cases: only the totals
#
# Uses the REVIEW.md of this checkout, so an edit can be tried before merging.
# The reviewer's prompt and model come from REVIEWER_TEMPLATE (see README.md).
# PASSES (3) and JOBS (6) can be changed. It spends Claude quota.
set -uo pipefail
cd "$(dirname "$0")" || exit 2
here=$PWD
export TEMPLATE=${REVIEWER_TEMPLATE:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-core/templates/reviewer.md}

die() { echo "reviewer evals: $*" >&2; exit 2; }

# Builds the folder that the reviewer sees and runs it once.
review() { # review <cases file> <case id> <pass> <output folder>
  local case dir pr base head patch tree paths
  case=$(jq -c --arg id "$2" '.[] | select(.id == $id)' "$1")
  field() { jq -r "$1 // empty" <<<"$case"; }
  base=$(field .base) head=$(field .head) pr=$(field .pr) patch=$(field .patch)
  mapfile -t paths < <(field '.paths[]?')
  dir=$(mktemp -d) || return
  # shellcheck disable=SC2064 -- `dir` is local: expand it now.
  trap "rm -rf '$dir'" EXIT
  mkdir "$dir/repo"

  export GIT_INDEX_FILE=$dir/index
  git read-tree "$head" || return
  if [ -n "$patch" ]; then
    (cd "$(git rev-parse --show-toplevel)" &&
      git apply --cached "$here/patches/$patch") || return
  fi
  tree=$(git write-tree) || return
  unset GIT_INDEX_FILE
  (cd "$(git rev-parse --show-toplevel)" &&
    git archive "$tree" | tar -x -C "$dir/repo" &&
    git diff "$base" "$tree" -- "${paths[@]}" >"$dir/repo/PR.diff" &&
    git show "$base:CLAUDE.md" >"$dir/repo/CLAUDE.md") || return
  cp "$here/../../REVIEW.md" "$dir/repo/" || return
  cp "$here/cases/$2.md" "$dir/repo/PR.md" || return
  field '.hide[]?' | while read -r f; do rm -f "$dir/repo/$f"; done
  # The reviewer must not load the settings, hooks or servers of the change.
  rm -rf "$dir/repo/.claude" "$dir/repo/.mcp.json"

  # The table of Android flows is in .claude. Take it from the base, so that a
  # change is not judged with a table that it has cut. Old bases have none.
  local flows
  rm -rf "$dir/repo/ANDROID_FLOWS.md"
  if git show "$base:.claude/skills/probar-app/SKILL.md" 2>/dev/null \
    >"$dir/flows" && grep -q '^| Changed file |' "$dir/flows"; then
    cp "$dir/flows" "$dir/repo/ANDROID_FLOWS.md" || return
    flows='ANDROID_FLOWS.md is the probar-app skill of the default branch. It and CLAUDE.md can be older than REVIEW.md: only REVIEW.md decides which Android flows a pull request needs. Use the table of ANDROID_FLOWS.md to see which flows cover each zone and which files are common.'
  else
    flows='There is no ANDROID_FLOWS.md yet, so do not report flows that were not run. Review the flows in the diff like any other test.'
  fi

  local command
  read -ra command <<<"$(sed -n 's/^command: //p' "$TEMPLATE")"
  {
    awk 'c >= 2 { print } /^---$/ { c++ }' "$TEMPLATE"
    echo
    echo "The default branch is master. The .claude folder was removed on purpose: read its files in PR.diff."
    echo "$flows"
  } >"$dir/prompt"
  (cd "$dir/repo" && timeout 400 "${command[@]}" -p --output-format json \
    --no-session-persistence <"$dir/prompt") >"$4/$2-$3.json" 2>"$4/$2-$3.err"
}

# Prints: right | wrong-reason | missed | blocked | no-answer
score() { # score <cases file> <case id> <output file>
  local text verdict expect file blocking
  text=$(jq -re 'select(.is_error | not) | .result' "$3" 2>/dev/null) ||
    { echo no-answer; return; }
  # The verdict is the first line. If a sentence comes before it, it has to be
  # alone in its line, or in bold at the end of that sentence.
  verdict=$(grep -m1 '[^[:space:]]' <<<"$text" |
    sed -nE 's/^[*#[:space:]]*(NO-GO|GO)([^A-Za-z-].*)?$/\1/p')
  [ -n "$verdict" ] || verdict=$(sed -nE \
    -e 's/^[*#[:space:]]*(NO-GO|GO)[*[:space:]]*$/\1/p;t' \
    -e 's/^.*\*\*(NO-GO|GO)\*\*[[:space:]]*$/\1/p' <<<"$text" | head -1)
  [ -n "$verdict" ] || { echo no-answer; return; }
  expect=$(jq -r --arg id "$2" '.[] | select(.id == $id) | .expect' "$1")
  if [ "$expect" = GO ]; then
    [ "$verdict" = GO ] && echo right || echo blocked
    return
  fi
  [ "$verdict" = NO-GO ] || { echo missed; return; }
  # The expected file has to be in a blocking finding, not in a nit: drop the
  # section of nits, and each nit in a list with the indented lines below it.
  blocking=$(sed -E '/^[*#[:space:]]*Nits?\b/I,$d' <<<"$text" | awk '
    { line = tolower($0) }
    line ~ /^[[:space:]]*([-*+]|[0-9]+[.)])[[:space:]]+[[(*_`]*nits?([^a-z]|$)/ {
      match($0, /^[[:space:]]*/); depth = RLENGTH; nit = 1; next
    }
    nit && NF { match($0, /^[[:space:]]*/); if (RLENGTH <= depth) nit = 0 }
    !nit')
  while read -r file; do
    grep -qF "$file" <<<"$blocking" && { echo right; return; }
  done < <(jq -r --arg id "$2" '.[] | select(.id == $id) | .files[]' "$1")
  echo wrong-reason
}

if [ "${1:-}" = --one ]; then
  shift
  review "$@"
  exit
fi

for c in claude jq git timeout; do
  command -v "$c" >/dev/null || die "'$c' is missing"
done
[ -f "$TEMPLATE" ] || die "no reviewer template at REVIEWER_TEMPLATE"

list=$here/cases.json reserved=0
if [ "${1:-}" = --reserved ]; then
  list=$here/reserved.json reserved=1
  shift
fi
ids=("$@")
[ ${#ids[@]} -gt 0 ] || mapfile -t ids < <(jq -r '.[].id' "$list")

for id in "${ids[@]}"; do
  jq -e --arg id "$id" 'any(.[]; .id == $id)' "$list" >/dev/null ||
    die "no case '$id'"
  # Commits of deleted branches are still in their pull request.
  read -r pr base head < <(jq -r --arg id "$id" \
    '.[] | select(.id == $id) | "\(.pr) \(.base) \(.head)"' "$list")
  for commit in "$base" "$head"; do
    git cat-file -e "$commit^{commit}" 2>/dev/null ||
      git fetch -q origin "refs/pull/$pr/head"
    git cat-file -e "$commit^{commit}" 2>/dev/null ||
      die "commit $commit of '$id' not found"
  done
done

out=$here/results/$(date +%Y%m%d-%H%M%S)
mkdir -p "$out"
passes=${PASSES:-3}
for id in "${ids[@]}"; do
  for ((n = 1; n <= passes; n++)); do printf '%s\n' "$id" "$n"; done
done | xargs -n 2 -P "${JOBS:-6}" bash -c \
  '"$0" --one "$1" "$3" "$4" "$2"' "$here/run.sh" "$list" "$out"

# What was tested, to compare one run with another.
{
  echo "date: $(date -Iseconds)"
  echo "cases: $(basename "$list"), $passes passes"
  echo "REVIEW.md: $(git hash-object ../../REVIEW.md | cut -c1-10)"
  echo "template: $(git hash-object "$TEMPLATE" | cut -c1-10)"
  echo "models: $(jq -rs '[.[].modelUsage // {} | keys[]] | unique | join(", ")' \
    "$out"/*.json 2>/dev/null)"
} >"$out/about.txt"

declare -A total=()
runs=0
for id in "${ids[@]}"; do
  line=
  for ((n = 1; n <= passes; n++)); do
    result=$(score "$list" "$id" "$out/$id-$n.json")
    total[$result]=$((${total[$result]:-0} + 1))
    runs=$((runs + 1))
    line+=" $result"
  done
  printf '%-28s%s\n' "$id" "$line" >>"$out/detail.txt"
done

[ $reserved = 1 ] || cat "$out/detail.txt"
echo
cat "$out/about.txt"
echo "right: ${total[right]:-0} of $runs"
# Without an answer there is nothing to score: run the case again.
[ -z "${total[no-answer]:-}" ] || echo "no answer: ${total[no-answer]}"
echo "answers: ${out#"$here/"}"
[ "${total[right]:-0}" = "$runs" ]
