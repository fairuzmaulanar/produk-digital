# KaryaLokal — Etalase Produk Digital & Kelas

Frontend statis (PWA) untuk GitHub Pages. Backend: Google Apps Script REST API (berkas `.gs` terpisah, tidak ada di repo ini).

- `index.html` — landing page publik: hero slideshow, etalase produk, hasil kelas, testimoni, kurikulum + video autoplay (muted), checkout penangkap leads.
- `admin.html` — dashboard Admin & Superadmin: statistik, CRUD konten + unggah gambar, kelas & kurikulum, leads (filter, follow-up, Chat WA, blast WA), export CSV/XLSX, log aktivitas, pengaturan, role pengguna, data dummy, migrasi.
- `js/config.js` — **satu-satunya berkas yang perlu diubah**: isi `GAS_URL`. Kosong = Mode Demo.

```
index.html  admin.html  sw.js  manifest.json  manifest-admin.json
css/  base.css  landing.css  admin.css
js/   config.js  icons.js  core.js  landing.js  admin-core.js  admin-pages.js  demo.js
icons/
```

Tanpa framework dan tanpa build step: HTML + CSS + JavaScript biasa, ikon SVG inline, grafik SVG buatan sendiri.

Panduan lengkap: **PANDUAN-INSTALASI.md**.
