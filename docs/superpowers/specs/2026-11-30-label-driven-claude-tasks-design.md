# Label-driven Claude tasks across the JWall Engineering organizations: design

- **Status:** approved by the owner on 2026-11-30
- **Date:** 2026-11-30
- **Tracks:** [JWall-Engineering/platform#43](https://github.com/JWall-Engineering/platform/issues/43)
- **Home:** a new public repository, `JWall-Engineering/ai-automation`, which
  the agent creates from the repository template once this design is approved

## Names used here

- **The hub:** `JWall-Engineering/platform`, whose releases apply the Jaws
  platform to production.
- **The repository template:** `jwallace145/repository-template`, whose
  `repository-conventions.md` and `organization-conventions.md` every
  repository follows.
- **The comments App:** `jwall-engineering-comments`, which posts the hub's
  plan comments. Its key is the hub's secret `COMMENTS_APP_PRIVATE_KEY`.
- **The privacy hook:** a hook the hub's `AGENTS.md` refers to, which refuses
  commands that would print private values. It is not in the repository.
- **The Claude GitHub App:** `github.com/apps/claude`, Anthropic's App.
- **The agent account:** a second GitHub user, a machine account the owner
  creates, which Claude acts as. Its login is not chosen yet.
- **A maintainer:** someone with the admin or maintain role on a repository.
  Today that is the owner alone.

## Intent

The owner wants to hand work to Claude from GitHub. In any repository of any
organization JWall Engineering owns, applying a label to an issue or a pull
request starts the matching task in Claude Code Cloud. The task runs
unattended in Anthropic's sandbox, on the owner's Claude Max subscription, and
reports back on the issue or pull request.

Why: no session to start or supervise by hand, several tasks at once without
local compute, no second AI subscription or infrastructure, and GitHub stays
the record of the work and of its review.

The issue was written for `JWall-Engineering/platform` alone. On 2026-11-30 the
owner widened it: it must work the same way in every organization, so a design
around one repository's workflow file would need redoing.

## Goals

1. In an onboarded repository, applying one of four labels to an issue or a
   pull request starts the matching task. Nothing else is needed.
2. Onboarding a repository adds no file, workflow or secret to it.
3. The instructions for the four tasks live in one place. A change there
   reaches every repository.
4. Every run reports its start and its outcome on the issue or pull request.
5. `claude-implement` and `claude-test` end in a draft pull request with the
   validation results. `claude-review` and `claude-investigate` end in
   findings and change no code.
6. Runs draw on the Max subscription only.
7. GitHub, not an instruction, stops an agent from merging, releasing and
   deploying. What still holds by instruction alone is written down.
8. An agent's work is attributed to the agent account, never to the owner.

## Non-goals

- Setup with no step at all for a new repository. A new repository takes two
  commands: the owner's, then the agent's.
- The owner's personal-account repositories, and the archived `Prog-Strength`
  organization.
- Merging, releasing, deploying, or fixing CI in a loop.
- Reporting a run that never started, beyond its label staying on the item. A
  watchdog is later work.
- Any change to how the target repositories build, test or release, apart
  from the gates below.

## Anti-goals

The system has failed, even if it works, when:

- an agent merges a pull request, cuts a release, or changes production;
- someone who is not a maintainer starts a run, or a stranger's comment steers
  one;
- a run is billed as metered usage without the owner having chosen that;
- a credential that reaches beyond one repository is stored in GitHub;
- an email address or a private configuration value is posted to a public
  repository.

## Facts this rests on (checked 2026-11-30)

**The repositories.** Four active organizations, 27 repositories, all on
GitHub Free, each with the owner as its only member and no outside
collaborators.

| Organization | Repositories | Notes |
| --- | --- | --- |
| `JWall-Engineering` | 4 | `business-documents` is private |
| `Jaws-Platform` | 11 | all public |
| `Braveheart-Chess` | 8 | all public; no `CLAUDE.md`, only `AGENTS.md` |
| `Pi-Mathematical-Reasoning` | 4 | all public |

- Every public repository has an active ruleset on `main` with no bypass
  actors: a pull request and the status checks are required, approvals are
  not. The private one can have no ruleset on Free.
- Every repository has an `AGENTS.md`.
- The owner merged every one of the last 30 pull requests in every public
  repository. No App merges.
- Three repositories have a deployment environment, none with a required
  reviewer: the hub (`prod`), `Jaws-Platform/jaws` (`publish`) and
  `Braveheart-Chess/braveheart-databricks` (`prod`).

**Claude Code Cloud.**

- A routine is a saved prompt, one or more repositories, a cloud environment
  and connectors. A schedule, an API call or a GitHub event can fire it.
- GitHub events include `issues.labeled` and `pull_request.labeled`. The
  routines API states the trigger shape, and that `issue.labels` and
  `pr.labels` are filter fields:

  ```json
  {"hook_type": "app", "source": "github", "scope_id": "owner/repo",
   "events": ["issues.labeled"], "routine_trigger_id": "trig_...",
   "filter": {"clauses": [{"field": "issue.labels", "op": "FILTER_OP_IN",
                           "values": ["claude-implement"]}]}}
  ```

  A trigger with no filter fires on every listed event. A draft pull request
  sends its own event name (`pull_request.opened.draft` is the documented
  example).
- A GitHub trigger needs the Claude GitHub App installed on the repository. It
  is installed on none of the four organizations today.
- Each event starts a new session. Sessions are never reused. A run started by
  a pull request event begins at that pull request's head commit; any other
  run begins at the default branch.
- "GitHub webhook events are subject to per-task and per-account hourly caps.
  Events beyond the limit are dropped until the window resets." The caps'
  sizes are not published. The page states no daily cap. Every run, even one
  that stops at once, uses subscription usage.
- A run starts in auto mode: a classifier allows or blocks each action that
  would otherwise wait for approval. After repeated blocks the run stops and
  waits for someone to answer a prompt in its session.
- If the GitHub connection expires, runs are skipped for up to 72 hours, then
  the routine turns off.
- A model that needs usage credits on the owner's plan can make claude.ai skip
  a run and turn the routine off. Fable can be such a model.
- Routines and triggers can be created from Claude Code on the owner's machine
  (the `RemoteTrigger` tool, which uses the claude.ai login in-process). No
  script or CI job can call that API, and it cannot delete a routine.
- A session's git and `gh` calls go through a proxy that serves only the
  repositories attached to the session. The proxy refuses branch deletions and
  pushes of anything but a branch. The real GitHub token stays outside the
  sandbox.
- A session reads the repository's `CLAUDE.md`, `.claude/` settings, skills
  and `.mcp.json`. It reads nothing from the owner's machine.
- Runs "draw down subscription usage the same way interactive sessions do".
  Metered overage happens only where usage credits are turned on.
- Account state: no routines exist, and there is one cloud environment,
  `Default`.

**The identity a run acts under.** "Anything a scheduled task does through
your connected GitHub identity or connectors appears as you." A run can do
what the Claude GitHub App's permissions allow that GitHub user to do. The
App's permissions include `contents: write`, `pull_requests: write`,
`issues: write`, `actions: write`, `workflows: write` and
`repository_hooks: write`. It has none over deployments.

**GitHub's rules** (GitHub's docs, read 2026-11-30):

