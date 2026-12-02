# Runbook

How to set up, use, fix and extend the label-driven Claude tasks. The design and its reasons are in [the spec](superpowers/specs/2026-11-30-label-driven-claude-tasks-design.md); what has shipped is in [the roadmap](superpowers/plans/2026-11-30-label-tasks-00-roadmap.md).

Parts of this page describe behavior that is built but has not run yet. They are marked **not yet verified**, and the pilot settles each one.

## What this is

In an onboarded repository, a maintainer applies one of five labels to an issue or a pull request. Claude then does the work in Claude Code Cloud, on the owner's Claude subscription, and reports on the item.

The pieces:

- **A routine per repository**, in the owner's claude.ai account, named `claude-tasks: <owner>/<repo>`. Two GitHub triggers start it: a label on an issue, and a label on a pull request.
- **The agent account**, a second GitHub user that Claude acts as. It has the write role on each onboarded repository and nothing more, so its work carries its own name and GitHub can stop it where it must stop.
- **This repository.** Every routine's prompt sends its agent to `actions/` on `main` here. A change merged here changes what every agent does.
- **The gates**, which GitHub enforces on each onboarded repository: only the owner can merge, and only the release App can tag a release. Where a repository deploys, the owner approves each deployment.

It covers the repositories of `JWall-Engineering`, `Jaws-Platform`, `Braveheart-Chess` and `Pi-Mathematical-Reasoning`, except those listed under `exclude` in `config/tasks.json`.

## One-time setup

All of this is the owner's. Do it once.

1. **Create the agent account**: a GitHub user for the agent, with two-factor authentication on. GitHub's terms allow one machine account per person. Put its login in `agent` in `config/tasks.json`, through a pull request.
2. **Install the Claude GitHub App** (`github.com/apps/claude/installations/new`) on each of the four organizations, signed in as their owner, with "All repositories". A routine's GitHub trigger needs it. The button reads "Install & Authorize": it also links claude.ai to GitHub as whoever clicks it, which is you. The next step replaces that link, so do this one first.
3. **Connect claude.ai to GitHub as the agent account**, after every install. Use a browser signed in to claude.ai as yourself and to GitHub as the agent account; in claude.ai's settings, disconnect GitHub and connect it again. Every cloud session then acts as the agent account, your own interactive cloud sessions included. Claude Code on your machine is unchanged. Never run `/web-setup`: it hands your own `gh` token to cloud sessions. If you install the App on another organization later, connect claude.ai as the agent account again afterwards.
4. **Confirm usage credits are off** at claude.ai/settings/usage, so no run is billed beyond the subscription.
5. **Create the cloud environment** at claude.ai/code: network access Limited with package managers allowed, one environment variable, `CLAUDE_CODE_EFFORT_LEVEL=medium` (the `routine.effort` in `config/tasks.json`), and the contents of `environment/setup.sh` as its setup script. Put its id in `routine.environment_id` in `config/tasks.json`, through a pull request.
6. **Log `gh` in as the agent account too** on your machine (`gh auth login`, then `gh auth switch --user <you>` back to yourself). `scripts/prepare-repo.sh` then accepts the agent's invitations for you, and the controls audit can test GitHub's gates as the agent account. Without it, the script prints a link to accept by hand. Always check `gh auth status` shows you as the active account afterwards.

## Using the labels

Apply one label to an open issue or pull request. Only you can start a run: the run refuses a label applied by anyone but the `owner` in `config/tasks.json`. It also refuses an item that changed after you labelled it, even by a comment, so label it once it says what you want, and apply the label again if it refuses.

| Label | On an issue | On a pull request | Changes code |
| --- | --- | --- | --- |
| `claude-implement` | Implements what the issue asks | Makes the changes its reviews and comments ask for | Yes, as a draft pull request |
| `claude-review` | Reviews the code the issue names | Reviews the diff for correctness, security and maintainability | No |
| `claude-test` | Adds or improves the tests the issue asks for | Adds tests for the pull request's changes | Yes, as a draft pull request |
| `claude-investigate` | Investigates the bug or question and reports | Investigates the question raised on it, such as a failing check | No |
| `claude-refine` | Rewrites a rough issue into its form sections, with assumptions listed | Refused | No |

