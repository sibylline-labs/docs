/**
 * Delegated click handler for `[data-nb-copy-url]` copy buttons (both inline
 * URLs transformed by `hast-copyable-url.ts` and `<CopyUrl>` components).
 */

const RESET_MS = 2000;
const timers = new WeakMap<HTMLElement, number>();

function onClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null;
  const btn = target?.closest<HTMLButtonElement>(".nb-copy-url-btn");
  if (!btn) return;

  const wrapper = btn.closest<HTMLElement>("[data-nb-copy-url]");
  const url = wrapper?.dataset.nbCopyUrl;
  if (!url) return;

  event.preventDefault();

  void navigator.clipboard.writeText(url).then(() => {
    btn.dataset.copied = "true";
    btn.title = "Copied!";
    const prev = timers.get(btn);
    if (prev !== undefined) window.clearTimeout(prev);
    const next = window.setTimeout(() => {
      delete btn.dataset.copied;
      btn.title = "Copy URL";
      timers.delete(btn);
    }, RESET_MS);
    timers.set(btn, next);
  });
}

if (typeof document !== "undefined") {
  const key = "__nbCopyUrlBound";
  const win = window as unknown as Record<string, boolean>;
  if (!win[key]) {
    win[key] = true;
    document.addEventListener("click", onClick);
  }
}
