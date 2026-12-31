import type { SidebarConfigItem } from "@cloudflare/nimbus-docs/types";

interface ProductBlockOptions {
  label: string;
  overview: string;
  quickstart: string;
  guides: SidebarConfigItem[];
  concepts: SidebarConfigItem[];
  reference: SidebarConfigItem[];
  extras?: SidebarConfigItem[];
}

function link(label: string, href: string): SidebarConfigItem {
  return { label, link: href };
}

function productBlock(opts: ProductBlockOptions): SidebarConfigItem {
  return {
    label: opts.label,
    collapsed: true,
    items: [
      link("Overview", opts.overview),
      link("Quickstart", opts.quickstart),
      ...(opts.extras ?? []),
      ...opts.guides,
      { label: "Concepts", collapsed: true, items: opts.concepts },
      { label: "Reference", collapsed: true, items: opts.reference },
    ],
  };
}

const START_HERE_ITEMS: SidebarConfigItem[] = [
  link("Overview", "/"),
  link("Quickstart", "/quickstart"),
  link("Connect an agent", "/agent-setup"),
  link("Guides", "/guides"),
  link("API Reference", "/api"),
];

/**
 * Platform product blocks — reorder products by moving a single entry here.
 * Every block starts collapsed at the top level and expands automatically
 * when one of its descendant pages is active.
 */
