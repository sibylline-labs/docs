import { defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
  worker: {
    name: "olympus-docs",
    compatibilityDate: "2026-11-10",
    workersDev: false,
    previewUrls: false,
    domains: mode === "development" || mode === "test" ? [] : ["docs.sibylline.group"],
    observability: { enabled: false, traces: { enabled: false } },
    assets: { notFoundHandling: "404-page" },
  },
}));
