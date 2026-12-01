const CACHE_NAME = "tiko-wallet-public-shell-v5";
const STATIC_ASSETS = ["./", "./index.html", "./tiko-fan.html", "./community.html", "./src/styles/main.css", "./src/app/app.js", "./manifest.webmanifest", "./solana-devnet.html", "./src/devnet/solana-devnet.mjs", "./src/devnet/solana-devnet-ui.mjs", "./src/tiko-fan/studio.mjs", "./src/community/community.mjs"];
const STATIC_PATHS = new Set(STATIC_ASSETS.map(path => new URL(path, self.location.href).pathname));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !STATIC_PATHS.has(url.pathname)) return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok && response.type === "basic") caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});
