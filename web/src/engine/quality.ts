// A. Quality gate: how much can this image be trusted?
// Works on the raw file bytes plus the decoded size. Pure functions, unit-tested.

import type { Finding } from "./types";

export type FileKind = "png" | "jpeg" | "webp" | "other";

export interface QualityInfo {
  kind: FileKind;
  width: number;
  height: number;
  jpegQuality: number | null;   // estimated 1-100, null if not JPEG
  phoneSize: "exact" | "scaled" | "unusual";
  portrait: boolean;
  editorTag: string | null;     // editing app name found in the file
  aiTag: "made" | "edited" | null;   // the file says that AI made it, or changed it
  /** 0..1: how far fine pixel evidence can be trusted */
  pixelTrust: number;
  notes: string[];
}

export function sniffKind(b: Uint8Array): FileKind {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "webp";
  return "other";
}

// Standard JPEG luminance quantisation table (quality 50), in zig-zag order as stored in DQT.
const STD_LUMA = [
  16, 11, 12, 14, 12, 10, 16, 14, 13, 14, 18, 17, 16, 19, 24, 40, 26, 24, 22, 22, 24, 49, 35, 37, 29, 40, 58, 51, 61, 60, 57, 51,
  56, 55, 64, 72, 92, 78, 64, 68, 87, 69, 55, 56, 80, 109, 81, 87, 95, 98, 103, 104, 103, 62, 77, 113, 121, 112, 100, 120, 92, 101, 103, 99,
];

/** Estimate JPEG quality (IJG scale) from the first (luminance) quantisation table. */
export function estimateJpegQuality(b: Uint8Array): number | null {
  let i = 2;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xdb) {
      const pq = b[i + 4] >> 4;                // precision: 0 = 8-bit, 1 = 16-bit
      const table: number[] = [];
      for (let k = 0; k < 64; k++) table.push(pq ? (b[i + 5 + 2 * k] << 8) | b[i + 6 + 2 * k] : b[i + 5 + k]);
      // Inverse of the IJG scaling: q = (std*S + 50)/100, S = 5000/Q (Q<50) or 200-2Q.
      let sum = 0, n = 0;
      for (let k = 0; k < 64; k++) { sum += (table[k] * 100 - 50) / STD_LUMA[k]; n++; }
      const S = sum / n;
      const Q = S <= 0 ? 100 : S > 100 ? 5000 / S : (200 - S) / 2;
      return Math.max(1, Math.min(100, Math.round(Q)));
    }
    if (marker === 0xda) break;               // start of scan: no DQT found before image data
    i += 2 + len;
  }
  return null;
}

const EDITORS = ["Adobe Photoshop", "Photoshop", "Snapseed", "PicsArt", "GIMP", "Canva", "Lightroom", "Pixlr", "Photopea", "Fotor", "PhotoDirector", "Polarr", "Paint.NET", "Affinity Photo"];

/** Look for an editing app's name in metadata (PNG text chunks, EXIF/XMP) near the start of the file. */
export function findEditorTag(b: Uint8Array): string | null {
  const head = b.slice(0, Math.min(b.length, 256 * 1024));
  let s = "";
  for (let i = 0; i < head.length; i++) { const c = head[i]; s += c >= 32 && c < 127 ? String.fromCharCode(c) : " "; }
  for (const name of EDITORS) if (s.includes(name)) return name;
  return null;
}

/** The mark that AI image tools put in their files (IPTC "digital source type", also inside C2PA Content Credentials).
 *  It can sit at the end of a file, so all of it is searched. WhatsApp and screenshots remove it: no mark proves nothing. */
export function findAiTag(b: Uint8Array): "made" | "edited" | null {
  const s = new TextDecoder("latin1").decode(b);
  return /compositeWithTrainedAlgorithmicMedia/.test(s) ? "edited" : /\btrainedAlgorithmicMedia|Made with Google AI/.test(s) ? "made" : null;
}

