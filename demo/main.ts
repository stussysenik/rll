import { parse, mount, audit } from "../src/index.ts";
import type { AuditReport, LayoutNode } from "../src/types.ts";

const NAVBAR_DSL = `Container(id: "navbar", flow: Row, distribute: SpaceBetween, align: Center) {
  Element(id: "logo", basis: Content)
  Group(id: "nav-links", flow: Row, gap: 4, visibility: Collapsible) {
    Element(id: "link-1")
    Element(id: "link-2")
    Element(id: "link-3")
  }
  Element(id: "cta-btn", basis: Content)
}`;

// The nav-links row cannot wrap, and its two links each claim 80% of the
// parent while refusing to shrink (80+80 = 160%). They cannot fit, cannot
// wrap, cannot shrink → real horizontal overflow the auditor must catch.
const BROKEN_DSL = `Container(id: "navbar", flow: Row, distribute: SpaceBetween, align: Center) {
  Element(id: "logo", basis: Content)
  Group(id: "nav-links", flow: Row, gap: 8, wrap: false) {
    Element(id: "link-1", basis: "80%", shrink: false)
    Element(id: "link-2", basis: "80%", shrink: false)
  }
  Element(id: "cta-btn", basis: Content)
}`;

const stage = document.getElementById("stage")!;
const dslInput = document.getElementById("dsl") as HTMLTextAreaElement;
const cssOut = document.getElementById("css-out")!;
const auditOut = document.getElementById("audit-out")!;
const errorOut = document.getElementById("parse-error")!;
const viewportSlider = document.getElementById("viewport") as HTMLInputElement;
const viewportLabel = document.getElementById("viewport-label")!;

dslInput.value = NAVBAR_DSL;

let currentNodes: LayoutNode[] = [];

function renderAudit(report: AuditReport): void {
  const badge = `<span class="badge ${report.status}">${report.status}</span>`;
  if (report.status === "pass") {
    auditOut.innerHTML = `${badge} — all spatial constraints satisfied.`;
    return;
  }
  const items = report.critiques
    .map(
      (c) => `
      <div class="critique">
        <div><span class="target">${c.target}</span> — expected: ${c.assertion}</div>
        <div><strong>Reality:</strong> ${c.reality}</div>
        <div class="hint">💡 ${c.fix_hint}</div>
      </div>`,
    )
    .join("");
  auditOut.innerHTML = `${badge} — ${report.critiques.length} violation(s)${items}`;
}

function run(): void {
  errorOut.textContent = "";
  stage.innerHTML = "";
  currentNodes = [];

  let nodes: LayoutNode[];
  try {
    nodes = parse(dslInput.value);
  } catch (e) {
    errorOut.textContent = e instanceof Error ? e.message : String(e);
    return;
  }

  const { css } = mount(nodes, stage);
  cssOut.textContent = css;
  currentNodes = nodes;
  reaudit();
}

function reaudit(): void {
  if (!currentNodes.length) return;
  renderAudit(audit(currentNodes, stage));
}

// Viewport resize triggers re-audit — simulates the feedback loop on breakpoints.
viewportSlider.addEventListener("input", () => {
  const w = viewportSlider.value;
  stage.style.width = `${w}px`;
  viewportLabel.textContent = `${w}px`;
  // Defow to next frame so layout settles before measuring.
  requestAnimationFrame(reaudit);
});

document.getElementById("run")!.addEventListener("click", run);
document.getElementById("broken")!.addEventListener("click", () => {
  dslInput.value = BROKEN_DSL;
  run();
});

// Initial run.
run();
