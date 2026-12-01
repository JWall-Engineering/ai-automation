import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// config/tasks.json is read by the shell scripts, the renderer and the
// instruction tests. These hold it to what GitHub and the plan accept.
const config = JSON.parse(readFileSync(new URL("../config/tasks.json", import.meta.url), "utf8"));

test("the config names the five labels, each with a color and a description GitHub accepts", () => {
  assert.deepEqual(
    config.labels.map((label) => label.name),
    ["claude-implement", "claude-review", "claude-test", "claude-investigate", "claude-refine"],
  );
  for (const label of config.labels) {
    assert.match(label.color, /^[0-9a-f]{6}$/, label.name);
    assert.ok(label.description.length > 0 && label.description.length <= 100, label.name);
  }
});

test("every organization names its release App, and every excluded repository is in one", () => {
  for (const [name, org] of Object.entries(config.organizations)) {
    assert.match(org.release_app, /^[a-z0-9-]+$/, name);
  }
  for (const repo of config.exclude) {
    assert.ok(repo.split("/")[0] in config.organizations, repo);
  }
});

test("the model is not one that can need usage credits", () => {
  assert.doesNotMatch(config.routine.model, /fable/);
});

test("the home repository is in one of the organizations", () => {
  assert.ok(config.home.split("/")[0] in config.organizations);
});

test("the config holds no email address", () => {
  assert.doesNotMatch(JSON.stringify(config), /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i);
});

test("the agent account and the environment are set, and the agent is not the owner", () => {
  assert.match(config.agent, /^[A-Za-z0-9-]+$/);
  assert.notEqual(config.agent.toLowerCase(), config.owner.toLowerCase());
  assert.match(config.routine.environment_id, /^env_[A-Za-z0-9]+$/);
});

test("the routine names an effort level the model accepts", () => {
  // Set on the cloud environment as CLAUDE_CODE_EFFORT_LEVEL; the routines API has no effort field.
  assert.ok(["low", "medium", "high", "xhigh", "max"].includes(config.routine.effort), config.routine.effort);
});

test("each organization's board, where it has one, is named by number and title", () => {
  assert.deepEqual(config.organizations["JWall-Engineering"].board, { number: 1, title: "JWall Engineering" });
  assert.deepEqual(config.organizations["Jaws-Platform"].board, { number: 1, title: "JAWS" });
  for (const [name, org] of Object.entries(config.organizations)) {
    if (!("board" in org)) continue;
    assert.ok(Number.isInteger(org.board.number) && org.board.number > 0, name);
    assert.ok(typeof org.board.title === "string" && org.board.title.length > 0, name);
  }
});
