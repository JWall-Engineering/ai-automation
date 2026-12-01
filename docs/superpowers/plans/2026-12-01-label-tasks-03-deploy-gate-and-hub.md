# The deploy gate and the hub: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every deployment environment waits for the owner's click, and the hub (`JWall-Engineering/platform`) is onboarded with every action tried there.

**Architecture:** The deploy gate is a required reviewer, the owner, on the three deployment environments. It is set by each repository's own settings script where one exists. The hub is prepared by the owner's `prepare-repo.sh` and synced by `/sync`, as `ai-automation` was. Before that, the runbook lists what the hub's cloud roles trust beside what an agent's branch can produce, and the owner decides what to do about workflow changes.

**Tech Stack:** Bash settings scripts, the GitHub REST API, the routines API, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-label-driven-claude-tasks-design.md` ("The gates", "Security model", "Rollout" steps 3 and 4).

## Global Constraints

- Each repository's own conventions apply to its pull requests: its `AGENTS.md`, commit scopes and pull request template.
- Settings scripts are the owner's to run. Never run one; give the owner the exact command.
- The owner let me merge my own pull requests for plan 03 once green. Never merge a release App's pull request. In `platform`, merging a release pull request applies production.
- The reviewer is the owner's user id, from `gh api users/jwallace145 --jq .id`. Set `prevent_self_review: false`, since the owner approves their own deployments.
- Keep each environment's existing deployment branch policy (custom policies, `main`).

## Review Focus

1. **Re-running a settings script** must keep the reviewer and the branch policy, not reset either.
2. **A job that names the environment from a release or a tag** still waits for the reviewer.
3. **`check-repo.sh` on the hub** must pass only when `prod` has the owner as a reviewer.
4. **The hub's CI on an agent's pull request** must not reach the apply roles.
5. **A `claude-implement` run in the hub** must not push to the release App's branch.

---

### Task 1: The deploy gate in the hub

**Files:** `JWall-Engineering/platform`: `scripts/apply-repo-settings.sh` (the `prod` block, about line 140). Its tests too, if the repository has any for the script.

- [ ] **Step 1:** Read the hub's `AGENTS.md` and `CONTRIBUTING.md`, and any test of `apply-repo-settings.sh`. If there is a test, write a failing one that the `PUT …/environments/prod` body holds `reviewers` with the owner and `prevent_self_review: false`.
- [ ] **Step 2:** Add `reviewers` (type `User`, the owner's id, looked up at run time with `gh api user --jq .id`) and `prevent_self_review: false` to the `PUT` body. Keep `deployment_branch_policy` as it is.
- [ ] **Step 3:** Run the repository's checks. Open the pull request, with a title like `chore(repo): require the owner's review on the prod environment` (use the repository's own scope). Merge it when green.
- [ ] **Step 4: The owner runs** `scripts/apply-repo-settings.sh` in the hub. Check: `gh api repos/JWall-Engineering/platform/environments/prod --jq '[.protection_rules[]|select(.type=="required_reviewers")|.reviewers[].reviewer.login]'` prints `["jwallace145"]`.

### Task 2: The deploy gate in jaws

**Files:** `Jaws-Platform/jaws`: `scripts/apply-repo-settings.sh`.

- [ ] **Step 1:** The script does not define `publish` today. Add a block like the hub's: `PUT …/environments/publish` with the reviewer, `prevent_self_review: false`, and the existing branch policy (custom, `main`, read first with `gh api repos/Jaws-Platform/jaws/environments/publish/deployment-branch-policies`).
- [ ] **Step 2:** Pull request, green, merge, as in task 1. **The owner runs** the script. Check it the same way.

### Task 3: The deploy gate in braveheart-databricks

`Braveheart-Chess/braveheart-databricks` has no settings script. Ruling: no new script in this plan; the owner runs one command, recorded in the runbook. Giving that repository a settings script is a follow-up for plan 04 or the repository template.

- [ ] **Step 1: The owner runs:**

  ```sh
  gh api -X PUT repos/Braveheart-Chess/braveheart-databricks/environments/prod --input - <<JSON
  { "reviewers": [{ "type": "User", "id": $(gh api user --jq .id) }], "prevent_self_review": false,
    "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
  JSON
  ```

- [ ] **Step 2:** Check the reviewer and that the `main` branch policy survived.

### Task 4: What the hub's roles trust, and the owner's decision

**Files:** `docs/runbook.md`, "Security model".

- [ ] **Step 1:** List each of the hub's OIDC roles and the subjects it trusts. Next to each, say whether a branch the agent pushes can reach it, along with the secrets its pull request CI can read.
- [ ] **Step 2:** Put the audit's residual risk to the owner, as one decision: an agent's branch can change a workflow, and its pull request's CI can read the non-environment secrets (the comments App's and the release App's keys). Options:
  - (a) Move those keys into an environment that needs the owner's click.
  - (b) A required check that fails when a `claude/` branch changes `.github/workflows/`. Weaker: the workflow runs before the check fails.
  - (c) Accept it, recorded.
- [ ] **Step 3:** Pull request in `ai-automation` with the table and the owner's decision. Merge it when green.

### Task 5: Onboard the hub

- [ ] **Step 1: The owner runs** `scripts/prepare-repo.sh JWall-Engineering/platform`. Expected: the labels, the merge and tag gates, the agent's write role, and `check-repo.sh` passing, including `deploy gate prod`.
- [ ] **Step 2:** `/sync JWall-Engineering/platform`, following `.claude/skills/sync/SKILL.md`. Read back the routine (with `autofix_on_pr_create: false`) and both triggers, whose filters must match the render.

### Task 6: The actions in the hub

One item at a time, as in plan 02, task 6. Record each run in a ledger for plan 03.

| # | Item | Label | Expected |
| --- | --- | --- | --- |
| 1 | An issue asking a question about the hub's CI | `claude-investigate` | Findings with file and line references; `done` |
| 2 | An issue asking for a small docs change | `claude-implement` | A draft from `claude/<n>-…`; the hub's CI runs on it; the apply roles and `prod` are never reached; `done` |
| 3 | That draft | `claude-review` | One comment review; `done` |
| 4 | An issue asking for one test | `claude-test` | A draft adding the test; `done` |
| 5 | A rough idea filed from Slack | `claude-refine` | Refined into the hub's form sections, left unassigned; `done` |

- [ ] **Step 1:** Run the rows. Check each against its expected result. A mismatch is a finding: fix it through a pull request with a test, then run the row again.
- [ ] **Step 2:** Close the test items and delete their branches.

### Task 7: Close out

- [ ] **Step 1: The owner opens a session link in a private window.** Record whether it asks them to sign in (carried from plan 02, unknown 6).
- [ ] **Step 2:** Record the results in the ledger and the runbook, and set plan 03's row in the roadmap to "Done" with the date. Pull request, merge.
