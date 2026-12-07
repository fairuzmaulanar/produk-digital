/* ============================================================
   landing.js — Portal publik (SPA satu halaman)
   ------------------------------------------------------------
   Alur muat: tampilkan cache lokal (instan) → ambil konten
   terbaru dari GAS di latar → render ulang hanya bila berubah.
   ============================================================ */
(function () {
  'use strict';
  const { esc, rupiah, tgl, store, toast, Modal, isiTpl, ytId, imgUrl, placeholder, avatarPh, hp62 } = KL;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const CACHE_KEY = 'kl_konten_v1';
  let K = null;            // konten aktif
  let pilihanProduk = '';  // nama produk terakhir dilihat (untuk pesan WA)
  let installEvt = null;

  // ---------- Ikon statis ----------
  function pasangIkon() {
    $('#btnSearch').innerHTML = IC('search');
    $('#navCta').innerHTML = IC('message', 'ic-sm') + '<span class="lbl">Hubungi Kami</span>';
    $('#navCta').setAttribute('aria-label', 'Hubungi Kami lewat WhatsApp');
    $('#btnMenu').innerHTML = IC('menu');
    $('#heroPrev').innerHTML = IC('chevron-left');
    $('#heroNext').innerHTML = IC('chevron-right');
    $('#tPrev').innerHTML = IC('chevron-left');
    $('#tNext').innerHTML = IC('chevron-right');
    $('#searchIc').innerHTML = IC('search');
    $$('[data-ic]').forEach((el) => { el.innerHTML = IC(el.dataset.ic); });
    $('#waFloat').innerHTML = IC('message') + '<span class="wa-tip">Chat Admin</span>';
    $('#brandMark').innerHTML = IC('sprout');
  }

  function demoBar() {
    if (!API.DEMO) return;
    $('#demoBar').innerHTML = '<div class="demo-bar">' + IC('info', 'ic-sm') +
      '<span><b>Mode demo</b><span class="long"> — data contoh tersimpan di browser ini. Isi <code>GAS_URL</code> di <code>js/config.js</code> untuk tersambung ke Google Sheets.</span></span>' +
      '<a href="admin.html">Buka Dashboard Demo →</a></div>';
  }

  // ---------- Util WA ----------
  function waLink(produkNama) {
    const b = (K && K.brand) || {};
    const no = hp62(b.wa_admin);
    if (!no) return '#kontak';
    const teks = isiTpl(b.tpl_wa_kontak || 'Halo admin {brand}, saya tertarik dengan {produk}.', {
      brand: b.nama_brand || '', produk: produkNama || 'produk & kelas Anda', nama: ''
    });
    return 'https://wa.me/' + no + '?text=' + encodeURIComponent(teks);
  }
  function segarkanWa() {
    $('#waFloat').href = waLink(pilihanProduk);
    $('#navCta').href = waLink(pilihanProduk);
    $$('[data-wa]').forEach((a) => { a.href = waLink(pilihanProduk); });
  }

  // ============================================================
  //  RENDER
  // ============================================================
  function renderBrand(b) {
    const nama = b.nama_brand || 'KaryaLokal';
    $('#brandName').textContent = nama;
    $('#brandMark').innerHTML = b.logo_url ? '<img src="' + esc(imgUrl(b.logo_url)) + '" alt="">' : IC('sprout');
    document.title = nama + ' — Etalase Produk Digital & Kelas';
    const md = document.querySelector('meta[name="description"]');
    if (md && b.meta_deskripsi) md.setAttribute('content', b.meta_deskripsi);
    const og = document.querySelector('meta[property="og:title"]');
    if (og) og.setAttribute('content', document.title);
    $('#testiSub').textContent = 'Pengalaman alumni dan pembeli produk digital ' + nama + '.';
  }

  // ---------- Hero slideshow ----------
  const Hero = { i: 0, n: 0, timer: null, paused: false };
  function renderHero(list, b) {
    if (!list.length) {
      list = [{ judul: b.nama_brand || 'Etalase Produk Digital & Kelas', subjudul: b.meta_deskripsi || '', cta_teks: 'Lihat Produk', cta_link: '#produk', gambar_url: '' }];
    }
    const stat = b.stat1_angka ? '<div class="float-badge"><span class="bi">' + IC('check-circle') + '</span><div><b class="t-label-md num" style="display:block">' + esc(b.stat1_angka) + '</b><span class="t-caption t-muted">' + esc(b.stat1_label || '') + '</span></div></div>' : '';
    $('#heroStage').innerHTML = list.map((s, i) => {
      const link = s.cta_link || '#produk';
      const luar = /^https?:/i.test(link);
      const kedua = link === '#produk' ? ['#kelas', 'Lihat Kelas'] : ['#produk', 'Lihat Produk'];
      const H = i === 0 ? 'h1' : 'h2';
      return '<div class="slide' + (i === 0 ? ' is-active' : '') + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' dari ' + list.length + '"' + (i ? ' aria-hidden="true"' : '') + '>' +
        '<div class="slide-text">' +
        (b.tagline ? '<span class="chip-hero">' + IC('flame') + '<span>' + esc(b.tagline) + '</span></span>' : '') +
        '<' + H + ' class="t-display">' + esc(s.judul) + '</' + H + '>' +
        (s.subjudul ? '<p>' + esc(s.subjudul) + '</p>' : '') +
        '<div class="slide-ctas"><a class="btn btn-primary btn-lg" href="' + esc(link) + '"' + (luar ? ' target="_blank" rel="noopener"' : '') + '>' + esc(s.cta_teks || 'Beli Sekarang') + IC('arrow-right', 'ic-sm') + '</a>' +
        '<a class="btn btn-outline btn-lg" href="' + kedua[0] + '">' + kedua[1] + '</a></div></div>' +
        '<div class="slide-media"><div class="media-wrap"><div class="blob"><img src="' + esc(imgUrl(s.gambar_url) || placeholder(s.judul, 1200, 900)) + '" alt="' + esc(s.judul) + '"' +
        (i === 0 ? ' fetchpriority="high"' : ' loading="lazy"') + ' width="1200" height="900"></div>' + stat + '</div></div></div>';
    }).join('');
    Hero.n = list.length;
    Hero.i = 0;
    const multi = Hero.n > 1;
    $('#heroPrev').hidden = !multi;
    $('#heroNext').hidden = !multi;
    $('#heroDots').innerHTML = multi ? list.map((s, i) => '<button type="button" role="tab" aria-label="Slide ' + (i + 1) + '" aria-selected="' + (i === 0) + '" data-slide="' + i + '"></button>').join('') : '';
    jalankanHero();
  }
  function keSlide(i) {
    if (Hero.n < 2) return;
    Hero.i = (i + Hero.n) % Hero.n;
    $$('#heroStage .slide').forEach((el, j) => {
      const on = j === Hero.i;
      el.classList.toggle('is-active', on);
      if (on) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
      if (on) { const img = el.querySelector('img'); if (img && img.loading === 'lazy') img.loading = 'eager'; }
    });
    $$('#heroDots button').forEach((d, j) => d.setAttribute('aria-selected', String(j === Hero.i)));
    // preload slide berikutnya
    const next = $$('#heroStage .slide')[(Hero.i + 1) % Hero.n];
    const ni = next && next.querySelector('img');
    if (ni) ni.loading = 'eager';
  }
  function jalankanHero() {
    clearInterval(Hero.timer);
    if (Hero.n < 2) return;
    Hero.timer = setInterval(() => { if (!Hero.paused && document.visibilityState === 'visible') keSlide(Hero.i + 1); }, 5000);
  }
  function pasangKontrolHero() {
    $('#heroPrev').onclick = () => { keSlide(Hero.i - 1); jalankanHero(); };
    $('#heroNext').onclick = () => { keSlide(Hero.i + 1); jalankanHero(); };
    $('#heroDots').addEventListener('click', (e) => { const b = e.target.closest('[data-slide]'); if (b) { keSlide(+b.dataset.slide); jalankanHero(); } });
    const hero = $('#beranda');
    hero.addEventListener('mouseenter', () => { Hero.paused = true; });
    hero.addEventListener('mouseleave', () => { Hero.paused = false; });
    hero.addEventListener('focusin', () => { Hero.paused = true; });
    hero.addEventListener('focusout', () => { Hero.paused = false; });
    // geser (swipe) di layar sentuh
    let x0 = null, y0 = null;
    const st = $('#heroStage');
    st.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    st.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { keSlide(Hero.i + (dx < 0 ? 1 : -1)); jalankanHero(); }
      x0 = null;
    });
  }

  // ---------- Tentang ----------
  function renderIntro(b) {
    const stats = [[b.stat1_angka, b.stat1_label], [b.stat2_angka, b.stat2_label]].filter((s) => s[0]);
    $('#intro').innerHTML =
      '<div class="txt"><h2 class="t-h1">' + esc(b.tentang_judul || 'Tentang Kami') + '</h2>' +
      '<p>' + esc(b.tentang_teks || '') + '</p>' +
      (stats.length ? '<div class="stats">' + stats.map((s) => '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1] || '') + '</span></div>').join('') + '</div>' : '') +
      '</div><div class="pic"><div class="frame"><img class="img-cover" src="' + esc(imgUrl(b.tentang_gambar_url) || placeholder(b.nama_brand, 1200, 900)) + '" alt="Tentang ' + esc(b.nama_brand) + '" loading="lazy" width="1200" height="900"></div>' +
      '<span class="leaf-dot" aria-hidden="true">' + IC('leaf') + '</span></div>';
  }

  // ---------- Produk ----------
  let kataCari = '';
  function renderProduk() {
    const list = (K.produk || []).filter((p) => {
      if (!kataCari) return true;
      return (p.nama + ' ' + p.deskripsi + ' ' + p.tipe).toLowerCase().indexOf(kataCari) > -1;
    });
    const grid = $('#produkGrid');
    if (!K.produk.length) {
      grid.innerHTML = '<div class="empty no-match"><span class="empty-ic">' + IC('package', 'ic-lg') + '</span><h3>Produk segera hadir</h3><p>Hubungi admin untuk info produk dan kelas terbaru.</p><a class="btn btn-primary" data-wa href="' + esc(waLink()) + '" target="_blank" rel="noopener">' + IC('message', 'ic-sm') + 'Chat Admin</a></div>';
      return;
    }
    if (!list.length) {
      grid.innerHTML = '<div class="empty no-match"><span class="empty-ic">' + IC('search', 'ic-lg') + '</span><h3>Tidak ada yang cocok</h3><p>Tidak ditemukan produk untuk “' + esc(kataCari) + '”.</p><button class="btn btn-light" type="button" data-reset-cari>Tampilkan semua produk</button></div>';
      return;
    }
    grid.innerHTML = list.map((p) => {
      const kelas = p.tipe === 'Kelas';
      const hemat = p.harga_coret > p.harga && p.harga > 0 ? Math.round((1 - p.harga / p.harga_coret) * 100) : 0;
      return '<article class="pcard"><div style="display:flex;flex-direction:column;gap:16px">' +
        '<div class="thumb"><img src="' + esc(imgUrl(p.gambar_url) || placeholder(p.nama, 960, 600)) + '" alt="' + esc(p.nama) + '" loading="lazy" width="960" height="600"></div>' +
        '<div><span class="pill ' + (kelas ? 'pill-class' : 'pill-digital') + '">' + esc(p.tipe || 'Produk Digital') + '</span></div>' +
        '<div><h3>' + esc(p.nama) + '</h3>' + (p.deskripsi ? '<p class="desc">' + esc(p.deskripsi) + '</p>' : '') + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:12px;padding-top:4px">' +
        '<div class="price"><b>' + (p.harga > 0 ? rupiah(p.harga) : 'Gratis') + '</b>' + (p.harga_coret > p.harga ? '<s>' + rupiah(p.harga_coret) + '</s>' : '') + (hemat >= 5 ? '<span class="hemat">Hemat ' + hemat + '%</span>' : '') + '</div>' +
        '<button class="btn btn-yellow btn-block" type="button" data-beli="' + esc(p.id) + '" aria-label="Beli ' + esc(p.nama) + '">Beli</button></div></article>';
    }).join('');
  }

  // ---------- Hasil kelas ----------
  function renderHasil(list) {
    const g = $('#hasilGrid');
    if (!list.length) {
      g.innerHTML = '<div class="empty no-match"><span class="empty-ic">' + IC('cap', 'ic-lg') + '</span><h3>Hasil kelas segera tampil</h3><p>Karya peserta akan dipajang di sini.</p></div>';
      return;
    }
    g.innerHTML = list.map((r) => {
      const ini = String(r.nama_member || '?').split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
      return '<article class="rcard"><div class="thumb"><img src="' + esc(imgUrl(r.gambar_url) || placeholder(r.judul, 960, 600)) + '" alt="' + esc(r.judul) + '" loading="lazy" width="960" height="600"></div>' +
        '<div style="display:flex;flex-direction:column;gap:8px"><h3>' + esc(r.judul) + '</h3>' +
        '<div class="who"><span class="av" aria-hidden="true">' + esc(ini) + '</span>' + esc(r.nama_member) + '</div>' +
        (r.ringkasan ? '<p class="sum">' + esc(r.ringkasan) + '</p>' : '') + '</div>' +
        '<p class="date">' + esc(tgl(r.tanggal)) + '</p></article>';
    }).join('');
  }

  // ---------- Testimoni ----------
  function bintang(n) {
    let s = '';
    for (let i = 1; i <= 5; i++) s += IC('star', i <= n ? '' : 'off');
    return '<div class="stars" role="img" aria-label="Rating ' + n + ' dari 5 bintang">' + s + '</div>';
  }
  function renderTesti(list) {
    const tr = $('#testiTrack');
    if (!list.length) {
      tr.innerHTML = '<div class="empty" style="grid-column:1/-1"><span class="empty-ic">' + IC('quote', 'ic-lg') + '</span><h3>Belum ada testimoni</h3></div>';
      $('#tDots').innerHTML = '';
      return navTesti();
    }
    tr.innerHTML = list.map((t) => '<article class="tcard"><div>' + bintang(t.rating) + '<blockquote>“' + esc(t.isi) + '”</blockquote></div>' +
      '<footer><img class="avatar" src="' + esc(imgUrl(t.avatar_url) || avatarPh(t.nama)) + '" alt="' + esc(t.nama) + '" loading="lazy" width="56" height="56">' +
      '<div><p class="t-label">' + esc(t.nama) + '</p><p class="t-caption t-muted">' + esc(t.peran || '') + '</p></div></footer></article>').join('');
    $('#tDots').innerHTML = list.map((_, i) => '<span' + (i === 0 ? ' class="on"' : '') + '></span>').join('');
    navTesti();
  }
  function navTesti() {
    const tr = $('#testiTrack');
    const maks = tr.scrollWidth - tr.clientWidth - 4;
    $('#tPrev').disabled = tr.scrollLeft <= 4;
    $('#tNext').disabled = tr.scrollLeft >= maks;
    const kartu = tr.children;
    if (kartu.length && kartu[0].offsetWidth) {
      const i = Math.round(tr.scrollLeft / (kartu[0].offsetWidth + 16));
      $$('#tDots span').forEach((d, j) => d.classList.toggle('on', j === Math.min(i, kartu.length - 1)));
    }
  }
  function pasangTesti() {
    const tr = $('#testiTrack');
    const geser = (arah) => { const c = tr.children[0]; tr.scrollBy({ left: arah * ((c ? c.offsetWidth : 300) + 32), behavior: 'smooth' }); };
    $('#tPrev').onclick = () => geser(-1);
    $('#tNext').onclick = () => geser(1);
    let raf = 0;
    tr.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(navTesti); }, { passive: true });
    window.addEventListener('resize', navTesti, { passive: true });
  }

  // ---------- Kelas, kurikulum & video ----------
  const Vid = { id: '', auto: false, iframe: null, muted: true, terlihat: false, io: null };
  function renderKelas(k) {
    const sec = $('#kelas');
    if (!k) { sec.hidden = true; return; }
    sec.hidden = false;
    const vid = ytId(k.video_youtube_url);
    const kur = (k.kurikulum || []).map((m, i) => '<details' + (i === 0 ? ' open' : '') + '><summary><span class="mt"><span class="num-c">' + (i + 1) + '</span><span>' + esc(m.judul) + '</span></span>' + IC('chevron-down') + '</summary>' +
      (m.topik && m.topik.length ? '<div class="body"><ul>' + m.topik.map((t) => '<li>' + IC('check-circle') + '<span>' + esc(t) + '</span></li>').join('') + '</ul></div>' : '') + '</details>').join('');
    $('#kelasGrid').innerHTML =
      '<div class="kelas-info"><span class="eyebrow">Kelas unggulan</span><h2 class="t-h1">' + esc(k.nama) + '</h2>' +
      '<div class="chips">' + (k.durasi ? '<span class="chip">' + IC('clock') + 'Durasi: ' + esc(k.durasi) + '</span>' : '') + (k.level ? '<span class="chip">' + IC('bars') + 'Level: ' + esc(k.level) + '</span>' : '') + '</div>' +
      (k.deskripsi ? '<p class="t-muted" style="max-width:60ch">' + esc(k.deskripsi) + '</p>' : '') +
      (kur ? '<div class="acc" aria-label="Kurikulum">' + kur + '</div>' : '') + '</div>' +
      '<div class="video-col">' + (vid ? '<div class="video" id="video">' +
        '<img class="poster" src="https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg" alt="Cuplikan video profil ' + esc(k.nama) + '" loading="lazy">' +
        (k.video_autoplay ? '<span class="v-badge"><span class="dot"></span>Autoplay • Muted</span>' : '') +
        '<button class="v-play" type="button" aria-label="Putar video"><span>' + IC('play') + '</span></button>' +
        '<button class="v-sound" type="button" id="vSound" aria-label="Aktifkan suara video">' + IC('volume-x') + '</button></div>' +
        '<p class="v-cap">' + (k.video_autoplay ? 'Cuplikan pengenalan kelas (putar otomatis tanpa suara — ketuk ikon speaker untuk suara).' : 'Ketuk untuk memutar video profil kelas.') + '</p>'
        : '<div class="video"><img class="poster" src="' + placeholder(k.nama, 1280, 720) + '" alt=""></div>') + '</div>';

    if (Vid.io) Vid.io.disconnect();
    Object.assign(Vid, { id: vid, auto: !!k.video_autoplay, iframe: null, muted: true });
    if (!vid) return;
    const box = $('#video');
    box.querySelector('.v-play').onclick = () => { if (!Vid.iframe) buatIframe(false); else { perintah('unMute'); perintah('playVideo'); Vid.muted = false; ikonSuara(); } };
    $('#vSound').onclick = () => { Vid.muted = !Vid.muted; perintah(Vid.muted ? 'mute' : 'unMute'); if (!Vid.muted) perintah('setVolume', [80]); ikonSuara(); };
    if (Vid.auto && 'IntersectionObserver' in window) {
      Vid.io = new IntersectionObserver((en) => {
        en.forEach((e) => {
          Vid.terlihat = e.isIntersecting;
          if (e.isIntersecting && !Vid.iframe) buatIframe(true);
          else if (Vid.iframe) perintah(e.isIntersecting ? 'playVideo' : 'pauseVideo');
        });
      }, { threshold: 0.35 });
      Vid.io.observe(box);
    }
  }
  function buatIframe(auto) {
    const box = $('#video');
    if (!box || !Vid.id) return;
    Vid.muted = !!auto;
    const asal = location.origin && location.origin !== 'null' ? '&origin=' + encodeURIComponent(location.origin) : '';
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + Vid.id + '?autoplay=1&mute=' + (auto ? 1 : 0) + '&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&loop=1&playlist=' + Vid.id + asal;
    f.title = 'Video profil kelas';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.setAttribute('allowfullscreen', '');
    f.loading = 'lazy';
    f.onload = () => { box.classList.add('playing'); ikonSuara(); };
    box.appendChild(f);
    Vid.iframe = f;
  }
  function perintah(func, args) {
    if (!Vid.iframe || !Vid.iframe.contentWindow) return;
    Vid.iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), '*');
  }
  function ikonSuara() {
    const b = $('#vSound');
    if (!b) return;
    b.innerHTML = IC(Vid.muted ? 'volume-x' : 'volume-2');
    b.setAttribute('aria-label', Vid.muted ? 'Aktifkan suara video' : 'Matikan suara video');
  }

  // ---------- CTA & Footer ----------
  function renderCta(b) {
    $('#cta').innerHTML = '<div class="txt"><h2 class="t-h1">' + esc(b.cta_judul || 'Siap mulai?') + '</h2>' +
      (b.cta_teks ? '<p>' + esc(b.cta_teks) + '</p>' : '') +
      '<div class="acts"><a class="btn btn-yellow btn-lg" href="#produk">Beli Sekarang</a>' +
      '<a class="btn btn-onprimary btn-lg" data-wa href="' + esc(waLink()) + '" target="_blank" rel="noopener">' + IC('message', 'ic-sm') + 'Chat WhatsApp</a></div></div>' +
      '<div class="pic"><img class="img-cover" src="' + esc(imgUrl(b.cta_gambar_url) || placeholder('Mulai hari ini', 1200, 900)) + '" alt="" loading="lazy" width="1200" height="900"></div>';
  }
  function renderFooter(b) {
    const nama = b.nama_brand || 'KaryaLokal';
    const soc = [[b.instagram_url, 'instagram', 'Instagram'], [b.youtube_url, 'youtube', 'YouTube']].filter((s) => s[0]);
    $('#footer').innerHTML = '<div class="container"><div class="cols">' +
      '<div><a href="#beranda" class="brand" style="margin-bottom:12px"><span class="brand-mark" style="width:36px;height:36px">' + (b.logo_url ? '<img src="' + esc(imgUrl(b.logo_url)) + '" alt="">' : IC('sprout')) + '</span><span class="brand-name">' + esc(nama) + '</span></a>' +
      '<p>' + esc(b.meta_deskripsi || 'Etalase produk digital dan kelas praktis untuk kreator lokal.') + '</p></div>' +
      '<div><h3>Navigasi</h3><ul><li><a href="#beranda">Beranda</a></li><li><a href="#produk">Produk</a></li><li><a href="#hasil-kelas">Hasil Kelas</a></li><li><a href="#testimoni">Testimoni</a></li><li><a href="#kelas">Kelas</a></li></ul></div>' +
      '<div><h3>Kontak</h3><ul>' +
      (b.email_admin ? '<li>' + IC('mail') + '<a href="mailto:' + esc(b.email_admin) + '">' + esc(b.email_admin) + '</a></li>' : '') +
      (b.wa_admin ? '<li>' + IC('message') + '<a data-wa href="' + esc(waLink()) + '" target="_blank" rel="noopener" class="num">' + esc(KL.hpTampil(b.wa_admin)) + '</a></li>' : '') +
      (b.alamat ? '<li>' + IC('pin') + '<span>' + esc(b.alamat) + '</span></li>' : '') + '</ul></div>' +
      '<div><h3>Ikuti Kami</h3>' + (soc.length ? '<div class="soc">' + soc.map((s) => '<a href="' + esc(s[0]) + '" target="_blank" rel="noopener" aria-label="' + s[2] + '">' + IC(s[1], 'ic-sm') + '</a>').join('') + '</div>' : '<p>Segera hadir.</p>') +
      '<button class="btn btn-sm btn-onprimary" type="button" id="btnInstall" style="margin-top:16px" hidden>' + IC('phone', 'ic-sm') + 'Pasang aplikasi</button></div>' +
      '</div><div class="bottom"><p>© ' + new Date().getFullYear() + ' ' + esc(nama) + '. Seluruh hak cipta dilindungi.</p><p><a href="admin.html">Masuk Admin</a></p></div></div>';
    $('#btnInstall').hidden = !installEvt;
    $('#btnInstall').onclick = pasangApp;
  }

  function renderSemua(k) {
    K = k;
    const b = k.brand || {};
    renderBrand(b);
    renderHero(k.hero || [], b);
    renderIntro(b);
    renderProduk();
    renderHasil(k.hasil || []);
    renderTesti(k.testimoni || []);
    renderKelas(k.kelas);
    renderCta(b);
    renderFooter(b);
    segarkanWa();
  }

  // ============================================================
  //  CHECKOUT (modal 4 state) + penangkapan leads
  // ============================================================
  function field(id, label, attrs, helper, prefix) {
    return '<div class="field" data-f="' + id + '"><label for="co_' + id + '">' + label + '</label>' +
      (prefix ? '<div class="input-group"><span class="prefix">' + prefix + '</span>' : '') +
      '<input class="input" id="co_' + id + '" name="' + id + '" ' + attrs + ' required>' + (prefix ? '</div>' : '') +
      (helper ? '<span class="helper">' + helper + '</span>' : '') +
      '<span class="field-error" role="alert">' + IC('alert-circle', 'ic-sm') + '<span></span></span></div>';
  }
  function validasi(v) {
    const e = {};
    if (String(v.nama || '').trim().length < 2) e.nama = 'Nama wajib diisi (min. 2 huruf).';
    if (String(v.profesi || '').trim().length < 2) e.profesi = 'Profesi wajib diisi.';
    const wa = hp62(v.no_wa);
    if (!/^628\d{7,12}$/.test(wa)) e.no_wa = 'No. WhatsApp harus diawali 08 atau 62 dan berisi 10–15 angka.';
    if (!/^[^\s@<>()]+@[^\s@<>()]+\.[a-zA-Z]{2,}$/.test(String(v.email || '').trim())) e.email = 'Email tidak valid.';
    return e;
  }
  function tampilError(form, err) {
    $$('.field', form).forEach((f) => {
      const k = f.dataset.f, m = err[k];
      f.classList.toggle('has-error', !!m);
      const inp = f.querySelector('input');
      inp.setAttribute('aria-invalid', m ? 'true' : 'false');
      if (m) f.querySelector('.field-error span').textContent = m;
    });
  }

  function bukaCheckout(id) {
    const p = (K.produk || []).find((x) => String(x.id) === String(id));
    if (!p) return toast('Produk tidak ditemukan.', 'err');
    pilihanProduk = p.nama; segarkanWa();
    const dibuka = Date.now();
    const draf = store.get('kl_co_draf', {}, true);
    const m = Modal.open(
      '<div id="coView"><h2 class="modal-title">Lengkapi Data Anda</h2>' +
      '<p class="t-body-sm t-muted" style="margin-top:6px">Isi data singkat ini agar kami bisa mengirim konfirmasi dan tautan pembayaran.</p>' +
      '<div class="co-prod"><img src="' + esc(imgUrl(p.gambar_url) || placeholder(p.nama, 200, 200)) + '" alt=""><div><b>' + esc(p.nama) + '</b><span class="num">' + (p.harga > 0 ? rupiah(p.harga) : 'Gratis') + '</span></div></div>' +
      '<div class="alert alert-err" id="coErr" role="alert" hidden></div>' +
      '<form class="co-form" novalidate>' +
      field('nama', 'Nama Lengkap', 'type="text" autocomplete="name" maxlength="80" placeholder="Nama sesuai identitas" value="' + esc(draf.nama || '') + '"') +
      field('profesi', 'Profesi', 'type="text" autocomplete="organization-title" maxlength="80" placeholder="Contoh: Pemilik UMKM, Guru, Desainer" value="' + esc(draf.profesi || '') + '"') +
      field('no_wa', 'No. WhatsApp', 'type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="0812 3456 7890" value="' + esc(draf.no_wa || '') + '"', 'Contoh: 08123456789 atau 628123456789') +
      field('email', 'Email', 'type="email" inputmode="email" autocomplete="email" maxlength="120" placeholder="nama@email.com" value="' + esc(draf.email || '') + '"') +
      '<div class="hp-field" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<button class="btn btn-primary btn-lg btn-block" type="submit" id="coBtn">Lanjutkan ke Pembayaran' + IC('arrow-right', 'ic-sm') + '</button>' +
      '<p class="co-note">' + IC('shield-check') + 'Data Anda aman dan hanya dipakai untuk konfirmasi pesanan.</p>' +
      '</form></div>',
      { label: 'Checkout ' + p.nama }
    );
    const form = m.el.querySelector('form');
    let dicoba = false;
    form.addEventListener('input', (e) => {
      const n = e.target.name;
      if (!dicoba || !n || n === 'website') return;
      const err = validasi(Object.fromEntries(new FormData(form)));
      const f = e.target.closest('.field');
      if (!f) return;
      f.classList.toggle('has-error', !!err[n]);
      if (err[n]) f.querySelector('.field-error span').textContent = err[n];
    });
    form.addEventListener('focusout', (e) => {
      const n = e.target.name; if (!n || n === 'website' || !e.target.value) return;
      const err = validasi(Object.fromEntries(new FormData(form)));
      const f = e.target.closest('.field');
      if (f) { f.classList.toggle('has-error', !!err[n]); if (err[n]) f.querySelector('.field-error span').textContent = err[n]; }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      dicoba = true;
      const v = Object.fromEntries(new FormData(form));
      const err = validasi(v);
      tampilError(form, err);
      if (Object.keys(err).length) { const f = form.querySelector('.has-error input'); f && f.focus(); return; }
      const btn = $('#coBtn', m.el);
      const errBox = $('#coErr', m.el);
      errBox.hidden = true;
      btn.classList.add('is-loading');
      btn.innerHTML = IC('loader', 'spin') + 'Memproses...';
      const data = {
        nama: v.nama.trim(), profesi: v.profesi.trim(), no_wa: hp62(v.no_wa), email: v.email.trim(),
        produk_id: p.id, website: v.website || '', t: Date.now() - dibuka
      };
      const res = await API.call('publik.leads', data);
      if (!res.success) {
        btn.classList.remove('is-loading');
        btn.innerHTML = 'Lanjutkan ke Pembayaran' + IC('arrow-right', 'ic-sm');
        if (res.errors) { tampilError(form, res.errors); return; }
        errBox.innerHTML = IC('alert-circle', 'ic-sm') + '<div><b>Gagal menyimpan.</b> ' + esc(res.message || 'Coba lagi.') + '</div>';
        errBox.hidden = false;
        return;
      }
      store.set('kl_co_draf', { nama: data.nama, profesi: data.profesi, no_wa: v.no_wa, email: data.email }, true);
      if (res.nq) API.beacon('publik.drain', {});
      const tujuan = (res.data && (res.data.link || res.data.wa)) || waLink(p.nama);
      const dup = res.data && res.data.duplikat;
      $('#coView', m.el).innerHTML = '<div class="co-state">' +
        '<span class="big ' + (dup ? 'info' : 'ok') + '">' + IC(dup ? 'info' : 'check-circle') + '</span>' +
        '<h2 class="modal-title" style="padding:0">' + (dup ? 'Data Anda sudah tercatat' : 'Data tersimpan!') + '</h2>' +
        '<p class="t-muted">' + (dup ? 'Anda baru saja mengisi data untuk produk ini. Silakan lanjutkan ke pembayaran.' : (res.data.link ? 'Mengarahkan ke halaman pembayaran...' : 'Mengarahkan ke WhatsApp admin untuk pembayaran...')) + '</p>' +
        (dup ? '' : '<div class="bar"><i></i></div>') +
        '<a class="btn btn-primary btn-block" href="' + esc(tujuan) + '" id="coGo">' + (dup ? 'Lanjutkan ke pembayaran' : 'Tidak diarahkan? Klik di sini') + IC('arrow-right', 'ic-sm') + '</a></div>';
      if (!dup) setTimeout(() => { if (m.root.isConnected) location.href = tujuan; }, 1600);
    });
  }

  // ============================================================
  //  NAVIGASI, PENCARIAN, MENU MOBILE, CTA BAWAH
  // ============================================================
  function pasangNav() {
    const nav = $('#nav');
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if ('IntersectionObserver' in window) {
      const links = $$('.nav-links a');
      const io = new IntersectionObserver((en) => {
        en.forEach((e) => {
          if (!e.isIntersecting) return;
          links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      ['beranda', 'produk', 'hasil-kelas', 'testimoni', 'kelas', 'kontak'].forEach((id) => { const el = document.getElementById(id); el && io.observe(el); });

      // CTA bawah mobile: muncul setelah lewat hero, sembunyi saat etalase terlihat
      const st = { lewatHero: false, lihatProduk: false };
      const upd = () => {
        const on = st.lewatHero && !st.lihatProduk;
        $('#mcta').classList.toggle('show', on);
        document.body.classList.toggle('mcta-on', on);
      };
      new IntersectionObserver((en) => { st.lewatHero = !en[0].isIntersecting && en[0].boundingClientRect.top < 0; upd(); }).observe($('#beranda'));
      new IntersectionObserver((en) => { st.lihatProduk = en[0].isIntersecting; upd(); }, { threshold: 0.1 }).observe($('#produkGrid'));
    }

    // Pencarian
    const panel = $('#searchPanel'), inp = $('#searchInput'), btn = $('#btnSearch');
    const tutupCari = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.onclick = () => {
      panel.hidden = !panel.hidden;
      btn.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) inp.focus();
    };
    $('#searchClose').onclick = tutupCari;
    let t = 0, sudahGulir = false;
    inp.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        kataCari = inp.value.trim().toLowerCase();
        if (K) renderProduk();
        if (kataCari && !sudahGulir) { document.getElementById('produk').scrollIntoView({ behavior: 'smooth' }); sudahGulir = true; }
        if (!kataCari) sudahGulir = false;
      }, 140);
    });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupCari(); });

    // Menu mobile
    $('#btnMenu').onclick = () => {
      const b = (K && K.brand) || {};
      const box = document.createElement('div');
      box.className = 'mnav';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Menu');
      box.innerHTML = '<div class="mnav-top"><span class="brand"><span class="brand-mark">' + IC('sprout') + '</span><span class="brand-name">' + esc(b.nama_brand || 'KaryaLokal') + '</span></span>' +
        '<button class="icon-btn" type="button" data-x aria-label="Tutup menu">' + IC('x') + '</button></div>' +
        '<nav>' + $$('.nav-links a').map((a) => '<a href="' + a.getAttribute('href') + '">' + a.textContent + '</a>').join('') + '</nav>' +
        '<a class="btn btn-primary btn-lg btn-block" data-wa href="' + esc(waLink(pilihanProduk)) + '" target="_blank" rel="noopener">' + IC('message', 'ic-sm') + 'Hubungi Kami</a>';
      document.body.appendChild(box);
      document.body.classList.add('no-scroll');
      const tutup = () => { box.remove(); document.body.classList.remove('no-scroll'); $('#btnMenu').focus(); };
      box.addEventListener('click', (e) => { if (e.target.closest('[data-x], nav a')) tutup(); });
      box.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
      box.querySelector('[data-x]').focus();
    };

    // Delegasi klik global
    document.addEventListener('click', (e) => {
      const beli = e.target.closest('[data-beli]');
      if (beli) { bukaCheckout(beli.dataset.beli); return; }
      if (e.target.closest('[data-reset-cari]')) { inp.value = ''; kataCari = ''; renderProduk(); }
    });
  }

  // ============================================================
  //  MUAT KONTEN (cache → jaringan)
  // ============================================================
  function gagalMuat(pesan) {
    if (K) return toast('Konten terbaru belum bisa dimuat. Menampilkan versi tersimpan.', 'warn');
    $('#produkGrid').innerHTML = '<div class="load-err no-match">' + IC('wifi-off', 'ic-lg') +
      '<h3 class="t-h3" style="margin-top:8px">Konten belum bisa dimuat</h3><p class="t-muted">' + esc(pesan) + '</p>' +
      '<button class="btn btn-primary" type="button" id="btnUlang" style="margin-top:12px">' + IC('refresh', 'ic-sm') + 'Coba lagi</button></div>';
    $('#btnUlang').onclick = () => { $('#produkGrid').innerHTML = ''; muat(); };
  }
  async function muat() {
    const res = await API.call('publik.konten', {}, { get: true });
    if (!res.success) return gagalMuat(res.message);
    const baru = res.data;
    if (!K || K.versi !== baru.versi || API.DEMO) {
      renderSemua(baru);
      store.set(CACHE_KEY, baru);
    }
  }

  function catatKunjungan() {
    if (store.get('kl_vis', 0, true)) return;
    store.set('kl_vis', 1, true);
    let sumber = 'langsung';
    try {
      const q = new URLSearchParams(location.search);
      if (q.get('utm_source')) sumber = q.get('utm_source');
      else if (document.referrer) {
        const h = new URL(document.referrer).hostname.replace(/^www\./, '');
        if (h && h !== location.hostname) sumber = h;
      }
    } catch (e) { /* abaikan */ }
    API.beacon('publik.kunjungan', { sumber: sumber.slice(0, 40) });
  }

  // ---------- PWA ----------
  function pasangApp() {
    if (!installEvt) return;
    installEvt.prompt();
    installEvt.userChoice.finally(() => { installEvt = null; const b = $('#btnInstall'); if (b) b.hidden = true; });
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; const b = $('#btnInstall'); if (b) b.hidden = false; });
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !API.DEMO) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  // ---------- Mulai ----------
  function mulai() {
    pasangIkon();
    demoBar();
    pasangKontrolHero();
    pasangTesti();
    pasangNav();
    const cache = store.get(CACHE_KEY, null);
    if (cache && cache.brand && !API.DEMO) { try { renderSemua(cache); } catch (e) { K = null; } }
    muat();
    catatKunjungan();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Hero.n > 1) jalankanHero(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai); else mulai();
})();
