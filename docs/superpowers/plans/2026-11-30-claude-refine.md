# `claude-refine` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A fifth label, `claude-refine`, that turns a rough issue (often filed from Slack on a phone) into a complete one in the repository's issue form sections, and changes no code.

**Architecture:** A new action file, `actions/refine.md`, run by the existing routine through the unchanged nine-step protocol. The label is added to `config/tasks.json`. The owner's `prepare-repo.sh` creates it in each repository, and `/sync` adds it to the trigger filters. The protocol's wording goes from four labels to five. The runbook gains a "From your phone" section.

**Tech Stack:** Markdown instructions, JSON config, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-30-claude-refine-design.md` (issue #40).

## Global Constraints

- Commits: a single line, `type(scope): subject`, with no body, plus the `Co-Authored-By` trailer. Scope is one of `actions`, `routine`, `sync`, `environment`, `repo`, `deps`, `release` (AGENTS.md).
- One pull request from the branch `feat/claude-refine`, titled `feat(actions): add claude-refine to turn a rough issue into a complete one`. The body uses the template's sections. It says what an agent will now do differently, and `Closes #40` goes in only after the real test passes (Task 4).
- Label: name `claude-refine`, color `d97757`, description `Claude turns a rough issue into a complete one; it changes no code`.
- The edits refine may make, all REST: `PATCH repos/<repo>/issues/<number>` (`title`, `body`) and `POST repos/<repo>/issues/<number>/labels` (the type label). It never creates a label (`POST repos/<repo>/labels`).
- No "Never" rule in `actions/protocol.md` is weakened.
- Run before the pull request: `npm test` and `shellcheck scripts/*.sh environment/setup.sh`.
- `scripts/prepare-repo.sh` is the owner's to run. `/sync` on `ai-automation` is allowed during the pilot (plan 02).

## Review Focus

