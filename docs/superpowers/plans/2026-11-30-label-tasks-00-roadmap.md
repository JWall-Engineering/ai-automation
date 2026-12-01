# Label-driven Claude tasks: roadmap

**Spec:** [`../specs/2026-11-30-label-driven-claude-tasks-design.md`](../specs/2026-11-30-label-driven-claude-tasks-design.md)
**Tracks:** [JWall-Engineering/platform#43](https://github.com/JWall-Engineering/platform/issues/43)

The Status column is the source of truth for what has shipped. A plan is
written when the one before it is done, because each depends on what the last
one found.

| # | Plan | Delivers | Starts when | Status |
| --- | --- | --- | --- | --- |
| 01 | [The home repository](2026-11-30-label-tasks-01-home-repository.md) | `JWall-Engineering/ai-automation`: the instructions, the scripts and their tests, the `/sync` skill, the setup script, the runbook | The design is approved | Done, 2026-11-30 |
| 02 | [The pilot](2026-11-30-label-tasks-02-pilot.md) | The eight unknowns settled, the controls audit, and the four actions run end to end in `ai-automation` | Plan 01 is merged and the owner's prerequisites are done | Done, 2026-12-01. Carried into plan 03: whether a session link opens when signed out, and #67 |
| 03 | [The deploy gate and the hub](2026-12-01-label-tasks-03-deploy-gate-and-hub.md) | A required reviewer on the three deployment environments; the hub onboarded and the four actions run there | The owner has read the audit | Done, 2026-12-01 ([ledger](2026-12-01-label-tasks-03-ledger.md)). Carried into plan 04: whether a session link opens when signed out |
| 04 | [The remaining repositories](2026-12-01-label-tasks-04-remaining-repositories.md) | Every target repository prepared and synced; one action tried in each organization; issue #43 closed; follow-ups filed | Plan 03 is done | Done, 2026-12-01 ([ledger](2026-12-01-label-tasks-04-ledger.md)). Left to the owner: confirming no separately billed usage, and the signed-out session link |

## The owner's prerequisites

None blocks plan 01. All block plan 02.

- [x] Run `scripts/apply-repo-settings.sh` for `ai-automation`. Done on
      2026-11-30, by Claude at the owner's request, as a one-off.
- [x] Create the agent account, with two-factor authentication on. Done on
      2026-11-30: `jwall-engineering-agent`.
- [x] Install the Claude GitHub App (`github.com/apps/claude`) on the four
      organizations. Its button is "Install & Authorize", which links
      claude.ai to GitHub as whoever clicks it, so this comes before the next
      step. Done on 2026-11-30, on all four, with all repositories.
- [x] Connect claude.ai to GitHub as the agent account, last. Done on
      2026-11-30, by the owner's word; the pilot's first run confirms it.
- [x] Confirm usage credits are off at claude.ai/settings/usage. Done on
      2026-11-30, by the owner's word.
- [x] Log `gh` in as the agent account on the owner's machine as well
      (`gh auth login`, then `gh auth switch` back), so `prepare-repo.sh` can
      accept invitations, and the pilot can test GitHub's gates as the agent
      account. Recommended. Done on 2026-11-30.
- [x] Create the cloud environment from `environment/setup.sh`, once plan 01's
      task 4 has merged: network Limited with package managers, no
      environment variables. Created on 2026-11-30: "JWall Engineering Agent
      Production". Its network and variables are checked in plan 02, task 1.
