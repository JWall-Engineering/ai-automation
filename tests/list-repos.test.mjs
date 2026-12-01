import assert from "node:assert/strict";
import { test } from "node:test";

import { fixtureConfig, runScript } from "./helpers/run.mjs";
import { stubGh } from "./helpers/stub-gh.mjs";

const repo = (full_name, archived = false) => ({ full_name, archived });
const page = (...repos) => JSON.stringify(repos);

function listRepos(responses, config = fixtureConfig()) {
  const gh = stubGh(responses);
  return { ...runScript("list-repos.sh", [], { gh, config }), calls: gh.calls() };
}

test("lists active repositories of every organization, sorted, without the excluded and the archived", () => {
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page(repo("Acme/b"), repo("Acme/a"), repo("Acme/old", true)) },
    { match: "orgs/Beta/repos", stdout: page(repo("Beta/x"), repo("Beta/secret")) },
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "Acme/a\nAcme/b\nBeta/x\n");
});

test("reads every page of a paginated listing", () => {
  // `gh api --paginate` prints one JSON array per page, one after the other.
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page(repo("Acme/a")) + page(repo("Acme/z")) },
    { match: "orgs/Beta/repos", stdout: page() },
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "Acme/a\nAcme/z\n");
});

test("asks for every page", () => {
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page() },
    { match: "orgs/Beta/repos", stdout: page() },
  ]);
  assert.equal(result.calls.length, 2);
  for (const call of result.calls) assert.ok(call.args.includes("--paginate"), call.args.join(" "));
});

test("keeps a repository whose name starts with a dot", () => {
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page(repo("Acme/.github"), repo("Acme/app")) },
    { match: "orgs/Beta/repos", stdout: page() },
  ]);
  assert.equal(result.stdout, "Acme/.github\nAcme/app\n");
});

test("stops with exit 1 and prints no list when gh fails for one organization", () => {
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page(repo("Acme/a")) },
    { match: "orgs/Beta/repos", stderr: "gh: API rate limit exceeded (HTTP 403)", exit: 1 },
  ]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /orgs\/Beta\/repos/);
  assert.match(result.stderr, /rate limit/);
});

test("an organization GitHub does not have is an error, not an empty list", () => {
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page(repo("Acme/a")) },
    { match: "orgs/Beta/repos", stderr: "gh: Not Found (HTTP 404)", exit: 1 },
  ]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /Beta/);
});

test("prints nothing and succeeds when no repository qualifies", () => {
  const result = listRepos([
    { match: "orgs/Acme/repos", stdout: page(repo("Acme/old", true)) },
    { match: "orgs/Beta/repos", stdout: page(repo("Beta/secret")) },
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "");
});

for (const flag of ["-h", "--help"]) {
  test(`${flag} prints the usage line on stdout, exits 0 and reads nothing from GitHub`, () => {
    const gh = stubGh([]);
    const result = runScript("list-repos.sh", [flag], { gh });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "usage: list-repos.sh\n");
    assert.equal(result.stderr, "");
    assert.equal(gh.calls().length, 0);
  });
}

for (const args of [["--hel"], ["-H"], ["help"], ["extra"]]) {
  test(`an unknown argument (${args.join(" ")}) stops with exit 2, the usage on stderr and no GitHub call`, () => {
    const gh = stubGh([]);
    const result = runScript("list-repos.sh", args, { gh });
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, "usage: list-repos.sh\n");
    assert.equal(gh.calls().length, 0);
  });
}
