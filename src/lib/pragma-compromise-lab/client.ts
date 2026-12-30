import { changedFile, check, warm } from "./checker";
import { SCENARIOS } from "./scenarios";

/** Wires every scenario card on the page. Each toggle re-runs Pragma's verifier on the model and repaints, all in this page. */
export function mountCompromiseLab(root: HTMLElement): void {
  const byId = new Map(SCENARIOS.map((s) => [s.id, s]));
  const cards = [...root.querySelectorAll<HTMLElement>("[data-scenario]")];
  const score = root.querySelector<HTMLElement>('[data-lab="score"]');

  warm(SCENARIOS);

  const paintScore = () => {
    const open = cards.filter((c) => c.dataset.state === "red").length;
    if (score !== null) score.textContent = open === 0 ? "All scenarios hardened: 0 findings." : `${open} of ${cards.length} scenarios still show a finding.`;
  };

  for (const card of cards) {
    const scenario = byId.get(card.dataset.scenario ?? "");
    if (scenario === undefined) continue;
    const file = changedFile(scenario);
    const toggle = card.querySelector<HTMLInputElement>('[data-lab="harden"]')!;
    const code = card.querySelector<HTMLElement>('[data-lab="code"]')!;
    const verdict = card.querySelector<HTMLElement>('[data-lab="verdict"]')!;
    const findings = card.querySelector<HTMLElement>('[data-lab="findings"]')!;

    const paint = () => {
      const files = toggle.checked ? scenario.hardened : scenario.vulnerable;
      const result = check(files);
      const red = result.findings.length > 0;
      card.dataset.state = red ? "red" : "green";
      code.textContent = files[file]!;
      const ms = result.ms < 1 ? "under 1 ms" : `${Math.round(result.ms)} ms`;
      verdict.textContent = red ? `Finding, ${ms}` : `Clean, ${ms}`;
      const items = red
        ? result.findings.map((f) => `${f.rule}: ${f.message} Fix: ${f.fix}`)
        : ["No findings.", ...result.owed.map((o) => `Still owed: a replay test of ${o}`)];
      findings.replaceChildren(...items.map((text) => Object.assign(document.createElement("li"), { textContent: text })));
      paintScore();
    };
    toggle.addEventListener("change", paint);
    paint();
  }

  const setAll = (checked: boolean) => () => {
    for (const card of cards) {
      const t = card.querySelector<HTMLInputElement>('[data-lab="harden"]')!;
      t.checked = checked;
      t.dispatchEvent(new Event("change"));
    }
  };
  root.querySelector<HTMLButtonElement>('[data-lab="harden-all"]')?.addEventListener("click", setAll(true));
  root.querySelector<HTMLButtonElement>('[data-lab="reset-all"]')?.addEventListener("click", setAll(false));
}