export const PRODUCT_BLOCKS: SidebarConfigItem[] = [
  productBlock({
    label: "Eris CLI",
    overview: "/eris",
    quickstart: "/eris/quickstart",
    guides: [
      link("Connect workspace", "/guides/eris-install-and-connect"),
      link("Linear Workbench", "/guides/eris-dual-cockpit-workbench"),
      link("CI diagnostics", "/guides/eris-workspace-health-and-ci"),
    ],
    concepts: [
      link("Origin Story", "/eris/concepts/origin-story"),
      link("Plugin model", "/eris/concepts/plugin-architecture"),
      link("Known limitations", "/eris/concepts/known-limitations"),
    ],
    reference: [
      link("Commands", "/eris/reference/commands"),
      link("Errors", "/eris/reference/errors"),
      link("Configuration", "/eris/reference/configuration"),
    ],
  }),
  productBlock({
    label: "Socrates",
    overview: "/socrates",
    quickstart: "/socrates/quickstart",
    guides: [
      link("Stop decision rot", "/guides/stop-rotting-decisions"),
      link("Anti-rot NFRs", "/guides/anti-rot-nfrs-without-pm-hygiene"),
      link("Audit trail", "/guides/human-governed-decision-audit"),
    ],
    concepts: [
      link("Origin Story", "/socrates/concepts/origin-story"),
      link("Audit projection", "/socrates/concepts/audit-log-projection"),
      link("Canon & rubric", "/socrates/concepts/canon-and-rubric"),
      link("Known limitations", "/socrates/concepts/known-limitations"),
    ],
    reference: [
      link("CLI commands", "/socrates/reference/cli"),
      link("Doc schema", "/socrates/reference/living-docs-schema"),
      link("Troubleshooting", "/socrates/reference/troubleshooting"),
    ],
  }),
  productBlock({
    label: "Formal Gates",
    overview: "/gates",
    quickstart: "/gates/quickstart",
    extras: [
      {
        label: "Attested CI",
        collapsed: false,
        items: [
          link("Overview", "/gates/attested-ci"),
          link("Quickstart", "/gates/attested-ci/quickstart"),
          link("Zero-SaaS GitHub CI", "/gates/attested-ci/guides/zero-saas-github-actions"),
          link("Hosted cache & Demeter", "/gates/attested-ci/guides/hosted-cache-and-demeter"),
          link("Debugging cache misses", "/gates/attested-ci/guides/debugging-cache-misses"),
          {
            label: "Concepts",
            collapsed: false,
            items: [
              link("Origin Story", "/gates/attested-ci/concepts/origin-story"),
              link("Trust model & threats", "/gates/attested-ci/concepts/trust-model-and-threats"),
              link("Inputs & env digests", "/gates/attested-ci/concepts/inputs-and-env-digests"),
              link("Known limitations", "/gates/attested-ci/concepts/known-limitations"),
            ],
          },
          {
            label: "Reference",
            collapsed: true,
            items: [
              link("Wire & policy schema", "/gates/attested-ci/reference/wire-and-policy"),
              link("CLI & miss reasons", "/gates/attested-ci/reference/cli-and-reasons"),
            ],
          },
        ],
      },
    ],
    guides: [
      link("Off-machine gates", "/guides/off-machine-pr-verification"),
      link("Team policy scope", "/guides/org-policy-and-team-scoping"),
      link("Graduated review", "/guides/graduated-human-review"),
    ],
    concepts: [
      link("Origin Story", "/gates/concepts/origin-story"),
      link("Doctrines & floors", "/gates/concepts/doctrines-and-floors"),
      link("Rungs & surfaces", "/gates/concepts/autonomy-rungs-and-surfaces"),
      link("Known limitations", "/gates/concepts/known-limitations"),
    ],
    reference: [
      link("CLI commands", "/gates/reference/cli"),
      link("gates.yaml & CI", "/gates/reference/gates-yaml"),
      link("Receipts & Dash", "/gates/reference/receipts-and-doctrine"),
    ],
  }),
  productBlock({
    label: "Event Bus",
    overview: "/bus",
    quickstart: "/bus/quickstart",
    guides: [
      link("Kill long polling", "/guides/replace-polling-with-push-events"),
      link("Channels & Duck", "/guides/fleet-coordination-channels-and-duck"),
      link("Event workflows", "/guides/event-driven-agent-workflows"),
    ],
    concepts: [
      link("Origin Story", "/bus/concepts/origin-story"),
      link("Replay cursors", "/bus/concepts/envelopes-and-cursors"),
      link("Standing & leases", "/bus/concepts/standing-and-leases"),
      link("Known limitations", "/bus/concepts/known-limitations"),
    ],
    reference: [
      link("CLI & daemon", "/bus/reference/cli"),
      link("Event catalog", "/bus/reference/events-catalog"),
      link("Webhooks", "/bus/reference/webhooks"),
    ],
  }),
  productBlock({
    label: "Yaks",
    overview: "/yaks",
    quickstart: "/yaks/quickstart",
    guides: [
      link("Mid-run capture", "/guides/capture-friction-mid-run"),
      link("Triage dedupe", "/guides/deduplicate-swarm-triage"),
      link("Vendor routing", "/guides/vendor-friction-routing"),
    ],
    concepts: [
      link("Origin Story", "/yaks/concepts/origin-story"),
      link("Redaction & dedupe", "/yaks/concepts/clustering-and-redaction"),
      link("Known limitations", "/yaks/concepts/known-limitations"),
    ],
    reference: [
      link("CLI commands", "/yaks/reference/cli"),
      link("Config & Dash", "/yaks/reference/configuration"),
      link("Troubleshooting", "/yaks/reference/troubleshooting"),
    ],
  }),
  productBlock({
    label: "Cloud Agents",
    overview: "/cloud-agents",
    quickstart: "/cloud-agents/quickstart",
    guides: [
      link("Live teleport", "/guides/teleport-live-worktree"),
      link("Zero-secret VMs", "/guides/zero-secret-cloud-sandboxes"),
      link("Triggered runs", "/guides/event-triggered-cloud-runs"),
    ],
    concepts: [
      link("Origin Story", "/cloud-agents/concepts/origin-story"),
      link("Egress brokering", "/cloud-agents/concepts/zero-secret-egress"),
      link("Session mobility", "/cloud-agents/concepts/teleport-mobility"),
      link("Known limitations", "/cloud-agents/concepts/known-limitations"),
    ],
    reference: [
      link("CLI commands", "/cloud-agents/reference/cli"),
      link("Triggers & images", "/cloud-agents/reference/triggers-and-templates"),
      link("BYO server", "/cloud-agents/reference/byo-server"),
    ],
  }),
  productBlock({
    label: "Ambient Lore",
    overview: "/lore",
    quickstart: "/lore/quickstart",
    guides: [
      link("Capture reflexes", "/guides/capture-unwritten-team-reflexes"),
      link("Pre-build inject", "/guides/inject-precedent-pre-build"),
      link("Slack & Canon", "/guides/ambient-slack-and-canon-graduation"),
    ],
    concepts: [
      link("Origin Story", "/lore/concepts/origin-story"),
      link("Chatham House", "/lore/concepts/reflexes-and-temperature"),
      link("Lore & Socrates", "/lore/concepts/socrates-and-lore"),
      link("Known limitations", "/lore/concepts/known-limitations"),
    ],
    reference: [
      link("CLI & sync", "/lore/reference/cli"),
      link("Slack & Dash", "/lore/reference/slack-posture"),
    ],
  }),
  productBlock({
    label: "Olympus MCP",
    overview: "/mcp",
    quickstart: "/mcp/quickstart",
    guides: [
      link("Shared skills", "/guides/shared-zero-drift-skills"),
      link("Skill rotation", "/guides/instant-skill-rotation"),
      link("Small-model HAL", "/guides/steer-smaller-models-hal"),
    ],
    concepts: [
      link("Origin Story", "/mcp/concepts/origin-story"),
      link("Lazy Auth", "/mcp/concepts/lazy-auth-oauth"),
      link("HAL steering", "/mcp/concepts/hal-steering"),
      link("Known limitations", "/mcp/concepts/known-limitations"),
    ],
    reference: [
      link("Tools & schemas", "/mcp/reference/tools-and-schemas"),
      link("Skills catalog", "/mcp/reference/skills-catalog"),
    ],
  }),
];

