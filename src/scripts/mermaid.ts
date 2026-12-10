let diagrams: HTMLPreElement[] = [];
const captured = new WeakSet<HTMLPreElement>();
const diagramPadding = 10;

let dialog: HTMLDialogElement | null = null;

function uniqueMermaidId(): string {
	const random =
		globalThis.crypto?.randomUUID?.() ??
		`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
	return `mermaid-${random}`;
}

function captureDiagramSource(diagram: HTMLPreElement): void {
	if (captured.has(diagram)) return;
	diagram.setAttribute("data-diagram", diagram.textContent as string);
	captured.add(diagram);
}

function showRenderError(diagram: HTMLPreElement): void {
	captureDiagramSource(diagram);
	diagram.textContent = "Diagram failed to render.";
	diagram.setAttribute("data-error", "true");
	diagram.setAttribute("data-processed", "true");
}

function getDialog(): HTMLDialogElement {
	if (dialog) return dialog;
	dialog = document.createElement("dialog");
	dialog.className = "mermaid-dialog";
	dialog.innerHTML = `
		<div class="mermaid-dialog-body"></div>
		<button class="mermaid-dialog-close" aria-label="Close">
			<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<line x1="18" y1="6" x2="6" y2="18"></line>
				<line x1="6" y1="6" x2="18" y2="18"></line>
			</svg>
		</button>
	`;
	document.body.appendChild(dialog);
	dialog.addEventListener("click", (e) => {
		if (e.target === dialog) {
			dialog?.close();
			document.documentElement.style.overflow = "";
		}
	});
	dialog.querySelector(".mermaid-dialog-close")?.addEventListener("click", () => {
		dialog?.close();
		document.documentElement.style.overflow = "";
	});
	dialog.addEventListener("close", () => {
		document.documentElement.style.overflow = "";
	});
	return dialog;
}

function openDiagram(container: HTMLElement) {
	const d = getDialog();
	const clone = container.cloneNode(true) as HTMLElement;
	clone.querySelector(".mermaid-expand")?.remove();
	const svg = clone.querySelector("svg");
	if (svg) {
		svg.removeAttribute("style");
		svg.setAttribute("width", "100%");
		// `auto` is a CSS length, not an SVG one: as an attribute the browser
		// rejects it and logs an error. Set as a style, it is the same layout.
		svg.removeAttribute("height");
		svg.style.height = "auto";
	}
	const body = d.querySelector(".mermaid-dialog-body");
	if (!body) return;
	body.replaceChildren(clone);
	document.documentElement.style.overflow = "hidden";
	d.showModal();
}

function wrapDiagram(diagram: HTMLPreElement) {
	if (diagram.parentElement?.classList.contains("mermaid-container")) return;
	const container = document.createElement("div");
	container.className = "mermaid-container";
	diagram.parentNode?.insertBefore(container, diagram);
	container.appendChild(diagram);

	const expandBtn = document.createElement("button");
	expandBtn.className = "mermaid-expand";
	expandBtn.setAttribute("aria-label", "Expand diagram");
	expandBtn.setAttribute("title", "Expand diagram");
	expandBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<polyline points="15 3 21 3 21 9"></polyline>
		<polyline points="9 21 3 21 3 15"></polyline>
		<line x1="21" y1="3" x2="14" y2="10"></line>
		<line x1="3" y1="21" x2="10" y2="14"></line>
	</svg>`;
	expandBtn.addEventListener("click", () => openDiagram(container));
	container.appendChild(expandBtn);
}

function fitSvgToContents(svg: SVGSVGElement): void {
	let bounds: DOMRect;
	try {
		bounds = svg.getBBox();
	} catch {
		return;
	}
	if (
		![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite) ||
		bounds.width <= 0 ||
		bounds.height <= 0
	) {
		return;
	}
	const width = bounds.width + diagramPadding * 2;
	const height = bounds.height + diagramPadding * 2;
	const viewBox = svg.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
	if (
		viewBox?.length === 4 &&
		viewBox.every(Number.isFinite) &&
		viewBox[2] <= width * 2 &&
		viewBox[3] <= height * 2
	) {
		return;
	}
	svg.setAttribute(
		"viewBox",
		`${bounds.x - diagramPadding} ${bounds.y - diagramPadding} ${width} ${height}`,
	);
	svg.style.maxWidth = `${width}px`;
}

