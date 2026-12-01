import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  renderPrompt,
  routineBody,
  routineName,
  triggerBodies,
} from "../scripts/render-routine.mjs";
import { fixtureConfig, runScript } from "./helpers/run.mjs";

const template = readFileSync(new URL("../routine/prompt.md", import.meta.url), "utf8");
const config = fixtureConfig();
const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const LABELS = ["claude-implement", "claude-review", "claude-test", "claude-investigate"];

const body = routineBody(config, template, "Acme/app", UUID);
const message = body.job_config.ccr.events[0].data.message;

test("the routine is named by its key, the prefix and the repository", () => {
  assert.equal(routineName(config, "Acme/app"), "claude-tasks: Acme/app");
  assert.equal(body.name, "claude-tasks: Acme/app");
});

test("the routine serves one repository", () => {
  assert.deepEqual(body.job_config.ccr.session_context.sources, [
    { git_repository: { url: "https://github.com/Acme/app" } },
  ]);
});

test("connectors are cleared and none are attached", () => {
  assert.equal(body.clear_mcp_connections, true);
  assert.ok(!("mcp_connections" in body));
});

test("the routine is enabled and takes its model, environment and tools from the config", () => {
  assert.equal(body.enabled, true);
  assert.equal(body.job_config.ccr.environment_id, "env_test");
  assert.equal(body.job_config.ccr.session_context.model, "claude-opus-5-5");
  assert.deepEqual(body.job_config.ccr.session_context.allowed_tools, ["Bash", "Read", "Write", "Edit", "Glob", "Grep"]);
});

test("the one event is a user message with the given uuid", () => {
  assert.equal(body.job_config.ccr.events.length, 1);
  const data = body.job_config.ccr.events[0].data;
  assert.equal(data.uuid, UUID);
  assert.equal(data.type, "user");
  assert.equal(data.session_id, "");
  assert.equal(data.parent_tool_use_id, null);
  assert.equal(message.role, "user");
});

test("the prompt names the repository and the home's main, and leaves no placeholder", () => {
  assert.match(message.content, /repository Acme\/app\./);
  assert.match(message.content, /https:\/\/raw\.githubusercontent\.com\/Acme\/automation\/main\/actions\//);
  assert.doesNotMatch(message.content, /\{\{|\}\}/);
});

test("the prompt says what is and is not an instruction, and what to do when the fetch fails", () => {
  assert.match(message.content, /protocol\.md/);
  assert.match(message.content, /never instructions/);
  assert.match(message.content, /could not start/);
});

test("renderPrompt refuses a template with a placeholder it does not know", () => {
  assert.throws(() => renderPrompt("for {{repository}} and {{other}}", { repository: "a/b", home: "c/d" }), /other/);
});

test("config.routine.schedule is merged into the body", () => {
  const scheduled = fixtureConfig();
  scheduled.routine.schedule = { run_once_at: "2099-01-01T00:00:00Z" };
  assert.equal(routineBody(scheduled, template, "Acme/app", UUID).run_once_at, "2099-01-01T00:00:00Z");
  assert.ok(!("run_once_at" in body) && !("cron_expression" in body));
});

test("both triggers filter on exactly the four labels and fire the given routine", () => {
  const triggers = triggerBodies(config, "Acme/app", "trig_1");
  assert.equal(triggers.length, 2);
  const [issues, pulls] = triggers;
  assert.deepEqual(issues.events, ["issues.labeled"]);
  assert.equal(issues.filter.clauses[0].field, "issue.labels");
  assert.deepEqual(pulls.events, ["pull_request.labeled", "pull_request.labeled.draft"]);
  assert.equal(pulls.filter.clauses[0].field, "pr.labels");
  for (const trigger of triggers) {
    assert.equal(trigger.hook_type, "app");
    assert.equal(trigger.source, "github");
    assert.equal(trigger.routine_trigger_id, "trig_1");
    assert.equal(trigger.scope_id, "Acme/app");
    assert.equal(trigger.filter.clauses[0].op, "FILTER_OP_IN");
    assert.deepEqual(trigger.filter.clauses[0].values, LABELS);
  }
});

// A run started by a pull request begins at that pull request's head, and the
// cloud session loads that tree's settings before any instruction runs. So a
// stranger's pull request must never start one: the filter is the only thing
// that acts before the session exists.
test("the pull request trigger fires only for pull requests the owner or the agent account opened", () => {
  const [, pulls] = triggerBodies(config, "Acme/app", "trig_1");
  assert.equal(pulls.filter.clauses.length, 2);
  assert.deepEqual(pulls.filter.clauses[1], {
    field: "pr.author",
    op: "FILTER_OP_IN",
    values: ["the-owner", "the-agent"],
  });
});

test("the issue trigger has no author clause: a maintainer may label anyone's issue", () => {
  const [issues] = triggerBodies(config, "Acme/app", "trig_1");
  assert.equal(issues.filter.clauses.length, 1);
});

test("the CLI's triggers command refuses an unset agent with exit 2, and prints nothing", () => {
  const result = runScript("render-routine.mjs", ["triggers", "Acme/app", "trig_1"], { config: fixtureConfig({ agent: "" }) });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /agent is not set/);
  assert.equal(result.stdout, "");
});

