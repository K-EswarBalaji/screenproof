// Check 3: phone and drawing.
// - Screen size compared with real phones (from the quality gate).
// - How the text was drawn: phones draw text with grey edges; Windows computers often draw text
//   with coloured edges (ClearType). Only measured on PNG files, because JPEG compression itself
//   adds colour around edges. EXPERIMENTAL: thresholds must be validated on genuine screenshots.

import type { Box, Finding } from "./types";
import type { QualityInfo } from "./quality";

export interface FringeStats { edgePixels: number; fringePixels: number; ratio: number }

const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const chroma = (r: number, g: number, b: number) => Math.max(r, g, b) - Math.min(r, g, b);

/** Count anti-aliased edge pixels between neutral dark text and a neutral light background,
 *  and how many of them are coloured. `data` is RGBA, row-major. */
export function colourFringe(data: Uint8ClampedArray | Uint8Array, width: number, height: number, boxes: Box[]): FringeStats {
  let edge = 0, fringe = 0;
  const px = (x: number, y: number) => { const i = (y * width + x) * 4; return [data[i], data[i + 1], data[i + 2]]; };
  for (const b of boxes) {
    const x0 = Math.max(1, Math.floor(b.x)), x1 = Math.min(width - 2, Math.ceil(b.x + b.w));
    const y0 = Math.max(0, Math.floor(b.y)), y1 = Math.min(height - 1, Math.ceil(b.y + b.h));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const [r, g, bl] = px(x, y);
      const L = lum(r, g, bl);
      if (L < 50 || L > 205) continue;
      const [lr, lg, lb] = px(x - 1, y), [rr, rg, rb] = px(x + 1, y);
      const Ll = lum(lr, lg, lb), Lr = lum(rr, rg, rb);
      const dark = Ll < Lr ? [lr, lg, lb] : [rr, rg, rb], light = Ll < Lr ? [rr, rg, rb] : [lr, lg, lb];
      if (lum(dark[0], dark[1], dark[2]) > 90 || lum(light[0], light[1], light[2]) < 190) continue;      // not a text edge
      if (chroma(dark[0], dark[1], dark[2]) > 30 || chroma(light[0], light[1], light[2]) > 20) continue; // coloured text or background
      edge++;
      if (chroma(r, g, bl) > 45) fringe++;
    }
  }
  return { edgePixels: edge, fringePixels: fringe, ratio: edge ? fringe / edge : 0 };
}

export function phoneFindings(q: QualityInfo, fringe: FringeStats | null): { findings: Finding[]; notes: string[] } {
  const findings: Finding[] = [], notes: string[] = [];
  if (q.phoneSize === "exact") notes.push(`Size ${q.width} x ${q.height} matches a real phone screen.`);
  if (q.phoneSize === "unusual" && !q.portrait)
    findings.push({ id: "phone.computer_size", check: "phone", strength: "weak",
      title: "This looks like a screenshot from a computer, not a phone.",
      why: "On a computer, the words on a web page (for example WhatsApp Web) can be changed easily before taking a screenshot.", boxes: [] });
  if (fringe) {
    if (fringe.edgePixels < 300) notes.push("Not enough plain dark-on-light text to check how the text was drawn.");
    else if (fringe.ratio > 0.25)
      findings.push({ id: "phone.coloured_text_edges", check: "phone", strength: "medium",
        title: "The text has faint coloured edges, the way Windows computers draw text.",
        why: "Phones draw text with grey edges. Coloured edges suggest the screen was made on a computer, for example on a fake-receipt website.", boxes: [] });
    else notes.push("Text edges look like a phone drew them.");
  } else if (q.kind !== "png") notes.push("How the text was drawn can only be checked on original PNG screenshots.");
  return { findings, notes };
}
