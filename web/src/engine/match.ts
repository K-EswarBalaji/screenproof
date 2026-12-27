// Match with my received payments: the shopkeeper pastes their own bank SMS or UPI notification
// text; ScreenProof checks whether the customer's screenshot matches money that really arrived.

import { CONF_MIN, findEventTimes } from "./logic";
import type { OcrLine } from "./types";

/** What a payment screen says, in its own words. null = couldn't be read clearly, so the user must look. */
export interface Facts { received: boolean; who: string | null; amount: string | null; when: string | null }

export function factsFrom(lines: OcrLine[], imgH: number, now: Date): Facts {
  const sure = (l: OcrLine, min = CONF_MIN) => l.conf >= min && l.words.every(w => w.conf >= min - 10), byY = [...lines].sort((a, b) => a.box.y - b.box.y);
  const WHO = /^\W*(paid to|sent to|received from|to|from)\b\W*(.*)$/i;
  const at = byY.findIndex(l => WHO.test(l.text)), [, label = "", beside = ""] = at < 0 ? [] : byY[at].text.match(WHO)!;
  // The name is beside the label or just below it; PhonePe writes the amount in the same row as the name
  const PRICE = /\s*(₹|\brs\.?|\binr)\s*\d[\d,.]*\W*$/i, below = byY.slice(at + 1).find(l => /\p{L}{2}/u.test(l.text.replace(PRICE, "")) && l.box.y > byY[at]?.box.y + byY[at]?.box.h * .7 && l.box.y < byY[at]?.box.y + byY[at]?.box.h * 4);
  const line = at < 0 ? undefined : beside ? byY[at] : below, name = line && (beside || line.text).replace(/^\W+/, "").replace(PRICE, "").trim();
  const amounts = lines.filter(l => sure(l, 90) && /(?:₹|\brs\.?|\binr)\s*\d/i.test(l.text)).sort((a, b) => b.box.h - a.box.h);
  const time = findEventTimes(lines, imgH, now)[0];
  return { received: /from/i.test(label), who: line && sure(line) && /\p{L}{2}/u.test(name!) ? name! : null,
    amount: amounts[0]?.text.match(/(?:₹|rs\.?|inr)\s*(\d[\d,]*(?:\.\d{1,2})?)/i)?.[1] ?? null, when: time?.text.replace(/^\W*date\W*/i, "").trim() ?? null };
}

export interface PaymentClaim { ref: string | null; amount: number | null }
export interface ReceivedPayment { ref: string | null; amount: number | null; text: string; out: boolean }
export type MatchResult =
  | { kind: "found"; by: "reference" | "reference_and_amount"; payment: ReceivedPayment }
  | { kind: "amount_differs"; payment: ReceivedPayment }
  | { kind: "outgoing"; payment: ReceivedPayment }
  | { kind: "amount_only"; payment: ReceivedPayment }
  | { kind: "not_found" }
  | { kind: "nothing_to_match" };

const AMT = /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i;
const BALANCE = /\b(avl\.?|avail(able)?|total|clear)\s*\.?\s*bal(ance)?\b\s*(is)?\s*[:.-]?\s*(rs\.?|inr|₹)\s*[0-9][0-9,]*(\.[0-9]{1,2})?/gi;

/** Split pasted text into messages (blank lines or lines starting a new SMS) and read each one. */
export function parseReceived(text: string): ReceivedPayment[] {
  return text.split(/\n\s*\n|\r\n\s*\r\n/).map(s => s.trim()).filter(Boolean).map(s => {
    const refM = s.match(/(?<!\d)(\d{12})(?!\d)/);
    const amtM = s.replace(BALANCE, " ").match(AMT);   // "Avl Bal Rs 12,345" is the balance, not the payment
    // Money out of the account, not in: the first money word decides ("debited ... credited to Ravi" is money out)
    const way = s.match(/\b(credited|received|deposited|cr|debited|withdrawn|sent|spent|dr)\b/i)?.[1].toLowerCase();
    return { text: s, ref: refM ? refM[1] : null, amount: amtM ? parseFloat(amtM[1].replace(/,/g, "")) : null, out: !!way && /^(debited|withdrawn|sent|spent|dr)$/.test(way) };
  });
}

