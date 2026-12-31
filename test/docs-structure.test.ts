import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditDocs } from "../scripts/audit-docs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");

function writeFixtureFile(root: string, rel: string, content: string): void {
  const full = join(root, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}

describe("Docs structural process gate", () => {
  // admits: boundary-io: sidebar grammar, non-Hera infra-leak bans, UI-kit token wiring, /llms-overview.txt budget, and eval route coverage span non-typechecked MDX/JSON/CSS files that Astro and TypeScript do not validate.
  test("repository passes auditDocs with zero structural findings", async () => {
    const report = await auditDocs(REPO);
    expect(report.findings).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.metrics.productBlocks).toBeGreaterThanOrEqual(8);
    expect(report.metrics.buyerStories).toBe(21);
    expect(report.metrics.llmsOverviewBytes).toBeGreaterThanOrEqual(8_000);
    expect(report.metrics.llmsOverviewBytes).toBeLessThanOrEqual(32_768);
  });

  // admits: boundary-io: `.github/workflows/gates.yml` runs `scripts/audit-docs.ts --check` via gates-action@v2 before `bun install`, so any accidental node_modules runtime import would fail CI only in the gates workflow.
  test("scripts/audit-docs.ts runs cleanly without node_modules", () => {
    const root = mkdtempSync(join(tmpdir(), "docs-audit-cleanroom-"));
    try {
      for (const rel of ["scripts/audit-docs.ts", "src/sidebar.ts", "src/lib/llms-content.ts", "src/styles/globals.css", "src/components/ui/card/UiCardAdapter.tsx", "src/components/ui/badge/Badge.astro", "src/components/ui/button/variants.ts", "package.json", "eval/buyer-stories.json"]) {
        cpSync(join(REPO, rel), join(root, rel), { recursive: true });
      }
      cpSync(join(REPO, "src/content"), join(root, "src/content"), { recursive: true });
      cpSync(join(REPO, "src/pages"), join(root, "src/pages"), { recursive: true });

      const proc = spawnSync(process.execPath, ["scripts/audit-docs.ts", "--check"], {
        cwd: root,
        encoding: "utf8",
      });
      expect(proc.status).toBe(0);
      expect(proc.stdout).toContain("audit-docs: ok (0 findings)");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  // admits: algorithmic: verifies each structural rule rejects its exact violation class and never goes silently vacuous on regex or grammar edits.
  test("flags planted IA, editorial, internal-leak, UI-kit, discovery, and eval violations", async () => {
    const root = mkdtempSync(join(tmpdir(), "docs-audit-planted-"));
    try {
      writeFixtureFile(
        root,
        "src/sidebar.ts",
        `export const PRODUCT_BLOCKS = [
  {
    label: "Demo Preview",
    badge: { text: "Preview" },
    collapsed: true,
    items: [
      { label: "Overview", link: "/demo" },
      { label: "Quickstart", link: "/demo/quickstart" },
      { label: "A very long sidebar label that definitely wraps", link: "/guides/one" },
      { label: "Concepts", collapsed: true, items: [{ label: "Why Demo", link: "/demo/concepts/why-demo" }] },
      { label: "Reference", collapsed: true, items: [{ label: "Dead", link: "/demo/missing" }] },
    ],
  },
  {
    label: "Order Check",
    collapsed: true,
    items: [
      { label: "Overview", link: "/demo" },
      { label: "Quickstart", link: "/demo/quickstart" },
      { label: "Guide 1", link: "/guides/one" },
      { label: "Guide 2", link: "/guides/one" },
      { label: "Extra", link: "/demo" },
      {
        label: "Concepts",
        collapsed: true,
        items: [
          { label: "Mental model", link: "/demo" },
          { label: "Details", link: "/demo" },
        ],
      },
      { label: "Reference", collapsed: true, items: [{ label: "CLI", link: "/demo" }] },
    ],
  },
];
export const sidebarItems = [...PRODUCT_BLOCKS];
`,
      );
      writeFixtureFile(
        root,
        "src/content/docs/demo/index.mdx",
        `---
title: Why Demo
description: Covers internal Durable Object state via ProductCtx.
---

# Repeated H1

## Tip: Do not use bare headings

This feature is coming soon.
`,
      );
      writeFixtureFile(
        root,
        "src/content/docs/demo/quickstart.mdx",
        `---
title: Quickstart
---
No description here.
`,
      );
      writeFixtureFile(
        root,
        "src/content/docs/guides/one.mdx",
        `---
title: Guide One
description: Ship fast without breaking invariants.
---
Valid guide body.
`,
      );
      writeFixtureFile(
        root,
        "src/content/docs/demo/concepts/why-demo.mdx",
        `---
title: Why Demo
description: Learn why Demo exists.
---
Body.
`,
      );
      writeFixtureFile(
        root,
        "src/content/hera/durable-objects.mdx",
        `---
title: Durable Objects
description: Hera SDK docs are exempt from non-Hera Durable Object / SQLite bans.
---
Hera builds on Durable Object SQLite storage.
`,
      );
      writeFixtureFile(root, "src/styles/globals.css", `@import "tailwindcss";\n`);
      writeFixtureFile(root, "src/components/ui/card/UiCardAdapter.tsx", `export const Card = () => null;\n`);
      writeFixtureFile(root, "src/components/ui/badge/Badge.astro", `<span class="rounded-full">x</span>\n`);
      writeFixtureFile(root, "src/components/ui/button/variants.ts", `export const x = "rounded-full";\n`);
      writeFixtureFile(root, "package.json", JSON.stringify({ devDependencies: { agentation: "2.0.0" } }));
      writeFixtureFile(
        root,
        "src/lib/llms-content.ts",
        `export const LLMS_CURATED_HEADER = "See https://docs.sibylline.group/llms-full.txt first and https://docs.sibylline.group/ghost-link";
export const LLMS_OVERVIEW = "Short overview leaking ProductCtx and https://docs.sibylline.group/not-real";
`,
      );
      writeFixtureFile(
        root,
        "eval/buyer-stories.json",
        JSON.stringify({
          schema: "docs-buyer-stories@1",
          stories: [
            { id: "DOCS-US-1", pillar: "Demo", passCriteria: ["ok"], primaryRoutes: ["/missing-route"] },
            { id: "DOCS-US-1", pillar: "Demo", passCriteria: [], primaryRoutes: ["/demo"] },
          ],
        }),
      );

      const report = await auditDocs(root);
      const rules = new Set(report.findings.map((f) => f.rule));
      expect(report.ok).toBe(false);
      for (const expectedRule of [
        "sidebar-badge",
        "sidebar-label-length",
        "sidebar-forbidden-label",
        "sidebar-dead-link",
        "ia-product-block-slots",
        "ia-product-block-guides",
        "ia-origin-story-first",
        "ia-known-limitations-last",
        "why-page",
        "covers-description",
        "missing-description",
        "duplicate-h1",
        "bare-tip-heading",
        "roadmap-state-prose",
        "internal-infra-leak",
        "ui-kit-tokens-import",
        "ui-kit-source-scan",
        "ui-kit-card-adapter",
        "ui-kit-no-pills",
        "dev-review-toolbar-committed",
        "llms-overview-budget",
        "llms-header-order",
        "llms-dead-link",
        "eval-dead-route",
        "eval-duplicate-story",
        "eval-missing-criteria",
      ]) {
        expect(rules.has(expectedRule)).toBe(true);
      }
      // Hera collection remains exempt from non-Hera Durable Object / SQLite bans.
      expect(report.findings.some((f) => f.location.includes("src/content/hera/"))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
