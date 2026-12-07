/* ============================================================
   sw.js — Service Worker PWA (GitHub Pages)
   - Kerangka aplikasi di-cache → buka ulang instan & tahan offline
   - Permintaan ke Apps Script TIDAK PERNAH di-cache (data selalu segar)
   - HTML & config.js: jaringan dulu (perubahan langsung terasa)
   - CSS/JS/ikon: tampilkan cache, perbarui di latar (stale-while-revalidate)
   - Gambar (Drive/YouTube) & font: cache dengan batas jumlah
   Naikkan VERSI setiap kali Anda mengubah berkas frontend.
   ============================================================ */
const VERSI = 'kl-1.0.0';
const SHELL = 'shell-' + VERSI;
const RUNTIME = 'runtime-' + VERSI;
const GAMBAR = 'img-v1';
const ASET = [
  './', './index.html', './admin.html', './manifest.json', './manifest-admin.json',
  './css/base.css?v=1.0.0', './css/landing.css?v=1.0.0', './css/admin.css?v=1.0.0',
  './js/config.js?v=1.0.0', './js/icons.js?v=1.0.0', './js/core.js?v=1.0.0', './js/landing.js?v=1.0.0',
  './js/admin-core.js?v=1.0.0', './js/admin-pages.js?v=1.0.0',
  './icons/favicon.svg', './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all(ASET.map((u) => c.add(u).catch(() => null)))));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== RUNTIME && k !== GAMBAR).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function batasi(nama, maks) {
  const c = await caches.open(nama);
  const k = await c.keys();
  for (let i = 0; i < k.length - maks; i++) await c.delete(k[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 1) API Apps Script & login Google → selalu jaringan
  if (/(^|\.)script\.google(usercontent)?\.com$/.test(url.hostname) || url.hostname === 'accounts.google.com' || url.hostname === 'oauth2.googleapis.com') return;

  // 2) Halaman HTML & config.js → jaringan dulu, cadangan cache
  if (url.origin === location.origin && (req.mode === 'navigate' || /config\.js$/.test(url.pathname))) {
    e.respondWith(fetch(req).then((res) => {
      const salin = res.clone();
      caches.open(RUNTIME).then((c) => c.put(req, salin));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: req.mode === 'navigate' }).then((r) => r || caches.match('./index.html'))));
    return;
  }

  // 3) Aset statis sendiri → stale-while-revalidate
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then((cached) => {
      const jar = fetch(req).then((res) => {
        if (res.ok) { const salin = res.clone(); caches.open(RUNTIME).then((c) => c.put(req, salin)); }
        return res;
      }).catch(() => cached);
      return cached || jar;
    }));
    return;
  }

  // 4) Font Google → cache dulu
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then((c) => c || fetch(req).then((res) => { const s = res.clone(); caches.open(RUNTIME).then((x) => x.put(req, s)); return res; })));
    return;
  }

  // 5) Gambar Drive / YouTube / lainnya → stale-while-revalidate, maks 80 berkas
  if (req.destination === 'image') {
    e.respondWith(caches.open(GAMBAR).then((c) => c.match(req).then((cached) => {
      const jar = fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); batasi(GAMBAR, 80); }
        return res;
      }).catch(() => cached);
      return cached || jar;
    })));
  }
});
