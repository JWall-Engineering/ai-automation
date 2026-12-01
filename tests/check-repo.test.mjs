import assert from "node:assert/strict";
import { test } from "node:test";

import { REPO, preparedRepo, tagRuleset, withBypass } from "./helpers/prepared-repo.mjs";
import { fixtureConfig, runScript } from "./helpers/run.mjs";
import { notFound, stubGh } from "./helpers/stub-gh.mjs";

function check(responses, { repo = REPO, config = fixtureConfig() } = {}) {
  const gh = stubGh(responses);
  const result = runScript("check-repo.sh", [repo], { gh, config });
  const lines = result.stdout.split("\n").filter(Boolean);
  return { ...result, lines, calls: gh.calls() };
}

test("a prepared repository passes every check", () => {
  const result = check(preparedRepo());
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.deepEqual(result.lines, [
    "ok      label claude-implement",
    "ok      label claude-review",
    "ok      label claude-test",
    "ok      label claude-investigate",
    "ok      agent access",
    "ok      merge gate",
    "ok      tag gate",
    "ok      deploy gate prod",
  ]);
});

const environments = (rules) =>
  JSON.stringify({ environments: [{ name: "prod", protection_rules: rules }] });

const unprepared = [
  ["no labels", { labels: "[]" }, "label claude-implement", 4],
  ["one label absent", { labels: JSON.stringify([{ name: "claude-implement" }, { name: "claude-review" }, { name: "claude-test" }]) }, "label claude-investigate"],
  ["the agent with read access", { permission: JSON.stringify({ permission: "read" }) }, "agent access"],
  ["the agent with admin access", { permission: JSON.stringify({ permission: "admin", role_name: "admin" }) }, "agent access"],
  // GitHub's legacy `permission` field reports the maintain role as "write"; only `role_name` tells them apart.
  ["the agent with the maintain role", { permission: JSON.stringify({ permission: "write", role_name: "maintain" }) }, "agent access"],
  ["the agent with the triage role", { permission: JSON.stringify({ permission: "read", role_name: "triage" }) }, "agent access"],
  ["the agent not a collaborator", { permission: notFound }, "agent access"],
  ["no branch restriction", { restrictions: notFound }, "merge gate"],
  ["a second person allowed to push", { restrictions: JSON.stringify({ users: [{ login: "the-owner" }, { login: "someone" }], teams: [], apps: [] }) }, "merge gate"],
  ["someone other than the owner allowed to push", { restrictions: JSON.stringify({ users: [{ login: "someone" }], teams: [], apps: [] }) }, "merge gate"],
  ["an App allowed to push", { restrictions: JSON.stringify({ users: [{ login: "the-owner" }], teams: [], apps: [{ slug: "some-app" }] }) }, "merge gate"],
  ["no tag ruleset", { rulesets: "[]" }, "tag gate"],
  ["a tag ruleset that is not enforced", { ruleset: JSON.stringify(tagRuleset({ enforcement: "disabled" })) }, "tag gate"],
  ["a tag ruleset on another pattern", { ruleset: JSON.stringify(tagRuleset({ conditions: { ref_name: { include: ["refs/tags/live"], exclude: [] } } })) }, "tag gate"],
  ["a tag ruleset that allows deletion", { ruleset: JSON.stringify(tagRuleset({ rules: [{ type: "creation" }, { type: "update" }] })) }, "tag gate"],
  ["a tag ruleset a repository role can bypass", { ruleset: withBypass({ actor_type: "RepositoryRole", actor_id: 4, bypass_mode: "always" }) }, "tag gate"],
  ["a tag ruleset another App can bypass", { ruleset: withBypass({ actor_type: "Integration", actor_id: 999, bypass_mode: "always" }) }, "tag gate"],
  ["a tag ruleset the release App cannot bypass", { ruleset: JSON.stringify(tagRuleset({ bypass_actors: [{ actor_type: "OrganizationAdmin", actor_id: 1, bypass_mode: "always" }] })) }, "tag gate"],
  ["an environment with no reviewer", { environments: environments([{ type: "branch_policy" }]) }, "deploy gate prod"],
  ["an environment whose reviewer is not the owner", { environments: environments([{ type: "required_reviewers", reviewers: [{ type: "User", reviewer: { login: "someone" } }] }]) }, "deploy gate prod"],
];

for (const [name, overrides, missing, count = 1] of unprepared) {
  test(`${name}: reports MISSING ${missing} and exits 1`, () => {
    const result = check(preparedRepo(overrides));
    assert.equal(result.status, 1, result.stderr + result.stdout);
    assert.ok(result.lines.includes(`MISSING ${missing}`), result.stdout);
    // Only the part that changed is reported: one line, or one per label.
    assert.equal(result.lines.filter((line) => line.startsWith("MISSING")).length, count, result.stdout);
  });
}

test("a repository with no environment prints no deploy gate line and passes", () => {
  for (const response of [JSON.stringify({ total_count: 0, environments: [] }), notFound]) {
    const result = check(preparedRepo({ environments: response }));
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.equal(result.lines.length, 7);
    assert.ok(!result.stdout.includes("deploy gate"));
  }
});

