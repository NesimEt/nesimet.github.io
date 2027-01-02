// The page: the newest copy, but on a slow network the saved copy is shown after a short wait and the new one is kept for next time.
// Pictures and other files of the site: newest first, saved copy when offline. Letters and the Firebase files never change: saved copy first.
const C = "nesim-v1", X = "nesim-x1";
self.addEventListener("install", e => { self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== X).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (n, r, res) => { if (res && res.ok) { const copy = res.clone(); return caches.open(n).then(c => c.put(r, copy)).catch(() => {}); } };
const WAIT = 1500;
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (u.origin !== location.origin) {
    const font = u.host === "fonts.gstatic.com", css = u.host === "fonts.googleapis.com";
    if (!font && !css && !(u.host === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/"))) return;
    const net = () => fetch(r.url, { mode: "cors", credentials: "omit" }).then(res => { e.waitUntil(Promise.resolve(keep(X, r.url, res))); return res; });
    e.respondWith(caches.open(X).then(c => c.match(r.url)).catch(() => null).then(m => {
      if (!m) return net().catch(() => fetch(r));
      if (css) e.waitUntil(net().catch(() => {}));
      return m;
    }));
    return;
  }
  // Android app: a small request that is answered late on purpose (see "hld" in index.html)
  if (u.pathname === "/__hold") { e.respondWith(new Promise(ok => setTimeout(() => ok(new Response("", { status: 204 })), 4000))); return; }
  const net = fetch(r, { cache: "no-cache" }).then(res => { const k = keep(C, r, res); if (k) e.waitUntil(k); return res; });
  const old = () => caches.match(r).then(m => m || (r.mode === "navigate" ? caches.match("./") : undefined));
  if (r.mode === "navigate" && u.pathname === "/") {
    e.waitUntil(net.then(() => {}, () => {}));
    e.respondWith(new Promise((ok, no) => {
      const t = setTimeout(() => old().then(m => { if (m) ok(m); }).catch(() => {}), WAIT);
      net.then(res => { clearTimeout(t); ok(res); }, x => { clearTimeout(t); old().then(m => m ? ok(m) : no(x), () => no(x)); });
    }));
    return;
  }
  e.respondWith(net.catch(x => old().then(m => { if (m) return m; throw x; })));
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
