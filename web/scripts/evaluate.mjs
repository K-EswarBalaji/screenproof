// Measures accuracy on the test set: runs every image through the real app in Chrome (same as a
// user would), then prints and saves a confusion table, detection per rule, and the false-alarm rate.
//   npm run evaluate     (builds, makes the test set if missing, writes ../docs/evaluation-v0.1.md)
//   node scripts/evaluate.mjs <folder> <report.md> <title>   (e.g. a fresh, never-seen test set)
import { spawn, execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const DIR = process.argv[2] ?? "samples/testset";
const REPORT = process.argv[3] ?? "../docs/evaluation-v0.1.md";
const TITLE = process.argv[4] ?? "development set (used while tuning the rules)";
if (!existsSync(`${DIR}/labels.json`)) execFileSync(process.execPath, ["scripts/make-testset.mjs"], { stdio: "inherit" });
const { seed, cases } = JSON.parse(readFileSync(`${DIR}/labels.json`, "utf8"));
const PORT = 4329, PARALLEL = 3;

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"]);
await new Promise((ok, fail) => {
  server.stdout.on("data", d => String(d).includes(String(PORT)) && ok());
  server.on("exit", code => fail(new Error(`preview server stopped (code ${code}); is port ${PORT} in use?`)));
});
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const files = Object.keys(cases);
const results = {};
let next = 0, done = 0;

async function worker() {
  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  while (next < files.length) {
    const file = files[next++];
    if (cases[file].checkedAt) await page.clock.setFixedTime(cases[file].checkedAt);   // the moment the user checks it
    await page.goto(`http://localhost:${PORT}/`);
    await page.evaluate(() => localStorage.clear());
    const t0 = Date.now();
    await page.setInputFiles('[data-testid="file"]', `${DIR}/${file}`);
    await page.waitForSelector('[data-testid="result"], [data-testid="error"]', { timeout: 120000 });
    const r = await page.evaluate(() => { const a = globalThis.__screenproofLast; return a ? { verdict: a.verdict.kind, points: a.verdict.points, screen: a.screen, findings: a.reports.flatMap(x => x.findings.map(f => f.id)) } : null; });
    results[file] = { ...(r ?? { verdict: "error", findings: [] }), ms: Date.now() - t0 };
    process.stdout.write(`\r${++done}/${files.length} checked`);
  }
}
try { await Promise.all(Array.from({ length: PARALLEL }, worker)); }
finally { await browser.close(); server.kill(); }
console.log();

// ---- scoring ----
const VERDICTS = ["no_problems", "suspicious", "likely_fake", "not_paid", "inconclusive"];
const flagged = v => v === "suspicious" || v === "likely_fake";
const rows = files.map(f => ({ file: f, ...cases[f], ...results[f] }));
const genuine = rows.filter(r => r.truth === "genuine"), fake = rows.filter(r => r.truth === "fake");
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "n/a");
const count = (rs, fn) => rs.filter(fn).length;

const table = [["", ...VERDICTS], ...["genuine", "fake"].map(t => [t, ...VERDICTS.map(v => count(rows, r => r.truth === t && r.verdict === v))])];
const falseAlarms = genuine.filter(r => flagged(r.verdict));
const falseAccuse = genuine.filter(r => r.verdict === "likely_fake");
const caught = fake.filter(r => flagged(r.verdict));
// a rule label also matches its sub-findings ("retyped" -> "retyped.patch")
const has = (r, rule) => r.findings.some(f => f === rule || f.startsWith(rule + "."));
const caughtRight = fake.filter(r => flagged(r.verdict) && has(r, r.rule));
const answered = rows.filter(r => r.verdict !== "inconclusive" && r.verdict !== "error");
const correct = answered.filter(r => (r.truth === "fake") === flagged(r.verdict));

const perRule = Object.entries(Object.groupBy(fake, r => r.rule)).map(([rule, rs]) => [rule, rs.length, count(rs, r => has(r, rule)), count(rs, r => r.verdict === "inconclusive")]);
const by = key => Object.entries(Object.groupBy(rows, r => String(r[key]))).map(([k, rs]) => {
  const g = rs.filter(r => r.truth === "genuine"), f = rs.filter(r => r.truth === "fake");
  return [k, rs.length, pct(count(f, r => flagged(r.verdict)), f.length), pct(count(g, r => flagged(r.verdict)), g.length), pct(count(rs, r => r.verdict === "inconclusive"), rs.length)];
});
const md = (head, body) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...body.map(r => `| ${r.join(" | ")} |`)].join("\n");
const misses = rows.filter(r => (r.truth === "fake" && !(flagged(r.verdict) && has(r, r.rule))) || (r.truth === "genuine" && flagged(r.verdict)));
const times = rows.map(r => r.ms).sort((a, b) => a - b);

