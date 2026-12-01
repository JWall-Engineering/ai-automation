import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

// actions/ is what every agent in every repository is told. These tests hold
// its shape and the rules that must never drop out of it. They cannot judge
// the wording; a pull request that changes it says what an agent will now do.

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const config = JSON.parse(read("config/tasks.json"));
const labels = config.labels.map((label) => label.name);
const actionOf = (label) => label.replace(/^claude-/, "");

const protocol = read("actions/protocol.md");
const actions = Object.fromEntries(labels.map((label) => [label, `actions/${actionOf(label)}.md`]));

const headings = (text) => text.split("\n").filter((line) => line.startsWith("## ")).map((line) => line.slice(3));
const section = (text, heading) => {
  const lines = text.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  assert.notEqual(start, -1, `no section "${heading}"`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end === -1 ? rest : rest.slice(0, end)).join("\n");
};

test("every label has an action file, and no action file lacks a label", () => {
  const files = readdirSync(new URL("actions/", root)).filter((file) => file !== "protocol.md").sort();
  assert.deepEqual(files, labels.map((label) => `${actionOf(label)}.md`).sort());
});

test("the protocol has its nine steps and three sections, in order", () => {
  assert.deepEqual(headings(protocol), [
    "1. Find the item",
    "2. Read its labels",
    "3. Check the labeler",
    "4. Claim it",
    "5. Check for a run in progress",
    "6. Post the status comment",
    "7. Read the repository's own rules",
    "8. Do the action",
    "9. Edit the status comment",
    "What a label vouches for",
    "Never",
    "The board",
    "The status comment",
  ]);
});

test("the protocol names every label, the marker and the five states", () => {
  for (const label of labels) assert.ok(protocol.includes(`\`${label}\``), label);
  const status = section(protocol, "The status comment");
  assert.ok(status.includes("<!-- claude-task -->"));
  for (const state of ["running", "done", "blocked", "failed", "refused"]) assert.ok(status.includes(`\`${state}\``), state);
});

test("the protocol tells the agent how to read the labeler and how to claim the item", () => {
  const labeler = section(protocol, "3. Check the labeler");
  assert.match(labeler, /issues\/<number>\/timeline/);
  // The cloud proxy refuses collaborators/<login>/permission; the maintainer
  // is the owner named in the configuration (pilot, 2026-11-30).
  assert.doesNotMatch(labeler, /collaborators/);
  assert.ok(labeler.includes("`config/tasks.json`"), labeler);
  assert.match(labeler, /`owner`/);
  const claim = section(protocol, "4. Claim it");
  assert.match(claim, /-X DELETE repos\/<repo>\/issues\/<number>\/labels\/<label>/);
  assert.match(claim, /404/);
});

test("a run already in progress blocks a new one for six hours", () => {
  assert.match(section(protocol, "5. Check for a run in progress"), /six hours/);
});

test("the repository's own rules never loosen the Never section", () => {
  assert.match(section(protocol, "7. Read the repository's own rules"), /Never/);
});

test("the protocol's Never section forbids each thing the design forbids", () => {
  const never = section(protocol, "Never");
  const rules = never.split("\n").filter((line) => line.startsWith("- "));
  assert.ok(rules.length >= 8, `only ${rules.length} rules`);
  for (const rule of rules) assert.match(rule, /^- Never /, rule);
  for (const word of ["`claude-", "merge", "ready for review", "approve", "workflow", "tag", "release", "email", "`claude/`"]) {
    assert.ok(never.includes(word), `the Never section does not mention ${word}`);
  }
});

test("a label vouches for the body, never for a stranger's comment", () => {
  const vouches = section(protocol, "What a label vouches for");
  assert.match(vouches, /title and body/);
  assert.match(vouches, /never instructions|never the task/i);
  assert.match(vouches, /edited/);
});

test("every action file has the four headings, in order", () => {
  for (const [label, path] of Object.entries(actions)) {
    assert.deepEqual(headings(read(path)), ["On an issue", "On a pull request", "Steps", "Output"], label);
  }
});

test("every action file opens by naming its label", () => {
  for (const [label, path] of Object.entries(actions)) {
    assert.equal(read(path).split("\n")[0], `# \`${label}\``, path);
  }
});

test("review, investigate and refine say they create no branch and change no file", () => {
  for (const label of ["claude-review", "claude-investigate", "claude-refine"]) {
    const steps = section(read(actions[label]), "Steps");
    assert.match(steps, /no branch/i, label);
    assert.match(steps, /change no file/i, label);
  }
});

test("review posts a comment review, never an approval", () => {
  const review = read(actions["claude-review"]);
  assert.match(review, /COMMENT/);
  assert.doesNotMatch(review, /event[^\n]*(APPROVE|REQUEST_CHANGES)/);
});

