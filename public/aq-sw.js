// Network-only service worker; never cache account or API responses.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{if(event.request.mode==="navigate"&&new URL(event.request.url).origin===self.location.origin)event.respondWith(fetch(event.request).catch(()=>new Response("<!doctype html><meta name='viewport' content='width=device-width'><title>AfterQueue offline</title><body style='background:#151c30;color:#faf2f6;font:16px system-ui;padding:30px'><h1>AfterQueue is offline</h1><p>Reconnect to access your account.</p></body>",{headers:{"Content-Type":"text/html; charset=utf-8"}})))});
