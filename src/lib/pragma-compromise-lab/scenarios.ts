import type { RuleId } from "./rules";

/**
 * One row per static check. Each shows the vulnerable shape and the hardened shape of the same code.
 * Descriptions state what the disclosing teams reported, in their order, and say nothing about them.
 * The snippets are small models of that behaviour, not the products' code.
 */
export interface Scenario {
  readonly id: string;
  readonly product: string;
  readonly reference: string;
  readonly reported: string;
  readonly rules: ReadonlyArray<RuleId>;
  readonly vulnerable: string;
  readonly hardened: string;
  readonly handoff: string;
}

export const SCENARIOS: ReadonlyArray<Scenario> = [
  {
    id: "lightdash-dynamic-host",
    product: "Lightdash",
    reference: "GHSA-xrw9-27fh-f28w",
    reported:
      "A connection test sent the server's own token to a URL the user supplied, and could read other tenants' storage.",
    rules: ["sec-dynamic-host-credential"],
    vulnerable: `defineDoor({
  door: "srn:door:warehouse/test-connection",
  dynamicHost: true,       // the caller picks the host
  serviceIdentity: true,   // and the service token goes with it
})`,
    hardened: `defineDoor({
  door: "srn:door:warehouse/test-connection",
  dynamicHost: true,
  serviceIdentity: false,  // a caller-chosen host never sees the service token
})`,
    handoff: "Cross-tenant storage binds are refused by ownership rules. A parser or browser bug in the same product is outside static reach.",
  },
  {
    id: "posthog-deprecated-door",
    product: "PostHog",
    reference: "MCP SSRF, then a deprecated endpoint",
    reported:
      "A request forged through the MCP server reached an endpoint that had been deprecated and forgotten.",
    rules: ["sec-deprecated-door-expired"],
    vulnerable: `defineDoor({
  door: "srn:door:insights/legacy-query",
  deprecated: { sunsetBefore: "2026-06-01" },  // still served in December
  accepts: ["srn:obj:auth/session#verified"],
})`,
    hardened: `// legacy-query is deleted; its callers moved to srn:door:insights/query
defineDoor({
  door: "srn:door:insights/query",
  accepts: ["srn:obj:auth/session#verified"],
})`,
    handoff: "Static rules see the door and its date. Which callers still depend on it is a runtime question.",
  },
  {
    id: "posthog-sql-column",
    product: "PostHog",
    reference: "44b60151",
    reported: "A column name reached a SQL statement by interpolation.",
    rules: ["sec-raw-sql-interpolation"],
    vulnerable: "const rows = await db.query(`SELECT ${column} FROM events WHERE team_id = ?`, [team]);",
    hardened: `const QUERIES = {
  event: "SELECT event FROM events WHERE team_id = ?",
  ts: "SELECT timestamp FROM events WHERE team_id = ?",
} as const;
const rows = await db.query(QUERIES[column], [team]);`,
    handoff: "A lookup table is a mechanical fix a static rule can confirm, but its keys still need a runtime allow-list test.",
  },
  {
    id: "yotpo-empty-secret",
    product: "Yotpo (Magento extension)",
    reference: "issue #85",
    reported: "A request carrying no secret matched a deployment where the stored secret was also empty.",
    rules: ["sec-empty-secret-compare"],
    vulnerable: `const expectedSecret = config.webhookSecret;
if (providedSecret === expectedSecret) return accept(request);`,
    hardened: `const expectedSecret = config.webhookSecret;
if (!expectedSecret) throw new Error("webhook secret is not configured");
if (timingSafeEqual(providedSecret, expectedSecret)) return accept(request);`,
    handoff: "",
  },
  {
    id: "yotpo-default-admin",
    product: "Yotpo (Magento extension)",
    reference: "issue #264",
    reported: "An admin route inherited the default admin access instead of declaring its own.",
    rules: ["sec-default-admin-inherited"],
    vulnerable: `defineDoor({
  door: "srn:door:reviews/settings",
  admin: true,
})`,
    hardened: `defineDoor({
  door: "srn:door:reviews/settings",
  admin: true,
  guard: { domain: "reviews", permission: "settings:write" },
})`,
    handoff: "",
  },
  {
    id: "drupal-private-field",
    product: "Drupal",
    reference: "CVE-2026-154269",
    reported:
      "Joins that were not correlated, plus a sort on a hidden field, let a pager reveal values the user could not read.",
    rules: ["sec-private-field-queryable"],
    vulnerable: `defineObject({
  id: "srn:obj:content/node",
  privateFields: ["author_email"],
  sortable: ["title", "author_email"],
})`,
    hardened: `defineObject({
  id: "srn:obj:content/node",
  privateFields: ["author_email"],
  sortable: ["title", "created"],
})`,
    handoff: "A static rule keeps hidden fields out of sort and filter. Whether every join is correlated is proved by the replay below, not by reading code.",
  },
  {
    id: "onepassword-tag-deploy",
    product: "1Password",
    reference: "Nov-2026 disclosure",
    reported: "A stolen developer token pushed a tag that deployed without a second pair of eyes.",
    rules: ["ci-unreviewed-tag-deploy"],
    vulnerable: `on:
  push:
    tags: ["v*"]
jobs:
  release:
    steps:
      - run: ./deploy.sh`,
    hardened: `on:
  push:
    tags: ["v*"]
jobs:
  release:
    environment: production   # required reviewers on this environment
    steps:
      - run: ./deploy.sh`,
    handoff: "The workflow file is checkable. Whether the environment really requires reviewers is a repository ruleset.",
  },
  {
    id: "redis-secret-workflow",
    product: "Redis",
    reference: "Dec-2026 disclosure",
    reported: "A workflow on a throwaway branch could read repository secrets.",
    rules: ["ci-unprotected-secret-workflow"],
    vulnerable: `on:
  push:
    branches: ["**"]
jobs:
  build:
    steps:
      - run: ./build.sh
        env: { TOKEN: \${{ secrets.DEPLOY_TOKEN }} }`,
    hardened: `on:
  push:
    branches: ["main"]
jobs:
  build:
    environment: ci-secrets
    steps:
      - run: ./build.sh
        env: { TOKEN: \${{ secrets.DEPLOY_TOKEN }} }`,
    handoff: "The workflow file is checkable. A stolen token that can edit rulesets is not.",
  },
];

