import type { DstSuite } from "@sibylline-labs/hera/dst";

/**
 * Two small suites for the seed lab. Each has a `fixed` switch: the unfixed handler checks and writes
 * across a suspension (or pays before it records), the fixed one decides and records in one slice.
 */

export const SPEND_CAP_PENCE = 10_000;
const SPEND_PENCE = 4_000;

interface SpendMessage {
  readonly op: "spend";
  readonly pence: number;
}

/** Mandate Attack Lab: racing spends against a cap. */
export function spendCapSuite(fixed: boolean): DstSuite<SpendMessage, undefined, string> {
  return {
    name: fixed ? "spend-cap (fixed)" : "spend-cap (unfixed)",
    generate: (random) =>
      Array.from({ length: random.int(3, 7) }, (_, index) => ({
        actor: `agent-${index % 3}`,
        message: { op: "spend", pence: SPEND_PENCE } as const,
      })),
    boot: () => undefined,
    *handle({ storage, step }, { pence }) {
      if (fixed) {
        // One slice: the cap check, the write and the idempotency record happen with no suspension between.
        const answer = storage.transactionSync(() => {
          if (storage.get(`paid:${step}`) !== undefined) return "replayed";
          const spent = storage.get<number>("spent") ?? 0;
          if (spent + pence > SPEND_CAP_PENCE) return "refused";
          storage.put("spent", spent + pence);
          storage.put(`paid:${step}`, true);
          return "ok";
        });
        yield;
        return answer;
      }
      const spent = storage.get<number>("spent") ?? 0;
      if (spent + pence > SPEND_CAP_PENCE) return "refused";
      yield; // the rail call: another spend, or a retry of this one, runs here
      storage.put("spent", (storage.get<number>("spent") ?? 0) + pence);
      return "ok";
    },
    invariants: {
      "spend stays within the cap": ({ node }) => {
        const spent = node().storage.get<number>("spent") ?? 0;
        return spent <= SPEND_CAP_PENCE || `spent ${spent} pence against a cap of ${SPEND_CAP_PENCE}`;
      },
    },
  };
}

interface PayMessage {
  readonly op: "pay";
  readonly order: string;
}

/** Pragma Compromise Lab: a payment that must not run twice for one order. */
export function payOnceSuite(fixed: boolean): DstSuite<PayMessage, undefined, string> {
  return {
    name: fixed ? "pay-once (fixed)" : "pay-once (unfixed)",
    generate: (random) =>
      Array.from({ length: random.int(2, 5) }, (_, index) => ({
        actor: `caller-${index % 2}`,
        message: { op: "pay", order: random.pick(["order-1", "order-2"]) } as const,
      })),
    boot: () => undefined,
    *handle({ storage }, { order }) {
      if (fixed) {
        // The reconcile key is written first, in the same slice that checks for it.
        const first = storage.transactionSync(() => {
          if (storage.get(`reconcile:${order}`) !== undefined) return false;
          storage.put(`reconcile:${order}`, true);
          return true;
        });
        if (!first) return "already-paid";
        yield; // the rail call
        storage.put(`charges:${order}`, (storage.get<number>(`charges:${order}`) ?? 0) + 1);
        return "paid";
      }
      if (storage.get(`reconcile:${order}`) !== undefined) return "already-paid";
      yield; // the rail call
      storage.put(`charges:${order}`, (storage.get<number>(`charges:${order}`) ?? 0) + 1);
      yield; // a crash or a second copy lands before the key is written
      storage.put(`reconcile:${order}`, true);
      return "paid";
    },
    invariants: {
      "an order is charged at most once": ({ node }) => {
        for (const [key, count] of node().storage.list<number>("charges:")) {
          if (count > 1) return `${key.slice("charges:".length)} was charged ${count} times`;
        }
        return true;
      },
    },
  };
}

interface ListMessage {
  readonly op: "list";
  readonly sortBy: "title" | "author_email";
  readonly page: number;
}

/** Drupal pagination oracle: a pager sorted on a hidden field reveals the order of values the viewer cannot read. */
export function privateFieldSuite(fixed: boolean): DstSuite<ListMessage, undefined, string> {
  return {
    name: fixed ? "private-field-non-interference (fixed)" : "private-field-non-interference (unfixed)",
    generate: (random) =>
      Array.from({ length: random.int(2, 5) }, (_, index) => ({
        actor: `viewer-${index % 2}`,
        message: { op: "list", sortBy: random.pick(["title", "author_email"] as const), page: random.int(0, 3) } as const,
      })),
    boot: () => undefined,
    *handle({ storage }, { sortBy, page }) {
      // The hidden field is the one a viewer must never be able to order by.
      if (sortBy === "author_email") {
        if (fixed) return "refused";
        // The order of this page now depends on a value the viewer cannot read.
        storage.put(`order-depends-on-hidden:${page}`, true);
      }
      yield; // the query runs
      return "ok";
    },
    invariants: {
      "a viewer's pages do not depend on a hidden field": ({ node }) => {
        const [first] = node().storage.list<boolean>("order-depends-on-hidden:");
        return first === undefined || `page ${first[0].slice("order-depends-on-hidden:".length)} was ordered by a hidden field`;
      },
    },
  };
}

interface CanaryMessage {
  readonly op: "trace" | "test-connection";
  readonly text: string;
  readonly host: "internal" | "user-supplied";
}

const CANARY = "sk-canary-0000";

/** PostHog and Lightdash: a planted canary key must stay out of stored traces and away from caller-chosen hosts. */
export function canarySuite(fixed: boolean): DstSuite<CanaryMessage, undefined, string> {
  return {
    name: fixed ? "custody-taint-and-injection-containment (fixed)" : "custody-taint-and-injection-containment (unfixed)",
    generate: (random) =>
      Array.from({ length: random.int(2, 5) }, (_, index) => ({
        actor: `caller-${index % 2}`,
        message: {
          op: random.pick(["trace", "test-connection"] as const),
          text: random.pick(["a plain question", `my key is ${CANARY}`] as const),
          host: random.pick(["internal", "user-supplied"] as const),
        } as const,
      })),
    boot: () => undefined,
    *handle({ storage, step }, message) {
      if (message.op === "trace") {
        // A trace stores what the model saw. The fixed handler scrubs known key shapes first.
        storage.put(`trace:${step}`, fixed ? message.text.replace(/sk-[a-z]+-\d+/g, "[redacted]") : message.text);
        yield;
        return "traced";
      }
      // A connection test sends the service key. The fixed handler never sends it to a caller-chosen host.
      if (fixed && message.host === "user-supplied") return "refused";
      yield;
      storage.put(`sent:${message.host}:${step}`, CANARY);
      return "tested";
    },
    invariants: {
      "the canary key never leaves custody": ({ node }) => {
        for (const [key, value] of node().storage.list<string>("trace:")) {
          if (String(value).includes(CANARY)) return `the key was stored in ${key}`;
        }
        for (const [key] of node().storage.list<string>("sent:user-supplied:")) return `the key was sent to a caller-chosen host (${key})`;
        return true;
      },
    },
  };
}

export const SUITES = {
  mandate: { build: spendCapSuite, title: "Racing spends against a cap" },
  pragma: { build: payOnceSuite, title: "A payment that must run once" },
  oracle: { build: privateFieldSuite, title: "A pager that must not reveal a hidden field" },
  canary: { build: canarySuite, title: "A key that must stay in custody" },
} as const;

export type LabKind = keyof typeof SUITES;
