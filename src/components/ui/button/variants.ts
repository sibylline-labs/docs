/**
 * Shared button styling delegated directly to `@sibylline-labs/ui`'s
 * `buttonVariants`, preserving Nimbus's `<Button>` / `<LinkButton>` prop API.
 */
import { buttonVariants as uiButtonVariants } from "@sibylline-labs/ui";
import { cn } from "@/lib/cn";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "destructive"
  | "secondary-destructive"
  | "outline";
export type ButtonSize = "xs" | "sm" | "base" | "lg";
export type ButtonShape = "base" | "square" | "circle";

export const buttonBase =
  "group relative inline-flex max-w-full shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-sm border type-control text-center no-underline select-none transition-[background-color,border-color,color,translate] duration-(--time-press) ease-out active:translate-y-px";

export const buttonVariantClasses: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-action text-action-ink shadow-action hover:bg-action-hover hover:text-action-ink-hover",
  secondary: "border-action-line bg-action-2 text-ink shadow-action-2 hover:border-ink hover:bg-ink hover:text-ground",
  ghost: "border-transparent text-ink-2 hover:bg-sunken hover:text-ink",
  destructive: "border-transparent bg-danger text-notice-ink hover:bg-notice hover:border-notice",
  "secondary-destructive": "border-danger text-danger hover:border-notice hover:bg-notice hover:text-notice-ink",
  outline: "border-action-line bg-action-2 text-ink shadow-action-2 hover:border-ink hover:bg-ink hover:text-ground",
};

export const buttonSizeText: Record<ButtonSize, string> = {
  xs: "min-h-7 gap-1 px-2.5 py-1 text-xs font-semibold",
  sm: "min-h-9 px-3 py-1.5 text-ui font-semibold",
  base: "min-h-11 px-5 py-2",
  lg: "min-h-13 px-7 py-3",
};

export const buttonSizeCompact: Record<ButtonSize, string> = {
  xs: "min-h-0 size-7 p-0",
  sm: "min-h-0 size-8 p-0",
  base: "min-h-0 size-9 p-0",
  lg: "min-h-0 size-11 p-0",
};

export const buttonIconSize: Record<ButtonSize, string> = {
  xs: "h-3.5 w-3.5",
  sm: "h-3.5 w-3.5",
  base: "h-4 w-4",
  lg: "h-[1.125rem] w-[1.125rem]",
};

export interface ButtonVariantsOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
}

const uiVariantMap: Record<ButtonVariant, "primary" | "secondary" | "ghost" | "danger"> = {
  primary: "primary",
  secondary: "secondary",
  outline: "secondary",
  ghost: "ghost",
  destructive: "danger",
  "secondary-destructive": "danger",
};

const uiSizeMap: Record<ButtonSize, "sm" | "md" | "lg"> = {
  xs: "sm",
  sm: "sm",
  base: "md",
  lg: "lg",
};

/** Compose `@sibylline-labs/ui` button classes for `<Button>` and `<LinkButton>`. */
export function buttonVariants(options: ButtonVariantsOptions = {}): string {
  const variant = options.variant ?? "secondary";
  const size = options.size ?? "base";
  const shape = options.shape ?? "base";

  const base = uiButtonVariants({
    variant: uiVariantMap[variant],
    size: shape === "base" ? uiSizeMap[size] : "icon",
  });

  const extraSize =
    shape !== "base"
      ? buttonSizeCompact[size]
      : size === "xs"
        ? buttonSizeText.xs
        : undefined;

  const destructiveFill =
    variant === "destructive"
      ? "bg-danger text-notice-ink border-transparent hover:bg-notice hover:border-notice"
      : undefined;

  return cn(base, "group", extraSize, destructiveFill);
}
