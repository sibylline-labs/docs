import { RULES, type RuleId } from "./rules";

export interface Finding {
  readonly rule: RuleId;
  readonly message: string;
}

export interface Verdict {
  readonly findings: ReadonlyArray<Finding>;
  readonly ms: number;
}

/**
 * The seam. The lab asks a checker for findings on a snippet and nothing else, so the model rules in
 * `rules.ts` can be replaced by the Pragma browser verifier without touching the page or the scenarios.
 */
export interface StaticChecker {
  check(source: string, rules: ReadonlyArray<RuleId>): ReadonlyArray<Finding>;
}

export const modelChecker: StaticChecker = {
  check(source, rules) {
    const findings: Finding[] = [];
    for (const rule of rules) {
      const message = RULES[rule](source);
      if (message !== undefined) findings.push({ rule, message });
    }
    return findings;
  },
};

export function verdictFor(checker: StaticChecker, source: string, rules: ReadonlyArray<RuleId>): Verdict {
  const t0 = performance.now();
  const findings = checker.check(source, rules);
  return { findings, ms: performance.now() - t0 };
}
