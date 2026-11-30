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

test("the runbook gives the four states and the search for runs that never started", () => {
  for (const state of ["running", "done", "failed", "refused"]) assert.ok(runbook.includes(`\`${state}\``), state);
  assert.ok(runbook.includes("is:open label:claude-implement,claude-review,claude-test,claude-investigate"));
});

test("the runbook says the controls audit has not run yet", () => {
  assert.match(runbook, /audit has not run yet/);
});

test("the runbook names every organization in the configuration", () => {
  for (const org of Object.keys(config.organizations)) assert.ok(runbook.includes(org), org);
});

test("the runbook contains no email address", () => {
  assert.doesNotMatch(runbook, /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i);
});
