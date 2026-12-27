import type { OcrLine } from "../src/engine/types";

/** Build an OCR line at a given height on a 1080 x 2400 screen. */
export function L(text: string, y: number, opts: { h?: number; conf?: number; x?: number } = {}): OcrLine {
  const h = opts.h ?? 40, conf = opts.conf ?? 95, x = opts.x ?? 60;
  const words = text.split(" ").map((t, i) => ({ text: t, conf, box: { x: x + i * 80, y, w: 70, h } }));
  return { text, conf, box: { x, y, w: 900, h }, words };
}
export const H = 2400;
export const NOW = new Date(2026, 11, 10, 15, 0);   // 10 Dec 2026, 15:00 (a Thursday)
