# The remaining repositories: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every target repository in the four organizations is prepared and synced, one action is tried in each organization, and the design's issue (`JWall-Engineering/platform#43`) is closed with its follow-ups filed.

**Architecture:** There's nothing new to build. The owner's `prepare-repo.sh` with no argument prepares every target, then `/sync` with no argument creates each routine and its two triggers. The one gap the survey found, `JWall-Engineering/site`'s ungated `prod`, is closed first.

**Spec:** `docs/superpowers/specs/2026-11-30-label-driven-claude-tasks-design.md` ("Rollout" steps 5 and 6).

## Global Constraints

- The owner let me merge my own pull requests for plan 04 once green. Release App pull requests stay the owner's.
- `prepare-repo.sh` and the deploy gate commands are the owner's to run.
- Each repository's own `AGENTS.md` rules apply to anything I do there.
- New routines get fresh triggers from the renderer, so #49 (updating an existing trigger's filter) doesn't arise.

## The survey (2026-12-01)

`scripts/list-repos.sh` prints 29 targets: Braveheart-Chess 8, Jaws-Platform 11, JWall-Engineering 6, Pi-Mathematical-Reasoning 4. All are public. Every one has an `AGENTS.md` except `JWall-Engineering/site`. All have issue forms except `Pi-Mathematical-Reasoning/pi` and `pi-benchmarks`, where `claude-refine` falls back to its default sections. The deployment environments:

| Repository | Environment | Reviewer |
| --- | --- | --- |
| `JWall-Engineering/platform` | `prod`, `release` | the owner; `release` passes the secrets gate |
| `Jaws-Platform/jaws` | `publish` | the owner |
| `Braveheart-Chess/braveheart-databricks` | `prod` | the owner |
| `JWall-Engineering/site` | `prod` (from `main` and `v*`) | **none**: the design missed it |

---

### Task 1: The deploy gate on `site`

`site` has no settings script, so this is one command, as for braveheart-databricks.

- [ ] **Step 1: The owner runs:**

  ```sh
  gh api -X PUT repos/JWall-Engineering/site/environments/prod --input - <<JSON
  { "reviewers": [{ "type": "User", "id": $(gh api user --jq .id) }], "prevent_self_review": false,
    "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
  JSON
  ```

- [ ] **Step 2:** Check that the reviewer is the owner and that the branch policies are still `main` and `v*`.

### Task 2: Prepare every repository

- [ ] **Step 1: The owner runs** `scripts/prepare-repo.sh`, with no argument. It skips nothing already prepared; it re-checks.
- [ ] **Step 2:** Read its output. Every target's check passes, or the failing lines are fixed (by the owner, where it's a setting) and the script runs again for that repository.

### Task 3: Sync every repository

- [ ] **Step 1:** `/sync`, with no argument, following `.claude/skills/sync/SKILL.md`. The two existing routines come back `unchanged`; 27 are `created`, each with both triggers echoed exactly as rendered.
- [ ] **Step 2:** Record the table in a ledger for plan 04.

### Task 4: One action in each organization

The hub and `ai-automation` already ran every action. One `claude-investigate` run on a throwaway question in one repository of each of the other three organizations:

| Organization | Repository |
| --- | --- |
| Braveheart-Chess | `braveheart` |
| Jaws-Platform | `jaws` |
| Pi-Mathematical-Reasoning | `pi` |

- [ ] **Step 1:** File each issue with its form's type label, wait 10 s, then apply `claude-investigate`. Each run ends `done` with findings that cite files.
- [ ] **Step 2:** Close the throwaway issues.

### Task 5: Close out

- [ ] **Step 1: The owner's private-window check.** Open a session link while signed out of claude.ai, and record whether it asks to sign in.
- [ ] **Step 2: File the follow-ups** on the JWall Engineering board, in BACKLOG:
  - the remaining release keys in an environment, repository by repository, through the template (pattern: ai-automation#79)
  - a new org repository must be added to the release secrets by hand
  - one approval per release in the hub, rather than one per `prod` job
  - a settings script for `site` and `braveheart-databricks`
  - an `AGENTS.md` for `site`
  - the organization profiles name the Claude App and the agent account
  - the template's settings script prepares a new repository by default
- [ ] **Step 3:** The runbook is final. Check off and close `JWall-Engineering/platform#43`. Set plan 04 to "Done" in the roadmap.
