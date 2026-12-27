import { describe, expect, it } from "vitest";
import { afterRupeeSign, wipedDate, agreedAmount, amountByGlyphs, countGlyphs, settleAmount, checkLayout, compareAmounts, inkFinder, tighten, type Ink } from "../src/engine/layout";
import { weigh } from "../src/engine/weigh";
import { L } from "./helpers";

const W = 1080;
// Made-up Google Pay-like screen: each row's drawn extent is given by its y position
const rows: Record<number, [number, number]> = { 490: [280, 800], 630: [370, 710], 1090: [397, 683], 1230: [328, 752] };
const gpay = [L("To Asha K", 490), L("Rs 100", 630, { h: 128 }), L("Completed", 1090), L("11 Dec 2026, 10:32 pm", 1230), L("UPI transaction ID", 1630)];
const inkOf = (r: typeof rows): Ink => y => (r[y] ? { x0: r[y][0], x1: r[y][1] } : null);

describe("layout check", () => {
  it("accepts a centred Google Pay screen", () => {
    expect(checkLayout(gpay, W, inkOf(rows))).toMatchObject({ app: "Google Pay", checked: 4, findings: [] });
  });
  it("notices an amount with an extra digit typed at the end", () => {
    const r = checkLayout(gpay, W, inkOf({ ...rows, 630: [370, 810] }));
    expect(r.findings).toHaveLength(1);
    expect(r.findings[0].title).toContain("amount");
  });
  it("still works when the sides are cropped", () => {
    const shift = Object.fromEntries(Object.entries(rows).map(([y, [a, b]]) => [y, [a - 120, b - 120]])) as typeof rows;
    expect(checkLayout(gpay, W, inkOf(shift)).findings).toEqual([]);
  });
  it("skips apps it doesn't know, and unreadable screens", () => {
    expect(checkLayout([L("Payment Successful", 300)], W, inkOf(rows))).toMatchObject({ app: null, checked: 0 });
    expect(checkLayout(gpay.slice(1), W, inkOf(rows)).checked).toBe(0);
  });
  it("on any other app, warns when only the amount has left the centre line", () => {
    const app = [L("Payment successful", 200), L("Rs 33,500", 300, { h: 60 }), L("27 Sep 2024, 7:05 PM", 420)];
    const at = (title: number, amount: number, date: number) => checkLayout(app, W, inkOf({ 200: [title - 200, title + 200], 300: [amount - 150, amount + 150], 420: [date - 180, date + 180] })).findings;
    expect(at(540, 545, 541)).toEqual([]);
    expect(at(540, 490, 541)).toMatchObject([{ id: "layout.amount_off_centre", strength: "medium" }]);
    expect(at(540, 490, 600)).toEqual([]);   // this app doesn't centre the block, so nothing can be said
    expect(at(200, 200, 200)).toEqual([]);
  });
  it("warns when the date was wiped out, but not when it just couldn't be read", () => {
    const amount = { x: 400, y: 300, w: 280, h: 70 }, rest = [L("Payment successful", 200), L("Rs 204", 300, { h: 70 }), L("To", 560), L("UPI Reference 412345678901", 900)];
    const run = (lines: typeof rest, rows = 0, a: typeof amount | null = amount) => wipedDate(lines, 2400, a, () => rows)?.id ?? null;
    expect(run(rest)).toBe("layout.no_date");
    expect(run(rest.map(l => l.text === "Rs 204" ? L("Rs 570.00", 300, { h: 70 }) : l))).toBe("layout.no_date");   // .00 isn't a time
    expect(run(rest, 14)).toBeNull();                                               // something is drawn in the gap
    expect(run([...rest, L("27 Sep 2024, 7:05 PM", 1200)])).toBeNull();             // the date is further down
    expect(run([...rest, L("Yesterday", 1200)])).toBeNull();
    expect(run([rest[0], rest[1], L("2O/l1 l64", 400), ...rest.slice(2)])).toBeNull();   // may be a badly read date
    expect(run(rest.slice(0, 3))).toBeNull();                                       // no reference number: maybe only part of the screen
    expect(run(rest, 0, null)).toBeNull();
  });
  it("says in the headline that an unedited payment is old", () => {
    const old = [{ check: "logic" as const, name: "", status: "ran" as const, note: "", findings: [{ id: "logic.old_payment", check: "logic" as const, strength: "info" as const, title: "", why: "", boxes: [] }] }];
    expect(weigh(old, { screen: "payment", evaluated: 2, textLines: 9, pixelTrust: 1 })).toMatchObject({ kind: "no_problems", points: 0, headline: "No editing found, but this is an old payment" });
  });
  it("checks BHIM's centred header and blames only the shifted amount", () => {
    // ink is measured on the middle of each line (y + 0.3 h)
    const bhim = [L("BHIM - Bharat's Own Payments App", 140), L("= Paid", 420), L("1150.00", 530, { h: 100 }), L("Transaction ID Date & Time", 980)];
    const ink = { 152: [152, 927], 432: [470, 610], 560: [250, 825] } as Record<number, [number, number]>;
    expect(checkLayout(bhim, W, inkOf(ink))).toMatchObject({ app: "BHIM", checked: 3, findings: [] });
    const f = checkLayout(bhim, W, inkOf({ ...ink, 560: [250, 880] })).findings;
    expect(f).toHaveLength(1);
    expect(f[0].title).toContain("amount");
  });
  it("is never enough on its own to call a screenshot suspicious", () => {
    const f = checkLayout(gpay, W, inkOf({ ...rows, 630: [370, 810] })).findings;
    const v = weigh([{ check: "layout", name: "", status: "ran", note: "", findings: f }], { screen: "payment", evaluated: 2, textLines: 9, pixelTrust: 1 });
    expect(v.kind).toBe("no_problems");
    expect(v.headline).toContain("unusual");      // but the headline must not say "No problems found"
  });
  it("finds where the drawing starts and ends", () => {
    const px = new Uint8ClampedArray(100 * 10 * 4).fill(255);
    for (let y = 2; y < 8; y++) for (let x = 30; x < 60; x++) px.set([0, 0, 0, 255], (y * 100 + x) * 4);
    expect(inkFinder(px, 100, 10)(0, 10, 0, 100)).toEqual({ x0: 30, x1: 60 });
  });
});

