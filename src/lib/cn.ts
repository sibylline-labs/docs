/**
 * Re-export `@sibylline-labs/ui`'s token-aware `cn` so `tailwind-merge` knows
 * custom UI SDK font-size utilities (`text-ui`, `text-body`, `text-note`, etc.)
 * and never strips color utilities like `text-action-ink` or `text-ink`.
 */
export { cn } from "@sibylline-labs/ui";
