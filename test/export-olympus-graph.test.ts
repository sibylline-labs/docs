import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { answer, indexGraph, labGraphFromPragma, layoutScene, sceneOf, walk, type PragmaGraphJson } from "@sibylline-labs/ui/graph-lab";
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

  // admits: integration — the committed graph snapshot is what ships; it must stay clean, cover every Worker, and lay out cleanly through @sibylline-labs/ui/graph-lab
  test("committed graph is clean, lists the Workers, and lays out cleanly in seam-map mode", () => {
    const dir = "public/pragma/olympus-graph";
    const json = readFileSync(`${dir}/graph.json`, "utf8");
    const graph = JSON.parse(json) as Graph;
    expect(scanForLeaks(json)).toEqual([]);
    expect(graph.nodes.filter(isWorker).length).toBe(30);

    const lab = labGraphFromPragma(graph as unknown as PragmaGraphJson);
    const idx = indexGraph(lab);
    const reach = walk(idx, { root: null, dir: "out", depth: 0, kinds: new Set(["svc"]), types: new Set(["calls", "reads"]) });
    expect(reach).not.toBeNull();
    expect(reach?.depth.size).toBe(30);
    expect((reach?.edges.length ?? 0) > 100).toBe(true);

    const scene = sceneOf(idx, reach!, true, new Set());
    const layout = layoutScene(scene, "bands");
    const columns = layout.guides.filter((g) => g.kind === "column");
    expect(columns.length).toBeGreaterThanOrEqual(4);
    for (const [, box] of layout.boxes) {
      const container = columns.find(
        (g) =>
          box.x - box.w / 2 >= g.x - g.width / 2 - 0.5 &&
          box.x + box.w / 2 <= g.x + g.width / 2 + 0.5 &&
          box.y - box.h / 2 >= g.top - 0.5 &&
          box.y + box.h / 2 <= g.bottom + 0.5,
      );
      expect(container).toBeDefined();
    }

    const relies = answer("relies", { idx, scene, target: null });
    expect(relies.flatMap((s) => s.rows).length).toBeGreaterThan(0);
  });
});
