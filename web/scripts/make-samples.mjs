// Makes test screenshots of SamplePay (our fictional payment app) and SampleChat (a fictional chat app):
// genuine ones and ones with planted mistakes. They are drawn in Chrome at a real phone size
// (1080 x 2400). Dates use today's date, so the "later than the clock" rule can apply.
//   node scripts/make-samples.mjs            -> samples/out/*.png|jpg + samples/out/expected.json
// These are test data only. They imitate no real app and are never published.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const OUT = "samples/out";
mkdirSync(OUT, { recursive: true });
const now = new Date();
const pad = n => String(n).padStart(2, "0");
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const at = (minOffset, dayOffset = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, now.getHours(), now.getMinutes() + minOffset);
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const dateText = (d, wdOverride) => `${WD[wdOverride ?? d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${hm(d)}`;

const statusBar = clock => `
  <div class="sb"><b>${clock}</b><span class="icons"><i class="sig"></i><i class="wifi"></i><span class="bat">78%</span></span></div>`;

const css = `
  *{box-sizing:border-box;margin:0;padding:0} body{width:360px;height:800px;font-family:Roboto,"Segoe UI",Arial,sans-serif;background:#fff;color:#111}
  .sb{height:28px;display:flex;justify-content:space-between;align-items:center;padding:0 14px;font-size:13px}
  .icons{display:flex;gap:6px;align-items:center}.sig{width:14px;height:10px;background:linear-gradient(90deg,#222 25%,transparent 25% 37%,#222 37% 62%,transparent 62% 75%,#222 75%)}
  .wifi{width:12px;height:10px;border-radius:12px 12px 0 0;background:#222}.bat{font-size:12px}
  .pay{padding:28px 22px;text-align:center}.tick{width:76px;height:76px;border-radius:50%;background:#16a34a;margin:26px auto 16px;position:relative}
  .tick:after{content:"";position:absolute;left:24px;top:16px;width:20px;height:36px;border:solid #fff;border-width:0 7px 7px 0;transform:rotate(45deg)}
  .ok{font-size:21px;font-weight:600;color:#15803d}.amt{font-size:46px;font-weight:700;margin:14px 0 6px}
  .to{font-size:16px;color:#333}.upi{font-size:13px;color:#666;margin-top:3px}
  .det{margin:30px 4px 0;text-align:left;border-top:1px solid #e5e7eb;padding-top:16px;font-size:14px;line-height:2.1}
  .det div{display:flex;justify-content:space-between}.det span{color:#666}
  .brand{position:absolute;bottom:26px;width:360px;text-align:center;color:#6d28d9;font-weight:700;font-size:15px}
  .chat{background:#efeae2;height:772px}.hdr{background:#0f766e;color:#fff;padding:12px 16px;font-size:16px}.hdr small{display:block;font-size:12px;opacity:.85}
  .msgs{padding:12px 10px;display:flex;flex-direction:column;gap:9px}.chip{align-self:center;background:#fff;border-radius:8px;padding:3px 10px;font-size:12px;color:#555}
  .m{max-width:76%;padding:7px 10px;border-radius:9px;font-size:15px;background:#fff;align-self:flex-start}.m.me{background:#d9fdd3;align-self:flex-end}
  .m em{font-style:normal;font-size:11px;color:#667;margin-left:10px}`;

function payment({ clock, amount, detailAmount, when, ref, payee = "Ravi General Store", status = "Payment Successful", verb = "Paid to", words = "" }) {
  return `<html><head><style>${css}</style></head><body>${statusBar(clock)}
  <div class="pay"><div class="tick"></div><div class="ok">${status}</div>
  <div class="amt">₹${amount}</div><div class="to">${words}</div><div class="to">${verb} ${payee}</div><div class="upi">ravistore@samplepay</div>
  <div class="det"><div><span>Amount</span><b>Rs ${detailAmount ?? amount}</b></div>
  <div><span>Date</span><b>${when}</b></div><div><span>UPI Ref No</span><b>${ref}</b></div>
  <div><span>From</span><b>Asha K</b></div></div></div><div class="brand">SamplePay</div></body></html>`;
}