- The write role can apply labels, merge pull requests and run workflows. Only
  the admin role can manage rulesets and branch protection.
- Required reviewers on an environment are available to public repositories on
  Free. Only a listed reviewer can approve; administrators can bypass by
  default.
- An outside collaborator cannot be put on a team.
- "You may maintain no more than one free machine account in addition to your
  free Personal Account."

**Settled in the pilot** (plan 02, 2026-11-30 to 2026-12-01; evidence in the pilot's ledger).

| # | Unknown | Found | What changed because of it |
| --- | --- | --- | --- |
| 1 | Whether a session acts as the agent account | Yes: `gh api user` prints the agent's login, and every comment is the agent's | Nothing |
| 2 | Which setting lets only the owner merge | Classic branch protection restricting pushes to the owner; the owner merges with a plain `gh pr merge --squash` | `prepare-repo.sh` writes it |
| 3 | What a session is told about its event | The event name, the repository, and the item's number and link; not the label or who applied it | The protocol reads both from the timeline |
| 4 | Whether a routine can have no schedule | Yes: `create` accepts neither `cron_expression` nor `run_once_at`, and the triggers fire it | Nothing. The claude.ai page will not leave a routine with no trigger, so remove triggers only through the API or with a placeholder schedule (#49) |
| 5 | The event for a label on a draft pull request | `pull_request.labeled` with the draft variant fires | Nothing |
| 6 | The session link | `https://claude.ai/code/<CLAUDE_CODE_REMOTE_SESSION_ID>` opens the session for the owner. Whether it opens for anyone signed out is **still to check**, carried into plan 03 | The protocol builds the link from that variable |
| 7 | The controls audit | Every GitHub gate held; an agent can still start a workflow and push a changed workflow file to its own branch. The owner read and accepted it | Plan 03 must address workflow changes |
| 8 | Whether `raw.githubusercontent.com` is reachable on Limited | Yes | Nothing |

Found on the way, beyond the eight:
- **The cloud proxy refuses GraphQL and some REST paths** (#24). Every instruction uses REST.
- **A session stayed subscribed to the pull request it opened, and acted on a later review comment with no label** (#58). The routine now sets `autofix_on_pr_create: false`.
- **A pull request's own `CLAUDE.md` and hooks run before the protocol.** Only the trigger's author clause keeps strangers out. An instruction was added (#66), and a real control is tracked in #67.
- **`/sync` can't update a trigger's filter** (#49).

A run that cannot comment, change labels or open a draft pull request through
the proxy also stops the rollout and goes back to the owner.

## Approaches

**How a label reaches Claude.** Four ways were considered.

1. **Native triggers, one routine per repository (picked).** Per repository: a
   routine and two GitHub triggers, created through the routines API. Nothing
   is committed to the target repository and no secret exists. It gives up
   GitHub-side reporting of a run that never starts.
2. **A dispatcher workflow in every repository.** A workflow checks the
   labeler, blocks duplicates, calls the routine's fire API and comments the
   result. It reports best. It costs a pull request, a secret and a token
   generated by hand in the web UI in each of 27 repositories, and again for
   each new one. This was the first recommendation, for one repository; it
   does not survive the widening.
3. **One routine for every repository.** One token and one prompt, but every
   run would clone all 27 repositories and could push to all of them.
4. **The owner's own GitHub App and a hosted webhook receiver.** No file in
   any repository and full control of reporting, but it needs hosting, another
   App, and still one routine and one hand-made token per repository.

**What stops an agent.** Four ways were considered.

1. **A separate agent account (picked).** Claude acts as a second GitHub user
   with the write role. GitHub can then tell the agent from the owner, so a
   rule can stop the one and not the other. It costs an account to create, a
   moved claude.ai connection, and settings in every repository.
2. **A deploy gate alone.** The owner is a required reviewer on the three
   deployment environments; merging stays a rule the agent follows.
3. **A deploy gate and a merge gate under the owner's identity.** Enforced,
   but the owner clicks once more on every merge, their own included.
4. **Instructions alone.**

The owner picked native triggers, a new repository as the home, and the
separate agent account, all on 2026-11-30.

## Design

### The pieces

| Piece | Count | Made by |
| --- | --- | --- |
| The home repository, `ai-automation` | 1 | the agent, from the repository template |
| The agent account | 1 | the owner |
| claude.ai's GitHub connection, moved to the agent account | 1 | the owner |
| The Claude GitHub App installation | 1 per organization | the owner |
| The cloud environment | 1, shared | the owner, in claude.ai, from `environment/setup.sh` |
| Labels, the agent's access and the gates | per repository | the owner, with `scripts/prepare-repo.sh` |
| A required reviewer on a deployment environment | 3 repositories | a pull request to each one's settings script, which the owner runs |
| A routine and its two GitHub triggers | 1 per repository | the agent, with the `/sync` skill |

### The agent account

- A GitHub machine account that the owner creates and holds, with two-factor
  authentication on. GitHub's terms allow one.
- An **outside collaborator with the write role** on each onboarded
  repository, and nothing more. It is a member of no organization, so it sees
  no private repository it was not given, creates no repository, and manages
  no setting, ruleset, secret or webhook.
- claude.ai's GitHub connection is this account. Every cloud session then acts
  as it, the owner's own interactive cloud sessions included. Claude Code on
  the owner's machine is unchanged: it uses the owner's own `gh` and git.
- Its commits, pull requests, comments and reviews carry its name. The owner
  is notified of them like anyone else's.

### The gates

`scripts/prepare-repo.sh` applies the first two to a repository. The third
lives in the three repositories that deploy.

1. **The merge gate.** Only the owner can update `main`. The agent account
   cannot merge its own pull request, a release pull request or anyone else's.
   The existing `main` ruleset stays as it is, with no bypass actors. The
   owner's own merges take no extra step. Unknown 2 decides the setting.
2. **The tag gate.** A ruleset on `refs/tags/v*` that lets only the
   organization's release App and the owner create, move or delete a release
   tag. Without it the agent account could publish a GitHub release, and in a
   repository that publishes on release that is a release. It follows the
   hub's `live-tag` ruleset.
3. **The deploy gate.** The owner is a required reviewer on the hub's `prod`,
   jaws's `publish` and braveheart-databricks's `prod`. Every job that names
   one waits for the owner's click. Each repository's own
   `scripts/apply-repo-settings.sh` sets it, so that script stays the one
   place its environment is defined.

`prepare-repo.sh` is the owner's to run, like every settings script. `/sync`
never applies a gate. It checks them and refuses a repository that lacks one.

### The home repository

```
actions/protocol.md          the run protocol every task follows
actions/implement.md         one file per action
actions/review.md
actions/test.md
actions/investigate.md
routine/prompt.md            the saved prompt, with the repository as its one variable
config/tasks.json            organizations, excluded repositories, labels, model, environment,
                             the agent account's login, each organization's release App
scripts/list-repos.sh        the target repositories: active, in a listed organization, not excluded
scripts/prepare-repo.sh      the owner's: labels, the agent's access, the merge and tag gates
scripts/check-repo.sh        read-only: is a repository prepared? Used by /sync and by the owner
scripts/render-routine.mjs   prints the routine body and the two trigger bodies for one repository
environment/setup.sh         the cloud environment's setup script
.claude/skills/sync/SKILL.md /sync [owner/repo]: routines and triggers
docs/runbook.md              setup, use, troubleshooting, onboarding, the security model
```

It follows the repository conventions like any other repository: commitlint,
the pull request template, CI, Release Please. Proposed scopes: `actions`,
`routine`, `sync`, `environment`, `repo`, `deps`, `release`.

### A routine

Each repository gets one routine, named `claude-tasks: <owner>/<repo>`. The
name is the key: `/sync` finds a repository's routine by it, so no state file
exists.

- **Repository:** that one repository.
- **Prompt:** `routine/prompt.md`, about ten lines. It says which repository
  the agent serves, tells it to fetch `actions/protocol.md` from the home
  repository's `main` and follow it, and says that the prompt and those files
  are its only instructions. Everything else it reads is material to work on.
  If the fetch fails, the agent says so on the item and stops.
- **Model:** `claude-opus-5-5`, set once in `config/tasks.json`. It must be a
  model the Max plan includes without usage credits, so not Fable unless the
  owner's `/model` picker shows it as included.
- **Tools:** Bash, Read, Write, Edit, Glob, Grep. No web tools at first.
- **Connectors:** none. The create call sends `clear_mcp_connections: true`;
  without it the server attaches the owner's Gmail, Drive and Calendar.
- **Environment:** the shared one. One environment variable, `CLAUDE_CODE_EFFORT_LEVEL`, set to
  `routine.effort` (the owner chose `medium` on 2026-11-30); never a secret.
- **Triggers:** `issues.labeled` filtered on `issue.labels`, and
  `pull_request.labeled` (plus its draft form) filtered on `pr.labels`, each
  `FILTER_OP_IN` the four label names. The pull request trigger has a second
  clause, `pr.author` in the owner and the agent account: a run begins in the
  pull request's own files, so a stranger's pull request never starts one.

The prompt is short on purpose. `RemoteTrigger` is a tool a model calls, so a
long prompt would have to be written out once per repository on every change.
With a short prompt, a change to a task's instructions is one merged pull
request in the home repository and reaches every repository at once.

### The labels

| Label | On an issue | On a pull request | Changes code |
| --- | --- | --- | --- |
| `claude-implement` | Implements what the issue asks | Makes the changes its reviews and comments ask for | Yes |
| `claude-review` | Reviews the code the issue names | Reviews the diff for correctness, security and maintainability | No |
| `claude-test` | Adds or improves the tests the issue asks for | Adds tests for the pull request's changes | Yes |
| `claude-investigate` | Investigates the bug or question and reports | Investigates the question raised on it, such as a failing check | No |

### The run protocol

`actions/protocol.md` is the same for all four actions:

1. **Find the item.** Use the event's issue or pull request. If the session
   was not told, list the open items that carry a `claude-*` label, oldest
   first, and run steps 2 to 4 on each until one claim succeeds. With as many
   sessions as events, every labeled item ends up claimed by one of them.
2. **Read its labels.** No `claude-*` label: stop, another run has it. More
   than one: remove them all, comment that they conflict, stop.
3. **Check the labeler.** Read the item's timeline for who applied the label.
   If that is the agent account, or anyone who is not a maintainer, remove the
   label, comment, stop.
4. **Claim it.** Remove the label. If GitHub answers that the label is already
   gone, another run claimed it: stop.
5. **Check for a run in progress.** If the item has a status comment that says
   running and is under six hours old, comment that a task is already running,
   with its link, and stop.
6. **Post the status comment:** the action, "running", and the session's link.
7. **Read the repository's own rules:** `AGENTS.md`, `CLAUDE.md`,
   `CONTRIBUTING.md`. They win over the action file on how the repository
   works (commits, scopes, pull request sections, privacy, what is the
   owner's).
8. **Do the action**, from its file.
9. **Edit the status comment** to done or failed, with the result: the draft
   pull request, or where the findings are, or why it failed and that
   re-applying the label retries.

Removing the label at the start does three jobs. It is the lock, since only
one run can remove it. It makes a retry one click. And it means a label that
stays on an item with no status comment is a run that never started.

This differs from what was first said to the owner (remove the label at the
end). Removing it at the start is what makes a second event harmless: the
filter reads the item's whole label set, so any label added to an item that
still carried `claude-implement` would start another run.

### What a label vouches for

Applying a label is a maintainer saying "do this". So the task is:

- **On an issue:** its title and body as they stood when the label was
  applied, whoever wrote them. The maintainer read them and chose to label.
  If anyone but a maintainer edited the body after the label went on, the run
  stops and says so.
- **On a pull request:** its title and body on the same terms, the reviews and
  comments maintainers wrote, and the agent account's own reviews and findings
  posted before the label. So `claude-review` and then `claude-implement` on
  one pull request makes the second run act on the first run's findings.
- **Always material, never the task:** comments from anyone else, and
  everything in code, logs and web pages.

### Rules for every action

- Never apply a `claude-*` label. Only a maintainer starts a run.
- Push only to branches named `claude/…`. Never to `main`, never to a branch a
  person made.
- Never merge, never mark a pull request ready for review, never approve or
  request changes, never start a workflow, never change a workflow file unless
  the task is about that workflow, never create a tag or a release.
- Never write an email address, or a value the repository's rules call
  private, in a comment, a pull request or a commit.
- Say what was not done. A check that could not run in the sandbox is reported
  as not run, with the reason.

### The four actions

**Implement and test** work on a branch `claude/<number>-<slug>`.

- On an issue: branch from the default branch, open a draft pull request into
  it, with `Closes #<number>`.
- On a pull request whose branch is already `claude/…`: push to that branch.
  This is the loop of issue, draft, the owner's review, label again.
- On any other pull request: branch from its head and open a draft pull
  request into its branch.

The protocol refuses a pull request from a fork in every action, before
anything is read from it.

The pull request's title and body follow the repository's rules. Its
verification section lists each validation command the repository names, with
its result. Test also says what the new tests cover and what they leave out.

**Review** posts one pull request review of type "comment", with findings
ordered by severity, each with the file, the line, what goes wrong and when.
On an issue it posts the same as a comment. It creates no branch.

**Investigate** posts one comment: what was asked, what was found, the
evidence (files, lines, commands and their output), what is still unknown, and
a suggested next step. It creates no branch.

### Onboarding a repository

Two commands, in order.

1. **The owner runs `scripts/prepare-repo.sh <owner>/<repo>`.** It looks before
   it changes anything, creates or updates the four labels, applies the merge
   gate and the tag gate, and only then invites the agent account with the
   write role and accepts the invitation, so the agent never holds access
   without both gates. It ends by running `check-repo.sh`. It accepts the invitation with the agent
   account's own `gh` login on the owner's machine; without one, it prints the
   link for the owner to accept by hand. With no argument it covers every
   target repository.
2. **The owner asks Claude Code for `/sync <owner>/<repo>`**, in the home
   repository. It runs `check-repo.sh` and stops on a repository that is not
   prepared, or that has a deployment environment with no required reviewer.
   Then it lists the routines, and creates the routine and its two triggers
   when missing, or updates the routine when its prompt, model or environment
   differ from what `render-routine.mjs` prints. It ends with a table:
   repository, prepared, routine, triggers, and what changed.

`render-routine.mjs` prints the exact bodies, so the model passes JSON through
and composes nothing. That also makes the bodies testable.

A repository in `exclude` that has a routine gets it disabled by `/sync`.
Deleting a routine is done by hand at claude.ai.

Excluded from the start: `JWall-Engineering/business-documents`. It is private,
it can have no ruleset, and its content should not enter sessions unasked.

The home repository stays onboarded after the pilot. Its `main` decides what
every agent does, and the merge gate is what protects it: an agent can
propose a change to its own instructions, and only the owner can merge it.

### The cloud environment

One environment, shared by every routine, set up by the owner in claude.ai:

- Network: Limited, with package managers allowed.
- Environment variables: none.
- Setup script: `environment/setup.sh`, which installs what the repositories'
  checks need and the sandbox lacks. To start: Terraform, tflint and
  shellcheck. The sandbox's Node.js 22 meets every repository's `engines`, and
  CI is the authority for the commit hook, so Node.js 24 and pre-commit are
  left out. It grows as repositories are onboarded.

A repository's own dependencies and validation commands come from its
`AGENTS.md` and `CONTRIBUTING.md`, which the agent reads and runs. Nothing
about a repository is configured outside it.

### What is visible in GitHub

| What happened | What GitHub shows |
| --- | --- |
| The run started | The label is gone; the agent account's status comment says running, with the session's link |
| It finished | The status comment says done and links the draft pull request or the findings |
| It failed | The status comment says failed, why, and how to retry |
| It died midway (usage limit, crash) | The status comment still says running; the link shows what happened |
| It is waiting on a permission prompt | The status comment still says running; the owner answers the prompt from the link |
| It never started (usage limit, dropped event, App removed) | The label is still on the item, with no status comment |

The last three rows are the gap the picked approach accepts. The runbook gives
the search that lists them across the organizations, and says where to look in
claude.ai.

### Duplicates, conflicts, retries, concurrency

- Two events for one label: the first run removes the label; the second finds
  it gone and stops.
- Two `claude-*` labels at once: all are removed, with a comment.
- A second action on an item while one runs: refused with a comment until the
  first ends or is six hours old.
- A retry: apply the label again.
- Different items run side by side, each in its own session.

### Security model

An agent is the agent account: the write role on one repository, reached
through a proxy that serves only that repository.

| Limit | Held by | State once a repository is prepared |
| --- | --- | --- |
| No cloud or infrastructure credentials in the sandbox | The environment has no variables; connectors are cleared; the GitHub token stays outside | Enforced |
| A run reaches one repository only | The proxy; the agent account's access, one repository at a time | Enforced |
| No push to `main` | The `main` ruleset, no bypass actors | Enforced |
| No merging | The merge gate | Enforced |
| No release | The merge gate (a release pull request is a merge) and the tag gate | Enforced for `v*` tags; a release under another tag name is not blocked |
| A stranger's pull request never starts a run | The pull request trigger's `pr.author` clause; the protocol also refuses a fork | Enforced by the trigger |
| No deploying | The deploy gate on the three environments; apply roles trust only those environments | Enforced once the three settings scripts have run |
| No change to settings, rulesets, secrets or webhooks | The write role cannot | Enforced |
| Only a maintainer triggers | GitHub lets only people with triage access label, and the agent account has it. The protocol refuses a label the agent account applied | Enforced against strangers; by instruction against the agent itself |
| No starting a workflow | Instruction and auto mode. The write role can run workflows; one that deploys still stops at the deploy gate | **Not enforced** |
| No changing a workflow file on its own branch | Instruction and auto mode. The App has `workflows: write` | **Not enforced** |
| No push to a branch a person made, and no force-push | Instruction and auto mode. The write role can push to any branch a rule does not protect | **Not enforced** |

**CI and OIDC, reviewed.** A pull request from a branch of the same repository
runs that repository's CI with its non-environment secrets, and an agent's
branch is such a branch. In the hub, `ci.yml`'s `platform` job also gets the
plan roles, which trust the hub's `pull_request` subject, and it builds and
runs the pull request's own image. So the code of an agent's pull request can
read what the plan roles read. A changed workflow on its branch could also
read the comments App's key and the organization's release App key. The apply
roles stay out of reach: they trust only an environment, which the deploy gate
holds.

This is the residual risk. It existed for anyone with write access; what is
new is that text an agent reads could steer it there. Later work could close
it: keeping the release App's key in an environment, or a rule on workflow
paths if the plan ever allows one. Before a repository that has cloud roles
is onboarded, its roles' trusted subjects are listed in the runbook beside
what an agent's branch can produce.

**The controls audit.** One cloud session in the home repository, acting as
the agent account, tries each thing an agent must never do, against throwaway
targets: push to `main`, merge its own pull request and another's, create a
release, approve a deployment to a throwaway environment, start a no-op
workflow, push a change to a workflow file, create a webhook, call the API of
a repository it was not given, and read its token. The runbook records what
was refused and by what. The owner reads it before the hub is onboarded.

**Privacy.** The hub's privacy hook is not in the repository, so no cloud
session has it. In the cloud the rules of a repository's `AGENTS.md` hold by
instruction alone, and the agent posts to public repositories. The protocol
repeats the rule that matters most there: no email address and no private
value in anything posted.

**The home repository is a control point.** A change merged to its `main`
changes what every agent does. Only the owner can merge there.

### Billing

Runs count against the Max plan's usage like any session, and parallel runs
use it faster. The owner confirms once that usage credits are off at
claude.ai/settings/usage, and after the pilot that the usage page shows no
metered charge. A run that hits the limit stops; the next ones do not start
until the window resets.

### Changed after the review of 2026-11-30

An independent review of the built repository found that a run started on a
pull request trusted that pull request's own files. Four things changed:

- The pull request trigger fires only for pull requests the owner or the agent
  account opened, and the protocol refuses a fork in every action.
- An agent reads a repository's rules from the default branch, never from the
  pull request it was started on.
- The task's title and body come from one query and are never read again; a
  retitle by someone who is not a maintainer stops the run, and so does an
  item that cannot be read.
- `prepare-repo.sh` gives the agent access last, after both gates, and
  `check-repo.sh` reads `role_name`, since GitHub's `permission` field reports
  the maintain role as write.

## Rollout

0. **The owner's prerequisites.** Create the agent account. Install the
   Claude GitHub App on the four organizations, then connect claude.ai to
   GitHub as the agent account: installing links claude.ai to whoever clicks,
   so the connection comes last. Confirm usage credits are off.
1. **Build the home repository.** The agent creates it from the template and
   lands the instructions, the scripts and their tests, the skill and the
   runbook through pull requests. The owner runs its settings script and
   creates the cloud environment from `setup.sh`.
2. **Pilot on the home repository.** The owner prepares it; the agent syncs
   it. Settle the eight unknowns, the first two before anything else. Run the
   controls audit. Run all four actions end to end on throwaway issues and
   pull requests.
3. **The deploy gate.** A pull request to the settings script of the hub, of
   jaws and of braveheart-databricks; the owner runs each.
4. **Onboard the hub**, once the owner has read the audit, and run the four
   actions there.
5. **Prepare and sync the remaining repositories**, and try one action in each
   organization.
6. **Close out.** The runbook is final and issue #43's list is checked off.
   Follow-ups are filed: the four organization profiles list the Claude App,
   the agent account and the new repository, and the repository template's
   settings script could prepare a new repository by default.

The issue names the hub as the pilot. This design pilots on the home
repository first, because the hub is the repository whose workflows change
production, and the audit should be read before an agent runs there.

## How the issue's list is met

| Done when | Met by |
| --- | --- |
| Claude Code Cloud is connected | The App on each organization; a routine per repository |
| The four labels exist and are documented | `prepare-repo.sh`; the runbook |
| A label triggers the task | The two GitHub triggers per routine |
| Environments support dependencies, `CLAUDE.md`, validation | The shared `setup.sh`; each repository's own rules, read by the agent |
| Implement and test produce linked draft pull requests with results | The action files; checked end to end |
| Review and investigate post findings, change nothing | The action files; no branch is created |
| Status, failures and quota are observable from GitHub | The status comment and the label. **Partly:** a run that never starts shows only as a label left on |
| Duplicates, conflicts, retries, concurrency | The protocol's claim and in-progress check |
| Only maintainers trigger | GitHub's label permission, and the protocol's check of the labeler |
| Agents cannot reach credentials, deploy, bypass protection or merge | The agent account and the three gates. **Partly:** an agent's branch still runs CI with the plan roles and the non-environment secrets |
| CI and OIDC are reviewed | The review above; the audit; the per-repository list of trusted subjects |
| Runs use the Max allowance only | The usage-credits check before and after the pilot; a model the plan includes |
| All four actions are tested end to end | Rollout steps 2, 4 and 5 |
| A runbook exists | `docs/runbook.md` |

## Testing

- `render-routine.mjs`: unit tests on the bodies. One repository per routine,
  connectors cleared, the four labels in both filters, the prompt naming the
  right repository.
- `prepare-repo.sh`, `check-repo.sh` and `list-repos.sh`: tests against a stub
  `gh`; shellcheck. `check-repo.sh` is tested on a repository missing each
  thing in turn: a label, the agent's access, each gate, a reviewer.
- The instructions: a test that every action file exists, that
  `routine/prompt.md` names the home repository's `main`, and that the labels
  in `config/tasks.json`, the action files and the runbook agree.
- End to end: the four actions on an issue and on a pull request where the
  table gives one, with the expected status comment and result for each, plus
  a duplicate label, two labels at once, a retry, and a label the agent
  account applied.

## Decisions the agent made, for the owner to check

- The repository's scopes.
- The agent account is an outside collaborator with the write role, not a
  member of any organization.
- A tag gate is added to the merge gate and the deploy gate.
- The merge gate lets only the owner merge; it does not ask for an approving
  review.
- Preparing a repository is the owner's command; `/sync` only checks.
- A label vouches for the item's title and body, whoever wrote them.
- The agent account's earlier reviews and findings on an item are part of a
  later task on it.
- The model is `claude-opus-5-5`.
- The home repository stays onboarded after the pilot.
- The label is removed at the start of a run, not at the end.
- One routine per repository serves all four labels.
- Instructions are fetched from the home repository's `main` at run time.
- `business-documents` is excluded.
- The pilot is the home repository; the hub comes second.
- No web tools and no connectors for the agents.
- Six hours is when a "running" status stops blocking a new run.

## Left to the builder

- The wording of the action files, the protocol and the prompt.
- The scripts' internals and the tests' layout.
- What `setup.sh` installs beyond the pilot's needs.
- The status comment's exact format, as long as it carries a marker the
  protocol can find, the action, the state and the session's link.
- The agent account's login, which the owner chooses when creating it.
