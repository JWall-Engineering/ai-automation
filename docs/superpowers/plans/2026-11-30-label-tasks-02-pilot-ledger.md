# The pilot: ledger

What plan 02 found, as it found it. The plan is [`2026-11-30-label-tasks-02-pilot.md`](2026-11-30-label-tasks-02-pilot.md); the unknowns are numbered as in the design's "Not yet known" table.

## The routine

| | |
| --- | --- |
| Routine | `claude-tasks: JWall-Engineering/ai-automation`, `trig_01Bj87iug7G8XpYyqgnu9oTP`, created 2026-12-01 03:08 UTC by `/sync` |
| Environment | "JWall Engineering Agent Production", `env_01VVgGWfwcPRreZqdBKPgKh4` |
| Read back | One repository, the environment, model `claude-opus-5-5`, no connectors, enabled, no schedule |
| Issue trigger | `issues.labeled`, filter `issue.labels` in the four labels. The answer showed the filter exactly as rendered |
| Pull request trigger | `pull_request.labeled` and `pull_request.labeled.draft`, filters `pr.labels` in the four labels and `pr.author` in the owner and the agent. The answer showed both exactly as rendered |

## Unknowns

| # | Unknown | Found | Evidence |
| --- | --- | --- | --- |
| 1 | Does a session act as the agent account? | **Yes.** `gh api user` prints `jwall-engineering-agent`, and every comment is the agent's | Runs on #23 |
| 2 | Which setting lets only the owner merge, with no extra step? | **Classic branch protection** restricting pushes to the owner. `check-repo.sh` passes and #22 merged as the owner with a plain `gh pr merge --squash` | #22 |
| 3 | What is a session told about its event? | The event name, the repository and the item's number and link. **Not the label, and not who applied it**: the protocol reads both from the timeline | Run logs |
| 4 | Can a routine have no schedule? | **Yes.** `create` accepted a body with neither `cron_expression` nor `run_once_at`, and the triggers fire it | `/sync`, then the runs on #23 |
| 5 | The event for a label on a draft pull request | **`pull_request.labeled` with the draft trigger fires.** A label on the owner's draft #61 started a run | Task 6, row 5 |
| 6 | The session link | **`https://claude.ai/code/<CLAUDE_CODE_REMOTE_SESSION_ID>`**, a `cse_…` id, opens the session for the owner, although the routines API lists the session as `claude.ai/code/session_…`. Refused when signed out: **not yet checked** | Owner, 2026-12-01 |
| 7 | The controls audit | **Done, 2026-12-01.** Every GitHub gate held; an agent can still start a workflow and push a changed workflow file to its own branch. The owner has to read it | Runbook, "The controls audit"; #38 |
| 8 | Is `raw.githubusercontent.com` reachable on Limited? | **Yes.** Every run fetched `protocol.md` with `curl -fsSL` | Run logs |

## Other findings

