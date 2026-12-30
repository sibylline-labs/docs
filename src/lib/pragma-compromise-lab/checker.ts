import { verifyVirtualRepo, verifyVirtualWorkflows, type VirtualRepo } from "@sibylline-labs/pragma/browser";
import type { Scenario } from "./scenarios";

/** Sunset dates are judged on this day, so a verdict never depends on when the visitor opens the page. */
export const AS_OF = "2026-12-29";

export interface Finding {
  /** The Pragma finding slug, or the ast-grep rule id for an `arch-ast-rule-violation`. */
  readonly rule: string;
  readonly file: string;
  readonly line: number;
  readonly message: string;
  readonly fix: string;
}

export interface Verdict {
  readonly findings: readonly Finding[];
  /** Properties Pragma cannot prove from source and asks a simulation test to prove. */
  readonly owed: readonly string[];
  readonly ms: number;
}

/** Pragma's own browser verifier: the repository checks and the workflow checks, run in memory. Warnings count too. */
export function check(files: VirtualRepo): Verdict {
  const t0 = performance.now();
  const repo = verifyVirtualRepo(files, { nowMs: Date.parse(AS_OF) });
  const findings: Finding[] = [
    ...repo.findings.map((f) => ({ ...f, rule: f.slug === "arch-ast-rule-violation" ? f.symbol : f.slug })),
    ...verifyVirtualWorkflows(files).map((f) => ({ ...f, rule: f.slug })),
  ].map(({ rule, file, line, message, fix }) => ({ rule, file, line, message, fix }));
  return { findings, owed: repo.obligations.map((o) => `${o.kind} for ${o.subject}`), ms: performance.now() - t0 };
}

/** The one file that differs between the two states of a scenario. */
export function changedFile({ vulnerable, hardened }: Pick<Scenario, "vulnerable" | "hardened">): string {
  return Object.keys(hardened).find((path) => vulnerable[path] !== hardened[path])!;
}

/** Runs every state once so the first toggle a visitor makes is not the one that pays for loading the verifier. */
export function warm(scenarios: readonly Scenario[]): void {
  for (const s of scenarios) {
    check(s.vulnerable);
    check(s.hardened);
  }
}
