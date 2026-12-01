#!/usr/bin/env bash
# The setup script of the Claude Code Cloud environment every label-task
# routine runs in. Paste it into the environment at claude.ai (docs/runbook.md).
# Claude Code Cloud runs it as root on Ubuntu 24.04, once, and keeps the
# result as a snapshot; it must finish within about five minutes.
#
# It installs what the repositories' checks need and the sandbox lacks:
# Terraform, tflint and shellcheck. It also writes Claude Code's managed
# settings (see below). The sandbox already has git, gh, jq,
# Node.js 22, Python with uv, and Docker.
#
# One tool that fails to install must not break every run, so a failure is
# reported and the script still exits 0. STRICT=1 makes any failure exit 1,
# which is how CI runs it. Each tool prints one line: present, installed or
# FAILED. A second run installs nothing that is already there.
set -uo pipefail

TERRAFORM_SERIES="1.14"
TFLINT_VERSION="0.66.0"
STRICT="${STRICT:-0}"

if [[ "$(uname -s)" != "Linux" || "${EUID}" -ne 0 ]]; then
  echo "setup.sh runs as root in the cloud environment (Ubuntu 24.04), not here" >&2
  exit 2
fi

export DEBIAN_FRONTEND=noninteractive
failed=0
apt_updated=0

report() { printf '%-10s%s\n' "$1" "$2"; }

apt_update_once() {
  if [[ "$apt_updated" -eq 0 ]]; then
    apt-get update -qq || return 1
    apt_updated=1
  fi
}

# The version checks read a tool's whole output into a variable. A pipeline
# into `grep -q` or `head` closes early, the tool dies of SIGPIPE, and pipefail
# then reports a tool that is installed as missing.
have_terraform() {
  local out
  command -v terraform > /dev/null 2>&1 || return 1
  out="$(terraform version 2> /dev/null)" || return 1
  [[ "$out" == "Terraform v${TERRAFORM_SERIES}."* ]]
}

install_terraform() {
  if have_terraform; then
    report present "terraform ${TERRAFORM_SERIES}"
    return 0
  fi
  local codename keyring=/usr/share/keyrings/hashicorp-archive-keyring.asc
  codename="$(sed -n 's/^VERSION_CODENAME=//p' /etc/os-release)"
  [[ -n "$codename" ]] || return 1
  curl -fsSL -o "$keyring" https://apt.releases.hashicorp.com/gpg || return 1
  echo "deb [arch=amd64 signed-by=${keyring}] https://apt.releases.hashicorp.com ${codename} main" \
    > /etc/apt/sources.list.d/hashicorp.list
  apt_updated=0
  apt_update_once || return 1
  apt-get install -y -qq "terraform=${TERRAFORM_SERIES}.*" > /dev/null || return 1
  have_terraform || return 1
  report installed "terraform ${TERRAFORM_SERIES}"
}

have_tflint() {
  local out
  command -v tflint > /dev/null 2>&1 || return 1
  out="$(tflint --version 2> /dev/null)" || return 1
  [[ "$out" == *"TFLint version ${TFLINT_VERSION}"* ]]
}

install_tflint() {
  if have_tflint; then
    report present "tflint ${TFLINT_VERSION}"
    return 0
  fi
  local base="https://github.com/terraform-linters/tflint/releases/download/v${TFLINT_VERSION}"
  local tmp
  tmp="$(mktemp -d)" || return 1
  curl -fsSL -o "$tmp/tflint_linux_amd64.zip" "$base/tflint_linux_amd64.zip" || return 1
  curl -fsSL -o "$tmp/checksums.txt" "$base/checksums.txt" || return 1
  (cd "$tmp" && grep ' tflint_linux_amd64.zip$' checksums.txt | sha256sum -c --quiet -) || return 1
  if command -v unzip > /dev/null 2>&1; then
    unzip -q -o "$tmp/tflint_linux_amd64.zip" -d "$tmp" || return 1
  else
    python3 -m zipfile -e "$tmp/tflint_linux_amd64.zip" "$tmp" || return 1
  fi
  install -m 0755 "$tmp/tflint" /usr/local/bin/tflint || return 1
  rm -rf "$tmp"
  have_tflint || return 1
  report installed "tflint ${TFLINT_VERSION}"
}

install_shellcheck() {
  if command -v shellcheck > /dev/null 2>&1; then
    report present "shellcheck"
    return 0
  fi
  apt_update_once || return 1
  apt-get install -y -qq shellcheck > /dev/null || return 1
  report installed "shellcheck"
}

# Claude Code's managed settings, which no file in a repository can override.
# A run on a pull request starts at its head, so without them the head's
# CLAUDE.md loads and its .claude/settings.json hooks run before the protocol
# (pilot, task 6, row 9); its own skills, agents and .mcp.json servers load
# too (#67). The protocol reads a repository's rules itself, from
# its default branch (step 7), so excluding them here loses nothing.
MANAGED_SETTINGS=/etc/claude-code/managed-settings.json

managed_settings() {
  cat <<'JSON'
{
  "disableAllHooks": true,
  "strictPluginOnlyCustomization": true,
  "claudeMdExcludes": [
    "**/CLAUDE.md",
    "**/CLAUDE.local.md",
    "**/AGENTS.md",
    "**/.claude/rules/**"
  ]
}
JSON
}

write_managed_settings() {
  local wanted
  wanted="$(managed_settings)"
  if [[ -f "$MANAGED_SETTINGS" && "$(cat "$MANAGED_SETTINGS")" == "$wanted" ]]; then
    report present "managed settings"
    return 0
  fi
  mkdir -p "$(dirname "$MANAGED_SETTINGS")" || return 1
  printf '%s\n' "$wanted" > "$MANAGED_SETTINGS" || return 1
  chmod 0644 "$MANAGED_SETTINGS" || return 1
  report installed "managed settings"
}

write_managed_settings || {
  report FAILED "managed settings"
  failed=1
}
install_terraform || {
  report FAILED terraform
  failed=1
}
install_tflint || {
  report FAILED tflint
  failed=1
}
install_shellcheck || {
  report FAILED shellcheck
  failed=1
}

if [[ "$failed" -ne 0 && "$STRICT" == "1" ]]; then
  exit 1
fi
exit 0
