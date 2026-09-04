// ─────────────────────────────────────────────────────────────────────────────
// Relational Layout Language — core types
// The AST the parser produces and the compiler/auditor consume.
// ─────────────────────────────────────────────────────────────────────────────

export type FlowDirection = "Row" | "Column" | "Grid";

export type Distribute =
  | "Start"
  | "Center"
  | "End"
  | "SpaceBetween"
  | "SpaceAround"
  | "SpaceEvenly";

export type Align = "Start" | "Center" | "End" | "Stretch" | "Baseline";

/** Intrinsic sizing hint — no raw pixels, only relationships. */
export type Basis = "Content" | "Fill" | "Auto" | `${number}%`;

export type Visibility = "Visible" | "Collapsible" | "Hidden";

export type NodeKind = "Container" | "Element" | "Group";

/**
 * A single layout node. This is the universal unit the whole pipeline speaks.
 * Deliberately tiny: an LLM only has to get these fields right to produce
 * a correct layout. No CSS properties leak into this structure.
 */
export interface LayoutNode {
  kind: NodeKind;
  id: string;
  flow?: FlowDirection;
  distribute?: Distribute;
  align?: Align;
  basis?: Basis;
  gap?: number;
  visibility?: Visibility;
  grow?: boolean;
  shrink?: boolean;
  wrap?: boolean;
  children?: LayoutNode[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Auditor feedback
// ─────────────────────────────────────────────────────────────────────────────

export interface Critique {
  target: string;
  assertion: string;
  reality: string;
  fix_hint: string;
}

export type AuditStatus = "pass" | "fail";

export interface AuditReport {
  status: AuditStatus;
  critiques: Critique[];
}