async function render() {
	diagrams.forEach(captureDiagramSource);
	let mermaid: typeof import("mermaid").default;
	try {
		({ default: mermaid } = await import("mermaid"));
	} catch (e) {
		diagrams.forEach(showRenderError);
		console.error("Mermaid load failed:", e);
		return;
	}

	const isLight = document.documentElement.getAttribute("data-mode") !== "dark";
	const fontFamily =
		getComputedStyle(document.documentElement).getPropertyValue("--nb-font-sans").trim() ||
		"system-ui, -apple-system, sans-serif";

	// The site palette as solid colours, since Mermaid derives shades from
	// these and cannot read an alpha: paper, sheet and bone under ink in
	// light, the teal steps under paper in dark. A grey here is an ink alpha
	// flattened onto its ground (#c6c4c0 is ink at 20% on paper, #788d89 paper
	// at 45% on teal-2). Lines and titles take the accent that reads on the
	// ground: forest on paper, lime on teal.
	const themeVariables = isLight
		? {
				darkMode: false,
				fontFamily,
				fontSize: "13px",
				background: "#fdfcfb",
				mainBkg: "#f5f2ee",
				primaryColor: "#f5f2ee",
				primaryBorderColor: "#1a6b3c",
				primaryTextColor: "#0a0a0a",
				secondaryColor: "#f0ede8",
				secondaryBorderColor: "#8b8a87",
				secondaryTextColor: "#0a0a0a",
				tertiaryColor: "#ede6d9",
				tertiaryBorderColor: "#c6c4c0",
				tertiaryTextColor: "#0a0a0a",
				clusterBkg: "#f0ede8",
				clusterBorder: "#c6c4c0",
				titleColor: "#124a2a",
				lineColor: "#1a6b3c",
				textColor: "#0a0a0a",
				edgeLabelBackground: "#fdfcfb",
				labelBackground: "#fdfcfb",
				actorBkg: "#f5f2ee",
				actorBorder: "#1a6b3c",
				actorTextColor: "#0a0a0a",
				actorLineColor: "#8b8a87",
				signalColor: "#124a2a",
				signalTextColor: "#0a0a0a",
				labelBoxBkgColor: "#f0ede8",
				labelBoxBorderColor: "#c6c4c0",
				labelTextColor: "#0a0a0a",
				loopTextColor: "#4c4b4a",
				noteBkgColor: "#ede6d9",
				noteBorderColor: "#1a6b3c",
				noteTextColor: "#0a0a0a",
				activationBkgColor: "#ede6d9",
				activationBorderColor: "#1a6b3c",
			}
		: {
				darkMode: true,
				fontFamily,
				fontSize: "13px",
				background: "#123b36",
				mainBkg: "#17453f",
				primaryColor: "#17453f",
				primaryBorderColor: "#8bc540",
				primaryTextColor: "#f5f2ee",
				secondaryColor: "#0d2e2b",
				secondaryBorderColor: "#788d89",
				secondaryTextColor: "#f5f2ee",
				tertiaryColor: "#0a2623",
				tertiaryBorderColor: "#4d6b66",
				tertiaryTextColor: "#f5f2ee",
				clusterBkg: "#0d2e2b",
				clusterBorder: "#4d6b66",
				titleColor: "#a6da6e",
				lineColor: "#8bc540",
				textColor: "#f5f2ee",
				edgeLabelBackground: "#123b36",
				labelBackground: "#123b36",
				actorBkg: "#17453f",
				actorBorder: "#8bc540",
				actorTextColor: "#f5f2ee",
				actorLineColor: "#788d89",
				signalColor: "#8bc540",
				signalTextColor: "#f5f2ee",
				labelBoxBkgColor: "#17453f",
				labelBoxBorderColor: "#788d89",
				labelTextColor: "#f5f2ee",
				loopTextColor: "#ccd1cd",
				noteBkgColor: "#0a2623",
				noteBorderColor: "#8bc540",
				noteTextColor: "#f5f2ee",
				activationBkgColor: "#0a2623",
				activationBorderColor: "#8bc540",
			};

	try {
		mermaid.initialize({
			startOnLoad: false,
			theme: "base",
			themeVariables,
			flowchart: {
				htmlLabels: true,
				useMaxWidth: true,
				curve: "basis",
				padding: 14,
			},
			sequence: {
				useMaxWidth: true,
				boxMargin: 8,
				noteMargin: 10,
				messageMargin: 32,
				mirrorActors: false,
			},
		});
	} catch (e) {
		diagrams.forEach(showRenderError);
		console.error("Mermaid initialize failed:", e);
		return;
	}

	for (const diagram of diagrams) {
		try {
			const def = diagram.getAttribute("data-diagram") as string;
			const { svg } = await mermaid.render(uniqueMermaidId(), def);
			diagram.innerHTML = svg;
			diagram.removeAttribute("data-error");
			wrapDiagram(diagram);
			const svgElement = diagram.querySelector("svg");
			if (svgElement) fitSvgToContents(svgElement);
			diagram.setAttribute("data-processed", "true");
		} catch (e) {
			showRenderError(diagram);
			console.error("Mermaid render failed:", e);
		}
	}
}

const obs = new MutationObserver(() => {
	if (diagrams.length > 0) render();
});

obs.observe(document.documentElement, {
	attributes: true,
	attributeFilter: ["data-mode"],
});

function setup() {
	diagrams = Array.from(document.querySelectorAll<HTMLPreElement>("pre.mermaid"));
	dialog = null;
	if (diagrams.length > 0) render();
}

document.addEventListener("astro:page-load", setup);
