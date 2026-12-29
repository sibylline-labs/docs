/**
 * The architecture rules for this repository. The site is built to static files and served as
 * assets: it owns no domain object or store, holds no keys and reaches no vendor.
 */
import { defineArchetype, defineEstate, defineService } from "@sibylline-labs/pragma";

export const StaticSite = defineArchetype("StaticSite", {
  summary: "A static site served as assets, with no server code, state, vendors or keys.",
  graph: { owns: "none", vendors: "none", keys: { allowCategories: [] } },
  overrides: { mode: "deny" },
});

export const estate = defineEstate({ name: "docs", archetypes: [StaticSite] });

export default defineService("olympus-docs", { archetype: StaticSite });
