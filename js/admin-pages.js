/* ============================================================
   admin-pages.js — halaman dashboard
   Ringkasan · Konten & Produk · Form · Kelas & Video · Leads ·
   Export · Log Aktivitas · Pengaturan · Role Pengguna
   ============================================================ */
(function (w, d) {
  'use strict';
  const { esc, rupiah, angka, tgl, ymd, relatif, toast, Modal, imgUrl, placeholder, avatarPh, hp62, hpTampil, isiTpl, ytId } = KL;
  const { S, PAGES, Router, kerja, call, $, $$, paginasi, rentang, unduhBlob, csv, kompres, grafikGaris, isSuper } = ADM;
  const ui = (k, def) => (S.ui[k] = S.ui[k] || def);
  const pillStatus = (s) => '<span class="pill ' + (s === 'nonaktif' ? 'pill-mute' : 'pill-ok') + '"><span class="dot"></span>' + (s === 'nonaktif' ? 'Nonaktif' : 'Aktif') + '</span>';
  const pillNotif = (s) => {
    const m = { Terkirim: 'pill-ok', Gagal: 'pill-err', Antri: 'pill-warn', Proses: 'pill-warn', Nonaktif: 'pill-mute' };
    return '<span class="pill ' + (m[s] || 'pill-mute') + '">' + esc(s || '-') + '</span>';
  };
  const brand = () => (S.pengaturan && S.pengaturan.nama_brand) || 'KaryaLokal';
  const waLead = (l) => 'https://wa.me/' + hp62(l.no_wa) + '?text=' + encodeURIComponent('Halo ' + l.nama + ', terima kasih sudah tertarik dengan ' + (l.produk_nama || 'produk kami') + ' dari ' + brand() + '. Ada yang bisa kami bantu?');
  const kosong = (ikon, judul, teks, aksi) => '<div class="empty"><span class="empty-ic">' + IC(ikon, 'ic-lg') + '</span><h3>' + esc(judul) + '</h3>' + (teks ? '<p>' + esc(teks) + '</p>' : '') + (aksi || '') + '</div>';
  const tglLead = (l) => ymd(l.waktu);
  const potong = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; };

  // ============================================================
  //  RINGKASAN & STATISTIK
  // ============================================================
  function hariDalam(dari, sampai) {
    const out = [];
    let t = new Date(dari + 'T00:00:00+07:00').getTime();
    const akhir = new Date(sampai + 'T00:00:00+07:00').getTime();
    while (t <= akhir && out.length < 400) { out.push(ymd(new Date(t))); t += 86400000; }
    return out;
  }
  function trendHtml(kini, lalu, persen) {
    if (!lalu) return kini ? '<span class="trend up">Baru</span>' : '<span class="trend flat">—</span>';
    const p = persen ? kini - lalu : ((kini - lalu) / lalu) * 100;
    const cls = Math.abs(p) < 0.05 ? 'flat' : p > 0 ? 'up' : 'down';
    return '<span class="trend ' + cls + '" title="Dibanding periode sebelumnya">' + (p > 0 ? '+' : '') + p.toFixed(persen ? 1 : 0).replace('.', ',') + (persen ? ' poin' : '%') + '</span>';
  }

  PAGES.ringkasan = {
    title: 'Ringkasan',
    render(el) {
      const st = ui('ring', { kode: '30', dari: '', sampai: '', metrik: 'leads' });
      let r = rentang(st.kode, st.dari, st.sampai);
      if (st.kode === 'semua') {
        const semua = S.leads.map(tglLead).concat(S.kunjungan.map((k) => k[0])).filter(Boolean).sort();
        r = { dari: semua[0] || ymd(new Date()), sampai: ymd(new Date()) };
      }
      const hari = hariDalam(r.dari, r.sampai);
      const n = hari.length;
      const lalu = { dari: ymd(new Date(new Date(r.dari + 'T00:00:00+07:00') - n * 86400000)), sampai: ymd(new Date(new Date(r.dari + 'T00:00:00+07:00') - 86400000)) };
      const dalam = (t, rg) => t >= rg.dari && t <= rg.sampai;
      const leadsR = S.leads.filter((l) => dalam(tglLead(l), r));
      const leadsL = S.leads.filter((l) => dalam(tglLead(l), lalu));
      const kunjR = S.kunjungan.filter((k) => dalam(k[0], r)).reduce((a, k) => a + Number(k[1]), 0);
      const kunjL = S.kunjungan.filter((k) => dalam(k[0], lalu)).reduce((a, k) => a + Number(k[1]), 0);
      const konv = kunjR ? (leadsR.length / kunjR) * 100 : 0;
      const konvL = kunjL ? (leadsL.length / kunjL) * 100 : 0;
      const prodAktif = (S.konten.produk || []).filter((p) => p.status !== 'nonaktif').length;
      const closing = leadsR.filter((l) => l.status_followup === 'Closing').length;

      // seri harian
      const perHariL = {}, perHariK = {};
      leadsR.forEach((l) => { const t = tglLead(l); perHariL[t] = (perHariL[t] || 0) + 1; });
      S.kunjungan.forEach((k) => { if (dalam(k[0], r)) perHariK[k[0]] = (perHariK[k[0]] || 0) + Number(k[1]); });
      const seri = hari.map((t) => ({ y: (st.metrik === 'leads' ? perHariL[t] : perHariK[t]) || 0, label: tgl(t, 'pendek'), tip: tgl(t) }));
      const rata = n ? (st.metrik === 'leads' ? leadsR.length : kunjR) / n : 0;

      // produk & sumber
      const perProduk = {};
      leadsR.forEach((l) => { const k = l.produk_nama || l.produk_id || '-'; perProduk[k] = (perProduk[k] || 0) + 1; });
      const topProduk = Object.entries(perProduk).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const perSumber = {};
      S.kunjungan.forEach((k) => { if (dalam(k[0], r)) perSumber[k[2]] = (perSumber[k[2]] || 0) + Number(k[1]); });
      const topSumber = Object.entries(perSumber).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const bar = (arr, satuan) => {
        if (!arr.length) return kosong('bars', 'Belum ada data', 'Data akan muncul setelah ada aktivitas pada rentang ini.');
        const maks = arr[0][1] || 1;
        return '<div class="hbar">' + arr.map((x) => '<div class="r" title="' + esc(x[0]) + ': ' + x[1] + ' ' + satuan + '"><span class="nm">' + esc(x[0]) + '</span><span class="vl">' + angka(x[1]) + '</span><span class="tr"><i style="width:' + Math.max(3, (x[1] / maks) * 100) + '%"></i></span></div>').join('') + '</div>';
      };
      const ant = S.antrian;
      const terbaru = S.leads.slice(0, 5);

      el.innerHTML =
        '<div class="page-sub"><p>Statistik kunjungan, perolehan leads, dan konversi etalase.</p><div class="range-custom">' +
        '<div class="seg" role="group" aria-label="Rentang tanggal">' + [['7', '7 hari'], ['30', '30 hari'], ['90', '90 hari'], ['semua', 'Semua'], ['custom', 'Custom']].map((x) => '<button type="button" data-kode="' + x[0] + '" aria-pressed="' + (st.kode === x[0]) + '">' + x[1] + '</button>').join('') + '</div>' +
        (st.kode === 'custom' ? '<input class="input" type="date" id="rDari" value="' + r.dari + '" aria-label="Dari tanggal"><span class="t-muted">–</span><input class="input" type="date" id="rSampai" value="' + r.sampai + '" aria-label="Sampai tanggal">' : '') + '</div></div>' +
        '<div class="stats4">' +
        kartuStat('eye', angka(kunjR), 'Total Kunjungan', trendHtml(kunjR, kunjL)) +
        kartuStat('users', angka(leadsR.length), 'Total Leads', trendHtml(leadsR.length, leadsL.length)) +
        kartuStat('percent', konv.toFixed(1).replace('.', ',') + '%', 'Konversi ke Leads', trendHtml(konv, konvL, true)) +
        kartuStat('package', angka(prodAktif), 'Produk & Kelas Aktif', '<span class="trend flat">' + angka(closing) + ' closing</span>') +
        '</div>' +
        '<div class="grid-2"><section class="box"><div class="box-head"><div><h2>' + (st.metrik === 'leads' ? 'Leads per Hari' : 'Kunjungan per Hari') + '</h2><span class="t-caption">Rata-rata ' + rata.toFixed(1).replace('.', ',') + '/hari · ' + tgl(r.dari, 'pendek') + ' – ' + tgl(r.sampai, 'pendek') + '</span></div>' +
        '<div class="seg" role="group" aria-label="Metrik grafik"><button type="button" data-metrik="leads" aria-pressed="' + (st.metrik === 'leads') + '">Leads</button><button type="button" data-metrik="kunjungan" aria-pressed="' + (st.metrik === 'kunjungan') + '">Kunjungan</button></div></div>' +
        '<div class="chart" id="chLine"></div></section>' +
        '<section class="box"><div class="box-head"><div><h2>Produk Paling Diminati</h2><span class="t-caption">Jumlah leads per produk</span></div></div>' + bar(topProduk, 'leads') + '</section></div>' +
        '<div class="grid-2"><section class="box"><div class="box-head"><h2>Leads Terbaru</h2><a class="btn btn-sm btn-ghost" href="#/leads">Lihat semua' + IC('arrow-right', 'ic-sm') + '</a></div>' +
        (terbaru.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Produk</th><th>Waktu</th><th>Status</th></tr></thead><tbody>' +
          terbaru.map((l) => '<tr><td><span class="t-strong">' + esc(l.nama) + '</span><div class="sub">' + esc(l.profesi) + '</div></td><td>' + esc(l.produk_nama) + '</td><td class="num">' + esc(relatif(l.waktu)) + '</td><td><span class="pill st-' + esc(l.status_followup) + '">' + esc(l.status_followup) + '</span></td></tr>').join('') + '</tbody></table></div>'
          : kosong('inbox', 'Belum ada leads', 'Leads dari form checkout akan muncul di sini.')) + '</section>' +
        '<div style="display:flex;flex-direction:column;gap:20px"><section class="box"><div class="box-head"><div><h2>Sumber Kunjungan</h2><span class="t-caption">Dicatat ringkas per hari</span></div></div>' + bar(topSumber, 'kunjungan') + '</section>' +
        (ant ? '<section class="box box-pad"><h2 class="t-label" style="margin-bottom:12px">Status Notifikasi</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><span class="pill pill-warn">Antre ' + angka(ant.antri) + '</span><span class="pill pill-ok">Terkirim ' + angka(ant.terkirim) + '</span><span class="pill pill-err">Gagal ' + angka(ant.gagal) + '</span>' +
          (S.kuotaEmail != null ? '<span class="pill pill-cream">Sisa kuota email ' + angka(S.kuotaEmail) + '</span>' : '') + '</div></section>' : '') + '</div></div>';

      grafikGaris($('#chLine', el), seri, { satuan: st.metrik === 'leads' ? 'leads' : 'kunjungan', label: 'Grafik ' + st.metrik + ' per hari' });
      el.addEventListener('click', (e) => {
        const k = e.target.closest('[data-kode]');
        if (k) { st.kode = k.dataset.kode; return ADM.renderUlang(); }
        const m = e.target.closest('[data-metrik]');
        if (m) { st.metrik = m.dataset.metrik; ADM.renderUlang(); }
      });
      el.addEventListener('change', (e) => {
        if (e.target.id === 'rDari') st.dari = e.target.value;
        if (e.target.id === 'rSampai') st.sampai = e.target.value;
        if (/^r(Dari|Sampai)$/.test(e.target.id)) ADM.renderUlang();
      });
      if (Date.now() - S.diperbarui > 5 * 60000) ADM.sync({ kunjungan: true });
    }
  };
  function kartuStat(ic, val, lab, tren) {
    return '<article class="box scard"><div class="row"><span class="ico">' + IC(ic) + '</span>' + tren + '</div><div><p class="val">' + val + '</p><p class="lab">' + lab + '</p></div></article>';
  }

  // ============================================================
  //  KONTEN & PRODUK (Hero, Produk, Hasil Kelas, Testimoni)
  // ============================================================
  const JENIS = {
    hero: {
      label: 'Hero', tunggal: 'Slide Hero', judul: 'judul', gambar: 'gambar_url',
      fields: [
        { k: 'judul', l: 'Judul', t: 'text', wajib: 1, max: 120, ph: 'Contoh: Bangun Etalase Digital yang Menghasilkan Pembeli' },
        { k: 'subjudul', l: 'Subjudul', t: 'textarea', max: 300 },
        { row: [{ k: 'cta_teks', l: 'Teks Tombol', t: 'text', max: 40, ph: 'Beli Sekarang', def: 'Beli Sekarang' },
          { k: 'cta_link', l: 'Tautan Tombol', t: 'text', max: 500, ph: '#produk', def: '#produk', help: 'Isi #produk, #kelas, #kontak, atau URL https://' }] }
      ]
    },
    produk: {
      label: 'Produk', tunggal: 'Produk', judul: 'nama', gambar: 'gambar_url',
      fields: [
        { k: 'nama', l: 'Nama Produk', t: 'text', wajib: 1, max: 120, ph: 'Contoh: Template Notion Bisnis' },
        { k: 'deskripsi', l: 'Deskripsi', t: 'textarea', max: 600, ph: 'Jelaskan manfaat utama produk dalam 1–2 kalimat.' },
        { k: 'tipe', l: 'Tipe', t: 'select', opsi: ['Produk Digital', 'Kelas'] },
        { row: [{ k: 'harga', l: 'Harga (Rp)', t: 'number', wajib: 1, ph: '149000' }, { k: 'harga_coret', l: 'Harga Coret (Rp)', t: 'number', ph: '249000', help: 'Opsional — ditampilkan dicoret.' }] },
        { k: 'link_beli', l: 'Link Pembayaran', t: 'url', max: 1000, ph: 'https://…', help: 'Kosongkan untuk mengarahkan pembeli ke WhatsApp admin setelah mengisi data.' }
      ]
    },
    hasil: {
      label: 'Hasil Kelas', tunggal: 'Hasil Kelas', judul: 'judul', gambar: 'gambar_url', tanpaUrut: true,
      fields: [
        { k: 'judul', l: 'Judul Karya', t: 'text', wajib: 1, max: 120 },
        { row: [{ k: 'nama_member', l: 'Nama Member', t: 'text', wajib: 1, max: 80 }, { k: 'tanggal', l: 'Tanggal', t: 'date', def: () => ymd(new Date()) }] },
        { k: 'ringkasan', l: 'Ringkasan Hasil', t: 'textarea', max: 400 }
      ]
    },
    testimoni: {
      label: 'Testimoni', tunggal: 'Testimoni', judul: 'nama', gambar: 'avatar_url', kotak: true,
      fields: [
        { row: [{ k: 'nama', l: 'Nama', t: 'text', wajib: 1, max: 80 }, { k: 'peran', l: 'Peran / Pekerjaan', t: 'text', max: 80 }] },
        { k: 'rating', l: 'Rating', t: 'select', opsi: ['5', '4', '3', '2', '1'], def: '5' },
        { k: 'isi', l: 'Isi Testimoni', t: 'textarea', wajib: 1, max: 600 }
      ]
    }
  };
  const urut = (a, b) => (+a.urutan || 0) - (+b.urutan || 0);
  const bintang = (n) => '<span style="display:inline-flex;gap:2px;color:var(--star)">' + [1, 2, 3, 4, 5].map((i) => '<svg class="ic ic-sm" viewBox="0 0 24 24" style="fill:' + (i <= n ? 'currentColor' : '#E8DCC0') + ';stroke:none">' + ICON_PATHS.star + '</svg>').join('') + '</span>';

  function selKonten(j, o) {
    const g = imgUrl(o[JENIS[j].gambar]);
    const thumb = j === 'testimoni' ? '<img class="avatar" src="' + esc(g || avatarPh(o.nama)) + '" alt="' + esc(o.nama) + '" loading="lazy">' : '<img class="thumb" src="' + esc(g || placeholder(o[JENIS[j].judul], 200, 150)) + '" alt="" loading="lazy">';
    if (j === 'hero') return [thumb, '<span class="t-strong">' + esc(o.judul) + '</span><div class="sub">' + esc(potong(o.subjudul, 80)) + '</div>', '<span class="pill pill-cream">' + esc(o.cta_teks || '-') + '</span><div class="sub">' + esc(o.cta_link || '') + '</div>'];
    if (j === 'produk') return [thumb, '<span class="t-strong">' + esc(o.nama) + '</span><div class="sub">' + esc(potong(o.deskripsi, 70)) + '</div>', '<span class="pill ' + (o.tipe === 'Kelas' ? 'pill-class' : 'pill-digital') + '">' + esc(o.tipe || 'Produk Digital') + '</span>', '<span class="num t-strong">' + rupiah(o.harga) + '</span>' + (+o.harga_coret ? '<div class="sub num"><s>' + rupiah(o.harga_coret) + '</s></div>' : '') + (o.link_beli ? '' : '<div class="sub">→ WhatsApp</div>')];
    if (j === 'hasil') return [thumb, '<span class="t-strong">' + esc(o.judul) + '</span><div class="sub">' + esc(o.nama_member) + '</div>', '<span class="num">' + esc(tgl(o.tanggal)) + '</span>'];
    return [thumb, '<span class="t-strong">' + esc(o.nama) + '</span><div class="sub">' + esc(o.peran || '') + '</div>', bintang(+o.rating || 5), '<span class="sub" style="display:block;max-width:320px">' + esc(potong(o.isi, 90)) + '</span>'];
  }
  const KOLOM = { hero: ['Slide', 'Judul', 'Tombol'], produk: ['Gambar', 'Nama', 'Tipe', 'Harga'], hasil: ['Gambar', 'Judul', 'Tanggal'], testimoni: ['Foto', 'Nama', 'Rating', 'Isi'] };

  PAGES.konten = {
    title: (p) => (p[2] ? (p[2] === 'baru' ? 'Tambah ' : 'Ubah ') + (JENIS[p[1]] || JENIS.produk).tunggal : 'Konten & Produk'),
    render(el, p) {
      const j = JENIS[p[0]] ? p[0] : ui('kontenTab', 'produk');
      if (p[1]) return formKonten(el, j, p[1]);
      S.ui.kontenTab = j;
      const f = ui('kf_' + j, { q: '', status: 'semua' });
      const def = JENIS[j];
      let list = (S.konten[j] || []).slice().sort(j === 'hasil' ? (a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) : urut);
      const total = list.length;
      const q = f.q.trim().toLowerCase();
      if (q) list = list.filter((o) => JSON.stringify(o).toLowerCase().indexOf(q) > -1);
      if (f.status !== 'semua') list = list.filter((o) => (o.status || 'aktif') === f.status);
      const bisaUrut = !def.tanpaUrut && !q && f.status === 'semua';
      const kol = KOLOM[j];

      el.innerHTML =
        '<div class="tabs" role="tablist">' + Object.keys(JENIS).map((k) => '<button type="button" role="tab" data-tab="' + k + '" aria-selected="' + (k === j) + '">' + JENIS[k].label + '<span class="cnt">' + (S.konten[k] || []).length + '</span></button>').join('') + '</div>' +
        '<div class="page-sub"><p>' + (j === 'hasil' ? 'Di landing page, hasil kelas otomatis diurutkan dari tanggal terbaru.' : 'Seret baris (atau pakai panah) untuk mengatur urutan tampil di landing page.') + '</p>' +
        '<a class="btn btn-primary" href="#/konten/' + j + '/baru">' + IC('plus', 'ic-sm') + 'Tambah ' + def.tunggal + '</a></div>' +
        '<section class="box has-m"><div class="toolbar"><label class="input-icon"><span class="sr-only">Cari</span>' + IC('search') + '<input class="input" type="search" id="kQ" placeholder="Cari ' + def.label.toLowerCase() + '…" value="' + esc(f.q) + '"></label>' +
        '<select class="select" id="kSt" aria-label="Filter status"><option value="semua">Semua status</option><option value="aktif"' + (f.status === 'aktif' ? ' selected' : '') + '>Aktif</option><option value="nonaktif"' + (f.status === 'nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div>' +
        (!list.length ? kosong(total ? 'search' : 'package', total ? 'Tidak ada yang cocok' : 'Belum ada ' + def.label.toLowerCase(), total ? 'Ubah kata kunci atau filter.' : 'Tambahkan item pertama agar tampil di landing page.', total ? '' : '<a class="btn btn-primary" href="#/konten/' + j + '/baru">' + IC('plus', 'ic-sm') + 'Tambah ' + def.tunggal + '</a>') :
          '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + (bisaUrut ? '<th style="width:64px"><span class="sr-only">Urutan</span></th>' : '') + kol.map((c) => '<th>' + c + '</th>').join('') + '<th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody id="kBody">' +
          list.map((o, i) => '<tr data-id="' + esc(o.id) + '"' + (bisaUrut ? ' draggable="true"' : '') + (o._pending ? ' class="pending"' : '') + '>' +
            (bisaUrut ? '<td><span style="display:flex;align-items:center;gap:4px"><span class="grip" title="Seret untuk mengurutkan">' + IC('grip', 'ic-sm') + '</span><span class="ord"><button type="button" data-naik="' + esc(o.id) + '" aria-label="Naikkan"' + (i === 0 ? ' disabled' : '') + '>' + IC('arrow-up', 'ic-sm') + '</button><button type="button" data-turun="' + esc(o.id) + '" aria-label="Turunkan"' + (i === list.length - 1 ? ' disabled' : '') + '>' + IC('arrow-down', 'ic-sm') + '</button></span></span></td>' : '') +
            selKonten(j, o).map((c) => '<td>' + c + '</td>').join('') +
            '<td><label class="switch" title="Tampilkan di landing page"><input type="checkbox" data-status="' + esc(o.id) + '"' + (o.status !== 'nonaktif' ? ' checked' : '') + (o._pending ? ' disabled' : '') + '><span class="track"></span><span class="sr-only">Aktif</span></label></td>' +
            '<td><div class="act"><a class="icon-btn sm" href="#/konten/' + j + '/' + encodeURIComponent(o.id) + '" aria-label="Ubah">' + IC('pencil', 'ic-sm') + '</a><button class="icon-btn sm danger" type="button" data-hapus="' + esc(o.id) + '" aria-label="Hapus"' + (o._pending ? ' disabled' : '') + '>' + IC('trash', 'ic-sm') + '</button></div></td></tr>').join('') +
          '</tbody></table></div>' +
          '<div class="mlist">' + list.map((o, i) => {
            const c = selKonten(j, o);
            return '<div class="mitem" data-id="' + esc(o.id) + '">' + c[0] + '<div class="grow"><div>' + c[1] + '</div><div class="row">' + c.slice(2).join(' ') + '</div>' +
              '<div class="row"><label class="switch"><input type="checkbox" data-status="' + esc(o.id) + '"' + (o.status !== 'nonaktif' ? ' checked' : '') + '><span class="track"></span><span class="t-caption">' + (o.status !== 'nonaktif' ? 'Aktif' : 'Nonaktif') + '</span></label>' +
              '<span style="margin-left:auto;display:flex;gap:2px">' + (bisaUrut ? '<button class="icon-btn sm" type="button" data-naik="' + esc(o.id) + '" aria-label="Naikkan"' + (i === 0 ? ' disabled' : '') + '>' + IC('arrow-up', 'ic-sm') + '</button><button class="icon-btn sm" type="button" data-turun="' + esc(o.id) + '" aria-label="Turunkan"' + (i === list.length - 1 ? ' disabled' : '') + '>' + IC('arrow-down', 'ic-sm') + '</button>' : '') +
              '<a class="icon-btn sm" href="#/konten/' + j + '/' + encodeURIComponent(o.id) + '" aria-label="Ubah">' + IC('pencil', 'ic-sm') + '</a><button class="icon-btn sm danger" type="button" data-hapus="' + esc(o.id) + '" aria-label="Hapus">' + IC('trash', 'ic-sm') + '</button></span></div></div></div>';
          }).join('') + '</div>') + '</section>';

      let tq = 0;
      $('#kQ', el).addEventListener('input', (e) => { clearTimeout(tq); tq = setTimeout(() => { f.q = e.target.value; ADM.renderUlang(); const i = $('#kQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 220); });
      $('#kSt', el).addEventListener('change', (e) => { f.status = e.target.value; ADM.renderUlang(); });
      el.addEventListener('click', (e) => {
        const t = e.target.closest('[data-tab]');
        if (t) return Router.go('konten/' + t.dataset.tab);
        const h = e.target.closest('[data-hapus]');
        if (h) return hapusKonten(j, h.dataset.hapus);
        const nk = e.target.closest('[data-naik],[data-turun]');
        if (nk) return geser(j, nk.dataset.naik || nk.dataset.turun, nk.dataset.naik ? -1 : 1);
      });
      el.addEventListener('change', (e) => {
        const s = e.target.closest('[data-status]');
        if (!s) return;
        const id = s.dataset.status, o = S.konten[j].find((x) => x.id === id);
        if (!o) return;
        const lama = o.status, baru = s.checked ? 'aktif' : 'nonaktif';
        kerja('konten.status', { jenis: j, id, status: baru }, {
          terapkan: () => { const x = S.konten[j].find((y) => y.id === id) || o; x.status = baru; return () => { x.status = lama; }; },
          pesan: def.tunggal + (baru === 'aktif' ? ' ditampilkan di landing page.' : ' disembunyikan dari landing page.')
        });
      });
      if (bisaUrut) pasangSeret(el, j);
    }
  };

  function terapkanUrutan(j, ids) {
    const lama = S.konten[j].map((o) => [o.id, o.urutan]);
    ids.forEach((id, i) => { const o = S.konten[j].find((x) => x.id === id); if (o) o.urutan = i + 1; });
    return () => { lama.forEach(([id, u]) => { const o = S.konten[j].find((x) => x.id === id); if (o) o.urutan = u; }); };
  }
  function simpanUrutan(j, ids) {
    if (ids.some((id) => /^tmp-/.test(id))) return toast('Tunggu sampai data baru selesai disimpan.', 'warn');
    kerja('konten.urut', { jenis: j, ids }, { terapkan: () => terapkanUrutan(j, ids), pesan: 'Urutan tersimpan.' });
  }
  function geser(j, id, arah) {
    const ids = S.konten[j].slice().sort(urut).map((o) => o.id);
    const i = ids.indexOf(id), k = i + arah;
    if (i < 0 || k < 0 || k >= ids.length) return;
    [ids[i], ids[k]] = [ids[k], ids[i]];
    simpanUrutan(j, ids);
  }
  function pasangSeret(el, j) {
    const body = $('#kBody', el);
    if (!body) return;
    let seret = null;
    body.addEventListener('dragstart', (e) => { seret = e.target.closest('tr'); if (!seret) return; seret.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', seret.dataset.id); } catch (x) { /* abaikan */ } });
    body.addEventListener('dragover', (e) => {
      if (!seret) return;
      e.preventDefault();
      const tr = e.target.closest('tr');
      $$('tr.drag-over', body).forEach((x) => x.classList.remove('drag-over'));
      if (tr && tr !== seret) tr.classList.add('drag-over');
    });
    body.addEventListener('drop', (e) => {
      e.preventDefault();
      const tr = e.target.closest('tr');
      if (!seret || !tr || tr === seret) return;
      const ids = $$('tr', body).map((x) => x.dataset.id).filter((x) => x !== seret.dataset.id);
      ids.splice(ids.indexOf(tr.dataset.id), 0, seret.dataset.id);
      simpanUrutan(j, ids);
    });
    body.addEventListener('dragend', () => { if (seret) seret.classList.remove('dragging'); seret = null; $$('tr.drag-over', body).forEach((x) => x.classList.remove('drag-over')); });
  }

  async function hapusKonten(j, id) {
    const def = JENIS[j];
    const o = S.konten[j].find((x) => x.id === id);
    if (!o) return;
    const ok = await Modal.confirm({ judul: 'Hapus ' + def.tunggal.toLowerCase() + ' ini?', pesan: '“' + o[def.judul] + '” akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan.', ok: 'Hapus', bahaya: true, ikon: 'trash' });
    if (!ok) return;
    kerja('konten.hapus', { jenis: j, id }, {
      terapkan: () => {
        const i = S.konten[j].findIndex((x) => x.id === id); // cari ulang: data bisa sudah disegarkan sync
        if (i < 0) return null;
        const buang = S.konten[j].splice(i, 1)[0];
        return () => { S.konten[j].splice(i, 0, buang); };
      },
      pesan: def.tunggal + ' dihapus.'
    });
  }

  // ---------- Komponen unggah gambar ----------
  function uploader(nama, nilai, opt) {
    opt = opt || {};
    const ada = !!nilai;
    return '<div class="upl" data-upl="' + nama + '" data-jenis="' + esc(opt.jenis || nama) + '">' +
      '<input type="hidden" name="' + nama + '" value="' + esc(nilai || '') + '">' +
      '<div class="drop' + (ada ? ' has' : '') + (opt.kotak ? ' square' : '') + '">' +
      (ada ? '<img src="' + esc(imgUrl(nilai)) + '" alt="Pratinjau gambar">' :
        '<span class="ic-up">' + IC('upload') + '</span><b class="t-label-md">Klik atau seret gambar</b><span class="helper">JPG, PNG, atau WebP · maks. 2 MB</span><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Pilih gambar">') + '</div>' +
      '<div class="prog" hidden><i></i></div><div class="field-error upl-err" role="alert" style="display:none">' + IC('alert-circle', 'ic-sm') + '<span></span></div>' +
      '<div class="drop-acts" style="margin-top:10px">' + (ada ? '<label class="btn btn-sm btn-light" style="position:relative;overflow:hidden">' + IC('refresh', 'ic-sm') + 'Ganti<input type="file" accept="image/jpeg,image/png,image/webp" style="position:absolute;inset:0;opacity:0;cursor:pointer" aria-label="Ganti gambar"></label><button type="button" class="btn btn-sm btn-danger-outline" data-upl-hapus>' + IC('trash', 'ic-sm') + 'Hapus</button>' : '') +
      '<button type="button" class="btn btn-sm btn-ghost" data-upl-url>' + IC('external', 'ic-sm') + 'Pakai URL</button></div></div>';
  }
  let unggahBerjalan = 0;
  function pasangUploader(root, onUbah) {
    $$('[data-upl]', root).forEach((box) => {
      const nama = box.dataset.upl;
      const hidden = box.querySelector('input[type=hidden]');
      const ganti = (url) => {
        hidden.value = url;
        const tmp = d.createElement('div');
        tmp.innerHTML = uploader(nama, url, { jenis: box.dataset.jenis, kotak: box.querySelector('.drop').classList.contains('square') });
        box.replaceWith(tmp.firstChild);
        pasangUploader(root, onUbah);
        onUbah && onUbah();
      };
      const errEl = box.querySelector('.upl-err');
      const err = (m) => { errEl.style.display = m ? 'flex' : 'none'; errEl.querySelector('span').textContent = m || ''; };
      const proses = async (file) => {
        if (!file) return;
        err('');
        let k;
        try { k = await kompres(file); } catch (e) { return err(e.message); }
        const drop = box.querySelector('.drop');
        drop.classList.add('has');
        drop.innerHTML = '<img src="' + k.preview + '" alt="Pratinjau" style="opacity:.6">';
        const prog = box.querySelector('.prog'), bar = prog.querySelector('i');
        prog.hidden = false; bar.style.width = '15%';
        const tick = setInterval(() => { bar.style.width = Math.min(90, parseFloat(bar.style.width) + 8) + '%'; }, 250);
        unggahBerjalan++; ADM.setPending(1);
        const r = await call('gambar.unggah', { jenis: box.dataset.jenis, mime: k.mime, data: k.data });
        unggahBerjalan--; ADM.setPending(-1);
        clearInterval(tick);
        if (!r.success) { bar.style.width = '0'; prog.hidden = true; ganti(hidden.value); const b2 = $('[data-upl="' + nama + '"]', root); if (b2) { const e2 = b2.querySelector('.upl-err'); e2.style.display = 'flex'; e2.querySelector('span').textContent = r.message; } return; }
        bar.style.width = '100%';
        toast('Gambar terunggah (' + Math.round(k.size / 1024) + ' KB).', 'ok');
        ganti(r.data.url);
      };
      $$('input[type=file]', box).forEach((inp) => inp.addEventListener('change', () => proses(inp.files[0])));
      const drop = box.querySelector('.drop');
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); proses(e.dataTransfer.files[0]); });
      const hb = box.querySelector('[data-upl-hapus]');
      if (hb) hb.onclick = () => ganti('');
      box.querySelector('[data-upl-url]').onclick = () => {
        const m = Modal.open('<h2 class="modal-title">Pakai URL gambar</h2><p class="t-muted t-body-sm" style="margin:6px 0 16px">Tempel tautan gambar (https://…). Tautan berbagi Google Drive otomatis diubah agar tampil.</p>' +
          '<div class="field"><label for="uUrl">URL gambar</label><input class="input" id="uUrl" type="url" placeholder="https://" value="' + esc(/^data:/.test(hidden.value) ? '' : hidden.value) + '"></div>' +
          '<div class="modal-actions"><button class="btn btn-light" data-close>Batal</button><button class="btn btn-primary" id="uOk">Pakai</button></div>');
        $('#uOk', m.el).onclick = () => {
          const v = $('#uUrl', m.el).value.trim();
          if (v && !/^https:\/\//i.test(v)) { toast('URL harus diawali https://', 'err'); return; }
          m.close(); ganti(imgUrl(v));
        };
      };
    });
  }

  // ---------- Form tambah/ubah konten ----------
  function inputField(f, v) {
    const id = 'f_' + f.k;
    const val = v != null && v !== '' ? v : (typeof f.def === 'function' ? f.def() : (f.def || ''));
    let inp;
    if (f.t === 'textarea') inp = '<textarea class="textarea" id="' + id + '" name="' + f.k + '" maxlength="' + (f.max || 1000) + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + '>' + esc(val) + '</textarea>';
    else if (f.t === 'select') inp = '<select class="select" id="' + id + '" name="' + f.k + '">' + f.opsi.map((o) => '<option' + (String(o) === String(val) ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
    else inp = '<input class="input" id="' + id + '" name="' + f.k + '" type="' + (f.t === 'number' ? 'text' : f.t) + '"' + (f.t === 'number' ? ' inputmode="numeric"' : '') + (f.max ? ' maxlength="' + f.max + '"' : '') + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + ' value="' + esc(f.t === 'date' ? String(val).slice(0, 10) : val) + '">';
    return '<div class="field" data-f="' + f.k + '"><label class="label" for="' + id + '">' + esc(f.l) + (f.wajib ? '' : ' <span class="opt">(opsional)</span>') + '</label>' + inp +
      (f.t === 'textarea' && f.max ? '<span class="counter"><span data-cnt="' + f.k + '">' + String(val).length + '</span>/' + f.max + '</span>' : '') +
      (f.help ? '<span class="helper">' + esc(f.help) + '</span>' : '') + '<span class="field-error" role="alert">' + IC('alert-circle', 'ic-sm') + '<span></span></span></div>';
  }
  function formKonten(el, j, id) {
    const def = JENIS[j];
    const baru = id === 'baru';
    const asli = baru ? null : S.konten[j].find((x) => String(x.id) === String(id));
    if (!baru && !asli) {
      el.innerHTML = '<div class="box">' + kosong('alert-triangle', 'Data tidak ditemukan', 'Mungkin sudah dihapus.', '<a class="btn btn-primary" href="#/konten/' + j + '">Kembali ke daftar</a>') + '</div>';
      return;
    }
    Router.editing = true;
    const draf = (S.ui.draf && S.ui.draf[j + id]) || null;
    const o = Object.assign({}, asli || {}, draf || {});
    const semua = [];
    def.fields.forEach((f) => { if (f.row) f.row.forEach((x) => semua.push(x)); else semua.push(f); });
    el.innerHTML =
      '<nav class="crumb" aria-label="Breadcrumb"><a href="#/konten/' + j + '">' + IC('arrow-left', 'ic-sm') + ' ' + def.label + '</a><span>›</span><span>' + (baru ? 'Tambah' : 'Ubah') + '</span></nav>' +
      '<form id="fKonten" novalidate><div class="form-grid">' +
      '<section class="box fcard"><h2>Informasi ' + def.tunggal + '</h2>' +
      def.fields.map((f) => f.row ? '<div class="frow">' + f.row.map((x) => inputField(x, o[x.k])).join('') + '</div>' : inputField(f, o[f.k])).join('') + '</section>' +
      '<div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>' + (def.kotak ? 'Foto' : 'Gambar') + '</h2>' + uploader(def.gambar, o[def.gambar], { jenis: j, kotak: def.kotak }) + '</section>' +
      '<section class="box fcard"><h2>Tampilan</h2><div class="set-row" style="padding:0"><div class="tx"><b>Tampilkan di landing page</b><span>Nonaktif = disimpan tapi disembunyikan.</span></div>' +
      '<label class="switch"><input type="checkbox" name="status"' + (o.status !== 'nonaktif' ? ' checked' : '') + '><span class="track"></span><span class="sr-only">Aktif</span></label></div></section></div></div>' +
      '<div class="actbar"><span class="hint">Perubahan langsung tampil di landing page setelah disimpan.</span><a class="btn btn-light" href="#/konten/' + j + '">Batal</a><button class="btn btn-primary" type="submit" id="bSimpan">' + IC('check', 'ic-sm') + 'Simpan</button></div></form>';
    const form = $('#fKonten', el);
    if (draf) {
      const info = d.createElement('div');
      info.className = 'alert alert-info';
      info.innerHTML = IC('info', 'ic-sm') + '<span style="flex:1">Melanjutkan isian yang belum tersimpan.</span><button type="button" class="t-act" style="font-weight:700;color:var(--primary)">Buang</button>';
      info.querySelector('button').onclick = () => { delete S.ui.draf[j + id]; ADM.renderUlang(); };
      form.prepend(info);
    }
    // simpan draf otomatis bila pengguna berpindah menu sebelum menyimpan
    const ambil = () => {
      const fd = new FormData(form), o2 = {};
      semua.forEach((f) => { o2[f.k] = String(fd.get(f.k) || ''); });
      o2[def.gambar] = String(fd.get(def.gambar) || '');
      o2.status = form.querySelector('[name=status]').checked ? 'aktif' : 'nonaktif';
      return o2;
    };
    let tDraf = 0;
    const simpanDraf = () => { clearTimeout(tDraf); tDraf = setTimeout(() => { if (form.dataset.terkirim) return; S.ui.draf = S.ui.draf || {}; S.ui.draf[j + id] = ambil(); }, 300); };
    form.addEventListener('input', (e) => {
      const c = e.target.name && $('[data-cnt="' + e.target.name + '"]', form);
      if (c) c.textContent = e.target.value.length;
      const fe = e.target.closest('.field.has-error');
      if (fe) fe.classList.remove('has-error');
      simpanDraf();
    });
    form.addEventListener('change', simpanDraf);
    pasangUploader(form, simpanDraf);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (unggahBerjalan) return toast('Tunggu unggahan gambar selesai.', 'warn');
      const fd = new FormData(form);
      const item = {};
      semua.forEach((f) => { item[f.k] = String(fd.get(f.k) || '').trim(); });
      item[def.gambar] = String(fd.get(def.gambar) || '');
      item.status = form.querySelector('[name=status]').checked ? 'aktif' : 'nonaktif';
      const err = {};
      semua.forEach((f) => {
        if (f.wajib && !item[f.k]) err[f.k] = 'Wajib diisi.';
        if (f.t === 'number' && item[f.k] && !/^\d[\d.]*$/.test(item[f.k])) err[f.k] = 'Isi angka saja, tanpa “Rp”.';
        if (f.t === 'url' && item[f.k] && !/^https?:\/\/\S+$/i.test(item[f.k])) err[f.k] = 'Harus diawali https://';
        if (f.k === 'cta_link' && item[f.k] && !/^(#[\w-]+|https?:\/\/\S+)$/i.test(item[f.k])) err[f.k] = 'Isi #produk, #kelas, atau URL https://';
      });
      $$('.field', form).forEach((x) => { const m = err[x.dataset.f]; x.classList.toggle('has-error', !!m); if (m) x.querySelector('.field-error span').textContent = m; });
      if (Object.keys(err).length) { const f1 = form.querySelector('.has-error input, .has-error textarea'); f1 && f1.focus(); return toast('Periksa kembali isian yang ditandai.', 'err'); }
      ['harga', 'harga_coret'].forEach((k) => { if (k in item) item[k] = item[k].replace(/\./g, ''); });
      if (!baru) item.id = asli.id;
      form.dataset.terkirim = '1';

      // Optimistis: kembali ke daftar seketika, server menyusul
      const tmpId = 'tmp-' + Date.now();
      const kini = asli ? (S.konten[j].find((x) => x.id === asli.id) || asli) : null; // objek terbaru (bisa sudah diganti sync)
      let target = kini;
      const salinan = kini ? Object.assign({}, kini) : null;
      S.ui.draf = S.ui.draf || {};
      delete S.ui.draf[j + id];
      kerja('konten.simpan', { jenis: j, item }, {
        terapkan: () => {
          if (kini) { Object.assign(kini, item, { _pending: true }); return () => { Object.keys(kini).forEach((k) => delete kini[k]); Object.assign(kini, salinan); S.ui.draf[j + id] = item; }; }
          target = Object.assign({}, item, { id: tmpId, _pending: true, urutan: S.konten[j].reduce((m, x) => Math.max(m, +x.urutan || 0), 0) + 1 });
          S.konten[j].push(target);
          return () => { S.konten[j] = S.konten[j].filter((x) => x !== target); S.ui.draf[j + 'baru'] = item; };
        },
        render: false,
        sukses: (data) => { Object.keys(target).forEach((k) => delete target[k]); Object.assign(target, data); ADM.renderUlang(); },
        pesan: def.tunggal + ' tersimpan dan tampil di landing page.'
      }).then((r) => { if (!r.success) toast('Isian Anda disimpan sementara — buka lagi formnya untuk memperbaiki.', 'info', { label: 'Buka lagi', fn: () => Router.go('konten/' + j + '/' + id) }); });
      Router.go('konten/' + j);
    });
  }

  // ============================================================
  //  KELAS, KURIKULUM & VIDEO
  // ============================================================
  PAGES.kelas = {
    title: 'Kelas & Video',
    render(el) {
      Router.editing = true;
      const k = Object.assign({}, (S.konten.kelas || [])[0] || {});
      const mods = (S.konten.kurikulum || []).filter((m) => m.kelas_id === k.id).sort(urut).map((m) => ({ id: m.id, judul: m.judul, topik: m.topik }));
      const st = { mods: mods.length ? mods : [{ judul: '', topik: '' }] };
      const vid = () => ytId($('#kVid', el) ? $('#kVid', el).value : k.video_youtube_url);
      const auto = k.video_autoplay === true || k.video_autoplay === 'TRUE';
      const mute = auto || k.video_muted === true || k.video_muted === 'TRUE';
      el.innerHTML = '<form id="fKelas" novalidate style="display:flex;flex-direction:column;gap:20px"><div class="form-grid">' +
        '<div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>Info Kelas</h2>' +
        '<div class="field" data-f="nama"><label class="label" for="kNama">Nama Kelas</label><input class="input" id="kNama" name="nama" maxlength="120" value="' + esc(k.nama || '') + '" placeholder="Contoh: Kelas Intensif Etalase Konversi"><span class="field-error">' + IC('alert-circle', 'ic-sm') + '<span>Nama kelas wajib diisi.</span></span></div>' +
        '<div class="frow"><div class="field"><label class="label" for="kDur">Durasi</label><input class="input" id="kDur" name="durasi" maxlength="80" value="' + esc(k.durasi || '') + '" placeholder="6 Jam (4 Modul)"></div>' +
        '<div class="field"><label class="label" for="kLvl">Level</label><input class="input" id="kLvl" name="level" maxlength="80" list="lvlList" value="' + esc(k.level || '') + '" placeholder="Pemula – Menengah"><datalist id="lvlList"><option>Pemula</option><option>Pemula – Menengah</option><option>Menengah</option><option>Lanjutan</option></datalist></div></div>' +
        '<div class="field"><label class="label" for="kDesk">Deskripsi</label><textarea class="textarea" id="kDesk" name="deskripsi" maxlength="1500">' + esc(k.deskripsi || '') + '</textarea></div></section>' +
        '<section class="box fcard"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Kurikulum</h2><span class="t-caption t-muted" id="modCnt"></span></div>' +
        '<p class="helper" style="margin-top:-8px">Tampil sebagai akordeon. Tulis satu topik per baris.</p><div class="mods" id="mods"></div>' +
        '<button type="button" class="add-row" id="addMod">' + IC('plus', 'ic-sm') + 'Tambah Modul</button></section></div>' +
        '<section class="box fcard" style="position:sticky;top:88px"><h2>Video Profil</h2>' +
        '<div class="field"><label class="label" for="kVid">URL YouTube</label><input class="input" id="kVid" name="video_youtube_url" type="url" value="' + esc(k.video_youtube_url || '') + '" placeholder="https://www.youtube.com/watch?v=…"><span class="field-error">' + IC('alert-circle', 'ic-sm') + '<span>Tautan harus dari YouTube.</span></span></div>' +
        '<div class="vprev" id="vprev"></div>' +
        '<div><div class="set-row"><div class="tx"><b>Autoplay</b><span>Video diputar otomatis saat bagian terlihat.</span></div><label class="switch"><input type="checkbox" id="kAuto"' + (auto ? ' checked' : '') + '><span class="track"></span><span class="sr-only">Autoplay</span></label></div>' +
        '<div class="set-row"><div class="tx"><b>Mute</b><span id="muteHint">' + (auto ? 'Wajib aktif saat autoplay (aturan browser).' : 'Mulai tanpa suara.') + '</span></div><label class="switch"><input type="checkbox" id="kMute"' + (mute ? ' checked' : '') + (auto ? ' disabled' : '') + '><span class="track"></span><span class="sr-only">Mute</span></label></div></div></section></div>' +
        '<div class="actbar"><span class="hint">Kelas pertama ini yang tampil di landing page.</span><a class="btn btn-light" href="#/ringkasan">Batal</a><button class="btn btn-primary" type="submit">' + IC('check', 'ic-sm') + 'Simpan Perubahan</button></div></form>';

      const box = $('#mods', el);
      const gambarMods = () => {
        box.innerHTML = st.mods.map((m, i) => '<div class="mod" draggable="true" data-i="' + i + '"><span class="grip" title="Seret">' + IC('grip', 'ic-sm') + '</span><span class="nc">' + (i + 1) + '</span>' +
          '<div class="flds"><input class="input" data-mk="judul" data-i="' + i + '" value="' + esc(m.judul) + '" placeholder="Judul modul ' + (i + 1) + '" maxlength="150" aria-label="Judul modul ' + (i + 1) + '">' +
          '<textarea class="textarea" data-mk="topik" data-i="' + i + '" placeholder="Topik 1&#10;Topik 2" maxlength="1500" aria-label="Topik modul ' + (i + 1) + '">' + esc(m.topik) + '</textarea></div>' +
          '<div class="acts"><button type="button" class="icon-btn sm" data-mup="' + i + '" aria-label="Naikkan"' + (i ? '' : ' disabled') + '>' + IC('arrow-up', 'ic-sm') + '</button><button type="button" class="icon-btn sm" data-mdn="' + i + '" aria-label="Turunkan"' + (i < st.mods.length - 1 ? '' : ' disabled') + '>' + IC('arrow-down', 'ic-sm') + '</button><button type="button" class="icon-btn sm danger" data-mdel="' + i + '" aria-label="Hapus modul">' + IC('trash', 'ic-sm') + '</button></div></div>').join('');
        $('#modCnt', el).textContent = st.mods.length + ' modul';
      };
      gambarMods();
      const pratinjau = () => {
        const id = vid();
        $('#vprev', el).innerHTML = id ? '<img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="Pratinjau video"><div class="ph" style="background:rgba(43,26,14,.25)"><span style="width:56px;height:56px;border-radius:50%;background:#fff;color:var(--primary);display:flex;align-items:center;justify-content:center">' + IC('play', 'ic-lg ic-fill') + '</span></div>' : '<div class="ph">' + IC('youtube', 'ic-xl') + '<span>Tempel URL YouTube untuk pratinjau</span></div>';
      };
      pratinjau();
      $('#kVid', el).addEventListener('input', pratinjau);
      $('#kAuto', el).addEventListener('change', (e) => {
        const m = $('#kMute', el);
        if (e.target.checked) { m.checked = true; m.disabled = true; $('#muteHint', el).textContent = 'Wajib aktif saat autoplay (aturan browser).'; }
        else { m.disabled = false; $('#muteHint', el).textContent = 'Mulai tanpa suara.'; }
      });
      box.addEventListener('input', (e) => { const t = e.target; if (t.dataset.mk) st.mods[+t.dataset.i][t.dataset.mk] = t.value; });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-mup],[data-mdn],[data-mdel],#addMod');
        if (!b) return;
        if (b.id === 'addMod') { st.mods.push({ judul: '', topik: '' }); gambarMods(); const ins = $$('[data-mk=judul]', box); ins[ins.length - 1].focus(); return; }
        const i = +(b.dataset.mup || b.dataset.mdn || b.dataset.mdel);
        if (b.dataset.mdel !== undefined) st.mods.splice(i, 1);
        else { const k2 = b.dataset.mup !== undefined ? i - 1 : i + 1; [st.mods[i], st.mods[k2]] = [st.mods[k2], st.mods[i]]; }
        if (!st.mods.length) st.mods.push({ judul: '', topik: '' });
        gambarMods();
      });
      let seret = null;
      box.addEventListener('dragstart', (e) => { if (e.target.closest('input,textarea')) return; seret = e.target.closest('.mod'); });
      box.addEventListener('dragover', (e) => { if (!seret) return; e.preventDefault(); $$('.mod', box).forEach((x) => x.classList.toggle('drag-over', x === e.target.closest('.mod') && x !== seret)); });
      box.addEventListener('drop', (e) => {
        e.preventDefault();
        const t = e.target.closest('.mod');
        if (seret && t && t !== seret) { const a = +seret.dataset.i, b = +t.dataset.i; const [m] = st.mods.splice(a, 1); st.mods.splice(b, 0, m); gambarMods(); }
        seret = null;
      });
      box.addEventListener('dragend', () => { seret = null; $$('.mod', box).forEach((x) => x.classList.remove('drag-over')); });

      $('#fKelas', el).addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target;
        const nama = f.nama.value.trim();
        const url = f.video_youtube_url.value.trim();
        $('[data-f=nama]', f).classList.toggle('has-error', !nama);
        const vf = $('#kVid', f).closest('.field');
        const urlSalah = url && !/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(url);
        vf.classList.toggle('has-error', !!urlSalah);
        if (!nama || urlSalah) return toast('Periksa kembali isian yang ditandai.', 'err');
        const kelas = { id: k.id, nama, durasi: f.durasi.value.trim(), level: f.level.value.trim(), deskripsi: f.deskripsi.value.trim(), video_youtube_url: url, video_autoplay: $('#kAuto', f).checked, video_muted: $('#kMute', f).checked };
        const kur = st.mods.filter((m) => m.judul.trim()).map((m) => ({ id: m.id, judul: m.judul.trim(), topik: m.topik.trim() }));
        const lamaK = JSON.stringify(S.konten.kelas), lamaM = JSON.stringify(S.konten.kurikulum);
        kerja('kelas.simpan', { kelas, kurikulum: kur }, {
          render: false,
          terapkan: () => {
            const id = k.id || 'tmp-kelas';
            const obj = Object.assign({}, kelas, { id, video_autoplay: kelas.video_autoplay ? 'TRUE' : 'FALSE', video_muted: kelas.video_muted || kelas.video_autoplay ? 'TRUE' : 'FALSE' });
            S.konten.kelas = [obj].concat((S.konten.kelas || []).slice(1));
            S.konten.kurikulum = (S.konten.kurikulum || []).filter((m) => m.kelas_id !== k.id).concat(kur.map((m, i) => ({ id: m.id || 'tmp-' + i, kelas_id: id, modul_ke: i + 1, judul: m.judul, topik: m.topik, urutan: i + 1 })));
            return () => { S.konten.kelas = JSON.parse(lamaK); S.konten.kurikulum = JSON.parse(lamaM); };
          },
          sukses: () => ADM.sync(),
          pesan: 'Kelas, kurikulum, dan video tersimpan.'
        });
      });
    }
  };

  // ============================================================
  //  LEADS
  // ============================================================
  function filterLeads() {
    const f = ui('lf', { q: '', kode: 'semua', dari: '', sampai: '', produk: '', status: '', hal: 1 });
    const r = rentang(f.kode, f.dari, f.sampai);
    const q = f.q.trim().toLowerCase();
    const qd = q.replace(/\D/g, '');
    return {
      f, r, list: S.leads.filter((l) => {
        const t = tglLead(l);
        if (t < r.dari || t > r.sampai) return false;
        if (f.produk && l.produk_id !== f.produk) return false;
        if (f.status && l.status_followup !== f.status) return false;
        if (q) {
          const teks = (l.nama + ' ' + l.email + ' ' + l.profesi + ' ' + l.produk_nama).toLowerCase();
          if (teks.indexOf(q) === -1 && !(qd.length >= 3 && String(l.no_wa).indexOf(qd.replace(/^0/, '62')) > -1)) return false;
        }
        return true;
      })
    };
  }
  const LEADS_EXPORT_HEADER = ['ID', 'Waktu', 'Nama', 'Profesi', 'No WA', 'Email', 'Produk', 'Status Follow-up', 'Notif Email', 'Notif WA'];
  const barisLead = (l) => [l.id, tgl(l.waktu, 'lengkap'), l.nama, l.profesi, l.no_wa, l.email, l.produk_nama, l.status_followup, l.status_notif_email, l.status_notif_wa];

  PAGES.leads = {
    title: 'Kelola Leads',
    render(el) {
      const { f, list } = filterLeads();
      const sel = (S.ui.leadSel = S.ui.leadSel || new Set());
      Array.from(sel).forEach((id) => { if (!S.leads.find((l) => l.id === id)) sel.delete(id); });
      const per = 20;
      const pg = paginasi(list.length, f.hal, per);
      f.hal = pg.hal;
      const hal = list.slice((pg.hal - 1) * per, pg.hal * per);
      const produkOpsi = {};
      (S.konten.produk || []).forEach((p) => { produkOpsi[p.id] = p.nama; });
      S.leads.forEach((l) => { if (l.produk_id && !produkOpsi[l.produk_id]) produkOpsi[l.produk_id] = l.produk_nama || l.produk_id; });
      const semuaHalDipilih = hal.length && hal.every((l) => sel.has(l.id));
      const selectStatus = (l) => '<select class="sel-pill st-' + esc(l.status_followup) + '" data-fu="' + esc(l.id) + '" aria-label="Status follow-up ' + esc(l.nama) + '">' + S.statusFollowup.map((s) => '<option' + (s === l.status_followup ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>';
      const aktifFilter = f.q || f.kode !== 'semua' || f.produk || f.status;

      el.innerHTML = '<div class="page-sub"><p>Daftar calon pembeli dari form checkout landing page.</p><div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button class="btn btn-light btn-sm" type="button" id="lSync">' + IC('refresh', 'ic-sm') + 'Segarkan</button><a class="btn btn-primary btn-sm" href="#/export/leads">' + IC('download', 'ic-sm') + 'Export</a></div></div>' +
        '<section class="box has-m"><div class="toolbar">' +
        '<label class="input-icon"><span class="sr-only">Cari</span>' + IC('search') + '<input class="input" type="search" id="lQ" placeholder="Cari nama, WA, email…" value="' + esc(f.q) + '"></label>' +
        '<select class="select" id="lKode" aria-label="Rentang tanggal">' + [['semua', 'Semua waktu'], ['hari', 'Hari ini'], ['7', '7 hari terakhir'], ['30', '30 hari terakhir'], ['90', '90 hari terakhir'], ['custom', 'Pilih tanggal…']].map((x) => '<option value="' + x[0] + '"' + (f.kode === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>' +
        (f.kode === 'custom' ? '<input class="input" type="date" id="lDari" value="' + esc(f.dari) + '" aria-label="Dari" style="width:auto"><input class="input" type="date" id="lSampai" value="' + esc(f.sampai) + '" aria-label="Sampai" style="width:auto">' : '') +
        '<select class="select" id="lProd" aria-label="Filter produk"><option value="">Semua Produk</option>' + Object.keys(produkOpsi).map((id) => '<option value="' + esc(id) + '"' + (f.produk === id ? ' selected' : '') + '>' + esc(produkOpsi[id]) + '</option>').join('') + '</select>' +
        '<select class="select" id="lSt" aria-label="Status follow-up"><option value="">Semua Status</option>' + S.statusFollowup.map((s) => '<option' + (f.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select>' +
        (aktifFilter ? '<button class="btn btn-ghost btn-sm" type="button" id="lReset">' + IC('x', 'ic-sm') + 'Reset</button>' : '') + '</div>' +
        (!list.length ? kosong('inbox', S.leads.length ? 'Tidak ada leads yang cocok' : 'Belum ada leads', S.leads.length ? 'Ubah kata kunci atau filter.' : 'Leads akan masuk otomatis saat pengunjung mengisi form checkout.') :
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th class="w-check"><input type="checkbox" class="check" id="lAll" aria-label="Pilih semua di halaman ini"' + (semuaHalDipilih ? ' checked' : '') + '></th><th>Waktu</th><th>Nama & Profesi</th><th>Kontak</th><th>Produk</th><th>Follow-up</th><th>Notifikasi</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          hal.map((l) => '<tr class="' + (sel.has(l.id) ? 'sel' : '') + '"><td class="w-check"><input type="checkbox" class="check" data-sel="' + esc(l.id) + '"' + (sel.has(l.id) ? ' checked' : '') + ' aria-label="Pilih ' + esc(l.nama) + '"></td>' +
            '<td class="num" title="' + esc(tgl(l.waktu, 'lengkap')) + '">' + esc(tgl(l.waktu, 'pendek')) + '<div class="sub">' + esc(tgl(l.waktu, 'jam')) + '</div></td>' +
            '<td><span class="t-strong">' + esc(l.nama) + '</span><div class="sub">' + esc(l.profesi) + '</div></td>' +
            '<td><span class="num nowrap">' + esc(hpTampil(l.no_wa)) + '</span><div class="sub">' + esc(l.email) + '</div></td>' +
            '<td>' + esc(l.produk_nama) + '</td><td>' + selectStatus(l) + '</td>' +
            '<td><div style="display:flex;gap:4px;flex-wrap:wrap"><span title="Email">' + pillNotif(l.status_notif_email).replace('">', '">' + 'Email · ') + '</span><span title="WhatsApp">' + pillNotif(l.status_notif_wa).replace('">', '">' + 'WA · ') + '</span></div></td>' +
            '<td><div class="act"><a class="btn btn-wa btn-sm" href="' + esc(waLead(l)) + '" target="_blank" rel="noopener">' + IC('message', 'ic-sm') + 'Chat WA</a></div></td></tr>').join('') +
          '</tbody></table></div>' +
          '<div class="mlist">' + hal.map((l) => '<div class="mitem' + (sel.has(l.id) ? ' sel' : '') + '"><input type="checkbox" class="check" data-sel="' + esc(l.id) + '"' + (sel.has(l.id) ? ' checked' : '') + ' aria-label="Pilih ' + esc(l.nama) + '" style="margin-top:3px">' +
            '<div class="grow"><div class="row" style="justify-content:space-between"><span class="ttl">' + esc(l.nama) + '</span><span class="t-caption t-muted">' + esc(relatif(l.waktu)) + '</span></div>' +
            '<span class="t-caption t-muted">' + esc(l.profesi) + ' · ' + esc(l.produk_nama) + '</span><span class="t-caption">' + esc(hpTampil(l.no_wa)) + ' · ' + esc(l.email) + '</span>' +
            '<div class="row">' + selectStatus(l) + '<a class="btn btn-wa btn-sm" style="margin-left:auto" href="' + esc(waLead(l)) + '" target="_blank" rel="noopener">' + IC('message', 'ic-sm') + 'Chat WA</a></div></div></div>').join('') + '</div>' + pg.html) +
        '</section>' +
        (sel.size ? '<div class="bulk" role="region" aria-label="Aksi massal"><b>' + sel.size + ' leads dipilih' + (list.length > sel.size ? ' · <button type="button" id="bAll" style="color:var(--secondary);text-decoration:underline;font-weight:700">Pilih semua ' + list.length + ' hasil filter</button>' : '') + '</b>' +
          '<select class="select" id="bSt" aria-label="Ubah status"><option value="">Ubah status…</option>' + S.statusFollowup.map((s) => '<option>' + s + '</option>').join('') + '</select>' +
          '<button class="btn btn-yellow" type="button" id="bBlast">' + IC('send', 'ic-sm') + 'Kirim WA</button><button class="btn btn-light" type="button" id="bCsv">' + IC('download', 'ic-sm') + 'CSV</button><button class="btn btn-ghost" type="button" id="bBatal" style="color:#fff">Batal</button></div>' : '');

      const re = () => ADM.renderUlang();
      let tq = 0;
      const q = $('#lQ', el);
      q.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(() => { f.q = q.value; f.hal = 1; re(); const i = $('#lQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 220); });
      el.addEventListener('change', (e) => {
        const t = e.target;
        if (t.id === 'lKode') { f.kode = t.value; f.hal = 1; return re(); }
        if (t.id === 'lDari') { f.dari = t.value; f.hal = 1; return re(); }
        if (t.id === 'lSampai') { f.sampai = t.value; f.hal = 1; return re(); }
        if (t.id === 'lProd') { f.produk = t.value; f.hal = 1; return re(); }
        if (t.id === 'lSt') { f.status = t.value; f.hal = 1; return re(); }
        if (t.id === 'lAll') { hal.forEach((l) => (t.checked ? sel.add(l.id) : sel.delete(l.id))); return re(); }
        if (t.dataset.sel) { t.checked ? sel.add(t.dataset.sel) : sel.delete(t.dataset.sel); return re(); }
        if (t.dataset.fu) return ubahStatus([t.dataset.fu], t.value);
        if (t.id === 'bSt' && t.value) return ubahStatus(Array.from(sel), t.value, true);
      });
      el.addEventListener('click', (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.pg) { f.hal = +t.dataset.pg; re(); return w.scrollTo({ top: 0, behavior: 'smooth' }); }
        if (t.id === 'lReset') { Object.assign(f, { q: '', kode: 'semua', produk: '', status: '', hal: 1 }); return re(); }
        if (t.id === 'lSync') { t.classList.add('is-loading'); return ADM.sync().then(() => { re(); toast('Data leads diperbarui.', 'ok'); }); }
        if (t.id === 'bAll') { list.forEach((l) => sel.add(l.id)); return re(); }
        if (t.id === 'bBatal') { sel.clear(); return re(); }
        if (t.id === 'bCsv') { const pilih = S.leads.filter((l) => sel.has(l.id)); unduhBlob('leads_terpilih_' + ymd(new Date()) + '.csv', new Blob([csv(LEADS_EXPORT_HEADER, pilih.map(barisLead))], { type: 'text/csv;charset=utf-8' })); return toast(pilih.length + ' leads diekspor ke CSV.', 'ok'); }
        if (t.id === 'bBlast') return modalBlast(S.leads.filter((l) => sel.has(l.id)));
      });
    }
  };
  function ubahStatus(ids, status, massal) {
    const target = S.leads.filter((l) => ids.indexOf(l.id) > -1);
    const lama = target.map((l) => l.status_followup);
    kerja('leads.status', { ids, status }, {
      terapkan: () => { target.forEach((l) => { l.status_followup = status; }); if (massal) S.ui.leadSel.clear(); return () => { target.forEach((l, i) => { l.status_followup = lama[i]; }); }; },
      pesan: target.length + ' leads → "' + status + '".'
    });
  }
  function modalBlast(target) {
    const set = S.pengaturan || {};
    const tpl = S.ui.tplBlast || 'Halo {nama} 👋\nTerima kasih sudah tertarik dengan {produk}. Hari ini ada promo khusus untuk Anda dari {brand}. Balas pesan ini untuk info lengkapnya ya!';
    const unik = new Set(target.map((l) => hp62(l.no_wa)));
    const contoh = target[0] || {};
    const m = Modal.open('<h2 class="modal-title">Kirim WhatsApp Massal</h2>' +
      '<p class="t-muted t-body-sm" style="margin:6px 0 16px">' + unik.size + ' nomor unik akan menerima pesan. Dikirim bertahap ±' + esc(set.blast_batch || '10') + ' pesan/menit lewat Fonnte agar nomor aman dari blokir.</p>' +
      '<div class="field"><label class="label" for="bTpl">Isi pesan</label><textarea class="textarea" id="bTpl" maxlength="1500" style="min-height:140px">' + esc(tpl) + '</textarea>' +
      '<div class="chips-var">' + ['nama', 'produk', 'profesi', 'brand'].map((v) => '<button type="button" data-var="{' + v + '}">{' + v + '}</button>').join('') + '</div></div>' +
      '<p class="label" style="margin:16px 0 8px">Pratinjau untuk ' + esc(contoh.nama || '-') + '</p><div class="bubble" id="bPrev"></div>' +
      '<div class="modal-actions"><button class="btn btn-light" data-close>Batal</button><button class="btn btn-primary" id="bKirim">' + IC('send', 'ic-sm') + 'Kirim ke ' + unik.size + ' nomor</button></div>', { cls: 'modal-lg' });
    const ta = $('#bTpl', m.el);
    const prev = () => { $('#bPrev', m.el).textContent = isiTpl(ta.value, { nama: contoh.nama, produk: contoh.produk_nama, profesi: contoh.profesi, brand: brand() }); };
    prev();
    ta.addEventListener('input', prev);
    m.el.addEventListener('click', (e) => { const v = e.target.closest('[data-var]'); if (v) { sisip(ta, v.dataset.var); prev(); } });
    $('#bKirim', m.el).onclick = async (e) => {
      const b = e.currentTarget;
      b.classList.add('is-loading'); b.innerHTML = IC('loader', 'ic-sm spin') + 'Memasukkan ke antrean…';
      S.ui.tplBlast = ta.value;
      const r = await call('leads.blast', { ids: target.map((l) => l.id), pesan: ta.value });
      if (!r.success) { b.classList.remove('is-loading'); b.innerHTML = IC('send', 'ic-sm') + 'Kirim ulang'; return ADM.tanganiGagal(r); }
      m.close(); S.ui.leadSel.clear(); ADM.renderUlang();
      toast(r.message, 'ok');
    };
  }
  function sisip(ta, teks) {
    const a = ta.selectionStart || ta.value.length, b = ta.selectionEnd || ta.value.length;
    ta.value = ta.value.slice(0, a) + teks + ta.value.slice(b);
    ta.focus(); ta.setSelectionRange(a + teks.length, a + teks.length);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ============================================================
  //  EXPORT DATA
  // ============================================================
  const SUMBER_EXPORT = {
    leads: { l: 'Leads', tgl: true, data: () => { const fl = S.ui.expPakaiFilter ? filterLeads().list : S.leads; return { h: LEADS_EXPORT_HEADER, rows: fl, map: barisLead, t: (l) => tglLead(l) }; } },
    produk: { l: 'Produk', data: () => ({ h: ['ID', 'Nama', 'Tipe', 'Harga', 'Harga Coret', 'Link Beli', 'Status', 'Urutan', 'Gambar'], rows: S.konten.produk.slice().sort(urut), map: (o) => [o.id, o.nama, o.tipe, o.harga, o.harga_coret, o.link_beli, o.status, o.urutan, o.gambar_url] }) },
    hasil: { l: 'Hasil Kelas', data: () => ({ h: ['ID', 'Judul', 'Nama Member', 'Ringkasan', 'Tanggal', 'Status'], rows: S.konten.hasil, map: (o) => [o.id, o.judul, o.nama_member, o.ringkasan, o.tanggal, o.status] }) },
    testimoni: { l: 'Testimoni', data: () => ({ h: ['ID', 'Nama', 'Peran', 'Rating', 'Isi', 'Status'], rows: S.konten.testimoni, map: (o) => [o.id, o.nama, o.peran, o.rating, o.isi, o.status] }) },
    kunjungan: { l: 'Kunjungan', tgl: true, data: () => ({ h: ['Tanggal', 'Jumlah Kunjungan', 'Sumber'], rows: S.kunjungan, map: (k) => [k[0], k[1], k[2]], t: (k) => k[0] }) },
    log: { l: 'Log Aktivitas', tgl: true, data: () => ({ h: ['Waktu', 'Pengguna', 'Aksi', 'Target'], rows: S.log, map: (x) => [tgl(x[0], 'lengkap'), x[1], x[2], x[3]], t: (x) => ymd(x[0]) }) }
  };
  PAGES.export = {
    title: 'Export Data',
    render(el, p) {
      const st = ui('exp', { jenis: 'leads', kode: 'semua', dari: '', sampai: '', fmt: 'csv' });
      if (p[0] && SUMBER_EXPORT[p[0]]) { st.jenis = p[0]; if (p[0] === 'leads') S.ui.expPakaiFilter = true; history.replaceState(null, '', '#/export'); }
      const lf = S.ui.lf;
      const leadsBerfilter = lf && (lf.q || lf.kode !== 'semua' || lf.produk || lf.status);
      if (S.ui.expPakaiFilter === undefined) S.ui.expPakaiFilter = !!leadsBerfilter;
      const src = SUMBER_EXPORT[st.jenis];
      const dt = src.data();
      const r = rentang(st.kode, st.dari, st.sampai);
      const pakaiTgl = src.tgl && !(st.jenis === 'leads' && S.ui.expPakaiFilter);
      const rows = pakaiTgl && dt.t ? dt.rows.filter((x) => { const t = dt.t(x); return t >= r.dari && t <= r.sampai; }) : dt.rows;
      el.innerHTML = '<div class="page-sub"><p>Unduh data ke CSV (Google Sheets/Excel) atau XLSX.</p></div>' +
        '<section class="box fcard" style="max-width:640px">' +
        '<div class="field"><label class="label" for="eJenis">Data</label><select class="select" id="eJenis">' + Object.keys(SUMBER_EXPORT).map((k) => '<option value="' + k + '"' + (k === st.jenis ? ' selected' : '') + '>' + SUMBER_EXPORT[k].l + '</option>').join('') + '</select></div>' +
        (st.jenis === 'leads' ? '<label class="set-row" style="padding:0;border:0;cursor:pointer"><span class="tx"><b>Pakai filter aktif dari halaman Leads</b><span>' + (leadsBerfilter ? 'Filter: ' + esc([lf.q && '“' + lf.q + '”', lf.kode !== 'semua' && lf.kode, lf.produk && 'produk', lf.status].filter(Boolean).join(', ')) : 'Belum ada filter aktif.') + '</span></span><span class="switch"><input type="checkbox" id="eFilter"' + (S.ui.expPakaiFilter ? ' checked' : '') + '><span class="track"></span></span></label>' : '') +
        (pakaiTgl ? '<div class="field"><label class="label" for="eKode">Rentang tanggal</label><div class="range-custom"><select class="select" id="eKode" style="width:auto">' + [['semua', 'Semua waktu'], ['7', '7 hari terakhir'], ['30', '30 hari terakhir'], ['90', '90 hari terakhir'], ['custom', 'Pilih tanggal…']].map((x) => '<option value="' + x[0] + '"' + (st.kode === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>' +
          (st.kode === 'custom' ? '<input class="input" type="date" id="eDari" value="' + esc(st.dari) + '" aria-label="Dari"><input class="input" type="date" id="eSampai" value="' + esc(st.sampai) + '" aria-label="Sampai">' : '') + '</div></div>' : '') +
        '<div><span class="label" style="display:block;margin-bottom:8px">Format</span><div class="fmt">' +
        '<label><input type="radio" name="fmt" value="csv"' + (st.fmt === 'csv' ? ' checked' : '') + '><span class="fi">' + IC('file') + '</span><span><b style="display:block">CSV</b><span class="t-caption t-muted">Cepat, dibuat di browser</span></span></label>' +
        '<label><input type="radio" name="fmt" value="xlsx"' + (st.fmt === 'xlsx' ? ' checked' : '') + '><span class="fi">' + IC('sheet') + '</span><span><b style="display:block">XLSX</b><span class="t-caption t-muted">Cocok untuk Excel</span></span></label></div></div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><span class="sum-chip">' + IC('database', 'ic-sm') + angka(rows.length) + ' baris siap diunduh</span>' +
        '<button class="btn btn-primary" type="button" id="eGo"' + (rows.length ? '' : ' disabled') + '>' + IC('download', 'ic-sm') + 'Unduh</button></div></section>';
      el.addEventListener('change', (e) => {
        const t = e.target;
        if (t.id === 'eJenis') st.jenis = t.value;
        else if (t.id === 'eKode') st.kode = t.value;
        else if (t.id === 'eDari') st.dari = t.value;
        else if (t.id === 'eSampai') st.sampai = t.value;
        else if (t.id === 'eFilter') S.ui.expPakaiFilter = t.checked;
        else if (t.name === 'fmt') { st.fmt = t.value; return; }
        ADM.renderUlang();
      });
      $('#eGo', el).onclick = async (e) => {
        const nama = src.l.replace(/\s+/g, '_') + '_' + ymd(new Date());
        const data = rows.map(dt.map);
        if (st.fmt === 'csv') { unduhBlob(nama + '.csv', new Blob([csv(dt.h, data)], { type: 'text/csv;charset=utf-8' })); return toast(rows.length + ' baris diekspor ke CSV.', 'ok'); }
        const b = e.currentTarget;
        b.classList.add('is-loading'); b.innerHTML = IC('loader', 'ic-sm spin') + 'Membuat XLSX…';
        const r2 = await call('export.xlsx', { judul: src.l, header: dt.h, rows: data }, { timeout: 90000 });
        b.classList.remove('is-loading'); b.innerHTML = IC('download', 'ic-sm') + 'Unduh';
        if (!r2.success) return ADM.tanganiGagal(r2);
        const bin = atob(r2.data.base64), u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        unduhBlob(r2.data.nama || nama + '.xlsx', new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
        toast(rows.length + ' baris diekspor ke XLSX.', 'ok');
      };
    }
  };

  // ============================================================
  //  LOG AKTIVITAS
  // ============================================================
  PAGES.log = {
    title: 'Log Aktivitas',
    render(el) {
      const f = ui('logf', { q: '', user: '', kode: 'semua', hal: 1 });
      const r = rentang(f.kode);
      const q = f.q.toLowerCase();
      const list = S.log.filter((x) => {
        const t = ymd(x[0]);
        if (t < r.dari || t > r.sampai) return false;
        if (f.user && x[1] !== f.user) return false;
        if (q && (x[2] + ' ' + x[3]).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      const users = Array.from(new Set(S.log.map((x) => x[1]))).sort();
      const per = 25, pg = paginasi(list.length, f.hal, per);
      f.hal = pg.hal;
      el.innerHTML = '<div class="page-sub"><p>Riwayat perubahan data penting: siapa, kapan, dan apa. Menampilkan 400 entri terakhir.</p></div>' +
        '<section class="box has-m"><div class="toolbar"><label class="input-icon"><span class="sr-only">Cari</span>' + IC('search') + '<input class="input" type="search" id="gQ" placeholder="Cari aksi atau target…" value="' + esc(f.q) + '"></label>' +
        '<select class="select" id="gU" aria-label="Pengguna"><option value="">Semua pengguna</option>' + users.map((u) => '<option' + (u === f.user ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select>' +
        '<select class="select" id="gK" aria-label="Rentang">' + [['semua', 'Semua waktu'], ['hari', 'Hari ini'], ['7', '7 hari'], ['30', '30 hari']].map((x) => '<option value="' + x[0] + '"' + (f.kode === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></div>' +
        (!list.length ? kosong('history', 'Belum ada aktivitas', 'Perubahan data akan tercatat otomatis.') :
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Target</th></tr></thead><tbody>' +
          list.slice((pg.hal - 1) * per, pg.hal * per).map((x) => '<tr><td class="num" style="white-space:nowrap">' + esc(tgl(x[0], 'lengkap')) + '</td><td><span style="display:inline-flex;align-items:center;gap:8px"><span class="av-circle" style="width:28px;height:28px;font-size:11px">' + esc(ADM.inisial(x[1])) + '</span>' + esc(x[1]) + '</span></td><td><span class="pill pill-cream">' + esc(x[2]) + '</span></td><td>' + esc(x[3]) + '</td></tr>').join('') + '</tbody></table></div>' +
          '<div class="mlist">' + list.slice((pg.hal - 1) * per, pg.hal * per).map((x) => '<div class="mitem"><span class="av-circle" style="width:32px;height:32px;font-size:11px">' + esc(ADM.inisial(x[1])) + '</span><div class="grow"><span class="ttl" style="font-size:14px">' + esc(x[2]) + '</span><span class="t-caption">' + esc(x[3]) + '</span><span class="t-caption t-muted">' + esc(x[1]) + ' · ' + esc(tgl(x[0], 'lengkap')) + '</span></div></div>').join('') + '</div>' + pg.html) + '</section>';
      let tq = 0;
      $('#gQ', el).addEventListener('input', (e) => { clearTimeout(tq); tq = setTimeout(() => { f.q = e.target.value; f.hal = 1; ADM.renderUlang(); const i = $('#gQ'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 220); });
      el.addEventListener('change', (e) => { if (e.target.id === 'gU') f.user = e.target.value; if (e.target.id === 'gK') f.kode = e.target.value; f.hal = 1; ADM.renderUlang(); });
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-pg]'); if (b) { f.hal = +b.dataset.pg; ADM.renderUlang(); } });
    }
  };

  // ============================================================
  //  PENGATURAN (Superadmin)
  // ============================================================
  const TABS_SET = [['brand', 'Brand & Konten'], ['kontak', 'Kontak'], ['notif', 'Notifikasi & Template'], ['integrasi', 'Integrasi & Keamanan'], ['dummy', 'Data Dummy'], ['migrasi', 'Migrasi']];
  function fld(k, label, o) {
    o = o || {};
    const v = (S.pengaturan || {})[k] || '';
    const id = 's_' + k;
    const inp = o.ta ? '<textarea class="textarea" id="' + id + '" name="' + k + '" maxlength="' + (o.max || 2000) + '"' + (o.rows ? ' style="min-height:' + o.rows * 24 + 'px"' : '') + '>' + esc(v) + '</textarea>'
      : '<input class="input" id="' + id + '" name="' + k + '" type="' + (o.type || 'text') + '" value="' + esc(v) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + '>';
    return '<div class="field"><label class="label" for="' + id + '">' + esc(label) + '</label>' + inp + (o.help ? '<span class="helper">' + o.help + '</span>' : '') + (o.vars ? '<div class="chips-var" data-for="' + id + '">' + o.vars.map((x) => '<button type="button" data-var="{' + x + '}">{' + x + '}</button>').join('') + '</div>' : '') + '</div>';
  }
  const VARS = ['nama', 'produk', 'harga', 'link', 'brand', 'profesi', 'no_wa', 'email', 'wa_admin', 'waktu'];
  const contohVar = () => ({ nama: 'Nadia Pramesti', produk: 'Template Notion Bisnis', harga: 'Rp 149.000', link: 'https://contoh.id/bayar', brand: brand(), profesi: 'Pemilik UMKM', no_wa: '6281234567890', email: 'nadia@contoh.com', wa_admin: (S.pengaturan || {}).wa_admin || '', waktu: tgl(new Date(), 'lengkap') });

  PAGES.pengaturan = {
    title: 'Pengaturan', sup: true,
    render(el, p) {
      const tab = TABS_SET.some((t) => t[0] === p[0]) ? p[0] : ui('setTab', 'brand');
      S.ui.setTab = tab;
      Router.editing = ['brand', 'kontak', 'notif', 'integrasi'].indexOf(tab) > -1;
      const s = S.pengaturan || {};
      const rh = S.rahasia || {};
      const on = (k) => s[k] === 'ya';
      let isi = '';
      if (tab === 'brand') {
        isi = '<div class="form-grid"><section class="box fcard"><h2>Identitas Brand</h2>' + fld('nama_brand', 'Nama Brand', { max: 60 }) + fld('tagline', 'Tagline (label kecil di hero)', { max: 80 }) + fld('meta_deskripsi', 'Deskripsi SEO & footer', { ta: 1, max: 300, rows: 3 }) +
          '<h2 style="margin-top:8px">Bagian Tentang</h2>' + fld('tentang_judul', 'Judul', { max: 80 }) + fld('tentang_teks', 'Teks', { ta: 1, max: 1000 }) +
          '<div class="frow">' + fld('stat1_angka', 'Angka statistik 1', { max: 20 }) + fld('stat1_label', 'Label statistik 1', { max: 60 }) + '</div><div class="frow">' + fld('stat2_angka', 'Angka statistik 2', { max: 20 }) + fld('stat2_label', 'Label statistik 2', { max: 60 }) + '</div>' +
          '<h2 style="margin-top:8px">Banner CTA</h2>' + fld('cta_judul', 'Judul CTA', { max: 120 }) + fld('cta_teks', 'Teks CTA', { ta: 1, max: 400, rows: 3 }) + '</section>' +
          '<div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>Logo</h2>' + uploader('logo_url', s.logo_url, { jenis: 'logo', kotak: true }) + '</section>' +
          '<section class="box fcard"><h2>Gambar Bagian Tentang</h2>' + uploader('tentang_gambar_url', s.tentang_gambar_url, { jenis: 'tentang' }) + '</section>' +
          '<section class="box fcard"><h2>Gambar Banner CTA</h2>' + uploader('cta_gambar_url', s.cta_gambar_url, { jenis: 'cta' }) + '</section></div></div>';
      } else if (tab === 'kontak') {
        isi = '<section class="box fcard" style="max-width:760px"><h2>Kontak Admin</h2><div class="frow">' + fld('wa_admin', 'No. WhatsApp Admin', { type: 'tel', ph: '6281234567890', help: 'Dipakai tombol WhatsApp & notifikasi admin.' }) + fld('email_admin', 'Email Admin', { type: 'email', help: 'Menerima notifikasi leads baru.' }) + '</div>' +
          fld('alamat', 'Alamat / Kota', { max: 160 }) + '<div class="frow">' + fld('instagram_url', 'URL Instagram', { type: 'url', ph: 'https://instagram.com/…' }) + fld('youtube_url', 'URL YouTube', { type: 'url', ph: 'https://youtube.com/@…' }) + '</div>' +
          fld('tpl_wa_kontak', 'Pesan awal tombol “Hubungi Admin”', { ta: 1, max: 500, rows: 3, vars: ['brand', 'produk'], help: '{produk} otomatis berisi nama produk yang terakhir dilihat pengunjung.' }) + '</section>';
      } else if (tab === 'notif') {
        const ant = S.antrian || {};
        isi = '<div class="form-grid"><div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>Saklar Notifikasi</h2><div>' +
          [['notif_email_pembeli', 'Email ke pembeli', 'Konfirmasi + tautan pembayaran setelah checkout.'], ['notif_wa_pembeli', 'WhatsApp ke pembeli', 'Butuh token Fonnte (tab Integrasi).'], ['notif_admin', 'Notifikasi ke admin', 'Email & WA ke kontak admin setiap ada leads baru.']].map((x) => '<div class="set-row"><div class="tx"><b>' + x[1] + '</b><span>' + x[2] + '</span></div><label class="switch"><input type="checkbox" name="' + x[0] + '"' + (on(x[0]) ? ' checked' : '') + '><span class="track"></span><span class="sr-only">' + x[1] + '</span></label></div>').join('') +
          '</div></section><section class="box fcard"><h2>Template Pesan</h2>' +
          fld('tpl_wa_pembeli', 'WhatsApp ke pembeli', { ta: 1, max: 1500, vars: VARS }) + '<div class="bubble" data-prev="tpl_wa_pembeli"></div>' +
          fld('tpl_email_subjek', 'Subjek email pembeli', { max: 200, vars: ['nama', 'produk', 'brand'] }) + fld('tpl_email_pembeli', 'Isi email pembeli', { ta: 1, max: 2000, vars: VARS }) +
          '<div class="mail-prev"><div class="h" data-prev="tpl_email_subjek"></div><div class="b" data-prev="tpl_email_pembeli"></div></div>' +
          fld('tpl_admin', 'Notifikasi ke admin', { ta: 1, max: 1500, vars: VARS }) + '<div class="bubble" data-prev="tpl_admin"></div></section></div>' +
          '<div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>Kuota & Antrean</h2>' +
          '<div class="quota"><span class="t-label-md">Sisa kuota email hari ini</span><b class="t-h2 num">' + (S.kuotaEmail != null ? angka(S.kuotaEmail) : '—') + '</b><span class="helper">Akun Gmail biasa ±100 email/hari. Bila habis, notifikasi ditandai Gagal.</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><span class="pill pill-warn">Antre ' + angka(ant.antri || 0) + '</span><span class="pill pill-ok">Terkirim ' + angka(ant.terkirim || 0) + '</span><span class="pill pill-err">Gagal ' + angka(ant.gagal || 0) + '</span></div>' +
          '<button type="button" class="btn btn-light btn-sm" id="nProses">' + IC('refresh', 'ic-sm') + 'Proses antrean sekarang</button></section>' +
          '<section class="box fcard"><h2>Uji Kirim</h2><p class="helper" style="margin-top:-8px">Kirim pesan uji ke kontak admin.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-light btn-sm" data-uji="EMAIL">' + IC('mail', 'ic-sm') + 'Uji Email</button><button type="button" class="btn btn-light btn-sm" data-uji="WA">' + IC('message', 'ic-sm') + 'Uji WhatsApp</button></div></section>' +
          '<section class="box fcard"><h2>Blast WhatsApp</h2><div class="frow">' + fld('blast_batch', 'Pesan per menit', { type: 'number', help: '1–50 (disarankan 10)' }) + fld('blast_jeda', 'Jeda antar pesan (detik)', { type: 'number', help: '2–30, diacak ±40%' }) + '</div></section></div></div>';
      } else if (tab === 'integrasi') {
        const ft = rh.FONNTE_TOKEN || {}, gc = rh.GOOGLE_CLIENT_ID || {};
        isi = '<div class="form-grid"><div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>WhatsApp Gateway (Fonnte)</h2>' +
          '<div class="set-row" style="padding:0;border:0"><div class="tx"><b>Token saat ini</b><span>' + (ft.ada ? 'Tersimpan aman di Script Properties: <span class="secret">' + esc(ft.samaran) + '</span>' : 'Belum diisi — notifikasi WhatsApp tidak aktif.') + '</span></div>' + (ft.ada ? '<button type="button" class="btn btn-sm btn-danger-outline" id="hapusToken">Hapus</button>' : '') + '</div>' +
          '<div class="field"><label class="label" for="rFonnte">' + (ft.ada ? 'Ganti token' : 'Token Fonnte') + '</label><input class="input" id="rFonnte" type="password" autocomplete="off" placeholder="' + (ft.ada ? 'Kosongkan bila tidak diganti' : 'Tempel token dari dashboard fonnte.com') + '"><span class="helper">Token tidak pernah dikirim balik ke browser dan tidak disimpan di Google Sheets.</span></div></section>' +
          '<section class="box fcard"><h2>Login Google</h2><div class="field"><label class="label" for="rClient">Google OAuth Client ID</label><input class="input" id="rClient" value="' + esc(gc.nilai || '') + '" placeholder="xxxxxxxx.apps.googleusercontent.com"><span class="helper">Buat di Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web). Tambahkan alamat GitHub Pages Anda di <b>Authorized JavaScript origins</b>.</span></div></section></div>' +
          '<div style="display:flex;flex-direction:column;gap:20px"><section class="box fcard"><h2>Keamanan</h2><ul style="display:flex;flex-direction:column;gap:10px;font-size:14px">' +
          ['Peran diperiksa di server pada setiap aksi.', 'Sesi login berlaku 12 jam (token HMAC).', 'Sandi akses darurat di-hash + salt; terkunci 15 menit setelah 5x salah.', 'Untuk reset sandi darurat: jalankan resetAksesDarurat() di editor Apps Script.', 'Untuk mengakhiri semua sesi: jalankan rotasiSecretSesi().'].map((x) => '<li style="display:flex;gap:8px">' + IC('shield-check', 'ic-sm" style="color:var(--tertiary);margin-top:2px') + '<span>' + x + '</span></li>').join('') + '</ul></section>' +
          (S.spreadsheetUrl ? '<section class="box fcard"><h2>Database</h2><a class="btn btn-light" href="' + esc(S.spreadsheetUrl) + '" target="_blank" rel="noopener">' + IC('sheet', 'ic-sm') + 'Buka Google Sheets</a></section>' : '') + '</div></div>';
      } else if (tab === 'dummy') {
        isi = '<div class="grid-2" style="grid-template-columns:1fr 1fr"><section class="box fcard"><h2>Isi Data Dummy</h2><p class="t-muted t-body-sm">Mengisi 3 slide hero, 3 produk, 3 hasil kelas, 3 testimoni, 1 kelas + 4 modul, contoh leads & kunjungan. Data dummy lama diganti; data asli tidak tersentuh.</p><button class="btn btn-outline" type="button" id="dIsi">' + IC('wand', 'ic-sm') + 'Isi Data Dummy</button></section>' +
          '<section class="box fcard"><h2>Hapus Data Dummy</h2><p class="t-muted t-body-sm">Membersihkan semua baris berawalan <span class="secret">DMY-</span>, kunjungan contoh, dan gambar dummy di Drive. Lakukan sebelum go-live.</p><button class="btn btn-danger-outline" type="button" id="dHapus">' + IC('alert-triangle', 'ic-sm') + 'Hapus Data Dummy</button></section></div>';
      } else if (tab === 'migrasi') {
        const lap = S.ui.migrasi;
        isi = '<section class="box fcard" style="max-width:860px"><h2>Impor dari Spreadsheet Lama</h2>' +
          '<p class="t-muted t-body-sm">Spreadsheet lama hanya <b>dibaca</b>. Kolom dicocokkan berdasarkan nama header, impor aman diulang (tidak menggandakan data), dan keputusan di aplikasi baru (role, status follow-up yang sudah diproses) tidak ditimpa. Jalankan <b>Pindai</b> dulu untuk melihat simulasi.</p>' +
          '<div class="field"><label class="label" for="mSrc">ID atau URL spreadsheet lama</label><input class="input" id="mSrc" placeholder="https://docs.google.com/spreadsheets/d/…" value="' + esc(S.ui.migrasiSrc || '') + '"><span class="helper">Harus berada di akun Google yang sama dengan pemilik Apps Script.</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-light" type="button" id="mPindai">' + IC('search', 'ic-sm') + 'Pindai (simulasi)</button><button class="btn btn-primary" type="button" id="mImpor"' + (lap && lap.mode === 'PINDAI' ? '' : ' disabled') + '>' + IC('database', 'ic-sm') + 'Impor Sekarang</button></div>' +
          (lap ? '<div style="overflow:auto"><p class="t-label-md" style="margin:8px 0">Hasil ' + esc(lap.mode) + ' — ' + esc(lap.sumber) + ' (' + lap.detik + ' dtk)</p><table class="report"><thead><tr><th>Sheet</th><th>Baris sumber</th><th>Tambah</th><th>Ubah</th><th>Lewati</th><th>Catatan</th></tr></thead><tbody>' +
            lap.laporan.map((x) => '<tr><td><b>' + esc(x.sheet) + '</b></td><td>' + (x.sumber ?? '-') + '</td><td>' + (x.tambah ?? '-') + '</td><td>' + (x.ubah ?? '-') + '</td><td>' + (x.lewati ?? '-') + '</td><td>' + esc(x.catatan || '') + '</td></tr>').join('') + '</tbody></table></div>' : '') + '</section>';
      }
      const bisaSimpan = ['brand', 'kontak', 'notif', 'integrasi'].indexOf(tab) > -1;
      el.innerHTML = '<div class="tabs" role="tablist">' + TABS_SET.map((t) => '<button type="button" role="tab" data-stab="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</button>').join('') + '</div>' +
        '<form id="fSet" novalidate style="display:flex;flex-direction:column;gap:20px">' + isi +
        (bisaSimpan ? '<div class="actbar"><span class="hint">Perubahan brand & kontak langsung tampil di landing page.</span><button class="btn btn-primary" type="submit" id="sSimpan">' + IC('check', 'ic-sm') + 'Simpan Pengaturan</button></div>' : '') + '</form>';

      const form = $('#fSet', el);
      pasangUploader(form);
      const prevAll = () => { const v = contohVar(); $$('[data-prev]', form).forEach((p2) => { const ta = form.querySelector('[name="' + p2.dataset.prev + '"]'); if (ta) p2.textContent = isiTpl(ta.value, v); }); };
      prevAll();
      form.addEventListener('input', prevAll);
      el.addEventListener('click', async (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.stab) return Router.go('pengaturan/' + t.dataset.stab);
        if (t.dataset.var) { const ta = $('#' + t.closest('[data-for]').dataset.for, form); return sisip(ta, t.dataset.var); }
        if (t.dataset.uji) {
          t.classList.add('is-loading');
          const r = await call('notif.uji', { kanal: t.dataset.uji });
          t.classList.remove('is-loading');
          if (!r.success) return ADM.tanganiGagal(r);
          if (r.data && r.data.kuotaEmail != null) S.kuotaEmail = r.data.kuotaEmail;
          return toast(r.message, 'ok');
        }
        if (t.id === 'nProses') { t.classList.add('is-loading'); const r = await call('notif.proses', {}); t.classList.remove('is-loading'); if (!r.success) return ADM.tanganiGagal(r); toast('Antrean diproses: ' + (r.data.terkirim || 0) + ' terkirim, ' + (r.data.gagal || 0) + ' gagal.', 'ok'); return ADM.sync(); }
        if (t.id === 'hapusToken') {
          if (!(await Modal.confirm({ judul: 'Hapus token Fonnte?', pesan: 'Notifikasi WhatsApp akan berhenti sampai token baru diisi.', ok: 'Hapus token', bahaya: true }))) return;
          return simpanSet({}, { FONNTE_TOKEN: '__HAPUS__' });
        }
        if (t.id === 'dIsi' || t.id === 'dHapus') {
          const isi2 = t.id === 'dIsi';
          if (!(await Modal.confirm(isi2 ? { judul: 'Isi data dummy?', pesan: 'Data contoh akan ditambahkan (dummy lama diganti). Data asli tidak tersentuh.', ok: 'Isi data' } : { judul: 'Hapus semua data dummy?', pesan: 'Semua baris DMY-, kunjungan contoh, dan gambar dummy akan dihapus. Tidak dapat dibatalkan.', ok: 'Hapus dummy', bahaya: true }))) return;
          t.classList.add('is-loading'); t.innerHTML = IC('loader', 'ic-sm spin') + 'Memproses… (bisa ±30 detik)';
          const r = await call(isi2 ? 'dummy.isi' : 'dummy.hapus', {}, { timeout: 300000 });
          if (!r.success) { ADM.renderUlang(); return ADM.tanganiGagal(r); }
          toast(r.message, 'ok');
          await ADM.sync({ kunjungan: true });
          return ADM.renderUlang();
        }
        if (t.id === 'mPindai' || t.id === 'mImpor') {
          const src = $('#mSrc', form).value.trim();
          S.ui.migrasiSrc = src;
          if (!src) return toast('Isi ID atau URL spreadsheet lama.', 'err');
          const impor = t.id === 'mImpor';
          if (impor && !(await Modal.confirm({ judul: 'Impor data sekarang?', pesan: 'Data dari spreadsheet lama akan ditambahkan/diperbarui sesuai hasil pindai. Aman diulang.', ok: 'Impor' }))) return;
          t.classList.add('is-loading'); t.innerHTML = IC('loader', 'ic-sm spin') + (impor ? 'Mengimpor…' : 'Memindai…');
          const r = await call(impor ? 'migrasi.impor' : 'migrasi.pindai', { sumber: src }, { timeout: 330000 });
          if (!r.success) { ADM.renderUlang(); return ADM.tanganiGagal(r); }
          S.ui.migrasi = r.data;
          if (impor) { toast('Migrasi selesai.', 'ok'); await ADM.sync({ kunjungan: true }); }
          return ADM.renderUlang();
        }
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const p2 = {};
        $$('[name]', form).forEach((x) => {
          if (x.type === 'file' || !x.name) return;
          p2[x.name] = x.type === 'checkbox' ? (x.checked ? 'ya' : 'tidak') : String(fd.get(x.name) || '').trim();
        });
        const rh2 = {};
        if (tab === 'integrasi') { rh2.FONNTE_TOKEN = $('#rFonnte', form).value.trim(); rh2.GOOGLE_CLIENT_ID = $('#rClient', form).value.trim(); }
        simpanSet(p2, rh2);
      });
      async function simpanSet(p2, rh2) {
        const b = $('#sSimpan', el);
        if (b) { b.classList.add('is-loading'); b.innerHTML = IC('loader', 'ic-sm spin') + 'Menyimpan…'; }
        ADM.setPending(1);
        const r = await call('pengaturan.simpan', { pengaturan: p2, rahasia: rh2 });
        ADM.setPending(-1);
        if (b) { b.classList.remove('is-loading'); b.innerHTML = IC('check', 'ic-sm') + 'Simpan Pengaturan'; }
        if (!r.success) return ADM.tanganiGagal(r);
        if (r.data) { Object.assign(S, { pengaturan: r.data.pengaturan, rahasia: r.data.rahasia, kuotaEmail: r.data.kuotaEmail }); ADM.simpanCache(); }
        toast(r.message || 'Pengaturan tersimpan.', 'ok');
        ADM.renderUlang();
        ADM.sync();
      }
    }
  };

  // ============================================================
  //  ROLE PENGGUNA (Superadmin)
  // ============================================================
  PAGES.pengguna = {
    title: 'Role Pengguna', sup: true,
    render(el) {
      const me = S.me || {};
      const list = (S.pengguna || []).slice().sort((a, b) => (a.role === b.role ? a.email.localeCompare(b.email) : a.role === 'superadmin' ? -1 : 1));
      el.innerHTML = '<div class="page-sub"><p>Hanya email terdaftar & aktif yang bisa masuk dashboard dengan Login Google.</p><button class="btn btn-primary" type="button" id="uAdd">' + IC('user-plus', 'ic-sm') + 'Tambah Pengguna</button></div>' +
        '<section class="box has-m">' + (!list.length ? kosong('users', 'Belum ada pengguna', '') :
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pengguna</th><th>Role</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          list.map((u) => {
            const saya = u.email === me.email;
            return '<tr><td><span style="display:flex;align-items:center;gap:12px"><span class="av-circle">' + esc(ADM.inisial(u.nama || u.email)) + '</span><span><span class="t-strong">' + esc(u.nama || '-') + (saya ? ' <span class="pill pill-cream">Anda</span>' : '') + '</span><div class="sub">' + esc(u.email) + '</div></span></span></td>' +
              '<td><span class="rpill ' + u.role + '">' + (u.role === 'superadmin' ? 'Superadmin' : 'Admin') + '</span></td>' +
              '<td><label class="switch"' + (saya ? ' title="Tidak dapat menonaktifkan akun sendiri"' : '') + '><input type="checkbox" data-uaktif="' + esc(u.email) + '"' + (u.status === 'aktif' ? ' checked' : '') + (saya ? ' disabled' : '') + '><span class="track"></span><span class="t-caption">' + (u.status === 'aktif' ? 'Aktif' : 'Nonaktif') + '</span></label></td>' +
              '<td><div class="act"><button class="btn btn-sm btn-light" type="button" data-uedit="' + esc(u.email) + '"' + (saya ? ' disabled title="Tidak dapat mengubah peran sendiri"' : '') + '>' + IC('pencil', 'ic-sm') + 'Ubah role</button></div></td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<div class="mlist">' + list.map((u) => {
            const saya = u.email === me.email;
            return '<div class="mitem"><span class="av-circle">' + esc(ADM.inisial(u.nama || u.email)) + '</span><div class="grow"><span class="ttl">' + esc(u.nama || '-') + (saya ? ' (Anda)' : '') + '</span><span class="t-caption t-muted">' + esc(u.email) + '</span>' +
              '<div class="row"><span class="rpill ' + u.role + '">' + (u.role === 'superadmin' ? 'Superadmin' : 'Admin') + '</span><label class="switch"><input type="checkbox" data-uaktif="' + esc(u.email) + '"' + (u.status === 'aktif' ? ' checked' : '') + (saya ? ' disabled' : '') + '><span class="track"></span></label>' +
              (saya ? '' : '<button class="btn btn-sm btn-light" style="margin-left:auto" type="button" data-uedit="' + esc(u.email) + '">Ubah</button>') + '</div></div></div>';
          }).join('') + '</div>') + '</section>' +
        '<p class="helper">Superadmin tidak dapat menurunkan perannya sendiri atau menonaktifkan dirinya. Akun yang dinonaktifkan langsung kehilangan akses.</p>';
      $('#uAdd', el).onclick = () => modalPengguna(null);
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-uedit]'); if (b) modalPengguna(S.pengguna.find((u) => u.email === b.dataset.uedit)); });
      el.addEventListener('change', (e) => {
        const t = e.target.closest('[data-uaktif]');
        if (!t) return;
        const u = S.pengguna.find((x) => x.email === t.dataset.uaktif);
        const lama = u.status, baru = t.checked ? 'aktif' : 'nonaktif';
        kerja('pengguna.simpan', { email: u.email, nama: u.nama, role: u.role, status: baru }, {
          terapkan: () => { u.status = baru; return () => { u.status = lama; }; },
          sukses: (data) => { S.pengguna = data; },
          pesan: u.email + (baru === 'aktif' ? ' diaktifkan.' : ' dinonaktifkan.')
        });
      });
    }
  };
  function modalPengguna(u) {
    const baru = !u;
    const m = Modal.open('<h2 class="modal-title">' + (baru ? 'Tambah Pengguna' : 'Ubah Role') + '</h2>' +
      '<form id="fUser" novalidate style="display:flex;flex-direction:column;gap:16px;margin-top:18px">' +
      '<div class="field" data-f="email"><label class="label" for="uEmail">Email Google</label><input class="input" id="uEmail" name="email" type="email" value="' + esc(u ? u.email : '') + '"' + (baru ? '' : ' readonly') + ' placeholder="nama@gmail.com"><span class="field-error">' + IC('alert-circle', 'ic-sm') + '<span>Email tidak valid.</span></span></div>' +
      '<div class="field"><label class="label" for="uNama">Nama</label><input class="input" id="uNama" name="nama" maxlength="80" value="' + esc(u ? u.nama : '') + '"></div>' +
      '<div class="field"><label class="label" for="uRole">Role</label><select class="select" id="uRole" name="role"><option value="admin"' + (u && u.role === 'admin' ? ' selected' : '') + '>Admin — kelola konten, leads, export</option><option value="superadmin"' + (u && u.role === 'superadmin' ? ' selected' : '') + '>Superadmin — akses penuh</option></select></div>' +
      '<div class="modal-actions"><button class="btn btn-light" type="button" data-close>Batal</button><button class="btn btn-primary" type="submit">' + IC('check', 'ic-sm') + 'Simpan</button></div></form>');
    $('#fUser', m.el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      const email = f.email.value.trim().toLowerCase();
      const ok = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email);
      $('[data-f=email]', f).classList.toggle('has-error', !ok);
      if (!ok) return;
      const b = f.querySelector('[type=submit]');
      b.classList.add('is-loading'); b.innerHTML = IC('loader', 'ic-sm spin') + 'Menyimpan…';
      const r = await call('pengguna.simpan', { email, nama: f.nama.value.trim(), role: f.role.value, status: u ? u.status : 'aktif', baru });
      if (!r.success) { b.classList.remove('is-loading'); b.innerHTML = IC('check', 'ic-sm') + 'Simpan'; return ADM.tanganiGagal(r); }
      S.pengguna = r.data; ADM.simpanCache();
      m.close(); toast(r.message, 'ok'); ADM.renderUlang(); ADM.sync();
    });
  }
})(window, document);
