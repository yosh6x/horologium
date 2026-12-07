/* Horologium : fonctionne hors ligne. L'application est mise en cache ; les données restent dans IndexedDB. */

const VERSION = "horologium-v2.33.0";
const APP = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./referentiel.json", "./photos/brocante/molnija.jpg", "./photos/brocante/seiko-snk381.jpg", "./photos/brocante/seiko-skx007.jpg", "./photos/brocante/vostok-amphibia.jpg", "./photos/brocante/molnija-fond.jpg", "./photos/brocante/vostok-amphibia-fond.jpg", "./photos/brocante/lip-ancienne.jpg"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== "horologium-polices" && k !== "horologium-photos" && k !== "horologium-partage").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Partage vers Horologium (lien d'annonce, captures) : gardé le temps que la page le reprenne.
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname.endsWith("/partage")) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData();
        await caches.delete("horologium-partage");
        const c = await caches.open("horologium-partage");
        const fs = fd.getAll("images").filter((f) => f && typeof f === "object" && f.size);
        for (const [i, f] of fs.entries()) await c.put(`./partage/f${i}`, new Response(f, { headers: { "content-type": f.type || "image/jpeg", "x-nom": encodeURIComponent(f.name || "") } }));
        await c.put("./partage/meta", new Response(JSON.stringify({ title: fd.get("title") || "", text: fd.get("text") || "", url: fd.get("url") || "", n: fs.length })));
      } catch {}
      return Response.redirect("./?partage=1#plus", 303);
    })());
    return;
  }
  if (req.method !== "GET") return;
  // Polices Google : servies depuis le cache, rafraîchies en arrière-plan.
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open("horologium-polices").then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((r) => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // Photos du référentiel (Wikimedia Commons) : gardées en cache après le premier affichage.
  if (url.hostname === "upload.wikimedia.org" || url.hostname === "thumb.wikimedia.org") {
    e.respondWith(caches.open("horologium-photos").then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone());
      return r;
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  // Page : réseau d'abord pour recevoir les mises à jour, cache si hors ligne.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put("./index.html", copy)); return r; })
      .catch(() => caches.match("./index.html", { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});
