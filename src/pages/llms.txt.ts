import type { APIRoute } from "astro";
import { llmsRoute } from "@cloudflare/nimbus-docs/agent-endpoints";
import { LLMS_CURATED_HEADER } from "../lib/llms-content";

export const prerender = true;

const { GET: baseGet } = llmsRoute();

export const GET: APIRoute = async (context) => {
  const response = await baseGet(context);
  if (!response.ok) return response;
  const defaultBody = await response.text();
  return new Response(`${LLMS_CURATED_HEADER}${defaultBody}`, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "text/plain; charset=utf-8",
    },
  });
};
