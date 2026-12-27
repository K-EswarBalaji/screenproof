// Browser test: serve the built site, check every sample screenshot in Chrome, and walk through
// the payment-match and seen-before flows. Saves result-page screenshots to ../docs/screenshots.
//   npm run e2e      (makes the samples first)
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";

// Made new each time: one fake is a payment later today than the phone's clock, which only works on the day it is made
execFileSync(process.execPath, ["scripts/make-samples.mjs"], { stdio: "inherit" });
const expected = JSON.parse(readFileSync("samples/out/expected.json", "utf8"));
const SHOTS = "../docs/screenshots";
mkdirSync(SHOTS, { recursive: true });

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", "4327", "--strictPort"]);
await new Promise((ok, fail) => {
  server.stdout.on("data", d => String(d).includes("4327") && ok());
  server.on("exit", code => fail(new Error(`preview server stopped (code ${code}); is port 4327 in use?`)));
});
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", e => errors.push(String(e)));
const URL = "http://localhost:4327/";
let pass = 0, fail = 0, slowest = 0;

async function check(file) {
  await page.goto(URL);
  const t0 = Date.now();
  await page.setInputFiles('[data-testid="file"]', `samples/out/${file}`);
  await page.waitForSelector('[data-testid="result"]', { timeout: 120000 });
  const ms = Date.now() - t0;
  const el = page.locator('[data-testid="result"]');
  return { verdict: await el.getAttribute("data-verdict"), screen: await el.getAttribute("data-screen"), findings: (await el.getAttribute("data-findings")).split(",").filter(Boolean), ms };
}

