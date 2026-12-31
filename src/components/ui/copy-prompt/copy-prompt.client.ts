import { lockScroll, mount, unlockScroll } from "@cloudflare/nimbus-docs/client";

const RESET_MS = 2000;
const CLOSE_DURATION_MS = 200;

function initCopyPrompt(root: HTMLElement): () => void {
  const promptText = root.dataset.prompt ?? "";
  const copyButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-nb-copy-prompt-copy]"),
  );
  const openBtn = root.querySelector<HTMLButtonElement>("[data-nb-copy-prompt-open]");
  const sheet = root.querySelector<HTMLDialogElement>("[data-nb-copy-prompt-sheet]");
  const closeBtns = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-nb-copy-prompt-close]"),
  );

  const controller = new AbortController();
  const { signal } = controller;
  const timers = new Map<HTMLButtonElement, number>();
  let closeTimer: number | undefined;

  const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setButtonCopied(btn: HTMLButtonElement, copied: boolean) {
    const idle = btn.querySelector<HTMLElement>("[data-nb-copy-prompt-idle]");
    const done = btn.querySelector<HTMLElement>("[data-nb-copy-prompt-done]");
    const copyIcon = btn.querySelector<HTMLElement>("[data-nb-copy-icon]");
    const checkIcon = btn.querySelector<HTMLElement>("[data-nb-check-icon]");
    idle?.classList.toggle("invisible", copied);
    done?.classList.toggle("invisible", !copied);
    copyIcon?.classList.toggle("hidden", copied);
    checkIcon?.classList.toggle("hidden", !copied);
  }

  for (const btn of copyButtons) {
    btn.addEventListener(
      "click",
      async () => {
        try {
          await navigator.clipboard.writeText(promptText);
        } catch {
          return;
        }
        setButtonCopied(btn, true);
        const existing = timers.get(btn);
        if (existing) window.clearTimeout(existing);
        timers.set(
          btn,
          window.setTimeout(() => setButtonCopied(btn, false), RESET_MS),
        );
      },
      { signal },
    );
  }

  if (sheet && openBtn) {
    const clearCloseTimer = () => {
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = undefined;
      }
    };

    const openSheet = () => {
      clearCloseTimer();
      if (sheet.open) {
        sheet.dataset.state = "open";
        return;
      }
      sheet.dataset.state = "closed";
      sheet.showModal();
      lockScroll();
      openBtn.setAttribute("aria-expanded", "true");
      void sheet.offsetWidth;
      sheet.dataset.state = "open";
      sheet.querySelector<HTMLElement>("[data-nb-copy-prompt-close]")?.focus({
        preventScroll: true,
      });
    };

    const closeSheet = () => {
      if (!sheet.open || sheet.dataset.state === "closing") return;
      if (prefersReducedMotion()) {
        clearCloseTimer();
        sheet.close();
        return;
      }
      sheet.dataset.state = "closing";
      closeTimer = window.setTimeout(() => sheet.close(), CLOSE_DURATION_MS);
    };

    openBtn.addEventListener("click", openSheet, { signal });
    for (const btn of closeBtns) {
      btn.addEventListener("click", closeSheet, { signal });
    }

    sheet.addEventListener(
      "cancel",
      (event) => {
        event.preventDefault();
        closeSheet();
      },
      { signal },
    );

    sheet.addEventListener(
      "click",
      (event) => {
        if (event.target === sheet) closeSheet();
      },
      { signal },
    );

    sheet.addEventListener(
      "close",
      () => {
        clearCloseTimer();
        sheet.dataset.state = "closed";
        unlockScroll();
        openBtn.setAttribute("aria-expanded", "false");
        openBtn.focus();
      },
      { signal },
    );
  }

  return () => {
    controller.abort();
    for (const timer of timers.values()) window.clearTimeout(timer);
    if (closeTimer) window.clearTimeout(closeTimer);
    if (sheet?.open) unlockScroll();
  };
}

mount("[data-nb-copy-prompt]", initCopyPrompt);
