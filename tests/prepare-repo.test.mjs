import assert from "node:assert/strict";
import { test } from "node:test";

import { APP_ID, REPO, RULESET_ID, preparedRepo, tagRuleset } from "./helpers/prepared-repo.mjs";
import { fixtureConfig, runScript } from "./helpers/run.mjs";
import { notFound, stubGh } from "./helpers/stub-gh.mjs";

// prepare-repo.sh is the owner's script: it changes settings and access.
// Here it only ever talks to the stub.

const listing = (...names) => [
  { match: "^api orgs/Acme/repos", stdout: JSON.stringify(names.map((full_name) => ({ full_name, archived: false }))) },
  { match: "^api orgs/Beta/repos", stdout: JSON.stringify([{ full_name: "Beta/secret", archived: false }]) },
];

// What the calls that change something answer, and the agent's own gh login.
const changes = (repo = REPO) => [
  { match: "^label create ", stdout: "" },
  { match: `^api -X PUT repos/${repo}/collaborators/the-agent -f permission=push$`, stdout: '{"id":55}' },
  { match: "^auth token --user the-agent$", stdout: "agent-token\n" },
  {
    match: "^api user/repository_invitations --paginate$",
    stdout: JSON.stringify([
      { id: 55, repository: { full_name: repo } },
      { id: 56, repository: { full_name: "Acme/other" } },
    ]),
  },
  { match: "^api -X PATCH user/repository_invitations/55$", stdout: "" },
  { match: `^api -X PUT repos/${repo}/branches/main/protection --input -$`, stdout: "{}" },
  { match: `^api -X POST repos/${repo}/rulesets --input -$`, stdout: "{}" },
  { match: `^api -X PUT repos/${repo}/rulesets/${RULESET_ID} --input -$`, stdout: "{}" },
];

function prepare(responses, { args = [REPO], config = fixtureConfig() } = {}) {
  const gh = stubGh(responses);
  const result = runScript("prepare-repo.sh", args, { gh, config });
  return { ...result, calls: gh.calls() };
}

const joined = (call) => call.args.join(" ");
const changing = (call) =>
  call.args.includes("-X") || call.args.includes("--input") || joined(call).startsWith("label create");

const MERGE_GATE = {
  required_status_checks: null,
  enforce_admins: false,
  required_pull_request_reviews: null,
  restrictions: { users: ["the-owner"], teams: [], apps: [] },
};

const TAG_GATE = (({ id, ...rest }) => rest)(tagRuleset());

// A repository with nothing prepared yet: no branch protection and no tag
// ruleset before the script writes them, and everything in place after.
const bare = () => [
  ...listing(REPO),
  { match: `^api repos/${REPO}/rulesets --paginate$`, once: true, stdout: "[]" },
  ...preparedRepo({ protection: notFound }),
  ...changes(),
];

test("prepares a bare repository: labels, access, the invitation, both gates, then the check", () => {
  const result = prepare(bare());
  assert.equal(result.status, 0, result.stderr + result.stdout);

  const labels = result.calls.filter((call) => joined(call).startsWith("label create"));
  assert.deepEqual(
    labels.map((call) => call.args[2]),
    ["claude-implement", "claude-review", "claude-test", "claude-investigate"],
  );
  for (const call of labels) {
    assert.ok(call.args.includes("--force"), joined(call));
    assert.deepEqual(call.args.slice(3, 5), ["--repo", REPO]);
    assert.equal(call.args[call.args.indexOf("--color") + 1], "d97757");
  }

  assert.ok(result.calls.some((call) => joined(call) === `api -X PUT repos/${REPO}/collaborators/the-agent -f permission=push`));

  const protection = result.calls.find((call) => joined(call) === `api -X PUT repos/${REPO}/branches/main/protection --input -`);
  assert.deepEqual(JSON.parse(protection.stdin), MERGE_GATE);

  const ruleset = result.calls.find((call) => joined(call) === `api -X POST repos/${REPO}/rulesets --input -`);
  assert.deepEqual(JSON.parse(ruleset.stdin), TAG_GATE);
  assert.equal(JSON.parse(ruleset.stdin).bypass_actors[0].actor_id, APP_ID);
});

test("writes both gates before it gives the agent access", () => {
  const made = prepare(bare()).calls.map(joined);
  const access = made.indexOf(`api -X PUT repos/${REPO}/collaborators/the-agent -f permission=push`);
  const mergeGate = made.indexOf(`api -X PUT repos/${REPO}/branches/main/protection --input -`);
  const tagGate = made.indexOf(`api -X POST repos/${REPO}/rulesets --input -`);
  assert.ok(access > -1 && mergeGate > -1 && tagGate > -1, made.join("\n"));
  assert.ok(mergeGate < access, "the agent got access before the merge gate existed");
  assert.ok(tagGate < access, "the agent got access before the tag gate existed");
});

