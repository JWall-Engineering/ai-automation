#!/usr/bin/env bash
# Prepares repositories for label-driven tasks. THE OWNER RUNS THIS; agents
# never do (AGENTS.md). It changes labels, access, branch protection and
# rulesets, with the owner's `gh` login.
#
#   scripts/prepare-repo.sh [<owner>/<repo> ...]
#
# With no argument it prepares every target repository (scripts/list-repos.sh).
# For each repository, in this order:
#
#   1. Looks before it changes anything: at the default branch's protection,
#      the release App and the rulesets. Protection this script did not write
#      is left alone, and the repository is refused untouched.
#   2. Creates or updates the four labels.
#   3. The merge gate: restricts pushes to the default branch to the owner, so
#      only the owner can merge.
#   4. The tag gate: a ruleset that lets only the organization's release App
#      and its admins create, move or delete a v* tag.
#   5. Gives the agent account the write role, last, so it never holds access
#      to a repository without both gates. It accepts the invitation when the
#      agent account is also logged in to gh on this machine (`gh auth login`,
#      then `gh auth switch` back); otherwise it prints the link to accept by
#      hand.
#   6. Runs scripts/check-repo.sh and prints its lines.
#
# It never touches a deployment environment: a required reviewer there is set
# by that repository's own settings script.
#
# Run it again at any time: it changes nothing that is already in place. It
# stops at the first call GitHub refuses, naming the repository. Exit 0 only
# when every repository's check passed; 1 when a check or GitHub failed; 2 on
# wrong usage or an unset configuration value.
set -euo pipefail

SCRIPTS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/lib.sh
. "$SCRIPTS/lib.sh"

for arg in "$@"; do
  require_repo "$arg"
done

owner="$(require_config '.owner' owner)"
agent="$(require_config '.agent' agent)"
tag_ruleset="$(require_config '.gates.tag_ruleset' gates.tag_ruleset)"
tag_pattern="$(require_config '.gates.tag_pattern' gates.tag_pattern)"
labels="$(config '.labels[] | [.name, .color, .description] | @tsv')"

targets="$(bash "$SCRIPTS/list-repos.sh")"

if [[ $# -eq 0 ]]; then
  repos="$targets"
else
  repos="$(printf '%s\n' "$@")"
  while IFS= read -r repo; do
    if ! grep -qxF -- "$repo" <<< "$targets"; then
      die 2 "$repo is not a target repository (excluded, archived, or outside the organizations)"
    fi
  done <<< "$repos"
fi

# change <repository> <what> <gh arguments...>: one call that changes
# something. Its answer is not printed. A refusal ends the script.
change() {
  local repo="$1" what="$2" err message
  shift 2
  err="$(mktemp)"
  if ! gh "$@" > /dev/null 2> "$err"; then
    message="$(cat "$err")"
    rm -f "$err"
    die 1 "$repo: could not $what: $message"
  fi
  rm -f "$err"
}

# read_api <path>: api_get, with the body in BODY. Returns 1 when GitHub has
# no such path; any other failure ends the script.
BODY=""
read_api() {
  local rc=0
  BODY="$(api_get "$1")" || rc=$?
  case "$rc" in
    0) return 0 ;;
    44)
      BODY=""
      return 1
      ;;
    *) exit "$rc" ;;
  esac
}