1. **Title only, empty body** (as in #43): refine works from the title and the repository. It ends `blocked` only when no reading is possible.
2. **Refine applied twice:** the existing `### Original note` is kept as it is. It is never replaced by a quote of the refined body.
3. **A repository without `.github/ISSUE_TEMPLATE/`:** refine falls back to Problem, Proposal, Done when, Alternatives and context, and adds no type label.
4. **An issue already in form sections:** refine tightens it and fills empty sections. It doesn't drop content the owner wrote.
5. **A pull request carrying the label:** `refused`, with nothing edited.

Each of these is pinned by an assertion in Task 1, step 1.

---

### Task 1: The action, the label and the protocol

**Files:**
- Create: `actions/refine.md`
- Modify: `config/tasks.json` (`labels`), `actions/protocol.md` (lines 3, 11, 25: "four" becomes five, and `claude-refine` is listed; "The status comment" says refine posts no findings comment)
- Test: `tests/config.test.mjs:9-18`, `tests/instructions.test.mjs`

**Interfaces:**
- Produces: the label `claude-refine` in `config.labels`, and the action file every label needs (the test "every label has an action file").

- [ ] **Step 1: Write the failing tests**

In `tests/config.test.mjs`, the expected list becomes `["claude-implement", "claude-review", "claude-test", "claude-investigate", "claude-refine"]` and the test's name says five.

In `tests/instructions.test.mjs`:
- add `"claude-refine"` to the list in "review and investigate say they create no branch and change no file", and rename that test to include refine
- add `test("the protocol no longer counts four labels", …)`, which runs `assert.doesNotMatch(protocol, /four labels/)`
- add `test("refine edits the issue through REST and never creates a label", …)`, with these assertions on `read(actions["claude-refine"])`:
  - matches `/-X PATCH repos\/<repo>\/issues\/<number>/`
  - matches `/-X POST repos\/<repo>\/issues\/<number>\/labels/`
  - does not match `/POST repos\/<repo>\/labels/`
  - matches `/\.github\/ISSUE_TEMPLATE/`
- add `test("refine keeps the owner's note, lists its assumptions, and guesses rather than asks", …)`:
  - matches `/### Original note/`
  - matches `/### Assumptions/`
  - matches `/already has an? `### Original note`/i` (Review Focus 2)
  - matches `/empty body|no body/i` (Review Focus 1)
  - matches `/Problem, Proposal, Done when/` (Review Focus 3)
  - matches `/smaller reading/`
- add `test("refine refuses a pull request and posts no findings comment", …)`:
  - `section(text, "On a pull request")` matches `/`refused`/` (Review Focus 5)
  - `section(text, "Output")` matches `/no findings comment/i`
  - `section(text, "Output")` matches `/another repository/i`
- add `test("refine keeps what the owner wrote in an issue already in form sections", …)`, which matches `/already in .*sections/i` and `/never drop|do not drop/i` (Review Focus 4)

- [ ] **Step 2: Run the tests to make sure they fail**

Run: `node --test tests/config.test.mjs tests/instructions.test.mjs`
Expected: FAIL. The config list is missing `claude-refine`, and `actions["claude-refine"]` cannot be read.

- [ ] **Step 3: Add the label to `config/tasks.json`** with the values in Global Constraints, as the last entry of `labels`.

- [ ] **Step 4: Write `actions/refine.md`**

Use the style of `investigate.md`: first line `` # `claude-refine` ``, then the headings On an issue, On a pull request, Steps, Output.
- **On a pull request:** set the status to `refused` and say refine is for issues.
- **Steps:**
  - change no file, create no branch, push nothing
  - read the templates in `.github/ISSUE_TEMPLATE/` from the default branch, and pick the one that fits (feature, bug or task)
  - read the repository and its open and closed issues for grounding and duplicates
  - fill gaps with the smaller reading, each listed under `### Assumptions`
  - **empty body:** work from the title
  - **already in form sections:** tighten and fill; never drop the owner's content
  - **already has a `### Original note`:** keep that one verbatim
  - **no templates:** use Problem, Proposal, Done when, Alternatives and context, and add no type label
  - `blocked` only when no reading is possible
- **Output:**
  - The body is the sections as `### <Section>`, then `### Assumptions`, then `### Original note` (the step 3 body as a quote, or the title when the body was empty). It ends with the session line and the footer.
  - The `PATCH` and `POST` commands use the forms in Global Constraints. The type label is the chosen template's `labels:`.
  - Post no findings comment. The status comment in the state `done` gives the type, the number of assumptions, the related issues, and a note if the idea seems to belong in another repository.

- [ ] **Step 5: Update `actions/protocol.md`:**
  - lines 3, 11 and 25: five labels, with `claude-refine` in the list on line 3
  - "The status comment": after "the one review or findings comment an action calls for", add that `claude-refine` posts none, because the edited issue is its output

- [ ] **Step 6: Run the tests to make sure they pass**

Run: `npm test`
Expected: PASS, except "the runbook names every label", which Task 2 fixes. The commit below stays on the branch; nothing is pushed until Task 2.

- [ ] **Step 7: Commit**

`git commit -m "feat(actions): add claude-refine to turn a rough issue into a complete one"`

### Task 2: The runbook

**Files:**
- Modify: `docs/runbook.md`:
  - "Using the labels" table: a row for `claude-refine`
  - a new `### From your phone` subsection under "Using the labels" (a `###`, so the nine `##` sections are unchanged)
  - "one of four labels" (line 9) and "creates the four labels" (line 95): five, and "the labels"
  - the comments "the four labels" in `scripts/prepare-repo.sh:14` and `scripts/check-repo.sh:10`, and in `tests/helpers/prepared-repo.mjs:2`: "the labels". Comments only; the fixtures keep their four labels.
- Test: `tests/runbook.test.mjs`

- [ ] **Step 1: Write the failing test** `test("the runbook says how to file and refine an idea from Slack", …)`. It matches `/\/github open/`, `/\/github signin/`, `/from a computer/i` and `/auto-add/i`.

- [ ] **Step 2: Run it to make sure it fails.** Run: `node --test tests/runbook.test.mjs`. Expected: FAIL on the new test, and on "names every label".

- [ ] **Step 3: Write the row and the subsection.**
  - **Table row:** "Rewrites a rough issue into its form sections, with assumptions listed" / "Refused" / "No".
  - **Subsection, four steps:**
    1. Install GitHub's Slack app once, from a computer (the phone app cannot install apps).
    2. `/github signin` as yourself, never as the agent account.
    3. `/github open <org>/<repo>`, with a title, a line, and the label `claude-refine`.
    4. Turn on each board's auto-add workflow once, so new issues land in `BACKLOG`.

- [ ] **Step 4: Run the checks.** Run: `npm test && shellcheck scripts/*.sh environment/setup.sh`. Expected: PASS, no findings.

- [ ] **Step 5: Commit** `docs(actions): explain claude-refine and filing from slack in the runbook`. Then push, and open the pull request as in Global Constraints. Leave out `Closes #40` and say Task 4 is still to come. CI must pass. Merge it through the guard with the owner's leave for the pilot. Take the pull request number from `gh pr create` and check the author, branch and title before merging.

### Task 3: Make it live in `ai-automation`

- [ ] **Step 1: The owner runs** `scripts/prepare-repo.sh JWall-Engineering/ai-automation`. Expected: it creates the label `claude-refine` and ends with the check passing. Confirm with `gh label list -R JWall-Engineering/ai-automation | grep claude-refine`.
- [ ] **Step 2: Run** `/sync JWall-Engineering/ai-automation`. Expected: both triggers read back with five labels in their filters, exactly as `node scripts/render-routine.mjs triggers JWall-Engineering/ai-automation <trigger-id>` renders them, and the routine enabled.
- [ ] **Step 3: The owner turns on auto-add** on the "JWall Engineering" board (Workflows → Auto-add to project, repository `ai-automation`, filter `is:issue`). Note in the ledger whether the free plan allows the repositories needed (spec, unknown 3).

### Task 4: The real test, from Slack

- [ ] **Step 1: The owner files three ideas** from a phone with `/github open JWall-Engineering/ai-automation`, each with `claude-refine`:
  - a title only
  - a messy sentence about a feature
  - something that belongs in another repository
- [ ] **Step 2: Check each run** against the spec's unknowns. For each, record in `docs/superpowers/plans/2026-11-30-label-tasks-02-pilot-ledger.md` (Runs table, plus a "Refine" finding):
  - Did the run start?
  - Did step 3 pass for a label applied at creation?
  - Did the `PATCH` go through the proxy?
- [ ] **Step 3: Read each refined issue with the owner.** If the label at creation is refused, propose the narrowest protocol change, with a failing test first, in its own pull request. Other wording fixes in `refine.md` go the same way: one pull request each, each with a test that failed first.
- [ ] **Step 4: Close the test issues** as not planned. Record the outcome on #40, and close #40 once the owner says the refined issues are ones they would file as they are. Move its card to DONE.

## After this plan

Other repositories get the label when plan 04 prepares and syncs them. Nothing extra is needed: `prepare-repo.sh` and `/sync` read the label list from the config.