test("a refused merge gate leaves the agent without access", () => {
  const responses = [
    ...listing(REPO),
    { match: `^api -X PUT repos/${REPO}/branches/main/protection`, stderr: "gh: Upgrade to GitHub Pro (HTTP 403)", exit: 1 },
    { match: `^api repos/${REPO}/rulesets --paginate$`, once: true, stdout: "[]" },
    ...preparedRepo({ protection: notFound }),
    ...changes(),
  ];
  const result = prepare(responses);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Acme\/app/);
  assert.ok(!result.calls.some((call) => joined(call).includes("/collaborators/")), "access was given with no merge gate");
  assert.ok(!result.calls.some((call) => joined(call).includes("repository_invitations")));
});

test("a refused tag gate leaves the agent without access", () => {
  const responses = [
    ...listing(REPO),
    { match: `^api -X POST repos/${REPO}/rulesets`, stderr: "gh: Validation Failed (HTTP 422)", exit: 1 },
    { match: `^api repos/${REPO}/rulesets --paginate$`, once: true, stdout: "[]" },
    ...preparedRepo({ protection: notFound }),
    ...changes(),
  ];
  const result = prepare(responses);
  assert.equal(result.status, 1);
  assert.ok(!result.calls.some((call) => joined(call).includes("/collaborators/")), "access was given with no tag gate");
});

test("a release App GitHub does not have stops the run before anything changes", () => {
  const result = prepare([...listing(REPO), ...preparedRepo({ protection: notFound, app: notFound }), ...changes()]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /acme-releases/);
  assert.deepEqual(result.calls.filter(changing).map(joined), []);
});

test("accepts only this repository's invitation, and uses the agent's token for nothing else", () => {
  const result = prepare(bare());
  const asAgent = result.calls.filter((call) => call.token === "agent-token").map(joined);
  assert.deepEqual(asAgent, [
    "api user/repository_invitations --paginate",
    "api -X PATCH user/repository_invitations/55",
  ]);
  assert.ok(!result.stdout.includes("agent-token") && !result.stderr.includes("agent-token"));
});

test("prints the repository and its check", () => {
  const result = prepare(bare());
  assert.match(result.stdout, /^== Acme\/app$/m);
  assert.match(result.stdout, /^ok {6}merge gate$/m);
});

test("a second run on a prepared repository changes neither gate", () => {
  const result = prepare([...listing(REPO), ...preparedRepo(), ...changes()]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const made = result.calls.map(joined);
  assert.ok(!made.some((call) => call.includes("/protection --input")), "the merge gate was written again");
  assert.ok(!made.includes(`api -X POST repos/${REPO}/rulesets --input -`), "a second ruleset was created");
  assert.ok(made.includes(`api -X PUT repos/${REPO}/rulesets/${RULESET_ID} --input -`));
});

const foreign = [
  ["required reviews", { required_pull_request_reviews: { required_approving_review_count: 1 }, enforce_admins: { enabled: false } }],
  ["required status checks", { required_status_checks: { strict: true, contexts: ["ci"] }, restrictions: { users: [{ login: "the-owner" }], teams: [], apps: [] } }],
  ["restrictions naming someone else", { enforce_admins: { enabled: false }, restrictions: { users: [{ login: "someone" }], teams: [], apps: [] } }],
  ["admins enforced", { enforce_admins: { enabled: true }, restrictions: { users: [{ login: "the-owner" }], teams: [], apps: [] } }],
  ["a locked branch", { enforce_admins: { enabled: false }, lock_branch: { enabled: true }, restrictions: { users: [{ login: "the-owner" }], teams: [], apps: [] } }],
];

for (const [name, protection] of foreign) {
  test(`refuses a default branch whose protection it did not write (${name}), and changes nothing`, () => {
    const result = prepare([...listing(REPO), ...preparedRepo({ protection: JSON.stringify(protection) }), ...changes()]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Acme\/app: main already has branch protection this script did not write/);
    assert.deepEqual(result.calls.filter(changing).map(joined), []);
  });
}

test("without the agent's gh login it prints the invitation link and reports agent access as MISSING", () => {
  const responses = [
    ...listing(REPO),
    { match: "^auth token --user the-agent$", stderr: "no oauth token found for the-agent", exit: 1 },
    ...preparedRepo({ permission: notFound }),
    ...changes(),
  ];
  const result = prepare(responses);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /accept as the-agent: https:\/\/github\.com\/Acme\/app\/invitations/);
  assert.match(result.stdout, /^MISSING agent access$/m);
  assert.ok(!result.calls.some((call) => joined(call).includes("repository_invitations")));
});

