import { describe, expect, it } from "vitest";
import { agreedTime, checkLogic, findClock, findEventTimes, notPaid, wordsToNumber, madeUp } from "../src/engine/logic";
import { H, L, NOW } from "./helpers";

const ids = (r: ReturnType<typeof checkLogic>) => r.findings.map(f => f.id).sort();
const pay = (...lines: ReturnType<typeof L>[]) => checkLogic([L("14:29", 30, { h: 50 }), ...lines], H, "payment", NOW);

describe("reading the clock and dates", () => {
  it("reads the status-bar clock only from the top of the screen", () => {
    expect(findClock([L("14:29", 30)], H)).toMatchObject({ h: 14, m: 29 });
    expect(findClock([L("14:29", 900)], H)).toBeNull();
  });
  it("ignores an unclear clock (golden rule)", () => {
    expect(findClock([L("14:29", 30, { conf: 50 })], H)).toBeNull();
  });
  it("reads several date formats with time", () => {
    const e = findEventTimes([L("Wed, 10 Dec 2026, 14:32", 900), L("Dec 9, 2026 2:05 PM", 1000), L("Today, 2:31 pm", 1100)], H, NOW);
    expect(e).toHaveLength(3);
    expect(e[0]).toMatchObject({ d: 10, mo: 11, y: 2026, weekday: 3, time: { h: 14, m: 32 } });
    expect(e[1]).toMatchObject({ d: 9, time: { h: 2, m: 5, ampm: "pm" } });
    expect(e[2]).toMatchObject({ isToday: true, time: { h: 2, m: 31, ampm: "pm" } });
  });
  it("takes the time from the next line when the date line has none", () => {
    const e = findEventTimes([L("10 December 2026", 900), L("02:20 PM", 945)], H, NOW);
    expect(e[0].time).toMatchObject({ h: 2, m: 20, ampm: "pm" });
  });
  it("reads a date with a copy icon glued on, but only if the date's own words are clear", () => {
    const glued = (dayConf: number) => { const l = L("412345678901 (1 25th Nov 26,", 1040, { conf: 80 }); l.words[1].conf = 0; l.words[2].conf = dayConf; return l; };
    expect(findEventTimes([glued(95), L("12:41 pm", 1113)], H, NOW)[0]).toMatchObject({ d: 25, mo: 10, y: 2026, time: { h: 12, m: 41 } });
    expect(findEventTimes([glued(41), L("12:41 pm", 1113)], H, NOW)).toHaveLength(0);
  });
});

describe("repairing a garbled chat time", () => {
  it("accepts only three identical re-reads that form a real time", () => {
    expect(agreedTime(["21:08", "21:08", "21:08"])).toBe("21:08");
    expect(agreedTime(["21:08", "21:03", "21:08"])).toBeNull();    // re-reads disagree
    expect(agreedTime(["2108", "2108", "2108"])).toBeNull();       // still no colon
    expect(agreedTime(["25:08", "25:08", "25:08"])).toBeNull();    // not a time
    expect(agreedTime(["08:15", "08:15"])).toBeNull();             // too few reads
  });
});

describe("not paid yet", () => {
  const says = (...t: string[]) => notPaid(t.map((x, i) => L(x, 500 + i * 100)))?.id ?? null;
  it("notices a payment that is pending, failed or only requested", () => {
    for (const t of ["Payment Pending", "Transaction failed", "Your payment is processing", "Pending", "Status: Pending", "Payment in progress", "Payment not completed", "Payment Unsuccessful", "Request sent", "Payment scheduled", "Processing payment..."])
      expect(says("Rs 500", t, "To Ravi General Store"), t).toBe("logic.not_paid");
    expect(says("Payment Pending", "You will be notified once it is completed")).toBe("logic.not_paid");
  });
  it("stays quiet on completed payments and other uses of the words", () => {
    expect(says("Payment Successful", "Payment initiated")).toBeNull();
    expect(says("Paid to Ravi", "Pending")).toBeNull();
    for (const t of ["Processing fee", "No pending payments", "Failed payments are refunded in 3 days", "Payment Successful"]) expect(says("Rs 500", t), t).toBeNull();
    expect(notPaid([L("Payment Pending", 500, { conf: 50 })])).toBeNull();
  });
  it("is never counted as a sign of a fake", () => {
    const r = pay(L("Payment Pending", 500), L("Rs 45", 600, { h: 120 }), L("10 Dec 2026, 14:20", 900));
    expect(r.findings.map(f => [f.id, f.strength])).toEqual([["logic.not_paid", "info"]]);
  });
});

