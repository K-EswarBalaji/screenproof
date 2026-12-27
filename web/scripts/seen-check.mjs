// Tests the seen-before memory in the real app: different screenshots must not trigger it, copies must.
//   npm run build && node scripts/seen-check.mjs [folder]
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
const DIR = process.argv[2] ?? "samples/fresh", PORT = 4333;
const files = Object.keys(JSON.parse(readFileSync(`${DIR}/labels.json`, "utf8")).cases);
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"]);
await new Promise((ok, fail) => { server.stdout.on("data", d => String(d).includes(String(PORT)) && ok()); server.on("exit", c => fail(new Error("server stopped " + c))); });
const b = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
try {
  const page = await (await b.newContext({ reducedMotion: "reduce" })).newPage();
  const check = async input => {
    await page.goto(`http://localhost:${PORT}/`);
    await page.setInputFiles('[data-testid="file"]', input);
    await page.waitForSelector('[data-testid="result"]', { timeout: 120000 });
    return page.evaluate(() => { const a = globalThis.__screenproofLast; return { by: a.seen?.by ?? null, ref: a.claim.ref, screen: a.screen }; });
  };
  const wrong = []; let noRef = 0;
  for (const f of files) { const r = await check(`${DIR}/${f}`); if (!r.ref) noRef++; if (r.by) wrong.push(`${f} (${r.by})`); }
  console.log(`different screenshots: ${files.length}, without a readable reference: ${noRef}; wrongly "seen before": ${wrong.length} ${wrong.join(", ")}`);
  // Half size + JPEG 60, like a WhatsApp copy
  const picks = files.filter(f => f.endsWith(".png") && f.startsWith("genuine")).slice(0, 40), missed = []; const by = {};
  for (const f of picks) {
    const src = "data:image/png;base64," + readFileSync(`${DIR}/${f}`).toString("base64");
    const jpg = await page.evaluate(async s => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement("canvas"); c.width = i.width / 2; c.height = i.height / 2; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", .6).split(",")[1]; }, src);
    const r = await check({ name: f.replace("png", "jpg"), mimeType: "image/jpeg", buffer: Buffer.from(jpg, "base64") });
    if (r.by) by[r.by] = (by[r.by] ?? 0) + 1; else missed.push(f);
  }
  console.log(`compressed copies: ${picks.length}; recognised: ${picks.length - missed.length} ${JSON.stringify(by)}; missed: ${missed.join(", ") || "none"}`);
} finally { await b.close(); server.kill(); }
