// Offline cache. VERSION and FILES are filled in by scripts/build.mjs; a new version replaces the old cache.
const VERSION = '1.3.0-70b7cc118660d3ca';
const FILES = ["./","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./index.html","./manifest.webmanifest","./online.html","./src/ai/ai.js","./src/ai/eval.js","./src/campaign/campaign.js","./src/campaign/roster.js","./src/core/board.js","./src/core/data.js","./src/core/depth.js","./src/core/fixed.js","./src/core/hash.js","./src/core/hex.js","./src/core/orders.js","./src/core/resolve.js","./src/core/rng.js","./src/core/rules.js","./src/core/types.js","./src/core/visibility.js","./src/level/generate.js","./src/level/tiers.js","./src/level/validate.js","./src/net/registry.js","./src/net/schema.js","./src/net/session.js","./src/render/anim.js","./src/render/audio.js","./src/render/decor.js","./src/render/draw.js","./src/render/gestures.js","./src/render/main.js","./src/render/offline.js","./src/render/online.js","./src/render/panels.js","./src/render/people.js","./src/render/resultfx.js","./src/render/sprites.js","./src/render/tutorial-art.js","./src/render/tutorial.js","./src/save/backup.js","./src/save/format.js","./src/sim/match.js","./style.css","./version.js"];
const CACHE = 'hexfront-' + VERSION;
// Do not replace the worker while a match is open. New builds wait until old tabs close.
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hexfront-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Only the game's own files are cached. Everything else (the match server's /view, /deploy, /command, ...)
// always goes to the network, otherwise an online match would be stuck on a stale cached view.
const SCOPE = new URL('./', self.location).pathname;
const KNOWN = new Set(FILES.map(f => new URL(f, self.location).pathname));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !KNOWN.has(u.pathname)) return;
  e.respondWith(caches.open(CACHE).then(cache => cache.match(e.request, { ignoreSearch: true })).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => e.request.mode === 'navigate' ? caches.open(CACHE).then(c => c.match(SCOPE + 'index.html')) : Response.error())));
});
