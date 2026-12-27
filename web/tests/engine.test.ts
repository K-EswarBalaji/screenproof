import { describe, expect, it } from "vitest";
import { assessQuality, estimateJpegQuality, findAiTag, findEditorTag, phoneSizeMatch, sniffKind } from "../src/engine/quality";
import { colourFringe, phoneFindings } from "../src/engine/phone";
import { findSeen, fingerprint, similarity, loadMemory, remember, clearMemory, type KV } from "../src/engine/memory";
import { claimFromText, matchPayment, parseReceived } from "../src/engine/match";
import { recogniseScreen } from "../src/engine/recognise";
import { checkExpected, factsFrom } from "../src/engine/match";
import { weigh } from "../src/engine/weigh";
import type { CheckReport, Finding } from "../src/engine/types";
import { L } from "./helpers";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

/** Minimal JPEG header with a DQT built for a given IJG quality. */
function jpegWithQuality(q: number): Uint8Array {
  const STD = [16, 11, 12, 14, 12, 10, 16, 14, 13, 14, 18, 17, 16, 19, 24, 40, 26, 24, 22, 22, 24, 49, 35, 37, 29, 40, 58, 51, 61, 60, 57, 51, 56, 55, 64, 72, 92, 78, 64, 68, 87, 69, 55, 56, 80, 109, 81, 87, 95, 98, 103, 104, 103, 62, 77, 113, 121, 112, 100, 120, 92, 101, 103, 99];
  const S = q < 50 ? 5000 / q : 200 - 2 * q;
  const t = STD.map(v => Math.max(1, Math.min(255, Math.floor((v * S + 50) / 100))));
  return new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x43, 0x00, ...t, 0xff, 0xda, 0, 2]);
}

describe("quality gate", () => {
  it("recognises file types", () => {
    expect(sniffKind(PNG)).toBe("png");
    expect(sniffKind(jpegWithQuality(80))).toBe("jpeg");
  });
  it("estimates JPEG quality from the quantisation table", () => {
    for (const q of [30, 50, 70, 85, 95]) expect(Math.abs(estimateJpegQuality(jpegWithQuality(q))! - q)).toBeLessThanOrEqual(3);
  });
  it("compares the size with real phones", () => {
    expect(phoneSizeMatch(1080, 2400)).toBe("exact");
    expect(phoneSizeMatch(720, 1600)).toBe("exact");
    expect(phoneSizeMatch(540, 1200)).toBe("scaled");
    expect(phoneSizeMatch(1366, 768)).toBe("unusual");
  });
  it("finds an editing app's name in the file", () => {
    const b = new TextEncoder().encode("....tEXtSoftware\0Adobe Photoshop 25.0....");
    expect(findEditorTag(b)).toBe("Adobe Photoshop");
    expect(findEditorTag(new TextEncoder().encode("plain screenshot"))).toBeNull();
  });
  it("lowers trust in pixel evidence for compressed or resized images", () => {
    expect(assessQuality(PNG, 1080, 2400).pixelTrust).toBe(1);
    expect(assessQuality(jpegWithQuality(80), 1080, 2400).pixelTrust).toBe(0.5);
    expect(assessQuality(jpegWithQuality(50), 1080, 2400).pixelTrust).toBe(0);
    expect(assessQuality(PNG, 540, 1200).pixelTrust).toBe(0.5);
  });
});

function textImage(w: number, h: number, fringe: boolean) {
  // Alternating columns: white background, anti-aliased edge, black text.
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, k = x % 4;
    let c = k === 0 ? [255, 255, 255] : k === 2 ? [0, 0, 0] : [128, 128, 128];
    if (fringe && k === 1) c = [200, 90, 60];      // coloured edge (ClearType-like)
    if (fringe && k === 3) c = [60, 110, 200];
    d.set([...c, 255], i);
  }
  return d;
}

describe("phone and drawing check", () => {
  it("finds coloured text edges, not grey ones", () => {
    const box = [{ x: 0, y: 0, w: 99, h: 39 }];
    expect(colourFringe(textImage(100, 40, false), 100, 40, box).ratio).toBe(0);
    expect(colourFringe(textImage(100, 40, true), 100, 40, box).ratio).toBeGreaterThan(0.9);
  });
  it("only reports coloured edges when there is enough text", () => {
    const q = assessQuality(PNG, 1080, 2400);
    expect(phoneFindings(q, { edgePixels: 100, fringePixels: 90, ratio: 0.9 }).findings).toEqual([]);
    expect(phoneFindings(q, { edgePixels: 1000, fringePixels: 900, ratio: 0.9 }).findings[0].id).toBe("phone.coloured_text_edges");
  });
});

