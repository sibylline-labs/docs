import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/**
 * Contrast of the theme the site ships, read from `src/styles/globals.css`.
 *
 * Inks and hairlines are one colour and its alphas, so what a reader sees is
 * the token composited over the ground under it. Each pair below is a text or
 * ring colour and the stack of surfaces it sits on, outermost last.
 */

type Rgba = [number, number, number, number];
type Tokens = Map<string, string>;

const css = readFileSync("src/styles/globals.css", "utf8");

/** The declarations of the first rule whose selector is exactly `selector`. */
function declarations(selector: string): Tokens {
  const start = css.indexOf(`\n${selector} {`);
  if (start === -1) throw new Error(`no "${selector}" rule in globals.css`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("\n}", start));
  const out: Tokens = new Map();
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(name, value.trim());
  return out;
}

const root = declarations(":root");
const theme = declarations("@theme");
const MODES: Record<string, Tokens> = {
  light: new Map([...theme, ...root]),
  dark: new Map([...theme, ...root, ...declarations('[data-mode="dark"]')]),
};

function oklchToRgb(l: number, c: number, h: number): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const [lc, mc, sc] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3);
  const linear = [4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc, -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc, -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc];
  const [r, g, bl] = linear.map((v) => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
  return [r, g, bl];
}

/** A token's colour. Understands the forms the token layer uses, and says so when it meets another. */
function colour(value: string, tokens: Tokens): Rgba {
  const v = value.trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref) {
    const next = tokens.get(ref[1]);
    if (next === undefined) throw new Error(`${ref[1]} is not declared`);
    return colour(next, tokens);
  }
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as Rgba;
  const fn = v.match(/^(rgb|oklch)\(([^()]+)\)$/);
  if (fn) {
    const [channels, alpha = "1"] = fn[2].split("/").map((part) => part.trim());
    const [x, y, z] = channels.split(/\s+/).map(Number);
    return [...(fn[1] === "rgb" ? [x, y, z] : oklchToRgb(x, y, z)), Number(alpha)] as Rgba;
  }
  // A colour mixed with transparent is that colour at a share of its alpha.
  const mix = v.match(/^color-mix\(in \w+, (.+) ([\d.]+)%, transparent\)$/);
  if (mix) {
    const [r, g, b, a] = colour(mix[1], tokens);
    return [r, g, b, (a * Number(mix[2])) / 100];
  }
  throw new Error(`unsupported colour "${v}": teach this test the form, or write the token as hex, rgb() or oklch()`);
}

const over = (top: Rgba, bottom: Rgba): Rgba => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1) as Rgba;

function luminance([r, g, b]: Rgba): number {
  const channel = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast of `ink` on the surfaces in `stack`, innermost first. */
function contrast(tokens: Tokens, ink: string, stack: string[]): number {
  const token = (name: string) => colour(`var(${name})`, tokens);
  const ground = stack.reduceRight<Rgba>((under, name) => over(token(name), under), [255, 255, 255, 1]);
  const [hi, lo] = [luminance(over(token(ink), ground)), luminance(ground)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

const PAGE = "--nb-background";
const CARD = "--nb-card";

// [what is read, the surfaces under it]
const TEXT: Array<[string, string[]]> = [
  ["--nb-foreground", [PAGE]],
  ["--nb-foreground", [CARD]],
  ["--nb-foreground", ["--nb-muted"]],
  ["--nb-foreground", ["--nb-selected"]],
  ["--nb-foreground", ["--nb-code-tint", PAGE]],
  ["--nb-muted-foreground", [PAGE]],
  ["--nb-muted-foreground", [CARD]],
  ["--nb-muted-foreground", ["--nb-muted"]],
  ["--nb-muted-foreground", ["--nb-accent", PAGE]],
  ["--nb-brand", [PAGE]],
  ["--nb-brand", [CARD]],
  ["--nb-brand", ["--nb-brand-wash", PAGE]],
  ["--nb-brand", ["--nb-accent", CARD]],
  ["--nb-primary-foreground", ["--nb-primary"]],
  ["--nb-primary-foreground", ["--nb-primary-hover"]],
  ["--nb-info-foreground", ["--nb-info-muted", PAGE]],
  ["--nb-success-foreground", ["--nb-success-muted", PAGE]],
  ["--nb-warning-foreground", ["--nb-warning-muted", PAGE]],
  ["--nb-danger-foreground", ["--nb-danger-muted", PAGE]],
  ["--nb-background", ["--nb-danger"]],
];

describe("theme contrast", () => {
  for (const [mode, tokens] of Object.entries(MODES)) {
    // admits: algorithmic: when a token edit drops body, muted, accent or status text below 4.5:1 on a surface it is set on, this goes red. Inks are alphas that composite over their ground, so no single value shows it and no type or lint can do the arithmetic.
    test(`${mode}: every colour that is read meets 4.5:1 on its surface`, () => {
      const failing = TEXT.map(([ink, stack]) => ({ pair: `${ink} on ${stack.join(" over ")}`, ratio: contrast(tokens, ink, stack) })).filter(({ ratio }) => ratio < 4.5);
      expect(failing).toEqual([]);
    });

    // admits: algorithmic: when the primary is a fill that cannot be read (lime on paper is 1.9:1) and a component sets text in it with `text-primary`, this goes red unless the theme points that utility at a colour that reads. The utility's value is a fallback chain across two blocks, which no lint follows.
    test(`${mode}: text set in the primary reads at 4.5:1`, () => {
      const read = tokens.has("--text-color-primary") ? "--text-color-primary" : "--color-primary";
      expect(Math.min(contrast(tokens, read, [PAGE]), contrast(tokens, read, [CARD]))).toBeGreaterThanOrEqual(4.5);
    });

    // admits: algorithmic: when the focus ring is thinned or tinted until it falls below 3:1 against the page or a card, keyboard focus stops being visible and this goes red. The ring is an alpha over a ground, so the ratio has to be computed.
    test(`${mode}: the focus ring meets 3:1 against the page and a card`, () => {
      expect(Math.min(contrast(tokens, "--nb-ring", [PAGE]), contrast(tokens, "--nb-ring", [CARD]))).toBeGreaterThanOrEqual(3);
    });
  }
});
