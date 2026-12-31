/**
 * Sätteri HAST plugin that places a one-click copy icon button to the left of
 * every inline URL `<code>` span across all Markdown/MDX pages (tables, lists,
 * asides, and paragraphs), skipping `<pre>` code blocks and `<a>` links.
 */
import type { Element } from "hast";
import type { HastPluginDefinition, HastVisitorContext } from "satteri";

const URL_RE = /^https?:\/\/[^\s<>"'`]+$/i;

function hasForbiddenAncestor(node: Readonly<Element>, ctx: HastVisitorContext): boolean {
  let cur: Readonly<{ type: string; tagName?: string }> | undefined = ctx.parent(node);
  while (cur) {
    if (cur.type === "element" && (cur.tagName === "pre" || cur.tagName === "a")) {
      return true;
    }
    cur = ctx.parent(cur as never);
  }
  return false;
}

function makeCopyButton(url: string): Element {
  return {
    type: "element",
    tagName: "button",
    properties: {
      type: "button",
      className: ["nb-copy-url-btn"],
      ariaLabel: `Copy URL ${url}`,
      title: "Copy URL",
    },
    children: [
      {
        type: "element",
        tagName: "svg",
        properties: {
          className: ["nb-copy-url-idle"],
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          ariaHidden: "true",
        },
        children: [
          {
            type: "element",
            tagName: "rect",
            properties: { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" },
            children: [],
          },
          {
            type: "element",
            tagName: "path",
            properties: { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" },
            children: [],
          },
        ],
      },
      {
        type: "element",
        tagName: "svg",
        properties: {
          className: ["nb-copy-url-done"],
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          ariaHidden: "true",
        },
        children: [
          {
            type: "element",
            tagName: "path",
            properties: { d: "M20 6 9 17l-5-5" },
            children: [],
          },
        ],
      },
    ],
  };
}

export function copyableUrl(): HastPluginDefinition {
  return {
    name: "sibylline:copyable-url",
    element: {
      filter: ["code"],
      visit(node, ctx) {
        if (node.properties?.className) return;
        if (hasForbiddenAncestor(node, ctx)) return;
        const text = ctx.textContent(node).trim();
        if (!URL_RE.test(text)) return;

        return {
          type: "element",
          tagName: "span",
          properties: {
            className: ["nb-copy-url"],
            dataNbCopyUrl: text,
          },
          children: [
            makeCopyButton(text),
            {
              type: "element",
              tagName: "code",
              properties: { ...node.properties },
              children: node.children ? [...node.children] : [],
            },
          ],
        };
      },
    },
  };
}
