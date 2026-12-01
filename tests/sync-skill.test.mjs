import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

// /sync is instructions for Claude Code, so these tests can only hold its
// shape: that it is a skill, that it names the scripts that exist, and that
// the things it must never do are written down. It first runs in the pilot.

const root = new URL("../", import.meta.url);
const skill = readFileSync(new URL(".claude/skills/sync/SKILL.md", root), "utf8");
const [, frontmatter, body] = skill.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
const field = (name) => frontmatter?.match(new RegExp(`^${name}: (.+)$`, "m"))?.[1];

test("the skill is named sync and describes when to use it", () => {
  assert.ok(frontmatter, "SKILL.md has no frontmatter");
  assert.equal(field("name"), "sync");
  assert.ok((field("description") ?? "").length > 40, "the description is too short to say when to use it");
});

test("the skill names each script it runs, and every one of them exists", () => {
  for (const script of ["scripts/list-repos.sh", "scripts/check-repo.sh", "scripts/render-routine.mjs"]) {
    assert.ok(body.includes(script), script);
    assert.ok(existsSync(new URL(script, root)), `${script} does not exist`);
  }
});

test("the skill names each RemoteTrigger action it uses", () => {
  assert.ok(body.includes("RemoteTrigger"));
  for (const action of ["list", "get", "create", "update", "create_webhook_trigger"]) {
    assert.ok(body.includes(`\`${action}\``), action);
  }
});

test("the skill passes the rendered bodies through unchanged and checks the filter came back", () => {
  assert.match(body, /unchanged/);
  assert.match(body, /filter/);
});

test("the skill forbids running prepare-repo.sh, deleting a routine and running one", () => {
  const never = body.slice(body.indexOf("## Never"));
  assert.notEqual(body.indexOf("## Never"), -1, 'no "## Never" section');
  assert.match(never, /prepare-repo\.sh/);
  assert.match(never, /delete/i);
  assert.match(never, /`run`/);
});

test("the skill stops on a repository that is not prepared", () => {
  assert.match(body, /not prepared/);
});

// "Stop" must never leave something live: a routine in a repository that lost
// a gate, or a trigger that fires on every label.
const step = (number) => body.match(new RegExp(`\\n${number}\\. \\*\\*[\\s\\S]*?(?=\\n\\d\\. \\*\\*|\\n## )`))?.[0] ?? "";

test("a repository that has a routine but no longer passes the check gets its routine turned off", () => {
  assert.match(step(2), /already has a routine/);
  assert.ok(step(2).includes('{"enabled": false}'), step(2));
});

test("a trigger that came back without its filter gets its routine turned off", () => {
  assert.match(step(4), /does not show the filter/);
  assert.ok(step(4).includes('{"enabled": false}'), step(4));
});

test("the report says when a routine was turned off, and why", () => {
  assert.match(step(7), /disabled/);
  assert.match(step(7), /why/);
});

test("the skill contains no email address", () => {
  assert.doesNotMatch(skill, /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i);
});

test("sync compares the pull request autofix setting along with the other fields", () => {
  assert.match(skill, /autofix_on_pr_create/);
});
