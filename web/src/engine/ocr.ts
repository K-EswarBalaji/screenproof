// C. Read the text, on the phone, with Tesseract.js (files served from /tesseract, no CDN).
import { createWorker, type Worker } from "tesseract.js";
import type { Box, OcrLine } from "./types";

let workerP: Promise<Worker> | null = null;
const BASE = new URL(import.meta.env.BASE_URL, location.href).href;

export function getWorker(): Promise<Worker> {
  if (!workerP) workerP = createWorker("eng", 1, {
    workerPath: BASE + "tesseract/worker.min.js",
    corePath: BASE + "tesseract/core",
    langPath: BASE + "tesseract/lang",
    gzip: true,
  });
  return workerP;
}

const toBox = (b: { x0: number; y0: number; x1: number; y1: number }, s: number, dx = 0, dy = 0): Box =>
  ({ x: b.x0 / s + dx, y: b.y0 / s + dy, w: (b.x1 - b.x0) / s, h: (b.y1 - b.y0) / s });

function prepare(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, scale: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  // Text readers work best with dark text on a light background: invert dark-mode screens.
  // After inverting, coloured panels (e.g. green chat bubbles) become mid-grey, and the reader's
  // layout step skips mid-grey blocks as pictures. So also lift mid-greys to white: text stays black.
  const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 16) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
  if (sum / (d.length / 16) < 110) {
    for (let i = 0; i < d.length; i += 4) {
      const inv = 255 - (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
      d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, ((inv - 40) * 255) / 130));
    }
    g.putImageData(img, 0, 0);
  }
  return c;
}

async function read(canvas: HTMLCanvasElement, scale: number, dx: number, dy: number, psm: string): Promise<OcrLine[]> {
  const w = await getWorker();
  await w.setParameters({ tessedit_pageseg_mode: psm as any, preserve_interword_spaces: "1", tessedit_char_whitelist: "" });
  const { data } = await w.recognize(canvas, {}, { blocks: true });
  const lines: OcrLine[] = [];
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) {
    const words = l.words.filter(wd => wd.text.trim()).map(wd => ({ text: wd.text, conf: wd.confidence, box: toBox(wd.bbox, scale, dx, dy) }));
    if (!words.length) continue;
    lines.push({ text: l.text.replace(/\s+/g, " ").trim(), conf: l.confidence, box: toBox(l.bbox, scale, dx, dy), words });
  }
  return lines;
}

const CLOCK = /^([01]?\d|2[0-3]):[0-5]\d$/;

/** Second try for the clock when the status bar sits on a coloured header (black or white on green).
 *  Measures how far each dot is from the bar's own colour, which gives dark text on white whatever
 *  the colours are. Accepted only if every read gives the same digits. */
async function rereadClock(src: HTMLCanvasElement, barH: number): Promise<OcrLine[]> {
  const w = Math.round(src.width * 0.4);
  const px = src.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, barH).data;
  const middle = (k: number) => { const v: number[] = []; for (let i = k; i < px.length; i += 4) v.push(px[i]); return v.sort((a, b) => a - b)[v.length >> 1]; };
  const bg = [middle(0), middle(1), middle(2)];
  const flat = document.createElement("canvas"); flat.width = w; flat.height = barH;
  const g = flat.getContext("2d", { willReadFrequently: true })!, img = g.createImageData(w, barH), d = img.data;
  const far = (i: number) => Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]);
  let max = 1; for (let i = 0; i < px.length; i += 4) max = Math.max(max, far(i));
  for (let i = 0; i < px.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 255 - Math.min(255, (far(i) * 255) / (max * 0.8)); d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const found: { text: string; box: Box }[] = [];
  for (const scale of [1080 / src.width * 1.5, 1080 / src.width * 2.5]) {
    const c = document.createElement("canvas"); c.width = Math.round(w * scale); c.height = Math.round(barH * scale);
    const q = c.getContext("2d", { willReadFrequently: true })!; q.imageSmoothingQuality = "high"; q.drawImage(flat, 0, 0, c.width, c.height);
    const word = (await read(c, scale, 0, 0, "11")).flatMap(l => l.words).find(x => /^([01]?\d|2[0-3]):?[0-5]\d$/.test(x.text));
    if (word) found.push({ text: word.text, box: word.box });
  }
  if (!found.length) return [];
  // The reader often drops the small ":". Re-read that spot alone: every read must give the same
  // digits, and the ":" must be seen at least once and always in the same place.
  const again = await rereadNumber(flat, found[0].box, "0123456789:", /^[0-9:]+$/);
  const all = [...found.map(f => f.text), ...(again?.readings ?? [])], digits = all[0].replace(":", "");
  const withColon = [...new Set(all.filter(t => t.includes(":")))];
  if (all.length < 4 || all.some(t => t.replace(":", "") !== digits) || withColon.length !== 1 || !CLOCK.test(withColon[0])) return [];
  const word = { text: withColon[0], conf: 90, box: found[0].box };
  return [{ text: word.text, conf: 90, box: word.box, words: [word] }];
}