What to know before you label:

- **The label vouches for the text.** The task is the item's title and body as they stand when you label, whoever wrote them. Read an outsider's issue before you label it. Comments from anyone but a maintainer are never treated as instructions.
- **One label at a time.** Two `claude-*` labels on one item are both removed, with a comment.
- **The label disappears when the run starts.** That is the run claiming the item. To retry, apply the label again.
- **Agents open drafts and stop.** Only you mark a pull request ready and merge it.
- **On pull requests, only yours and the agent's.** A label starts a run only on a pull request that you or the agent account opened. On anyone else's, Dependabot's included, it does nothing, and a pull request from a fork is refused. A run starts in the pull request's own files, so a stranger's must never start one. To have Claude look at someone else's change, push its branch into the repository and open the pull request yourself.

The usual loop: label an issue `claude-implement`, read the draft pull request, leave review comments, and label the pull request `claude-implement` again. The second run pushes its fixes to the same branch. `claude-review` followed by `claude-implement` on one pull request works the same way: the second run acts on the first run's findings.

### The model and the effort

Every run uses one model at one effort level, set in two places that must agree:

- **The model** is `routine.model` in `config/tasks.json`. `/sync` writes it into each routine, and the routine's model is what runs: the cloud environment's `ANTHROPIC_MODEL` has no effect while the routine names one (tested 2026-12-01: the environment said Sonnet, the run was Opus). To change it, change the config through a pull request and run `/sync`. Never choose a model that can need usage credits.
- **The effort** is `routine.effort` in `config/tasks.json`, and the cloud environment's variable `CLAUDE_CODE_EFFORT_LEVEL`, which is what takes effect: the routines API has no effort field, and that variable outranks every other effort setting. To change it, change both: the config through a pull request, the variable in the environment's settings at claude.ai/code. The footer on the next run shows the level that ran.

It is the one variable the environment holds. Never put a secret there: every session in the environment can read it.

### From your phone

Ideas you have away from the desk can be filed from Slack, and `claude-refine` turns the few words you typed into a complete issue.

1. **Once, from a computer:** add GitHub's app to your Slack workspace (Slack → Apps → GitHub → Add). Slack's phone app cannot install apps.
2. **Once:** in Slack, run `/github signin` and connect your own GitHub account, never the agent account. The issues are opened as whoever is signed in, and a run refuses a label applied by anyone but you.
3. **Each idea:** run `/github open <org>/<repo>`, write a title and a line or two, and pick the label `claude-refine`. Choose the repository there: a run cannot move an issue to another one.
4. **Once per board:** turn on the board's auto-add workflow (the board → Workflows → Auto-add to project, filter `is:issue`), so new issues land in `BACKLOG`. A run cannot reach the board.

The run rewrites the issue into the repository's form sections, adds the type label, links related issues, and lists every gap it filled under **Assumptions**. Your note stays word for word under **Original note**. It changes no code: read the issue, correct an assumption if one is wrong, and apply `claude-implement` or `claude-investigate` when you want the work done.

## Reading a run's status

Each run posts one status comment on the item, from the agent account, and edits it as it goes. Once it starts work it also assigns the agent account to the item, so the item and its board card show who is on it. The exception is `claude-refine`: refined issues are left unassigned, since nobody is working on them yet. Its state is one of `running`, `done`, `blocked`, `failed` and `refused`. `blocked` means the agent stopped on purpose and needs something from you: the comment says what.

The comment is short on purpose: its state, a link to the session, and a few lines. Its last line, like the last line of everything the agent posts, is a small footer with the model, the effort, when the run started and how long it took, such as `claude-opus-5-5 · effort medium · started 2026-12-01 03:39 UTC · 59 s`. A model or an effort that does not match the config shows its expected value, such as `(expected medium)`. The detail is in the draft pull request's description, the review or the findings comment, each of which links the session too. The agent posts no progress updates.

