// The Phase 1 pipeline in the browser: A quality gate -> B recognise -> C read text ->
// checks 1-4 -> seen-before memory -> D weigh -> E verdict.
import type { Box, CheckReport, OcrLine, ScreenType, Verdict } from "./types";
import { assessQuality, qualityFindings, type QualityInfo } from "./quality";
import { readScreen, readStrip, rereadNumber } from "./ocr";
import { recogniseScreen } from "./recognise";
import { agreedTime, checkLogic } from "./logic";
import { afterRupeeSign, checkLayout, agreedAmount, amountByGlyphs, compareAmounts, countGlyphs, inkFinder, settleAmount, textRowCounter, tighten, wipedDate } from "./layout";
import { colourFringe, phoneFindings } from "./phone";
import { retypedFindings } from "./retyped";
import { findSeen, fingerprint, loadMemory, remember, type SeenMatch } from "./memory";
import { claimFromText, factsFrom, type Facts, type PaymentClaim } from "./match";
import { weigh } from "./weigh";

export interface Analysis {
  verdict: Verdict;
  reports: CheckReport[];
  screen: ScreenType;
  screenReason: string;
  quality: QualityInfo;
  lines: OcrLine[];
  claim: PaymentClaim;
  facts: Facts;                  // what a payment screen says, for the user to compare
  seen: SeenMatch | null;
  imageUrl: string;
  width: number;
  height: number;
  ms: number;
  headlineRead: { text: string; conf: number; readings: string[] } | null;   // digits-only re-read of the big amount (debug)
}

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export type Step = "quality" | "reading" | "checking" | "done";

/** A phone screenshot is about 2 to 3 million pixels. A huge picture would freeze or crash the browser tab, so it is refused. */
export const MAX_PIXELS = 40e6, MAX_SIDE = 10000;
export class TooLarge extends Error {}

