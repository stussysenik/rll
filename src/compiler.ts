// ─────────────────────────────────────────────────────────────────────────────
// Compiler: LayoutNode tree → CSS
//
// Maps every high-level constraint to deterministic, modern CSS. The LLM never
// touches CSS; it only declares relationships, and this module guarantees the
// output is syntactically valid and layout-safe.
// ─────────────────────────────────────────────────────────────────────────────

import type { Align, Basis, Distribute, LayoutNode } from "./types.ts";

const DISTRIBUTE_MAP: Record<Distribute, string> = {
  Start: "flex-start",
  Center: "center",
  End: "flex-end",
  SpaceBetween: "space-between",
  SpaceAround: "space-around",
  SpaceEvenly: "space-evenly",
};

const ALIGN_MAP: Record<Align, string> = {
  Start: "flex-start",
  Center: "center",
  End: "flex-end",
  Stretch: "stretch",
  Baseline: "baseline",
};

function basisToFlex(basis: Basis, grow: boolean, shrink: boolean): string {
  const g = grow ? 1 : 0;
  const s = shrink ? 1 : 0;
  switch (basis) {
    case "Content":
      return `${g} 0 content`;
    case "Fill":
      return `${g || 1} ${s || 1} 0%`;
    case "Auto":
      return `${g} ${s || 1} auto`;
    default: {
      // Percentage literal like "50%"
      return `${g} ${s} ${basis}`;
    }
  }
}

function compileNode(node: LayoutNode, lines: string[]): void {
  const selector = `[data-rll-id="${node.id}"]`;

  // Container layout model
  if (node.flow) {
    lines.push(`${selector} {`);
    switch (node.flow) {
      case "Row":
      case "Column":
        lines.push(`  display: flex;`);
        lines.push(`  flex-direction: ${node.flow === "Row" ? "row" : "column"};`);
        // Wrap prevents rigid overflow on small viewports — opt out with wrap: false.
        if (node.wrap !== false) lines.push(`  flex-wrap: wrap;`);
        if (node.distribute) lines.push(`  justify-content: ${DISTRIBUTE_MAP[node.distribute]};`);
        if (node.align) lines.push(`  align-items: ${ALIGN_MAP[node.align]};`);
        break;
      case "Grid":
        // Intrinsic responsive grid — no media queries needed.
        lines.push(`  display: grid;`);
        lines.push(`  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));`);
        if (node.align) lines.push(`  align-items: ${ALIGN_MAP[node.align]};`);
        break;
    }
    if (node.gap !== undefined) lines.push(`  gap: ${node.gap * 0.25}rem;`);
    lines.push(`}`);
  }

  // Per-element flex constraints (basis / grow / shrink)
  if (node.basis || node.grow || node.shrink) {
    lines.push(`${selector} {`);
    if (node.basis) {
      lines.push(`  flex: ${basisToFlex(node.basis, !!node.grow, !!node.shrink)};`);
    } else {
      if (node.grow) lines.push(`  flex-grow: 1;`);
      if (node.shrink) lines.push(`  flex-shrink: 1;`);
    }
    lines.push(`}`);
  }

  // Visibility semantics
  if (node.visibility && node.visibility !== "Visible") {
    lines.push(`${selector} {`);
    if (node.visibility === "Hidden") {
      lines.push(`  display: none;`);
    } else if (node.visibility === "Collapsible") {
      // Collapsible items yield first: they shrink below content size and
      // truncate rather than forcing siblings off-screen.
      lines.push(`  min-width: 0;`);
      lines.push(`  overflow: hidden;`);
      lines.push(`  text-overflow: ellipsis;`);
    }
    lines.push(`}`);
  }

  if (node.children) {
    for (const child of node.children) compileNode(child, lines);
  }
}

/** Compile a forest of layout nodes to a CSS stylesheet string. */
export function compile(nodes: LayoutNode[]): string {
  const lines: string[] = [];
  for (const node of nodes) compileNode(node, lines);
  return lines.join("\n");
}
