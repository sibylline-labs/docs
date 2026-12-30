import type { DstSuite } from "@sibylline-labs/hera/dst";
import { createSpendLedger } from "@sibylline-labs/mandate";
import { simulatedSpendStore } from "./ledger-store";

/**
 * Two small suites for the seed lab. Each has a `fixed` switch: the unfixed handler checks and writes
 * across a suspension (or pays before it records), the fixed one decides and records in one slice.
 * The Mandate race's fixed arm is the published SDK's spend ledger, not a model of it.
 */

export const SPEND_CAP_PENCE = 10_000;
const SPEND_PENCE = 4_000;
/** Epoch seconds far past any simulated clock: this race is about the cap, not expiry. */
const MANDATE_EXPIRY = 4_102_444_800;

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
    *handle({ storage, step, now }, { pence }) {
      if (fixed) {
        // The Mandate SDK's ledger: the cap check and the hold are one transaction, and the step is the idempotency key.
        const ledger = createSpendLedger({ store: simulatedSpendStore(storage), now: () => Math.floor(now() / 1000), newId: () => `hold-${step}` });
        const key = `step-${step}`;
        if (ledger.findHold("root", key)?.status === "captured") return "replayed";
        const held = ledger.reserve({
          plan: { scope: "spend", amount: pence, exp: MANDATE_EXPIRY, budgets: [{ mandate_id: "root", scope: "cap", max: SPEND_CAP_PENCE }] },
          idempotency_key: key,
        });
        if (held._tag === "refused") return held.code;
        yield; // the rail call, keyed by the hold, so a retry after a crash repeats it without charging again
        const captured = ledger.capture({ hold_id: held.hold.hold_id });
        if (captured._tag === "refused") return captured.code;
        if (captured.replayed) return "replayed";
        // No suspension since the capture, so both writes land or neither does.
        storage.put("spent", (storage.get<number>("spent") ?? 0) + pence);
        return "ok";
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
    settled: {
      "every accepted payment is recorded": ({ node, replies }) => {
        const accepted = replies.filter((r) => r.status === "ok" && r.value === "ok").length * SPEND_PENCE;
        const spent = node().storage.get<number>("spent") ?? 0;
        return accepted <= spent || `accepted ${accepted} pence but recorded ${spent}`;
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
  readonly filterEmailPrefix: "" | "a";
  readonly page: number;
}

const PAGE_SIZE = 2;
const TITLES = ["Atlas", "Birch", "Cedar", "Delta", "Ember", "Flint"] as const;
/** Two worlds that differ only in the hidden field: the same six titles, different author emails. */
const WORLDS = {
  a: ["a1@x.test", "b1@x.test", "a2@x.test", "b2@x.test", "a3@x.test", "b3@x.test"],
  b: ["z1@x.test", "y1@x.test", "z2@x.test", "y2@x.test", "z3@x.test", "y3@x.test"],
} as const;

/** The titles a viewer sees on one page. Unfixed, the hidden field decides the order and which rows match. */
function pageFor(world: keyof typeof WORLDS, { sortBy, filterEmailPrefix, page }: ListMessage): string[] {
  const rows = TITLES.map((title, i) => ({ title, email: WORLDS[world][i]! }));
  const matched = filterEmailPrefix === "" ? rows : rows.filter((r) => r.email.startsWith(filterEmailPrefix));
  const ordered = [...matched].sort((x, y) => (sortBy === "author_email" ? x.email.localeCompare(y.email) : x.title.localeCompare(y.title)));
  return ordered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((r) => r.title);
}

/**
 * Drupal pagination oracle, as a two-world differential non-interference check. Every request is answered
 * in two worlds that differ only in the hidden author email. The viewer cannot read that field, so the
 * two answers must be identical. The unfixed pager sorts and filters on it, so they diverge.
 */
export function privateFieldSuite(fixed: boolean): DstSuite<ListMessage, undefined, string> {
  return {
    name: fixed ? "private-field-non-interference (fixed)" : "private-field-non-interference (unfixed)",
    generate: (random) =>
      Array.from({ length: random.int(2, 5) }, (_, index) => ({
        actor: `viewer-${index % 2}`,
        message: {
          op: "list",
          sortBy: random.pick(["title", "author_email"] as const),
          filterEmailPrefix: random.pick(["", "a"] as const),
          page: random.int(0, 3),
        } as const,
      })),
    boot: () => undefined,
    *handle({ storage, step }, message) {
      // The fixed pager refuses a hidden field before it touches the data, so both worlds answer the same.
      const hidden = message.sortBy === "author_email" || message.filterEmailPrefix !== "";
      const answer = (world: keyof typeof WORLDS) => (fixed && hidden ? ["refused"] : pageFor(world, message));
      storage.put(`seen:a:${step}`, answer("a"));
      storage.put(`seen:b:${step}`, answer("b"));
      yield; // the query runs
      return "ok";
    },
    invariants: {
      "a viewer sees the same pages whatever the hidden field holds": ({ node }) => {
        for (const [key, seenA] of node().storage.list<string[]>("seen:a:")) {
          const step = key.slice("seen:a:".length);
          const seenB = node().storage.get<string[]>(`seen:b:${step}`);
          if (JSON.stringify(seenA) !== JSON.stringify(seenB)) {
            return `step ${step}: the viewer saw [${seenA.join(", ")}] in one world and [${(seenB ?? []).join(", ")}] in the other`;
          }
        }
        return true;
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
