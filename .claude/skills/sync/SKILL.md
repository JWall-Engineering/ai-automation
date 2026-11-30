---
name: sync
description: Create or update the label-task routines and their GitHub triggers so they match this repository. Use when the owner asks to sync or onboard a repository for claude-* labels (/sync owner/repo), to sync all of them (/sync), or after routine/prompt.md or config/tasks.json changed.
---

# /sync

You are in `JWall-Engineering/ai-automation`, on the owner's machine. Each onboarded repository has one routine in Claude Code Cloud, named `claude-tasks: <owner>/<repo>`, with two GitHub triggers. This skill makes the routines match what this repository says they should be.

Run it only when the owner asks. It changes the owner's claude.ai account.

## What you need

- The `RemoteTrigger` tool. Load it first: `ToolSearch` with `select:RemoteTrigger`. It carries the claude.ai login itself. Never call the routines API any other way.
- A clean checkout of `main`, up to date. If the working tree has changes or is behind `origin/main`, say so and stop: the routines must match what is merged.

## Steps

1. **Work out the targets.** With an argument, the target is that one `<owner>/<repo>`. With none, the targets are every line `scripts/list-repos.sh` prints.

2. **Check each target.** Run `scripts/check-repo.sh <owner>/<repo>`. If it exits non-zero the repository is not prepared: show its lines, do nothing more for that repository, and go on to the next. Preparing a repository is the owner's command, not yours.

3. **List the routines.** Call `RemoteTrigger` with `list`, and follow every page. Match each target to the routine named exactly `claude-tasks: <owner>/<repo>`.

4. **A target with no routine: create it.**
   - Run `node scripts/render-routine.mjs routine <owner>/<repo>` and pass what it prints, unchanged, as the body of `create`. Compose nothing yourself and add no field.
   - Take the new routine's id from the answer.
   - Run `node scripts/render-routine.mjs triggers <owner>/<repo> <id>`. It prints an array of two bodies. Pass each, unchanged, to `create_webhook_trigger`.
   - Read each answer. The server drops keys it does not know, and a trigger with no filter fires on every label on every item. If an answer does not show the filter with the four labels, say so plainly and stop.

5. **A target with a routine: bring it up to date.**
   - Call `get` for it, and render the body as in step 4.
   - Compare the prompt, the model, the environment, the repository and `enabled`. Ignore the event's `uuid`, which is new on every render.
   - If any differs, call `update` with the rendered body, unchanged. Say which fields changed.
   - If the routine lacks either trigger, create the missing one as in step 4.

6. **A routine whose repository is excluded.** For each routine named `claude-tasks: …` whose repository is in `exclude` in `config/tasks.json`, call `update` with `{"enabled": false}`.

7. **Report.** End with a table, one row per target:

   | Repository | Prepared | Routine | Triggers | Link |
   | --- | --- | --- | --- | --- |

   Routine is one of created, updated, unchanged, disabled, skipped. The link is `https://claude.ai/code/routines/<id>`. Under the table, list anything that failed, with the API's own message.

If `render-routine.mjs` exits 2, a configuration value is unset. Show its message and stop: it is the owner's to set.

## Never

- Never run `scripts/prepare-repo.sh` or `scripts/apply-repo-settings.sh`. They are the owner's. If a repository is not prepared, say which checks are missing and stop there for it.
- Never delete a routine or a trigger. The tool cannot, and a routine is removed by the owner at claude.ai/code/routines.
- Never call `run`. A routine is started by a label, not by you.
- Never change a body the renderer printed, and never create a routine for a repository `check-repo.sh` did not pass.
- Never create a second routine for a repository. If two routines share a name, stop and tell the owner.
