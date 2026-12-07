/* ============================================================
   core.js — utilitas bersama + klien REST API ke Apps Script
   ------------------------------------------------------------
   - POST selalu text/plain (anti CORS preflight GAS)
   - Request baca yang kembar menumpang promise yang sama
   - Mode DEMO otomatis bila GAS_URL kosong / ?demo=1
   ============================================================ */
(function (w, d) {
  'use strict';

  // ---------- Penyimpanan aman (bisa gagal di mode privat) ----------
  const store = {
    get(k, def, ses) { try { const v = (ses ? sessionStorage : localStorage).getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v, ses) { try { (ses ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); } catch (e) { /* penuh/diblokir */ } },
    del(k, ses) { try { (ses ? sessionStorage : localStorage).removeItem(k); } catch (e) { /* abaikan */ } }
  };

  // ---------- Format ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp ' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const angka = (n) => (Number(n) || 0).toLocaleString('id-ID');
  const TZ = 'Asia/Jakarta';
  function tgl(v, gaya) {
    if (!v) return '-';
    const dt = new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00:00+07:00' : v);
    if (isNaN(dt)) return String(v);
    const o = { timeZone: TZ };
    if (gaya === 'jam') Object.assign(o, { hour: '2-digit', minute: '2-digit' });
    else if (gaya === 'pendek') Object.assign(o, { day: '2-digit', month: 'short' });
    else if (gaya === 'lengkap') Object.assign(o, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    else Object.assign(o, { day: '2-digit', month: 'long', year: 'numeric' });
    return new Intl.DateTimeFormat('id-ID', o).format(dt);
  }
  /** 'yyyy-mm-dd' di zona Asia/Jakarta */
  function ymd(v) {
    const dt = v instanceof Date ? v : new Date(v);
    if (isNaN(dt)) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(dt);
  }
  function relatif(v) {
    const dt = new Date(v); const s = (Date.now() - dt) / 1000;
    if (isNaN(s)) return '-';
    if (s < 60) return 'baru saja';
    if (s < 3600) return Math.floor(s / 60) + ' mnt lalu';
    if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    if (s < 86400 * 7) return Math.floor(s / 86400) + ' hari lalu';
    return tgl(v, 'pendek');
  }
  const hp62 = (v) => {
    let s = String(v || '').replace(/[^\d+]/g, '');
    if (s[0] === '+') s = s.slice(1);
    if (s[0] === '0') s = '62' + s.slice(1);
    if (s[0] === '8') s = '62' + s;
    return s.replace(/\D/g, '');
  };
  const hpTampil = (v) => { const s = hp62(v); return s ? '+' + s.slice(0, 2) + ' ' + s.slice(2, 5) + '-' + s.slice(5, 9) + '-' + s.slice(9) : '-'; };
  const isiTpl = (t, v) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
  function ytId(u) {
    const m = String(u || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/);
    return m ? m[1] : '';
  }
  /** Tautan Drive biasa → tautan gambar langsung */
  function imgUrl(u) {
    const s = String(u || '').trim();
    const m = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    return m ? 'https://lh3.googleusercontent.com/d/' + m[1] : s;
  }

  // ---------- Placeholder gambar (SVG, tanpa jaringan) ----------
  const PAL = [['#F5C542', '#B45309'], ['#F7EFD8', '#4D7C0F'], ['#FDE7C2', '#B45309'], ['#E3F0CF', '#3F6212'], ['#F8D977', '#92400E']];
  function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function placeholder(label, w0, h0) {
    const W = w0 || 800, H = h0 || 600, seed = hashStr(String(label || 'x')), p = PAL[seed % PAL.length];
    const txt = esc(String(label || '').slice(0, 28));
    const leaf = 'M0 -40 C 28 -36 40 -8 0 40 C -40 -8 -28 -36 0 -40Z';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${p[0]}"/>` +
      `<circle cx="${W * 0.78}" cy="${H * 0.28}" r="${H * 0.36}" fill="#FFFBF0" opacity=".55"/>` +
      `<circle cx="${W * 0.18}" cy="${H * 0.92}" r="${H * 0.3}" fill="${p[1]}" opacity=".16"/>` +
      `<g transform="translate(${W * 0.16} ${H * 0.24}) rotate(${seed % 60 - 30}) scale(${H / 260})" fill="${p[1]}" opacity=".55"><path d="${leaf}"/></g>` +
      `<g transform="translate(${W * 0.86} ${H * 0.8}) rotate(${(seed % 50) + 20}) scale(${H / 380})" fill="#4D7C0F" opacity=".45"><path d="${leaf}"/></g>` +
      (txt ? `<text x="50%" y="54%" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${Math.round(H / 11)}" fill="#3B2412">${txt}</text>` : '') + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function avatarPh(nama) {
    const ini = String(nama || '?').trim().split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
    const p = PAL[hashStr(String(nama)) % PAL.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${p[0]}"/><text x="50%" y="60%" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="36" fill="${p[1]}">${esc(ini)}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  // Gambar gagal dimuat → ganti placeholder hangat
  d.addEventListener('error', (e) => {
    const el = e.target;
    if (!el || el.tagName !== 'IMG' || el.dataset.fb) return;
    el.dataset.fb = '1';
    el.src = el.classList.contains('avatar') ? avatarPh(el.alt) : placeholder(el.alt);
  }, true);

  // ---------- Toast ----------
  function toast(pesan, tipe, aksi) {
    let box = d.querySelector('.toasts');
    if (!box) { box = d.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); d.body.appendChild(box); }
    const t = d.createElement('div');
    tipe = tipe || 'ok';
    const ik = { ok: 'check-circle', err: 'alert-circle', info: 'info', warn: 'alert-triangle' }[tipe] || 'info';
    t.className = 'toast toast-' + tipe;
    t.innerHTML = w.IC(ik) + '<div>' + esc(pesan) + '</div>' + (aksi ? '<button class="t-act" type="button">' + esc(aksi.label) + '</button>' : '');
    if (aksi) t.querySelector('.t-act').onclick = () => { aksi.fn(); tutup(); };
    box.appendChild(t);
    const tutup = () => { t.classList.add('out'); setTimeout(() => t.remove(), 220); };
    setTimeout(tutup, tipe === 'err' ? 6500 : 3800);
    return tutup;
  }

  // ---------- Modal ----------
  const Modal = {
    stack: [],
    open(html, opt) {
      opt = opt || {};
      const root = d.createElement('div');
      root.className = 'modal-root';
      root.innerHTML = '<div class="modal-overlay" data-close></div><div class="modal ' + (opt.cls || '') + '" role="dialog" aria-modal="true"' +
        (opt.label ? ' aria-label="' + esc(opt.label) + '"' : '') + '>' +
        (opt.noClose ? '' : '<button class="icon-btn sm modal-close" type="button" data-close aria-label="Tutup">' + w.IC('x') + '</button>') + html + '</div>';
      const prevFocus = d.activeElement;
      const close = () => {
        if (!root.isConnected) return;
        root.remove();
        Modal.stack = Modal.stack.filter((m) => m !== api);
        if (!Modal.stack.length) d.body.classList.remove('no-scroll');
        if (prevFocus && prevFocus.focus) prevFocus.focus();
        opt.onClose && opt.onClose();
      };
      const api = { root, el: root.querySelector('.modal'), close };
      root.addEventListener('click', (e) => { if (e.target.closest('[data-close]') && !opt.lock) close(); });
      d.body.appendChild(root);
      d.body.classList.add('no-scroll');
      Modal.stack.push(api);
      setTimeout(() => { const f = root.querySelector('[autofocus], .modal input, .modal button:not(.modal-close)'); f && f.focus({ preventScroll: true }); }, 30);
      return api;
    },
    closeTop() { const m = Modal.stack[Modal.stack.length - 1]; m && m.close(); },
    confirm(o) {
      return new Promise((res) => {
        const m = Modal.open(
          '<div style="display:flex;gap:16px;align-items:flex-start">' +
          '<span style="flex-shrink:0;width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:' + (o.bahaya ? 'var(--b-err-bg);color:var(--error)' : 'var(--surface-container);color:var(--primary)') + '">' + w.IC(o.ikon || (o.bahaya ? 'alert-triangle' : 'info')) + '</span>' +
          '<div><h2 class="modal-title" style="font-size:22px">' + esc(o.judul) + '</h2><p class="t-muted" style="margin-top:6px">' + esc(o.pesan || '') + '</p></div></div>' +
          '<div class="modal-actions"><button class="btn btn-light" data-x="0">' + esc(o.batal || 'Batal') + '</button>' +
          '<button class="btn ' + (o.bahaya ? 'btn-danger' : 'btn-primary') + '" data-x="1">' + esc(o.ok || 'Ya, lanjutkan') + '</button></div>',
          { cls: 'modal-confirm', onClose: () => res(false) }
        );
        m.el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-x]');
          if (!b) return;
          const v = b.dataset.x === '1';
          res(v); m.close(); // resolve dulu: close() memicu onClose → res(false)
        });
      });
    }
  };
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && Modal.stack.length) Modal.closeTop(); });

  // ---------- Muat skrip dinamis ----------
  const _scripts = {};
  function loadScript(src) {
    if (_scripts[src]) return _scripts[src];
    _scripts[src] = new Promise((ok, no) => {
      const s = d.createElement('script'); s.src = src; s.async = true;
      s.onload = ok; s.onerror = () => { delete _scripts[src]; no(new Error('Gagal memuat ' + src)); };
      d.head.appendChild(s);
    });
    return _scripts[src];
  }

  // ---------- Klien API ----------
  const CFG = w.APP_CONFIG || {};
  const GAS_URL = String(CFG.GAS_URL || '').trim();
  const DEMO = !/^https:\/\/script\.google(usercontent)?\.com\//.test(GAS_URL) || /[?&]demo=1\b/.test(location.search);
  const BACA = /^(publik\.konten|auth\.config|auth\.me|admin\.(boot|sync)|statistik\.)/;
  const inflight = {};
  let epoch = 0;

  async function demoBackend() {
    if (!w.DemoBackend) await loadScript((CFG.BASE || '') + 'js/demo.js?v=' + (CFG.VERSI || '1'));
    return w.DemoBackend;
  }

  async function kirim(action, data, opt) {
    if (DEMO) { const be = await demoBackend(); return be.handle({ action, data, token: opt.token }); }
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const to = setTimeout(() => ctrl && ctrl.abort(), opt.timeout || 30000);
    try {
      let res;
      if (opt.get) {
        const q = new URLSearchParams(Object.assign({ action }, data || {}));
        res = await fetch(GAS_URL + '?' + q.toString(), { signal: ctrl && ctrl.signal, redirect: 'follow' });
      } else {
        res = await fetch(GAS_URL, {
          method: 'POST', redirect: 'follow', signal: ctrl && ctrl.signal,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action, data: data || {}, token: opt.token || undefined })
        });
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      return j && typeof j === 'object' ? j : { success: false, message: 'Respons server tidak valid.' };
    } catch (e) {
      const off = typeof navigator !== 'undefined' && navigator.onLine === false;
      return {
        success: false, code: 'NET',
        message: off ? 'Anda sedang offline. Periksa koneksi internet.' : (e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Gagal terhubung ke server. Coba lagi.')
      };
    } finally { clearTimeout(to); }
  }

  /** Panggil API. opt: {token, get, timeout, retry} */
  function call(action, data, opt) {
    opt = opt || {};
    if (!BACA.test(action)) { epoch++; return kirim(action, data, opt); }
    const k = epoch + '|' + action + '|' + JSON.stringify(data || {}) + '|' + (opt.token || '');
    if (inflight[k]) return inflight[k];
    const p = kirim(action, data, opt).then((r) => {
      if (!r.success && r.code === 'NET' && opt.retry !== 0) return new Promise((ok) => setTimeout(ok, 900)).then(() => kirim(action, data, opt));
      return r;
    });
    inflight[k] = p;
    p.finally(() => delete inflight[k]);
    return p;
  }

  /** Kirim tanpa menunggu (tetap terkirim walau halaman berpindah) */
  function beacon(action, data) {
    if (DEMO) { demoBackend().then((be) => be.handle({ action, data })).catch(() => {}); return; }
    try {
      fetch(GAS_URL, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, data: data || {} }) });
    } catch (e) { /* abaikan */ }
  }

  w.KL = { store, esc, rupiah, angka, tgl, ymd, relatif, hp62, hpTampil, isiTpl, ytId, imgUrl, placeholder, avatarPh, toast, Modal, loadScript };
  w.API = { call, beacon, DEMO, URL: GAS_URL };
})(window, document);
