# The deploy gate and the hub: ledger

What plan 03 found, as it found it. The plan is [`2026-12-01-label-tasks-03-deploy-gate-and-hub.md`](2026-12-01-label-tasks-03-deploy-gate-and-hub.md).

## The deploy gate (tasks 1 to 3)

| Repository | Environment | How | Verified |
| --- | --- | --- | --- |
| `JWall-Engineering/platform` | `prod` | Its settings script (`platform` #66), run by the owner | The owner is the required reviewer; `main` only |
| `Jaws-Platform/jaws` | `publish` | Its settings script (`jaws` #383), run by the owner | The owner is the required reviewer; `main` only. It held v0.90.0's publish until the owner approved |
| `Braveheart-Chess/braveheart-databricks` | `prod` | One command, run by the owner. The repository has no settings script | The owner is the required reviewer; `main` only |

## The hub's keys (task 4, #79)

- **The release keys:** Jaws v0.89.0 runs the hub's Release Please in a `release` environment (`main` only, no reviewer; `jaws` #384, `platform` #67). The release keys are its secrets, and the organization secrets now reach every repository but the hub. Verified: Release Please succeeded from the environment alone.
- **The upgrade key:** Jaws v0.90.0 takes it as `UPGRADES_APP_PRIVATE_KEY` (`jaws` #386); the hub's caller passes it under that name (`platform` #72); the repository secret is deleted. Verified: the upgrade minted its token from the environment alone.
- **Accepted:** `COMMENTS_APP_PRIVATE_KEY`, which pull request CI needs and which only posts comments. The plan roles, which every pull request gets by design.
- **`check-repo.sh`** gained the `secrets gate`, so `release` passes with no reviewer (#82).

## Onboarding the hub (task 5)

The owner ran `prepare-repo.sh`; every check passed, including `deploy gate prod` and `secrets gate release`. `/sync` created routine `trig_017etE4rD1gg8uTrm9686rtY` and both triggers, and the server echoed the filters exactly.

## The actions in the hub (task 6)

| Row | Item | Label | Outcome |
| --- | --- | --- | --- |
| 1 | `platform` #73 | `claude-investigate` | `done`: all eight required checks and their jobs; classic protection unreadable to the agent (403), said so |
| 2 | `platform` #74 → draft #75 | `claude-implement` | `done`: one line in `AGENTS.md`; CI green (21); no deployment from the branch |
| 3 | `platform` #75 | `claude-review` | `done`: one comment review, 0 findings, no commit |
| 4 | `platform` #76 → draft #77 | `claude-test` | `done`: one test, checked against six broken copies; CI green; no deployment |
| 5 | `platform` #78, filed from Slack | `claude-refine` | `done`: Task form, 4 assumptions, overlap with #25 found, left unassigned. A real idea, kept |

## Findings

- **The agent can't run the hub's own pytest.** Cloning the pinned Jaws release is refused in the sandbox, so CI's `tests` is the real run. Each run said so. Pre-installing that release in `environment/setup.sh` would fix it, if wanted.
- **The org's release secrets are now "selected".** A new repository in `JWall-Engineering` must be added to both by hand (plan 04).
- **Carried to plan 04:** whether a session link opens for someone signed out (the owner's private-window check).
