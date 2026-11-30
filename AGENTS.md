# Rules for coding agents

This file restates the repository conventions for coding agents. The human-facing version, with setup details, is [CONTRIBUTING.md](CONTRIBUTING.md); the full standard is the [repository conventions](https://github.com/JWall-Engineering/repository-template/blob/main/repository-conventions.md).

## Non-negotiable

- **Never push to `main`.** Every change reaches `main` through a pull request. Direct pushes are blocked by a branch ruleset; do not try to work around it.
- **Commits are a single line**: `type(scope): subject`, at most 100 characters, with a lowercase imperative subject and no trailing period. After that line, only a blank line and `Co-authored-by: Name <email>` trailers are allowed (your attribution trailer is fine). No body text; details go in the pull request description.
  - Types: `feat`, `fix`, `perf`, `revert`, `docs`, `refactor`, `test`, `build`, `ci`, `style`, `chore`. Never invent another.
  - Scope: exactly one of this repository's scopes, listed in `SCOPES` in `commitlint.config.mjs` and in the Scopes table in CONTRIBUTING.md (`actions`, `routine`, `sync`, `environment`, `repo`, `deps`, `release`). Never invent one; if none fits, ask. A change spanning two scopes is two pull requests, or it takes the scope it is mostly about.
  - Breaking changes use `!`: `feat(actions)!: refuse a pull request from a fork`.
- **Pull request titles are valid commit headers**, scope included. The title becomes the squash-merge commit message.
- **Pull request bodies use the template's sections, in order, every one filled in** (Summary, Why, Changes, Verification, Checklist). Write "n/a" rather than deleting one.

  ```sh
  gh pr create --title "type(scope): subject" --body-file <file>
  ```

- **Merges are squash or rebase only.** History stays linear.
- **Releases are made by merging the Release Please pull request**, which the owner merges. Do not create tags or releases by hand, and do not edit `CHANGELOG.md`, `version.txt` or `.release-please-manifest.json`.

## This repository

- **`scripts/apply-repo-settings.sh` and `scripts/prepare-repo.sh` are the owner's.** Never run them. They change repository settings, access and rulesets. The tests run them against a stub `gh` only.
- **Never create, change or run a routine except through `/sync`**, and only when the owner asks.
- **`actions/` and `routine/prompt.md` steer every agent in every repository.** A pull request that changes them says what an agent will now do differently. Never weaken a rule under a "Never" heading unless the owner asked for exactly that.
- **Never write an email address anywhere.**
- **Run the checks before opening a pull request:**

  ```sh
  npm test
  shellcheck scripts/*.sh environment/setup.sh
  ```
