/**
 * Structural, IA, UI-kit, and agent-discovery audit for Sibylline Docs.
 *
 * Usage:
 *   bun scripts/audit-docs.ts           # human-readable metrics + findings
 *   bun scripts/audit-docs.ts --json    # machine-readable JSON snapshot
 *   bun scripts/audit-docs.ts --check   # CI gate: exit 1 if any finding exists
 *
 * Uses only Node built-ins so it runs both inside `scripts/ci.ts` and in
 * build-free `gates-action@v2` workflows before `bun install`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export interface AuditFinding {
  readonly rule: string;
  readonly location: string;
  readonly message: string;
}

export interface CollectionMetrics {
  readonly pages: number;
  readonly words: number;
}

export interface DocsAuditReport {
  readonly ok: boolean;
  readonly metrics: {
    readonly totalPages: number;
    readonly totalWords: number;
    readonly collections: Record<string, CollectionMetrics>;
    readonly nonHeraTiers: Record<string, number>;
    readonly productBlocks: number;
    readonly agentSteps: number;
    readonly exampleOutputs: number;
    readonly llmsOverviewBytes: number;
    readonly llmsOverviewApproxTokens: number;
    readonly buyerStories: number;
  };
  readonly findings: readonly AuditFinding[];
}

interface SidebarNode {
  readonly label?: string;
  readonly link?: string;
  readonly badge?: unknown;
  readonly collapsed?: boolean;
  readonly segment?: string;
  readonly items?: readonly SidebarNode[];
}

interface BuyerStoryEntry {
  readonly id: string;
  readonly pillar: string;
  readonly passCriteria: readonly string[];
  readonly primaryRoutes: readonly string[];
}

interface BuyerStoriesFile {
  readonly schema: string;
  readonly stories: readonly BuyerStoryEntry[];
}

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MAX_SIDEBAR_LABEL_LEN = 24;
const MIN_LLMS_OVERVIEW_BYTES = 8_000;
const MAX_LLMS_OVERVIEW_BYTES = 32_768;

const FORBIDDEN_SIDEBAR_LABEL = /\b(Preview|Beta|WIP|Coming soon)\b|^Why\s+/i;
const INTERNAL_INFRA_LEAK =
  /\b(Durable Objects?|SQLite|ProductCtx|GA_PRODUCTS|PRICED_PRODUCTS|packages\/contracts|WorkerEntrypoint|GatesTenant|SkillsPurgeEntrypoint|tests\/errors-doc\.test\.ts|L1 Shed)\b/g;
const BARE_TIP_HEADING = /^#{2,4}\s+Tip:/m;
const ROADMAP_STATE_PROSE = /\b(coming soon|TBD)\b|\[WIP\]|\(WIP\)/i;

function normalizeRoute(route: string): string {
  const clean = route.split("#")[0]!.split("?")[0]!.trim();
  if (clean === "" || clean === "/") return "/";
  const withLead = clean.startsWith("/") ? clean : `/${clean}`;
  if (/\.[a-z0-9]+$/i.test(withLead)) return withLead;
  return withLead.replace(/\/+$/, "");
}

function walkFiles(dir: string, suffix: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walkFiles(full, suffix));
    else if (entry.endsWith(suffix)) out.push(full);
  }
  return out.sort();
}

function collectLiveRoutes(rootDir: string): Set<string> {
  const routes = new Set<string>([
    "/api",
    "/mandate-api",
    "/llms-overview.txt",
    "/llms.txt",
    "/llms-full.txt",
    "/setup.md",
  ]);
  const collections: ReadonlyArray<{ dir: string; prefix: string }> = [
    { dir: join(rootDir, "src/content/docs"), prefix: "" },
    { dir: join(rootDir, "src/content/mandate"), prefix: "/mandate" },
    { dir: join(rootDir, "src/content/pragma"), prefix: "/pragma" },
    { dir: join(rootDir, "src/content/hera"), prefix: "/hera" },
  ];
  for (const { dir, prefix } of collections) {
    for (const file of walkFiles(dir, ".mdx")) {
      const rel = file.slice(dir.length).replace(/(\/index)?\.mdx$/, "");
      routes.add(normalizeRoute(`${prefix}${rel}` || "/"));
    }
  }
  for (const astroPage of [
    "mandate/playground.astro",
    "mandate/attack-lab.astro",
    "pragma/compromise-lab.astro",
    "pragma/olympus-graph.astro",
  ]) {
    if (existsSync(join(rootDir, "src/pages", astroPage))) {
      routes.add(normalizeRoute(`/${astroPage.replace(/\.astro$/, "")}`));
    }
  }
  return routes;
}

function stripCodeFences(body: string): string {
  return body.replace(/```[\s\S]*?```/g, "");
}

function stripInlineCode(text: string): string {
  return text.replace(/`[^`\n]+`/g, "");
}

function countWords(text: string): number {
  const stripped = text.replace(/```[\s\S]*?```/g, " ").replace(/<[^>]+>/g, " ");
  const matches = stripped.match(/\b[\w'-]+\b/g);
  return matches ? matches.length : 0;
}

function classifyPageTier(collection: string, relToCollection: string): string {
  const normalized = relToCollection.replaceAll("\\", "/");
  if (normalized === "index.mdx" || normalized.endsWith("/index.mdx")) return "overview";
  if (normalized === "quickstart.mdx" || normalized.endsWith("/quickstart.mdx")) return "quickstart";
  if (normalized.startsWith("guides/") || normalized.includes("/guides/")) return "guide";
  if (normalized === "concepts/origin-story.mdx" || normalized.endsWith("/concepts/origin-story.mdx")) {
    return "origin-story";
  }
  if (normalized === "concepts/known-limitations.mdx" || normalized.endsWith("/concepts/known-limitations.mdx")) {
    return "known-limitations";
  }
  if (normalized.startsWith("concepts/") || normalized.includes("/concepts/")) return "concept";
  if (normalized.startsWith("reference/") || normalized.includes("/reference/")) return "reference";
  if (collection === "docs" && (normalized.startsWith("security/") || normalized.startsWith("platform/"))) {
    return "security-platform";
  }
  return "other";
}

function extractFrontmatter(raw: string): { fm: string | null; body: string; title: string; description: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { fm: null, body: raw, title: "", description: "" };
  const fm = match[1]!;
  const body = match[2]!;
  const readField = (name: string): string => {
    const field = fm.match(new RegExp(`^${name}:\\s*(.*)$`, "m"));
    if (!field) return "";
    const val = field[1]!.trim();
    if (val === ">" || val === "|") {
      const idx = fm.indexOf(field[0]) + field[0].length;
      const tail = fm.slice(idx).match(/^\r?\n([ \t]+.+(?:\r?\n[ \t]+.+)*)/);
      return tail ? tail[1]!.replace(/\r?\n[ \t]+/g, " ").trim() : "";
    }
    return val.replace(/^["']|["']$/g, "").trim();
  };
  return { fm, body, title: readField("title"), description: readField("description") };
}

function checkProductBlockGrammar(
  block: SidebarNode,
  guidePrefix: string,
  findings: AuditFinding[],
): void {
  const name = block.label ?? "<unnamed>";
  const items = block.items ?? [];
  if (items.length < 7) {
    findings.push({
      rule: "ia-product-block-slots",
      location: `src/sidebar.ts (${name})`,
      message: `Product block must have Overview, Quickstart, >=3 guides, Concepts, and Reference (found ${items.length} entries).`,
    });
    return;
  }
  if (items[0]?.label !== "Overview" || !items[0]?.link) {
    findings.push({
      rule: "ia-product-block-slots",
      location: `src/sidebar.ts (${name})`,
      message: `Slot 1 must be an "Overview" link (got "${items[0]?.label ?? ""}").`,
    });
  }
  if (items[1]?.label !== "Quickstart" || !items[1]?.link) {
    findings.push({
      rule: "ia-product-block-slots",
      location: `src/sidebar.ts (${name})`,
      message: `Slot 2 must be a "Quickstart" link (got "${items[1]?.label ?? ""}").`,
    });
  }
  const guides = items.filter((item) => typeof item.link === "string" && item.link.startsWith(guidePrefix));
  if (guides.length < 3) {
    findings.push({
      rule: "ia-product-block-guides",
      location: `src/sidebar.ts (${name})`,
      message: `Product block must list at least 3 champion guides under "${guidePrefix}" (found ${guides.length}).`,
    });
  }
  const concepts = items.find((item) => item.label === "Concepts" && Array.isArray(item.items));
  if (!concepts || !concepts.items || concepts.items.length < 2) {
    findings.push({
      rule: "ia-product-block-concepts",
      location: `src/sidebar.ts (${name})`,
      message: `Product block must include a "Concepts" group starting with "Origin Story" and ending with "Known limitations".`,
    });
  } else {
    const first = concepts.items[0];
    const last = concepts.items[concepts.items.length - 1];
    if (first?.label !== "Origin Story" || !first.link?.endsWith("/concepts/origin-story")) {
      findings.push({
        rule: "ia-origin-story-first",
        location: `src/sidebar.ts (${name} → Concepts)`,
        message: `First concept entry must be "Origin Story" linking to ".../concepts/origin-story" (got "${first?.label ?? ""}" -> "${first?.link ?? ""}").`,
      });
    }
    if (last?.label !== "Known limitations" || !last.link?.endsWith("/concepts/known-limitations")) {
      findings.push({
        rule: "ia-known-limitations-last",
        location: `src/sidebar.ts (${name} → Concepts)`,
        message: `Last concept entry must be "Known limitations" linking to ".../concepts/known-limitations" (got "${last?.label ?? ""}" -> "${last?.link ?? ""}").`,
      });
    }
  }
  const reference = items.find((item) => item.label === "Reference" && Array.isArray(item.items));
  if (!reference || !reference.items || reference.items.length < 1) {
    findings.push({
      rule: "ia-product-block-reference",
      location: `src/sidebar.ts (${name})`,
      message: `Product block must include a non-empty "Reference" group.`,
    });
  }
}

async function importLocalModule<T>(filePath: string, bustCache: boolean): Promise<T> {
  const url = pathToFileURL(filePath).href + (bustCache ? `?t=${Date.now()}-${Math.random()}` : "");
  return (await import(url)) as T;
}

async function checkSidebar(
  rootDir: string,
  liveRoutes: Set<string>,
  bustCache: boolean,
  findings: AuditFinding[],
): Promise<number> {
  const sidebarPath = join(rootDir, "src/sidebar.ts");
  if (!existsSync(sidebarPath)) {
    findings.push({ rule: "sidebar-missing", location: "src/sidebar.ts", message: "Missing src/sidebar.ts." });
    return 0;
  }
  const mod = await importLocalModule<{ sidebarItems?: SidebarNode[]; PRODUCT_BLOCKS?: SidebarNode[] }>(
    sidebarPath,
    bustCache,
  );
  const allItems = mod.sidebarItems ?? [];
  const productBlocks = mod.PRODUCT_BLOCKS ?? [];

  const walk = (nodes: readonly SidebarNode[], trail: readonly string[]): void => {
    for (const node of nodes) {
      const label = node.label ?? "";
      const loc = `src/sidebar.ts (${[...trail, label || "<unnamed>"].join(" › ")})`;
      if (node.badge !== undefined) {
        findings.push({
          rule: "sidebar-badge",
          location: loc,
          message: `Sidebar items must be badge-free; place Preview/status badges on the page or card instead.`,
        });
      }
      if (label.length > MAX_SIDEBAR_LABEL_LEN) {
        findings.push({
          rule: "sidebar-label-length",
          location: loc,
          message: `Sidebar label "${label}" is ${label.length} chars (max ${MAX_SIDEBAR_LABEL_LEN} to keep rows single-line).`,
        });
      }
      if (FORBIDDEN_SIDEBAR_LABEL.test(label)) {
        findings.push({
          rule: "sidebar-forbidden-label",
          location: loc,
          message: `Sidebar label "${label}" must not carry Preview/Beta/WIP markers or "Why ..." pitch framing.`,
        });
      }
      if (typeof node.link === "string" && !/^https?:\/\//.test(node.link)) {
        const target = normalizeRoute(node.link);
        if (!liveRoutes.has(target)) {
          findings.push({
            rule: "sidebar-dead-link",
            location: loc,
            message: `Sidebar link "${node.link}" does not resolve to any live route.`,
          });
        }
      }
      if (node.items) walk(node.items, [...trail, label]);
    }
  };
  walk(allItems, []);

  for (const block of productBlocks) {
    checkProductBlockGrammar(block, "/guides/", findings);
  }
  for (const node of allItems) {
    if (node.segment === "/mandate") checkProductBlockGrammar(node, "/mandate/guides/", findings);
    if (node.segment === "/pragma") checkProductBlockGrammar(node, "/pragma/guides/", findings);
  }
  return productBlocks.length;
}

function checkContent(
  rootDir: string,
  findings: AuditFinding[],
): {
  totalPages: number;
  totalWords: number;
  collections: Record<string, CollectionMetrics>;
  nonHeraTiers: Record<string, number>;
  agentSteps: number;
  exampleOutputs: number;
} {
  const collections: Record<string, CollectionMetrics> = {};
  const nonHeraTiers: Record<string, number> = {};
  let totalPages = 0;
  let totalWords = 0;
  let agentSteps = 0;
  let exampleOutputs = 0;

  for (const col of ["docs", "mandate", "pragma", "hera"]) {
    const colDir = join(rootDir, "src/content", col);
    const files = walkFiles(colDir, ".mdx");
    let colWords = 0;
    const enforceEditorial = col !== "hera";

    for (const fullPath of files) {
      const raw = readFileSync(fullPath, "utf8");
      const rel = relative(rootDir, fullPath);
      const relToCol = relative(colDir, fullPath);
      const { fm, body, title, description } = extractFrontmatter(raw);
      const words = countWords(body);
      colWords += words;

      if (!enforceEditorial) continue;

      const tier = classifyPageTier(col, relToCol);
      nonHeraTiers[tier] = (nonHeraTiers[tier] ?? 0) + 1;
      agentSteps += (body.match(/<Step\b[^>]*\bagent\b/g) ?? []).length;
      exampleOutputs += (body.match(/title="Example output"/g) ?? []).length;

      if (fm === null) {
        findings.push({ rule: "missing-frontmatter", location: rel, message: "MDX page is missing YAML frontmatter." });
      }
      if (!title) {
        findings.push({ rule: "missing-title", location: rel, message: "Frontmatter must declare a non-empty `title`." });
      } else if (/^Why\s+/i.test(title)) {
        findings.push({
          rule: "why-page",
          location: rel,
          message: `Title "${title}" uses pitch framing; use "Origin Story" instead.`,
        });
      }
      if (/(^|\/)why-[^/]+\.mdx$/i.test(relToCol)) {
        findings.push({
          rule: "why-page",
          location: rel,
          message: `Filename "${relToCol}" uses "why-*" naming; use "origin-story.mdx" instead.`,
        });
      }
      if (!description) {
        findings.push({
          rule: "missing-description",
          location: rel,
          message: "Frontmatter must declare a non-empty outcome-driven `description`.",
        });
      } else if (/^Covers\b/i.test(description)) {
        findings.push({
          rule: "covers-description",
          location: rel,
          message: `Description "${description}" starts with "Covers"; state the buyer outcome and why instead.`,
        });
      }

      const prose = stripCodeFences(body);
      if (/^#\s+/m.test(prose)) {
        findings.push({
          rule: "duplicate-h1",
          location: rel,
          message: "Body contains a top-level `# ` heading; the H1 is already rendered from frontmatter `title`.",
        });
      }
      if (BARE_TIP_HEADING.test(prose)) {
        findings.push({
          rule: "bare-tip-heading",
          location: rel,
          message: "Use `<Aside type=\"tip\">` instead of a bare `## Tip:` heading.",
        });
      }
      const proseNoInlineCode = stripInlineCode(prose);
      const stateHit = proseNoInlineCode.match(ROADMAP_STATE_PROSE);
      if (stateHit) {
        findings.push({
          rule: "roadmap-state-prose",
          location: rel,
          message: `Found roadmap/placeholder state text "${stateHit[0]}"; document how the product works today.`,
        });
      }
      INTERNAL_INFRA_LEAK.lastIndex = 0;
      const leaks = [...new Set([...`${description}\n${prose}`.matchAll(INTERNAL_INFRA_LEAK)].map((m) => m[0]))];
      if (leaks.length > 0) {
        findings.push({
          rule: "internal-infra-leak",
          location: rel,
          message: `Buyer-facing prose exposes internal architecture terms: ${leaks.join(", ")}.`,
        });
      }
    }

    collections[col] = { pages: files.length, words: colWords };
    totalPages += files.length;
    totalWords += colWords;
  }

  return { totalPages, totalWords, collections, nonHeraTiers, agentSteps, exampleOutputs };
}

function checkUiKit(rootDir: string, findings: AuditFinding[]): void {
  const globalsPath = join(rootDir, "src/styles/globals.css");
  if (existsSync(globalsPath)) {
    const css = readFileSync(globalsPath, "utf8");
    if (!css.includes('@import "@sibylline-labs/ui/tokens.css"')) {
      findings.push({
        rule: "ui-kit-tokens-import",
        location: "src/styles/globals.css",
        message: 'globals.css must import "@sibylline-labs/ui/tokens.css".',
      });
    }
    if (!css.includes("@sibylline-labs/ui/dist/components")) {
      findings.push({
        rule: "ui-kit-source-scan",
        location: "src/styles/globals.css",
        message: "globals.css must register `@source` for `@sibylline-labs/ui/dist/components`.",
      });
    }
  }

  const cardAdapterPath = join(rootDir, "src/components/ui/card/UiCardAdapter.tsx");
  if (!existsSync(cardAdapterPath) || !readFileSync(cardAdapterPath, "utf8").includes("@sibylline-labs/ui")) {
    findings.push({
      rule: "ui-kit-card-adapter",
      location: "src/components/ui/card/UiCardAdapter.tsx",
      message: "UiCardAdapter.tsx must compose `@sibylline-labs/ui` Card primitives.",
    });
  }

  for (const rel of ["src/components/ui/badge/Badge.astro", "src/components/ui/button/variants.ts"]) {
    const full = join(rootDir, rel);
    if (existsSync(full) && readFileSync(full, "utf8").includes("rounded-full")) {
      findings.push({
        rule: "ui-kit-no-pills",
        location: rel,
        message: "Buttons and badges must not use `rounded-full` pill styling.",
      });
    }
  }

  const pkgPath = join(rootDir, "package.json");
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    if (pkg.dependencies?.agentation || pkg.devDependencies?.agentation) {
      findings.push({
        rule: "dev-review-toolbar-committed",
        location: "package.json",
        message: "Remove dev-only `agentation` visual review dependency before committing.",
      });
    }
  }
}

async function checkDiscoveryAndEval(
  rootDir: string,
  liveRoutes: Set<string>,
  bustCache: boolean,
  findings: AuditFinding[],
): Promise<{ llmsOverviewBytes: number; buyerStories: number }> {
  let llmsOverviewBytes = 0;
  const llmsContentPath = join(rootDir, "src/lib/llms-content.ts");
  if (!existsSync(llmsContentPath)) {
    findings.push({
      rule: "llms-content-missing",
      location: "src/lib/llms-content.ts",
      message: "Missing src/lib/llms-content.ts exporting LLMS_OVERVIEW and LLMS_CURATED_HEADER.",
    });
  } else {
    const { LLMS_OVERVIEW = "", LLMS_CURATED_HEADER = "" } = await importLocalModule<{
      LLMS_OVERVIEW?: string;
      LLMS_CURATED_HEADER?: string;
    }>(llmsContentPath, bustCache);
    llmsOverviewBytes = Buffer.byteLength(LLMS_OVERVIEW, "utf8");

    if (llmsOverviewBytes < MIN_LLMS_OVERVIEW_BYTES || llmsOverviewBytes > MAX_LLMS_OVERVIEW_BYTES) {
      findings.push({
        rule: "llms-overview-budget",
        location: "src/lib/llms-content.ts",
        message: `LLMS_OVERVIEW is ${llmsOverviewBytes} bytes (must stay within ${MIN_LLMS_OVERVIEW_BYTES}–${MAX_LLMS_OVERVIEW_BYTES} bytes for single-fetch chat UIs).`,
      });
    }

    INTERNAL_INFRA_LEAK.lastIndex = 0;
    const leaks = [...new Set([...LLMS_OVERVIEW.matchAll(INTERNAL_INFRA_LEAK)].map((m) => m[0]))];
    if (leaks.length > 0) {
      findings.push({
        rule: "internal-infra-leak",
        location: "src/lib/llms-content.ts",
        message: `LLMS_OVERVIEW exposes internal architecture terms: ${leaks.join(", ")}.`,
      });
    }

    const overviewIdx = LLMS_CURATED_HEADER.indexOf("llms-overview.txt");
    const fullIdx = LLMS_CURATED_HEADER.indexOf("llms-full.txt");
    if (overviewIdx === -1 || (fullIdx !== -1 && overviewIdx > fullIdx)) {
      findings.push({
        rule: "llms-header-order",
        location: "src/lib/llms-content.ts",
        message: "LLMS_CURATED_HEADER must direct evaluators to `llms-overview.txt` before `llms-full.txt`.",
      });
    }

    const urlRe = /https:\/\/docs\.sibylline\.group(\/[^\s)`",']*)/g;
    for (const [label, text] of [
      ["LLMS_OVERVIEW", LLMS_OVERVIEW],
      ["LLMS_CURATED_HEADER", LLMS_CURATED_HEADER],
    ] as const) {
      for (const match of text.matchAll(urlRe)) {
        const rawPath = match[1]!.replace(/[.,;:]+$/, "");
        if (rawPath.endsWith("/index.md")) continue;
        const route = normalizeRoute(rawPath);
        if (!liveRoutes.has(route)) {
          findings.push({
            rule: "llms-dead-link",
            location: `src/lib/llms-content.ts (${label})`,
            message: `Link "https://docs.sibylline.group${rawPath}" does not resolve to any live route.`,
          });
        }
      }
    }
  }

  let buyerStories = 0;
  const evalPath = join(rootDir, "eval/buyer-stories.json");
  if (!existsSync(evalPath)) {
    findings.push({
      rule: "eval-manifest-missing",
      location: "eval/buyer-stories.json",
      message: "Missing canonical buyer-story evaluation manifest eval/buyer-stories.json.",
    });
  } else {
    const parsed = JSON.parse(readFileSync(evalPath, "utf8")) as BuyerStoriesFile;
    if (parsed.schema !== "docs-buyer-stories@1" || !Array.isArray(parsed.stories) || parsed.stories.length === 0) {
      findings.push({
        rule: "eval-manifest-schema",
        location: "eval/buyer-stories.json",
        message: 'eval/buyer-stories.json must use schema "docs-buyer-stories@1" with a non-empty stories array.',
      });
    } else {
      buyerStories = parsed.stories.length;
      const seen = new Set<string>();
      for (const story of parsed.stories) {
        if (seen.has(story.id)) {
          findings.push({
            rule: "eval-duplicate-story",
            location: `eval/buyer-stories.json (${story.id})`,
            message: `Duplicate buyer story ID "${story.id}".`,
          });
        }
        seen.add(story.id);
        if (!Array.isArray(story.passCriteria) || story.passCriteria.length === 0) {
          findings.push({
            rule: "eval-missing-criteria",
            location: `eval/buyer-stories.json (${story.id})`,
            message: `Story "${story.id}" must define non-empty passCriteria.`,
          });
        }
        if (!Array.isArray(story.primaryRoutes) || story.primaryRoutes.length === 0) {
          findings.push({
            rule: "eval-missing-routes",
            location: `eval/buyer-stories.json (${story.id})`,
            message: `Story "${story.id}" must define at least one primaryRoute.`,
          });
          continue;
        }
        for (const route of story.primaryRoutes) {
          if (!liveRoutes.has(normalizeRoute(route))) {
            findings.push({
              rule: "eval-dead-route",
              location: `eval/buyer-stories.json (${story.id})`,
              message: `primaryRoute "${route}" does not resolve to any live route.`,
            });
          }
        }
      }
    }
  }

  return { llmsOverviewBytes, buyerStories };
}

export async function auditDocs(rootDir: string = DEFAULT_ROOT): Promise<DocsAuditReport> {
  const bustCache = rootDir !== DEFAULT_ROOT;
  const findings: AuditFinding[] = [];
  const liveRoutes = collectLiveRoutes(rootDir);

  const productBlocks = await checkSidebar(rootDir, liveRoutes, bustCache, findings);
  const content = checkContent(rootDir, findings);
  checkUiKit(rootDir, findings);
  const discovery = await checkDiscoveryAndEval(rootDir, liveRoutes, bustCache, findings);

  return {
    ok: findings.length === 0,
    metrics: {
      totalPages: content.totalPages,
      totalWords: content.totalWords,
      collections: content.collections,
      nonHeraTiers: content.nonHeraTiers,
      productBlocks,
      agentSteps: content.agentSteps,
      exampleOutputs: content.exampleOutputs,
      llmsOverviewBytes: discovery.llmsOverviewBytes,
      llmsOverviewApproxTokens: Math.round(discovery.llmsOverviewBytes / 4),
      buyerStories: discovery.buyerStories,
    },
    findings,
  };
}

function formatReport(report: DocsAuditReport): string {
  const { metrics, findings } = report;
  const lines: string[] = [
    `audit-docs: ${report.ok ? "ok (0 findings)" : `FAILED (${findings.length} finding(s))`}`,
    `  corpus: ${metrics.totalPages} pages · ${metrics.totalWords.toLocaleString("en-US")} words`,
    `  collections: ${Object.entries(metrics.collections)
      .map(([k, v]) => `${k}=${v.pages} (${v.words.toLocaleString("en-US")}w)`)
      .join(", ")}`,
    `  non-hera tiers: ${Object.entries(metrics.nonHeraTiers)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(", ")}`,
    `  structure: ${metrics.productBlocks} product blocks · ${metrics.agentSteps} <Step agent> · ${metrics.exampleOutputs} Example outputs`,
    `  discovery: llms-overview.txt=${metrics.llmsOverviewBytes.toLocaleString("en-US")} B (~${metrics.llmsOverviewApproxTokens.toLocaleString("en-US")} tok) · ${metrics.buyerStories} buyer stories`,
  ];
  for (const f of findings) {
    lines.push(`  - [${f.rule}] ${f.location} — ${f.message}`);
  }
  return lines.join("\n");
}

if (import.meta.main) {
  const args = new Set(process.argv.slice(2));
  const report = await auditDocs();
  if (args.has("--json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatReport(report));
  }
  if (args.has("--check") && !report.ok) {
    process.exit(1);
  }
}
