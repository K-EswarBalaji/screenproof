import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Security rule (Content Security Policy): the browser may load and contact only this site itself.
// It is written into the page, sent as a header by "vite preview", and put in dist/_headers for hosts
// that read that file (Netlify, Cloudflare Pages). Not used by the dev server, which needs inline scripts.
const CSP = [
  "default-src 'self'",
  "script-src 'self' blob: 'wasm-unsafe-eval'",      // blob + wasm: the text reader
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data:",
  "img-src 'self' blob: data:",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'",
].join("; ");

const security: Plugin = {
  name: "screenproof-security", apply: "build",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
  generateBundle() { this.emitFile({ type: "asset", fileName: "_headers", source: `/*\n  Content-Security-Policy: ${CSP}\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n` }); },
};

export default defineConfig(() => ({
  plugins: [react(), security],
  preview: { headers: { "Content-Security-Policy": CSP, "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" } },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
}));