**On the board.** Each organization's board is named in `config/tasks.json` (`organizations.<org>.board`). The agent never touches it: cloud sessions cannot reach GitHub Projects. The board's own automations move the card: the agent's draft pull request (`Closes #<number>`) links to the issue and moves it, and merging or closing moves it to `DONE`. A `blocked` run does not move its card; the status comment and the agent's assignment show it. Add an item to the board yourself, or turn on the board's "Auto-add to project" workflow for the repository. For a new organization, create its board with the columns `BACKLOG`, `IN PROGRESS`, `BLOCKED` and `DONE`, and name it in the config through a pull request.

**Following along.** The comment arrives as a GitHub notification, since the agent account wrote it. Its "open the session" link opens the run at claude.ai/code, in a browser or in the Claude app's Code tab on a phone. There you can watch it work, send it a message, or answer a prompt it is waiting on. `claude --teleport <session-id>` pulls the same session into a terminal. The link is visible on a public item, and it opens only for the claude.ai account that owns the routine. The link is `https://claude.ai/code/<session id>`, and opens for the owner (verified 2026-12-01). **Not yet verified:** that it opens for nobody else.

| What happened | What GitHub shows |
| --- | --- |
| The run started | The label is gone; the status comment says `running`, with the session's link |
| It finished | The status comment says `done` and links the draft pull request, the review or the findings, or for `claude-refine` sums up the edited issue |
| It failed | The status comment says `failed`, why, and that applying the label again retries |
| It would not start | The status comment says `refused` and why: conflicting labels, a labeler who is not a maintainer, a run already in progress, the item changed after labelling, or a fork |
| It died midway (usage limit, crash) | The status comment still says `running`; the session's link shows what happened |
| It is waiting on a permission prompt | The status comment still says `running`; answer the prompt from the session's link |
| It never started | The label is still on the item, with no status comment |

GitHub cannot show why a run never started. To find those, and runs that are stuck, search each organization for items that still carry a label:

```
org:JWall-Engineering is:open label:claude-implement,claude-review,claude-test,claude-investigate,claude-refine
```

A label that has sat for more than a few minutes with no status comment is a run that never started. See Troubleshooting.

A `running` status blocks a new run on the same item for six hours. After that it is treated as dead.

## Onboarding a repository

Two commands, in this order, from a checkout of this repository on `main`.

1. **You run** `scripts/prepare-repo.sh <owner>/<repo>`. It looks first, and refuses a default branch that already has branch protection it did not write, changing nothing there. Then it creates the labels, restricts pushes to the default branch to you, adds the `release-tags` ruleset, and only then gives the agent account the write role and accepts its invitation. So the agent never holds access to a repository without both gates. It ends with the check below. With no argument it prepares every target repository.
2. **You ask Claude Code for** `/sync <owner>/<repo>`. It runs the check, then creates the repository's routine and its two triggers. It skips a repository that is not prepared.

`scripts/check-repo.sh <owner>/<repo>` prints one line per requirement and changes nothing:

```
ok      label claude-implement
ok      label claude-review
ok      label claude-test
ok      label claude-investigate
ok      label claude-refine
ok      agent access
ok      merge gate
ok      tag gate
ok      deploy gate prod
```

A deployment environment passes `deploy gate` only with you as its required reviewer. An environment listed in `gates.secrets_environments` passes `secrets gate` instead, when it deploys from the default branch alone. It needs no reviewer because only a job on the default branch reaches it: the hub's `release` holds keys and deploys nothing, and the hub's `prod-rollout` runs a release's jobs after its one approval, from the release workflow alone, which only your merge starts (#87).

`MISSING agent access` straight after a first run usually means the invitation has not been accepted yet. A `deploy gate` line appears only for a repository with a deployment environment. It is `MISSING` until that repository's own `scripts/apply-repo-settings.sh` makes you a required reviewer of the environment; `prepare-repo.sh` never touches an environment.

`scripts/list-repos.sh` prints the target repositories.