test("every environment gets its own line", () => {
  const result = check(
    preparedRepo({
      environments: JSON.stringify({
        environments: [
          { name: "prod", protection_rules: [{ type: "required_reviewers", reviewers: [{ reviewer: { login: "the-owner" } }] }] },
          { name: "staging area", protection_rules: [] },
        ],
      }),
    }),
  );
  assert.equal(result.status, 1);
  assert.ok(result.lines.includes("ok      deploy gate prod"), result.stdout);
  assert.ok(result.lines.includes("MISSING deploy gate staging area"), result.stdout);
});

test("reads a label list that spans two pages", () => {
  const pages =
    JSON.stringify([{ name: "bug" }, { name: "claude-implement" }]) +
    JSON.stringify([{ name: "claude-review" }, { name: "claude-test" }, { name: "claude-investigate" }]);
  const result = check(preparedRepo({ labels: pages }));
  assert.equal(result.status, 0, result.stderr + result.stdout);
});

test("checks the default branch, whatever it is called", () => {
  const responses = preparedRepo({
    repo: JSON.stringify({ full_name: REPO, default_branch: "trunk", archived: false }),
  });
  responses.unshift({
    match: `^api repos/${REPO}/branches/trunk/protection/restrictions --paginate$`,
    stdout: JSON.stringify({ users: [{ login: "the-owner" }], teams: [], apps: [] }),
  });
  const result = check(responses);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.ok(result.calls.some((call) => call.args[1].includes("/branches/trunk/")));
});

test("makes no call that changes anything", () => {
  const result = check(preparedRepo());
  assert.ok(result.calls.length > 0);
  for (const call of result.calls) {
    assert.equal(call.args[0], "api", call.args.join(" "));
    for (const flag of ["-X", "--method", "-f", "-F", "--field", "--raw-field", "--input"]) {
      assert.ok(!call.args.includes(flag), call.args.join(" "));
    }
  }
});

test("a repository GitHub does not have is an error", () => {
  const result = check(preparedRepo({ repo: notFound }));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Acme\/app/);
  assert.equal(result.lines.length, 0);
});

test("a failing call ends the check with exit 1 and gh's message, not a MISSING line", () => {
  const result = check(preparedRepo({ rulesets: { stderr: "gh: API rate limit exceeded (HTTP 403)", exit: 1 } }));
  assert.equal(result.status, 1);
  assert.match(result.stderr, /rate limit/);
  assert.ok(!result.stdout.includes("MISSING tag gate"), result.stdout);
});

test("an unset agent stops with exit 2 and names the field before any gh call", () => {
  const result = check(preparedRepo(), { config: fixtureConfig({ agent: "" }) });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /agent is not set/);
  assert.equal(result.calls.length, 0);
});

test("a repository outside the configured organizations stops with exit 2 before any gh call", () => {
  const result = check(preparedRepo(), { repo: "Other/app" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Other/);
  assert.equal(result.calls.length, 0);
});

for (const bad of ["foo", "a/b/c", "a/b;id", "", "Acme/app extra"]) {
  test(`refuses ${JSON.stringify(bad)} with exit 2 before any gh call`, () => {
    const result = check(preparedRepo(), { repo: bad });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /not a repository/);
    assert.equal(result.calls.length, 0);
  });
}

test("accepts a repository whose name starts with a dot", () => {
  const dotted = preparedRepo().map((response) => ({
    ...response,
    match: response.match.replaceAll("Acme/app", "Acme/\\.github"),
  }));
  const result = check(dotted, { repo: "Acme/.github" });
  assert.equal(result.status, 0, result.stderr + result.stdout);
});

// A secrets environment holds keys for jobs on the default branch and deploys
// nothing, so it needs no reviewer: it passes when it deploys from the default
// branch alone (plan 03, the hub's `release`).
const withRelease = (policies) => [
  ...preparedRepo({
    environments: JSON.stringify({
      environments: [
        { name: "prod", protection_rules: [{ type: "required_reviewers", reviewers: [{ reviewer: { login: "the-owner" } }] }] },
        { name: "release", deployment_branch_policy: { protected_branches: false, custom_branch_policies: true }, protection_rules: [{ type: "branch_policy" }] },
      ],
    }),
  }),
  {
    match: `^api repos/${REPO}/environments/release/deployment-branch-policies --paginate$`,
    stdout: JSON.stringify({ total_count: policies.length, branch_policies: policies }),
  },
];
const secretsConfig = () => {
  const config = fixtureConfig();
  return { ...config, gates: { ...config.gates, secrets_environments: ["release"] } };
};

test("a secrets environment that deploys from the default branch alone passes with no reviewer", () => {
  const result = check(withRelease([{ name: "main", type: "branch" }]), { config: secretsConfig() });
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.ok(result.lines.includes("ok      secrets gate release"), result.stdout);
  assert.ok(!result.stdout.includes("deploy gate release"), result.stdout);
});

test("a secrets environment that also deploys from another branch is missing", () => {
  const result = check(withRelease([{ name: "main", type: "branch" }, { name: "claude/*", type: "branch" }]), { config: secretsConfig() });
  assert.equal(result.status, 1);
  assert.ok(result.lines.includes("MISSING secrets gate release"), result.stdout);
});

test("an environment not named as a secrets environment still needs the owner's review", () => {
  const result = check(withRelease([{ name: "main", type: "branch" }]));
  assert.equal(result.status, 1);
  assert.ok(result.lines.includes("MISSING deploy gate release"), result.stdout);
});
