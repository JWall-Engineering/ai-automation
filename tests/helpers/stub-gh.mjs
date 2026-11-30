// A fake `gh` for tests, so no test touches GitHub.
//
//   const gh = stubGh([{ match: "^api repos/Acme/app$", stdout: "{...}" }]);
//   spawnSync("bash", ["scripts/x.sh"], { env: gh.env });
//   gh.calls();   // [{ args, stdin, token }]
//
// The stub joins its arguments with spaces and answers with the first
// response whose `match`, a regular expression source, matches. A call no
// response matches fails loudly, so a script never passes on a call the test
// did not expect.
//
// A response with `once: true` answers one call and is then skipped, so a
// test can say what a path returns before and after the script changes it:
//   [{ match: "rulesets", once: true, stdout: "[]" }, { match: "rulesets", stdout: "[{...}]" }]
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// What `gh api` prints and returns for a path GitHub does not have.
export const notFound = { stderr: "gh: Not Found (HTTP 404)", exit: 1 };

const STUB = `#!/usr/bin/env node
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
const args = process.argv.slice(2);
const joined = args.join(" ");
// Only a call that says it sends a body reads stdin: any other read would
// swallow the input of a loop the script is in.
const stdin = args.includes("--input") ? readFileSync(0, "utf8") : "";
const log = process.env.GH_STUB_LOG;
const used = existsSync(log)
  ? readFileSync(log, "utf8").split("\\n").filter(Boolean).map((line) => JSON.parse(line).response)
  : [];
const responses = JSON.parse(readFileSync(process.env.GH_STUB_RESPONSES, "utf8"));
const index = responses.findIndex(
  (r, i) => new RegExp(r.match).test(joined) && !(r.once && used.includes(i)),
);
const response = responses[index];
appendFileSync(
  log,
  JSON.stringify({ args, stdin, token: process.env.GH_TOKEN || "", response: index }) + "\\n",
);
if (!response) {
  process.stderr.write("stub gh: no response for: " + joined + "\\n");
  process.exit(1);
}
if (response.stdout) process.stdout.write(response.stdout);
if (response.stderr) process.stderr.write(response.stderr + "\\n");
process.exit(response.exit || 0);
`;

export function stubGh(responses) {
  const dir = mkdtempSync(join(tmpdir(), "stub-gh-"));
  const responsesFile = join(dir, "responses.json");
  const log = join(dir, "calls.jsonl");
  writeFileSync(responsesFile, JSON.stringify(responses));
  writeFileSync(join(dir, "gh"), STUB, { mode: 0o755 });
  return {
    env: {
      ...process.env,
      PATH: `${dir}:${process.env.PATH}`,
      GH_STUB_RESPONSES: responsesFile,
      GH_STUB_LOG: log,
      GH_TOKEN: "",
    },
    calls() {
      if (!existsSync(log)) return [];
      return readFileSync(log, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    },
  };
}