export interface CeilingRow {
  readonly disclosure: string;
  readonly statics: string;
  readonly takesOver: string;
  readonly layer: "Hera replay" | "Gates" | "Demeter" | "Mandate" | "Static covers it";
}

/** Where a static read of the code ends and another layer takes over, one row per disclosure. */
export const CEILING: ReadonlyArray<CeilingRow> = [
  {
    disclosure: "Lightdash: token sent to a user-chosen host",
    statics: "Refuses a dynamic host that also carries the service identity. Ownership rules refuse a foreign storage bind.",
    takesOver: "Nothing further for this vector.",
    layer: "Static covers it",
  },
  {
    disclosure: "Lightdash: SQL engine escape, headless browser takeover",
    statics: "Cannot see a native parser or a Chromium bug.",
    takesOver: "Run the risky work in an isolated zone with no admin session and no internal bindings, so a break stays small.",
    layer: "Demeter",
  },
  {
    disclosure: "PostHog: forgotten deprecated endpoint, SQL column",
    statics: "Flags an expired deprecated door and an interpolated SQL string.",
    takesOver: "Keys that users paste into free text still reach logs. The canary replay below fuzzes for that.",
    layer: "Hera replay",
  },
  {
    disclosure: "Yotpo: empty secret match, default admin",
    statics: "Flags the unguarded comparison and the admin door with no guard.",
    takesOver: "Nothing further for this vector.",
    layer: "Static covers it",
  },
  {
    disclosure: "Drupal: pagination sort oracle",
    statics: "Keeps hidden fields out of sort and filter. Cannot prove that every join is correlated.",
    takesOver: "Replay schedules and compare what a viewer sees with and without the hidden value.",
    layer: "Hera replay",
  },
  {
    disclosure: "1Password and Redis: stolen developer token, workflows",
    statics: "Reads a workflow file. Cannot see a laptop, an OAuth grant or a repository setting.",
    takesOver: "Gates check the workflow files in CI. Rulesets, OIDC and a signed Mandate decide who may deploy.",
    layer: "Gates",
  },
];