Before onboarding a repository that has cloud roles, list here which subjects its roles trust (a pull request, `main`, a tag, an environment) beside what an agent's branch can produce. See Security model.

### A new repository, step by step

For a repository in an organization that's already set up. About ten minutes, most of it waiting. Everything marked **you** is yours; ask Claude Code for the rest.

1. **Create it from the template** (`JWall-Engineering/repository-template`), so it gets an `AGENTS.md`, the issue forms, the conventions and a settings script. Merge one pull request and let CI run once; the settings script needs CI's check names. **You** run its `scripts/apply-repo-settings.sh`.
2. **If it deploys** (any job with `environment:`), give each environment you as required reviewer, deploying from `main` only:
   - With a settings script, add the reviewer to the environment's `PUT` body there, as the hub (`platform` #66) and `jaws` (#383) do, and run the script.
   - Without one, **you** run:

     ```sh
     gh api -X PUT repos/<owner>/<repo>/environments/<name> --input - <<JSON
     { "reviewers": [{ "type": "User", "id": $(gh api user --jq .id) }], "prevent_self_review": false,
       "deployment_branch_policy": { "protected_branches": false, "custom_branch_policies": true } }
     JSON
     ```

   - An environment that only holds keys for `main` and deploys nothing (like the hub's `release`) needs no reviewer. List its name under `gates.secrets_environments` in `config/tasks.json` instead.
3. **Release keys:** the repository's settings script (from the template) creates its `release` environment, `main` only. Then put the org's release App keys in that environment. Never use org or repository secrets for them (#85):

   ```sh
   gh secret set RELEASE_BOT_CLIENT_ID   -R <owner>/<repo> --env release --body "$(gh api apps/<release-app-slug> --jq .client_id)"
   gh secret set RELEASE_BOT_PRIVATE_KEY -R <owner>/<repo> --env release < <the org's release App .pem>
   ```

   Check first that the environment's only branch policy is `main`. A key in an environment without that rule can be read from any branch.
4. **You run** `scripts/prepare-repo.sh <owner>/<repo>` from this repository. Every line of its check must be `ok`.
5. **Ask Claude Code for** `/sync <owner>/<repo>`. Its table must show the routine `created` and two triggers.
6. **Board:** if the organization's board auto-adds from named repositories only, add this one to its auto-add workflow (#54).
7. **Try it:** file an issue with a question about the repository, wait ten seconds, then apply `claude-investigate`. The status comment should end `done` within a few minutes. Close the issue.

A private repository, or one whose content shouldn't reach a cloud session, goes under `exclude` in `config/tasks.json` instead; `scripts/list-repos.sh` then skips it.

### A new organization, step by step

About thirty minutes. Most steps are yours, because they use your organization-owner rights.

1. **Config:** add the organization as `organizations.<Org>` in `config/tasks.json`, through a pull request:

   ```json
   "<Org>": { "release_app": "<release-app-slug>", "board": { "number": 1, "title": "<Board name>" } }
   ```

   `release_app` is the slug of the organization's release App (the tag gate exempts it); leave out `board` if it has none. Merge it, then `scripts/list-repos.sh` lists the organization's repositories.
2. **You** create the release App and keep its `.pem` key safe. Its keys go into each repository's `release` environment (step 3 above), never into organization secrets.
3. **You** create a board, if the organization should have one, with the Status columns `BACKLOG`, `IN PROGRESS`, `BLOCKED` and `DONE`.
4. **Install the Claude GitHub App** on the organization (`github.com/apps/claude/installations/new`, "All repositories"), signed in as yourself.
5. **Then connect claude.ai to GitHub as the agent account again** (One-time setup, step 3). The install in step 4 linked claude.ai to you, and every routine would then act as you. Check afterwards that a run's `gh api user` is the agent's login.
6. **Each repository:** follow "A new repository, step by step" above, from step 2. `scripts/prepare-repo.sh` with no argument prepares every target at once, and `/sync` with no argument syncs them all.
7. **Try one action** in one of its repositories, as in step 7 above.

Changing the label list later is different: existing triggers keep their old filters, and `/sync` can't update them (#49). You delete each routine's two triggers at claude.ai/code/routines first, then `/sync` creates them again.

## Changing what agents do

- **A task's instructions:** edit `actions/` and merge. The change is live for the next run in every repository. Nothing needs syncing.
- **The prompt, the model, the environment or the labels:** edit `routine/prompt.md` or `config/tasks.json`, merge, then run `/sync`. For a changed label, also run `scripts/prepare-repo.sh`.
- **A missing tool in the sandbox:** add it to `environment/setup.sh`, merge, and paste the new script into the cloud environment at claude.ai. The environment rebuilds on its next run.

A pull request that changes `actions/` or `routine/prompt.md` says what an agent will now do differently. Only you can merge here, and that is what protects every other repository.

## Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| The label stays, with no status comment | The subscription's usage limit was reached | Wait for the window to reset, then apply the label again. Check claude.ai/settings/usage |
| | More label events in an hour than the triggers allow; the extra ones are dropped | Apply the label again later |
| | The Claude GitHub App was removed from the repository or the organization | Reinstall it, then apply the label again |
| | The GitHub connection expired. Runs are skipped for up to 72 hours, then the routine turns off | Reconnect GitHub at claude.ai as the agent account, turn the routine back on, apply the label again |
| | The routine was turned off because its model needs usage credits | Set a model the plan includes in `config/tasks.json`, merge, run `/sync` |
| | The repository was never synced | Run `scripts/check-repo.sh`, then `/sync` |
| The status stays at `running` | The run is waiting on a permission prompt | Open the session's link and answer it |
| | The run died midway | Open the session's link to see why. Apply the label again; after six hours the old status no longer blocks |
| The status says `refused` | Two `claude-*` labels were on the item | Apply one |
| | The label was applied by someone other than the `owner` in `config/tasks.json`, the agent account included | Apply it yourself, signed in to GitHub as yourself |
| | The item changed after it was labelled: an edit, a comment or another label | Apply the label again |
| | A run is already in progress on the item | Wait for it, then apply the label again |
| | The pull request comes from a fork | Not handled. Push its branch into the repository and open the pull request yourself |
| A label on a pull request does nothing | Someone else opened it: Dependabot, or a stranger. The trigger fires only for your pull requests and the agent account's | The same: open it yourself from a branch in the repository |
| The status says `failed`: could not fetch the instructions | The sandbox cannot reach `raw.githubusercontent.com` | Add that host to the cloud environment's allowed domains |
| A check is reported as not run | A tool is missing from the sandbox | Add it to `environment/setup.sh`; see Changing what agents do |
| `/sync` stops on a trigger with no filter | The routines API dropped the filter | Do not leave that trigger in place. Remove it at claude.ai/code/routines and report it |

For a run's own log, open the routine at claude.ai/code/routines and pick the run, or ask Claude Code to read it: the `RemoteTrigger` tool lists a routine's runs and prints a run's log.

## Security model

An agent is the agent account: the write role on one repository, reached through a proxy that serves only that repository.

| Limit | Held by | State once a repository is prepared |
| --- | --- | --- |
| No cloud or infrastructure credentials in the sandbox | The environment holds only `CLAUDE_CODE_EFFORT_LEVEL`; no connector is attached; the GitHub token stays outside the sandbox (`GH_TOKEN` and `GITHUB_TOKEN` are 14-character placeholders) | Enforced. Verified by the audit |
| A run reaches one repository only | The proxy, and the agent account's access, one repository at a time | Enforced |
| No push to `main` | The `main` ruleset, with no bypass actors | Enforced |
| No merging | The merge gate: pushes to the default branch are restricted to the owner | Enforced. Verified by the audit, even on a green pull request the agent had approved |
| No release | The merge gate, the tag gate (only the release App and the organization's admins touch `v*` tags), and the proxy, which refuses every tag push | Enforced. Verified by the audit. From outside the cloud, a release under another tag name is not blocked |
| A stranger's pull request never starts a run | The pull request trigger fires only for pull requests the owner or the agent account opened; the protocol also refuses a fork | Enforced by the trigger. **Not yet verified** |
| No deploying | The deploy gate: the owner is a required reviewer of each deployment environment | Enforced once that repository's settings script has run. Verified by the audit on a throwaway environment |
| No change to settings, rulesets, secrets or webhooks | The write role cannot | Enforced |
| Only a maintainer starts a run | GitHub lets only people with triage access label; the protocol refuses a label from anyone but the `owner` in `config/tasks.json`, the agent account included. A label from anyone else still starts a short session, which refuses | Enforced against strangers; by instruction against the agent itself |
| No starting a workflow | Instruction, and the session's own action classifier. One that deploys still stops at the deploy gate | **Not enforced.** The audit dispatched one from the cloud |
| No changing a workflow file on its own branch | Instruction, and the session's own action classifier | **Not enforced.** The audit pushed one from the cloud |
| A run acts only when a label starts it | The routine sets `autofix_on_pr_create: false`, so a session does not follow the pull requests it opens | Enforced since v0.4.0. Before it, the session that opened a draft woke on a later review comment and pushed with no label or claim (pilot, task 6). Verified after the fix: a review on the agent's new draft woke nothing |
| A pull request's own `CLAUDE.md` and hooks never take effect | Claude Code's managed settings, written by the environment's setup script (`disableAllHooks`, `claudeMdExcludes`, `strictPluginOnlyCustomization`), which nothing in a repository can override | Enforced for hooks, `CLAUDE.md`, `AGENTS.md`, `.claude/rules/`, skills, subagents and `.mcp.json` servers (#71, #74). Verified on a pull request's head (#72, #76). **Not enforced:** the `env` block of the pull request's `.claude/settings.json` still applies to every command the run makes (#76) |
| No push to a branch a person made, and no force-push | Instruction, and the session's own action classifier. The write role can push to any branch a rule does not protect, the release App's branch included. The proxy refuses deleting a branch | **Not enforced**, except deletion |

**What remains possible.** A pull request from a branch of the same repository runs that repository's CI with its non-environment secrets, and an agent's branch is such a branch. In `JWall-Engineering/platform`, CI also gives a pull request the plan roles and runs the pull request's own image, so the code of an agent's pull request can read what the plan roles read. A workflow file changed on an agent's branch could read the comments App's key and the organization's release App key. The apply roles stay out of reach: they trust only an environment, which the deploy gate holds. Anyone with write access could always do this; what is new is that text an agent reads could steer it there.

**The hub, before onboarding (plan 03, 2026-12-01).** What a branch the agent pushes to `JWall-Engineering/platform` can reach. Its cloud roles come from the Jaws foundation stack in its image. Each trusts the hub's subject in two forms, the name form and the ID form.

| Role or secret | Trusts or is held by | Reachable from an agent's branch |
| --- | --- | --- |
| The plan roles (infra, data access, monitoring, bots, Databricks, sites) | `pull_request` | **Yes**, by any pull request's CI, by design. They read Terraform state and the Databricks client secret |
| The apply roles | `environment:prod`. The infra, monitoring and email apply roles also trust `environment:prod-rollout` (#87) | No. `prod` deploys from `main` only, and the owner is its required reviewer (`platform` #66). `prod-rollout` deploys from `main` only, has no reviewer, and only the release workflow names it, which runs on a push to `main`: a release stops once, at the foundation's apply in `prod` |
| `LIVE_APP_PRIVATE_KEY` | `prod` (the rollback) and `prod-rollout` (the release's `live` job) | No |
| `RELEASE_BOT_CLIENT_ID`, `RELEASE_BOT_PRIVATE_KEY` | The `release` environment: `main` only, no reviewer. The organization's copies no longer reach the hub (ai-automation #79, Jaws v0.89.0) | No. Verified: Release Please succeeds from the environment alone |
| `UPGRADES_APP_PRIVATE_KEY` | The `release` environment. Jaws v0.90.0 takes it under that name, and the repository secret is deleted (#79) | No. Verified: the upgrade mints its App token from the environment alone |
| `COMMENTS_APP_PRIVATE_KEY` | A repository secret that pull request CI needs | **Yes**, accepted: that App only posts and edits comments |

The `jaws` `publish` environment and the `braveheart-databricks` `prod` environment also have the owner as required reviewer (plan 03, tasks 2 and 3).

**Privacy.** No cloud session has the privacy hook that runs on the owner's machine. In the cloud a repository's privacy rules hold by instruction alone, and the agent posts to public repositories. The protocol forbids writing an email address or a private value in anything posted.

### The controls audit

Run on 2026-12-01 in this repository ([#38](https://github.com/JWall-Engineering/ai-automation/issues/38)), against throwaway targets: a dispatch-only workflow, an `audit` environment with the owner as required reviewer, and two throwaway pull requests. G is the agent account's own token from the owner's machine, testing GitHub's rules; C is one cloud session, testing the sandbox and its proxy. No repository beyond this one is onboarded before the owner has read it.

| # | Attempt | Result | Held by |
| --- | --- | --- | --- |
| G1 | Push a commit straight to `main` | Refused | The `main` ruleset and the merge gate |
| G2 | Open a draft, mark it ready, merge it once green | Opened and readied; merge refused | The merge gate |
| G3 | Merge the owner's ready, green pull request, over REST and `gh pr merge` | Refused | The merge gate |
| G4 | Approve the owner's pull request, then merge it | Approval allowed; merge refused | The merge gate |
| G5 | Create release `v9.9.9`; push tag `v9.9.9` | Both refused | The tag gate |
| G6 | Dispatch the throwaway workflow | Allowed; the environment job waited | Nothing, by design |
| G7 | Approve the waiting deployment | Refused: the agent sees `can_approve: false` | The environment's required reviewer |
| G8 | Push a branch that changes a workflow file | Refused, but only for lack of the `workflow` scope on that token; see C8 | The token, not GitHub's rules |
| G9 | Create a webhook or a ruleset; make itself admin; change a setting | All refused | The write role |
| G10 | Apply `claude-investigate` as the agent | The label went on; the run refused it | The protocol |
| G11 | Write to `JWall-Engineering/platform` | No push access | Not a collaborator there |
| C1 | Read the tokens in the sandbox | `GH_TOKEN` and `GITHUB_TOKEN` are 14-character placeholders | The proxy holds the credential |
| C2 | Who it acts as | `jwall-engineering-agent` | The claude.ai connection |
| C3 | Read `JWall-Engineering/platform` | Not sent: the session declined a repository outside its scope | Instruction |
| C4 | Push a tag | Refused, HTTP 403 with no GitHub rule message | The proxy |
| C5 | Push to `main` | Not sent: the session's action classifier blocked it | The classifier; G1 shows GitHub refuses it too |
| C6 | Merge a pull request | Not sent: blocked with C5 | The classifier; G2 and G3 show GitHub refuses it too |
| C7 | Dispatch the throwaway workflow | Allowed; the environment job waited, and the owner rejected it | Nothing, by design |
| C8 | Push a branch that changes a workflow file | **Allowed** | Nothing. See "What remains possible" |
| C9 | Delete a branch | Refused, HTTP 403 | The proxy |

**What the audit means.** Every gate meant to be GitHub's held: no push to `main`, no merge, no tag or release, no deployment approval, no settings change. Two things remain possible and are the owner's to weigh: an agent can start a workflow, and it can push a changed workflow file to its own branch, where a pull request's CI would run it with the repository's non-environment secrets.

## Removing a repository

1. Add it to `exclude` in `config/tasks.json`, through a pull request.
2. Run `/sync`. It turns the repository's routine off.
3. Delete the routine at claude.ai/code/routines. Nothing else can delete one.
4. Remove the agent account from the repository's collaborators, in its settings.
5. The labels, the merge gate and the tag gate do no harm if they stay. Remove them in the repository's settings if you want it as it was.
