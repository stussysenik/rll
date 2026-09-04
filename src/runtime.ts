// ─────────────────────────────────────────────────────────────────────────────
// Runtime: LayoutNode tree → live DOM + injected stylesheet
// ─────────────────────────────────────────────────────────────────────────────

import type { LayoutNode } from "./types.ts";
import { compile } from "./compiler.ts";

const STYLE_ID = "rll-stylesheet";

function nodeToElement(node: LayoutNode, doc: Document): HTMLElement {
  const el = doc.createElement("div");
  el.setAttribute("data-rll-id", node.id);

  // Elements can carry text content for demo purposes (id-as-label fallback).
  if (node.kind === "Element" && !node.children?.length) {
    el.textContent = node.id;
  }

  if (node.children) {
    for (const child of node.children) {
      el.appendChild(nodeToElement(child, doc));
    }
  }
  return el;
}

function injectStyles(css: string, doc: Document): void {
  let style = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = doc.createElement("style");
    style.id = STYLE_ID;
    doc.head.appendChild(style);
  }
  style.textContent = css;
}

export interface MountResult {
  root: HTMLElement;
  css: string;
}

/**
 * Mount a layout tree into a container. Returns the root element and the CSS
 * that was injected (useful for inspection / the auditor loop).
 */
export function mount(
  nodes: LayoutNode[],
  container: HTMLElement,
  doc: Document = document,
): MountResult {
  const css = compile(nodes);
  injectStyles(css, doc);

  const root = doc.createElement("div");
  root.setAttribute("data-rll-root", "");
  for (const node of nodes) {
    root.appendChild(nodeToElement(node, doc));
  }
  container.appendChild(root);

  return { root, css };
}