function chat({ clock, times }) {
  const texts = ["Hi, are you coming today?", "Yes, I'll be there by 6", "Ok, bring the documents", "Sure, see you"];
  return `<html><head><style>${css}</style></head><body>${statusBar(clock)}<div class="chat">
  <div class="hdr">Asha K<small>online</small></div><div class="msgs"><div class="chip">Today</div>
  ${times.map((t, i) => `<div class="m${i % 2 ? " me" : ""}">${texts[i]}<em>${t}</em></div>`).join("")}
  </div></div><div class="brand" style="color:#0f766e">SampleChat</div></body></html>`;
}

const clock = hm(now);
const t = m => hm(at(m));
const samples = [
  { name: "genuine-payment", expect: "no_problems", html: payment({ clock, amount: "45", detailAmount: "45.00", when: dateText(at(-2)), ref: "412345678901" }) },
  { name: "fake-time-after-clock", expect: "likely_fake", rule: "logic.time_after_clock", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(3)), ref: "412345678901" }) },
  { name: "fake-weekday", expect: "likely_fake", rule: "logic.weekday_mismatch", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-2), (now.getDay() + 2) % 7), ref: "412345678901" }) },
  { name: "fake-ref-length", expect: "suspicious", rule: "logic.upi_ref_length", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-2)), ref: "41234567890" }) },
  { name: "fake-amount-mismatch", expect: "likely_fake", rule: "logic.amount_mismatch", html: payment({ clock, amount: "4,500", detailAmount: "45.00", when: dateText(at(-2)), ref: "412345678901" }) },
  { name: "genuine-words", expect: "no_problems", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-2)), ref: "412345678901", words: "Rupees Four Thousand Five Hundred Only" }) },
  { name: "fake-amount-words", expect: "likely_fake", rule: "logic.amount_words", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-2)), ref: "412345678901", words: "Rupees Forty Five Only" }) },
  { name: "fake-ref-made-up", expect: "suspicious", rule: "logic.ref_made_up", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-2)), ref: "123456789012" }) },
  { name: "old-payment", expect: "no_problems", rule: "logic.old_payment", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-30, -3)), ref: "771234567890" }) },
  { name: "pending-payment", expect: "not_paid", rule: "logic.not_paid", html: payment({ clock, amount: "4,500", detailAmount: "4,500.00", when: dateText(at(-2)), ref: "412345678901", status: "Payment Pending", verb: "To" }) },
  { name: "genuine-chat", expect: "no_problems", html: chat({ clock, times: [t(-20), t(-18), t(-9), t(-8)] }) },
  { name: "fake-chat-order", expect: "suspicious", rule: "logic.chat_time_backwards", html: chat({ clock, times: [t(-20), t(-24), t(-9), t(-8)] }) },
];

// Phones draw text with grey edges, so the samples are drawn with grey text smoothing
// (--disable-lcd-text). One extra sample keeps Windows' coloured (ClearType) edges on purpose.
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", args: ["--disable-lcd-text"] });
const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 3 });
const expected = {};
for (const s of samples) {
  await page.setContent(s.html);
  await page.screenshot({ path: `${OUT}/${s.name}.png` });
  expected[`${s.name}.png`] = { verdict: s.expect, rule: s.rule ?? null };
}
// A genuine payment as WhatsApp would deliver it: half size, JPEG quality 60.
await page.setViewportSize({ width: 360, height: 800 });
const small = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1.5 });
await small.setContent(samples[0].html);
await small.screenshot({ path: `${OUT}/genuine-payment-whatsapp.jpg`, type: "jpeg", quality: 60 });
expected["genuine-payment-whatsapp.jpg"] = { verdict: "no_problems", rule: null };
// A made-up screen drawn on a Windows computer: coloured text edges.
const pc = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const pcPage = await pc.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 3 });
await pcPage.setContent(samples[0].html);
await pcPage.screenshot({ path: `${OUT}/fake-computer-drawn.png` });
await pc.close();
expected["fake-computer-drawn.png"] = { verdict: "suspicious", rule: "phone.coloured_text_edges" };
writeFileSync(`${OUT}/expected.json`, JSON.stringify(expected, null, 2));
await browser.close();
// The app's "Try an example" buttons use four of these (rules that don't depend on today's date).
mkdirSync("public/examples", { recursive: true });
for (const f of ["genuine-payment.png", "fake-weekday.png", "fake-amount-mismatch.png", "fake-chat-order.png"]) copyFileSync(`${OUT}/${f}`, `public/examples/${f}`);
console.log(`Made ${Object.keys(expected).length} samples in ${OUT} (clock ${clock})`);
