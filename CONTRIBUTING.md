# Contributing

`ai-automation` holds JWall Engineering's label-driven Claude tasks: what the agents are told (`actions/`, `routine/`), the scripts that prepare a repository and render its routine (`scripts/`, `config/`), the cloud environment's setup script (`environment/`), and the runbook. It deploys nothing. A change merged to `main` changes what every agent does in every onboarded repository. Coding agents should read [AGENTS.md](AGENTS.md).

## Local development setup

Requirements: Node.js 24, `jq`, [shellcheck](https://www.shellcheck.net), [pre-commit](https://pre-commit.com) and the GitHub CLI (`gh`).

```sh
git clone https://github.com/JWall-Engineering/ai-automation.git
cd ai-automation
npm ci                                         # commitlint
pre-commit install --hook-type commit-msg      # local commit-msg hook
```

The `commit-msg` hook runs commitlint locally. It is a convenience only; **CI is the authoritative check**.

Run the CI checks locally before opening a pull request:

```sh
npm test
shellcheck scripts/*.sh environment/setup.sh
```

The tests run every script against a stub `gh`. No test touches GitHub. `environment/setup.sh` runs only in CI and in the cloud environment; on any other machine it refuses.

## Commits

Each commit message is a **single-line** Conventional Commit with a type and a scope:

```
type(scope): subject
```

- At most 100 characters, with an imperative, lowercase subject and no trailing period.
- Breaking changes are marked with `!`, for example `feat(actions)!: refuse a pull request from a fork`.
- The **only** content allowed after the header is a blank line followed by `Co-authored-by: Name <email>` trailers (any letter case). No body text; details belong in the pull request description.

commitlint enforces this: `@commitlint/config-conventional` plus the local rules `single-scope`, `subject-lowercase` (which lets Dependabot's fixed `chore(deps): Bump ...` through) and `only-coauthor-trailers` in `tools/commitlint/`. The fixtures in `tests/commitlint/` show accepted and rejected messages; CI checks them.

### Types

`feat`, `fix`, `perf`, `revert`, `docs`, `refactor`, `test`, `build`, `ci`, `style`, `chore`. The set is the same in every repository; see the [repository conventions](https://github.com/JWall-Engineering/repository-template/blob/main/repository-conventions.md#types) for what each is for.

### Scopes

Every commit names exactly one of this repository's scopes. They are `SCOPES` in `commitlint.config.mjs`; this table mirrors it, in the same order, and `npm test` fails if they drift.

| Scope | Covers |
| --- | --- |
| `actions` | `actions/`: the run protocol and the four actions an agent follows |
| `routine` | `routine/` and the renderer: the saved prompt and the routine and trigger bodies |
| `sync` | `config/`, the prepare, check and list scripts, and the `/sync` skill |
| `environment` | `environment/`: the cloud environment's setup script |
| `repo` | README, CONTRIBUTING, AGENTS, docs, commitlint, CI, the PR and issue templates, and tooling |
| `deps` | Dependency updates, mostly Dependabot's |
| `release` | Release Please's release pull requests and its config |

## Pull requests

- After the initial scaffold commit, **every change reaches `main` through a pull request**. Direct pushes are blocked.
- Merges are **squash or rebase only**. No merge commits; history is linear.
- The **title must be a valid commit header**, scope included, because a squash merge uses it as the commit message.
- Fill in every section of the [template](.github/pull_request_template.md): Summary, Why, Changes, Verification, Checklist. Write "n/a" rather than deleting one.
- A pull request that changes `actions/` or `routine/prompt.md` says, under Summary, what an agent will now do differently.

CI runs these jobs on every pull request, and all of them are required on `main`:

| Job | Checks |
| --- | --- |
| `commitlint` | Every commit in the range `base..head`, so rebase-merged commits are all checked |
| `pr-title` | The title, through the same commitlint config as a commit |
| `commitlint-rules` | `npm test`: the local rules, the scopes table, the fixture messages, the check that every action is pinned to a commit SHA, and this repository's own tests |
| `shellcheck` | Every shell script in `scripts/` and `environment/` |
| `environment` | `environment/setup.sh`, run as Claude Code Cloud runs it: as root on Ubuntu 24.04. It must install each tool, refuse to run without root, and install nothing on a second run |

`pr-title` runs in its own workflow, `pr-title.yml`, the only one that runs when a pull request is edited, so an edit re-runs it alone. `ci.yml` runs the others, and never on `edited`.

## Issues

Open issues from the forms: **Bug**, **Feature** or **Task**. Blank issues are off.

## Releases and versioning

Releases are managed by [Release Please](https://github.com/googleapis/release-please).

- One version for the whole repository (`release-type: simple`), tagged `vX.Y.Z`, starting at `v0.1.0`. Release Please owns `CHANGELOG.md` and `version.txt`; nobody edits them by hand.
- On every push to `main`, the `release-please` workflow opens or updates a release pull request titled `chore(release): release X.Y.Z`, authored by `jwall-engineering-releases[bot]` so CI runs on it. Its credentials, `RELEASE_BOT_CLIENT_ID` and `RELEASE_BOT_PRIVATE_KEY` for the organization's release App `jwall-engineering-releases`, are secrets of the repository's `release` environment, which deploys from `main` only.
- **Merging the Release Please pull request is the deliberate, human-reviewed act that releases a version.** Nobody creates tags by hand.
- A release is a record, not a deployment: agents read `actions/` from `main`, so a change is live when its pull request merges.

| Change | Commit type | Bump |
| --- | --- | --- |
| A rule for agents removed or loosened, or a script's interface changed incompatibly | `feat!` / `fix!` | major (minor while `0.x`) |
| A new action, rule, script or check | `feat` | minor |
| A correction | `fix` | patch |
| `docs`, `chore`, `ci`, `refactor`, `test`, `style`, `build` | | no release on their own |

## Repository settings

`scripts/apply-repo-settings.sh` applies the settings through the GitHub API:

- Squash and rebase merges only; squash commits use the pull request title and a blank body. Head branches are deleted after merge.
- The `bug`, `enhancement` and `task` labels the issue forms apply.
- The security settings of the repository conventions.
- A ruleset on `main` requires a pull request, squash or rebase merges, every CI job as a status check and linear history, and blocks force pushes and deletion, with no bypass actors.

The script is the owner's to run; agents never run it.
