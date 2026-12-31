/** How `eris` runs this repo. `eris` reads it as text, so every value is a literal. Architecture is in `pragma.ts`. */
export default {
  kind: "root",
  service: "docs",
  repo: { github: "docs", conventions: { commit_subject_key: "none" } },
  discover: { language: "typescript", paths: ["src", "scripts"] },
  ci: {
    local: {
      command: "bun scripts/ci.ts",
      gates: {
        scrub: "bun scripts/ci.ts --only scrub",
        "audit-docs": "bun scripts/ci.ts --only audit-docs",
        "check-cli": "bun scripts/ci.ts --only check-cli",
        test: { run: "bun scripts/ci.ts --only test", failures: "^\\(fail\\) (.+?)(?: \\[[\\d.]+m?s\\])?$" },
        typecheck: "bun scripts/ci.ts --only typecheck",
        "ast-grep": "bun scripts/ci.ts --only ast-grep",
        "pragma-lint": "bun scripts/ci.ts --only pragma-lint",
        build: "bun scripts/ci.ts --only build",
        "check-nimbus": "bun scripts/ci.ts --only build,check-nimbus",
        "scrub-dist": "bun scripts/ci.ts --only build,scrub-dist",
      },
    },
  },
};
