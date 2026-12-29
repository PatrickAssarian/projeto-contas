// Service worker resiliente: rede primeiro, cache como reserva.
const CACHE = "contas-v11";
const ARQUIVOS = [
  "./", "index.html", "css/style.css", "js/app.js", "js/calc.js",
  "js/firebase.js", "js/firebase-config.js", "manifest.json", "manifest.webmanifest",
  "img/icon-192.png", "img/icon-512.png", "img/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await Promise.allSettled(ARQUIVOS.map(url => c.add(url)));
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copia = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