describe("seen-before memory", () => {
  const store = (): KV => { const m = new Map<string, string>(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) }; };
  // A white "screen" with dark blocks of "text" at the given rows
  const W = 330, Hh = 640;
  const screen = (rows: number[], noise = 0) => {
    const d = new Array(W * Hh * 4).fill(255);
    for (const r of rows) for (let y = r; y < r + 20; y++) for (let x = 30; x < 300; x++) if (Math.floor(x / 15) % 2) for (let c = 0; c < 3; c++) d[(y * W + x) * 4 + c] = 20;
    return d.map((v, i) => (i % 4 === 3 ? v : Math.max(0, Math.min(255, v - (noise ? (i * 7) % noise : 0)))));
  };
  const A = fingerprint(screen([50, 120, 200, 300]), W, Hh), B = fingerprint(screen([90, 160, 400, 500]), W, Hh);
  it("a slightly changed copy matches, a different mostly-white screen does not", () => {
    expect(similarity(A, fingerprint(screen([50, 120, 200, 300], 5), W, Hh))).toBeGreaterThan(0.9);
    expect(similarity(A, B)).toBeLessThan(0.5);
  });
  it("blank images and fingerprints from the older version never match", () => {
    const blank = fingerprint(screen([]), W, Hh);
    expect(similarity(blank, blank)).toBe(0);
    expect(similarity("0008000041000000", A)).toBe(0);
  });
  it("finds a payment again by reference number, and clears", () => {
    const kv = store();
    remember(kv, { hash: A, ref: "634512987701", amount: 45, at: 1 });
    expect(findSeen(loadMemory(kv), { hash: B, ref: "634512987701", amount: 45 })).toMatchObject({ by: "reference", entry: { at: 1 } });
    clearMemory(kv);
    expect(loadMemory(kv)).toEqual([]);
  });
  it("two payments that look identical but have different reference numbers are different", () => {
    expect(findSeen([{ hash: A, ref: "634512987701", amount: 45, at: 1 }], { hash: A, ref: "111111111111", amount: 45 })).toBeNull();
  });
  it("without a reference number it compares the picture, but never across different amounts", () => {
    const e = [{ hash: A, ref: null, amount: 45, at: 1 }];
    expect(findSeen(e, { hash: A, ref: null, amount: 45 })?.by).toBe("image");
    expect(findSeen(e, { hash: A, ref: null, amount: 450 })).toBeNull();
    expect(findSeen(e, { hash: B, ref: null, amount: 45 })).toBeNull();
  });
});

describe("match with my received payments", () => {
  const sms = "Rs.45.00 credited to A/c XX1234 on 10-12-26. UPI Ref no 634512987701.\n\nINR 120 credited UPI Ref 111122223333";
  it("reads the claim and finds it in the shopkeeper's messages", () => {
    const claim = claimFromText(["Payment Successful", "₹45", "UPI Ref No: 634512987701"]);
    expect(claim).toEqual({ ref: "634512987701", amount: 45 });
    expect(matchPayment(claim, parseReceived(sms)).kind).toBe("found");
  });
  it("detects a matching reference with a different amount", () => {
    expect(matchPayment({ ref: "634512987701", amount: 4500 }, parseReceived(sms)).kind).toBe("amount_differs");
  });
  it("reports not found", () => {
    expect(matchPayment({ ref: "999999999999", amount: 45 }, parseReceived(sms)).kind).toBe("not_found");
    expect(matchPayment({ ref: null, amount: 120 }, parseReceived(sms)).kind).toBe("amount_only");
    expect(matchPayment({ ref: null, amount: 1 }, []).kind).toBe("nothing_to_match");
  });
  it("tells money in from money out, and skips the balance", () => {
    const out = parseReceived("Rs 45.00 debited from A/c XX1234 to VPA ravi@okaxis. UPI Ref 634512987701. Avl Bal Rs 9,870.50");
    expect(out[0]).toMatchObject({ out: true, amount: 45 });
    expect(matchPayment({ ref: "634512987701", amount: 45 }, out).kind).toBe("outgoing");
    expect(matchPayment({ ref: null, amount: 45 }, out).kind).toBe("not_found");
    expect(parseReceived("Avl Bal Rs 12,000.00. Rs 500 credited to A/c XX1 UPI Ref 111122223333")[0]).toMatchObject({ out: false, amount: 500 });
  });
});

describe("compare with what the user expects", () => {
  const f = { received: false, who: "Ravi General Store", amount: "450", when: null };
  it("compares the amount with the bill", () => {
    expect(checkExpected(f, "", { bill: 4500, me: "" })).toEqual({ amount: "less", payee: null });
    expect(checkExpected(f, "", { bill: 450, me: "" }).amount).toBe("same");
    expect(checkExpected(f, "", { bill: 400, me: "" }).amount).toBe("more");
    expect(checkExpected({ ...f, amount: null }, "", { bill: 400, me: "" }).amount).toBeNull();
  });
  it("checks who was paid against the user's own names and UPI IDs", () => {
    expect(checkExpected(f, "", { bill: null, me: "Ravi Store" }).payee).toBe("you");
    expect(checkExpected(f, "", { bill: null, me: "Ravi Kumar" }).payee).toBe("other");
    expect(checkExpected(f, "", { bill: null, me: "General Traders" }).payee).toBe("other");
    expect(checkExpected(f, "", { bill: null, me: "Asha Traders" }).payee).toBe("other");
    expect(checkExpected(f, "to ravistore@okaxis", { bill: null, me: "Asha, ravistore@okaxis" }).payee).toBe("you");
    expect(checkExpected({ ...f, who: null }, "", { bill: null, me: "Asha" }).payee).toBe("unclear");
    expect(checkExpected({ ...f, received: true }, "", { bill: null, me: "Asha" }).payee).toBeNull();
  });
});