describe("amount in words", () => {
  it("reads Indian number words, and gives up on anything else", () => {
    expect(["Forty Five", "Four Thousand Five Hundred", "One Lakh Twenty-Three Thousand and Six", "Two Crore", "Ten Thousand"].map(wordsToNumber)).toEqual([45, 4500, 123006, 2e7, 1e4]);
    for (const t of ["Fourty Five", "Five and Fifty Paise", "", "Exactly Ten"]) expect(wordsToNumber(t), t).toBeNull();
  });
  const said = (...t: string[]) => ids(pay(L("Rs 4,500.50", 600, { h: 120 }), ...t.map((x, i) => L(x, 700 + i * 50))));
  it("flags words that differ from the digits, also over two lines", () => {
    expect(said("Rupees Forty Five Only")).toEqual(["logic.amount_words"]);
    expect(said("Rupees Four Thousand Five", "Hundred Only")).toEqual([]);
    expect(said("Rupees Four Thousand")).toEqual([]);              // not a complete sentence
    expect(ids(pay(L("Rs 4,500", 600, { h: 120 }), L("Rupees Forty Five Only", 700, { conf: 60 })))).toEqual([]);
  });
});

it("knows a made-up reference number", () => {
  for (const n of ["111111111111", "123456789012", "987654321098", "121212121212"]) expect(madeUp(n), n).toBe(true);
  for (const n of ["412345678901", "671101234567", "100000000234"]) expect(madeUp(n), n).toBe(false);
  expect(ids(pay(L("UPI Ref No: 123456789012", 1000)))).toEqual(["logic.ref_made_up"]);
});

describe("day in the reference number", () => {
  const day = (ref: string, date = "10 Dec 2026, 14:00") => ids(pay(L(date, 900), L("UPI Ref No", 1000), L(ref, 1000, { x: 700 })));
  it("is a small hint only when it names another day shortly before", () => {
    expect(day("633412987701")).toEqual(["logic.ref_day"]);        // day 334 = 30 Nov
    for (const r of ["634412987701", "634312987701", "671101234567", "321251234567", "620012987701"]) expect(day(r), r).toEqual([]);
    expect(day("636012987701", "5 Jan 2027, 14:00")).toContain("logic.ref_day");                   // over New Year
  });
});