const ARCHITECTURE_AND_SECURITY_ITEMS: SidebarConfigItem[] = [
  {
    label: "Architecture",
    collapsed: true,
    items: [
      link("System topology", "/security/topology"),
      link("Control vs. data", "/security/planes"),
      link("Trust boundaries", "/security/trust-boundaries"),
    ],
  },
  {
    label: "Data Security",
    collapsed: true,
    items: [
      link("Data protection", "/security/data-protection"),
      link("Zero-secret VMs", "/security/zero-secret-sandboxes"),
      link("Secret custody", "/security/secret-custody"),
      link("Local redaction", "/security/redaction"),
    ],
  },
  {
    label: "Threat Model",
    collapsed: true,
    items: [
      link("Off-agent checks", "/security/off-agent-verification"),
      link("Proofs & receipts", "/security/proofs-and-receipts"),
      link("Audit & archive", "/security/audit-and-archive"),
      link("Disclosure", "/security/disclosure"),
    ],
  },
  {
    label: "Platform",
    collapsed: true,
    items: [
      link("Authentication", "/platform/auth"),
      link("Organizations", "/platform/organizations"),
      link("Tokens & OAuth", "/platform/tokens"),
      link("Pricing", "/platform/pricing"),
    ],
  },
  {
    label: "Agent Resources",
    collapsed: true,
    items: [
      link("Agent setup", "/agent-setup"),
      link("llms-overview.txt", "/llms-overview.txt"),
      link("llms.txt", "/llms.txt"),
      link("setup.md", "/setup.md"),
    ],
  },
];

