import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { type Graph, isWorker, scanForLeaks, scrubGraph } from "../scripts/export-olympus-graph";

const base = { schema_version: "1", generated_at: "x", transitions: [{ name: "n" }] };
const node = (id: string, kind: string, name: string, extra = {}) => ({ id, kind, name, owner: name, declarations: [{ path: "apps/x/src/y.ts" }], ...extra });

describe("Olympus graph export", () => {
  // admits: algorithmic — a leak of secret names, infra resources or source paths into a public page is irreversible once cached; no cheaper rung sees it
  test("scrubGraph keeps only Worker, door and type nodes and drops declarations and trust anchors", () => {
    const graph = {
      ...base,
      source: "checkout-dir",
      nodes: [
        node("srn:svc:olympus-a", "svc", "olympus-a"),
        node("srn:svc:core", "svc", "core"),
        node("srn:door:olympus-a/rpc", "door", "olympus-a/rpc", { exposure: "binding", probe: "deploy:x" }),
        node("srn:secret:olympus-a/API_KEY", "secret", "olympus-a/API_KEY"),
        node("srn:res:cloudflare/do/x", "res", "cloudflare/do/x"),
      ],
      edges: [
        { id: "c", type: "calls", from: "srn:svc:olympus-a", to: "srn:door:olympus-a/rpc", trust_anchors: { srn: "srn:res:cloudflare/do/x" } },
        { id: "r", type: "reads", from: "srn:svc:olympus-a", to: "srn:secret:olympus-a/API_KEY" },
        { id: "x", type: "calls", from: "srn:svc:olympus-a", to: "srn:res:cloudflare/do/x" },
      ],
    } as unknown as Graph;
    const out = scrubGraph(graph);
    const text = JSON.stringify(out);
    expect(out.source).toBe("olympus");
    expect(out.nodes.map((n) => n.id)).toEqual(["srn:svc:olympus-a", "srn:door:olympus-a/rpc"]);
    expect(out.edges.map((e) => e.id)).toEqual(["c"]);
    expect(out.transitions).toEqual([]);
    expect(scanForLeaks(text)).toEqual([]);
    expect(text).not.toContain("probe");
    expect(text).not.toContain("apps/x/src");
  });

  // admits: algorithmic — each deny rule is the only guard on a public page; an untested regex silently stops matching
  test("scanForLeaks flags every leak class", () => {
    const samples: Record<string, string> = {
      "tracker-key": ["ENG", "123"].join("-"),
      "private-org": "sibylline-advisory",
      "local-path": "/Users/someone/x",
      "source-path": "apps/accounts/src/a.ts",
      "secret-name": "LINEAR_CLIENT_SECRET",
      "infra-host": "thing.workers.dev",
      "long-hex-id": "a".repeat(32),
      email: "a@b.co",
      "srn-infra": "srn:secret:x/y",
    };
    for (const [rule, sample] of Object.entries(samples)) {
      expect(scanForLeaks(sample).map((f) => f.rule)).toContain(rule);
    }
  });

  // admits: integration — the committed page is what ships; it must stay clean and cover every Worker even if the export is re-run by hand
  test("committed graph is clean and lists the Workers", () => {
    const dir = "public/pragma/olympus-graph";
    const json = readFileSync(`${dir}/graph.json`, "utf8");
    const graph = JSON.parse(json) as Graph;
    expect(scanForLeaks(json)).toEqual([]);
    expect(scanForLeaks(readFileSync(`${dir}/graph.html`, "utf8"), "page")).toEqual([]);
    expect(graph.nodes.filter(isWorker).length).toBe(30);
  });
});
