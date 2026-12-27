// B. Recognise the screen: payment, chat or unknown, from the words on it.
import type { OcrLine, ScreenType } from "./types";

const PAYMENT = [/\bpayments?\b/i, /\bpaid\b/i, /\bcompleted\b/i, /\bsuccess(ful)?\b/i, /\bupi\b/i, /\btransaction\b/i, /\breference (number|no)\b/i, /(₹|\brs\.?)\s?\d/i, /\butr\b/i, /\bdebited\b/i, /\bfrom\b.*@/i, /\bto\b.*@/i, /\bmoney sent\b|\bsent successfully\b/i, /^\S+@[a-z]{2,}$/im];   // the last one: a line that is only a UPI ID (an email address has a dot)
const CHAT = [/\bonline\b/i, /\blast seen\b/i, /\btyping\b/i, /\btoday\b/i, /\byesterday\b/i, /\bmessage\b/i, /encrypted/i];

export function recogniseScreen(lines: OcrLine[]): { type: ScreenType; reason: string } {
  const text = lines.map(l => l.text).join("\n");
  const pay = PAYMENT.filter(r => r.test(text)).length;
  const timesAtEnd = lines.filter(l => /(?<![\d.,$€£₹])([01]?\d|2[0-3])[:.][0-5]\d\s*([ap]\.?m\.?)?\s*[^\w%]{0,4}$/i.test(l.text.trim())).length;
  const chat = CHAT.filter(r => r.test(text)).length + Math.min(3, Math.floor(timesAtEnd / 2));
  if (pay >= 3 && pay >= chat) return { type: "payment", reason: "It contains payment words (amount, paid, UPI, transaction)." };
  if (chat >= 3) return { type: "chat", reason: "It looks like a chat (message times, online or last-seen status)." };
  return { type: "unknown", reason: "It doesn't look like a payment screen or a chat that ScreenProof knows yet." };
}
