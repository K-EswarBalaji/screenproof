// D. Weigh the evidence and E. choose the verdict and advice.
import type { CheckReport, ScreenType, Strength, Verdict } from "./types";

export const POINTS: Record<Strength, number> = { strong: 3, medium: 2, weak: 1, info: 0 };

export function weigh(reports: CheckReport[], opts: { screen: ScreenType; evaluated: number; textLines: number; pixelTrust: number; amountUnread?: boolean }): Verdict {
  let points = 0;
  for (const r of reports) for (const f of r.findings) {
    // Pixel-level evidence is reduced when the quality gate says the image is damaged.
    const trust = f.check === "edit" ? opts.pixelTrust : 1;
    points += POINTS[f.strength] * trust;
  }
  points = Math.round(points * 10) / 10;
  const advice = adviceFor(opts.screen);
  if (points >= 3) return { kind: "likely_fake", points, headline: "Likely fake: don't trust this screenshot", advice };
  if (points >= 2) return { kind: "suspicious", points, headline: "Suspicious: check before you trust it", advice };
  if (reports.some(r => r.findings.some(f => f.id === "logic.not_paid"))) return notPaidVerdict(points, advice);
  if (opts.textLines < 3 || opts.evaluated === 0)
    return { kind: "inconclusive", points, headline: "Inconclusive: not enough detail to check", advice: ["Ask for the original screenshot (sent as a document, not as a photo), then check again.", ...advice] };
  // A small sign isn't enough to call it suspicious, but "No problems found" would be misleading
  if (reports.some(r => r.check !== "quality" && r.findings.some(f => f.strength === "weak")))
    return { kind: "no_problems", points, headline: "One thing looks unusual: check it below", advice: ["This can have an innocent reason, so it isn't enough to call the screenshot fake. Look at the marked place and confirm the details another way.", ...advice] };
  // A green answer when the most important number wasn't read would be misleading (blind test, 24 Dec 2026): an edited amount is often the unreadable one
  if (opts.screen === "payment" && opts.amountUnread)
    return { kind: "inconclusive", points, headline: "Can't tell: the amount couldn't be read", advice: ["ScreenProof couldn't read the amount clearly, so the most important part wasn't checked. Look at it yourself, and confirm the money arrived in your own account.", ...advice] };
  // A genuine screenshot of an old payment can be shown again: the headline must say so, not only a note below it
  if (reports.some(r => r.findings.some(f => f.id === "logic.old_payment")))
    return { kind: "no_problems", points, headline: "No editing found, but this is an old payment", advice: ["An old screenshot can be shown again as if it were a new payment. Check that its date is the one you expect.", ...advice] };
  return { kind: "no_problems", points, headline: "No problems found", advice: ["This does not prove the screenshot is genuine; it means none of the checks found a problem.", ...advice] };
}

export const notPaidVerdict = (points: number, advice: string[]): Verdict =>
  ({ kind: "not_paid", points, headline: "Not a completed payment", advice: ["Don't hand anything over yet. Wait until the money shows in your own account.", ...advice] });

export function adviceFor(screen: ScreenType): string[] {
  if (screen === "payment") return ["Before handing over goods, check that the money arrived in your own bank or UPI app, SMS or soundbox."];
  if (screen === "chat") return ["Ask to see the chat live on the person's phone, or check with the other person in it directly. A forwarded message or a screen recording helps, but neither is proof."];
  return ["If this is important, confirm it with the person directly through a channel you already trust."];
}