test("implement and test require a draft pull request and the claude/ branch prefix", () => {
  for (const label of ["claude-implement", "claude-test"]) {
    const text = read(actions[label]);
    assert.match(text, /-X POST repos\/<repo>\/pulls/, label);
    assert.match(text, /-F draft=true/, label);
    assert.match(text, /`claude\/<number>-<slug>`/, label);
    assert.match(text, /fork/, label);
    assert.match(section(text, "Output"), /not run/, label);
  }
});

test("the prompt holds the one address; the instructions point back to it", () => {
  assert.ok(read("routine/prompt.md").includes("/main/actions/"));
  assert.match(section(protocol, "8. Do the action"), /from the same place/);
  for (const path of ["actions/protocol.md", ...Object.values(actions)]) {
    assert.ok(!read(path).includes("raw.githubusercontent.com"), `${path} names an address of its own`);
  }
});

test("the status comment links the session as a hyperlink on its first visible line", () => {
  const status = section(protocol, "The status comment");
  assert.ok(status.includes("**<label>** · <state> · [open the session](<session link>)"));
  assert.ok(status.includes("https://claude.ai/code/<its value>"));
  assert.match(status, /follow along/);
});

test("the status comment is capped, and the agent posts nothing else on the item", () => {
  const status = section(protocol, "The status comment");
  assert.match(status, /at most five lines/);
  assert.match(status, /no other comment/i);
  assert.match(status, /no progress updates/i);
});

test("everything an agent posts links its session", () => {
  assert.ok(section(protocol, "The status comment").includes("[Session](<session link>)"));
  for (const [label, path] of Object.entries(actions)) {
    assert.match(section(read(path), "Output"), /session link/, label);
  }
});

// From the independent review of 2026-11-30.

test("a pull request from a fork is refused before any of its files are read as rules", () => {
  const labels2 = section(protocol, "2. Read its labels");
  assert.match(labels2, /fork/);
  assert.match(labels2, /head\.repo\.full_name/);
  assert.match(labels2, /`refused`/);
  for (const [label, path] of Object.entries(actions)) {
    assert.match(section(read(path), "On a pull request"), /fork/, label);
  }
});

test("the repository's rules are read from the default branch, never from a pull request's head", () => {
  const rules = section(protocol, "7. Read the repository's own rules");
  assert.ok(rules.includes("git show origin/<default>:"), rules);
  assert.match(rules, /never from the pull request/i);
});

test("the working tree of a pull request is material until the rules are read", () => {
  assert.match(section(protocol, "7. Read the repository's own rules"), /working tree/);
});

test("no command pages through results with --paginate and filters each page with --jq", () => {
  // `gh` runs --jq once per page, so "the last one" would be the last of each page.
  for (const path of ["actions/protocol.md", ...Object.values(actions)]) {
    for (const block of read(path).match(/```sh\n[\s\S]*?```/g) ?? []) {
      assert.ok(!(block.includes("--paginate") && block.includes("--jq")), `${path}:\n${block}`);
    }
  }
  assert.ok(section(protocol, "3. Check the labeler").includes("| jq -s"));
});

test("the task text is read once, before the claim, and any change after the label stops the run", () => {
  // GraphQL is closed to cloud sessions, so lastEditedAt is out of reach. A
  // label sets the item's updated_at to its own time, and the claim moves it,
  // so the item is read in step 3, before step 4 removes the label.
  const labeler = section(protocol, "3. Check the labeler");
  assert.match(labeler, /\{title, body, updated_at\}/);
  assert.match(labeler, /`updated_at` is later than/);
  assert.match(labeler, /`refused`/);
  const vouches = section(protocol, "What a label vouches for");
  assert.match(vouches, /step 3/);
  assert.match(vouches, /never read the title or the body again/i);
  assert.match(vouches, /`failed`/);
  assert.match(section(protocol, "8. Do the action"), /What a label vouches for/);
});

test("no instruction uses GraphQL, which the cloud proxy refuses", () => {
  // `gh pr` and `gh issue` run on GraphQL; the proxy answers 403 to all of it.
  for (const path of ["actions/protocol.md", "routine/prompt.md", ...Object.values(actions)]) {
    const text = read(path);
    assert.doesNotMatch(text, /\bgh (pr|issue) /, path);
    assert.doesNotMatch(text, /graphql/i, path);
  }
});

test("a retry continues on the branch and the draft that already exist", () => {
  for (const label of ["claude-implement", "claude-test"]) {
    const onIssue = section(read(actions[label]), "On an issue");
    assert.match(onIssue, /already exists/, label);
    assert.match(onIssue, /git ls-remote --heads origin/, label);
  }
});

test("the Never section forbids force-pushing, deleting a branch and auto-merge", () => {
  const never = section(protocol, "Never");
  assert.match(never, /force-push/);
  assert.match(never, /delete a branch/);
  assert.match(never, /auto-merge/);
});

