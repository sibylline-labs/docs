import { pragmaChecker, verdictFor, warm, type StaticChecker } from "./checker";
import { SCENARIOS } from "./scenarios";

/** Wires every scenario card on the page. Each toggle re-reads the snippet and repaints, all in this page. */
export function mountCompromiseLab(root: HTMLElement, checker: StaticChecker = pragmaChecker): void {
  const byId = new Map(SCENARIOS.map((s) => [s.id, s]));
  const cards = [...root.querySelectorAll<HTMLElement>("[data-scenario]")];
  const score = root.querySelector<HTMLElement>('[data-lab="score"]');

  warm(checker, SCENARIOS.flatMap((s) => [{ slot: s.slot, source: s.vulnerable }, { slot: s.slot, source: s.hardened }]));

  const paintScore = () => {
    const open = cards.filter((c) => c.dataset.state === "red").length;
    if (score !== null) score.textContent = open === 0 ? "All scenarios hardened: 0 findings." : `${open} of ${cards.length} scenarios still show a finding.`;
  };

  for (const card of cards) {
    const scenario = byId.get(card.dataset.scenario ?? "");
    if (scenario === undefined) continue;
    const toggle = card.querySelector<HTMLInputElement>('[data-lab="harden"]')!;
    const code = card.querySelector<HTMLElement>('[data-lab="code"]')!;
    const verdict = card.querySelector<HTMLElement>('[data-lab="verdict"]')!;
    const findings = card.querySelector<HTMLElement>('[data-lab="findings"]')!;

    const paint = () => {
      const source = toggle.checked ? scenario.hardened : scenario.vulnerable;
      const result = verdictFor(checker, { slot: scenario.slot, source });
      const red = result.findings.length > 0;
      card.dataset.state = red ? "red" : "green";
      code.textContent = source;
      const ms = result.ms < 1 ? "under 1 ms" : `${Math.round(result.ms)} ms`;
      verdict.textContent = red ? `Finding, ${ms}` : `Clean, ${ms}`;
      findings.replaceChildren(
        ...(red
          ? result.findings.map((f) => {
              const li = document.createElement("li");
              li.textContent = `${f.rule}: ${f.message}`;
              return li;
            })
          : [Object.assign(document.createElement("li"), { textContent: "No findings." })]),
      );
      paintScore();
    };
    toggle.addEventListener("change", paint);
    paint();
  }

  root.querySelector<HTMLButtonElement>('[data-lab="harden-all"]')?.addEventListener("click", () => {
    for (const card of cards) {
      const t = card.querySelector<HTMLInputElement>('[data-lab="harden"]')!;
      t.checked = true;
      t.dispatchEvent(new Event("change"));
    }
  });
  root.querySelector<HTMLButtonElement>('[data-lab="reset-all"]')?.addEventListener("click", () => {
    for (const card of cards) {
      const t = card.querySelector<HTMLInputElement>('[data-lab="harden"]')!;
      t.checked = false;
      t.dispatchEvent(new Event("change"));
    }
  });
}
