/**
 * Export the public Olympus architecture graph.
 *
 * `bun scripts/export-olympus-graph.ts <olympus-checkout>` renders the checkout's `pragma.ts`
 * estate with the pinned `pragma` CLI, keeps only the public structure (Workers, doors, object and
 * wire types, calls between them), and writes the interactive page to
 * `public/pragma/olympus-graph/graph.html` plus the scrubbed `graph.json` it was rendered from.
 * Secret names, config keys, infrastructure resources and source paths never leave the checkout.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

type Json = Record<string, unknown>;
interface GraphNode extends Json {
  id: string;
  kind: string;
  name: string;
  owner: string;
}
interface GraphEdge extends Json {
  id: string;
  type: string;
  from: string;
  to: string;
}
export interface Graph {
  schema_version: string;
  source: string;
  generated_at: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  transitions: Json[];
}

export const PUBLIC_SOURCE = "olympus";
const WORKER_PREFIX = "olympus-";
const KEPT_KINDS = new Set(["svc", "door", "obj", "wire"]);
const NODE_FIELDS = ["id", "kind", "name", "owner", "provenance", "exposure", "via", "accepts", "impact_floor"];
const EDGE_FIELDS = ["id", "type", "from", "to", "via", "in", "out", "provenance"];

function pick(source: Json, fields: readonly string[]): Json {
  const out: Json = {};
  for (const field of fields) if (source[field] !== undefined) out[field] = source[field];
  return out;
}

export function isWorker(node: GraphNode): boolean {
  return node.kind === "svc" && node.name.startsWith(WORKER_PREFIX);
}

/** Keep the Worker/door/type skeleton, drop everything else, and rebuild each record from an allowlist. */
export function scrubGraph(graph: Graph): Graph {
  const nodes = graph.nodes.filter((n) => KEPT_KINDS.has(n.kind) && (n.kind !== "svc" || isWorker(n)));
  const keep = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => e.type === "calls" && keep.has(e.from) && keep.has(e.to));
  return {
    schema_version: graph.schema_version,
    source: PUBLIC_SOURCE,
    generated_at: graph.generated_at,
    nodes: nodes.map((n) => ({ ...pick(n, NODE_FIELDS), declarations: [] }) as unknown as GraphNode),
    edges: edges.map((e) => ({ ...pick(e, EDGE_FIELDS), trust_anchors: null }) as unknown as GraphEdge),
    transitions: [],
  };
}

// `dataOnly` rules skip the rendered page, whose own script legitimately names the `srn:secret:` prefix.
const DENY: ReadonlyArray<{ rule: string; regex: RegExp; dataOnly?: true }> = [
  { rule: "tracker-key", regex: /\b[A-Z]{2,8}-\d+\b/g },
  { rule: "private-org", regex: /sibylline-advisory/gi },
  { rule: "local-path", regex: /\/(?:Users|home|private|var)\/[^\s"]+/g },
  { rule: "source-path", regex: /\b(?:apps|packages|thoughts)\/[\w.-]+\/[\w./-]+/g },
  { rule: "secret-name", regex: /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g },
  { rule: "infra-host", regex: /[\w-]+\.(?:workers\.dev|run\.app|internal|local)\b/g },
  { rule: "long-hex-id", regex: /\b[0-9a-f]{32,}\b/gi },
  { rule: "email", regex: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
  { rule: "srn-infra", regex: /srn:(?:res|secret|config):/g, dataOnly: true },
];

export interface Finding {
  rule: string;
  match: string;
}

export function scanForLeaks(text: string, kind: "data" | "page" = "data"): Finding[] {
  const found: Finding[] = [];
  for (const { rule, regex, dataOnly } of DENY) {
    if (dataOnly && kind === "page") continue;
    for (const m of text.matchAll(regex)) found.push({ rule, match: m[0] });
  }
  return found;
}

function pragma(args: readonly string[]): void {
  const res = spawnSync(resolve("node_modules/.bin/pragma"), args, { encoding: "utf8" });
  if (res.status !== 0) throw new Error(`pragma ${args.join(" ")} failed: ${res.stderr || res.stdout}`);
}

function main(): void {
  const checkout = process.argv[2];
  if (!checkout) throw new Error("usage: bun scripts/export-olympus-graph.ts <olympus-checkout>");
  const work = mkdtempSync(join(process.cwd(), ".export-"));
  try {
    const rawPath = join(work, "raw.json");
    pragma(["graph", "--cwd", resolve(checkout), "--format", "json", "--out", rawPath]);
    const scrubbed = scrubGraph(JSON.parse(readFileSync(rawPath, "utf8")) as Graph);
    const scrubbedText = `${JSON.stringify(scrubbed, null, 2)}\n`;
    const scrubbedPath = join(work, "graph.json");
    writeFileSync(scrubbedPath, scrubbedText);
    const htmlPath = join(work, "graph.html");
    pragma(["graph", "--graph", scrubbedPath, "--format", "html", "--out", htmlPath]);

    const html = readFileSync(htmlPath, "utf8");
    const findings = [...scanForLeaks(html, "page"), ...scanForLeaks(scrubbedText)];
    if (findings.length > 0) {
      for (const f of findings) console.error(`  - [${f.rule}] "${f.match}"`);
      throw new Error(`scrub failed with ${findings.length} finding(s); nothing written`);
    }
    const out = join("public", "pragma", "olympus-graph");
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, "graph.html"), html);
    writeFileSync(join(out, "graph.json"), scrubbedText);
    const count = (kind: string) => scrubbed.nodes.filter((n) => n.kind === kind).length;
    console.log(
      `export: ${scrubbed.nodes.filter(isWorker).length} Workers, ${count("door")} doors, ` +
        `${scrubbed.edges.length} calls; scrub: 0 findings`,
    );
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.main) main();
