// The stub `gh` responses of `Acme/app`, a repository that is fully prepared
// under fixtureConfig(): the four labels, the agent with the write role, the
// merge gate, the tag gate, and one environment, `prod`, with the owner as its
// required reviewer.
//
//   preparedRepo()                          every read answers "prepared"
//   preparedRepo({ labels: "[]" })          one part answers something else
//   preparedRepo({ restrictions: notFound })
//
// An override is a stdout string or a whole response ({ stdout, stderr, exit }).
// The parts: repo, labels, permission, protection, restrictions, rulesets,
// ruleset, app, environments.

export const REPO = "Acme/app";
export const APP_ID = 4242;
export const RULESET_ID = 7;

const LABELS = ["claude-implement", "claude-review", "claude-test", "claude-investigate"];

// The tag gate as prepare-repo.sh writes it. `overrides` replaces top-level keys.
export function tagRuleset(overrides = {}) {
  return {
    id: RULESET_ID,
    name: "release-tags",
    target: "tag",
    enforcement: "active",
    bypass_actors: [
      { actor_type: "Integration", actor_id: APP_ID, bypass_mode: "always" },
      { actor_type: "OrganizationAdmin", actor_id: 1, bypass_mode: "always" },
    ],
    conditions: { ref_name: { include: ["refs/tags/v*"], exclude: [] } },
    rules: [{ type: "creation" }, { type: "update" }, { type: "deletion" }],
    ...overrides,
  };
}

// The tag gate with one more bypass actor.
export function withBypass(actor) {
  const ruleset = tagRuleset();
  return JSON.stringify({ ...ruleset, bypass_actors: [...ruleset.bypass_actors, actor] });
}

// The merge gate as GitHub reports it once prepare-repo.sh has written it.
export function ownProtection() {
  return {
    enforce_admins: { enabled: false },
    restrictions: { users: [{ login: "the-owner" }], teams: [], apps: [] },
    required_linear_history: { enabled: false },
    allow_force_pushes: { enabled: false },
    allow_deletions: { enabled: false },
  };
}

const PARTS = {
  repo: {
    match: `^api repos/${REPO} --paginate$`,
    stdout: JSON.stringify({ full_name: REPO, default_branch: "main", archived: false }),
  },
  labels: {
    match: `^api repos/${REPO}/labels\\?per_page=100 --paginate$`,
    stdout: JSON.stringify([{ name: "bug" }, ...LABELS.map((name) => ({ name }))]),
  },
  permission: {
    match: `^api repos/${REPO}/collaborators/the-agent/permission --paginate$`,
    stdout: JSON.stringify({ permission: "write", role_name: "write" }),
  },
  restrictions: {
    match: `^api repos/${REPO}/branches/main/protection/restrictions --paginate$`,
    stdout: JSON.stringify(ownProtection().restrictions),
  },
  protection: {
    match: `^api repos/${REPO}/branches/main/protection --paginate$`,
    stdout: JSON.stringify(ownProtection()),
  },
  ruleset: {
    match: `^api repos/${REPO}/rulesets/${RULESET_ID} --paginate$`,
    stdout: JSON.stringify(tagRuleset()),
  },
  rulesets: {
    match: `^api repos/${REPO}/rulesets --paginate$`,
    stdout: JSON.stringify([
      { id: 3, name: "main", target: "branch", enforcement: "active" },
      { id: RULESET_ID, name: "release-tags", target: "tag", enforcement: "active" },
    ]),
  },
  app: {
    match: "^api apps/acme-releases --paginate$",
    stdout: JSON.stringify({ id: APP_ID, slug: "acme-releases" }),
  },
  environments: {
    match: `^api repos/${REPO}/environments --paginate$`,
    stdout: JSON.stringify({
      total_count: 1,
      environments: [
        {
          name: "prod",
          protection_rules: [
            { type: "required_reviewers", reviewers: [{ type: "User", reviewer: { login: "the-owner" } }] },
            { type: "branch_policy" },
          ],
        },
      ],
    }),
  },
};

export function preparedRepo(overrides = {}) {
  for (const part of Object.keys(overrides)) {
    if (!(part in PARTS)) throw new Error(`preparedRepo: no part named ${part}`);
  }
  return Object.entries(PARTS).map(([part, response]) => {
    if (!(part in overrides)) return response;
    const override = overrides[part];
    return typeof override === "string"
      ? { match: response.match, stdout: override }
      : { match: response.match, ...override };
  });
}
