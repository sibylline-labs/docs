import {
  GraphLab,
  labGraphFromPragma,
  QUESTION_IDS,
  type LabGraph,
  type LabSearch,
  type PragmaGraphJson,
  type QuestionId,
} from "@sibylline-labs/ui/graph-lab";
import { useCallback, useEffect, useState } from "react";

const isDir = (v: string | null): v is "out" | "in" | "both" => v === "out" || v === "in" || v === "both";
const isLayout = (v: string | null): v is "bands" | "radial" | "web" => v === "bands" || v === "radial" || v === "web";
const isQuestion = (v: string | null): v is QuestionId => v !== null && QUESTION_IDS.some((q) => q === v);

function readSearchFromUrl(): LabSearch {
  if (typeof window === "undefined") return {};
  const sp = new URLSearchParams(window.location.search);
  const root = sp.get("root") ?? undefined;
  const dir = sp.get("dir");
  const depthRaw = sp.get("depth");
  const depthNum = depthRaw !== null ? Number(depthRaw) : Number.NaN;
  const depth = Number.isInteger(depthNum) && depthNum >= 0 && depthNum <= 12 ? depthNum : undefined;
  const layout = sp.get("layout");
  const kinds = sp.get("kinds") ?? undefined;
  const seams = sp.get("seams") ?? undefined;
  const foldRaw = sp.get("fold");
  const fold = foldRaw === "false" ? false : undefined;
  const ask = sp.get("ask");
  const sel = sp.get("sel") ?? undefined;
  const openRaw = sp.getAll("open").filter((v) => v.length > 0);

  return {
    ...(root ? { root } : {}),
    ...(isDir(dir) ? { dir } : {}),
    ...(depth !== undefined ? { depth } : {}),
    ...(isLayout(layout) ? { layout } : {}),
    ...(kinds ? { kinds } : {}),
    ...(seams ? { seams } : {}),
    ...(fold !== undefined ? { fold } : {}),
    ...(isQuestion(ask) ? { ask } : {}),
    ...(sel ? { sel } : {}),
    ...(openRaw.length > 0 ? { open: openRaw } : {}),
  };
}

function writeSearchToUrl(search: LabSearch): void {
  if (typeof window === "undefined") return;
  const sp = new URLSearchParams();
  if (search.root) sp.set("root", search.root);
  if (search.dir) sp.set("dir", search.dir);
  if (search.depth !== undefined) sp.set("depth", String(search.depth));
  if (search.layout) sp.set("layout", search.layout);
  if (search.kinds) sp.set("kinds", search.kinds);
  if (search.seams) sp.set("seams", search.seams);
  if (search.fold === false) sp.set("fold", "false");
  if (search.ask) sp.set("ask", search.ask);
  if (search.sel) sp.set("sel", search.sel);
  if (search.open) {
    for (const id of search.open) sp.append("open", id);
  }
  const qs = sp.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);
}

function mergeSearch(prev: LabSearch, patch: Partial<LabSearch>): LabSearch {
  const next: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  return next as LabSearch;
}

export function OlympusGraphLab({ dataUrl = "/pragma/olympus-graph/graph.json" }: { readonly dataUrl?: string }) {
  const [graph, setGraph] = useState<LabGraph | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<LabSearch>(() => readSearchFromUrl());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(dataUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<PragmaGraphJson>;
      })
      .then((raw) => {
        if (!active) return;
        setGraph(labGraphFromPragma(raw));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      active = false;
    };
  }, [dataUrl]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  const onSearch = useCallback((patch: Partial<LabSearch>) => {
    setSearch((prev) => {
      const next = mergeSearch(prev, patch);
      writeSearchToUrl(next);
      return next;
    });
  }, []);

  if (error) {
    return (
      <div className="flex h-full min-h-[480px] flex-col items-center justify-center gap-2 bg-ground p-8 text-center text-ink">
        <p className="text-sm font-medium">Could not load the Olympus graph snapshot.</p>
        <p className="font-mono text-xs text-ink-3">{error}</p>
      </div>
    );
  }

  if (!graph) {
    return (
      <div role="status" className="flex h-full min-h-[480px] items-center justify-center bg-ground p-8 font-mono text-xs text-ink-3">
        Loading Olympus Pragma graph…
      </div>
    );
  }

  return (
    <div
      data-olympus-graph-shell
      className={
        expanded
          ? "fixed inset-0 z-50 flex flex-col bg-ground"
          : "relative flex h-full min-h-0 w-full flex-col bg-ground"
      }
    >
      <GraphLab
        graph={graph}
        search={search}
        onSearch={onSearch}
        title="Olympus"
        headingLevel="h2"
        telemetryMode="snapshot"
        headerLinks={
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-hairline-strong bg-panel px-2.5 text-micro font-medium text-ink-2 transition-colors hover:border-rule hover:text-ink"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5" aria-hidden="true">
              {expanded ? (
                <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
            <span>{expanded ? "Exit full screen" : "Full screen"}</span>
          </button>
        }
      />
    </div>
  );
}
