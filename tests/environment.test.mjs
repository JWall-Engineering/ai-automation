import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// A run on a pull request starts at its head. Without a managed setting, the
// head's CLAUDE.md loads and its .claude/settings.json hooks run before the
// protocol (pilot, task 6, row 9). The setup script writes Claude Code's
// managed settings, which nothing in a repository can override.
const setup = readFileSync(new URL("../environment/setup.sh", import.meta.url), "utf8");

test("the setup script writes managed settings that turn off every hook", () => {
  assert.match(setup, /\/etc\/claude-code\/managed-settings\.json/);
  assert.match(setup, /"disableAllHooks": true/);
});

test("the managed settings exclude every repository's CLAUDE.md, AGENTS.md and rules", () => {
  for (const pattern of ["**/CLAUDE.md", "**/CLAUDE.local.md", "**/AGENTS.md", "**/.claude/rules/**"]) {
    assert.ok(setup.includes(`"${pattern}"`), pattern);
  }
  assert.match(setup, /"claudeMdExcludes"/);
});

test("the managed settings block skills, agents and MCP servers from repository and user sources", () => {
  assert.match(setup, /"strictPluginOnlyCustomization": true/);
});
