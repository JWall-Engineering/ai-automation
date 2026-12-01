# `claude-refine`: design

Issue: #40. A short design (a small change), agreed with the owner on 2026-11-30.

## Intent

The owner has feature ideas away from the desk. They file them from Slack on a phone with GitHub's Slack app (`/github open <org>/<repo>`): a title, maybe a sentence. In that form they pick the label `claude-refine`. Claude turns the rough note into an issue the owner would have been happy to write themselves, so the idea isn't lost and is ready to act on later. Refining never builds anything. The owner reads the refined issue and decides whether to apply `claude-investigate` or `claude-implement`.

Tested in #43: an issue filed this way is opened as the owner, with the label field available, and may have an empty body.

## Goals

- Rewrite the issue's body into the repository's issue form sections, chosen from `.github/ISSUE_TEMPLATE/`. For a feature: Problem, Proposal, Done when, Alternatives and context.
- Give the issue a clear, specific title.
- Add the type label that the chosen template declares (`enhancement`, `bug` or `task` here). Use the repository's own labels; never invent one.
- **Gaps are filled with Claude's best guess, never left blank or asked about** (the owner chose this over stopping to ask). Each guess goes in an `### Assumptions` section as one line, so the owner can correct them on a phone. *(My call: one list rather than inline marks, which are easier to miss.)*
- Read the repository (code, docs, roadmap, open and closed issues) so the issue is grounded in what exists. Name the files and parts it would touch.
- Link likely duplicates and related issues and pull requests.
- If the idea seems to belong in another repository, say so in the status comment and refine it anyway.
- Keep the owner's note word for word, quoted at the bottom under `### Original note`.

## Non-goals

- No code, no branch, no pull request, no change to any file.
- No transfer to another repository. Moving an issue uses GraphQL, which the cloud proxy refuses, and the session is bound to one repository.
- No board edits. The session cannot reach boards (protocol, "The board"). The owner turns on each board's built-in auto-add workflow instead, so new issues land in `BACKLOG`.
- Not on pull requests: a `claude-refine` label on a pull request is `refused`.

## Anti-goals

- Inventing scope: an assumption fills a gap the note leaves open; it doesn't grow the idea. When in doubt, use the smaller reading.
- Losing the owner's words: the original note always survives.
- Starting work: refining never leads to implementation without a second label from the owner.

## Approach

There is one sensible way. Refine is a fifth action, `actions/refine.md`, run by the routine that already exists, through the protocol's nine steps unchanged: the labeler check, the label as the lock, the status comment and the "Never" list. Other options considered:

- **A GitHub Actions workflow calling the Claude API:** billed through the API, not the subscription, and outside the routine and agent account the owner chose.
- **A separate routine for refine:** one more thing to sync and watch, with no gain.

## How it works

- **Config:** add `claude-refine` to `labels` in `config/tasks.json`. The owner's `scripts/prepare-repo.sh` creates the label in each repository. `/sync` then puts it in the routine's trigger filters, which are rendered from that list. The order matters: `/sync` disables the routine of a repository missing a configured label.
- **Protocol:** every "four labels" becomes five. Refine's output is the edited issue itself, so it posts no findings comment. The status comment, in the state `done`, says in at most five lines: the type chosen, the number of assumptions, the related issues found, and a wrong-repository note if there is one. `blocked` is only for a note too empty to have any reading. For example, a title alone that names nothing in the repository.
- **Edits, all through REST:**
  - `PATCH repos/<repo>/issues/<number>` with `title` and `body`
  - `POST …/labels` for the type label
- **The body is built from the text read in step 3,** never from a fresh read: that is the protocol's rule. It uses `### <Section>` headings, the way GitHub renders issue forms, followed by `### Assumptions` and `### Original note`. It ends with the session link and the footer.
- **Runbook:** a short "From your phone" section: install GitHub's Slack app once from a computer, `/github signin`, then `/github open <org>/<repo>` with the label. It also covers turning on board auto-add.

## Unknowns to settle in the first real run

- **A label applied when the issue is created:** does `issues.labeled` fire, and do step 3's checks pass? The `labeled` event's actor must be the owner, and the issue's `updated_at` must be no later than the labelling. If the checks don't pass, the protocol needs a narrow allowance for an item labelled at creation.
- Whether the proxy allows `PATCH` on an issue.
- Whether the free plan's board auto-add covers the repositories needed.

## Left to the builder

- The wording of `refine.md`, in the style of the other action files.
- Tests in `tests/instructions.test.mjs` and `tests/config.test.mjs`, written to fail first.
- The runbook text.