export async function analyze(file: Blob, onStep: (s: Step) => void = () => {}, now = new Date()): Promise<Analysis> {
  const t0 = performance.now();
  onStep("quality");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const bmp = await createImageBitmap(file);
  if (bmp.width * bmp.height > MAX_PIXELS || Math.max(bmp.width, bmp.height) > MAX_SIDE) { bmp.close(); throw new TooLarge(); }
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width; canvas.height = bmp.height;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0);
  const quality = assessQuality(bytes, canvas.width, canvas.height);

  onStep("reading");
  const lines = await readScreen(canvas);

  // The big headline amount: re-read its digits on their own (the rupee sign confuses the reader).
  const H = canvas.height;
  let headlineRead: { text: string; conf: number; readings: string[] } | null = null;
  let headlineValue: string | null = null;
  const biggest = (ls: OcrLine[]) => ls.filter(l => l.box.y > H * 0.1 && l.box.y < H * 0.6 && /\d/.test(l.text) && l.words.length <= 2)
    .sort((a, b) => b.box.h - a.box.h)[0];
  let headline = biggest(lines);
  // The full-page reading sometimes skips the big number completely. Google Pay writes it just below "To <name>": read that strip alone.
  const name = lines.find(l => l.box.y > H * 0.1 && l.box.y < H * 0.5 && /^(to|from)\s/i.test(l.text));
  if (name && !(headline && headline.box.h > H * 0.025)) {
    const top = name.box.y + name.box.h * 1.3, next = lines.find(l => l.box.y > top + H * 0.025);
    const found = next && biggest(await readStrip(canvas, Math.round(top), Math.round(Math.min(next.box.y, top + H * 0.2)), 0.5));
    if (found && found.box.h > H * 0.025) { headline = found; lines.push(found); lines.sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x); }
  }
  if (headline && headline.box.h > H * 0.025) {
    const numWords = headline.words.filter(w => /\d/.test(w.text));
    const b = numWords.reduce((acc, w) => ({ x0: Math.min(acc.x0, w.box.x), y0: Math.min(acc.y0, w.box.y), x1: Math.max(acc.x1, w.box.x + w.box.w), y1: Math.max(acc.y1, w.box.y + w.box.h) }),
      { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
    const r = numWords.length ? await rereadNumber(canvas, { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }) : null;
    headlineRead = r ? { text: r.text, conf: r.conf, readings: r.readings } : null;
    // Accept the value only if four independent reads agree exactly: the full-screen read and the
    // digits-only re-read at three sizes. Confidence alone is not enough: on a compressed
    // screenshot the most "confident" read turned Rs 45 into "345" (the rupee sign read as a 3).
    const mainDigits = numWords.map(w => w.text).join("").replace(/[^0-9,.]/g, "");
    // The rupee sign is often read as a "3" or "2" in front ("3120" for Rs 120). Accept the re-read
    // then only if the extra digit makes the number wrongly written (Indian style is 3,120).
    const indian = (t: string) => /^(\d{1,3}|\d{1,2}(,\d{2})*,\d{3})(\.\d{1,2})?$/.test(t);
    const rupeeAsDigit = !!r && mainDigits.length === r.text.length + 1 && /^[237]/.test(mainDigits) && mainDigits.endsWith(r.text) && indian(r.text) && !indian(mainDigits);
    const agree = !!r && r.readings.every(t => t === r.text) && (mainDigits === r.text || rupeeAsDigit);
    // The first read missed the rupee sign but some re-reads turned it into an extra first digit ("300", "2300", "2300"):
    // the first read is the amount if at least one re-read agrees with it exactly and the rest differ only by that digit.
    const mainOk = !!r && r.readings.includes(mainDigits) && agreedAmount(r.readings) === mainDigits;
    // Otherwise count the shapes drawn: "Rs 60" is three shapes, "Rs 260" four (the reader can't tell the sign from a 2).
    // The first read goes in as it came, so one with a stray character inside ("3/0" for Rs 70) isn't a number and gets no say.
    const hb = headline.box, cropX = Math.max(0, Math.round(hb.x - hb.h * .3)), crop = g.getImageData(cropX, Math.round(hb.y), Math.round(hb.w + hb.h * .6), Math.max(1, Math.round(hb.h)));
    const shapes = countGlyphs(crop.data, crop.width, crop.height);
    const shaped = r && amountByGlyphs([numWords.map(w => w.text).join("").replace(/^\D+|\D+$/g, ""), ...r.readings], shapes);
    let value = r && (agree ? r.text : mainOk ? mainDigits : shaped ? shaped : settleAmount([mainDigits, ...r.readings], lines.filter(l => l !== headline).map(l => l.text)));
    // Every read can take the sign for a digit ("3620" for Rs 620). Then no shape is left over for the sign, although the first one
    // looks like it: read the number again without that shape. If the reads don't settle it, the amount counts as unread.
    const from = value && /^[237]/.test(value) && value.replace(/\D/g, "").length === shapes ? afterRupeeSign(crop.data, crop.width, crop.height) : null;
    if (value && from !== null) {
      const x = cropX + from, again = (await rereadNumber(canvas, { x: x + hb.h * .2, y: hb.y, w: hb.x + hb.w - x - hb.h * .2, h: hb.h }))?.readings ?? [];
      const rest = value.slice(1).replace(/^,/, "");
      if (again.filter(t => t === rest).length >= 2) value = rest;
      else if (again.filter(t => t === value).length < 2) value = null;
    }
    headlineValue = value || null;
    if (r && value) {
      const conf = Math.max(r.conf, 90);
      headline.text = "Rs " + value; headline.conf = conf;
      headline.words = [{ text: "Rs " + value, conf, box: headline.box }];
    }
  }

  // Small times and reference numbers are sometimes read with low confidence (thin grey text).
  // Re-read each unclear one on its own, digits only, at three sizes; trust it only if all three
  // re-reads agree exactly with the first read. Otherwise it stays unclear and no rule uses it.
  const unclear = lines.flatMap(l => l.words.filter(w => w.conf < 75 && /^(\d{1,2}[:.]\d{2}([ap]\.?m\.?)?|\d{6,})$/i.test(w.text)).map(w => ({ l, w }))).slice(0, 16);
  for (const { l, w } of unclear) {
    const r = await rereadNumber(canvas, w.box, "0123456789:.", /^[0-9][0-9:.]*$/);
    const same = (t: string) => t.replace(/\./g, ":") === w.text.replace(/[ap]\.?m\.?$/i, "").replace(/\./g, ":");   // "7.03" = "7:03"
    if (r && r.readings.every(same)) {
      w.conf = Math.max(w.conf, 90);
      l.conf = Math.max(l.conf, l.words.reduce((s, x) => s + x.conf, 0) / l.words.length);
    }
  }

  // A PhonePe transaction ID holds the payment's date and time. Before it is compared with the screen,
  // at least two of three re-reads must agree exactly with the first read; otherwise it counts as unclear.
  for (const l of lines) for (const w of l.words) if (/^T\d{20,24}$/.test(w.text)) {
    const r = await rereadNumber(canvas, w.box, "T0123456789", /^T\d{20,24}$/);
    w.conf = r && r.readings.filter(t => t === w.text).length >= 2 ? Math.max(w.conf, 90) : Math.min(w.conf, 50);
  }

  onStep("checking");
  const { type: screen, reason: screenReason } = recogniseScreen(lines);
  // A bubble's time is its last word. When it came out unclear and not shaped like a time, re-read it digits only.
  if (screen === "chat") for (const l of lines.filter(l => l.words.length > 1).slice(0, 40)) {
    const w = l.words[l.words.length - 1];
    if (w.conf >= 75 || w.text.length > 7 || (w.text.match(/\d/g) ?? []).length < 2 || /^\d{1,2}[:.]\d{2}$/.test(w.text)) continue;
    const t = agreedTime((await rereadNumber(canvas, w.box, "0123456789:", /./))?.readings ?? []);
    if (!t) continue;
    const i = l.text.lastIndexOf(w.text);
    if (i >= 0) l.text = l.text.slice(0, i) + t + l.text.slice(i + w.text.length);
    w.text = t; w.conf = 90;
    l.conf = Math.max(l.conf, l.words.reduce((s, x) => s + x.conf, 0) / l.words.length);
  }
  let logic = checkLogic(lines, canvas.height, screen, now);
  // Double-check before accusing: read the numbers behind every problem again, at three sizes. A number
  // counts as clear only if at least two of the three re-reads match the first read. Then run the rules again.
  const doubted = new Set<OcrLine["words"][number]>();
  for (let round = 0; round < 3 && logic.findings.some(f => f.strength !== "info"); round++) {
    const boxes = logic.findings.filter(f => f.strength !== "info").flatMap(f => f.boxes);
    const inside = (w: { box: { x: number; y: number; w: number; h: number } }) => boxes.some(b => {
      const x = w.box.x + w.box.w / 2, y = w.box.y + w.box.h / 2; return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; });
    const words = lines.flatMap(l => l.words).filter(w => !doubted.has(w) && /^\d[\d:.,]{2,}$/.test(w.text) && inside(w));
    let changed = false;
    for (const w of words) {
      doubted.add(w);
      const plain = (t: string) => t.replace(/[^0-9]/g, "");
      const r = await rereadNumber(canvas, w.box, "0123456789:.,", /^[0-9][0-9:.,]*$/);
      if (!r || r.readings.filter(t => plain(t) === plain(w.text)).length < 2) { w.conf = Math.min(w.conf, 50); changed = true; }
    }
    if (!changed) break;
    logic = checkLogic(lines, canvas.height, screen, now);
  }

  const pixels = g.getImageData(0, 0, canvas.width, canvas.height).data;
  const layout = checkLayout(lines, canvas.width, inkFinder(pixels, canvas.width, canvas.height));
  const noDate = screen === "payment" ? wipedDate(lines, H, headlineValue ? headline!.box : null, textRowCounter(pixels, canvas.width, canvas.height)) : null;
  if (noDate) { layout.findings.push(noDate); layout.checked++; }
  let amountKnown = !!headlineValue, phonepeAmount: string | null = null;
  if (layout.amounts) {
    const reads: string[] = [];
    for (const b of layout.amounts) {
      const r = await rereadNumber(canvas, tighten(b, pixels, canvas.width, canvas.height));
      const v = r && agreedAmount(r.readings); if (v) reads.push(v);
    }
    if (reads.length === 2) {
      logic.evaluated++; amountKnown = true; phonepeAmount = agreedAmount(reads);
      const f = compareAmounts(reads[0], reads[1], layout.amounts);
      if (f) logic.findings.push(f);
    }
  }
  // Google Pay can also say "Payment of Rs 30 completed" below the big amount. Changing only the big number leaves this behind.
  const sentence = screen === "payment" ? lines.find(l => /\bpayment of\b.*\bcompleted\b/i.test(l.text)) : undefined;
  const small = sentence?.words.find(w => /\d/.test(w.text));
  if (headlineValue && small) {
    const r = await rereadNumber(canvas, tighten(small.box, pixels, canvas.width, canvas.height));
    const v = r && agreedAmount(r.readings);
    if (v) {
      logic.evaluated++;
      const f = compareAmounts(headlineValue, v, [headline!.box, small.box], "Google Pay");
      if (f) logic.findings.push(f);
    }
  }

  // Painted over and retyped? Looked for around the amount, date and time of a payment screen only.
  const targets: { what: string; box: Box }[] = [];
  if (screen === "payment") {
    if (headline && headline.box.h > H * 0.025) targets.push({ what: "amount", box: headline.box });   // even when unreadable: an edited amount often is
    for (const b of layout.amounts ?? []) if (!targets.some(t => overlap(t.box, b))) targets.push({ what: "amount", box: b });
    if (small) targets.push({ what: "amount in the sentence", box: small.box });
    // Only the words of the value, not a label in front of it ("Date", "Paid to"): a patch covers the value alone
    const value = (l: OcrLine, first: (w: OcrLine["words"][number]) => boolean, date = false) => {
      let i = l.words.findIndex(first);
      if (date && i > 0 && /^(mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*,?$/i.test(l.words[i - 1].text)) i--;   // "Thu," or "Dec" in front of the number
      const ws = l.words.slice(Math.max(0, i)), x0 = Math.min(...ws.map(w => w.box.x)), x1 = Math.max(...ws.map(w => w.box.x + w.box.w));
      return { x: x0, y: l.box.y, w: x1 - x0, h: l.box.h };
    };
    for (const l of lines.filter(l => l.box.y > H * 0.06 && /\b\d{1,2}[:.]\d{2}\b/.test(l.text)).slice(0, 2)) targets.push({ what: "date and time", box: value(l, w => /\d/.test(w.text), true) });
    for (const l of lines.filter(l => l !== headline && /(?:\brs\.?|₹)\s*\d/i.test(l.text)).slice(0, 2)) {
      const b = value(l, w => /^(rs\.?|₹)/i.test(w.text) || /^₹?\d/.test(w.text));
      if (!targets.some(t => overlap(t.box, b))) targets.push({ what: "amount", box: b });
    }
  }
  const retyped = retypedFindings(pixels, canvas.width, canvas.height, targets,
    lines.filter(l => l.conf >= 70 && !targets.some(t => overlap(t.box, l.box))).map(l => l.box));

  let fringe = null;
  if (quality.kind === "png") {
    const img = g.getImageData(0, 0, canvas.width, canvas.height);
    fringe = colourFringe(img.data, canvas.width, canvas.height, lines.filter(l => l.conf >= 70).map(l => l.box));
  }
  const phone = phoneFindings(quality, fringe);

  // Seen-before memory (image fingerprint + reference number)
  const hash = fingerprint(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
  const claim = claimFromText(lines.map(l => l.text)), facts = factsFrom(lines, canvas.height, now);
  // PhonePe writes the amount beside the name, where the facts reader doesn't look; use the two agreeing amounts instead
  if (!facts.amount && phonepeAmount) facts.amount = phonepeAmount;
  const seen = findSeen(loadMemory(localStorage), { hash, ref: claim.ref, amount: claim.amount });
  remember(localStorage, { hash, ref: claim.ref, amount: claim.amount, at: now.getTime() });

  const qf = qualityFindings(quality);
  const reports: CheckReport[] = [
    { check: "quality", name: "Image condition", status: "ran", note: quality.notes.join(" "), findings: qf },
    { check: "edit", name: "Edit finder (AI)", status: "not_built", note: "Not used yet: the trained AI model missed too many edits in our tests, so it stays out until it is good enough.", findings: [] },
    { check: "layout", name: "Layout and font", status: layout.checked ? "ran" : "skipped", note: layout.note, findings: layout.findings },
    { check: "retyped", name: "Painted over and retyped", status: targets.length ? "ran" : "skipped", findings: retyped,
      note: targets.length ? `${targets.length} ${targets.length === 1 ? "detail" : "details"} looked at for a painted patch or a foreign text colour.` : "Not checked: only the amount, date and time of a payment screen are looked at." },
    { check: "phone", name: "Phone and drawing", status: "ran", note: phone.notes.join(" ") || "Ran.", findings: phone.findings },
    { check: "logic", name: "Times, dates and numbers", status: logic.evaluated ? "ran" : "limited",
      note: logic.evaluated ? `${logic.evaluated} ${logic.evaluated === 1 ? "item" : "items"} checked. ${logic.notes.join(" ")}` : `Nothing to check: no readable dates, times or reference numbers. ${logic.notes.join(" ")}`,
      findings: logic.findings },
  ];
  const verdict = weigh(reports, { screen, evaluated: logic.evaluated, textLines: lines.length, pixelTrust: quality.pixelTrust, amountUnread: !amountKnown && !facts.amount });
  onStep("done");
  return { verdict, reports, screen, screenReason, quality, lines, claim, facts, seen, imageUrl: URL.createObjectURL(file),
    width: canvas.width, height: canvas.height, ms: Math.round(performance.now() - t0), headlineRead };
}