try {
  for (const [file, exp] of Object.entries(expected)) {
    await page.goto(URL); await page.evaluate(() => localStorage.clear());
    const r = await check(file);
    if (!file.startsWith("genuine-payment.png")) slowest = Math.max(slowest, r.ms);
    const ok = r.verdict === exp.verdict && (!exp.rule || r.findings.includes(exp.rule));
    ok ? pass++ : fail++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${file.padEnd(30)} ${String(r.verdict).padEnd(12)} (expected ${exp.verdict}${exp.rule ? ", " + exp.rule : ""})  screen=${r.screen}  findings=[${r.findings.join(" ")}]  ${(r.ms / 1000).toFixed(1)}s`);
    await page.screenshot({ path: `${SHOTS}/${file.replace(/\.(png|jpg)$/, "")}.png`, fullPage: true });
  }

  // Payment match: the shopkeeper pastes their own SMS.
  await page.goto(URL); await page.evaluate(() => localStorage.clear());
  await check("genuine-payment.png");
  await page.fill('[data-testid="sms"]', "Rs.45.00 credited to your A/c XX1234. UPI Ref no 412345678901 - Demo Bank");
  await page.click('button:has-text("Compare")');
  const found = await page.textContent('[data-testid="match"]');
  const okFound = /Found in your payments/.test(found);
  await page.fill('[data-testid="sms"]', "Rs.120.00 credited to your A/c XX1234. UPI Ref no 111122223333 - Demo Bank");
  await page.click('button:has-text("Compare")');
  const notFound = await page.textContent('[data-testid="match"]');
  const okNot = /Not found/.test(notFound);
  console.log(`${okFound && okNot ? "PASS" : "FAIL"}  payment match: found -> "${found.slice(0, 40)}...", other SMS -> "${notFound.slice(0, 30)}..."`);
  okFound && okNot ? pass++ : fail++;

  // What the screenshot claims, for the user to compare
  const claim = await page.locator('[data-testid="claim"]').innerText(), okClaim = /Ravi General Store/.test(claim) && /Rs 45\b/.test(claim) && /20\d\d, \d/.test(claim);
  console.log(`${okClaim ? "PASS" : "FAIL"}  the result says who was paid, how much and when`);
  okClaim ? pass++ : fail++;

  // Compare with what the user expects: a genuine Rs 45 screenshot for a Rs 4,500 bill, paid to someone else
  await page.fill('[data-testid="bill"]', "4500"); await page.fill('[data-testid="me"]', "Asha Traders");
  const exp1 = await page.locator('[data-testid="expect"]').innerText();
  await page.fill('[data-testid="bill"]', "45"); await page.fill('[data-testid="me"]', "Ravi Store, asha@okaxis");
  const exp2 = await page.locator('[data-testid="expect"]').innerText();
  const okExp = /short/.test(exp1) && /not to the name/.test(exp1) && /matches the bill/.test(exp2) && /Paid to you/.test(exp2);
  console.log(`${okExp ? "PASS" : "FAIL"}  bill amount and own name: "${exp1.replace(/\n/g, " ").slice(0, 60)}..."`);
  okExp ? pass++ : fail++;
  await page.evaluate(() => localStorage.removeItem("screenproof.me"));

  // Seen-before memory: the same payment checked twice.
  await check("genuine-payment.png");
  const seen = await page.locator(".banner.seen").count();
  console.log(`${seen ? "PASS" : "FAIL"}  seen-before memory: second check shows the banner`);
  seen ? pass++ : fail++;
  await page.screenshot({ path: `${SHOTS}/seen-before.png`, fullPage: true });

  // "Try an example" button
  await page.goto(URL); await page.evaluate(() => localStorage.clear());
  await page.click('[data-testid="example-fake-weekday.png"]');
  await page.waitForSelector('[data-testid="result"]', { timeout: 120000 });
  const exV = await page.locator('[data-testid="result"]').getAttribute("data-verdict");
  console.log(`${exV === "likely_fake" ? "PASS" : "FAIL"}  example button: wrong-weekday example -> ${exV}`);
  exV === "likely_fake" ? pass++ : fail++;

  // Tapping a reason highlights its mark on the screenshot
  await page.click(".reasons li");
  const on = await page.locator(".mark.on").count();
  console.log(`${on ? "PASS" : "FAIL"}  tapping a reason highlights its place on the screenshot`);
  on ? pass++ : fail++;

  // Keyboard only: Tab reaches the drop area and Enter opens the file chooser
  page.on("filechooser", () => {});   // listen before the page loads: started together with the key press, the chooser is sometimes missed
  await page.goto(URL); await page.waitForSelector(".drop");
  let tabs = 0;
  while (tabs++ < 6 && !(await page.evaluate(() => document.activeElement?.classList.contains("drop")))) await page.keyboard.press("Tab");
  const chooser = page.waitForEvent("filechooser", { timeout: 8000 }).then(() => true, () => false);
  await page.keyboard.press("Enter");
  const okKey = (await page.evaluate(() => document.activeElement?.classList.contains("drop"))) && await chooser;
  console.log(`${okKey ? "PASS" : "FAIL"}  keyboard: Tab reaches 'Choose a screenshot' and Enter opens the file chooser`);
  okKey ? pass++ : fail++;

  // A huge picture is refused with a clear message instead of freezing the tab
  await page.goto(URL);
  const huge = Buffer.from((await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 10001; c.height = 4; return c.toDataURL("image/png"); })).split(",")[1], "base64");
  await page.setInputFiles('[data-testid="file"]', { name: "huge.png", mimeType: "image/png", buffer: huge });
  const hugeMsg = await page.waitForSelector("text=far larger than a phone screenshot", { timeout: 15000 }).then(() => 1, () => 0);
  console.log(`${hugeMsg ? "PASS" : "FAIL"}  a picture wider than 10,000 pixels is refused with a clear message`);
  hugeMsg ? pass++ : fail++;

  await page.goto(URL);
  await page.screenshot({ path: `${SHOTS}/home.png`, fullPage: true });

  // Desktop and dark-mode views, for looking at the design
  const desk = await (await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" })).newPage();
  desk.on("pageerror", e => errors.push(String(e)));
  await desk.goto(URL);
  await desk.screenshot({ path: `${SHOTS}/desktop-home.png`, fullPage: true });
  await desk.click('[data-testid="example-fake-amount-mismatch.png"]');
  await desk.waitForSelector('[data-testid="result"]', { timeout: 120000 });
  await desk.waitForTimeout(1000);
  await desk.screenshot({ path: `${SHOTS}/desktop-result.png`, fullPage: true });
  await desk.pdf?.({ path: `${SHOTS}/saved-report.pdf`, format: "A4", printBackground: true }).catch(() => {});
  const dark = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark", reducedMotion: "reduce" })).newPage();
  await dark.goto(URL); await dark.evaluate(() => localStorage.clear());
  await dark.screenshot({ path: `${SHOTS}/dark-home.png`, fullPage: true });
  await dark.click('[data-testid="example-fake-chat-order.png"]');
  await dark.waitForSelector('[data-testid="result"]', { timeout: 120000 });
  await dark.waitForTimeout(1000);
  await dark.screenshot({ path: `${SHOTS}/dark-result.png`, fullPage: true });
} finally {
  await browser.close();
  server.kill();
}
console.log(`\n${pass} passed, ${fail} failed; slowest check ${(slowest / 1000).toFixed(1)} s; page errors: ${errors.length ? errors.join(" | ") : "none"}`);
process.exit(fail || errors.length ? 1 : 0);
