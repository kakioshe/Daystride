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

// Only accept a day link derived from our own validated payload, never arbitrary URLs.
self.addEventListener("push", event => {
  let message={};
  try{message=event.data?.json()??{}}catch{}
  const date=typeof message.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(message.date)?message.date:null;
  const title=typeof message.title==="string"?message.title:"Daystride";
  const body=typeof message.body==="string"?message.body:"You have an upcoming activity.";
  event.waitUntil(self.registration.showNotification(title,{body,icon:"/icon-192.png",badge:"/icon-192.png",tag:typeof message.tag==="string"?message.tag:undefined,data:{date}}));
});
self.addEventListener("notificationclick", event=>{
  event.notification.close();
  const date=event.notification.data?.date;
  const url=new URL("/",self.location.origin);
  if(typeof date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(date)){url.searchParams.set("view","timeline");url.searchParams.set("date",date)}
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const same=windows.find(client=>new URL(client.url).origin===self.location.origin&&new URL(client.url).pathname==="/");
    if(same){try{const navigated=await same.navigate(url.href);if(navigated){await navigated.focus();return}}catch{}}
    await self.clients.openWindow(url.href);
  })());
});
