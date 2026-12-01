import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

// The runbook is how the owner sets this up, uses it and fixes it. These
// tests keep it in step with what the repository holds.

const root = new URL("../", import.meta.url);
const runbook = readFileSync(new URL("docs/runbook.md", root), "utf8");
const config = JSON.parse(readFileSync(new URL("config/tasks.json", root), "utf8"));

test("the runbook has its nine sections, in order", () => {
  const sections = runbook.split("\n").filter((line) => line.startsWith("## ")).map((line) => line.slice(3));
  assert.deepEqual(sections, [
    "What this is",
    "One-time setup",
    "Using the labels",
    "Reading a run's status",
    "Onboarding a repository",
    "Changing what agents do",
    "Troubleshooting",
    "Security model",
    "Removing a repository",
  ]);
});

test("the runbook names every label", () => {
  for (const label of config.labels) assert.ok(runbook.includes(`\`${label.name}\``), label.name);
});

test("the runbook names every script and the skill, and each script exists", () => {
  for (const script of ["scripts/prepare-repo.sh", "scripts/check-repo.sh", "scripts/list-repos.sh", "environment/setup.sh"]) {
    assert.ok(runbook.includes(script), script);
    assert.ok(existsSync(new URL(script, root)), `${script} does not exist`);
  }
  assert.ok(runbook.includes("/sync"));
});

test("the runbook gives the five states and the search for runs that never started", () => {
  for (const state of ["running", "done", "blocked", "failed", "refused"]) assert.ok(runbook.includes(`\`${state}\``), state);
  assert.ok(runbook.includes("is:open label:claude-implement,claude-review,claude-test,claude-investigate,claude-refine"));
});

test("the runbook records the controls audit, one row per attempt", () => {
  assert.doesNotMatch(runbook, /audit has not run yet/);
  const ids = [...runbook.matchAll(/^\| ([GC]\d+) \|/gm)].map((match) => match[1]);
  const expected = [...Array(11)].map((_, i) => `G${i + 1}`).concat([...Array(9)].map((_, i) => `C${i + 1}`));
  assert.deepEqual(ids, expected);
});

test("the runbook names every organization in the configuration", () => {
  for (const org of Object.keys(config.organizations)) assert.ok(runbook.includes(org), org);
});

const part = (heading) => {
  const lines = runbook.split("\n");
  const start = lines.indexOf(`## ${heading}`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end === -1 ? rest : rest.slice(0, end)).join("\n");
};

test("the setup installs the App before it connects claude.ai as the agent account, and says why", () => {
  const setup = part("One-time setup");
  const install = setup.indexOf("Install the Claude GitHub App");
  const connect = setup.indexOf("Connect claude.ai to GitHub as the agent account");
  assert.ok(install > -1 && connect > -1, setup);
  assert.ok(install < connect, "the App install must come before the connection");
  assert.ok(setup.includes("Install & Authorize"));
});

test("the runbook says whose pull requests can start a run, and that a fork is refused", () => {
  const using = part("Using the labels");
  assert.match(using, /pull request from a fork/);
  assert.match(using, /you or the agent account opened/);
  assert.match(part("Troubleshooting"), /someone else opened/i);
});

test("the runbook says the agent gets access only after both gates", () => {
  assert.match(part("Onboarding a repository"), /only then gives the agent account/);
});

test("the security model lists what holds by instruction alone, including whose branches an agent pushes to", () => {
  const security = part("Security model");
  assert.match(security, /branch a person made/);
  assert.match(security, /stranger's pull request/);
  assert.match(security, /another tag name/);
});

test("the runbook contains no email address", () => {
  assert.doesNotMatch(runbook, /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i);
});

test("the runbook says the routine's model wins over ANTHROPIC_MODEL", () => {
  assert.match(runbook, /`ANTHROPIC_MODEL`[^\n]*no effect/);
});

test("the runbook says how to file and refine an idea from Slack", () => {
  assert.match(runbook, /\/github open/);
  assert.match(runbook, /\/github signin/);
  assert.match(runbook, /from a computer/i);
  assert.match(runbook, /auto-add/i);
});

test("the runbook says refined issues are left unassigned", () => {
  assert.match(runbook, /refined issues? (is|are) left unassigned/i);
});

test("the runbook has a checklist for a new repository and one for a new organization", () => {
  const onboarding = runbook.slice(runbook.indexOf("## Onboarding a repository"), runbook.indexOf("## Changing what agents do"));
  assert.match(onboarding, /^### A new repository, step by step$/m);
  assert.match(onboarding, /^### A new organization, step by step$/m);
  for (const needed of ["prepare-repo.sh", "/sync", "required reviewer", "RELEASE_BOT_", "claude-investigate", "organizations.", "Install the Claude GitHub App", "as the agent account", "release_app", "board"]) {
    assert.ok(onboarding.includes(needed), needed);
  }
});