/** Read the reference number and amount from the screenshot's text. */
export function claimFromText(lines: string[]): PaymentClaim {
  const all = lines.join("\n");
  const label = all.match(/(?:upi\s*(?:ref(?:erence)?|transaction)\s*(?:no\.?|number|id)?|utr(?:\s*no\.?)?|rrn)\s*[:\-]?\s*([0-9][0-9 ]{9,}[0-9])/i);
  const ref = label ? label[1].replace(/\s/g, "") : null;
  // The first amount after a currency sign is normally the headline amount.
  const a = all.replace(/₹/g, " Rs ").match(/(?:rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i);
  return { ref, amount: a ? parseFloat(a[1].replace(/,/g, "")) : null };
}

export function matchPayment(claim: PaymentClaim, received: ReceivedPayment[]): MatchResult {
  if (!received.length) return { kind: "nothing_to_match" };
  if (claim.ref) {
    const r = received.find(p => p.ref === claim.ref);
    if (r) {
      if (r.out) return { kind: "outgoing", payment: r };
      if (claim.amount !== null && r.amount !== null && Math.abs(r.amount - claim.amount) > 0.005) return { kind: "amount_differs", payment: r };
      return { kind: "found", by: claim.amount !== null && r.amount !== null ? "reference_and_amount" : "reference", payment: r };
    }
    return { kind: "not_found" };
  }
  if (claim.amount !== null) {
    const r = received.find(p => !p.out && p.amount !== null && Math.abs(p.amount - claim.amount!) < 0.005);
    if (r) return { kind: "amount_only", payment: r };
  }
  return { kind: "not_found" };
}

/** What the user expects: the bill amount, and their own names or UPI IDs (comma-separated, saved on this device). */
const COMMON = new Set(["store", "stores", "shop", "general", "traders", "trading", "enterprises", "mart", "kirana", "and", "the", "sons", "pvt", "ltd", "limited", "co", "company", "services", "agency", "centre", "center"]);
export interface Expected { bill: number | null; me: string }
export interface ExpectedCheck { amount: "same" | "less" | "more" | null; payee: "you" | "other" | "unclear" | null }

/** Compare the screenshot with what the user expects. A genuine screenshot of a payment to someone else,
 *  or of a smaller amount, passes every rule; only this comparison can notice it. */
export function checkExpected(f: Facts, screenText: string, e: Expected): ExpectedCheck {
  const shown = f.amount === null ? null : parseFloat(f.amount.replace(/,/g, ""));
  const amount = e.bill === null || !(e.bill > 0) || shown === null ? null : Math.abs(shown - e.bill) < 0.005 ? "same" : shown < e.bill ? "less" : "more";
  const mine = e.me.split(/[,;\n]/).map(x => x.trim().toLowerCase()).filter(x => x.length >= 3);
  if (!mine.length || f.received) return { amount, payee: null };
  const text = screenText.toLowerCase(), words = (x: string) => x.split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 3);
  const ids = mine.filter(x => x.includes("@")), names = mine.filter(x => !x.includes("@"));
  // shortcut: a masked UPI ID (ravi****@okaxis) only counts by its visible ending and first letters; upgrade if real masked IDs differ
  const idSeen = ids.some(id => text.includes(id) || text.includes("@" + id.split("@")[1]) && text.includes(id.slice(0, 3)));
  // A false "paid to you" is worse than a false "someone else", so every distinctive word of a saved name must appear
  const who = f.who?.toLowerCase() ?? "", whoWords = words(who);
  const nameSeen = !!f.who && names.some(n => { const own = words(n).filter(w => !COMMON.has(w)); return own.length ? own.every(w => whoWords.includes(w)) : who.includes(n); });
  return { amount, payee: idSeen || nameSeen ? "you" : f.who ? "other" : "unclear" };
}
