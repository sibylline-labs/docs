import type { DoStorage } from "@sibylline-labs/hera/dst";
import type { SpendBucket, SpendHold, SpendLedgerStore } from "@sibylline-labs/mandate";

const ACTIVE = "active-holds";

/** The storage port the Mandate spend ledger asks for, over a simulated node's storage. The ledger makes every decision. */
export function simulatedSpendStore(storage: DoStorage): SpendLedgerStore {
  // The ledger looks for due holds on every reserve, so active holds are indexed by expiry rather than found by a scan.
  const activeIndex = () => storage.get<Record<string, number>>(ACTIVE) ?? {};
  const getHold = (holdId: string) => storage.get<SpendHold>(`hold:${holdId}`);
  const activeByExpiry = () => Object.entries(activeIndex()).sort(([, a], [, b]) => a - b);
  return {
    transaction: (fn) => storage.transactionSync(fn),
    getBucket: (mandateId, scope) => storage.get<SpendBucket>(`bucket:${mandateId}|${scope}`),
    putBucket: (bucket) => storage.put(`bucket:${bucket.mandate_id}|${bucket.scope}`, bucket),
    getHold,
    findHold: (mandateId, key) => {
      const holdId = storage.get<string>(`key:${mandateId}|${key}`);
      return holdId === undefined ? undefined : getHold(holdId);
    },
    putHold: (hold) => {
      storage.put(`hold:${hold.hold_id}`, hold);
      storage.put(`key:${hold.mandate_id}|${hold.idempotency_key}`, hold.hold_id);
      const { [hold.hold_id]: _, ...others } = activeIndex();
      storage.put(ACTIVE, hold.status === "active" ? { ...others, [hold.hold_id]: hold.expires_at } : others);
    },
    listDue: (at, limit) =>
      activeByExpiry()
        .filter(([, expiresAt]) => expiresAt <= at)
        .slice(0, limit)
        .map(([id]) => getHold(id)!),
    listActiveOn: (mandateId) =>
      activeByExpiry()
        .map(([id]) => getHold(id)!)
        .filter((hold) => hold.budgets.some((b) => b.mandate_id === mandateId)),
    nextExpiry: () => activeByExpiry()[0]?.[1] ?? null,
    isRevoked: (mandateId) => storage.get(`revoked:${mandateId}`) !== undefined,
    markRevoked: (mandateId, at) => storage.put(`revoked:${mandateId}`, at),
  };
}
