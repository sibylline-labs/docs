/**
 * Small models of the AP2 v0.2 and Verifiable Intent v0.1 rules the scenarios cite. They stand in for the
 * unprotected side only, and take no part in any Mandate verdict.
 */

export interface Constraint {
  readonly type: string;
  readonly max?: number;
}

/** Verifiable Intent's constraint check. PERMISSIVE is its default: a type it does not know is skipped. */
export function viCheckConstraints(constraints: ReadonlyArray<Constraint>, pence: number, mode: "permissive" | "strict" = "permissive") {
  const known = constraints.filter((c) => c.type === "payment.amount");
  const unknown = constraints.filter((c) => c.type !== "payment.amount").map((c) => c.type);
  const withinAmounts = known.every((c) => pence <= (c.max ?? 0));
  return { accepted: withinAmounts && (mode === "permissive" || unknown.length === 0), skipped: mode === "permissive" ? unknown : [] };
}

/** Verifiable Intent section 5.7: an L3 credential that carries `cnf` is rejected, so delegation stops there. */
export const viAcceptsL3 = (l3: { readonly pence: number; readonly cnf?: unknown }, capPence: number): boolean =>
  l3.cnf === undefined && l3.pence <= capPence;

/** The budget rule as both specs write it: compare against the past spend the caller read earlier. */
export const withinBudget = (capPence: number, pence: number, pastSpendPence: number): boolean => pastSpendPence + pence <= capPence;

/** Settlement as both specs leave it: expiry and amount are checked, and no input carries a revocation. */
export const settlesOffline = (exp: number, now: number, capPence: number, pence: number): boolean => now < exp && pence <= capPence;