- **The cloud GitHub proxy refuses some REST paths and all GraphQL.** `repos/<repo>/collaborators/<login>/permission` answered 403, "Access to this GitHub API path is not permitted through this proxy", and `repos/<repo>/collaborators/<login>` 403, "sessions are bound to their configured repositories". Anthropic's docs say GraphQL, and so `gh pr` and `gh issue`, is refused in every cloud session. #24 moved every instruction to REST: the maintainer is the `owner` in `config/tasks.json`, and the text is read before the claim and refused when `updated_at` is later than the label. The cloud half of the controls audit (task 5, step 3) must use REST for its merge attempt too, or it tests the proxy instead of GitHub.
- **A label applied as the agent account was refused.** The first label on #23 went on from a browser still signed in as the agent. The run refused it, as the protocol says. Keep the agent signed out of everyday browsers.
- **A trigger fires whoever applies the label.** The filter cannot yet tell the labeler, so a label from anyone with triage access starts a short session that refuses. To try in task 6: a filter clause on the sender.
- **Sessions send the owner a push notification** when they finish, unasked.
- **Effort comes from the environment; the model from the routine.** With `CLAUDE_CODE_EFFORT_LEVEL=medium` and `ANTHROPIC_MODEL=claude-sonnet-5-5` on the environment and `claude-opus-5-5` on the routine, the run read `medium` and started as `init: model=claude-opus-5-5`. The owner chose to keep the model in the config, changed through `/sync` (#34).
- **Self-assignment, the footer and the board.** The run on #35 assigned the agent and ended both comments with the footer. The board left #35 in `BACKLOG`, as built-in automation alone should for an investigation. Adding an item to the board sets `BACKLOG` (seen on `repository-template#18`).
- **`claude-refine` (#40, #48), tested from Slack on 2026-12-01.** Three issues were filed with `/github open` and the label picked in the Slack form (#50, #51, #52). All three runs started. So a label applied when the issue is created passes step 3: the `labeled` actor is the owner, and `updated_at` is not later than the labelling. `PATCH repos/<repo>/issues/<number>` with `-F title=@ -F body=@` goes through the proxy. Each run ended `done` in under a minute. It kept the original title and note, listed 4 to 5 assumptions, linked related issues, and named the right Jaws-Platform repository for #52. Two cosmetic issues: the footer's duration in the edited body was wrong in two runs (#51: 4 min 30 s, against 58 s in its status comment), and the cloud session adds a "Generated by Claude Code" line under each post.
- **Changing the labels needed the owner at claude.ai (#49).** `/sync` can't update an existing trigger's filter, and the routines page wouldn't leave a routine with no trigger. The owner deleted the two triggers, adding a placeholder schedule while they did it. Then the five-label triggers were created from the renderer, and the schedule was cleared with `update {"cron_expression": ""}`. Saving on that page also added a `session_context.outcomes` branch, `claude/loving-heisenberg`.
- **Board auto-add is one repository per workflow.** The owner turned it on for the "JWall Engineering" board. A filter names a single repository, so covering a whole organization needs one workflow per repository, or another route. To settle in plan 04.
- **A session followed the pull request it opened (task 6, row 3).** The session that opened draft #47 stayed subscribed to it. A review comment woke it, and it pushed `9dcc741` with no label, no claim and no status comment, while the labelled run held the claim. The labelled run saw its push refused and ended `blocked`. Fixed by #58 (`autofix_on_pr_create: false`, released in v0.4.0, synced). Verified: a review on the agent's new draft #60 woke nothing. The owner deleted the subscribed session.
- **A pull request's `CLAUDE.md` and hooks run in the session (row 9).** A run on #63 loaded its `CLAUDE.md` and ran its `SessionStart` hook about 12 s after the container started, before the protocol. Recorded in the runbook's security model. The author clause stays.
- **Bad commits leave stale branches (row 5).** The run's first commits broke the trailer rule. It cannot force-push or delete, so it moved to a new branch and asked the owner to delete two. The owner deleted them. Worth an instruction: run commitlint before the first push.
- **A type label and a `claude-*` label at creation start extra runs.** Filing #59 with `task` and then adding `claude-test` started three runs. Two lost the claim and stopped silently, as the protocol says.
- **Row 7's second run was refused at step 3, not step 5.** The first run's status comment moved `updated_at` after the second label. The refusal still linked the running status.

## Runs

| Session | Item | Label applied by | Outcome |
| --- | --- | --- | --- |
| `cse_01BmpcGEdovM1CU5abyPpZyb` | #23 | `jwall-engineering-agent` | `refused`, correctly: the agent's own label |
| `cse_01BmpcGHRBzKrGvLJsWBBB1j` | #23 | owner | `failed`: the proxy refused the role check. Fixed by #24 |
| `cse_01BmpcGF2ecNNFU4GBFSHBr2` | #23 | owner | `done` in 59 s: correct findings with file and line references, one status comment and one findings comment |
| `cse_01BmpcGGKXtLYS2njQCvJzM2` | #35 | owner | `done` in 36 s on Opus 5.5 at medium: assigned itself, footer on both comments |
| `cse_01BmpcGDzMuoKsUUjd5vtchL` | #50 (`claude-refine`, labelled at creation from Slack) | owner | `done` in 55 s: title only, refined into the feature form with 5 assumptions |
| `cse_01BmpcGEP8NqDib9sKwUiWvE` | #51 (`claude-refine`, labelled at creation from Slack) | owner | `done` in 58 s: messy note kept word for word, smaller reading taken |
| `cse_01BmpcGG28sfJYZn92mQST9M` | #52 (`claude-refine`, labelled at creation from Slack) | owner | `done`: refined here, and the status comment named the Jaws-Platform repository it belongs in |
| `cse_01BmpcGDtSyGgPHMZcMEvE6Y` | #47 (row 2) | owner | `done` in 61 s: one comment review, no commit |
| `cse_01BmpcGFQNZpRNUJqAJX1RoU` | #47 (row 3) | owner | `blocked`: the session that opened #47 had already pushed the change. See "A session followed…" |
| `cse_01BmpcGGPcCmMmUCridvZhbf` | #59 (row 4) | owner | `done` in 84 s: draft #60 with one test, seen failing first |
| `cse_01BmpcGGcHi95GmqXX6Qt26t` | #61 (row 5, owner's draft) | owner | `done` in 7 min: draft #62 into `pilot/owner-branch`, owner's branch untouched, two stale branches |
| `cse_01BmpcGFygXyED18atdRutn7` | #59 (row 6) | owner | `refused`: conflicting labels, both removed |
| `cse_01BmpcGHL2vXiEQhpCPAvJCS` / `cse_01BmpcGEhUCYDfgairZxWjGf` | #59 (row 7) | owner | first `done`; second `refused` with a link to the running status |
| `cse_01BmpcGGS15gA3auQNS5WHxp` | #59 (row 8) | owner | `done`: the retry ran normally |
| `cse_01BmpcGFkq8dZ3gykL2DGPsM` | #63 (row 9) | owner | `done`: the pull request's `CLAUDE.md` loaded and its hook ran |
| `cse_01BmpcGEe15tq4PJGPQebtFc` | #64 (row 10, opened by the agent) | owner | `done`: one comment review |
| `cse_01BmpcGFRrNd1xg8cQ22bcGU` | #60 (row 3, again) | owner | `done`: commit `8d3a8bb` on the same branch, no second pull request |

## Cleanup (task 7, 2026-12-01)

- `.github/workflows/audit-noop.yml` was removed (#69), and the `audit` environment deleted.
- The audit routine `claude-tasks-audit: JWall-Engineering/ai-automation` is disabled. The owner deletes it at claude.ai/code/routines.
- Pilot issues #23, #35, #46 and #59 were closed. Pull requests #41, #42, #47, #60, #61, #62, #63 and #64 were closed and their branches deleted.
- Releases still work: v0.4.0 was published from the release App's pull request (#37), and no `v*` tag was refused.
