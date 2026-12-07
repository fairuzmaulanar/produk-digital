/* ============================================================
   admin-core.js — kerangka dashboard: sesi, state, router,
   sinkronisasi berversi, UI optimistis, grafik SVG
   ------------------------------------------------------------
   Pola cepat (gas-scale-turbo + gas-instant-ux):
   - 1x admin.boot → semua menu tampil INSTAN tanpa request lagi
   - admin.sync berkala hanya mengirim bagian yang berubah
   - aksi tulis = optimistis (UI berubah dulu, server menyusul;
     gagal → dikembalikan + pesan jelas)
   ============================================================ */
(function (w, d) {
  'use strict';
  const { esc, store, toast, Modal } = KL;
  const $ = (s, r) => (r || d).querySelector(s);
  const $$ = (s, r) => Array.from((r || d).querySelectorAll(s));
  const KEY_SESI = 'kl_adm_sesi';
  const KEY_DATA = 'kl_adm_data';

  const S = {
    token: '', me: null, ver: {}, konten: { hero: [], produk: [], hasil: [], testimoni: [], kelas: [], kurikulum: [] },
    leads: [], kunjungan: [], log: [], pengaturan: {}, rahasia: null, pengguna: [], antrian: null, kuotaEmail: null,
    spreadsheetUrl: '', statusFollowup: ['Baru', 'Dihubungi', 'Closing', 'Batal'], diperbarui: 0,
    ui: {}
  };
  const pending = { n: 0 };
  let installEvt = null;

  // ---------- Bentuk data ringkas {h, r} → objek ----------
  const buka = (t) => (!t || !t.h ? [] : t.r.map((row) => { const o = {}; t.h.forEach((k, i) => { o[k] = row[i]; }); return o; }));
  function terapkan(x) {
    if (!x) return;
    if (x.me) S.me = Object.assign({}, S.me || {}, x.me);
    if (x.ver) S.ver = x.ver;
    if (x.konten) S.konten = x.konten;
    if (x.leads) S.leads = buka(x.leads).sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
    if (x.kunjungan) S.kunjungan = x.kunjungan.r || [];
    if (x.log) S.log = x.log.r || [];
    if (x.pengaturan) S.pengaturan = x.pengaturan;
    if (x.rahasia !== undefined) S.rahasia = x.rahasia;
    if (x.pengguna) S.pengguna = x.pengguna;
    if (x.antrian) S.antrian = x.antrian;
    if (x.kuotaEmail !== undefined) S.kuotaEmail = x.kuotaEmail;
    if (x.spreadsheetUrl !== undefined) S.spreadsheetUrl = x.spreadsheetUrl;
    if (x.statusFollowup) S.statusFollowup = x.statusFollowup;
    S.diperbarui = Date.now();
    simpanCache();
  }
  function simpanCache() {
    const { ui, token, ...data } = S;
    store.set(KEY_DATA, data, true);
  }

  // ============================================================
  //  API terautentikasi + aksi optimistis
  // ============================================================
  function call(action, data, opt) {
    return API.call(action, data, Object.assign({ token: S.token }, opt || {}));
  }
  function tanganiGagal(r) {
    if (r.code === 'AUTH') { keluar('Sesi Anda berakhir. Silakan masuk kembali.'); return; }
    toast(r.message || 'Terjadi kesalahan.', 'err');
  }
  function setPending(delta) {
    pending.n = Math.max(0, pending.n + delta);
    const el = $('#syncInd');
    if (el) el.innerHTML = pending.n ? IC('loader', 'ic-sm spin') + 'Menyimpan…' : IC('check', 'ic-sm') + 'Tersimpan';
  }
  /**
   * kerja(action, data, { terapkan: () => undoFn, sukses: (data) => {}, pesan, render: true })
   */
  let epochTulis = 0;
  async function kerja(action, data, o) {
    o = o || {};
    epochTulis++;
    let undo = null;
    if (o.terapkan) { undo = o.terapkan(); if (o.render !== false) renderUlang(); }
    setPending(1);
    const r = await call(action, data);
    setPending(-1);
    if (!r.success) {
      if (undo) { undo(); renderUlang(); }
      tanganiGagal(r);
      return r;
    }
    if (o.sukses) o.sukses(r.data);
    simpanCache();
    if (o.pesan !== false) toast(o.pesan || r.message || 'Tersimpan.', 'ok');
    jadwalSync(700);
    return r;
  }

  // ---------- Sinkronisasi berversi ----------
  let tSync = 0, terakhirSync = 0, sedangSync = false;
  function jadwalSync(ms) { clearTimeout(tSync); tSync = setTimeout(sync, ms); }
  async function sync(opsi) {
    if (!S.token || sedangSync) return;
    if (pending.n) return jadwalSync(800);
    sedangSync = true;
    const e0 = epochTulis;
    const r = await call('admin.sync', { ver: S.ver, kunjungan: !!(opsi && opsi.kunjungan) });
    sedangSync = false;
    terakhirSync = Date.now();
    // ada aksi tulis yang dimulai selama sync → respons ini basi, jangan timpa UI optimistis
    if (e0 !== epochTulis || pending.n) return jadwalSync(800);
    if (!r.success) { if (r.code === 'AUTH') tanganiGagal(r); return; }
    const berubah = ['konten', 'leads', 'log', 'pengaturan', 'pengguna', 'kunjungan'].some((k) => r.data[k]);
    terapkan(r.data);
    perbaruiShell();
    if (berubah && !Router.sedangEdit()) renderUlang();
  }
  // polling adaptif: 45 dtk saat aktif, berhenti saat tab tersembunyi
  let aktivitas = Date.now();
  ['pointerdown', 'keydown', 'scroll'].forEach((e) => w.addEventListener(e, () => { aktivitas = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (!S.token || d.visibilityState !== 'visible') return;
    const diam = Date.now() - aktivitas > 5 * 60000;
    if (Date.now() - terakhirSync > (diam ? 180000 : 45000)) sync();
  }, 15000);
  d.addEventListener('visibilitychange', () => {
    if (d.visibilityState === 'visible' && S.token && Date.now() - terakhirSync > 20000) sync();
  });

  // ============================================================
  //  SESI
  // ============================================================
  function simpanSesi(token, me) {
    S.token = token; S.me = me;
    store.set(KEY_SESI, { token, me });
  }
  function keluar(pesan) {
    store.del(KEY_SESI); store.del(KEY_DATA, true);
    S.token = ''; S.me = null;
    try { if (w.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) { /* abaikan */ }
    location.hash = '';
    renderLogin(pesan);
  }

  async function renderLogin(pesan) {
    d.title = 'Masuk Dashboard';
    const app = $('#app');
    app.innerHTML = '<div class="login">' +
      '<aside class="login-art"><div class="deco deco-1" style="top:-24px;left:-24px;width:112px;height:112px">' + IC('leaf') + '</div>' +
      '<div class="brand"><span class="brand-mark">' + IC('sprout') + '</span><span class="brand-name" id="lgBrand">KaryaLokal</span></div>' +
      '<div><h1>Kelola etalase tanpa sentuh kode.</h1><p>Produk, hasil kelas, testimoni, dan leads pembeli — semuanya dari satu dashboard yang ringan dan cepat.</p>' +
      '<div class="blob"><img src="' + KL.placeholder('Dashboard', 800, 800) + '" alt=""></div></div>' +
      '<p class="t-caption" style="color:rgba(59,36,18,.7)">Akses hanya untuk Admin & Superadmin terdaftar.</p></aside>' +
      '<main class="login-main"><div class="login-card">' +
      '<span class="brand-mark">' + IC('sprout') + '</span>' +
      '<div><h2 class="t-h2">Masuk Dashboard</h2><p class="t-muted t-body-sm" style="margin-top:4px">Khusus Admin dan Superadmin.</p></div>' +
      '<div class="alert alert-err" id="lgErr" role="alert"' + (pesan ? '' : ' hidden') + '>' + IC('alert-circle', 'ic-sm') + '<span>' + esc(pesan || '') + '</span></div>' +
      '<div id="lgMain"><div class="sk" style="height:44px;border-radius:999px"></div></div>' +
      '<p class="t-caption t-muted" style="text-align:center"><a href="index.html" style="font-weight:600;color:var(--primary-hover)">← Kembali ke Beranda</a></p>' +
      '</div></main></div>';
    const errBox = $('#lgErr');
    const tampilErr = (m) => { errBox.hidden = false; errBox.querySelector('span').textContent = m; };
    const sukses = (r) => {
      if (!r.success) return tampilErr(r.message);
      simpanSesi(r.data.token, r.data.me);
      mulaiApp(true);
    };

    const cfg = await API.call('auth.config', {}, { get: true });
    const c = cfg.success ? cfg.data : {};
    if (c.brand) $('#lgBrand').textContent = c.brand;
    const main = $('#lgMain');
    const formDarurat = '<details' + (c.clientId ? '' : ' open') + '><summary>' + (c.clientId ? 'Masuk dengan akses darurat' : 'Akses darurat') + '</summary>' +
      '<form id="fDarurat" style="display:flex;flex-direction:column;gap:12px;margin-top:14px" autocomplete="off">' +
      '<div class="field"><label for="dUser">Username</label><input class="input" id="dUser" name="user" autocomplete="username" required></div>' +
      '<div class="field"><label for="dPass">Sandi</label><input class="input" id="dPass" name="pass" type="password" autocomplete="current-password" required></div>' +
      '<button class="btn btn-primary btn-block" type="submit">' + IC('key', 'ic-sm') + 'Masuk</button>' +
      '<p class="helper">Sandi darurat tampil sekali di log eksekusi <b>setupAwal()</b> di editor Apps Script.</p></form></details>';

    if (API.DEMO) {
      main.innerHTML = '<div class="alert alert-info">' + IC('info', 'ic-sm') + '<span><b>Mode demo.</b> Pilih peran untuk mencoba dashboard. Data hanya tersimpan di browser ini.</span></div>' +
        '<div style="display:flex;flex-direction:column;gap:10px;margin-top:14px">' +
        '<button class="btn btn-primary btn-lg btn-block" data-demo="demo-superadmin">' + IC('shield-check', 'ic-sm') + 'Masuk sebagai Superadmin</button>' +
        '<button class="btn btn-light btn-lg btn-block" data-demo="demo-admin">' + IC('user', 'ic-sm') + 'Masuk sebagai Admin</button></div>';
      main.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-demo]'); if (!b) return;
        b.classList.add('is-loading');
        sukses(await API.call('auth.darurat', { user: b.dataset.demo, pass: 'demo' }));
      });
      return;
    }
    if (!cfg.success) {
      main.innerHTML = '';
      tampilErr(cfg.message + ' Pastikan GAS_URL di js/config.js benar dan Web App sudah di-deploy dengan akses "Anyone".');
      main.innerHTML = '<button class="btn btn-light btn-block" type="button" id="lgUlang">' + IC('refresh', 'ic-sm') + 'Coba lagi</button>';
      $('#lgUlang').onclick = () => renderLogin();
      return;
    }
    main.innerHTML = (c.clientId ? '<div class="gbtn-wrap" id="gbtn"><div class="sk" style="height:44px;width:260px;border-radius:999px"></div></div><div class="divider">atau</div>' :
      '<div class="alert alert-info">' + IC('info', 'ic-sm') + '<span>Login Google belum diaktifkan. Masuk dengan akses darurat, lalu isi <b>Google Client ID</b> di Pengaturan → Integrasi.</span></div>') + formDarurat;

    $('#fDarurat').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button');
      btn.classList.add('is-loading'); btn.innerHTML = IC('loader', 'ic-sm spin') + 'Memeriksa…';
      const f = Object.fromEntries(new FormData(e.target));
      const r = await API.call('auth.darurat', f);
      btn.classList.remove('is-loading'); btn.innerHTML = IC('key', 'ic-sm') + 'Masuk';
      sukses(r);
    });

    if (c.clientId) {
      try {
        await KL.loadScript('https://accounts.google.com/gsi/client');
        google.accounts.id.initialize({
          client_id: c.clientId,
          callback: async (resp) => {
            $('#gbtn').innerHTML = '<span class="sync-ind">' + IC('loader', 'ic-sm spin') + 'Memverifikasi akun Google…</span>';
            const r = await API.call('auth.google', { credential: resp.credential });
            if (!r.success) { google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'id', width: 300 }); }
            sukses(r);
          },
          ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true
        });
        $('#gbtn').innerHTML = '';
        google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'id', width: 300 });
      } catch (e) {
        $('#gbtn').innerHTML = '<p class="helper">Tombol Google gagal dimuat. Periksa koneksi, atau gunakan akses darurat.</p>';
      }
    }
  }

  // ============================================================
  //  SHELL (sidebar + topbar)
  // ============================================================
  const MENU = [
    { r: 'ringkasan', ic: 'dashboard', t: 'Ringkasan' },
    { r: 'konten', ic: 'package', t: 'Konten & Produk' },
    { r: 'kelas', ic: 'cap', t: 'Kelas & Video' },
    { r: 'leads', ic: 'users', t: 'Leads', badge: true },
    { r: 'export', ic: 'download', t: 'Export Data' },
    { r: 'log', ic: 'history', t: 'Log Aktivitas' },
    { sep: 'SUPERADMIN' },
    { r: 'pengaturan', ic: 'settings', t: 'Pengaturan', sup: true },
    { r: 'pengguna', ic: 'shield', t: 'Role Pengguna', sup: true }
  ];
  const isSuper = () => S.me && S.me.role === 'superadmin';
  const leadsBaru = () => S.leads.filter((l) => l.status_followup === 'Baru').length;
  const inisial = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();

  function renderShell() {
    const b = S.pengaturan || {};
    $('#app').innerHTML =
      '<aside class="side" id="side" aria-label="Menu admin"><div><a class="brand" href="#/ringkasan"><span class="brand-mark">' + (b.logo_url ? '<img src="' + esc(KL.imgUrl(b.logo_url)) + '" alt="">' : IC('sprout')) + '</span><span class="brand-name">' + esc(b.nama_brand || 'KaryaLokal') + '</span></a>' +
      '<nav id="snav">' + MENU.map((m) => {
        if (m.sep) return '<div class="nlab">' + m.sep + '</div>';
        const kunci = m.sup && !isSuper();
        return '<a class="nitem" href="#/' + m.r + '" data-r="' + m.r + '">' + IC(m.ic) + '<span>' + m.t + '</span>' +
          (m.badge ? '<span class="badge" id="badgeLeads"></span>' : '') + (kunci ? IC('lock', 'lockic') : '') + '</a>';
      }).join('') + '</nav></div>' +
      '<div class="side-foot"><a class="nitem" href="index.html" target="_blank" rel="noopener">' + IC('external') + '<span>Lihat Landing Page</span></a>' +
      '<button class="nitem out" type="button" id="btnOut">' + IC('logout') + '<span>Keluar</span></button></div></aside>' +
      '<div class="main">' + (API.DEMO ? '<div class="demo-bar">' + IC('info', 'ic-sm') + '<span><b>Mode demo</b> — perubahan hanya tersimpan di browser ini.</span><a href="#" id="demoReset">Reset data demo</a></div>' : '') + '<header class="top"><div class="top-l"><button class="icon-btn burger" type="button" id="btnBurger" aria-label="Buka menu">' + IC('menu') + '</button><h1 id="pgTitle">Ringkasan</h1></div>' +
      '<div class="top-r"><span class="sync-ind" id="syncInd" aria-live="polite"></span>' +
      '<a class="lp-link" href="index.html" target="_blank" rel="noopener"><span class="lbl">Lihat Landing Page</span>' + IC('external', 'ic-sm') + '</a>' +
      '<a class="icon-btn bell" href="#/leads" id="bell" aria-label="Leads baru">' + IC('bell') + '</a>' +
      '<button class="who" type="button" id="who" aria-haspopup="menu" aria-expanded="false"><span class="av-circle" id="whoAv"></span><span class="nm"><b id="whoNm"></b><span class="rpill" id="whoRole"></span></span></button></div></header>' +
      '<main class="content" id="content" tabindex="-1"></main></div>';
    setPending(0);
    perbaruiShell();
    $('#btnOut').onclick = konfirmasiKeluar;
    $('#btnBurger').onclick = () => bukaSide(true);
    $('#who').onclick = menuUser;
    $('#snav').addEventListener('click', () => bukaSide(false));
    const rs = $('#demoReset');
    if (rs) rs.onclick = async (e) => { e.preventDefault(); if (await Modal.confirm({ judul: 'Reset data demo?', pesan: 'Semua perubahan demo di browser ini akan dikembalikan ke data contoh awal.', ok: 'Reset', bahaya: true })) { w.DemoBackend && w.DemoBackend.reset(); store.del(KEY_DATA, true); location.reload(); } };
  }
  function perbaruiShell() {
    if (!$('#side')) return;
    const pb = S.pengaturan || {};
    const bn = $('.side .brand-name'), bm = $('.side .brand-mark');
    if (bn) bn.textContent = pb.nama_brand || 'KaryaLokal';
    if (bm) bm.innerHTML = pb.logo_url ? '<img src="' + esc(KL.imgUrl(pb.logo_url)) + '" alt="">' : IC('sprout');
    const n = leadsBaru();
    const bl = $('#badgeLeads');
    if (bl) { bl.textContent = n > 99 ? '99+' : n; bl.hidden = !n; }
    $('#bell').innerHTML = IC('bell') + (n ? '<span class="bdot">' + (n > 99 ? '99+' : n) + '</span>' : '');
    $('#bell').setAttribute('aria-label', n + ' leads baru belum ditindaklanjuti');
    const me = S.me || {};
    $('#whoAv').innerHTML = me.foto ? '<img src="' + esc(me.foto) + '" alt="">' : esc(inisial(me.nama || me.email));
    $('#whoNm').textContent = me.nama || me.email || '';
    $('#whoRole').textContent = me.role === 'superadmin' ? 'Superadmin' : 'Admin';
    $('#whoRole').className = 'rpill ' + (me.role || 'admin');
  }
  function bukaSide(buka) {
    const s = $('#side');
    if (!s) return;
    s.classList.toggle('open', buka);
    let scrim = $('.scrim');
    if (buka && !scrim) { scrim = d.createElement('div'); scrim.className = 'scrim'; scrim.onclick = () => bukaSide(false); d.body.appendChild(scrim); }
    if (!buka && scrim) scrim.remove();
  }
  function menuUser(e) {
    e.stopPropagation();
    const who = $('#who');
    let pop = $('.menu-pop');
    if (pop) { pop.remove(); who.setAttribute('aria-expanded', 'false'); return; }
    pop = d.createElement('div');
    pop.className = 'menu-pop';
    pop.setAttribute('role', 'menu');
    const me = S.me || {};
    pop.innerHTML = '<div style="padding:10px 12px 8px"><b style="display:block;font-size:14px">' + esc(me.nama || '') + '</b><span class="t-caption t-muted">' + esc(me.email || '') + '</span></div>' +
      (installEvt ? '<button type="button" role="menuitem" data-m="install">' + IC('phone', 'ic-sm') + 'Pasang aplikasi dashboard</button>' : '') +
      '<button type="button" role="menuitem" data-m="sync">' + IC('refresh', 'ic-sm') + 'Muat ulang data</button>' +
      '<button type="button" role="menuitem" class="danger" data-m="out">' + IC('logout', 'ic-sm') + 'Keluar</button>';
    who.parentElement.style.position = 'relative';
    who.parentElement.appendChild(pop);
    who.setAttribute('aria-expanded', 'true');
    const tutup = () => { pop.remove(); who.setAttribute('aria-expanded', 'false'); d.removeEventListener('click', tutup); };
    setTimeout(() => d.addEventListener('click', tutup), 0);
    pop.addEventListener('click', async (ev) => {
      const m = ev.target.closest('[data-m]'); if (!m) return;
      if (m.dataset.m === 'out') konfirmasiKeluar();
      if (m.dataset.m === 'sync') { await sync({ kunjungan: true }); renderUlang(); toast('Data diperbarui.', 'ok'); }
      if (m.dataset.m === 'install' && installEvt) { installEvt.prompt(); installEvt = null; }
    });
  }
  async function konfirmasiKeluar() {
    if (pending.n && !(await Modal.confirm({ judul: 'Masih menyimpan', pesan: 'Ada perubahan yang sedang disimpan. Tetap keluar?', ok: 'Keluar', bahaya: true }))) return;
    keluar();
  }

  // ============================================================
  //  ROUTER
  // ============================================================
  const PAGES = {};
  const Router = {
    cur: null, parts: [], editing: false,
    sedangEdit() { return this.editing; },
    parse() { const h = (location.hash || '').replace(/^#\/?/, ''); return h ? h.split('/').map(decodeURIComponent) : ['ringkasan']; },
    go(path) { location.hash = '#/' + path; },
    render() {
      const parts = this.parse();
      const p = PAGES[parts[0]] || PAGES.ringkasan;
      const el = $('#content');
      if (!el) return;
      this.cur = p; this.parts = parts; this.editing = false;
      $$('#snav .nitem').forEach((a) => {
        const on = a.dataset.r === (PAGES[parts[0]] ? parts[0] : 'ringkasan');
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      const judul = typeof p.title === 'function' ? p.title(parts) : p.title;
      $('#pgTitle').textContent = judul;
      d.title = judul + ' — Dashboard ' + ((S.pengaturan && S.pengaturan.nama_brand) || '');
      if (p.sup && !isSuper()) {
        const b2 = el.cloneNode(false); el.replaceWith(b2);
        b2.innerHTML = '<div class="box denied page-enter"><span class="lk">' + IC('lock') + '</span><h2 class="t-h2">Halaman ini hanya untuk Superadmin</h2>' +
          '<p class="t-muted">Hubungi Superadmin bila Anda memerlukan akses ke menu ini.</p><a class="btn btn-primary" href="#/ringkasan">Kembali ke Ringkasan</a></div>';
        return;
      }
      // elemen baru tiap render → listener halaman lama ikut terbuang (tidak menumpuk)
      const baru = el.cloneNode(false);
      baru.classList.remove('page-enter');
      el.replaceWith(baru);
      void baru.offsetWidth; baru.classList.add('page-enter');
      p.render(baru, parts.slice(1));
    }
  };
  function renderUlang() {
    if (!$('#content') || !Router.cur) return;
    const y = w.scrollY;
    Router.render();
    w.scrollTo(0, y);
    perbaruiShell();
  }
  w.addEventListener('hashchange', () => { if (S.token) { Router.render(); w.scrollTo(0, 0); $('#content') && $('#content').focus({ preventScroll: true }); } });
  w.addEventListener('beforeunload', (e) => { if (pending.n) { e.preventDefault(); e.returnValue = ''; } });
  w.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });

  // ============================================================
  //  GRAFIK — garis (1 seri, 1 sumbu) + tooltip crosshair
  // ============================================================
  function grafikGaris(el, data, opt) {
    opt = opt || {};
    const gambar = () => {
      const W = Math.max(280, el.clientWidth - 32), H = opt.tinggi || 240;
      const pad = { l: 36, r: 12, t: 14, b: 28 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const maxY = Math.max(1, ...data.map((p) => p.y));
      const step = Math.max(1, Math.ceil(maxY / 4 / (maxY > 20 ? 5 : 1)) * (maxY > 20 ? 5 : 1));
      const top = step * Math.ceil(maxY / step);
      const x = (i) => pad.l + (data.length < 2 ? iw / 2 : (i / (data.length - 1)) * iw);
      const y = (v) => pad.t + ih - (v / top) * ih;
      let grid = '', ax = '';
      for (let v = 0; v <= top; v += step) {
        grid += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
        ax += '<text x="' + (pad.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>';
      }
      const lab = Math.max(1, Math.ceil(data.length / Math.floor(iw / 64)));
      let xTerakhir = -1e9;
      data.forEach((p, i) => {
        const akhir = i === data.length - 1;
        if ((i % lab === 0 || akhir) && x(i) - xTerakhir >= 52) {
          ax += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="' + (akhir && data.length > 1 ? 'end' : i === 0 ? 'start' : 'middle') + '">' + esc(p.label) + '</text>';
          xTerakhir = x(i);
        }
      });
      const line = data.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.y).toFixed(1)).join(' ');
      const area = line + ' L' + x(data.length - 1).toFixed(1) + ' ' + y(0) + ' L' + x(0).toFixed(1) + ' ' + y(0) + ' Z';
      const gid = 'g' + Math.random().toString(36).slice(2, 7);
      const warna = opt.warna || '#B45309';
      el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(opt.label || 'Grafik') + '">' +
        '<defs><linearGradient id="' + gid + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + warna + '" stop-opacity=".18"/><stop offset="1" stop-color="' + warna + '" stop-opacity="0"/></linearGradient></defs>' +
        '<g class="grid">' + grid + '</g><g class="axis">' + ax + '</g>' +
        (data.length ? '<path d="' + area + '" fill="url(#' + gid + ')"/><path d="' + line + '" fill="none" stroke="' + warna + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' : '') +
        '<line class="xh" y1="' + pad.t + '" y2="' + (pad.t + ih) + '" stroke="#3B2412" stroke-opacity=".25" stroke-dasharray="3 3" visibility="hidden"/>' +
        '<circle class="pt" r="5" fill="' + warna + '" stroke="#fff" stroke-width="2" visibility="hidden"/>' +
        '<rect x="' + pad.l + '" y="0" width="' + iw + '" height="' + H + '" fill="transparent" class="hit"/></svg><div class="tip"></div>';
      const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), xh = el.querySelector('.xh'), pt = el.querySelector('.pt');
      const gerak = (cx) => {
        const r = svg.getBoundingClientRect();
        const px = (cx - r.left) * (W / r.width);
        const i = Math.max(0, Math.min(data.length - 1, Math.round(((px - pad.l) / iw) * (data.length - 1))));
        const p = data[i]; if (!p) return;
        xh.setAttribute('x1', x(i)); xh.setAttribute('x2', x(i)); xh.setAttribute('visibility', 'visible');
        pt.setAttribute('cx', x(i)); pt.setAttribute('cy', y(p.y)); pt.setAttribute('visibility', 'visible');
        tip.innerHTML = '<b>' + KL.angka(p.y) + ' ' + esc(opt.satuan || '') + '</b>' + esc(p.tip || p.label);
        tip.style.left = (16 + x(i) * (r.width / W)) + 'px';
        tip.style.top = (8 + y(p.y) * (r.height / H)) + 'px';
        tip.classList.add('on');
      };
      const hilang = () => { tip.classList.remove('on'); xh.setAttribute('visibility', 'hidden'); pt.setAttribute('visibility', 'hidden'); };
      const hit = el.querySelector('.hit');
      hit.addEventListener('pointermove', (e) => gerak(e.clientX));
      hit.addEventListener('pointerdown', (e) => gerak(e.clientX));
      hit.addEventListener('pointerleave', hilang);
    };
    gambar();
    if ('ResizeObserver' in w) {
      let lebar = el.clientWidth;
      const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - lebar) > 8 && el.isConnected) { lebar = el.clientWidth; gambar(); } else if (!el.isConnected) ro.disconnect(); });
      ro.observe(el);
    }
  }

  // ============================================================
  //  UTIL HALAMAN
  // ============================================================
  function paginasi(total, hal, per) {
    const n = Math.max(1, Math.ceil(total / per));
    hal = Math.min(Math.max(1, hal), n);
    const dari = total ? (hal - 1) * per + 1 : 0, sampai = Math.min(total, hal * per);
    let btn = '';
    const tampil = [];
    for (let i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - hal) <= 1) tampil.push(i);
    let prev = 0;
    tampil.forEach((i) => { if (i - prev > 1) btn += '<span style="padding:0 4px">…</span>'; btn += '<button type="button" data-pg="' + i + '"' + (i === hal ? ' aria-current="true"' : '') + '>' + i + '</button>'; prev = i; });
    return {
      hal, n, dari, sampai,
      html: '<div class="pager"><span>Menampilkan ' + dari + '–' + sampai + ' dari ' + KL.angka(total) + '</span><div class="pg">' +
        '<button type="button" data-pg="' + (hal - 1) + '"' + (hal <= 1 ? ' disabled' : '') + ' aria-label="Sebelumnya">' + IC('chevron-left', 'ic-sm') + '</button>' + btn +
        '<button type="button" data-pg="' + (hal + 1) + '"' + (hal >= n ? ' disabled' : '') + ' aria-label="Berikutnya">' + IC('chevron-right', 'ic-sm') + '</button></div></div>'
    };
  }
  /** Rentang tanggal: '7' | '30' | '90' | 'semua' | 'hari' | 'custom' → {dari, sampai} (yyyy-mm-dd) */
  function rentang(kode, dari, sampai) {
    const hariIni = KL.ymd(new Date());
    const mundur = (n) => KL.ymd(new Date(Date.now() - (n - 1) * 86400000));
    if (kode === 'hari') return { dari: hariIni, sampai: hariIni };
    if (kode === 'custom') return { dari: dari || mundur(30), sampai: sampai || hariIni };
    if (kode === 'semua') return { dari: '0000-01-01', sampai: '9999-12-31' };
    return { dari: mundur(Number(kode) || 30), sampai: hariIni };
  }
  function unduhBlob(nama, blob) {
    const a = d.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nama;
    d.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function csv(header, rows) {
    const sel = (v) => {
      let s = v == null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // cegah CSV/formula injection
      return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return '﻿' + [header].concat(rows).map((r) => r.map(sel).join(',')).join('\r\n');
  }

  /** Kompres gambar di browser → {mime, data(base64), size} */
  async function kompres(file, maxSisi) {
    maxSisi = maxSisi || 1600;
    const izin = ['image/jpeg', 'image/png', 'image/webp'];
    if (izin.indexOf(file.type) === -1) throw new Error('Format harus JPG, PNG, atau WebP.');
    if (file.size > 2 * 1024 * 1024) throw new Error('Ukuran melebihi 2 MB.');
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Berkas gambar rusak.')); i.src = url; });
      const k = Math.min(1, maxSisi / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = d.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const mime = file.type === 'image/png' && k === 1 && file.size < 400000 ? 'image/png' : 'image/webp';
      let data = cv.toDataURL(mime, 0.84);
      if (!/^data:image\/webp/.test(data) && mime === 'image/webp') data = cv.toDataURL('image/jpeg', 0.84); // Safari lama
      const m = data.match(/^data:([^;]+);base64,(.*)$/);
      const b64 = m[2];
      const ukuran = Math.round(b64.length * 0.75);
      if (ukuran > 2 * 1024 * 1024) throw new Error('Ukuran melebihi 2 MB setelah kompresi.');
      return { mime: m[1], data: b64, size: ukuran, preview: data };
    } finally { URL.revokeObjectURL(url); }
  }

  // ============================================================
  //  MULAI
  // ============================================================
  async function mulaiApp(baruMasuk) {
    renderShell();
    const cache = store.get(KEY_DATA, null, true);
    const punyaCache = cache && cache.ver && cache.me && S.me && cache.me.email === S.me.email;
    if (punyaCache && !baruMasuk) {
      terapkan(cache);
      renderShell(); Router.render();
      sync({ kunjungan: true });
      return;
    }
    $('#content').innerHTML = '<div class="stats4">' + '<div class="box scard"><div class="sk" style="height:40px;width:40px;border-radius:50%"></div><div class="sk" style="height:34px;width:60%"></div><div class="sk sk-line" style="width:40%"></div></div>'.repeat(4) + '</div>' +
      '<div class="grid-2"><div class="box" style="height:320px;padding:20px"><div class="sk" style="height:100%"></div></div><div class="box" style="height:320px;padding:20px"><div class="sk" style="height:100%"></div></div></div>';
    const r = await call('admin.boot', {});
    if (!r.success) {
      if (r.code === 'AUTH') return keluar(r.message);
      $('#content').innerHTML = '<div class="box denied">' + IC('wifi-off', 'ic-xl') + '<h2 class="t-h2">Dashboard belum bisa dimuat</h2><p class="t-muted">' + esc(r.message) + '</p><button class="btn btn-primary" type="button" id="bootUlang">' + IC('refresh', 'ic-sm') + 'Coba lagi</button></div>';
      $('#bootUlang').onclick = () => mulaiApp(true);
      return;
    }
    terapkan(r.data);
    terakhirSync = Date.now();
    store.set(KEY_SESI, { token: S.token, me: S.me });
    renderShell();
    Router.render();
    if (baruMasuk) toast('Selamat datang, ' + (S.me.nama || S.me.email) + '!', 'ok');
  }

  function init() {
    const sesi = store.get(KEY_SESI, null);
    if (sesi && sesi.token && sesi.me && (!sesi.me.exp || sesi.me.exp > Date.now())) {
      S.token = sesi.token; S.me = sesi.me;
      mulaiApp(false);
    } else {
      if (sesi) store.del(KEY_SESI);
      renderLogin(sesi ? 'Sesi Anda berakhir. Silakan masuk kembali.' : '');
    }
    if ('serviceWorker' in navigator && location.protocol === 'https:' && !API.DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  w.ADM = { S, PAGES, Router, kerja, call, sync, renderUlang, perbaruiShell, tanganiGagal, isSuper, leadsBaru, inisial, grafikGaris, paginasi, rentang, unduhBlob, csv, kompres, $, $$, setPending, simpanCache };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', () => setTimeout(init, 0)); else setTimeout(init, 0);
})(window, document);
