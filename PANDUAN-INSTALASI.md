# Panduan Instalasi — KaryaLokal (Etalase Produk Digital & Kelas)

Aplikasi ini terdiri dari **dua bagian** yang dipasang terpisah:

| Bagian | Isi | Dipasang di |
|---|---|---|
| **Backend** (mesin data) | 7 berkas `.gs` + `appsscript.json` | Google Apps Script (akun Google Anda) |
| **Frontend** (tampilan) | Folder `karyalokal-web` (hasil ekstrak ZIP) | GitHub Pages (gratis) |

```
Pengunjung ──► GitHub Pages (index.html, admin.html)
                    │  fetch JSON (text/plain, tanpa iframe)
                    ▼
             Google Apps Script (Web App /exec)
                    │
         Google Sheets (database) · Drive (gambar) · Gmail · Fonnte (WA)
```

> 💡 **Coba dulu tanpa instalasi:** buka `index.html` dari folder hasil ekstrak (atau versi yang sudah online). Selama `GAS_URL` di `js/config.js` masih kosong, aplikasi berjalan dalam **Mode Demo** dengan data contoh yang tersimpan di browser.

Perkiraan waktu: **±30–45 menit** untuk pertama kali.

---

## TAHAP 1 — Pasang Backend di Google Apps Script

### 1.1 Buat proyek

1. Buka **https://script.google.com** → klik **Proyek baru**.
2. Klik judul "Proyek tanpa judul" di kiri atas → ganti menjadi `KaryaLokal API`.
3. Klik ikon ⚙️ **Setelan Proyek** (kiri) → centang **"Tampilkan file manifes appsscript.json di editor"**.
4. Masih di Setelan Proyek, pastikan **Zona waktu** = `(GMT+07:00) Jakarta`.

### 1.2 Salin berkas backend

Kembali ke ikon **< > Editor**. Buat berkas berikut (klik **+** di samping "Berkas" → **Skrip**), lalu tempel isinya **persis** dari berkas yang Anda terima:

| No | Nama berkas di editor | Sumber |
|---|---|---|
| 1 | `appsscript.json` (sudah ada — timpa isinya) | `appsscript.json` |
| 2 | `Kode` | `Kode.gs` |
| 3 | `Auth` | `Auth.gs` |
| 4 | `Publik` | `Publik.gs` |
| 5 | `Notifikasi` | `Notifikasi.gs` |
| 6 | `Admin` | `Admin.gs` |
| 7 | `Setup` | `Setup.gs` |
| 8 | `Migrasi` | `Migrasi.gs` |

- Berkas bawaan `Kode.gs` / `Code.gs`: hapus isinya lalu tempel isi `Kode.gs` (atau ganti namanya menjadi `Kode`).
- Saat membuat skrip baru, **ketik namanya tanpa `.gs`** — editor menambahkan sendiri.
- Klik 💾 **Simpan** (Ctrl+S).

### 1.3 Jalankan setup awal (sekali saja)

1. Di bilah atas editor, pilih fungsi **`setupAwal`** → klik **▶ Jalankan**.
2. Muncul "Otorisasi diperlukan" → **Tinjau izin** → pilih akun Anda → **Lanjutan** → **Buka KaryaLokal API (tidak aman)** → **Izinkan**.
   *(Peringatan ini normal untuk skrip buatan sendiri.)*
3. Tunggu ±30–60 detik. Buka **Log eksekusi** di bawah. Anda akan melihat:
   - ✅ URL **Spreadsheet** database dan **Folder Drive**
   - 👑 Email Anda tercatat sebagai **Superadmin**
   - 🔐 **AKSES DARURAT** → `Username: darurat` dan `Sandi: xxxxxxxx`

> ⚠️ **Catat sandi darurat sekarang.** Sandi hanya tampil sekali di log ini. Jika hilang, jalankan fungsi `resetAksesDarurat` untuk membuat sandi baru.

Setup otomatis membuat: 12 sheet database, folder Drive (Uploads, Exports, Dummy), **data & gambar dummy**, rahasia sesi, dan 4 trigger (antrean notifikasi tiap 1 menit, rekap kunjungan tiap jam, pemanasan cache, pembersihan antrean harian).

### 1.4 Deploy sebagai Web App

1. Klik **Terapkan** (kanan atas) → **Deployment baru**.
2. Klik ⚙️ di "Pilih jenis" → **Aplikasi web**.
3. Isi:
   - **Deskripsi**: `v1`
   - **Jalankan sebagai**: **Saya** (email Anda)
   - **Yang memiliki akses**: **Siapa saja** ← *wajib, agar GitHub Pages bisa memanggil API*