describe("logic rules", () => {
  it("a consistent genuine payment has no findings", () => {
    const r = pay(L("Rs 45", 600, { h: 120 }), L("Thu, 10 Dec 2026, 14:28", 900), L("UPI Ref No: 634512987701", 1000), L("Amount Rs 45.00", 1100));
    expect(r.findings).toEqual([]);
    expect(r.evaluated).toBeGreaterThan(2);
  });
  it("flags a time later than the phone's clock on the same day", () => {
    expect(ids(pay(L("10 Dec 2026, 14:32", 900)))).toEqual(["logic.time_after_clock"]);
  });
  it("does not flag an event earlier than the clock", () => {
    expect(ids(pay(L("10 Dec 2026, 14:20", 900)))).toEqual([]);
  });
  it("does not use the clock rule for an older payment (screenshot may be taken later)", () => {
    expect(ids(pay(L("9 Dec 2026, 18:00", 900)))).toEqual(["logic.old_payment"]);
  });
  it("handles a 12-hour clock without am/pm: flags only if later under every reading", () => {
    const r1 = checkLogic([L("2:29", 30), L("10 Dec 2026, 2:32 PM", 900)], H, "payment", NOW);
    expect(ids(r1)).toEqual(["logic.time_after_clock"]);
    const r2 = checkLogic([L("2:29", 30), L("10 Dec 2026, 2:20 PM", 900)], H, "payment", NOW);
    expect(ids(r2)).toEqual([]);
  });
  it("flags a weekday that does not match the date", () => {
    expect(ids(pay(L("Wed, 10 Dec 2026, 14:00", 900)))).toEqual(["logic.weekday_mismatch"]);
  });
  it("flags an impossible date", () => {
    expect(ids(pay(L("31 Feb 2026", 900)))).toEqual(["logic.impossible_date"]);
  });
  it("flags a future date", () => {
    expect(ids(pay(L("15 Dec 2026, 10:00", 900)))).toEqual(["logic.future_date"]);
  });
  it("flags a UPI reference number that is not 12 digits", () => {
    expect(ids(pay(L("UPI Ref No: 63451298770", 1000)))).toEqual(["logic.upi_ref_length"]);
    expect(ids(pay(L("UPI transaction ID 6345 1298 7701", 1000)))).toEqual([]);
  });
  it("does not check a reference number it can't read clearly", () => {
    const r = pay(L("UPI Ref No: 63451298770", 1000, { conf: 60 }));
    expect(r.findings).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/couldn't be read clearly/);
  });
  it("does not apply the UPI length rule to other transaction IDs", () => {
    expect(ids(pay(L("Transaction ID T2412101432", 1000)))).toEqual([]);
  });
  it("flags a headline amount that differs from the labelled amount", () => {
    expect(ids(pay(L("Rs 4,500", 600, { h: 120 }), L("Amount paid Rs 45.00", 1100)))).toEqual(["logic.amount_mismatch"]);
  });
  it("ignores cashback amounts", () => {
    expect(ids(pay(L("Rs 4,500", 600, { h: 120 }), L("Cashback earned Rs 5", 1100)))).toEqual([]);
  });
  it("chat: flags times going backwards, but not across a date line or 12-hour wrap", () => {
    const chat = (...ls: ReturnType<typeof L>[]) => ids(checkLogic(ls, H, "chat", NOW));
    expect(chat(L("Hi 10:15", 500), L("Sure 10:12", 600), L("Ok 10:16", 700))).toEqual(["logic.chat_time_backwards"]);
    expect(chat(L("Hi 10:15 pm", 500), L("Yesterday", 550), L("Sure 9:12 am", 600))).toEqual([]);
    expect(chat(L("Hi 12:58", 500), L("Sure 1:02", 600))).toEqual([]);
    expect(chat(L("Hi 10:15 am", 500), L("Sure 10:16 am", 600))).toEqual([]);
    // prices and percentages are not message times (a crypto list gave a false alarm on 25 Dec)
    expect(chat(L("$3,136.37", 500), L("1.57%", 560), L("$1.00", 620), L("$590.46", 700), L("1.31%", 760))).toEqual([]);
  });
});

