[![JWall Engineering](https://raw.githubusercontent.com/JWall-Engineering/jwall-engineering-branding/main/assets/banner/jwall-engineering-readme-banner.png)](https://github.com/JWall-Engineering)

# ai-automation

[![GitHub release](https://img.shields.io/github/v/release/JWall-Engineering/ai-automation?label=release)](https://github.com/JWall-Engineering/ai-automation/releases/latest)
[![CI](https://github.com/JWall-Engineering/ai-automation/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/JWall-Engineering/ai-automation/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/JWall-Engineering/ai-automation/blob/main/LICENSE)

Label-driven Claude tasks for every repository JWall Engineering owns. Apply `claude-implement`, `claude-review`, `claude-test` or `claude-investigate` to an issue or a pull request, and Claude does the work in Claude Code Cloud and reports back on it. This repository holds what the agents are told, the scripts that prepare a repository, and the runbook.

## How it works

Each onboarded repository has one routine in Claude Code Cloud. A `claude-*` label on an issue or a pull request starts it. The run acts on GitHub as a separate agent account with write access only, reads its instructions from `actions/` on this repository's `main`, and reports through one status comment on the item. It opens draft pull requests; only the owner merges, releases or deploys, and GitHub enforces that.

| Path | What it holds |
| --- | --- |
| `actions/` | The run protocol and one file per label: what every agent is told |
| `routine/prompt.md` | The short prompt every routine carries, which points at `actions/` |
| `config/tasks.json` | The organizations, the excluded repositories, the labels, the routine's settings |
| `scripts/` | The owner's `prepare-repo.sh`, the read-only `check-repo.sh` and `list-repos.sh`, and the renderer of the routine bodies |
| `.claude/skills/sync/` | `/sync`, which creates and updates the routines from Claude Code |
| `environment/setup.sh` | The cloud environment's setup script |
| `docs/runbook.md` | Setup, use, troubleshooting, onboarding and the security model |

The shell scripts in `scripts/` run under `#!/usr/bin/env bash` and need bash 3.2 or later, as [`scripts/lib.sh`](scripts/lib.sh) states, so the bash macOS ships with is enough.

Start with the [runbook](docs/runbook.md). The reasons behind the design are in the [spec](docs/superpowers/specs/2026-11-30-label-driven-claude-tasks-design.md), and what has shipped is in the [roadmap](docs/superpowers/plans/2026-11-30-label-tasks-00-roadmap.md).

Contribution rules are in [CONTRIBUTING.md](CONTRIBUTING.md); the rules for coding agents are in [AGENTS.md](AGENTS.md).
