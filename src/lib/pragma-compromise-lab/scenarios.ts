import type { Slot } from "./repo";

/**
 * One row per static check. Each shows the vulnerable shape and the hardened shape of the same code.
 * Descriptions state what the disclosing teams reported, in their order, and say nothing about them.
 * The snippets are small models of that behaviour, not the products' code. `slot` says where the snippet
 * sits in the repository Pragma reads, and `expect` names the finding the vulnerable shape must raise.
 */
export interface Scenario {
  readonly id: string;
  readonly product: string;
  readonly reference: string;
  readonly reported: string;
  readonly slot: Slot;
  readonly expect: ReadonlyArray<string>;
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
    slot: "clients",
    expect: ["sec-dynamic-host-credential"],
    vulnerable: `defineClient({
  to: "srn:res:warehouse/test-connection",
  dynamicHost: true,       // the caller picks the host
  serviceIdentity: true,   // and the service token goes with it
})`,
    hardened: `defineClient({
  to: "srn:res:warehouse/test-connection",
  dynamicHost: true,       // a caller-chosen host never sees the service token
})`,
    handoff: "Cross-tenant storage binds are refused by ownership rules. A parser or browser bug in the same product is outside static reach.",
  },
  {
    id: "posthog-deprecated-door",
    product: "PostHog",
    reference: "MCP SSRF, then a deprecated endpoint",
    reported:
      "A request forged through the MCP server reached an endpoint that had been deprecated and forgotten.",
    slot: "doors",
    expect: ["sec-deprecated-door-expired"],
    vulnerable: `defineDoor({
  door: "srn:door:lab-app/legacy-query",
  accepts: ["srn:obj:acme/org#ctx"],
  deprecated: { sunsetBefore: "2026-06-01" },  // still served in December
})`,
    hardened: `defineDoor({
  door: "srn:door:lab-app/query",   // legacy-query is deleted; callers moved here
  accepts: ["srn:obj:acme/org#ctx"],
})`,
    handoff: "Static rules see the door and its date. Which callers still depend on it is a runtime question.",
  },
  {
    id: "posthog-sql-column",
    product: "PostHog",
    reference: "44b60151",
    reported: "A column name reached a SQL statement by interpolation.",
    slot: "source",
    expect: ["sec-raw-sql-interpolation"],
    vulnerable: "export const rows = (column: string) => db.query(`SELECT ${column} FROM events WHERE team_id = ?`, [team]);",
    hardened: `const QUERIES = {
  event: "SELECT event FROM events WHERE team_id = ?",
  ts: "SELECT timestamp FROM events WHERE team_id = ?",
} as const;
export const rows = (column: "event" | "ts") => db.query(QUERIES[column], [team]);`,
    handoff: "A lookup table is a mechanical fix a static rule can confirm, but its keys still need a runtime allow-list test.",
  },
  {
    id: "yotpo-empty-secret",
    product: "Yotpo (Magento extension)",
    reference: "issue #85",
    reported: "A request carrying no secret matched a deployment where the stored secret was also empty.",
    slot: "source",
    expect: ["sec-empty-secret-compare"],
    vulnerable: `const expectedSecret = config.webhookSecret;
if (providedSecret === expectedSecret) accept(request);`,
    hardened: `const expectedSecret = config.webhookSecret;
if (!expectedSecret) throw new Error("webhook secret is not configured");
if (timingSafeEqual(providedSecret, expectedSecret)) accept(request);`,
    handoff: "",
  },
  {
    id: "yotpo-default-admin",
    product: "Yotpo (Magento extension)",
    reference: "issue #264",
    reported: "An admin route inherited the default admin access instead of declaring its own.",
    slot: "doors",
    expect: ["sec-default-admin-inherited"],
    vulnerable: `defineDoor({
  door: "srn:door:lab-app/settings",
  accepts: ["srn:obj:acme/org#ctx"],
  admin: true,
})`,
    hardened: `defineDoor({
  door: "srn:door:lab-app/settings",
  accepts: ["srn:obj:acme/org#ctx"],
  admin: true,
  guards: ["reviews:settings"],   // <domain>:<permission>
})`,
    handoff: "",
  },
  {
    id: "drupal-private-field",
    product: "Drupal",
    reference: "CVE-2026-154269",
    reported:
      "Joins that were not correlated, plus a sort on a hidden field, let a pager reveal values the user could not read.",
    slot: "doors",
    expect: ["sec-private-field-queryable"],
    vulnerable: `// Node.privateFields: ["author_email"]
defineDoor({
  door: "srn:door:lab-app/list",
  accepts: ["srn:obj:acme/org#ctx"],
  queryObject: Node,
  sortableFields: ["title", "author_email"],
})`,
    hardened: `// Node.privateFields: ["author_email"]
defineDoor({
  door: "srn:door:lab-app/list",
  accepts: ["srn:obj:acme/org#ctx"],
  queryObject: Node,
  sortableFields: ["title", "created"],
})`,
    handoff: "A static rule keeps hidden fields out of sort and filter. Whether every join is correlated is proved by the replay below, not by reading code.",
  },
  {
    id: "onepassword-tag-deploy",
    product: "1Password",
    reference: "Nov-2026 disclosure",
    reported: "A stolen developer token pushed a tag that deployed without a second pair of eyes.",
    slot: "workflow",
    expect: ["ci-unreviewed-tag-deploy"],
    vulnerable: `on:
  push:
    tags: ["v*"]
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh
`,
    hardened: `on:
  push:
    tags: ["v*"]
jobs:
  release:
    runs-on: ubuntu-latest
    environment: production   # required reviewers on this environment
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - run: git merge-base --is-ancestor "$GITHUB_SHA" origin/main
      - run: ./deploy.sh
`,
    handoff: "The workflow file is checkable. Whether the environment really requires reviewers is a repository ruleset.",
  },
  {
    id: "redis-secret-workflow",
    product: "Redis",
    reference: "Dec-2026 disclosure",
    reported: "A workflow on a throwaway branch could read repository secrets.",
    slot: "workflow",
    expect: ["ci-unprotected-secret-workflow"],
    vulnerable: `on:
  push:
    branches: ["**"]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: ./build.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}
`,
    hardened: `on:
  push:
    branches: ["main"]
jobs:
  build:
    runs-on: ubuntu-latest
    environment: ci-secrets
    steps:
      - run: ./build.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}
`,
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