describe("more date formats and safeguards", () => {
  const pay12 = (...lines: ReturnType<typeof L>[]) => checkLogic([L("2:29", 30, { h: 50 }), ...lines], H, "payment", NOW);
  it("reads year-less dates and assumes the right year", () => {
    const e = findEventTimes([L("10 Dec, 2:05 pm", 900), L("Dec 25, 9:00 am", 1000)], H, NOW);
    expect(e[0]).toMatchObject({ d: 10, mo: 11, y: 2026, yearless: true, time: { h: 2, m: 5, ampm: "pm" } });
    expect(e[1]).toMatchObject({ d: 25, mo: 11, y: 2025 });            // 25 Dec 2026 hasn't happened yet
  });
  it("never calls a year-less date the future", () => {
    expect(ids(pay(L("25 Dec, 9:00 am", 900)))).toEqual(["logic.old_payment"]);
  });
  it("reads 'time on date' order", () => {
    const e = findEventTimes([L("2:05 pm on 10 Dec 2026", 900)], H, NOW);
    expect(e[0]).toMatchObject({ d: 10, time: { h: 2, m: 5, ampm: "pm" } });
  });
  it("does not read names as months", () => {
    expect(findEventTimes([L("Paid to Mayank 12", 900), L("Junaid 45", 1000)], H, NOW)).toHaveLength(0);
  });
  it("reads numeric and ISO dates", () => {
    const e = findEventTimes([L("10/12/2026 14:20", 900), L("2026-12-09 10:00", 1000)], H, NOW);
    expect(e[0].alts).toHaveLength(2);
    expect(e[1]).toMatchObject({ y: 2026, mo: 11, d: 9 });
  });
  it("numeric date: impossible only if impossible both ways", () => {
    expect(ids(pay(L("31/02/2026 10:00", 900)))).toEqual(["logic.impossible_date"]);
    expect(ids(pay(L("13/11/2026 10:00", 900)))).toEqual(["logic.old_payment"]);   // 13 Nov, fine
  });
  it("numeric date: future only if future both ways", () => {
    // 11/12/2026 = 11 Dec (tomorrow, allowed) or 12 Nov (past): no future flag
    expect(ids(pay(L("11/12/2026 10:00", 900)))).not.toContain("logic.future_date");
    expect(ids(pay(L("20/12/2026 10:00", 900)))).toContain("logic.future_date");
  });
  it("numeric date: clock rule only when the date is surely today", () => {
    expect(ids(pay(L("10/12/2026 14:45", 900)))).toEqual([]);                  // could be 12 Oct
    expect(ids(pay(L("10/10/2026 14:45", 900)))).toEqual(["logic.old_payment"]);
  });
  it("does not trust a weekday word read with low confidence", () => {
    const l = L("Wed, 10 Dec 2026, 14:00", 900);
    l.words[0].conf = 80;
    const r = pay(l);
    expect(ids(r)).toEqual([]);
    expect(r.notes.join(" ")).toMatch(/weekday/);
  });
  it("year-less weekday is flagged only if wrong this year and last year", () => {
    expect(ids(pay(L("Mon, 10 Dec, 14:00", 900)))).toEqual(["logic.weekday_mismatch"]);  // Thu in 2026, Wed in 2025
    expect(ids(pay(L("Wed, 10 Dec, 14:00", 900)))).toEqual(["logic.old_payment"]);       // fits 10 Dec 2025
  });
  it("an event time without am/pm is flagged only if later under every reading", () => {
    // clock 2:29 (12h, could be 02:29 or 14:29); event 3:10 could be 03:10 or 15:10 -> not surely later
    expect(ids(pay12(L("Today, 3:10", 900)))).toEqual([]);
    expect(ids(pay12(L("Today, 3:10 pm", 900)))).toEqual(["logic.time_after_clock"]);
  });
});

describe("layouts where the label sits above its value", () => {
  it("checks a UPI reference written under its label", () => {
    expect(ids(pay(L("UTR", 1100, { x: 100 }), L("45824927832", 1150, { x: 100 })))).toEqual(["logic.upi_ref_length"]);
    expect(ids(pay(L("UTR", 1100, { x: 100 }), L("412345678901", 1150, { x: 100 })))).toEqual([]);
  });
  it("compares the big amount with an amount written under its label", () => {
    const r = pay(L("Rs 799", 440, { h: 96 }), L("Amount paid", 786, { x: 100 }), L("Rs 4,500.00", 830, { x: 100 }));
    expect(ids(r)).toEqual(["logic.amount_mismatch"]);
    expect(ids(pay(L("Rs 799", 440, { h: 96 }), L("Amount paid", 786, { x: 100 }), L("Rs 799.00", 830, { x: 100 })))).toEqual([]);
  });
  it("does not join a label to a far-away line", () => {
    expect(ids(pay(L("UTR", 1100, { x: 100 }), L("45824927832", 1400, { x: 100 })))).toEqual([]);
  });
});

