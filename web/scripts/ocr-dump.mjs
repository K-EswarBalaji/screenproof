import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
// Debug tool: print what the text reader saw for sample screenshots.
//   node scripts/ocr-dump.mjs genuine-payment.png ...
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", "4328", "--strictPort"]);
await new Promise(ok => server.stdout.on("data", d => String(d).includes("4328") && ok()));
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
const p = await b.newPage();
for (const f of process.argv.slice(2)) {
  await p.goto("http://localhost:4328/");
  await p.setInputFiles('[data-testid="file"]', (f.includes("/") ? f : "samples/out/" + f));
  await p.waitForSelector('[data-testid="result"]', { timeout: 120000 });
  const a = await p.evaluate((W) => { globalThis.__words = W; const a = globalThis.__screenproofLast; return { v: a.verdict.kind, found: a.reports.flatMap(r => r.findings.map(x => x.id + " (" + x.title + ")")).join("; "), lines: a.lines.map(l => `${Math.round(l.box.y)} h${Math.round(l.box.h)} c${Math.round(l.conf)}: ${l.text}` + (globalThis.__words ? "   [" + l.words.map(w => w.text + ":" + Math.round(w.conf)).join(" ") + "]" : "")), rep: [...a.reports.map(r => r.name + ": " + r.note), "headline re-read: " + JSON.stringify(a.headlineRead)] }; }, !!process.env.WORDS);
  console.log("=== " + f, a.v, a.found); console.log(a.lines.join("\n")); console.log(a.rep.join("\n"));
}
await b.close(); server.kill();