test("with no argument it prepares every target repository", () => {
  const web = preparedRepo().map((response) => ({ ...response, match: response.match.replaceAll(REPO, "Acme/web") }));
  const result = prepare([...listing(REPO, "Acme/web"), ...preparedRepo(), ...web, ...changes(), ...changes("Acme/web")], { args: [] });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /^== Acme\/app$/m);
  assert.match(result.stdout, /^== Acme\/web$/m);
  assert.ok(!result.calls.some((call) => joined(call).includes("Beta/secret")));
});

test("refuses an excluded repository with exit 2 and changes nothing", () => {
  const result = prepare([...listing(REPO), ...preparedRepo(), ...changes()], { args: [REPO, "Beta/secret"] });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Beta\/secret is not a target repository/);
  assert.deepEqual(result.calls.filter(changing).map(joined), []);
});

test("stops at the first repository gh fails on, names it, and prepares none after it", () => {
  const responses = [
    ...listing(REPO, "Acme/web"),
    { match: `^api -X PUT repos/${REPO}/collaborators/`, stderr: "gh: Server Error (HTTP 500)", exit: 1 },
    ...preparedRepo(),
    ...changes(),
  ];
  const result = prepare(responses, { args: [REPO, "Acme/web"] });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Acme\/app/);
  assert.match(result.stderr, /HTTP 500/);
  assert.ok(!result.calls.some((call) => joined(call).includes("Acme/web")));
  // Nothing after the failed call was attempted on the first repository either.
  assert.ok(!result.calls.some((call) => joined(call).includes("/protection --input")));
});

test("a read that fails while looking stops the run before anything is changed", () => {
  const responses = [
    ...listing(REPO),
    { match: `^api repos/${REPO}/rulesets --paginate$`, stderr: "gh: API rate limit exceeded (HTTP 403)", exit: 1 },
    ...preparedRepo({ protection: notFound }),
    ...changes(),
  ];
  const result = prepare(responses);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /rate limit/);
  assert.deepEqual(result.calls.filter(changing).map(joined), []);
});

test("a read that fails after the gates stops the run there, and it does not carry on to the check", () => {
  // The invitation list is read inside prepare(), in a command substitution.
  // If `set -e` were off in there, the run would carry on to the closing check.
  const responses = [
    ...listing(REPO),
    { match: "^api user/repository_invitations --paginate$", stderr: "gh: API rate limit exceeded (HTTP 403)", exit: 1 },
    { match: `^api repos/${REPO}/rulesets --paginate$`, once: true, stdout: "[]" },
    ...preparedRepo({ protection: notFound }),
    ...changes(),
  ];
  const result = prepare(responses);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /rate limit/);
  const made = result.calls.map(joined);
  assert.ok(made.some((call) => call.includes("/protection --input")), "the gates come before the agent's access");
  assert.ok(!made.some((call) => call.includes("/environments")), "the run carried on to the closing check");
  assert.ok(!result.stdout.includes("agent access"), result.stdout);
});

test("a label that cannot be created stops the run and names the label", () => {
  const responses = [
    ...listing(REPO),
    { match: "^label create claude-review ", stderr: "HTTP 422: Validation Failed", exit: 1 },
    ...preparedRepo(),
    ...changes(),
  ];
  const result = prepare(responses);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Acme\/app/);
  assert.match(result.stderr, /claude-review/);
});

test("never calls an environments path with a method", () => {
  const result = prepare(bare());
  const environments = result.calls.filter((call) => joined(call).includes("/environments"));
  assert.ok(environments.length > 0, "the final check reads the environments");
  for (const call of environments) assert.ok(!changing(call), joined(call));
});

test("an unset agent stops with exit 2 before any gh call", () => {
  const result = prepare(bare(), { config: fixtureConfig({ agent: "" }) });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /agent is not set/);
  assert.equal(result.calls.length, 0);
});

for (const bad of ["foo", "a/b/c", "a/b;id", ""]) {
  test(`refuses ${JSON.stringify(bad)} with exit 2 before any gh call`, () => {
    const result = prepare(bare(), { args: [REPO, bad] });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /not a repository/);
    assert.equal(result.calls.length, 0);
  });
}
