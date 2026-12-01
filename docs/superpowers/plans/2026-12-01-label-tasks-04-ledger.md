# The remaining repositories: ledger

What plan 04 found, as it found it. The plan is [`2026-12-01-label-tasks-04-remaining-repositories.md`](2026-12-01-label-tasks-04-remaining-repositories.md).

## The deploy gate on site (task 1)

`JWall-Engineering/site`'s `prod` deployed with no reviewer; the design had missed it. The owner ran the one command. Its required reviewer is now the owner, and its policies are still `main` and `v*`. All four deployment environments wait for the owner.

## Prepare and sync (tasks 2 and 3)

`prepare-repo.sh` passed for all 29 targets. `/sync` created 27 routines and 54 triggers; every trigger's filter came back exactly as rendered. `ai-automation` and `platform` were left unchanged, both verified earlier the same day. Nothing failed and nothing was disabled. (A subagent could not reach the routines tool and made no calls, so the sync ran in the main session.)

| Repository | Routine |
| --- | --- |
| Braveheart-Chess/.github | `trig_012wixynDpEh7YzMtqMSRacg` |
| Braveheart-Chess/braveheart | `trig_014NmYCKt1oiJEDQFdo2FE7m` |
| Braveheart-Chess/braveheart-branding | `trig_01Rt6tFHSZJqJRBCR7h3E2KD` |
| Braveheart-Chess/braveheart-databricks | `trig_01TqDAqir9f5FcNVgDv1kvZ8` |
| Braveheart-Chess/braveheart-lichess-bot | `trig_01AuE5rss5sEu6FmSoVPK6gU` |
| Braveheart-Chess/braveheart-selfplay | `trig_01Niyds2SenN22L55y2EGVNh` |
| Braveheart-Chess/braveheart-trainer | `trig_01J2QabrFBbSLjeVAbHLR8hD` |
| Braveheart-Chess/homebrew-tap | `trig_017N4UToSJWJ2tHWcJcQAeF5` |
| JWall-Engineering/.github | `trig_01VqKYJoqTCg4sNLisTb8ArU` |
| JWall-Engineering/ai-automation | `trig_01Bj87iug7G8XpYyqgnu9oTP` (plan 02) |
| JWall-Engineering/jwall-engineering-branding | `trig_01NRhF2hCb134K7j5oLU8xwK` |
| JWall-Engineering/platform | `trig_017etE4rD1gg8uTrm9686rtY` (plan 03) |
| JWall-Engineering/repository-template | `trig_016mqoSfyjoG4rAFKNumCPMZ` |
| JWall-Engineering/site | `trig_01N3jJNv3X9f2yMjBM3cS9BP` |
| Jaws-Platform/.github | `trig_0184kyz9dHo8aFNNPuq6V4JM` |
| Jaws-Platform/jaws | `trig_01C9Yvhy8nrxCXLsRcxJUKfH` |
| Jaws-Platform/jaws-branding | `trig_019WsKtXiGbbq6MZGv8VnhXk` |
| Jaws-Platform/terraform-aws-jaws-ci | `trig_01C6iKWc1WUcr88eeW1fFZc1` |
| Jaws-Platform/terraform-aws-jaws-databricks | `trig_01XS3tSpLsj8qCVEZqXmkWbA` |
| Jaws-Platform/terraform-aws-jaws-foundation | `trig_01RHDLuALuRnFksJ66Fxha62` |
| Jaws-Platform/terraform-aws-jaws-lichess-bot | `trig_018JCStpCQ1Bv7jXd67CHjP8` |
| Jaws-Platform/terraform-aws-jaws-monitoring | `trig_01NDkUYRaDMj9qvzwZuoebBi` |
| Jaws-Platform/terraform-aws-jaws-network | `trig_0146p4ENUbZ6GmBfbHbdFA69` |
| Jaws-Platform/terraform-aws-jaws-research | `trig_016CGF2DE2R5u5tzEZHkuZ2y` |
| Jaws-Platform/terraform-aws-jaws-static-site | `trig_01G5mFXNy2LZgRBGxX2T8dGZ` |
| Pi-Mathematical-Reasoning/.github | `trig_01Y47sd9kY3zWcB35QApTWr8` |
| Pi-Mathematical-Reasoning/pi | `trig_01MCmBs6f4Np1dNPPwwjAHwz` |
| Pi-Mathematical-Reasoning/pi-benchmarks | `trig_01NnquzTM6HJMUXBnbKYK1Sk` |
| Pi-Mathematical-Reasoning/pi-branding | `trig_01NuWYkHh9DHhCmxKgeTZ9HM` |

## One action in each organization (task 4)

| Item | Outcome |
| --- | --- |
| `Braveheart-Chess/braveheart#298` | `done`: build and test commands and their CI jobs; it reproduced the build, tests, bench and perft on a clean clone |
| `Jaws-Platform/jaws#388` | `done`: 15 reusable workflows, and the 7 that run in an environment |
| `Pi-Mathematical-Reasoning/pi#29` | `done`: build and test commands and their CI jobs, in a repository with no issue forms |

## Follow-ups (task 5)

#85 release keys in an environment everywhere; #86 new repositories and the selected release secrets; #87 one approval per hub release; #88 settings scripts for site and braveheart-databricks; #89 an AGENTS.md for site; #90 the organization profiles; #91 the template prepares a new repository. Also still open: #49, #54, #55.
