// Lets the web app open without a connection. The jobs are not here: the app keeps them itself.
const store = "fieldflow-1";

self.addEventListener("install", (event) => { self.skipWaiting(); event.waitUntil(caches.open(store).then((cache) => cache.add("/"))); });
// The page was there before this file, so it tells what it has loaded already.
self.addEventListener("message", ({ data }) => { if (Array.isArray(data)) void caches.open(store).then((cache) => Promise.all(data.map(async (address) => (await cache.match(address)) ?? cache.add(address).catch(() => undefined)))); });
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== location.origin || pathname.startsWith("/api/") || pathname.startsWith("/r/") || pathname === "/health") return;
  if (request.mode === "navigate") {
    // The newest page when there is a connection, or else the last one.
    event.respondWith(fetch(request).then((answer) => { if (answer.ok) { const copy = answer.clone(); event.waitUntil(caches.open(store).then((cache) => cache.put("/", copy))); } return answer; }).catch(() => caches.match("/")));
  } else if (pathname.startsWith("/_expo/") || pathname.startsWith("/assets/")) {
    // The name of these files changes with their content, so a copy is never old.
    event.respondWith(caches.match(request).then((found) => found ?? fetch(request).then((answer) => { if (answer.ok) { const copy = answer.clone(); event.waitUntil(caches.open(store).then((cache) => cache.put(request, copy))); } return answer; })));
  }
});
