import { Card as UiCard } from "@sibylline-labs/ui";
import type { ReactNode } from "react";

export interface UiCardSurfaceProps {
  href?: string;
  tone?: "panel" | "sunken" | "raised";
  as?: "div" | "article";
  className?: string;
  children?: ReactNode;
  [key: string]: unknown;
}

/**
 * SSR adapter over `@sibylline-labs/ui` `<Card>` so Astro templates can render
 * link cards (`<a href=...>`) or semantic articles through the kit's `render` prop
 * with zero client JavaScript and zero duplicated card CSS.
 */
export function UiCardSurface({
  href,
  tone = "panel",
  as = "div",
  className,
  children,
  ...rest
}: UiCardSurfaceProps) {
  const render = href ? <a href={href} /> : as === "article" ? <article /> : undefined;
  return (
    <UiCard tone={tone} render={render} className={className} {...rest}>
      {children}
    </UiCard>
  );
}
