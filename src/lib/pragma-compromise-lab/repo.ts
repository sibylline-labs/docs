import type { VirtualRepo } from "@sibylline-labs/pragma/browser";

/** Where a scenario's snippet sits in the in-memory repository the verifier reads. */
export type Slot = "doors" | "clients" | "source" | "workflow";

const RULE_DIR = "@sibylline-labs/pragma/rules";

const ESTATE = `export const OrgTenant = defineTenant("OrgTenant", { keyPattern: "org:<ulid>", jurisdiction: "us", wrapper: "usNamespace" });
export const Worker = defineArchetype("Worker", {
  summary: "A tenant-scoped service.",
  graph: { owns: { maxDomains: 1, tenant: "required" } },
  ast: { astGrepRules: ["${RULE_DIR}/sec-empty-secret-compare.yml", "${RULE_DIR}/sec-raw-sql-interpolation.yml"] },
  overrides: { mode: "warn-and-log" },
});
export const Node = defineObject({ id: "srn:obj:content/node", domain: "content", states: { draft: "entry", published: "minted" }, privateFields: ["author_email"] });
export default defineEstate({ name: "lab" });
`;

const service = (members: string): string => `export default defineService("lab-app", {
  archetype: Worker,
  tenant: OrgTenant,
  owns: { objects: [Node] },${members}
});
`;

/** The smallest repository that holds a snippet where the verifier will read it. Fixed, so a verdict never depends on the page. */
export function repoFor(slot: Slot, snippet: string): VirtualRepo {
  if (slot === "workflow") return { ".github/workflows/release.yml": snippet };
  const base = { "pragma.ts": ESTATE };
  if (slot === "source") return { ...base, "apps/app/pragma.ts": service(""), "apps/app/src/handler.ts": snippet };
  return { ...base, "apps/app/pragma.ts": service(`\n  ${slot}: { probe: ${snippet.trim()} },`) };
}