4. Klik **Terapkan** → salin **URL aplikasi web** (berakhiran `/exec`).

### 1.5 Uji API

Tempel di browser: `URL_EXEC_ANDA?action=publik.konten`
Jika muncul teks JSON yang diawali `{"success":true,...` → backend siap. ✅

---

## TAHAP 2 — Pasang Frontend di GitHub Pages

### 2.1 Siapkan folder

1. Ekstrak `karyalokal-web.zip` → klik kanan → **Extract All**. Hasilnya folder **`karyalokal-web`**.
2. Buka folder itu. **Di dalamnya harus langsung terlihat** `index.html`, `admin.html`, folder `css`, `js`, `icons`.
   Jika yang terlihat justru folder `karyalokal-web` lagi, masuk satu tingkat ke dalamnya — folder yang berisi `index.html` itulah **folder proyek**.

### 2.2 Isi URL backend (satu-satunya berkas yang diubah)

Buka `js/config.js` dengan Notepad, isi `GAS_URL`:

```js
window.APP_CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/AKfycb.../exec',
  VERSI: '1.0.0'
};
```

Simpan. **Jangan** menaruh token/sandi apa pun di berkas ini — semua rahasia ada di Script Properties.

### 2.3 Upload ke GitHub (lewat terminal)

> Jangan pakai tombol "Upload files" di web GitHub — struktur folder `css/` dan `js/` bisa rusak.

1. Pasang Git: https://git-scm.com/download/win (pengaturan default). Cek: `git --version`.
2. Sekali seumur komputer:
   ```bash
   git config --global user.name "Nama Anda"
   git config --global user.email "email-github@anda.com"
   ```
3. Di github.com: **+** → **New repository** → nama mis. `karyalokal` → **Public** → **jangan** centang README → **Create**.
4. Buka folder **`karyalokal-web`** (yang berisi `index.html`) di File Explorer → klik address bar → ketik `powershell` → Enter. Jalankan `dir` dan pastikan `index.html` terlihat. **Folder inilah tempat `git init`.**
5. Jalankan satu per satu:
   ```bash
   git init
   git add .
   git commit -m "Upload pertama"
   git branch -M main
   git remote add origin https://github.com/USERNAME/karyalokal.git
   git push -u origin main
   ```
   Saat diminta **password**, tempel **Personal Access Token** (bukan sandi akun): buat di https://github.com/settings/tokens → *Generate new token (classic)* → centang **repo**. Layar tidak menampilkan karakter saat menempel — itu normal.

### 2.4 Aktifkan GitHub Pages

Repo → **Settings** → **Pages** → Source **Deploy from a branch** → Branch **main** / **(root)** → **Save** → centang **Enforce HTTPS**.
Tunggu 1–2 menit → situs Anda: `https://USERNAME.github.io/karyalokal/`
Dashboard: `https://USERNAME.github.io/karyalokal/admin.html`

---

## TAHAP 3 — Login Google untuk Dashboard

Sebelum Client ID diisi, masuk dashboard dengan **Akses darurat** (username `darurat` + sandi dari log).

1. Buka https://console.cloud.google.com → buat/ pilih proyek.
2. **APIs & Services → OAuth consent screen** → User Type **External** → isi nama aplikasi & email → simpan → **Publish app** (lingkup email dasar tidak memerlukan verifikasi).
3. **Credentials → Create credentials → OAuth client ID** → Application type **Web application**.
4. **Authorized JavaScript origins** → tambahkan `https://USERNAME.github.io` (tanpa garis miring dan tanpa nama repo).
5. Salin **Client ID** (`xxxx.apps.googleusercontent.com`).
6. Dashboard → **Pengaturan → Integrasi & Keamanan** → tempel di **Google OAuth Client ID** → **Simpan**.
7. Keluar, lalu masuk lagi → tombol **Masuk dengan Google** muncul.

Tambahkan admin lain di **Role Pengguna** (hanya email yang terdaftar & aktif yang bisa masuk).

---

## TAHAP 4 — Notifikasi WhatsApp & Email

- **Email** langsung aktif lewat Gmail Anda (akun gratis ±100 email/hari; sisa kuota terlihat di Pengaturan → Notifikasi).
- **WhatsApp (Fonnte):** daftar di https://fonnte.com → hubungkan nomor WA (scan QR) → salin **token** → Dashboard **Pengaturan → Integrasi** → tempel di **Token Fonnte** → Simpan. Token disimpan di Script Properties dan hanya tampil tersamar (`abcd••••••xyz`).
- Atur saklar & template pesan di **Pengaturan → Notifikasi & Template**, lalu klik **Uji Email / Uji WhatsApp**.
- Notifikasi dikirim lewat **antrean**: penyimpanan leads tetap instan, pesan terkirim dalam hitungan detik (atau paling lambat 1 menit oleh trigger). Kegagalan satu kanal tidak membatalkan penyimpanan leads.