prepare() {
  local repo="$1" branch gate app_slug app_id ruleset_id token invitations id body

  echo "== $repo"
  app_slug="$(release_app "$repo")"

  read_api "repos/$repo" || die 1 "GitHub has no repository $repo"
  branch="$(jq -r '.default_branch' <<< "$BODY")"

  # 1. Look before changing anything.
  if read_api "repos/$repo/branches/$branch/protection"; then
    if jq -e --arg owner "$owner" '
        ([.restrictions.users[]?.login] == [$owner])
        and ((.restrictions.teams // []) | length == 0)
        and ((.restrictions.apps // []) | length == 0)
        and (.required_status_checks == null)
        and (.required_pull_request_reviews == null)
        and ((.enforce_admins.enabled // false) | not)
        and ((.required_signatures.enabled // false) | not)
        and ((.required_linear_history.enabled // false) | not)
        and ((.required_conversation_resolution.enabled // false) | not)
        and ((.lock_branch.enabled // false) | not)
        and ((.allow_force_pushes.enabled // false) | not)
        and ((.allow_deletions.enabled // false) | not)
      ' <<< "$BODY" > /dev/null; then
      gate=ours
    else
      die 1 "$repo: $branch already has branch protection this script did not write; nothing changed there"
    fi
  else
    gate=absent
  fi
  # Every lookup that can fail happens here too, so a run never stops with
  # half its changes made for want of something it could have read first.
  read_api "apps/$app_slug" || die 1 "GitHub has no App $app_slug"
  app_id="$(jq -r '.id' <<< "$BODY")"
  ruleset_id=""
  if read_api "repos/$repo/rulesets"; then
    ruleset_id="$(jq -rs --arg name "$tag_ruleset" '[.[][] | select(.name == $name) | .id] | first // empty' <<< "$BODY")"
  fi

  # 2. The labels.
  while IFS=$'\t' read -r name color description; do
    [[ -n "$name" ]] || continue
    change "$repo" "create the label $name" \
      label create "$name" --repo "$repo" --force --color "$color" --description "$description" < /dev/null
  done <<< "$labels"

  # 3. The merge gate.
  if [[ "$gate" == "absent" ]]; then
    body="$(jq -n --arg owner "$owner" '{
      required_status_checks: null,
      enforce_admins: false,
      required_pull_request_reviews: null,
      restrictions: { users: [$owner], teams: [], apps: [] }
    }')"
    change "$repo" "restrict pushes to $branch to $owner" \
      api -X PUT "repos/$repo/branches/$branch/protection" --input - <<< "$body"
  fi

  # 4. The tag gate.
  body="$(jq -n --arg name "$tag_ruleset" --arg pattern "$tag_pattern" --argjson app "$app_id" '{
    name: $name,
    target: "tag",
    enforcement: "active",
    bypass_actors: [
      { actor_type: "Integration", actor_id: $app, bypass_mode: "always" },
      { actor_type: "OrganizationAdmin", actor_id: 1, bypass_mode: "always" }
    ],
    conditions: { ref_name: { include: [$pattern], exclude: [] } },
    rules: [{ type: "creation" }, { type: "update" }, { type: "deletion" }]
  }')"
  if [[ -n "$ruleset_id" ]]; then
    change "$repo" "update the $tag_ruleset ruleset" \
      api -X PUT "repos/$repo/rulesets/$ruleset_id" --input - <<< "$body"
  else
    change "$repo" "create the $tag_ruleset ruleset" \
      api -X POST "repos/$repo/rulesets" --input - <<< "$body"
  fi

  # 5. The agent account's access, and its invitation. Last of the changes:
  # the agent holds the write role only once both gates are in place.
  change "$repo" "give $agent the write role" \
    api -X PUT "repos/$repo/collaborators/$agent" -f permission=push
  token="$(gh auth token --user "$agent" 2> /dev/null)" || token=""
  if [[ -n "$token" ]]; then
    invitations="$(GH_TOKEN="$token" api_get "user/repository_invitations")"
    while IFS= read -r id; do
      [[ -n "$id" ]] || continue
      GH_TOKEN="$token" change "$repo" "accept the invitation as $agent" \
        api -X PATCH "user/repository_invitations/$id" < /dev/null
    done <<< "$(jq -r --arg repo "$repo" '.[] | select(.repository.full_name == $repo) | .id' <<< "$invitations")"
  else
    echo "accept as $agent: https://github.com/$repo/invitations"
  fi

  # 6. The check. A repository that is not prepared yet does not stop the
  # others: an invitation waiting to be accepted is the usual reason.
  bash "$SCRIPTS/check-repo.sh" "$repo" || unprepared=1
}

# prepare is never called on the left of `||` or in a condition: that would
# switch `set -e` off inside it, and a failed read would go unnoticed.
unprepared=0
while IFS= read -r repo; do
  [[ -n "$repo" ]] || continue
  prepare "$repo" < /dev/null
done <<< "$repos"

[[ "$unprepared" -eq 0 ]]
