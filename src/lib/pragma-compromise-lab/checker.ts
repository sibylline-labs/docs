import { verifyVirtualRepo, verifyVirtualWorkflows } from "@sibylline-labs/pragma/browser";
import { repoFor, type Slot } from "./repo";

export interface Finding {
  /** The Pragma finding slug, or the ast-grep rule id for an `arch-ast-rule-violation`. */
  readonly rule: string;
  readonly message: string;
}

export interface Verdict {
  readonly findings: ReadonlyArray<Finding>;
  readonly ms: number;
}

/** What a checker is asked about: a snippet and where it sits in a repository. */
export interface Subject {
  readonly slot: Slot;
  readonly source: string;
}

/**
 * The seam. The lab asks a checker for findings on a snippet and nothing else, so the page and the
 * scenarios do not know which verifier answers.
 */
export interface StaticChecker {
  check(subject: Subject): ReadonlyArray<Finding>;
}

/** The day the lab treats as "today" when it judges a sunset date, so a verdict never drifts. */
export const AS_OF = "2026-12-01";

const AST_RULE_ID = /\(([a-z-]+)\)$/;

/** Pragma's own browser verifier: the repository checks and the workflow checks, run in memory. */
export const pragmaChecker: StaticChecker = {
  check({ slot, source }) {
    const files = repoFor(slot, source);
    if (slot === "workflow") return verifyVirtualWorkflows(files).map((f) => ({ rule: f.slug, message: f.message }));
    return verifyVirtualRepo(files, { nowMs: Date.parse(AS_OF) }).errors.map((e) => ({
      rule: e.slug === "arch-ast-rule-violation" ? (AST_RULE_ID.exec(e.message)?.[1] ?? e.slug) : e.slug,
      message: e.message,
    }));
  },
};

/** Runs every subject once so the first toggle a visitor makes is not the one that pays for loading the verifier. */
export function warm(checker: StaticChecker, subjects: ReadonlyArray<Subject>): void {
  for (const s of subjects) checker.check(s);
}

export function verdictFor(checker: StaticChecker, subject: Subject): Verdict {
  const t0 = performance.now();
  const findings = checker.check(subject);
  return { findings, ms: performance.now() - t0 };
}
