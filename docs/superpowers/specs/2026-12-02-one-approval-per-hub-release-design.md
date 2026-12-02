# One approval per hub release: design

Issue: #87. Agreed with the owner on 2026-12-02.

## Intent

A hub release (`JWall-Engineering/platform`, `release.yml` calling Jaws's `platform-release.yml`) stops for the owner's approval on each of its five `prod` jobs. The owner wants **one** deliberate approval per release, on the first apply, and the rest to roll out automatically, without letting the agent account deploy.

## The principle

An approval is needed only for what the agent can *start*. The agent has the write role, so it can push branches and start any `workflow_dispatch` workflow; it can't merge to `main`, because the merge gate holds. A hub release starts only when the owner merges the release pull request, so that path is already owner-gated. The approval is kept on the release's first apply as a deliberate "deploy now?" moment. The hub's own manual workflows (`rollback`, `bot-apply`, `databricks-apply`, `sweep`) stay fully reviewed, because the agent could start them.

## The design (option A)

Two environments per stage, named `<stage>` and `<stage>-rollout`. Only `prod` exists today.

| Environment | Branch rule | Reviewer | Used by |
| --- | --- | --- | --- |
| `prod` | `main` only | the owner | the release's `apply` job (**the one approval**); `rollback`, `bot-apply`, `databricks-apply`, `sweep` |
| `prod-rollout` | `main` only | none | the release's `image`, `current`, `live`, `monitoring-apply` and `email-apply` jobs, and nothing else |

A future `dev` would have `dev` and `dev-rollout`, both without a reviewer: the same workflow shape, with only GitHub settings differing. Multi-stage support is **not** in scope; only the names follow the pattern.

### What changes

1. **`Jaws-Platform/terraform-aws-jaws-ci`, module `ci-apply-role`:** trust more than one environment. Add `additional_environments` (a list, default `[]`) beside `environment`. Each name adds the `environment:<name>` subject in both forms the module already writes (the name form and the ID form). Backward compatible. Tests, then a module release.
2. **`Jaws-Platform/jaws`, foundation:** pin the new module version. The roles the rollout jobs assume also trust `prod-rollout`:
   - `jaws-infra-ci-apply` (`image` pushes the hub image; `current` moves the tag)
   - `jaws-monitoring-ci-apply` (`monitoring-apply`)
   - `<name_root>-email-ci-apply` (`email-apply`)

   Nothing else changes: data-access, bot and Databricks apply roles stay `prod` only. Update the role comments ("trusted for environment:prod and environment:prod-rollout"), the foundation's tests and fixtures, and the README's role table. **This is release 1**: it ships trust only, no workflow change.
3. **Hub, release 1:** upgrade to that Jaws release, then the hub's next release applies the new trust, with today's five approvals for the last time. This release also moves `live`, which unblocks #97.
4. **`Jaws-Platform/jaws`, workflows (release 2):** in `platform-release.yml`, `image`, `current`, `live`, `monitoring-apply` and `email-apply` use `environment: prod-rollout`; `apply` stays `prod`. The `live` job's `LIVE_APP_PRIVATE_KEY` must then be a secret of `prod-rollout`. Update the header comments and `tests/test_platform_release.py`, which pins each job's environment. Keep owner and brand names out of product files (a test enforces it).
5. **Hub:**
   - its settings script defines `prod-rollout`: `main` only, no reviewer, with a test like `test_the_release_environment_deploys_from_main_only`
   - a hub test asserts that no workflow but `release.yml`'s call names `prod-rollout`, and that `rollback`, `bot-apply`, `databricks-apply` and `sweep` still use `prod`
   - the owner (or a session with their leave and the key file's path) sets `LIVE_APP_PRIVATE_KEY` in `prod-rollout`; the deployments App's key file is the owner's, so ask for its path and never search for it
   - upgrade to release 2
6. **`ai-automation`:** add `prod-rollout` to `gates.secrets_environments` in `config/tasks.json`, so `check-repo.sh` accepts it (`main` only, no reviewer). Update the runbook's security table and the hub row. Consider renaming that key later, since it now lists unreviewed environments generally.

### Order (each step's trust must exist before a job uses it)

1. Module release with `additional_environments`.
2. Jaws release 1: the foundation trusts `prod-rollout`; no workflow change.
3. Hub: upgrade to Jaws release 1, then a hub release, **five approvals**, which applies the trust. Check with `aws iam get-role` (or the plan output) that the three roles trust both environments. #97 can proceed.
4. Hub: create `prod-rollout` (settings script) and set `LIVE_APP_PRIVATE_KEY` in it, **before** step 5. The `main`-only rule must exist before the key goes in.
5. Jaws release 2: the jobs move to `prod-rollout`.
6. Hub: upgrade to Jaws release 2, then a hub release. Expected: **one approval**, on `apply`. Every other job runs without stopping, and succeeds.

## Safety

- **The agent can't reach `prod-rollout`:** the environment is `main`-only, and the only workflow naming it is the release, which runs on a push to `main`. Only the owner can merge to `main`. A branch workflow naming `prod-rollout` is refused by the branch rule; a dispatch runs only workflows already on `main`.
- **`jaws-infra-ci-apply` becomes reachable without a click,** but only from the release workflow on `main`, whose code the owner merged. The `image` job could later get a narrower role (ECR push only); that's noted, not required.
- **What the agent can start stays fully reviewed** (`prod`), and the controls audit's findings stand.
- **Rollback plan:** revert Jaws release 2 (the jobs go back to `prod`, five clicks again). The extra trust is harmless if unused; remove it later with the module's default.

## Tests

- **The module:** a test that each name in `additional_environments` adds both subjects, and that `[]` changes nothing.
- **Jaws:** each release job's environment is pinned, with only `apply` in `prod`; the foundation's role trust fixtures include `prod-rollout` for exactly the three roles.
- **The hub:** `prod-rollout` is `main` only, with no reviewer; only `release.yml` uses it; the manual workflows use `prod`.
- **Live:** release 2's hub release stops once, at `apply`.

## Left to the builder

The exact module variable name, the test file layout in each repository, and whether `image` gets a narrower role now or in a follow-up.