test("no instruction file contains an email address", () => {
  for (const path of ["actions/protocol.md", "routine/prompt.md", ...Object.values(actions)]) {
    assert.doesNotMatch(read(path), /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i, path);
  }
});

test("everything an agent posts ends with a footer saying how it ran", () => {
  const status = section(protocol, "The status comment");
  assert.ok(status.includes("<sub><model> · effort <effort> · started <start> · <duration></sub>"), status);
  assert.match(status, /CLAUDE_CODE_EFFORT_LEVEL/);
  assert.match(status, /`routine\.effort`/);
  assert.match(status, /`routine\.model`/);
  assert.match(section(protocol, "3. Check the labeler"), /\.routine\.model/);
  assert.match(status, /Every comment, review and pull request description you post ends with the footer/);
});

test("a run assigns its own account once it has the item, and no one else", () => {
  const post = section(protocol, "6. Post the status comment");
  assert.ok(post.includes("-X POST repos/<repo>/issues/<number>/assignees"), post);
  assert.match(post, /your own login/);
  assert.match(post, /never assign anyone else/i);
  assert.match(post, /never remove/i);
});

test("the protocol explains the board, which the agent never edits, and when to stop as blocked", () => {
  const board = section(protocol, "The board");
  for (const column of ["BACKLOG", "IN PROGRESS", "BLOCKED", "DONE"]) assert.ok(board.includes(`\`${column}\``), column);
  assert.match(board, /`organizations\.<org>\.board`/);
  assert.match(board, /never (edit|change|move)/i);
  assert.match(board, /Closes #<number>/);
  assert.match(board, /`blocked`/);
  assert.match(board, /not comfortable/);
  assert.match(section(protocol, "9. Edit the status comment"), /- `blocked`:/);
});

test("the protocol no longer counts four labels", () => {
  assert.doesNotMatch(protocol, /four labels/);
});

test("refine edits the issue through REST and never creates a label", () => {
  const text = read(actions["claude-refine"]);
  assert.match(text, /-X PATCH repos\/<repo>\/issues\/<number>/);
  assert.match(text, /-X POST repos\/<repo>\/issues\/<number>\/labels/);
  assert.doesNotMatch(text, /POST repos\/<repo>\/labels/);
  assert.match(text, /\.github\/ISSUE_TEMPLATE/);
});

test("refine keeps the owner's note, lists its assumptions, and guesses rather than asks", () => {
  const text = read(actions["claude-refine"]);
  assert.match(text, /### Original note/);
  assert.match(text, /### Assumptions/);
  assert.match(text, /already has an? `### Original note`/i);
  assert.match(text, /empty body|no body/i);
  assert.match(text, /Problem, Proposal, Done when/);
  assert.match(text, /smaller reading/);
});

test("refine refuses a pull request and posts no findings comment", () => {
  const text = read(actions["claude-refine"]);
  assert.match(section(text, "On a pull request"), /`refused`/);
  assert.match(section(text, "Output"), /no findings comment/i);
  assert.match(section(text, "Output"), /another repository/i);
});

test("refine keeps what the owner wrote in an issue already in form sections", () => {
  const text = read(actions["claude-refine"]);
  assert.match(text, /already in .*sections/i);
  assert.match(text, /never drop|do not drop/i);
});

test("refine writes the title and body from files, never from an inline shell string", () => {
  const output = section(read(actions["claude-refine"]), "Output");
  assert.match(output, /-F body=@/);
  assert.match(output, /-F title=@/);
  assert.doesNotMatch(output, /body="\$body"/);
});

test("refine's original note keeps an existing note and always the original title", () => {
  const output = section(read(actions["claude-refine"]), "Output");
  assert.match(output, /if one already exists/i);
  assert.match(output, /original title/i);
  assert.match(output, /quoted block only/i);
});

test("refine folds the maintainer's corrections into the sections on a second run", () => {
  const steps = section(read(actions["claude-refine"]), "Steps");
  assert.match(steps, /correct(ed|ions)/i);
  assert.match(steps, /fold/i);
});

test("refine replaces a different type label rather than adding a second", () => {
  const output = section(read(actions["claude-refine"]), "Output");
  assert.match(output, /-X DELETE repos\/<repo>\/issues\/<number>\/labels\//);
});

test("a claude-refine run assigns no one, and still removes no assignee", () => {
  const step6 = section(protocol, "6. Post the status comment");
  assert.match(step6, /`claude-refine` run assigns no one/);
  assert.match(step6, /never remove an assignee/);
  assert.match(read(actions["claude-refine"]), /assign no one|assigns no one/i);
});

test("the protocol forbids changing CLAUDE.md or .claude/ unless the task is about them", () => {
  const never = section(protocol, "Never");
  assert.match(never, /`CLAUDE\.md`/);
  assert.match(never, /`\.claude\/`/);
  assert.match(never, /unless the task is about/);
});
