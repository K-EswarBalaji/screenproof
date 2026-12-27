// Check 2: layout. Real apps line items up almost perfectly; an edited amount or name often breaks that.
// Items are compared with each other, not with fixed positions, so phone size and cropping don't matter.
// Learned from few genuine screenshots (Google Pay, PhonePe; BHIM from only 3; one phone), so every finding on those apps is
// weak evidence: it can never call a screenshot suspicious on its own. The centre-line rule for other apps is medium: on 92
// bank-confirmed receipts from the FIH26 set the amount was never more than 1% of the width off centre.
import type { Box, Finding, OcrLine } from "./types";

/** Left and right end of everything drawn in a strip of the image, between two x positions. */
export type Ink = (y: number, h: number, x0: number, x1: number) => { x0: number; x1: number } | null;
export interface LayoutResult { app: "Google Pay" | "PhonePe" | "BHIM" | null; checked: number; findings: Finding[]; note: string; amounts?: Box[] }

const TOL = 0.015;   // of the screen width: about 7 times the largest difference seen on genuine screens
const DATE_LINE = /^\W*\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4},?\s+\d{1,2}[:.]\d{2}\s*[ap]\.?m\.?\W*$/i;
const ANY_DATE = /^\W*\d{1,2}[ /.-]+([A-Za-z]{3,9}|\d{1,2})[ /.-]+\d{2,4},?\s+\d{1,2}[:.]\d{2}/;
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

export function checkLayout(lines: OcrLine[], W: number, ink: Ink): LayoutResult {
  const has = (r: RegExp) => lines.some(l => r.test(l.text)), find = (r: RegExp) => lines.find(l => r.test(l.text));
  const findings: Finding[] = [];
  const add = (title: string, boxes: Box[]) => findings.push({ id: "layout.out_of_line", check: "layout", strength: "weak", title,
    why: "The real app lines these up exactly. Text typed over a screenshot often ends up slightly out of place.", boxes });

  // Items one above the other that the app centres: each must sit on their common centre line
  const centred = (app: "Google Pay" | "BHIM", parts: (readonly [string, OcrLine | undefined])[], midOnly = false): LayoutResult => {
    const items = parts.flatMap(([what, l]) => {
      // midOnly: middle of the line only, so a coloured header edge just above or below doesn't count as ink
      const e = l && (midOnly ? ink(l.box.y + l.box.h * 0.3, l.box.h * 0.4, 0.04 * W, 0.96 * W) : ink(l.box.y, l.box.h, 0.04 * W, 0.96 * W));
      return l && e ? [{ what, box: l.box, mid: (e.x0 + e.x1) / 2 }] : [];
    });
    if (items.length < parts.length) return { app, checked: 0, findings, note: `Looks like ${app}, but not enough of the screen could be read to check its layout.` };
    const centre = median(items.map(i => i.mid));   // so one shifted item can never become the centre
    for (const i of items) if (Math.abs(i.mid - centre) > TOL * W) add(`The ${i.what} is not centred like the rest of this ${app} screen.`, [i.box]);
    return { app, checked: items.length, findings, note: `${app} layout: ${items.length} items compared.` };
  };

  if (has(/^\W*UPI (transaction ID|reference number)\W*$/i) && has(/\b(Completed|Pay again|Having issues)\b/i)) {
    // Google Pay: name, big amount and date are centred one above the other
    const date = lines.find(l => DATE_LINE.test(l.text)), name = date && lines.find(l => /^(to|from)\s/i.test(l.text) && l.box.y < date.box.y);
    const amount = date && name && lines.filter(l => l.box.y > name.box.y && l.box.y < date.box.y && /\d/.test(l.text)).sort((a, b) => b.box.h - a.box.h)[0];
    const status = date && name && lines.find(l => /\bCompleted\b/i.test(l.text) && l.box.y < date.box.y && l.box.y > name.box.y);
    return centred("Google Pay", [["name", name], ["amount", amount], ["status", status], ["date", date]]);
  }

  const title = find(/\bBHIM\b.*\bPayments App\b/i), paid = find(/^\W*Paid\W*$/i), idRow = find(/\bTransaction ID\b/i);
  if (title && paid && idRow) {
    // BHIM: app title, "Paid" and the big amount are centred in the green header
    const amount = lines.filter(l => l.box.y > paid.box.y && l.box.y < idRow.box.y && /\d/.test(l.text)).sort((a, b) => b.box.h - a.box.h)[0];
    return centred("BHIM", [["app title", title], ["word \"Paid\"", paid], ["amount", amount]], true);
  }

  if (has(/PhonePe\s+Transaction\s+ID/i) && has(/Transaction Successful/i)) {
    // PhonePe: the amount at the top and the amount beside the account end at the same right edge
    const who = find(/^\W*(Received from|Paid to)\W*$/i), acc = find(/^\W*(Credited to|Debited from)\W*$/i);
    const below = (l?: OcrLine) => l && lines.filter(x => x.box.y > l.box.y + l.box.h && x.box.y < l.box.y + l.box.h * 6 && /\d\W*$/.test(x.text)).sort((a, b) => a.box.y - b.box.y)[0];
    const ends = [below(who), below(acc)].flatMap(l => {
      const e = l && ink(l.box.y + l.box.h * 0.3, l.box.h * 0.4, 0.75 * W, 0.972 * W);
      return l && e ? [{ box: { x: e.x0, y: l.box.y, w: e.x1 - e.x0, h: l.box.h }, x1: e.x1 }] : [];
    });
    if (ends.length < 2) return { app: "PhonePe", checked: 0, findings, note: "Looks like PhonePe, but not enough of the screen could be read to check its layout." };
    if (Math.abs(ends[0].x1 - ends[1].x1) > TOL * W) add("The two amounts on this PhonePe screen don't end at the same right edge.", ends.map(e => e.box));
    return { app: "PhonePe", checked: 2, findings, note: "PhonePe layout: the two amounts compared.", amounts: ends.map(e => e.box) };
  }
  // Any other app: a title ("Payment successful"), the big amount and the date one above the other. When title and date share a
  // centre line, the app centres this block, so the amount must be on it too. An amount typed over the old one usually isn't.
  const head = find(/^\W*(payment|transaction|transfer|paid|money|sent)\b.*\b(success\w*|sent|completed)\W*$/i);
  const when = head && lines.find(l => ANY_DATE.test(l.text) && l.box.y > head.box.y);
  const big = when && lines.filter(l => l.box.y > head.box.y && l.box.y < when.box.y && /\d/.test(l.text) && l.box.h > head.box.h * 1.15).sort((a, b) => b.box.h - a.box.h)[0];
  if (big) {
    const [t, a, d] = [head, big, when].map(l => { const e = ink(l.box.y, l.box.h, 0.04 * W, 0.96 * W); return e ? (e.x0 + e.x1) / 2 : NaN; });
    if (Math.abs(t - d) < 0.01 * W) {
      if (Math.abs(a - (t + d) / 2) > TOL * W) findings.push({ id: "layout.amount_off_centre", check: "layout", strength: "medium",
        title: "The amount is not centred, but the lines above and below it are.",
        why: "Apps place these lines on one centre line. When someone replaces the amount with a longer or shorter one, it usually ends up to one side.", boxes: [big.box] });
      return { app: null, checked: 3, findings, note: "Title, amount and date compared with one centre line." };
    }
  }
  return { app: null, checked: 0, findings, note: "Not checked: ScreenProof only knows the layout of Google Pay, PhonePe and BHIM payment details so far." };
}

