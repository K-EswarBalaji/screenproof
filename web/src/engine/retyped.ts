// Check 5: a retyped detail. A phone photo editor fakes a screenshot by painting over the amount, date or time and
// typing a new one on top. The painted patch is looked for, only around those details: a rectangle with four straight
// edges, just around the one detail, whose colour is slightly off from the background around it.
// A patch painted in exactly the background colour leaves no edge: that edit is missed.
// (A text-colour comparison was tried too and dropped: apps use near shades of one colour on purpose.)
import type { Box, Finding } from "./types";

type RGB = [number, number, number];
const dist = (a: RGB, b: RGB) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const FLAT = 10;              // JPEG noise on a flat colour (sum of the three channels)
const SUBTLE = [12, 150];     // a patch's colour step: above JPEG noise, below the step from a background to a header or to text
// shortcut: patches fainter than a step of 12 (near-white on white) are missed; 8 was tried on 25 Dec and found fewer (nearer JPEG noise wins), upgrade only with a better edge picker

function pixel(px: Uint8ClampedArray, W: number, x: number, y: number): RGB { const k = (y * W + x) * 4; return [px[k], px[k + 1], px[k + 2]]; }

/** The most common colour among some pixels, and the share of pixels close to it. */
function mode(cols: RGB[]): { c: RGB; share: number } {
  const n = new Map<number, number>(); let best = 0, key = 0;
  for (const c of cols) { const k = (c[0] >> 2) << 12 | (c[1] >> 2) << 6 | c[2] >> 2, v = (n.get(k) ?? 0) + 1; n.set(k, v); if (v > best) { best = v; key = k; } }
  const c: RGB = [(key >> 12) * 4 + 2, ((key >> 6) & 63) * 4 + 2, (key & 63) * 4 + 2];
  return { c, share: cols.length ? cols.filter(x => dist(x, c) <= FLAT).length / cols.length : 0 };   // counted with a tolerance: steps of 4 can split one colour
}