describe("clear values, unclear neighbours", () => {
  const chatR = (...l: ReturnType<typeof L>[]) => checkLogic([L("10:02", 30, { h: 50 }), ...l], H, "chat", NOW).findings.map(f => f.id);
  it("uses a clearly read chat time even if another word in the bubble was unclear", () => {
    const a = L("Hi, are you coming today? 08:45", 500);
    a.words[4].conf = 55;   // "today?" read badly
    a.conf = 80;
    expect(chatR(a, L("Sure, see you 08:34", 600))).toEqual(["logic.chat_time_backwards"]);
  });
  it("ignores a chat time that itself was read badly", () => {
    const a = L("Hi there 08:45", 500);
    a.words[2].conf = 60;
    expect(chatR(a, L("Sure 08:34", 600))).toEqual([]);
  });
  it("with a 24-hour phone clock, an app time like 9:14 is 24-hour", () => {
    const at = (c: string, e: string, checked = 13) => checkLogic([L(c, 30, { h: 50 }), L(`Sat, 12 Dec 2026, ${e}`, 900)], H, "payment", new Date(2026, 11, 12, checked, 0)).findings.map(f => f.id);
    expect(at("09:04", "9:14")).toEqual(["logic.time_after_clock"]);
    expect(at("9:04", "9:14", 22)).toEqual([]);   // checked at 10 pm, the clock could be 9:04 pm: can't tell
    expect(at("9:04", "9:14", 13)).toEqual(["logic.time_after_clock"]);   // checked at 1 pm, it can only be 9:04 am
  });
});

describe("text the reader glued together", () => {
  it("finds a weekday glued to its label", () => {
    expect(ids(pay(L("DateSunday, 9 December 2026 at", 900), L("7:14 AM", 950)))).toEqual(["logic.old_payment", "logic.weekday_mismatch"]);
  });
});

describe("chat compared with the clock and 'last seen'", () => {
  const C = (clock: string, ...l: ReturnType<typeof L>[]) => checkLogic([L(clock, 30, { h: 50 }), ...l], H, "chat", NOW).findings.map(f => f.id).sort();
  const chip = (t: string) => ({ ...L(t, 400), box: { x: 430, y: 400, w: 100, h: 40 } });
  it("flags a message from today that is later than the clock", () => {
    expect(C("14:29", chip("Today"), L("Hi 14:10", 500), L("Sent it 14:40", 600))).toEqual(["logic.chat_after_clock"]);
    expect(C("14:29", chip("Today"), L("Hi 14:10", 500), L("Sent it 14:29", 600))).toEqual([]);
  });
  it("says nothing without a centred Today line, or when the clock is ambiguous", () => {
    expect(C("14:29", chip("Yesterday"), L("Sent it 14:40", 600))).toEqual([]);
    const word = { ...L("Today", 400), box: { x: 30, y: 400, w: 100, h: 40 } };      // a one-word message on the left
    expect(C("14:29", word, L("Sent it 14:40", 600))).toEqual([]);
    expect(C("9:20", chip("Today"), L("Sent it 9:40 am", 600))).toEqual([]);      // the clock could be 9:20 pm
  });
  it("flags their message after 'last seen', but not mine", () => {
    const seen = L("last seen today at 14:00", 250);
    expect(C("14:50", seen, chip("Today"), L("On my way 14:30", 600))).toEqual(["logic.chat_last_seen"]);
    expect(C("14:50", seen, chip("Today"), L("On my way 13:30", 600))).toEqual([]);
    expect(C("14:50", seen, chip("Today"), L("Where are you? 14:30", 600, { x: 400 }))).toEqual([]);
  });
  it("does not treat a time inside a message as the time it was sent", () => {
    expect(C("18:00", chip("Today"), L("Hi 17:10", 500), L("Meet me at 5:30", 600), L("17:12", 650), L("Ok 17:13", 750))).toEqual([]);
    expect(C("18:00", chip("Today"), L("Hi 17:10", 500), L("The train 16:05", 600), L("17:12", 650))).toEqual([]);
  });
});