const WHEN = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\d[/.-]\d{1,2}[/.-]\d|\d{1,2}[:.]\d{2}|\b(today|yesterday|ago)\b/i;

/** The date wiped out, for example to use an old payment again: a finished payment with its reference number, no date or time
 *  anywhere below the status bar, and a completely empty gap under the big amount. textRows = rows of the gap that hold anything
 *  like text, so a date that is there but couldn't be read is never called missing.
 *  shortcut: a real app that shows no date at all would be warned about; none was seen so far, weaken this if one turns up. */
export function wipedDate(lines: OcrLine[], H: number, amount: Box | null, textRows: (y0: number, y1: number) => number): Finding | null {
  const body = lines.filter(l => l.box.y > H * 0.055), noMoney = (t: string) => t.replace(/(\brs\.?|₹)\s*\d[\d,.]*/gi, "");   // "Rs 570.00" isn't a time
  if (!amount || body.some(l => WHEN.test(noMoney(l.text))) || !body.some(l => /(?<!\d)\d{12}(?!\d)/.test(l.text))) return null;
  if (!body.some(l => /\b(success\w*|sent|completed|paid)\b/i.test(l.text))) return null;
  const bottom = amount.y + amount.h, next = body.filter(l => l.box.y > bottom).sort((a, b) => a.box.y - b.box.y)[0];
  if (!next || /\d/.test(next.text)) return null;   // a line with digits may be the date, badly read
  const y0 = bottom + amount.h * 0.15, y1 = next.box.y - next.box.h * 0.6;
  if (y1 - y0 < amount.h * 1.5 || textRows(y0, y1) > 0) return null;
  return { id: "layout.no_date", check: "layout", strength: "medium", title: "This payment shows no date or time, and there is an empty gap below the amount.",
    why: "Payment apps show when a payment was made. Someone who uses an old payment again may wipe the date out.", boxes: [{ x: amount.x, y: y0, w: amount.w, h: y1 - y0 }] };
}

