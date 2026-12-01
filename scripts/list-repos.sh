#!/usr/bin/env bash
# Prints the target repositories, one owner/repo per line, sorted: every
# repository of the organizations in config/tasks.json that is not archived
# and not in `exclude`. It reads GitHub and changes nothing.
#
#   scripts/list-repos.sh
#   scripts/list-repos.sh --help    prints the usage line and exits 0
#
# It prints the list only when every organization answered, so a caller never
# works from half a list.
set -euo pipefail

# shellcheck source=scripts/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  echo "usage: list-repos.sh"
  exit 0
fi
[[ $# -eq 0 ]] || die 2 "usage: list-repos.sh"

orgs="$(config '.organizations | keys[]')"
excluded="$(config '.exclude[]')"

found=""
while IFS= read -r org; do
  [[ -n "$org" ]] || continue
  rc=0
  body="$(api_get "orgs/$org/repos?per_page=100&type=all")" || rc=$?
  if [[ "$rc" -eq 44 ]]; then
    die 1 "GitHub has no organization $org"
  elif [[ "$rc" -ne 0 ]]; then
    exit "$rc"
  fi
  names="$(jq -r '.[] | select(.archived == false) | .full_name' <<< "$body")"
  found+="$names"$'\n'
done <<< "$orgs"

# Drop the excluded and the blank lines, then sort bytewise so the order is
# the same on every machine.
awk 'NR == FNR { if ($0 != "") excluded[$0] = 1; next } $0 != "" && !($0 in excluded)' \
  <(printf '%s\n' "$excluded") <(printf '%s' "$found") | LC_ALL=C sort
