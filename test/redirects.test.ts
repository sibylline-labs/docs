import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REDIRECTS_PATH = join(ROOT, "public", "_redirects");
const MAX_STATIC_RULES = 2000;

interface RedirectRule {
  readonly line: number;
  readonly source: string;
  readonly destination: string;
  readonly status: string;
}

function parseRedirects(raw: string): RedirectRule[] {
  const rules: RedirectRule[] = [];
  raw.split(/\r?\n/).forEach((text, index) => {
    const trimmed = text.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const parts = trimmed.split(/\s+/);
    if (parts.length !== 3) {
      throw new Error(`_redirects:${index + 1}: expected "<source> <destination> 301", got "${trimmed}"`);
    }
    const [source, destination, status] = parts as [string, string, string];
    rules.push({ line: index + 1, source, destination, status });
  });
  return rules;
}

function walkMdx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkMdx(full));
    else if (entry.endsWith(".mdx")) out.push(full);
  }
  return out;
}

function collectLiveRoutes(): Set<string> {
  const routes = new Set<string>(["/api/", "/mandate-api/"]);
  const collections: Array<{ dir: string; prefix: string }> = [
    { dir: join(ROOT, "src/content/docs"), prefix: "" },
    { dir: join(ROOT, "src/content/mandate"), prefix: "/mandate" },
    { dir: join(ROOT, "src/content/pragma"), prefix: "/pragma" },
    { dir: join(ROOT, "src/content/hera"), prefix: "/hera" },
  ];
  for (const { dir, prefix } of collections) {
    for (const file of walkMdx(dir)) {
      const rel = file.slice(dir.length).replace(/(\/index)?\.mdx$/, "");
      const path = `${prefix}${rel}`;
      routes.add(path ? `${path}/` : "/");
    }
  }
  for (const page of [
    "mandate/playground.astro",
    "mandate/attack-lab.astro",
    "pragma/compromise-lab.astro",
    "pragma/olympus-graph.astro",
  ]) {
    if (statSync(join(ROOT, "src/pages", page)).isFile()) {
      routes.add(`/${page.replace(/\.astro$/, "")}/`);
    }
  }
  return routes;
}

const normalizeWithSlash = (path: string): string => (path.endsWith("/") ? path : `${path}/`);

const CRITICAL_LEGACY_PATHS: readonly string[] = [
  "/pragma/pragmas",
  "/pragma/boundaries",
  "/pragma/graph-and-dash",
  "/pragma/cli-and-errors",
  "/pragma/agent-skill",
  "/mandate/executor-and-mcp",
  "/mandate/http-edge",
  "/mandate/narrows-lattice",
  "/mandate/errors",
  "/mandate/mandate-pay",
  "/mandate/security",
  "/mandate/openapi",
  "/mandate/tiers",
  "/architecture",
  "/rfcs",
  "/platform",
  "/demeter",
  "/teleport",
  "/plutus",
  "/horsemen",
];

describe("public/_redirects", () => {
  // admits: boundary-io: Cloudflare Workers Static Assets silently drops rules past 2,000, ignores duplicate sources, and serves 404/looping 301s for bad targets; no typechecker or Astro check validates _redirects.
  test("has valid 301 rules with no duplicates, loops, chains, external hosts, or live-route shadows", () => {
    const rules = parseRedirects(readFileSync(REDIRECTS_PATH, "utf8"));
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.length).toBeLessThanOrEqual(MAX_STATIC_RULES);

    const liveRoutes = collectLiveRoutes();
    const sources = new Set<string>();

    for (const rule of rules) {
      expect(rule.source.startsWith("/")).toBe(true);
      expect(rule.source.startsWith("//")).toBe(false);
      expect(rule.destination.startsWith("/")).toBe(true);
      expect(rule.destination.startsWith("//")).toBe(false);
      expect(rule.status).toBe("301");
      expect(rule.source).not.toBe(rule.destination);
      expect(normalizeWithSlash(rule.source)).not.toBe(normalizeWithSlash(rule.destination));
      expect(sources.has(rule.source)).toBe(false);
      expect(liveRoutes.has(normalizeWithSlash(rule.source))).toBe(false);
      expect(liveRoutes.has(rule.destination)).toBe(true);
      sources.add(rule.source);
    }

    for (const rule of rules) {
      expect(sources.has(rule.destination)).toBe(false);
    }
  });

  // admits: boundary-io: external links in published repos depend on exact slashless and trailing-slash legacy paths resolving with 301.
  test("covers all critical legacy URLs in both slashless and trailing-slash forms", () => {
    const rules = parseRedirects(readFileSync(REDIRECTS_PATH, "utf8"));
    const bySource = new Map(rules.map((r) => [r.source, r.destination]));

    for (const legacy of CRITICAL_LEGACY_PATHS) {
      expect(bySource.has(legacy)).toBe(true);
      expect(bySource.has(`${legacy}/`)).toBe(true);
      expect(bySource.get(legacy)).toBe(bySource.get(`${legacy}/`));
    }
    expect(bySource.get("/mandate/openapi")).toBe("/mandate-api/");
  });
});