/** Counts the rows between two heights that hold something like text: many colour changes along the row (a card's edge has two). */
export function textRowCounter(px: Uint8ClampedArray, W: number, H: number) {
  return (y0: number, y1: number): number => {
    let rows = 0;
    for (let y = Math.max(0, Math.round(y0)); y < Math.min(H, Math.round(y1)); y++) {
      let n = 0;
      for (let x = Math.round(W * 0.05) + 1; x < W * 0.95; x++) { const k = (y * W + x) * 4; if (Math.abs(px[k] - px[k - 4]) + Math.abs(px[k + 1] - px[k - 3]) + Math.abs(px[k + 2] - px[k - 2]) > 36) n++; }
      if (n >= 6) rows++;
    }
    return rows;
  };
}

/** The amount on which all re-reads agree, allowing only for the rupee sign read as one extra first digit. */
export function agreedAmount(readings: string[]): string | null {
  const s = [...readings].sort((a, b) => a.length - b.length)[0];
  return s && /^\d[\d,]*(\.\d{1,2})?$/.test(s) && readings.every(t => t === s || (t.length === s.length + 1 && /^[237]/.test(t) && t.endsWith(s))) ? s : null;   // the sign reads as 2, 3 or 7
}

/** The big amount, when the rupee sign was read as an extra first digit in only some of the readings ("34,500" and "4,500").
 *  Both values stay possible: if the rest of the screen has one of them, that is the amount, so nobody is accused because of
 *  the sign. null = can't be settled, because the rest of the screen shows no other amount or writes it in words. */
export function settleAmount(readings: string[], others: string[]): string | null {
  const short = agreedAmount(readings), n = (t: string) => parseFloat(t.replace(/,/g, ""));
  const shown = others.flatMap(t => [...t.replace(/₹/g, " Rs ").matchAll(/(?:\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d{1,2})?)/gi)].map(m => n(m[1])));
  if (!short || !shown.length || others.some(t => /\brupees?\b/i.test(t))) return null;
  return readings.find(t => shown.includes(n(t))) ?? short;
}

/** The tall shapes (digits and the rupee sign) in an RGBA crop of one number, left to right. Dots, commas and thin lines are
 *  under half the tallest shape and are left out. Shapes that touch count as one, so there can only be too few. */
function tallShapes(px: Uint8ClampedArray, w: number, h: number) {
  const lum = (k: number) => (px[k] * 3 + px[k + 1] * 6 + px[k + 2]) / 10, bg = lum(0);
  const ink = (x: number, y: number) => Math.abs(lum((y * w + x) * 4) - bg) > 100;
  type Shape = { x0: number; x1: number; top: number; bottom: number };
  const segs: Shape[] = []; let cur: Shape | null = null;
  for (let x = 0; x < w; x++) {
    let top = -1, bottom = -1;
    for (let y = 0; y < h; y++) if (ink(x, y)) { if (top < 0) top = y; bottom = y; }
    if (top >= 0) cur = cur ? { x0: cur.x0, x1: x + 1, top: Math.min(cur.top, top), bottom: Math.max(cur.bottom, bottom) } : { x0: x, x1: x + 1, top, bottom };
    else if (cur) { segs.push(cur); cur = null; }
  }
  if (cur) segs.push(cur);
  const tallest = Math.max(0, ...segs.map(s => s.bottom - s.top + 1));
  return { shapes: segs.filter(s => s.bottom - s.top + 1 >= tallest / 2), ink };
}
export const countGlyphs = (px: Uint8ClampedArray, w: number, h: number): number => tallShapes(px, w, h).shapes.length;

/** Where the number starts after a rupee sign (left edge of the second shape), or null when the first shape isn't one.
 *  The sign has two full-width bars in its upper half; 2, 3 and 7, the digits it is mistaken for, never do (461 of 464 signs, 0 of 497 digits). */
export function afterRupeeSign(px: Uint8ClampedArray, w: number, h: number): number | null {
  const { shapes: [s, next], ink } = tallShapes(px, w, h);
  if (!s || !next) return null;
  let bars = 0, on = false;
  for (let y = s.top; y <= s.top + (s.bottom - s.top + 1) / 2; y++) {
    let n = 0; for (let x = s.x0; x < s.x1; x++) if (ink(x, y)) n++;
    const full = n / (s.x1 - s.x0);
    if (!on && full >= 0.8) { on = true; bars++; } else if (on && full < 0.7) on = false;
  }
  return bars === 2 ? next.x0 : null;
}