// Common phone screen sizes in pixels (portrait width x height). Screenshots taken on a phone
// normally have exactly one of these sizes. Built from public phone specifications; to be
// extended from our own genuine screenshots.
export const PHONE_SIZES: [number, number][] = [
  [720, 1280], [720, 1520], [720, 1600], [720, 1612], [720, 1640], [720, 1650],
  [1080, 1920], [1080, 2160], [1080, 2220], [1080, 2280], [1080, 2310], [1080, 2340], [1080, 2376], [1080, 2392], [1080, 2400], [1080, 2408], [1080, 2412], [1080, 2460],
  [1220, 2712], [1240, 2772], [1260, 2800], [1280, 2856], [1344, 2992],
  [1440, 2560], [1440, 2960], [1440, 3040], [1440, 3088], [1440, 3120], [1440, 3200], [1440, 3216],
  [750, 1334], [828, 1792], [1125, 2436], [1242, 2208], [1242, 2688], [1170, 2532], [1179, 2556], [1284, 2778], [1290, 2796], [1206, 2622], [1320, 2868], [1080, 2340],
];

export function phoneSizeMatch(w: number, h: number): "exact" | "scaled" | "unusual" {
  const W = Math.min(w, h), H = Math.max(w, h);
  if (PHONE_SIZES.some(([a, b]) => a === W && b === H)) return "exact";
  // A landscape image that isn't an exact phone size is almost always a computer screenshot
  // (1366 x 768 has the same shape as a 1080 x 1920 phone, so shape alone can't decide).
  if (w > h) return "unusual";
  const r = H / W;
  if (PHONE_SIZES.some(([a, b]) => Math.abs(b / a - r) < 0.004)) return "scaled";
  return "unusual";
}

export function assessQuality(bytes: Uint8Array, width: number, height: number): QualityInfo {
  const kind = sniffKind(bytes);
  const jpegQuality = kind === "jpeg" ? estimateJpegQuality(bytes) : null;
  const phoneSize = phoneSizeMatch(width, height);
  const editorTag = findEditorTag(bytes), aiTag = findAiTag(bytes);
  const notes: string[] = [];
  let pixelTrust = 1;
  if (kind === "png") notes.push("Saved as PNG, the format phones use for screenshots (no detail lost).");
  if (kind === "jpeg") {
    if (jpegQuality !== null && jpegQuality < 70) { pixelTrust = 0; notes.push(`Strongly compressed (JPEG quality about ${jpegQuality}), probably by WhatsApp or by forwarding. Fine editing traces are lost.`); }
    else if (jpegQuality !== null && jpegQuality < 90) { pixelTrust = 0.5; notes.push(`Re-saved as JPEG (quality about ${jpegQuality}), probably by WhatsApp. Some fine detail is lost.`); }
    else notes.push("Saved as JPEG at high quality.");
  }
  if (kind === "webp") { pixelTrust = 0.5; notes.push("Saved as WebP, so it was re-saved by an app."); }
  if (phoneSize === "scaled") { pixelTrust = Math.min(pixelTrust, 0.5); notes.push(`Size ${width} x ${height} has a phone's shape but not a phone's exact size, so it was resized (WhatsApp does this).`); }
  if (phoneSize === "unusual") notes.push(`Size ${width} x ${height} does not match a phone screen: it may be cropped, or taken on a computer.`);
  if (Math.min(width, height) < 500) { pixelTrust = 0; notes.push("The image is very small, so details can't be checked reliably."); }
  return { kind, width, height, jpegQuality, phoneSize, portrait: height >= width, editorTag, aiTag, pixelTrust, notes };
}

export function qualityFindings(q: QualityInfo): Finding[] {
  const f: Finding[] = [];
  if (q.aiTag === "made") f.push({ id: "quality.ai_made", check: "quality", strength: "strong", title: "The file says that an AI tool made this picture.",
    why: "Some AI image tools write this mark into their pictures. A phone never writes it into a screenshot.", boxes: [] });
  if (q.aiTag === "edited") f.push({ id: "quality.ai_edited", check: "quality", strength: "medium", title: "The file says that AI was used to change this picture.",
    why: "Some editing tools write this mark. The change may be harmless, such as hiding a number, so ask for the original screenshot.", boxes: [] });
  if (q.editorTag)
    f.push({ id: "quality.editor_tag", check: "quality", strength: "medium",
      title: `The file contains the name of an editing app: ${q.editorTag}.`,
      why: "Phones don't write an editing app's name into a plain screenshot. It was probably opened and saved in that app.", boxes: [] });
  return f;
}
