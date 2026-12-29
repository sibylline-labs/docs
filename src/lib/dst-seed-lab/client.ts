import { checkHandler } from "./pragma-check";
import { MAX_SEEDS, normalizeCount, normalizeSeed, randomSeed, runLab } from "./run";
import { SUITES, type LabKind } from "./suites";

/** Wires one `<DstSeedLab />` root. Everything runs in this page: no request leaves it. */
export function mountDstSeedLab(root: HTMLElement): void {
  const kind = root.dataset.lab as LabKind;
  if (!(kind in SUITES)) return;
  const $ = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-dst="${name}"]`)!;
  const seedInput = $<HTMLInputElement>("seed");
  const countInput = $<HTMLInputElement>("count");
  const fixToggle = $<HTMLInputElement>("fix");
  const summary = $("summary");
  const detail = $("detail");
  const trace = $<HTMLOListElement>("trace");
  const stepper = $("stepper");
  const stepLabel = $("step-label");
  const repro = $<HTMLElement>("repro");
  const copyStatus = $("copy-status");
  const pragmaPanel = root.querySelector<HTMLElement>('[data-dst="pragma"]');

  let steps: ReadonlyArray<{ step: number; actor: string; op: string; fault?: string }> = [];
  let shown = 0;

  const paintTrace = () => {
    [...trace.children].forEach((li, i) => li.toggleAttribute("data-active", i === shown - 1));
    [...trace.children].forEach((li, i) => ((li as HTMLElement).hidden = i >= shown));
    stepLabel.textContent = steps.length === 0 ? "" : `step ${shown} of ${steps.length}`;
  };

  const run = () => {
    const fixed = fixToggle.checked;
    const start = normalizeSeed(seedInput.value);
    const count = normalizeCount(countInput.value);
    seedInput.value = String(start);
    countInput.value = String(count);
    const { report, wallMs } = runLab(kind, fixed, start, count);
    const ms = Math.max(1, Math.round(wallMs));
    root.dataset.state = report.status;
    const found = report.shrunkCounterexample;
    if (found === undefined) {
      summary.textContent = `${report.seedsRun}/${report.seedsRun} green in ${ms} ms`;
      detail.textContent = `Every schedule from seed ${start} kept "${Object.keys(SUITES[kind].build(fixed).invariants)[0]}".`;
      steps = [];
      trace.replaceChildren();
      stepper.hidden = true;
      repro.textContent = "";
    } else {
      summary.textContent = `Failed at seed ${found.seed} after ${report.seedsRun} of ${count} in ${ms} ms`;
      detail.textContent = `${found.invariantViolated}: ${found.detail}. Shrunk to ${found.minimalSteps.length} step${found.minimalSteps.length === 1 ? "" : "s"}.`;
      steps = found.minimalSteps;
      trace.replaceChildren(
        ...steps.map((s) => {
          const li = document.createElement("li");
          li.textContent = `${s.actor} sends ${s.op}${s.fault === undefined ? "" : `, with a fault: ${s.fault}`}`;
          return li;
        }),
      );
      shown = steps.length;
      stepper.hidden = false;
      repro.textContent = found.reproCommand;
    }
    paintTrace();
    if (pragmaPanel !== null) paintPragma();
  };

  const paintPragma = () => {
    const { findings, source } = checkHandler(fixToggle.checked);
    $("pragma-source").textContent = source;
    $("pragma-findings").textContent =
      findings.length === 0 ? "Pragma: no findings. The reconcile key is written before the payment." : `Pragma: ${findings.join(", ")}`;
  };

  $("randomize").addEventListener("click", () => {
    seedInput.value = String(randomSeed());
    run();
  });
  $("run").addEventListener("click", run);
  fixToggle.addEventListener("change", run);
  $("prev").addEventListener("click", () => {
    shown = Math.max(1, shown - 1);
    paintTrace();
  });
  $("next").addEventListener("click", () => {
    shown = Math.min(steps.length, shown + 1);
    paintTrace();
  });
  $("copy").addEventListener("click", async () => {
    const text = repro.textContent ?? "";
    if (text === "") {
      copyStatus.textContent = "No failing seed to reproduce. Switch the fix off to find one.";
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      copyStatus.textContent = "Copied.";
    } catch {
      copyStatus.textContent = "Copy failed. Select the command and copy it by hand.";
    }
  });

  countInput.max = String(MAX_SEEDS);
  run();
}
