import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { llmsSectionRoute } from "@cloudflare/nimbus-docs/agent-endpoints";
import { PRODUCT_BLOCKS } from "../../sidebar";

export const prerender = true;

const { GET: baseGet, getStaticPaths } = llmsSectionRoute();
export { getStaticPaths };

const SITE_ORIGIN = "https://docs.sibylline.group";

interface SidebarLinkItem {
  readonly label?: string;
  readonly link?: string;
  readonly items?: readonly SidebarLinkItem[];
}

function guidesBySection(): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, readonly string[]>();
  for (const block of PRODUCT_BLOCKS as readonly SidebarLinkItem[]) {
    const items = block.items ?? [];
    const overviewLink = items[0]?.link;
    if (!overviewLink || !overviewLink.startsWith("/")) continue;
    const section = overviewLink.slice(1).split("/")[0];
    if (!section) continue;
    const guides = items
      .map((item) => item.link)
      .filter((href): href is string => typeof href === "string" && href.startsWith("/guides/"));
    if (guides.length > 0) map.set(section, guides);
  }
  return map;
}

const SECTION_GUIDES = guidesBySection();

export const GET: APIRoute = async (context) => {
  const response = await baseGet(context);
  if (!response.ok) return response;

  const section = context.params.section;
  const guideHrefs = section ? SECTION_GUIDES.get(section) : undefined;
  if (!guideHrefs || guideHrefs.length === 0) return response;

  const docs = await getCollection("docs");
  const bySlug = new Map(docs.map((entry) => [`/${entry.id.replace(/\/index$/, "")}`, entry.data]));
  const lines = guideHrefs.map((href) => {
    const meta = bySlug.get(href);
    const title = meta?.title ?? href.split("/").pop() ?? href;
    const desc = meta?.description ? ` — ${meta.description}` : "";
    return `- [${title}](${SITE_ORIGIN}${href}/index.md)${desc}`;
  });

  const baseBody = (await response.text()).trimEnd();
  const body = `${baseBody}\n\n## Guides\n\n${lines.join("\n")}\n`;
  return new Response(body, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "text/plain; charset=utf-8",
    },
  });
};
