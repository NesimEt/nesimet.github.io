// Network-first: always tries the latest page, falls back to the saved copy when offline.
const C = "nesim-v1";
self.addEventListener("install", e => { self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(r, {cache: "no-cache"}).then(res => {
      const copy = res.clone();
      caches.open(C).then(c => c.put(r, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match("./")))
  );
});

// phone notifications
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.t || "NesimEt", {
    body: d.b || "", tag: d.g || undefined, renotify: !!d.g, icon: "/icon-192.png", badge: "/badge-96.png", lang: "am", data: { u: d.u || "/" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = String((e.notification.data || {}).u || "/"), h = u.slice(1);
  const note = h ? caches.open(C).then(c => c.put("/__tap", new Response(JSON.stringify({ h, t: Date.now() })))).catch(() => {}) : 0;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async a => {
    const c = a.find(x => new URL(x.url).origin === location.origin && !/\.html/.test(x.url));
    await note;
    if (!c) return self.clients.openWindow(u);
    if (h) c.postMessage({ n: h });
    try { return await c.focus(); } catch (x) { return self.clients.openWindow(u); }
  }));
});
