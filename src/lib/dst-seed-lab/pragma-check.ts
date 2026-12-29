import { verifyVirtualRepo } from "@sibylline-labs/pragma/browser";

/**
 * The static side of the Pragma lab: the same payment rule the seed replay exercises, read by Pragma's
 * browser verifier over an in-memory repository. `mustPrecede` names the order the unfixed handler breaks.
 */
const ESTATE = `
export const OrgTenant = defineTenant("OrgTenant", { keyPattern: "org:<ulid>", jurisdiction: "us", wrapper: "usNamespace" });
export const LedgerWorker = defineArchetype("LedgerWorker", {
  summary: "Moves money.",
  graph: { owns: { maxDomains: 1, tenant: "required" } },
  ast: { mustPrecede: [{ before: "writeReconcileKey", target: "executePayment", message: "Persist a reconcile key before paying" }] },
  dst: ["value-conservation"],
});
export const Order = defineObject({ id: "srn:obj:orders/order", domain: "orders", states: { raw: "entry", settled: "minted" } });
export default defineEstate({ name: "acme" });
`;

const SERVICE = `
export default defineService("acme-orders", {
  archetype: LedgerWorker,
  tenant: OrgTenant,
  owns: { objects: [Order], durableObjects: [defineDurableObject({ binding: "OrdersTenant", className: "OrdersTenant", jurisdiction: "us" })] },
  doors: { checkout: defineDoor({ door: "srn:door:acme-orders/checkout", accepts: ["srn:obj:auth/mandate#verified"], money: true,
    mandateScope: { family: "payments:spend", predicates: ["max", "currency", "merchant"], directRootOnly: true } }) },
});
`;

export const HANDLER_UNFIXED = `export async function checkout(env: Env) {
  const hold = await reserve(env);
  return executePayment({ amountMinor: hold.amountMinor });
}
`;

export const HANDLER_FIXED = `export async function checkout(env: Env) {
  const hold = await reserve(env);
  await writeReconcileKey(hold.key);
  return executePayment({ amountMinor: hold.amountMinor });
}
`;

export function checkHandler(fixed: boolean): { readonly findings: ReadonlyArray<string>; readonly source: string } {
  const source = fixed ? HANDLER_FIXED : HANDLER_UNFIXED;
  const result = verifyVirtualRepo({
    "pragma.ts": ESTATE,
    "apps/orders/pragma.ts": SERVICE,
    "apps/orders/src/execute.ts": source,
  });
  return { findings: result.errors.map((e) => `${e.service}: ${e.slug}`), source };
}
