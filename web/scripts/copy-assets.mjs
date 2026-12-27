// Copies Tesseract.js worker, core (WASM) and English language data into public/,
// so text reading works offline and nothing is fetched from a CDN.
import { cpSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
const nm = "node_modules", out = "public/tesseract";
mkdirSync(join(out, "core"), { recursive: true });
mkdirSync(join(out, "lang"), { recursive: true });
cpSync(join(nm, "tesseract.js/dist/worker.min.js"), join(out, "worker.min.js"));
for (const f of readdirSync(join(nm, "tesseract.js-core")))
  if (/^tesseract-core.*\.(wasm|wasm\.js|js)$/.test(f)) cpSync(join(nm, "tesseract.js-core", f), join(out, "core", f));
const lang = join(nm, "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz");
if (!existsSync(lang)) throw new Error("English language data missing: " + lang);
cpSync(lang, join(out, "lang/eng.traineddata.gz"));
console.log("Tesseract assets copied to", out);
