// Runs one of the repository's scripts against a stub `gh` and a test's own
// configuration, never against config/tasks.json or GitHub.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../../", import.meta.url));

// A small configuration with made-up names, so a test never depends on the
// real organizations. `overrides` replaces top-level keys.
export function fixtureConfig(overrides = {}) {
  return {
    home: "Acme/automation",
    owner: "the-owner",
    agent: "the-agent",
    organizations: {
      Acme: { release_app: "acme-releases" },
      Beta: { release_app: "beta-releases" },
    },
    exclude: ["Beta/secret"],
    labels: [
      { name: "claude-implement", color: "d97757", description: "implement" },
      { name: "claude-review", color: "d97757", description: "review" },
      { name: "claude-test", color: "d97757", description: "test" },
      { name: "claude-investigate", color: "d97757", description: "investigate" },
    ],
    routine: {
      name_prefix: "claude-tasks: ",
      model: "claude-opus-5-5",
      environment_id: "env_test",
      allowed_tools: ["Bash", "Read", "Write", "Edit", "Glob", "Grep"],
      schedule: {},
      pull_request_events: ["pull_request.labeled", "pull_request.labeled.draft"],
    },
    gates: { tag_ruleset: "release-tags", tag_pattern: "refs/tags/v*" },
    ...overrides,
  };
}

export function tempConfig(config) {
  const path = join(mkdtempSync(join(tmpdir(), "tasks-config-")), "tasks.json");
  writeFileSync(path, JSON.stringify(config));
  return path;
}

// Runs `bash scripts/<name>` (or `node scripts/<name>` for .mjs) and returns
// { status, stdout, stderr }.
export function runScript(name, args, { gh, config = fixtureConfig() } = {}) {
  const env = { ...(gh ? gh.env : process.env), CONFIG: tempConfig(config) };
  const program = name.endsWith(".mjs") ? process.execPath : "bash";
  const result = spawnSync(program, [join(ROOT, "scripts", name), ...args], {
    env,
    encoding: "utf8",
    cwd: ROOT,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