describe("PhonePe's two amounts", () => {
  it("accepts equal amounts, also when the rupee sign was read as a digit", () => {
    for (const [a, b] of [["410", "410"], ["3410", "410"], ["25", "325"], ["1,500", "1,500.00"]]) expect(compareAmounts(a, b, []), a + " " + b).toBeNull();
  });
  it("flags an added or changed digit", () => {
    for (const [a, b] of [["4100", "410"], ["34100", "410"], ["910", "410"]]) expect(compareAmounts(a, b, [])?.id, a + " " + b).toBe("logic.phonepe_amounts");
  });
  it("compares Google Pay's big amount with its \"Payment of ... completed\" sentence", () => {
    expect(compareAmounts("30", "230", [], "Google Pay")).toBeNull();
    expect(compareAmounts("860", "60", [], "Google Pay")?.title).toContain("Google Pay");
  });
  it("doesn't say a plain \"No problems found\" when the amount wasn't read", () => {
    const v = weigh([], { screen: "payment", evaluated: 2, textLines: 9, pixelTrust: 1, amountUnread: true });
    expect([v.kind, v.headline]).toEqual(["inconclusive", "Can't tell: the amount couldn't be read"]);
    expect(weigh([], { screen: "payment", evaluated: 2, textLines: 9, pixelTrust: 1 }).headline).toBe("No problems found");
  });
  it("knows a rupee sign by its two bars", () => {
    const draw = (rows: string[]) => { const w = rows[0].length, px = new Uint8ClampedArray(w * rows.length * 4).fill(255);
      rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === "#") px.set([0, 0, 0, 255], (y * w + x) * 4); })); return afterRupeeSign(px, w, rows.length); };
    const six = ["..####.", ".##....", ".##....", ".#####.", ".##..##", ".##..##", ".##..##", "..####."];
    const sign = [".######", "....##.", ".######", "....##.", ".####..", "..##...", "...##..", "....##."];
    const three = ["..####.", ".....##", ".....##", "...###.", ".....##", ".....##", ".....##", "..####."], seven = [".######", ".....##", "....##.", "....##.", "...##..", "...##..", "..##...", "..##..."];
    const beside = (g: string[]) => [".".repeat(14), ...g.map((r, i) => r + six[i])];
    expect(draw(beside(sign))).toBe(8);      // the 6 starts at x = 8
    expect(draw(beside(three))).toBeNull();
    expect(draw(beside(seven))).toBeNull();
  });
  it("counts the drawn shapes to tell the rupee sign from a 2", () => {
    // white strip with: a short sign (rows 4-11), two tall digits (rows 2-13), a dot (rows 12-13)
    const w = 40, h = 16, px = new Uint8ClampedArray(w * h * 4).fill(255);
    const draw = (x0: number, x1: number, y0: number, y1: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px.set([0, 0, 0, 255], (y * w + x) * 4); };
    draw(2, 6, 4, 11); draw(9, 14, 2, 13); draw(17, 22, 2, 13); draw(25, 26, 12, 13);
    expect(countGlyphs(px, w, h)).toBe(3);
    expect(amountByGlyphs(["260", "260", "60", "60"], 3)).toBe("60");
    expect(amountByGlyphs(["230", "230", "230", "30"], 3)).toBe("30");           // the others differ only by the sign
    expect(amountByGlyphs(["199.40", "3199.40", "2199.40", "2199.40"], 6)).toBe("199.40");
    expect(amountByGlyphs(["260", "260", "260"], 3)).toBeNull();                  // no read fits
    expect(amountByGlyphs(["410", "470", "410"], 4)).toBeNull();                  // two values fit
    expect(amountByGlyphs(["3/0", "70", "70", "70"], 3)).toBe("70");                // a first read that isn't a number has no say
    expect(amountByGlyphs(["260", "560", "60"], 3)).toBeNull();                   // 560 isn't the sign plus 60
  });
  it("agrees on a value only if the reads differ by the rupee sign alone", () => {
    expect(agreedAmount(["25", "325", "325"])).toBe("25");
    expect(agreedAmount(["410", "470", "410"])).toBeNull();
    expect(agreedAmount(["4100", "410", "4100"])).toBeNull();
    expect(agreedAmount(["", "410", "410"])).toBeNull();
  });
  it("shrinks a tall line to its number", () => {
    const px = new Uint8ClampedArray(50 * 50 * 4).fill(255);
    for (let y = 20; y < 30; y++) for (let x = 10; x < 40; x++) px.set([0, 0, 0, 255], (y * 50 + x) * 4);
    expect(tighten({ x: 5, y: 2, w: 40, h: 46 }, px, 50, 50)).toEqual({ x: 5, y: 20, w: 40, h: 10 });
  });
});

describe("a rupee sign read as a digit", () => {
  it("keeps both values possible, and prefers the one the rest of the screen shows", () => {
    expect(settleAmount(["34,500", "4,500", "4,500", "4,500"], ["Total Rs 1,250.00"])).toBe("4,500");
    expect(settleAmount(["45", "345", "45", "45"], ["Amount ₹45.00"])).toBe("45");
    expect(settleAmount(["345", "345", "45", "345"], ["Amount Rs 345.00"])).toBe("345");       // really 345
  });
  it("gives up when it can't be settled", () => {
    expect(settleAmount(["45", "345", "45", "45"], ["Paid to Ravi"])).toBeNull();
    expect(settleAmount(["45", "345", "45", "45"], ["Amount Rs 4,500", "Rupees Three Hundred Forty Five Only"])).toBeNull();
    expect(settleAmount(["45", "48", "45", "45"], ["Amount Rs 4,500"])).toBeNull();
  });
});
