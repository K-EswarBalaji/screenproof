// Shared types for the Phase 1 checker.

export interface Box { x: number; y: number; w: number; h: number }

export type Strength = "strong" | "medium" | "weak" | "info";

export type CheckId = "quality" | "edit" | "layout" | "retyped" | "phone" | "logic" | "memory";

export interface Finding {
  id: string;            // stable rule id, e.g. "logic.time_after_clock"
  check: CheckId;
  strength: Strength;
  title: string;         // one plain-language line: what is wrong
  why: string;           // why it matters
  boxes: Box[];          // where (image pixel coordinates)
}

export type CheckStatus = "ran" | "limited" | "skipped" | "not_built";

export interface CheckReport {
  check: CheckId;
  name: string;          // shown to the user
  status: CheckStatus;
  note: string;          // e.g. "Passed", "Skipped: image too compressed"
  findings: Finding[];
}

export interface OcrWord { text: string; conf: number; box: Box }
export interface OcrLine { text: string; conf: number; box: Box; words: OcrWord[] }

export type ScreenType = "payment" | "chat" | "unknown";

export type VerdictKind = "likely_fake" | "suspicious" | "no_problems" | "not_paid" | "inconclusive";

export interface Verdict {
  kind: VerdictKind;
  points: number;
  headline: string;
  advice: string[];
}
