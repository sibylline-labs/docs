/**
 * Sibylline Docs social cards (1200 × 630 PNGs rendered at build time):
 * the site's paper register. Wordmark and title in ink on paper, the section
 * as a forest eyebrow, and a lime mark on the rule.
 *
 * The fonts in `_fonts/` are the upstream static TTFs, unmodified, each under
 * the SIL Open Font License beside it (`OFL-*.txt`).
 */
import { createCardRenderer, type CardNode, type CardTypography } from "@cloudflare/nimbus-docs/og";
import { root } from "astro:config/server";

import { logo } from "@/components/logo";

const PAPER = "#f5f2ee";
const INK = "#0a0a0a";
/** The accent where it is read on paper. */
const FOREST = "#1a6b3c";
/** The accent as a fill: never text on paper. */
const LIME = "#8bc540";
/** Ink at 10% on paper. */
const HAIRLINE = "#dedbd7";

const WIDTH = 1200;
const HEIGHT = 630;
const LEFT = 80;
const COLUMN = WIDTH - LEFT - 160;

const TITLE: CardTypography = {
  fontFamily: "Playfair Display",
  fontWeight: 500,
  letterSpacing: "-0.02em",
  lineHeight: 1.14,
  color: INK,
};
// The section is an eyebrow: mono, uppercase, tracked.
const SECTION: CardTypography = {
  fontFamily: "JetBrains Mono",
  fontWeight: 500,
  letterSpacing: "0.1em",
  lineHeight: 1.2,
  color: FOREST,
  textTransform: "uppercase",
};

const font = (file: string) => new URL(`src/pages/og/_fonts/${file}`, root);
const renderer = await createCardRenderer({
  width: WIDTH,
  height: HEIGHT,
  fonts: [
    { name: "Playfair Display", source: font("PlayfairDisplay-Medium.ttf"), weight: 500 },
    { name: "JetBrains Mono", source: font("JetBrainsMono-Medium.ttf"), weight: 500 },
  ],
  emoji: "strip",
});

type Style = Record<string, string | number>;
const el = (type: string, style: Style, children?: CardNode | (CardNode | undefined)[] | string): CardNode => ({
  type,
  props: { style, children },
});

const Logo = (height: number): CardNode => ({
  type: "svg",
  props: {
    width: Math.round((height * logo.width) / logo.height),
    height,
    viewBox: `0 0 ${logo.width} ${logo.height}`,
    children: logo.paths.map((d) => ({
      type: "path",
      props: { d, fill: INK, fillRule: logo.fillRule },
    })),
  },
});

async function card({ section, title, sizes }: { section?: string; title: string; sizes: number[] }): Promise<CardNode> {
  const heading = await renderer.fit(title, { width: COLUMN, sizes, lines: 3, style: TITLE });
  const label = section ? await renderer.fit(section, { width: COLUMN, sizes: [22], lines: 1, style: SECTION }) : undefined;
  return el("div", { width: WIDTH, height: HEIGHT, display: "flex", position: "relative", background: PAPER }, [
    el("div", { position: "absolute", left: LEFT, top: 72, display: "flex", alignItems: "center" }, Logo(28)),
    el("div", { position: "absolute", left: LEFT, right: LEFT, top: 144, height: 0, borderTop: `1.5px solid ${HAIRLINE}` }),
    el("div", { position: "absolute", left: LEFT, width: 96, top: 142, height: 5, background: LIME }),
    el("div", { position: "absolute", left: LEFT, top: 202, display: "flex", flexDirection: "column" }, [
      label && el("div", { display: "flex", marginBottom: 18 }, label.node),
      heading.node,
    ]),
  ]);
}

export const renderPageCard = async (input: { section?: string; title: string }) =>
  renderer.png(await card({ ...input, sizes: [62, 54, 48, 42] }));

export const renderSiteCard = async (input: { title: string }) =>
  renderer.png(await card({ section: "SIBYLLINE DOCS", title: input.title, sizes: [68, 60, 52, 46] }));
