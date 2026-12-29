import { HeraDst, defaultDstReproCommand, type DstReport } from "@sibylline-labs/hera/dst";
import { SUITES, type LabKind } from "./suites";

export const MAX_SEEDS = 1000;
export const MAX_SEED = 0xffff_ffff;

export interface LabRun {
  readonly report: DstReport<{ readonly op: string }>;
  readonly wallMs: number;
}

/** Clamps free-form input to what the kernel accepts. */
export function normalizeSeed(value: unknown): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_SEED - MAX_SEEDS) : 1;
}

export function normalizeCount(value: unknown): number {
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_SEEDS) : 1;
}

/** Runs `count` seeds from `start` against the unfixed or fixed handler, in this page. */
export function runLab(kind: LabKind, fixed: boolean, start: number, count: number): LabRun {
  const opts = { seeds: { start, count }, reproCommand: defaultDstReproCommand };
  const t0 = performance.now();
  const report: LabRun["report"] =
    kind === "mandate"
      ? HeraDst.run(SUITES.mandate.build(fixed), opts)
      : kind === "pragma"
        ? HeraDst.run(SUITES.pragma.build(fixed), opts)
        : kind === "oracle"
          ? HeraDst.run(SUITES.oracle.build(fixed), opts)
          : HeraDst.run(SUITES.canary.build(fixed), opts);
  return { report, wallMs: performance.now() - t0 };
}

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]! % (MAX_SEED - MAX_SEEDS);
}
