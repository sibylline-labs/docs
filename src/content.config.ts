import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import {
  apiCollection,
  docsCollection,
  partialsCollection,
} from "@cloudflare/nimbus-docs/content";

export const collections = {
  docs: defineCollection(
    docsCollection({
      schemaFields: {
        audience: z.literal("human").optional(),
        repoUrl: z.string().url().optional(),
      },
    }),
  ),
  hera: defineCollection(
    docsCollection({
      base: "hera",
      schemaFields: {
        audience: z.literal("human").optional(),
        repoUrl: z.string().url().optional(),
      },
    }),
  ),
  mandate: defineCollection(
    docsCollection({
      base: "mandate",
      schemaFields: {
        audience: z.literal("human").optional(),
        repoUrl: z.string().url().optional(),
      },
    }),
  ),
  pragma: defineCollection(
    docsCollection({
      base: "pragma",
      schemaFields: {
        audience: z.literal("human").optional(),
        repoUrl: z.string().url().optional(),
      },
    }),
  ),
  api: defineCollection(apiCollection()),
  "mandate-api": defineCollection(apiCollection()),
  partials: defineCollection(partialsCollection()),
};