describe("date and time inside a PhonePe transaction ID", () => {
  // Made-up ID in the real format: T + YYMMDDHHMMSS + more digits
  const screen = (shown: string, id = "T2612101420150000000000", conf = 95) =>
    [L(shown, 210), L("PhonePe Transaction ID", 800), L(id, 860, { conf })];
  it("accepts an ID that agrees with the time shown", () => {
    const r = pay(...screen("02:20 pm on 10 Dec 2026"));
    expect(ids(r)).toEqual([]);
  });
  it("flags a changed time and a changed date", () => {
    expect(ids(pay(...screen("11:05 am on 10 Dec 2026")))).toContain("logic.id_time_mismatch");
    expect(ids(pay(...screen("02:20 pm on 09 Dec 2026")))).toContain("logic.id_time_mismatch");
  });
  it("allows a few minutes' difference", () => {
    expect(ids(pay(...screen("02:26 pm on 10 Dec 2026")))).toEqual([]);
  });
  it("stays silent when the ID is unclear or holds no real date", () => {
    expect(ids(pay(...screen("11:05 am on 10 Dec 2026", undefined, 60)))).toEqual([]);
    expect(ids(pay(...screen("11:05 am on 10 Dec 2026", "T9999991420150000000000")))).toEqual([]);
  });
  it("does not apply to other apps' IDs", () => {
    expect(ids(pay(L("11:05 am on 10 Dec 2026", 210), L("Order ID", 800), L("T2612101420150000000000", 860)))).toEqual([]);
  });
});

describe("a misread icon beside the reference number", () => {
  it("still checks the number", () => {
    const l = L("UTR: 32125903113 x", 900); l.words[2].conf = 20; l.conf = 70;
    expect(ids(pay(l))).toEqual(["logic.upi_ref_length"]);
  });
});

describe("a 12-hour clock without am/pm", () => {
  const at = (h: number, m: number, shown: string) => ids(checkLogic([L("8:26", 30, { h: 50 }), L(shown, 900)], H, "payment", new Date(2026, 11, 10, h, m)));
  it("can't mean the evening when it is still morning", () => {
    expect(at(8, 45, "10 Dec 2026, 8:37 AM")).toEqual(["logic.time_after_clock"]);
  });
  it("stays silent when it could mean the evening", () => {
    expect(at(21, 0, "10 Dec 2026, 8:37 AM")).toEqual([]);
  });
  it("accepts a genuine morning payment", () => {
    expect(at(8, 45, "10 Dec 2026, 8:20 AM")).toEqual([]);
  });
  it("makes no assumption for the word Today, which may be another day", () => {
    expect(at(8, 45, "Today, 8:37 AM")).toEqual([]);
  });
});

describe("commas in amounts", () => {
  it("accepts Indian and Western styles, and amounts without commas", () => {
    for (const a of ["999", "4500", "1,000", "45,000", "1,00,000", "12,34,567", "100,000", "1,234,567", "1,000.00"])
      expect(ids(pay(L(`Rs ${a}`, 600))), a).toEqual([]);
  });
  it("flags commas left wrong by an added or removed digit", () => {
    for (const a of ["1,0000", "45,00", "1,00,0000", "10,0000.00"]) expect(ids(pay(L(`Rs ${a}`, 600))), a).toEqual(["logic.number_grouping"]);
  });
  it("stays silent when the amount is unclear", () => {
    expect(ids(pay(L("Rs 1,0000", 600, { conf: 60 })))).toEqual([]);
  });
});
