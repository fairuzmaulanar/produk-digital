/* ============================================================
   demo.js — Backend tiruan untuk MODE DEMO (tanpa Apps Script)
   ------------------------------------------------------------
   Dimuat otomatis hanya bila GAS_URL di config.js kosong.
   Meniru kontrak API Kode.gs (aksi, format respons, RBAC) dan
   menyimpan data di localStorage browser ini saja.
   ============================================================ */
(function (w) {
  'use strict';
  const KEY = 'kl_demo_db_v1';
  const PH = (t, a, b) => KL.placeholder(t, a, b);
  const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 10).toUpperCase();
  const now = () => new Date().toISOString();
  const ymd = (d) => KL.ymd(d);
  const hari = (n) => new Date(Date.now() - n * 86400000);
  const tunda = () => new Promise((r) => setTimeout(r, 140 + Math.random() * 220));
  const ok = (data, message, extra) => Object.assign({ success: true, data, message, ms: 0, v: 'demo' }, extra || {});
  const gagal = (message, code) => ({ success: false, message, code: code || '' });

  const DEFAULT_SET = {
    nama_brand: 'KaryaLokal', logo_url: '', tagline: 'Etalase Resmi Produk & Kelas',
    meta_deskripsi: 'Template bisnis siap pakai, panduan praktis, dan kelas intensif untuk kreator serta UMKM.',
    tentang_judul: 'Tentang Kami',
    tentang_teks: 'Kami membantu pemilik usaha kreatif, pengajar, dan kreator lokal mengubah keahlian menjadi produk digital yang mudah ditemukan, rapi dipresentasikan, dan siap dibeli kapan saja.',
    tentang_gambar_url: '', stat1_angka: '1.450+', stat1_label: 'Peserta & Pembeli Aktif', stat2_angka: '4.9/5', stat2_label: 'Rating Kepuasan Materi',
    cta_judul: 'Siap Mulai Jualan Produk Digital?', cta_teks: 'Dapatkan akses instan ke produk pilihan atau konsultasikan kebutuhan kelas Anda langsung bersama admin kami.',
    cta_gambar_url: '', alamat: 'Yogyakarta, Indonesia', instagram_url: 'https://instagram.com/', youtube_url: 'https://youtube.com/',
    wa_admin: '6281234567890', email_admin: 'admin@karyalokal.id',
    notif_email_pembeli: 'ya', notif_wa_pembeli: 'ya', notif_admin: 'ya',
    tpl_wa_kontak: 'Halo admin {brand}, saya tertarik dengan {produk}. Boleh minta info lebih lanjut?',
    tpl_wa_pembeli: 'Halo {nama} 👋\nTerima kasih sudah tertarik dengan *{produk}* ({harga}).\nLanjutkan pembayaran di: {link}\n— {brand}',
    tpl_email_subjek: 'Konfirmasi minat Anda: {produk}',
    tpl_email_pembeli: 'Halo {nama},\n\nTerima kasih sudah mengisi data untuk {produk} ({harga}).\nSilakan lanjutkan pembayaran melalui tautan berikut:\n{link}\n\nSalam hangat,\n{brand}',
    tpl_admin: '🔔 Leads baru — {brand}\nNama: {nama}\nProfesi: {profesi}\nWA: {no_wa}\nEmail: {email}\nProduk: {produk} ({harga})',
    blast_batch: '10', blast_jeda: '5'
  };
  const PUBLIK = ['nama_brand', 'logo_url', 'tagline', 'meta_deskripsi', 'tentang_judul', 'tentang_teks', 'tentang_gambar_url', 'stat1_angka', 'stat1_label', 'stat2_angka', 'stat2_label', 'cta_judul', 'cta_teks', 'cta_gambar_url', 'alamat', 'instagram_url', 'youtube_url', 'wa_admin', 'email_admin', 'tpl_wa_kontak'];
  const LEADS_KOLOM = ['id', 'waktu', 'nama', 'profesi', 'no_wa', 'email', 'produk_id', 'produk_nama', 'status_followup', 'status_notif_email', 'status_notif_wa'];

  function seedKonten() {
    return {
      hero: [
        { id: 'DMY-HRO1', judul: 'Bangun Etalase Digital yang Menghasilkan Pembeli', subjudul: 'Temukan template bisnis siap pakai, panduan praktis, dan kelas intensif untuk membantu kreator serta UMKM menjual produk digital lebih rapi dan terukur.', gambar_url: '', cta_teks: 'Beli Sekarang', cta_link: '#produk', urutan: 1, status: 'aktif' },
        { id: 'DMY-HRO2', judul: 'Kelas Intensif Merancang Penawaran Berkonversi', subjudul: 'Pelajari langkah demi langkah menyusun halaman produk, form checkout otomatis, dan tindak lanjut WhatsApp dalam satu sistem terpadu.', gambar_url: '', cta_teks: 'Lihat Kelas', cta_link: '#kelas', urutan: 2, status: 'aktif' },
        { id: 'DMY-HRO3', judul: 'Kelola Konten & Leads Tanpa Sentuh Kode', subjudul: 'Semua produk, testimoni, hasil kelas, dan data calon pembeli tersusun rapi di dashboard admin yang mudah digunakan.', gambar_url: '', cta_teks: 'Lihat Produk', cta_link: '#produk', urutan: 3, status: 'aktif' }
      ],
      produk: [
        { id: 'DMY-PRD1', nama: 'Template Notion Bisnis', deskripsi: 'Sistem pencatatan stok, arus kas, dan kalender konten siap duplikasi dalam 5 menit.', harga: 149000, harga_coret: 249000, tipe: 'Produk Digital', gambar_url: '', link_beli: '', status: 'aktif', urutan: 1 },
        { id: 'DMY-PRD2', nama: '120 Desain Katalog UMKM', deskripsi: 'Template Canva siap edit untuk feed produk, promo harian, dan banner WhatsApp.', harga: 99000, harga_coret: 179000, tipe: 'Produk Digital', gambar_url: '', link_beli: '', status: 'aktif', urutan: 2 },
        { id: 'DMY-PRD3', nama: 'Kelas Etalase Konversi', deskripsi: 'Belajar merancang halaman penawaran, alur leads WhatsApp, dan optimasi checkout.', harga: 299000, harga_coret: 499000, tipe: 'Kelas', gambar_url: '', link_beli: '', status: 'aktif', urutan: 3 }
      ],
      hasil: [
        { id: 'DMY-HSL1', judul: 'Etalase Kopi Nusantara', nama_member: 'Budi Santoso', ringkasan: 'Berhasil mengumpulkan 84 leads grosir kopi dalam 3 minggu pertama peluncuran etalase.', gambar_url: '', tanggal: ymd(hari(5)), status: 'aktif', urutan: 1 },
        { id: 'DMY-HSL2', judul: 'Katalog Pre-Order Kue', nama_member: 'Rina Kusuma', ringkasan: 'Form checkout otomatis mengarahkan pembeli ke WhatsApp dengan format pesanan lengkap.', gambar_url: '', tanggal: ymd(hari(10)), status: 'aktif', urutan: 2 },
        { id: 'DMY-HSL3', judul: 'Galeri Keramik Studio', nama_member: 'Sari Wulandari', ringkasan: 'Menjual paket e-book panduan tembikar sekaligus menerima pendaftaran workshop offline.', gambar_url: '', tanggal: ymd(hari(17)), status: 'aktif', urutan: 3 }
      ],
      testimoni: [
        { id: 'DMY-TST1', nama: 'Rina Kusuma', peran: 'Pemilik Dapur Rina', isi: 'Struktur halamannya sangat mudah diikuti. Sebelumnya pembeli sering bingung harus klik ke mana, sekarang leads langsung masuk ke spreadsheet dan WhatsApp.', avatar_url: '', rating: 5, status: 'aktif', urutan: 1 },
        { id: 'DMY-TST2', nama: 'Budi Santoso', peran: 'Pendiri Kopi Nusantara', isi: 'Template Notion-nya membantu tim kecil kami merapikan stok dan rekap pesanan harian tanpa harus langganan aplikasi mahal.', avatar_url: '', rating: 5, status: 'aktif', urutan: 2 },
        { id: 'DMY-TST3', nama: 'Sari Wulandari', peran: 'Perajin Keramik', isi: 'Penjelasan kelasnya runtut dari nol. Saya yang tidak punya latar belakang desain pun bisa menyiapkan etalase digital sendiri.', avatar_url: '', rating: 4, status: 'aktif', urutan: 3 }
      ],
      kelas: [{ id: 'DMY-KLS1', nama: 'Kelas Intensif Etalase Konversi', durasi: '6 Jam (4 Modul)', level: 'Pemula – Menengah', deskripsi: 'Panduan langkah demi langkah membangun etalase produk digital, menangkap leads otomatis, hingga mengonversi pengunjung lewat WhatsApp dan email.', video_youtube_url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ', video_autoplay: 'TRUE', video_muted: 'TRUE' }],
      kurikulum: [
        { id: 'DMY-KUR1', kelas_id: 'DMY-KLS1', modul_ke: 1, judul: 'Fondasi Penawaran & Riset Pembeli', topik: 'Merumuskan proposisi nilai produk digital agar langsung relevan\nStrategi harga coret dan paket bundling untuk menaikkan nilai order', urutan: 1 },
        { id: 'DMY-KUR2', kelas_id: 'DMY-KLS1', modul_ke: 2, judul: 'Menyusun Halaman Etalase Berkonversi', topik: 'Menulis headline hero yang jelas\nMenampilkan bukti hasil karya\nMenata testimoni member', urutan: 2 },
        { id: 'DMY-KUR3', kelas_id: 'DMY-KLS1', modul_ke: 3, judul: 'Otomasi Leads & Follow-Up WhatsApp', topik: 'Menghubungkan form checkout ke Google Sheets\nNotifikasi email & WhatsApp otomatis', urutan: 3 },
        { id: 'DMY-KUR4', kelas_id: 'DMY-KLS1', modul_ke: 4, judul: 'Analitik & Optimasi Konversi', topik: 'Membaca statistik kunjungan dan leads\nEksperimen kecil untuk menaikkan konversi', urutan: 4 }
      ]
    };
  }
  function seedLeads() {
    const nama = ['Nadia Pramesti', 'Andi Wijaya', 'Maya Lestari', 'Rudi Hartono', 'Lina Marlina', 'Fajar Nugroho', 'Dewi Anggraini', 'Yoga Pratama', 'Sinta Maharani', 'Bayu Saputra', 'Intan Permata', 'Hendra Gunawan', 'Putri Ayu', 'Rizky Ramadhan', 'Wulan Sari', 'Agus Salim', 'Citra Kirana', 'Dimas Aditya', 'Fitri Handayani', 'Galih Prakoso'];
    const prof = ['Pemilik Usaha Kuliner', 'Guru Les Privat', 'Desainer Lepas', 'Reseller Fashion', 'Content Creator', 'Fotografer', 'Pemilik Butik', 'Mahasiswa', 'Konsultan UMKM', 'Penjahit'];
    const pr = [['DMY-PRD1', 'Template Notion Bisnis'], ['DMY-PRD2', '120 Desain Katalog UMKM'], ['DMY-PRD3', 'Kelas Etalase Konversi'], ['DMY-PRD1', 'Template Notion Bisnis'], ['DMY-PRD3', 'Kelas Etalase Konversi']];
    const st = ['Baru', 'Baru', 'Dihubungi', 'Closing', 'Batal', 'Dihubungi', 'Closing'];
    const out = [];
    let n = 0;
    for (let d = 29; d >= 0; d--) {
      const jml = 1 + ((d * 7 + 3) % 4) + (d < 7 ? 1 : 0);
      for (let j = 0; j < jml; j++) {
        const nm = nama[n % nama.length], p = pr[(n * 3 + j) % pr.length];
        const t = new Date(Date.now() - d * 86400000 - ((n * 37) % 600) * 60000);
        out.push({ id: 'DMY-LD' + (++n), waktu: t.toISOString(), nama: nm, profesi: prof[n % prof.length], no_wa: '62812' + String(34560000 + n * 731).slice(0, 8), email: nm.split(' ')[0].toLowerCase() + n + '@contoh.com', produk_id: p[0], produk_nama: p[1], status_followup: d < 2 ? 'Baru' : st[n % st.length], status_notif_email: 'Terkirim', status_notif_wa: n % 5 ? 'Terkirim' : 'Gagal' });
      }
    }
    return out.sort((a, b) => b.waktu.localeCompare(a.waktu));
  }
  function seedKunjungan() {
    const r = [];
    for (let d = 29; d >= 0; d--) {
      r.push([ymd(hari(d)), 90 + ((d * 53) % 80) + (d < 7 ? 40 : 0), 'instagram.com']);
      r.push([ymd(hari(d)), 40 + ((d * 31) % 50), 'langsung']);
      r.push([ymd(hari(d)), 10 + ((d * 17) % 25), 'google.com']);
    }
    return r;
  }
  function seed() {
    return {
      set: Object.assign({}, DEFAULT_SET),
      konten: seedKonten(), leads: seedLeads(), kunjungan: seedKunjungan(),
      log: [[now(), 'pemilik@contoh.com', 'Setup awal', 'Data dummy diisi']],
      pengguna: [{ email: 'pemilik@contoh.com', nama: 'Rina Kusuma', role: 'superadmin', status: 'aktif' }, { email: 'asisten@contoh.com', nama: 'Asisten Admin', role: 'admin', status: 'aktif' }],
      antrian: { antri: 0, gagal: 2, terkirim: 48 },
      rahasia: { FONNTE_TOKEN: '', GOOGLE_CLIENT_ID: '' },
      ver: { konten: '1', leads: '1', pengguna: '1', setting: '1', log: '1' }
    };
  }
  let DB = null;
  function db() {
    if (DB) return DB;
    try { DB = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { DB = null; }
    if (!DB || !DB.konten) { DB = seed(); simpan(); }
    return DB;
  }
  function simpan() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* kuota penuh */ } }
  function bump(...s) { s.forEach((k) => { DB.ver[k] = String(Date.now() + Math.random()); }); simpan(); }
  function log(sesi, aksi, target) { DB.log.unshift([now(), sesi ? sesi.email : '-', aksi, target]); DB.log = DB.log.slice(0, 400); bump('log'); }
  const urut = (a, b) => (+a.urutan || 0) - (+b.urutan || 0);
  const aktif = (o) => o.status !== 'nonaktif';
  const img = (u, t, a, b) => u || PH(t, a, b);

  function kontenPublik() {
    const k = DB.konten, s = DB.set, brand = {};
    PUBLIK.forEach((x) => { brand[x] = s[x] || ''; });
    brand.tentang_gambar_url = s.tentang_gambar_url || PH('Tim kreatif', 1200, 900);
    brand.cta_gambar_url = s.cta_gambar_url || PH('Studio belajar', 1200, 900);
    const kl = k.kelas[0];
    return {
      brand,
      hero: k.hero.filter(aktif).sort(urut).map((o) => Object.assign({}, o, { gambar_url: img(o.gambar_url, o.judul.split(' ').slice(0, 2).join(' '), 1200, 900) })),
      produk: k.produk.filter(aktif).sort(urut).map((o) => ({ id: o.id, nama: o.nama, deskripsi: o.deskripsi, harga: +o.harga, harga_coret: +o.harga_coret || 0, tipe: o.tipe, gambar_url: img(o.gambar_url, o.nama, 960, 600) })),
      hasil: k.hasil.filter(aktif).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal))).map((o) => Object.assign({}, o, { gambar_url: img(o.gambar_url, o.judul, 960, 600) })),
      testimoni: k.testimoni.filter(aktif).sort(urut).map((o) => ({ id: o.id, nama: o.nama, peran: o.peran, isi: o.isi, avatar_url: o.avatar_url, rating: +o.rating || 5 })),
      kelas: kl ? {
        id: kl.id, nama: kl.nama, durasi: kl.durasi, level: kl.level, deskripsi: kl.deskripsi, video_youtube_url: kl.video_youtube_url,
        video_autoplay: kl.video_autoplay === 'TRUE' || kl.video_autoplay === true, video_muted: true,
        kurikulum: k.kurikulum.filter((m) => m.kelas_id === kl.id).sort(urut).map((m) => ({ modul_ke: m.modul_ke, judul: m.judul, topik: String(m.topik || '').split(/\n+/).filter(Boolean) }))
      } : null,
      versi: DB.ver.konten + '.' + DB.ver.setting
    };
  }

  // ---------- Sesi demo ----------
  const sesiDari = (token) => {
    const m = String(token || '').match(/^demo\.(superadmin|admin)\.(.+)$/);
    if (!m) return null;
    const u = DB.pengguna.find((x) => x.email === m[2]);
    if (!u || u.status !== 'aktif') return null;
    return { email: u.email, nama: u.nama, role: u.role };
  };
  const SUPER = /^(pengaturan\.|pengguna\.|notif\.|dummy\.|migrasi\.)/;

  function pengaturanAdmin(s) {
    if (s.role !== 'superadmin') { const p = {}; PUBLIK.forEach((k) => { p[k] = DB.set[k]; }); return { pengaturan: p }; }
    const t = DB.rahasia.FONNTE_TOKEN;
    return {
      pengaturan: Object.assign({}, DB.set),
      rahasia: { FONNTE_TOKEN: { ada: !!t, samaran: t ? t.slice(0, 4) + '••••••' + t.slice(-3) : '' }, GOOGLE_CLIENT_ID: { ada: !!DB.rahasia.GOOGLE_CLIENT_ID, nilai: DB.rahasia.GOOGLE_CLIENT_ID } },
      kuotaEmail: 97, spreadsheetUrl: ''
    };
  }
  const kontenAdmin = () => JSON.parse(JSON.stringify(DB.konten));
  const leadsAdmin = () => ({ h: LEADS_KOLOM, r: DB.leads.map((l) => LEADS_KOLOM.map((k) => l[k] == null ? '' : l[k])) });
  const logAdmin = () => ({ h: ['waktu', 'pengguna', 'aksi', 'target'], r: DB.log.slice(0, 400) });

  const H = {
    'publik.konten': () => ok(kontenPublik()),
    'publik.kunjungan': (d) => { const t = ymd(new Date()), s = String(d.sumber || 'langsung').toLowerCase(); const r = DB.kunjungan.find((x) => x[0] === t && x[2] === s); if (r) r[1]++; else DB.kunjungan.push([t, 1, s]); simpan(); return ok(null); },
    'publik.drain': () => ok({ diproses: 0 }),
    'publik.leads': (d) => {
      if (d.website || (d.t !== undefined && d.t < 1500)) return ok({ id: '', link: '', duplikat: false });
      const err = {};
      if (String(d.nama || '').trim().length < 2) err.nama = 'Nama wajib diisi.';
      if (String(d.profesi || '').trim().length < 2) err.profesi = 'Profesi wajib diisi.';
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(d.email || '')) err.email = 'Email tidak valid.';
      if (!/^628\d{7,12}$/.test(KL.hp62(d.no_wa))) err.no_wa = 'No. WhatsApp harus diawali 08 atau 62.';
      if (Object.keys(err).length) return { success: false, code: 'VALIDASI', message: 'Periksa kembali data Anda.', errors: err };
      const p = DB.konten.produk.find((x) => x.id === d.produk_id && aktif(x));
      if (!p) return gagal('Produk tidak ditemukan atau sudah tidak tersedia.');
      const wa = 'https://wa.me/' + DB.set.wa_admin + '?text=' + encodeURIComponent(KL.isiTpl(DB.set.tpl_wa_kontak, { brand: DB.set.nama_brand, produk: p.nama }));
      const dup = DB.leads.find((l) => l.email === d.email.toLowerCase() && l.produk_id === p.id && Date.now() - new Date(l.waktu) < 600000);
      if (dup) return ok({ id: dup.id, link: p.link_beli, wa, duplikat: true }, 'Data Anda sudah tercatat.');
      const lead = { id: uid('LD'), waktu: now(), nama: d.nama, profesi: d.profesi, no_wa: KL.hp62(d.no_wa), email: d.email.toLowerCase(), produk_id: p.id, produk_nama: p.nama, status_followup: 'Baru', status_notif_email: DB.set.notif_email_pembeli === 'ya' ? 'Terkirim' : 'Nonaktif', status_notif_wa: DB.set.notif_wa_pembeli === 'ya' ? (DB.rahasia.FONNTE_TOKEN ? 'Terkirim' : 'Gagal') : 'Nonaktif' };
      DB.leads.unshift(lead); bump('leads');
      return ok({ id: lead.id, link: p.link_beli, wa, duplikat: false }, 'Data tersimpan!', { nq: 0 });
    },
    'auth.config': () => ok({ clientId: '', brand: DB.set.nama_brand, logo_url: DB.set.logo_url, demo: true }),
    'auth.darurat': (d) => {
      const role = d.user === 'demo-admin' ? 'admin' : 'superadmin';
      const u = DB.pengguna.find((x) => x.role === role && x.status === 'aktif') || DB.pengguna[0];
      return ok({ token: 'demo.' + u.role + '.' + u.email, me: { email: u.email, nama: u.nama, role: u.role, foto: '', darurat: false, exp: Date.now() + 12 * 3600e3 } });
    },
    'auth.google': () => gagal('Login Google tidak tersedia di mode demo.'),
    'auth.me': (d, s) => ok({ me: s }),
    'admin.boot': (d, s) => {
      const o = Object.assign({ me: s, ver: Object.assign({}, DB.ver), konten: kontenAdmin(), leads: leadsAdmin(), kunjungan: { h: ['tanggal', 'jumlah', 'sumber'], r: DB.kunjungan }, log: logAdmin(), antrian: DB.antrian, statusFollowup: ['Baru', 'Dihubungi', 'Closing', 'Batal'] }, pengaturanAdmin(s));
      if (s.role === 'superadmin') o.pengguna = DB.pengguna.slice();
      return ok(o);
    },
    'admin.sync': (d, s) => {
      const v = d.ver || {}, o = { ver: Object.assign({}, DB.ver), me: s };
      if (v.konten !== DB.ver.konten) o.konten = kontenAdmin();
      if (v.leads !== DB.ver.leads) { o.leads = leadsAdmin(); o.antrian = DB.antrian; }
      if (v.log !== DB.ver.log) o.log = logAdmin();
      if (v.setting !== DB.ver.setting) Object.assign(o, pengaturanAdmin(s));
      if (s.role === 'superadmin' && v.pengguna !== DB.ver.pengguna) o.pengguna = DB.pengguna.slice();
      if (d.kunjungan) o.kunjungan = { h: ['tanggal', 'jumlah', 'sumber'], r: DB.kunjungan };
      return ok(o);
    },
    'konten.simpan': (d, s) => {
      const list = DB.konten[d.jenis]; if (!list) return gagal('Jenis konten tidak dikenal.');
      const it = Object.assign({}, d.item);
      const wajib = { hero: ['judul'], produk: ['nama', 'harga'], hasil: ['judul', 'nama_member'], testimoni: ['nama', 'isi'] }[d.jenis];
      const kurang = wajib.filter((f) => it[f] !== undefined && String(it[f]).trim() === '' || (!it.id && (it[f] === undefined || String(it[f]).trim() === '')));
      if (kurang.length) return gagal('Periksa kembali isian: ' + kurang.join(', ') + ' (Wajib diisi.)');
      ['link_beli', 'gambar_url', 'avatar_url'].forEach((f) => { if (it[f] && !/^(https?:|data:image)/.test(it[f])) it[f] = ''; });
      if (it.harga !== undefined) it.harga = Number(String(it.harga).replace(/[^\d]/g, '')) || 0;
      if (it.harga_coret !== undefined) it.harga_coret = Number(String(it.harga_coret).replace(/[^\d]/g, '')) || 0;
      let hasil;
      if (it.id) { hasil = list.find((x) => x.id === it.id); if (!hasil) return gagal('Data tidak ditemukan.'); Object.assign(hasil, it); log(s, 'Ubah ' + d.jenis, hasil.nama || hasil.judul); }
      else { hasil = Object.assign({ status: 'aktif' }, it, { id: uid(d.jenis.slice(0, 3).toUpperCase()), urutan: list.reduce((m, x) => Math.max(m, +x.urutan || 0), 0) + 1 }); list.push(hasil); log(s, 'Tambah ' + d.jenis, hasil.nama || hasil.judul); }
      bump('konten'); return ok(Object.assign({}, hasil), 'Tersimpan.');
    },
    'konten.hapus': (d, s) => { const l = DB.konten[d.jenis]; const i = l.findIndex((x) => x.id === d.id); if (i < 0) return gagal('Data tidak ditemukan.'); const o = l.splice(i, 1)[0]; log(s, 'Hapus ' + d.jenis, o.nama || o.judul); bump('konten'); return ok({ id: d.id }, 'Dihapus.'); },
    'konten.urut': (d, s) => { const l = DB.konten[d.jenis]; d.ids.forEach((id, i) => { const o = l.find((x) => x.id === id); if (o) o.urutan = i + 1; }); log(s, 'Ubah urutan ' + d.jenis, d.ids.length + ' item'); bump('konten'); return ok(null, 'Urutan tersimpan.'); },
    'konten.status': (d, s) => { const o = DB.konten[d.jenis].find((x) => x.id === d.id); if (!o) return gagal('Data tidak ditemukan.'); o.status = d.status; log(s, (d.status === 'aktif' ? 'Aktifkan ' : 'Nonaktifkan ') + d.jenis, o.nama || o.judul); bump('konten'); return ok({ id: d.id, status: d.status }); },
    'kelas.simpan': (d, s) => {
      const k = d.kelas; if (!k.nama) return gagal('Nama kelas wajib diisi.');
      let kl = DB.konten.kelas.find((x) => x.id === k.id);
      if (!kl) { kl = { id: uid('KLS') }; DB.konten.kelas.push(kl); }
      Object.assign(kl, k, { id: kl.id, video_autoplay: k.video_autoplay ? 'TRUE' : 'FALSE', video_muted: (k.video_autoplay || k.video_muted) ? 'TRUE' : 'FALSE' });
      DB.konten.kurikulum = DB.konten.kurikulum.filter((m) => m.kelas_id !== kl.id).concat(d.kurikulum.filter((m) => m.judul).map((m, i) => ({ id: m.id || uid('KUR'), kelas_id: kl.id, modul_ke: i + 1, judul: m.judul, topik: m.topik, urutan: i + 1 })));
      log(s, 'Ubah Kelas & Kurikulum', kl.nama); bump('konten'); return ok({ kelas: kl }, 'Kelas, kurikulum, dan video tersimpan.');
    },
    'gambar.unggah': (d, s) => { log(s, 'Unggah gambar', d.jenis || 'gambar'); return ok({ url: 'data:' + d.mime + ';base64,' + d.data, fileId: uid('F') }, 'Gambar terunggah.'); },
    'leads.status': (d, s) => { let n = 0; DB.leads.forEach((l) => { if (d.ids.indexOf(l.id) > -1) { l.status_followup = d.status; n++; } }); log(s, 'Ubah status follow-up → ' + d.status, n + ' leads'); bump('leads'); return ok({ jumlah: n }, n + ' leads diperbarui.'); },
    'leads.blast': (d, s) => { if (!DB.rahasia.FONNTE_TOKEN) return gagal('Token Fonnte belum diisi di menu Pengaturan (khusus Superadmin).'); log(s, 'Blast WhatsApp', d.ids.length + ' penerima'); DB.antrian.antri += d.ids.length; bump('leads'); return ok({ antri: d.ids.length }, d.ids.length + ' pesan masuk antrean (demo).'); },
    'statistik.kunjungan': () => ok({ h: ['tanggal', 'jumlah', 'sumber'], r: DB.kunjungan }),
    'export.xlsx': () => gagal('Export XLSX memerlukan backend Apps Script. Di mode demo, gunakan format CSV.'),
    'pengaturan.simpan': (d, s) => {
      Object.keys(d.pengaturan || {}).forEach((k) => { if (k in DEFAULT_SET) DB.set[k] = /^notif_/.test(k) ? (d.pengaturan[k] === true || d.pengaturan[k] === 'ya' ? 'ya' : 'tidak') : String(d.pengaturan[k]); });
      Object.keys(d.rahasia || {}).forEach((k) => { const v = String(d.rahasia[k] || '').trim(); if (!v || !(k in DB.rahasia)) return; DB.rahasia[k] = v === '__HAPUS__' ? '' : v; });
      log(s, 'Ubah pengaturan', Object.keys(d.pengaturan || {}).join(', ')); bump('setting', 'konten');
      return ok(pengaturanAdmin(s), 'Pengaturan tersimpan.');
    },
    'pengguna.simpan': (d, s) => {
      const email = String(d.email || '').toLowerCase().trim();
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return gagal('Email tidak valid.');
      if (email === s.email && (d.role !== 'superadmin' || d.status !== 'aktif')) return gagal('Anda tidak dapat menurunkan peran atau menonaktifkan akun sendiri.');
      let u = DB.pengguna.find((x) => x.email === email);
      if (d.baru && u) return gagal('Email ini sudah terdaftar.');
      if (!u) { u = { email }; DB.pengguna.push(u); }
      Object.assign(u, { nama: d.nama || u.nama || '', role: d.role === 'superadmin' ? 'superadmin' : 'admin', status: d.status === 'nonaktif' ? 'nonaktif' : 'aktif' });
      log(s, 'Simpan pengguna', email); bump('pengguna'); return ok(DB.pengguna.slice(), 'Data pengguna tersimpan.');
    },
    'notif.uji': (d) => d.kanal === 'WA' && !DB.rahasia.FONNTE_TOKEN ? gagal('Gagal mengirim: Token Fonnte belum diisi') : ok({ kuotaEmail: 96 }, 'Pesan uji terkirim (simulasi demo).'),
    'notif.proses': () => ok({ diproses: 0 }, 'Antrean kosong.'),
    'dummy.isi': (d, s) => { const k = seedKonten(); Object.keys(k).forEach((j) => { DB.konten[j] = DB.konten[j].filter((x) => String(x.id).indexOf('DMY-') !== 0).concat(k[j]); }); DB.leads = DB.leads.filter((l) => l.id.indexOf('DMY-') !== 0).concat(seedLeads()); log(s, 'Isi data dummy', 'Semua sheet'); bump('konten', 'leads'); return ok({ produk: 3 }, 'Data dummy berhasil diisi.'); },
    'dummy.hapus': (d, s) => { Object.keys(DB.konten).forEach((j) => { DB.konten[j] = DB.konten[j].filter((x) => String(x.id).indexOf('DMY-') !== 0); }); DB.leads = DB.leads.filter((l) => l.id.indexOf('DMY-') !== 0); log(s, 'Hapus data dummy', 'Semua sheet'); bump('konten', 'leads'); return ok({ dihapus: 1 }, 'Data dummy berhasil dihapus.'); },
    'migrasi.pindai': () => gagal('Migrasi memerlukan backend Apps Script (tidak tersedia di mode demo).'),
    'migrasi.impor': () => gagal('Migrasi memerlukan backend Apps Script (tidak tersedia di mode demo).')
  };
  const PUBLIK_AKSI = /^(publik\.|auth\.(config|darurat|google))/;

  async function handle(req) {
    db();
    await tunda();
    const f = H[req.action];
    if (req.action === 'batch') return ok(await Promise.all((req.data.calls || []).map((c) => handle({ action: c.action, data: c.data, token: req.token }))));
    if (!f) return gagal('Aksi tidak dikenal: ' + req.action, 'NOT_FOUND');
    let s = null;
    if (!PUBLIK_AKSI.test(req.action)) {
      s = sesiDari(req.token);
      if (!s) return gagal('Sesi berakhir. Silakan masuk kembali.', 'AUTH');
      if (SUPER.test(req.action) && s.role !== 'superadmin') return gagal('Halaman ini hanya untuk Superadmin.', 'FORBIDDEN');
    }
    try { return f(req.data || {}, s); } catch (e) { return gagal('Kesalahan demo: ' + e.message); }
  }
  w.DemoBackend = { handle, reset() { localStorage.removeItem(KEY); DB = null; } };
})(window);
