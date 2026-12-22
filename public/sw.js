// Intentionally network-only: the owner-private dashboard and fitness data
// must never be persisted in a service-worker cache.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/") return;
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Daystride offline</title><body style="font:16px system-ui;background:#edf2ee;color:#174a39;padding:24px"><h1>Daystride is offline</h1><p>Connect to the internet to view your private records.</p><p>Refresh this page when you are connected.</p></body></html>',
    {status:503, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}}
  )));
});