describe("what AI tools and payment screens say", () => {
  it("finds the AI mark anywhere in the file", () => {
    const file = (t: string) => new Uint8Array([...PNG, ...new Uint8Array(300000), ...new TextEncoder().encode(t)]);
    expect(findAiTag(file("http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"))).toBe("made");
    expect(findAiTag(file("http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"))).toBe("edited");
    expect(findAiTag(file("digitalCapture"))).toBeNull();
  });
  it("says who was paid, how much and when, and leaves out what is unclear", () => {
    const at = new Date(2026, 11, 10, 15);
    expect(factsFrom([L("Rs 45", 500, { h: 100 }), L("Paid to", 650), L("Ravi Store", 700), L("From", 900), L("Date 10 Dec 2026, 14:20", 800)], 2400, at)).toEqual({ received: false, who: "Ravi Store", amount: "45", when: "10 Dec 2026, 14:20" });
    for (const row of [[L("Rs 410", 695, { x: 800 }), L("Ravi Store", 700)], [L("Ravi Store ₹410", 700)]]) expect(factsFrom([L("Received from", 650), ...row], 2400, at).who).toBe("Ravi Store");
    expect(factsFrom([L("From Asha", 300), L("₹345", 500, { conf: 70 })], 2400, at)).toEqual({ received: true, who: "Asha", amount: null, when: null });
  });
});

describe("recognise and weigh", () => {
  it("recognises payment and chat screens", () => {
    expect(recogniseScreen([L("Payment Successful", 500), L("₹45", 600), L("UPI Ref No 634512987701", 700), L("Paid to Ravi", 800)]).type).toBe("payment");
    // BHIM and Google Pay wording when the reader drops the ₹ sign
    expect(recogniseScreen([L("BHIM - Bharat's Own Payments App", 140), L("Paid", 420), L("Transaction ID Date & Time", 980)]).type).toBe("payment");
    expect(recogniseScreen([L("Money sent", 300), L("Rs 20", 400), L("asha4@okbank", 700), L("UTR", 900)]).type).toBe("payment");
    expect(recogniseScreen([L("Money sent", 300), L("Rs 20", 400), L("asha@mail.com", 700)]).type).toBe("unknown");
    expect(recogniseScreen([L("Completed", 1000), L("Payment of 100 completed", 1530), L("UPI reference number", 2000)]).type).toBe("payment");
    // WhatsApp copy of Google Pay: the ₹ sign and the amount line are unreadable
    expect(recogniseScreen([L("260", 416), L("Completed", 723), L("UPI reference number", 1080)]).type).toBe("payment");
    expect(recogniseScreen([L("Asha", 100), L("online", 140), L("Hi 10:15", 500), L("Hello 10:16", 600), L("Today", 450)]).type).toBe("chat");
    expect(recogniseScreen([L("Settings", 100)]).type).toBe("unknown");
    expect(recogniseScreen([L("Today", 90), L("$64,006.55", 300), L("1.00%", 340), L("$3,136.37", 500), L("1.57%", 540), L("$147.19", 700), L("1.67%", 740)]).type).toBe("unknown");
  });
  const rep = (findings: Partial<Finding>[], check: CheckReport["check"] = "logic"): CheckReport =>
    ({ check, name: "", status: "ran", note: "", findings: findings.map(f => ({ id: "x", check, title: "", why: "", boxes: [], strength: "medium", ...f })) as Finding[] });
  const base = { screen: "payment" as const, evaluated: 3, textLines: 10, pixelTrust: 1 };
  it("turns points into verdicts", () => {
    expect(weigh([rep([{ strength: "strong" }])], base).kind).toBe("likely_fake");
    expect(weigh([rep([{ strength: "medium" }])], base).kind).toBe("suspicious");
    expect(weigh([rep([{ strength: "weak" }])], base).kind).toBe("no_problems");
    expect(weigh([rep([{ strength: "medium" }, { strength: "weak" }])], base).kind).toBe("likely_fake");
    expect(weigh([rep([{ id: "logic.not_paid", strength: "info" }])], base).kind).toBe("not_paid");
    expect(weigh([rep([{ id: "logic.not_paid", strength: "info" }, { strength: "strong" }])], base).kind).toBe("likely_fake");
    expect(weigh([rep([])], { ...base, evaluated: 0 }).kind).toBe("inconclusive");
    expect(weigh([rep([{ strength: "info" }])], base).kind).toBe("no_problems");
  });
  it("reduces pixel evidence on damaged images", () => {
    expect(weigh([rep([{ strength: "strong" }], "edit")], { ...base, pixelTrust: 0.5 }).kind).toBe("no_problems");
  });
});
