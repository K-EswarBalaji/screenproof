// ScreenProof service worker: (1) receives images shared from other apps (Web Share Target),
// (2) keeps the app and the text reader available offline. Screenshots are never sent anywhere.
const SHELL = "screenproof-shell-v1";

// The first page loads before this helper runs, so save that page and its files here; otherwise the app can't be reopened offline.
// shortcut: the text reader (several MB) is saved at the first check, not here; save it here if people need offline checks before that.
self.addEventListener("install", e => e.waitUntil((async () => {
  const cache = await caches.open(SHELL), page = await fetch("/", { cache: "no-cache" });
  if (!page.ok) throw new Error("page not available");
  const files = [...(await page.clone().text()).matchAll(/(?:src|href)="(\/[^"]+)"/g)].map(m => m[1]);
  await cache.addAll(files);
  await cache.put("/", page);
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  // Share target: store the shared image, then open the app, which picks it up.
  if (event.request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith((async () => {
      const form = await event.request.formData();
      const file = form.get("image");
      if (file && typeof file !== "string") {
        const cache = await caches.open("screenproof-share");
        await cache.put("/shared-image", new Response(file, { headers: { "Content-Type": file.type || "image/png" } }));
      }
      return Response.redirect("/?shared=1", 303);
    })());
    return;
  }
  if (event.request.method !== "GET") return;

  // Pages: network first, fall back to the cached app when offline.
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).then(r => {
      const copy = r.clone(); caches.open(SHELL).then(c => c.put("/", copy)); return r;
    }).catch(() => caches.match("/")));
    return;
  }
  // Files (scripts, styles, text-reader data): cache first, they never change under the same name
  // except the text-reader files, which are versioned by the package.
  event.respondWith(caches.match(event.request, { ignoreVary: true }).then(hit => hit || fetch(event.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(event.request, copy)); }
    return r;
  })));
});