/** A painted rectangle around box b. others = the other text lines: a patch holds only the one detail (a card holds several). */
export function findPatch(px: Uint8ClampedArray, W: number, H: number, b: Box, others: Box[] = []): { rect: Box; inner: RGB; outer: RGB } | null {
  const h = b.h, mx = Math.round(Math.min(h * 2, W * 0.2)), my = Math.round(h * 0.8);   // wide sideways: a shorter new amount leaves a wider patch
  if (h < 8) return null;
  const X0 = Math.max(4, Math.round(b.x - mx)), X1 = Math.min(W - 5, Math.round(b.x + b.w + mx)), Y0 = Math.max(4, Math.round(b.y - my)), Y1 = Math.min(H - 5, Math.round(b.y + b.h + my));
  const P = (x: number, y: number) => pixel(px, W, x, y);
  // A step between two flat colours: flat for two pixels on each side, a subtle difference across (JPEG blurs the edge itself)
  const step = (a: RGB, a2: RGB, c: RGB, c2: RGB) => { const d = dist(a, c); return d >= SUBTLE[0] && d <= SUBTLE[1] && dist(a, a2) <= FLAT && dist(c, c2) <= FLAT; };
  const colRun = (x: number, y0: number, y1: number) => { let n = 0; for (let y = y0; y < y1; y++) if (step(P(x - 2, y), P(x - 3, y), P(x + 2, y), P(x + 3, y))) n++; return n; };
  const rowRun = (y: number, x0: number, x1: number) => { let n = 0; for (let x = x0; x < x1; x++) if (step(P(x, y - 2), P(x, y - 3), P(x, y + 2), P(x, y + 3))) n++; return n; };
  const best = (from: number, to: number, score: (v: number) => number) => { let at = -1, s = 0; for (let v = from; v <= to; v++) { const k = score(v); if (k > s) { s = k; at = v; } } return { at, s }; };
  const L = best(X0, Math.round(b.x + b.w * 0.15), x => colRun(x, Y0, Y1)), R = best(Math.round(b.x + b.w * 0.85), X1, x => colRun(x, Y0, Y1));
  if (L.at < 0 || R.at < 0 || L.s < h * 0.4 || R.s < h * 0.4) return null;
  // Top and bottom: the nearest edge to the text that runs most of the way across (a stronger one further off belongs to something else)
  const near = (from: number, to: number, dir: number) => { for (let y = from; dir < 0 ? y >= to : y <= to; y += dir) { const s = rowRun(y, L.at, R.at); if (s >= (R.at - L.at) * 0.6) return { at: y, s }; } return { at: -1, s: 0 }; };
  let T = near(Math.round(b.y + h * 0.3), Y0, -1), B = near(Math.round(b.y + h * 0.7), Y1, 1);
  // Text pressed against the patch can hide one of these edges: then the side edges' own length gives it, if they are very clear
  if ((T.at < 0) !== (B.at < 0)) {
    const ends = (x: number) => { let y0 = -1, y1 = -1; for (let y = Y0; y < Y1; y++) if (step(P(x - 2, y), P(x - 3, y), P(x + 2, y), P(x + 3, y))) { if (y0 < 0) y0 = y; y1 = y; } return [y0, y1]; };
    const [a, c] = [ends(L.at), ends(R.at)], y = T.at < 0 ? Math.max(a[0], c[0]) : Math.min(a[1], c[1]);
    if (T.at < 0) T = { at: y, s: 0 }; else B = { at: y, s: 0 };
    const rh = B.at - T.at;
    if (rh < h * 0.5 || colRun(L.at, T.at, B.at) < rh * 0.8 || colRun(R.at, T.at, B.at) < rh * 0.8) return null;
  }
  if (T.at < 0 || B.at < 0) return null;
  const rw = R.at - L.at, rh = B.at - T.at;
  // Both side edges run most of the height (top and bottom were found running most of the width) of the rectangle's sides
  if (colRun(L.at, T.at, B.at) < rh * 0.6 || colRun(R.at, T.at, B.at) < rh * 0.6) return null;   // letters and JPEG break up an edge a little
  if (rh > h * 2.5 || rw > W * 0.9) return null;
  if (others.some(o => { const cx = o.x + o.w / 2, cy = o.y + o.h / 2; return cx > L.at && cx < R.at && cy > T.at && cy < B.at; })) return null;
  // The same colour just inside all round, and the same colour just outside all round
  const ins: RGB[] = [], outs: RGB[] = [];
  for (let x = L.at + 4; x < R.at - 4; x += 2) { ins.push(P(x, T.at + 3), P(x, B.at - 3)); outs.push(P(x, T.at - 3), P(x, B.at + 3)); }
  for (let y = T.at + 4; y < B.at - 4; y += 2) { ins.push(P(L.at + 3, y), P(R.at - 3, y)); outs.push(P(L.at - 3, y), P(R.at + 3, y)); }
  const inner = mode(ins), outer = mode(outs);
  if (inner.share < 0.6 || outer.share < 0.5) return null;   // outside, a dashed line or a letter nearby may take a share
  const d = dist(inner.c, outer.c);
  return d >= SUBTLE[0] && d <= SUBTLE[1] ? { rect: { x: L.at, y: T.at, w: rw, h: rh }, inner: inner.c, outer: outer.c } : null;
}

/** Retyped-detail findings for the amount, date and time boxes; others = every other text line. */
export function retypedFindings(px: Uint8ClampedArray, W: number, H: number, targets: { what: string; box: Box }[], others: Box[]): Finding[] {
  return targets.flatMap(t => {
    const p = findPatch(px, W, H, t.box, others);
    return p ? [{ id: "retyped.patch", check: "retyped" as const, strength: "medium" as const, title: `The ${t.what} sits on a painted patch.`,
      why: "Around this text there is a rectangle in a slightly different colour from the background. That is what painting over a detail and typing a new one leaves behind.", boxes: [p.rect] }] : [];
  });
}