/** The read whose digit count fits the shapes drawn: one shape is the rupee sign, the rest are digits.
 *  Needs two reads to agree on it, or the other reads to differ from it only by the sign read as a first digit. */
export function amountByGlyphs(reads: string[], glyphs: number): string | null {
  const digits = (t: string) => t.replace(/\D/g, "").length;
  const fit = reads.filter(t => /^\d[\d,]*(\.\d{1,2})?$/.test(t) && digits(t) === glyphs - 1);
  const values = [...new Set(fit)], short = agreedAmount(reads);
  return values.length !== 1 ? null : fit.length >= 2 || short === values[0] ? values[0] : null;
}

/** PhonePe shows the amount twice. Both values come from digits-only re-reads that agreed with each other.
 *  The rupee sign is sometimes read as an extra first digit ("3410" for Rs 410), so one value may have one more
 *  digit in front. A digit added at the end, or changed, can't be explained that way. */
export function compareAmounts(a: string, b: string, boxes: Box[], app: "PhonePe" | "Google Pay" = "PhonePe"): Finding | null {
  const n = (t: string) => t.replace(/,/g, "").replace(/\.00$/, ""), x = n(a), y = n(b);
  // The rupee sign comes out as 2, 3 or 7 (seen on real screenshots); any other extra first digit is a real difference ("860" vs "60")
  const [long, short] = x.length >= y.length ? [x, y] : [y, x];
  if (long === short || (long.length === short.length + 1 && /^[237]/.test(long) && long.endsWith(short))) return null;
  return { id: "logic.phonepe_amounts", check: "logic", strength: "medium",
    title: `The two amounts on this ${app} screen are not the same.`,
    why: app === "PhonePe" ? "PhonePe normally shows the same amount at the top and beside the bank account."
      : "Google Pay writes the same amount in the big number and in the sentence \"Payment of ... completed\".", boxes };
}

/** Shrinks a box to the rows that really contain drawing (a text line can be much taller than its number). */
export function tighten(b: Box, px: Uint8ClampedArray, W: number, H: number): Box {
  const ink = inkFinder(px, W, H); let top = -1, bottom = -1;
  const x0 = Math.max(0, Math.floor(b.x)), x1 = Math.min(W, Math.ceil(b.x + b.w)), y0 = Math.max(0, Math.floor(b.y)), y1 = Math.min(H, Math.ceil(b.y + b.h));
  const all = ink(y0, y1 - y0, x0, x1); if (!all) return b;
  const at = (x: number, y: number) => { const k = (y * W + x) * 4; return [px[k], px[k + 1], px[k + 2]]; };
  const bg = at(x0, y0);
  for (let y = y0; y < y1; y++) {
    let n = 0;
    for (let x = x0; x < x1; x++) { const c = at(x, y); if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 120) n++; }
    if (n >= 2) { if (top < 0) top = y; bottom = y; }
  }
  return top < 0 ? b : { x: b.x, y: top, w: b.w, h: bottom - top + 1 };
}

/** Ink finder for a real image: a column counts if something in it differs clearly from the strip's own background. */
export function inkFinder(px: Uint8ClampedArray, W: number, H: number): Ink {
  return (y, h, x0, x1) => {
    const t = Math.max(0, Math.round(y)), b = Math.min(H, Math.round(y + h)), l = Math.max(0, Math.round(x0)), r = Math.min(W, Math.round(x1));
    if (b - t < 3 || r - l < 3) return null;
    const count = new Map<number, number>();
    for (let j = t; j < b; j += 2) for (let i = l; i < r; i += 2) { const k = (j * W + i) * 4, c = ((px[k] >> 3) << 10) | ((px[k + 1] >> 3) << 5) | (px[k + 2] >> 3); count.set(c, (count.get(c) ?? 0) + 1); }
    const top = [...count].sort((a, c) => c[1] - a[1])[0][0], bg = [(top >> 10) << 3, ((top >> 5) & 31) << 3, (top & 31) << 3].map(v => v + 4);
    let first = -1, last = -1;
    for (let i = l; i < r; i++) {
      let n = 0;
      for (let j = t; j < b; j++) { const k = (j * W + i) * 4; if (Math.abs(px[k] - bg[0]) + Math.abs(px[k + 1] - bg[1]) + Math.abs(px[k + 2] - bg[2]) > 120) n++; }
      if (n >= 2) { if (first < 0) first = i; last = i; }
    }
    return first < 0 ? null : { x0: first, x1: last + 1 };
  };
}