---

## TAHAP 5 — Sebelum Go-Live

- [ ] Ganti konten dummy dengan produk, hasil kelas, testimoni, dan kelas asli.
- [ ] **Pengaturan → Data Dummy → Hapus Data Dummy** (menghapus baris `DMY-`, kunjungan contoh, dan gambar dummy).
- [ ] Isi **Link Pembayaran** tiap produk (kosongkan bila ingin pembeli diarahkan ke WhatsApp admin).
- [ ] Isi nomor WA & email admin di **Pengaturan → Kontak**.
- [ ] Uji checkout dari HP: isi form → data masuk ke menu **Leads** → notifikasi diterima.
- [ ] Uji akun **Admin** (bukan Superadmin): menu Pengaturan & Role Pengguna harus terkunci.

---

## Memperbarui Aplikasi

**Backend** (setelah mengubah `.gs`): **Terapkan → Kelola deployment → ✏️ Edit → Versi: Versi baru → Terapkan**. URL `/exec` tetap sama — tidak perlu mengubah `config.js`.

**Frontend** (setelah mengubah berkas di `karyalokal-web`): naikkan `VERSI` di `sw.js`, lalu dari folder `karyalokal-web`:
```bash
git add .
git commit -m "Pembaruan"
git push
```
Tekan **Ctrl+Shift+R** bila browser masih menampilkan versi lama.

---

## Migrasi dari Spreadsheet Lama (opsional)

Dashboard → **Pengaturan → Migrasi** → tempel ID/URL spreadsheet lama → **Pindai (simulasi)** → periksa laporan tambah/ubah/lewati → **Impor Sekarang**.
- Spreadsheet lama **hanya dibaca**; kolom dicocokkan berdasarkan **nama header**.
- Aman diulang (idempoten) — jalankan lagi sesaat sebelum go-live untuk menangkap leads terbaru (*delta sync*).
- Untuk data besar, bisa juga dari editor: `pindaiMigrasi('URL')` lalu `imporMigrasi('URL')`.

---

## Pemecahan Masalah

| Gejala | Penyebab & solusi |
|---|---|
| Landing menampilkan banner **Mode demo** | `GAS_URL` di `js/config.js` kosong/salah. Isi URL `/exec`, push ulang. |
| "Gagal terhubung ke server" | Deploy belum **Siapa saja**, atau URL salah. Uji `URL?action=publik.konten` di browser. |
| "Database belum disiapkan" | `setupAwal` belum dijalankan. |
| Perubahan kode `.gs` tidak berpengaruh | Belum deploy **Versi baru** (Kelola deployment → Edit). |
| Tombol Google tidak muncul / error origin | Client ID belum diisi, atau origin di Google Cloud belum `https://USERNAME.github.io`. |
| "Akun Anda belum terdaftar" | Tambahkan email di **Role Pengguna** (status aktif). |
| Gambar tidak tampil | Akun Workspace membatasi berbagi "siapa saja dengan link". Minta admin Workspace mengizinkan, atau pakai URL gambar publik. |
| WA tidak terkirim | Token Fonnte kosong/salah atau perangkat Fonnte terputus. Cek status di menu Leads (kolom Notifikasi). |
| Lupa sandi darurat | Editor Apps Script → jalankan `resetAksesDarurat` → lihat log. |
| Ingin memaksa semua orang logout | Jalankan `rotasiSecretSesi`. |
| Halaman 404 di GitHub Pages | `git init` dijalankan di folder yang salah. Pastikan `index.html` ada di root repo. |

---

## Ringkasan Keamanan

- Peran (Admin/Superadmin) **diperiksa di server** pada setiap aksi — menyembunyikan menu hanyalah lapisan tambahan.
- Endpoint publik hanya bisa membaca konten aktif dan menulis leads. `link_beli` baru diberikan setelah data pembeli tersimpan.
- Input dibersihkan dari HTML/skrip dan **formula injection** (`= + - @`), ditambah honeypot, deteksi isian terlalu cepat, pembatasan laju, dan anti-duplikat 10 menit.
- Token Fonnte, `SESSION_SECRET`, dan hash sandi darurat hanya ada di **Script Properties** — tidak di kode frontend, tidak di Sheets.
- Login Google diverifikasi ke server Google (`aud` = Client ID Anda); sesi berupa token HMAC 12 jam.
