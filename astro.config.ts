import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import nimbus, {
  defineConfig as defineNimbusConfig,
} from "@cloudflare/nimbus-docs";
import { tableScroll } from "@cloudflare/nimbus-docs/markdown";

const nimbusConfig = defineNimbusConfig({
  site: "https://docs.sibylline.group",
  title: "Sibylline Docs",
  description:
    "Developer documentation for Sibylline Labs — open-source developer wedges (Agent Bus, OpenCode Teleport, Mandate & Mandate Pay, Composable Gates v2, Pragma, Eris CLI, Hera Framework) and Olympus Cloud (MCP, Socrates, Eris Yaks, Formal Gates, Olympus Bus, Demeter Cloud, Dionysus Lore, Plutus, and Horsemen).",
  locale: "en",
  github: "https://github.com/sibylline-labs/docs",
  socialImageAlt: "Sibylline Docs",
  api: [
    {
      collection: "api",
      label: "API Reference",
      spec: "./src/api/socrates.v1.json",
      routes: {
        convention: "resource-action-v2",
        stripPathPrefixes: ["/v1"],
        operations: {
          socrates_candidate_get: "socrates/candidates/retrieve",
          socrates_classify: "socrates/classify",
          socrates_consult: "socrates/consult",
          socrates_dream: "socrates/dream",
          socrates_dream_get: "socrates/dream/retrieve",
          socrates_evidence_create: "socrates/evidence/create",
          socrates_evidence_get: "socrates/evidence/retrieve",
          socrates_policy: "socrates/policy",
          socrates_resolve: "socrates/resolve",
          socrates_settings: "socrates/settings/retrieve",
          socrates_settings_canon: "socrates/settings/canon",
          socrates_settings_enrolment: "socrates/settings/enrolment",
          socrates_settings_policy: "socrates/settings/policy",
          socrates_settings_projects: "socrates/settings/projects",
          socrates_settings_team: "socrates/settings/team",
          socrates_status: "socrates/status",
          socrates_submit: "socrates/submit",
        },
      },
    },
    {
      collection: "mandate-api",
      label: "Mandate API",
      spec: "./src/api/mandate.v1.json",
      routes: {
        convention: "resource-action-v2",
        stripPathPrefixes: ["/v1"],
        operations: {
          mandate_jwks: "verification/jwks",
          mandate_list: "mandates/list",
          mandate_status: "governance/status",
          mandate_passkeys_options: "passkeys/options",
          mandate_passkeys_enrol: "passkeys/enrol",
          mandate_passkeys_remove: "passkeys/remove",
          mandate_roots_mint: "mandates/roots-mint",
          mandate_children_mint: "mandates/children-mint",
          mandate_use: "mandates/use",
          mandate_leaf_read: "mandates/leaf",
          mandate_requests_create: "requests/create",
          mandate_requests_list: "requests/list",
          mandate_requests_sign: "requests/sign",
          mandate_requests_claim: "requests/claim",
          mandate_read: "mandates/retrieve",
          mandate_revoke: "mandates/revoke",
          mandate_signers_list: "governance/signers-list",
          mandate_signers_grant: "governance/signers-grant",
          mandate_signers_revoke: "governance/signers-revoke",
          mandate_policy_read: "governance/policy-retrieve",
          mandate_policy_save: "governance/policy-save",
          mandate_ratchet_enable: "governance/ratchet-enable",
          mandate_break_glass_veto: "governance/break-glass-veto",
        },
      },
    },
  ],
  sidebar: {
    isolate: {
      boundaries: ["/hera", "/mandate"],
    },
    items: [
      "index",
      "architecture",
      { label: "Olympus Platform", autogenerate: { directory: "platform" } },
      { label: "Olympus MCP", autogenerate: { directory: "mcp" } },
      { label: "Eris CLI", autogenerate: { directory: "eris" } },
      { label: "Olympus Bus", autogenerate: { directory: "bus" } },
      { label: "OpenCode Teleport", autogenerate: { directory: "teleport" } },
      { label: "Demeter Cloud", autogenerate: { directory: "demeter" } },
      { label: "Mandate", autogenerate: { collection: "mandate" } },
      { label: "Formal Gates", autogenerate: { directory: "gates" } },
      { label: "Pragma", autogenerate: { directory: "pragma" } },
      { label: "Socrates", autogenerate: { directory: "socrates" } },
      { label: "Eris Yaks", autogenerate: { directory: "yaks" } },
      { label: "Plutus (Loops)", autogenerate: { directory: "plutus" } },
      { label: "Horsemen", autogenerate: { directory: "horsemen" } },
      { label: "Dionysus (Lore)", autogenerate: { directory: "lore" } },
      { label: "Hera Framework", autogenerate: { collection: "hera" } },
      { label: "RFCs", autogenerate: { directory: "rfcs" } },
    ],
  },
});

export default defineConfig({
  // nimbus:adapter
  output: "static",
  vite: {
    plugins: [tailwindcss()],
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: "hover",
  },
  integrations: [
    nimbus(nimbusConfig, {
      rules: {
        "nimbus/frontmatter-shape": "error",
        "nimbus/internal-link": "error",
      },
      markdown: {
        hastPlugins: [tableScroll()],
        features: { headingAttributes: true },
      },
    }),
  ],
});
