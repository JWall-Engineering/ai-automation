#!/usr/bin/env bash
# Says whether a repository is prepared for label-driven tasks. It reads
# GitHub and changes nothing, so anyone may run it; /sync runs it before it
# creates a routine, and prepare-repo.sh ends with it.
#
#   scripts/check-repo.sh <owner>/<repo>
#
# One line per check, `ok` or `MISSING`, then the check's name:
#
#   label <name>          each of the labels exists
#   agent access          the agent account has the write role, exactly
#   merge gate            only the owner may push to the default branch
#   tag gate              only the release App and the owner may touch v* tags
#   deploy gate <name>    each deployment environment has the owner as a
#                         required reviewer (no line when there is none)
#   secrets gate <name>   each secrets environment (gates.secrets_environments)
#                         deploys from the default branch alone
#
# Exit 0 when every line is ok, 1 when any is MISSING or GitHub fails, 2 on
# wrong usage or an unset configuration value.
set -euo pipefail

# shellcheck source=scripts/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

[[ $# -eq 1 ]] || die 2 "usage: check-repo.sh <owner>/<repo>"
repo="$1"
require_repo "$repo"

owner="$(require_config '.owner' owner)"
agent="$(require_config '.agent' agent)"
app_slug="$(release_app "$repo")"
tag_ruleset="$(require_config '.gates.tag_ruleset' gates.tag_ruleset)"
tag_pattern="$(require_config '.gates.tag_pattern' gates.tag_pattern)"
labels="$(config '.labels[].name')"
secrets_environments="$(config '.gates.secrets_environments[]?')"

failed=0
ok() { printf '%-8s%s\n' ok "$1"; }
missing() {
  printf '%-8s%s\n' MISSING "$1"
  failed=1
}

# get <path>: puts the body in BODY. Returns 1 when GitHub has no such path;
# any other failure ends the script.
BODY=""
get() {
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

get "repos/$repo" || die 1 "GitHub has no repository $repo"
branch="$(jq -r '.default_branch' <<< "$BODY")"

# The labels.
existing=""
if get "repos/$repo/labels?per_page=100"; then
  existing="$(jq -r '.[].name' <<< "$BODY")"
fi
while IFS= read -r label; do
  [[ -n "$label" ]] || continue
  if grep -qxF -- "$label" <<< "$existing"; then
    ok "label $label"
  else
    missing "label $label"
  fi
done <<< "$labels"

# The agent account: the write role and nothing more. `permission` is GitHub's
# legacy field, which reports the maintain role as "write" too; `role_name`
# is the one that tells them apart, so both must say write.
if get "repos/$repo/collaborators/$agent/permission" \
  && jq -e '.permission == "write" and .role_name == "write"' <<< "$BODY" > /dev/null; then
  ok "agent access"
else
  missing "agent access"
fi

# The merge gate: pushes to the default branch are restricted to the owner.
if get "repos/$repo/branches/$branch/protection/restrictions" \
  && jq -e --arg owner "$owner" \
    '([.users[]?.login] == [$owner]) and ((.teams // []) | length == 0) and ((.apps // []) | length == 0)' \
    <<< "$BODY" > /dev/null; then
  ok "merge gate"
else
  missing "merge gate"
fi

# The tag gate: the ruleset exists, is enforced on the release tags, blocks
# creating, moving and deleting them, and only the release App and the
# organization's admins bypass it.
tag_gate() {
  local id app_id
  get "repos/$repo/rulesets" || return 1
  id="$(jq -rs --arg name "$tag_ruleset" '[.[][] | select(.name == $name) | .id] | first // empty' <<< "$BODY")"
  [[ -n "$id" ]] || return 1
  get "apps/$app_slug" || die 1 "GitHub has no App $app_slug"
  app_id="$(jq -r '.id' <<< "$BODY")"
  get "repos/$repo/rulesets/$id" || return 1
  jq -e --arg pattern "$tag_pattern" --argjson app "$app_id" '
    .enforcement == "active"
    and .target == "tag"
    and .conditions.ref_name.include == [$pattern]
    and ((.conditions.ref_name.exclude // []) | length == 0)
    and ([.rules[].type] | sort) == ["creation", "deletion", "update"]
    and any(.bypass_actors[]?; .actor_type == "Integration" and .actor_id == $app)
    and all(.bypass_actors[]?;
      (.actor_type == "Integration" and .actor_id == $app) or .actor_type == "OrganizationAdmin")
  ' <<< "$BODY" > /dev/null
}
if tag_gate; then
  ok "tag gate"
else
  missing "tag gate"
fi

# The deploy gate: every environment has the owner as a required reviewer. A
# secrets environment (gates.secrets_environments) holds keys for jobs on the
# default branch and deploys nothing, so it needs no reviewer: it passes when it
# deploys from the default branch alone.
if get "repos/$repo/environments"; then
  gated="$(jq -r --arg owner "$owner" '
    .environments[]?
    | [.name, (any(.protection_rules[]?;
        .type == "required_reviewers" and any(.reviewers[]?; .reviewer.login == $owner)) | tostring),
       ((.deployment_branch_policy.custom_branch_policies // false) | tostring)]
    | @tsv' <<< "$BODY")"
  while IFS=$'\t' read -r name has_reviewer custom; do
    [[ -n "$name" ]] || continue
    if grep -qxF -- "$name" <<< "$secrets_environments"; then
      only_default=false
      if [[ "$custom" == "true" ]] \
        && get "repos/$repo/environments/$name/deployment-branch-policies"; then
        only_default="$(jq -r --arg branch "$branch" \
          '[.branch_policies[]? | [.type // "branch", .name]] == [["branch", $branch]]' <<< "$BODY")"
      fi
      if [[ "$only_default" == "true" ]]; then
        ok "secrets gate $name"
      else
        missing "secrets gate $name"
      fi
    elif [[ "$has_reviewer" == "true" ]]; then
      ok "deploy gate $name"
    else
      missing "deploy gate $name"
    fi
  done <<< "$gated"
fi

[[ "$failed" -eq 0 ]]