const report = `# ScreenProof — accuracy on the synthetic ${TITLE} (v0.1)

> **In short.** ${rows.length} made-up screenshots (${genuine.length} genuine, ${fake.length} with a planted mistake) were checked by the real app in Chrome.
> It caught **${pct(caught.length, fake.length)}** of the fakes, wrongly raised a warning on **${pct(falseAlarms.length, genuine.length)}** of genuine screenshots,
> and called a genuine screenshot "likely fake" **${falseAccuse.length}** times. When it gave an answer (not "can't tell"), it was right **${pct(correct.length, answered.length)}** of the time.
>
> **Honest limit:** these are synthetic screenshots of our own fictional apps (Pretend app 1, PayLite, QuickWallet, pretend chat app), drawn in Chrome.
> Real screenshots from real phones and real apps will be harder. These numbers show the rules work as designed; they are **not** the real-world accuracy.
> That needs the blind test set of real screenshots described in the design (Section 8).

Made by \`npm run evaluate\` · seed ${seed} · ${new Date().toLocaleDateString("en-CA")} · median ${(times[times.length >> 1] / 1000).toFixed(1)} s per image, slowest ${(times.at(-1) / 1000).toFixed(1)} s (3 at a time).

## What was varied
- **Designs:** 3 fictional payment apps + 1 fictional chat app, light and dark (35% dark).
- **Fonts:** Roboto, Segoe UI, Arial, Verdana, Tahoma.
- **Phone sizes:** 720×1600, 1080×2400, 1170×2532 (iPhone-like).
- **Clock:** 24-hour ("14:32") and 12-hour without am/pm ("2:32").
- **When it was checked:** 1 to 120 minutes after the screenshot was taken, on the same day.
- **Date formats:** 8 (e.g. "Thu, 10 Dec 2026, 14:32", "10 Dec, 2:32 pm", "10/12/2026 14:32", "2:32 pm on 10 Dec 2026", "Today, 2:32 pm").
- **How it was saved:** PNG (60%), JPEG quality 85 (20%), WhatsApp-like: half size + JPEG 60 (20%).

## Confusion table (rows = truth, columns = app's verdict)
${md(table[0], table.slice(1))}

- **Catch rate** (fake → suspicious or likely fake): ${caught.length}/${fake.length} = **${pct(caught.length, fake.length)}** (with the right reason: ${pct(caughtRight.length, fake.length)})
- **False-alarm rate** (genuine → suspicious or likely fake): ${falseAlarms.length}/${genuine.length} = **${pct(falseAlarms.length, genuine.length)}**
- **False accusations** (genuine → likely fake): **${falseAccuse.length}**
- **"Can't tell" rate:** ${pct(count(rows, r => r.verdict === "inconclusive"), rows.length)}

## Detection per planted mistake
${md(["Rule", "Cases", "Found", "Rate", "Can't tell"], perRule.map(([r, n, f, i]) => [r, n, f, pct(f, n), i]))}

## Breakdown by condition
${["save", "device", "clock", "format", "layout", "dark", "font"].map(k => `### By ${k}\n${md([k, "Images", "Fakes caught", "Genuine flagged", "Can't tell"], by(k))}`).join("\n\n")}

## Every miss and false alarm
${misses.length ? md(["File", "Truth", "Verdict", "Expected rule", "Found", "Conditions"], misses.map(r => [r.file, r.truth, r.verdict, r.rule ?? "—", r.findings.join(", ") || "—", `${r.save}, ${r.device}, clock ${r.clock}, ${r.format}`])) : "None."}
`;
writeFileSync(REPORT, report);
writeFileSync(`${DIR}/results.json`, JSON.stringify(results, null, 2));
console.log(md(table[0], table.slice(1)));
console.log(`\nCatch rate ${pct(caught.length, fake.length)} | false alarms ${pct(falseAlarms.length, genuine.length)} | false accusations ${falseAccuse.length} | accuracy when answering ${pct(correct.length, answered.length)}`);
console.log(md(["Rule", "Cases", "Found", "Rate", "Can't tell"], perRule.map(([r, n, f, i]) => [r, n, f, pct(f, n), i])));
console.log(`\n${misses.length} misses/false alarms listed in ${REPORT}`);
