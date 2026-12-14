// Marvel YU service worker: ilova qobig'i offline ishlaydi, API/rasmlar tarmoqdan olinadi.
const CACHE = "marvel-yu-v2";
const SHELL = ["./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", e => {
  // Bitta fayl topilmasa ham o'rnatish to'xtab qolmasligi uchun har birini alohida qo'shamiz
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Sahifalar: avval tarmoq (yangi versiya), yo'q bo'lsa keshdan
  if (req.mode === "navigate") {
    const isHome = url.origin === location.origin &&
      (url.pathname === "/" || url.pathname.endsWith("/index.html"));
    e.respondWith(
      fetch(req).then(res => {
        // Faqat bosh sahifani asosiy kesh sifatida saqlaymiz
        if (isHome && res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put("./index.html", copy));
        }
        return res;
      }).catch(() =>
        caches.match(req).then(hit => hit || caches.match("./index.html"))
      )
    );
    return;
  }

  // Poster rasmlari (TMDB) va shriftlar: keshdan, orqada yangilanadi
  if (url.hostname === "image.tmdb.org" || url.hostname.endsWith("gstatic.com") || url.hostname === "fonts.googleapis.com") {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res && (res.ok || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }

  // O'z fayllarimiz: keshdan, bo'lmasa tarmoq
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
  }
  // Boshqa so'rovlar (Supabase va h.k.) tegilmaydi
});