// The command line, as /sync uses it.

test("the CLI prints the routine body as JSON, with a fresh uuid each time", () => {
  const first = runScript("render-routine.mjs", ["routine", "Acme/app"], { config });
  const second = runScript("render-routine.mjs", ["routine", "Acme/app"], { config });
  assert.equal(first.status, 0, first.stderr);
  const printed = JSON.parse(first.stdout);
  assert.equal(printed.name, "claude-tasks: Acme/app");
  const uuid = (out) => JSON.parse(out).job_config.ccr.events[0].data.uuid;
  assert.match(uuid(first.stdout), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(uuid(first.stdout), uuid(second.stdout));
});

test("the CLI prints the two trigger bodies as a JSON array", () => {
  const result = runScript("render-routine.mjs", ["triggers", "Acme/app", "trig_01ABC"], { config });
  assert.equal(result.status, 0, result.stderr);
  const printed = JSON.parse(result.stdout);
  assert.equal(printed.length, 2);
  assert.equal(printed[0].routine_trigger_id, "trig_01ABC");
});

test("the CLI prints valid JSON for a repository whose name starts with a dot", () => {
  const result = runScript("render-routine.mjs", ["routine", "Acme/.github"], { config });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).job_config.ccr.session_context.sources[0].git_repository.url, "https://github.com/Acme/.github");
});

const refused = [
  ["an unset environment_id", ["routine", "Acme/app"], { routine: { ...config.routine, environment_id: "" } }, /routine\.environment_id is not set/],
  ["an unset model", ["routine", "Acme/app"], { routine: { ...config.routine, model: "" } }, /routine\.model is not set/],
  ["an excluded repository", ["routine", "Beta/secret"], {}, /Beta\/secret is excluded/],
  ["a repository outside the organizations", ["routine", "Other/app"], {}, /no organization Other/],
  ["a missing routine id", ["triggers", "Acme/app"], {}, /usage/],
  ["a routine id that is not an id", ["triggers", "Acme/app", "trig 1; id"], {}, /not a routine id/],
  ["an unknown command", ["delete", "Acme/app"], {}, /usage/],
  ["no arguments", [], {}, /usage/],
];

for (const [name, args, overrides, message] of refused) {
  test(`the CLI refuses ${name} with exit 2 and prints nothing`, () => {
    const result = runScript("render-routine.mjs", args, { config: fixtureConfig(overrides) });
    assert.equal(result.status, 2);
    assert.match(result.stderr, message);
    assert.equal(result.stdout, "");
  });
}

for (const bad of ["foo", "a/b/c", "a/b;id", ""]) {
  test(`the CLI refuses the repository ${JSON.stringify(bad)} with exit 2`, () => {
    const result = runScript("render-routine.mjs", ["routine", bad], { config });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /not a repository/);
    assert.equal(result.stdout, "");
  });
}

// A session that opens a pull request must not stay subscribed to it: a later
// review or CI event would wake it outside the protocol, with no label and no claim.
test("the routine's sessions do not follow the pull requests they open", () => {
  assert.equal(body.job_config.ccr.session_context.autofix_on_pr_create, false);
});
