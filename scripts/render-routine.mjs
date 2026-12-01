#!/usr/bin/env node
// Prints the bodies /sync passes to the routines API, so the model that runs
// /sync passes JSON through and composes nothing.
//
//   node scripts/render-routine.mjs routine  <owner>/<repo>
//   node scripts/render-routine.mjs triggers <owner>/<repo> <routine-id>
//
// `routine` prints the body that creates or updates the repository's routine.
// `triggers` prints an array of two bodies, one per GitHub trigger: a label on
// an issue, and a label on a pull request. It reads config/tasks.json and
// routine/prompt.md, and calls nothing.
//
// Exit 2, with nothing on stdout, on wrong usage or an unset configuration
// value.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const ROUTINE_ID = /^[\w-]+$/;

// The routine's name is its key: /sync finds a repository's routine by it.
export function routineName(config, repository) {
  return config.routine.name_prefix + repository;
}

// Fills the prompt's placeholders. One it does not know is an error, so a
// typo in the template never reaches an agent as literal braces.
export function renderPrompt(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in values)) throw new Error(`routine/prompt.md: unknown placeholder {{${name}}}`);
    return values[name];
  });
}

export function routineBody(config, template, repository, uuid) {
  return {
    name: routineName(config, repository),
    enabled: true,
    // Without this the server attaches every connector the account has.
    clear_mcp_connections: true,
    ...config.routine.schedule,
    job_config: {
      ccr: {
        environment_id: config.routine.environment_id,
        session_context: {
          model: config.routine.model,
          sources: [{ git_repository: { url: `https://github.com/${repository}` } }],
          allowed_tools: config.routine.allowed_tools,
          // A session must not follow the pull requests it opens: a review or a
          // CI event would wake it with no label and no claim (pilot, row 3).
          autofix_on_pr_create: false,
        },
        events: [
          {
            data: {
              uuid,
              session_id: "",
              type: "user",
              parent_tool_use_id: null,
              message: {
                role: "user",
                content: renderPrompt(template, { repository, home: config.home }),
              },
            },
          },
        ],
      },
    },
  };
}

// Every clause of a filter must hold for a trigger to fire.
//
// A run started by a pull request begins at that pull request's head, and the
// session loads that tree's own settings before any instruction of ours runs.
// So the pull request trigger also names who may have opened the pull request:
// the owner and the agent account. A stranger's pull request, a fork's
// included, never starts a run. An issue carries no code, so a maintainer may
// label anyone's.
export function triggerBodies(config, repository, routineId) {
  const labels = config.labels.map((label) => label.name);
  const trigger = (events, clauses) => ({
    hook_type: "app",
    source: "github",
    scope_id: repository,
    events,
    routine_trigger_id: routineId,
    filter: { clauses },
  });
  return [
    trigger(["issues.labeled"], [{ field: "issue.labels", op: "FILTER_OP_IN", values: labels }]),
    trigger(config.routine.pull_request_events, [
      { field: "pr.labels", op: "FILTER_OP_IN", values: labels },
      { field: "pr.author", op: "FILTER_OP_IN", values: [config.owner, config.agent] },
    ]),
  ];
}

class Refusal extends Error {}

function check(config, repository) {
  if (!REPOSITORY.test(repository ?? "")) {
    throw new Refusal(`not a repository: ${repository ?? ""} (want owner/repo)`);
  }
  const org = repository.split("/")[0];
  if (!(org in config.organizations)) throw new Refusal(`config/tasks.json: no organization ${org}`);
  if (config.exclude.includes(repository)) throw new Refusal(`${repository} is excluded in config/tasks.json`);
  for (const field of ["environment_id", "model"]) {
    if (!config.routine[field]) throw new Refusal(`config/tasks.json: routine.${field} is not set`);
  }
}

const USAGE = "usage: render-routine.mjs routine <owner>/<repo> | triggers <owner>/<repo> <routine-id>";

function main(args) {
  const [command, repository, routineId, ...rest] = args;
  const root = new URL("../", import.meta.url);
  const config = JSON.parse(readFileSync(process.env.CONFIG ?? new URL("config/tasks.json", root), "utf8"));

  if (command === "routine" && args.length === 2) {
    check(config, repository);
    const template = readFileSync(new URL("routine/prompt.md", root), "utf8");
    return routineBody(config, template, repository, randomUUID());
  }
  if (command === "triggers" && args.length === 3 && rest.length === 0) {
    check(config, repository);
    for (const field of ["owner", "agent"]) {
      if (!config[field]) throw new Refusal(`config/tasks.json: ${field} is not set`);
    }
    if (!ROUTINE_ID.test(routineId)) throw new Refusal(`not a routine id: ${routineId}`);
    return triggerBodies(config, repository, routineId);
  }
  throw new Refusal(USAGE);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(JSON.stringify(main(process.argv.slice(2)), null, 2));
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    process.exit(2);
  }
}
