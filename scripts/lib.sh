# shellcheck shell=bash
# Shared helpers for the scripts in this directory. Source it; do not run it.
#
# Everything here works in bash 3.2, the bash a Mac ships with: no
# associative arrays, no namerefs, no mapfile.
#
# Exit codes, the same in every script: 0 done, 1 a check failed or GitHub
# refused, 2 wrong usage or an unset configuration value.

LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# The configuration. Tests point CONFIG at their own file.
CONFIG="${CONFIG:-$LIB_DIR/../config/tasks.json}"

# die <code> <message>: the message on stderr, then exit <code>.
die() {
  local code="$1"
  shift
  echo "$*" >&2
  exit "$code"
}

# config <jq filter> [jq options]: the value, as text. Options such as
# `--arg org "$org"` come after the filter.
config() {
  local filter="$1"
  shift
  jq -r "$@" "$filter" "$CONFIG"
}

# release_app <owner/repo>: the slug of the release App of the repository's
# organization, or exit 2 when the organization is not in the configuration.
release_app() {
  local org="${1%%/*}" slug
  # shellcheck disable=SC2016 # $org is jq's variable, set by --arg
  slug="$(config '.organizations[$org].release_app // empty' --arg org "$org")"
  if [[ -z "$slug" ]]; then
    die 2 "config/tasks.json: no organization $org"
  fi
  printf '%s\n' "$slug"
}

# require_config <jq filter> <name>: the value, or exit 2 naming the field
# when it is empty. Call it as `value="$(require_config ...)"` on a line of
# its own, so `set -e` carries the exit out of the substitution.
require_config() {
  local value
  value="$(config "$1")"
  if [[ -z "$value" || "$value" == "null" ]]; then
    die 2 "config/tasks.json: $2 is not set"
  fi
  printf '%s\n' "$value"
}

# require_repo <argument>: exit 2 unless it is owner/repo.
require_repo() {
  if [[ ! "${1:-}" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then
    die 2 "not a repository: ${1:-} (want owner/repo)"
  fi
}

# api_get <path>: the body of a GET, every page of it. `gh api --paginate`
# prints one JSON value per page, so read the result with a jq filter that
# takes each value in turn, such as `.[]`.
#
# Returns 44 when GitHub has no such path: a 404 is an answer, not a failure.
# Any other failure ends the script with exit 1. Call it as
#   rc=0; body="$(api_get <path>)" || rc=$?
# when 44 is a possible answer, or as `body="$(api_get <path>)"` when it is not.
api_get() {
  local path="$1" out err status=0 message
  err="$(mktemp)"
  out="$(gh api "$path" --paginate 2> "$err")" || status=$?
  message="$(cat "$err")"
  rm -f "$err"
  if [[ "$status" -ne 0 ]]; then
    if [[ "$message" == *"HTTP 404"* ]]; then
      return 44
    fi
    die 1 "gh api $path failed: $message"
  fi
  printf '%s\n' "$out"
}
