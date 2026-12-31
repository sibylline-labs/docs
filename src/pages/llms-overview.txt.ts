import type { APIRoute } from "astro";
import { LLMS_OVERVIEW } from "../lib/llms-content";

export const prerender = true;

export const GET: APIRoute = () =>
  new Response(LLMS_OVERVIEW, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