const STANDALONE_DOCSPACE_ITEMS: SidebarConfigItem[] = [
  {
    label: "Mandate",
    segment: "/mandate",
    landing: "/mandate",
    items: [
      link("Overview", "/mandate"),
      link("Quickstart", "/mandate/quickstart"),
      link("Passkey Playground", "/mandate/playground"),
      {
        label: "Payments",
        collapsed: false,
        items: [
          link("Overview", "/mandate/payments"),
          link("Quickstart", "/mandate/payments/quickstart"),
          link("Attack Lab", "/mandate/attack-lab"),
          link("Crossmint & AgentCard", "/mandate/payments/guides/payment-rails"),
          link("JIT card auth", "/mandate/payments/guides/jit-card-authorization"),
          link("Spend holds & caps", "/mandate/payments/guides/spend-holds-and-revocation"),
          {
            label: "Concepts",
            collapsed: false,
            items: [
              link("Origin Story", "/mandate/payments/concepts/origin-story"),
              link("AP2 & Verifiable Intent", "/mandate/payments/concepts/ap2-and-verifiable-intent"),
              link("Protocol landscape", "/mandate/payments/concepts/protocol-landscape"),
              link("Caps, holds & threats", "/mandate/payments/concepts/spend-caps-and-holds"),
              link("Known limitations", "/mandate/payments/concepts/known-limitations"),
            ],
          },
          {
            label: "Reference",
            collapsed: true,
            items: [
              link("Payments SDK & rails", "/mandate/payments/reference/sdk-and-rails"),
              link("Card & payment errors", "/mandate/payments/reference/errors"),
            ],
          },
        ],
      },
      link("Bound tool calls", "/mandate/guides/bound-tool-call-blast-radius"),
      link("Delegate authority", "/mandate/guides/delegate-coordinator-authority"),
      link("Chain revocation", "/mandate/guides/chain-revocation-and-payments"),
      {
        label: "Concepts",
        collapsed: true,
        items: [
          link("Origin Story", "/mandate/concepts/origin-story"),
          link("narrows() lattice", "/mandate/concepts/narrows-lattice"),
          link("Offline vs. online", "/mandate/concepts/tiers-and-pop"),
          link("Known limitations", "/mandate/concepts/known-limitations"),
        ],
      },
      {
        label: "Reference",
        collapsed: true,
        items: [
          link("SDK & middleware", "/mandate/reference/sdk-and-middleware"),
          link("Errors", "/mandate/reference/errors"),
          link("OpenAPI reference", "/mandate-api"),
        ],
      },
    ],
  },
  {
    label: "Pragma",
    segment: "/pragma",
    landing: "/pragma",
    items: [
      link("Overview", "/pragma"),
      link("Quickstart", "/pragma/quickstart"),
      link("Compromise Lab", "/pragma/compromise-lab"),
      link("Olympus Graph", "/pragma/olympus-graph"),
      link("Code-derived graph", "/pragma/guides/code-derived-architecture-graph"),
      link("6 static CI gates", "/pragma/guides/six-static-boundary-gates"),
      link("Estate graph", "/pragma/guides/multi-repo-estate-graph"),
      {
        label: "Concepts",
        collapsed: true,
        items: [
          link("Origin Story", "/pragma/concepts/origin-story"),
          link("State-machine graph", "/pragma/concepts/state-machine-graph"),
          link("Gates & anchors", "/pragma/concepts/boundaries-and-gates"),
          link("Known limitations", "/pragma/concepts/known-limitations"),
        ],
      },
      {
        label: "Reference",
        collapsed: true,
        items: [
          link("Pragma syntax", "/pragma/reference/pragmas-syntax"),
          link("CLI & errors", "/pragma/reference/cli-and-errors"),
        ],
      },
    ],
  },
  { label: "Hera Framework", autogenerate: { collection: "hera" } },
];

export const sidebarItems: SidebarConfigItem[] = [
  ...START_HERE_ITEMS,
  ...PRODUCT_BLOCKS,
  ...ARCHITECTURE_AND_SECURITY_ITEMS,
  ...STANDALONE_DOCSPACE_ITEMS,
];
