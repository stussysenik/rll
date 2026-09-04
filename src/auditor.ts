// ─────────────────────────────────────────────────────────────────────────────
// Auditor: rendered DOM → semantic critique
//
// Translates raw geometry into the natural-language feedback an LLM needs.
// Never sends pixel coordinates — only relationship violations + fix hints.
// ─────────────────────────────────────────────────────────────────────────────

import type { Critique, LayoutNode, AuditReport } from "./types.ts";

function overflowAmount(parent: Element, childEl: Element): { x: number; y: number } {
  const p = parent.getBoundingClientRect();
  const c = childEl.getBoundingClientRect();
  return {
    x: Math.max(0, c.right - p.right) + Math.max(0, p.left - c.left),
    y: Math.max(0, c.bottom - p.bottom) + Math.max(0, p.top - c.top),
  };
}

function px(n: number): string {
  return `${Math.round(n)}px`;
}

/**
 * Audit a mounted layout tree against its rendered DOM.
 * Walks the AST, finds each node's rendered element, and checks spatial
 * promises (children stay inside parent, no unexpected overflow).
 */
export function audit(nodes: LayoutNode[], root: HTMLElement): AuditReport {
  const critiques: Critique[] = [];

  const check = (node: LayoutNode): void => {
    const el = root.querySelector(`[data-rll-id="${node.id}"]`);
    if (!el) return;

    if (node.children && node.children.length > 0) {
      for (const child of node.children) {
        const childEl = root.querySelector(`[data-rll-id="${child.id}"]`);
        if (!childEl) continue;

        const { x, y } = overflowAmount(el, childEl);
        if (x > 1 || y > 1) {
          // Report the parent's width — that's the actual constraint the child
          // violated, not the browser viewport (which is irrelevant if the
          // layout lives in an embedded stage).
          const parentWidth = Math.round(el.getBoundingClientRect().width);
          const axis = x > y ? "horizontally" : "vertically";
          const amount = Math.round(Math.max(x, y));

          const fixHints: string[] = [];
          if (node.flow === "Row") {
            fixHints.push("Change parent flow to Column");
            fixHints.push("Mark overflowing child visibility as Collapsible");
          }
          if (child.basis && child.basis !== "Content") {
            fixHints.push(`Change '${child.id}' basis from ${child.basis} to Content`);
          }
          if (child.shrink === false) {
            fixHints.push(`Allow '${child.id}' to shrink (shrink: true)`);
          }
          fixHints.push("Reduce child gap or basis");

          critiques.push({
            target: child.id,
            assertion: `Must sit entirely inside parent '${node.id}'`,
            reality: `Overflowed ${axis} by ${amount}px inside a ${px(parentWidth)} parent.`,
            fix_hint: fixHints[0] ?? "Reduce child size or allow wrapping",
          });
        }
        check(child);
      }
    }
  };

  for (const node of nodes) check(node);

  return { status: critiques.length ? "fail" : "pass", critiques };
}