/** Read the whole screen, plus the status bar separately at a larger size (its text is tiny). */
export async function readScreen(src: HTMLCanvasElement): Promise<OcrLine[]> {
  const W = src.width, H = src.height;
  const mainScale = W < 500 ? 3 : W < 1000 ? 2 : 1;          // the grey labels of very small pictures are missed at 2
  const main = await read(prepare(src, 0, 0, W, H, mainScale), mainScale, 0, 0, "3");
  const barH = Math.round(H * 0.055);
  const barScale = Math.max(2, Math.min(4, 2400 / W));
  const bar = await read(prepare(src, 0, 0, W, barH, barScale), barScale, 0, 0, "11");
  if (!bar.some(l => l.words.some(w => CLOCK.test(w.text) && w.conf >= 75))) bar.push(...await rereadClock(src, barH));
  // Keep main-pass lines outside the status bar; use the dedicated pass inside it.
  return [...bar, ...main.filter(l => l.box.y + l.box.h / 2 >= barH)].sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
}

/** Reads one strip of the picture on its own, as a single block of text. Thin grey words that the full-page reading skips are often found this way. */
export const readStrip = (src: HTMLCanvasElement, top: number, bottom: number, scale: number) =>
  read(prepare(src, 0, top, src.width, bottom - top, scale), scale, 0, top, "6");

/** Re-read one number (e.g. the big amount) on its own, allowing only digits, commas and points.
 *  The text reader doesn't know the rupee sign, which lowers its confidence for the whole line;
 *  reading just the digits gives a reliable value and confidence. */
export async function rereadNumber(src: HTMLCanvasElement, box: Box, chars = "0123456789,.", valid = /^[0-9][0-9,]*(\.[0-9]{1,2})?$/, enough: (readings: string[]) => boolean = () => false): Promise<{ text: string; conf: number; readings: string[] } | null> {
  const padX = box.h * 0.25, padY = box.h * 0.2;
  const sx = Math.max(0, box.x - padX), sy = Math.max(0, box.y - padY);
  const sw = Math.min(src.width - sx, box.w + 2 * padX), sh = Math.min(src.height - sy, box.h + 2 * padY);
  if (sw < 4 || sh < 4) return null;
  const w = await getWorker();
  await w.setParameters({ tessedit_pageseg_mode: "7" as any, tessedit_char_whitelist: chars });
  // Text readers are most sure at moderate text sizes: try a few and keep the most confident.
  let best: { text: string; conf: number } = { text: "", conf: -1 };
  const readings: string[] = [];
  for (const target of [28, 40, 56]) {
    const { data } = await w.recognize(prepare(src, sx, sy, sw, sh, target / box.h));
    const text = data.text.replace(/\s/g, "");
    readings.push(text);
    if (data.confidence > best.conf) best = { text, conf: data.confidence };
    if (enough(readings)) break;
  }
  await w.setParameters({ tessedit_char_whitelist: "" });
  const text = best.text;
  return valid.test(text) ? { ...best, readings } : null;
}
