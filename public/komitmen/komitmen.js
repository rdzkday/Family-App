/*
 * Komitmen — Fase 4a baca & cari + Fase 4b usul (baru/ubah/cabut/keterangan), Lembar Pengesahan & TTD (claude/komitmen-brief.md §6, §8, §9).
 * Data dari aksi `komitmen.list`, disimpan di cache HP (localStorage) supaya baca & cari jalan offline.
 * Mode demo / belum terhubung: mulai kosong, tersimpan di HP ini saja (k_km_demo2).
 */
(function () {
  'use strict';
  var C = KantongCore;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penuh / diblokir */ } }
  };
  (function () { if (LS.get('k_theme', 'dark') === 'light') document.documentElement.setAttribute('data-theme', 'light'); })();

  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function tgl(iso) { // '2026-10-12...' -> '12 Okt 2026'
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] + ' ' + m[1] : '';
  }
  function agoLabel(ms) {
    var d = Math.round((Date.now() - ms) / 60000);
    return d < 1 ? 'baru saja' : d < 60 ? d + ' menit lalu' : d < 1440 ? Math.round(d / 60) + ' jam lalu' : Math.round(d / 1440) + ' hari lalu';
  }
  function toast(msg) {
    var el = $('#toast'); el.textContent = msg; el.className = 'toast show';
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.className = 'toast'; }, 2200);
  }
  var ICON = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13 7l4 4"/></svg>'
  };

  // ================= mode demo: mulai kosong =================
  // Hanya user (untuk tanda tangan); bab, pasal, dan lembar dibuat sendiri lewat "+ Pasal baru".
  function demoSeed() {
    return {
      Buku: [{ id: 'riki', nama: 'Riki', tipe: 'Pribadi', pemilik: 'riki', urutan: 1 }, { id: 'istri', nama: 'Febie', tipe: 'Pribadi', pemilik: 'istri', urutan: 2 }],
      Users: [{ id: 'riki', nama: 'Riki', buku: 'riki' }, { id: 'istri', nama: 'Febie', buku: 'istri' }],
      KomitmenBab: [], KomitmenPasal: [], KomitmenVersi: [], KomitmenKeterangan: [], Pengesahan: [], Evaluasi: []
    };
  }

  // ================= state =================
  var conn = LS.get('k_conn', null), boot = LS.get('k_boot', null);
  var remote = !!(conn && conn.mode !== 'demo' && conn.api && conn.token);
  var demo = !remote;
  var cache = remote ? LS.get('k_komitmen', null) : null;   // { data, at }
  var S = { data: null, q: '', filter: 'semua', tab: 'kesepakatan', status: '', fokus: null };
  var ME = (boot && boot.user) || { id: 'riki', nama: 'Riki', buku: 'riki' };

  // mode demo: data disimpan di HP supaya isian tetap ada setelah reload
  var DEMO_KEY = 'k_km_demo2';
  function demoStore() { return C.memoryStore(LS.get(DEMO_KEY, null) || demoSeed()); }
  function demoData() { return C.handle(demoStore(), ME, 'komitmen.list', {}, new Date().toISOString()); }
  function aksi(action, payload, sebagai) { // Promise. Mode contoh: di HP; mode terhubung: kirim ke server lalu muat ulang daftar
    if (demo) {
      try {
        var st = demoStore(), res = C.handle(st, sebagai || ME, action, payload, new Date().toISOString());
        LS.set(DEMO_KEY, st.data); S.data = demoData();
        return Promise.resolve(res);
      } catch (e) { return Promise.reject(e); }
    }
    return post(action, payload).then(function (res) {
      return fetchList().then(function (d) { S.data = d; cache = { data: d, at: Date.now() }; LS.set('k_komitmen', cache); S.status = ''; return res; },
        function () { return res; });
    }, function (e) { if (e.offline) e.message = /^pengesahan\.sign/.test(action) ? 'Butuh koneksi internet untuk menandatangani.' : 'Tidak ada koneksi. Usulan belum terkirim.'; throw e; });
  }
  function baca(action, payload) { // aksi baca tanpa mengubah data (riwayat)
    if (demo) { try { return Promise.resolve(C.handle(demoStore(), ME, action, payload, new Date().toISOString())); } catch (e) { return Promise.reject(e); } }
    return post(action, payload);
  }
  function resetDemo() { try { localStorage.removeItem(DEMO_KEY); } catch (e) { /* abaikan */ } S.data = demoData(); location.hash = ''; render(); toast('Data demo dikosongkan'); }
  function adaSimulasi() { return !!LS.get(DEMO_KEY, null); }
  function fetchList() { return post('komitmen.list', {}); }
  function post(action, payload) {
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 30000);
    return fetch(conn.api, {
      method: 'POST', redirect: 'follow', signal: ctrl.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: conn.token, action: action, payload: payload || {} })
    }).then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('Server membalas ' + r.status); return r.json(); },
      function () { clearTimeout(timer); var e = new Error('Tidak ada koneksi'); e.offline = true; throw e; })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Gagal'); return j.data; });
  }
  function load() {
    if (demo) { S.data = demoData(); render(); return; }
    if (cache) S.data = cache.data;
    S.status = cache ? 'Memuat…' : 'Memuat kesepakatan…';
    render();
    fetchList().then(function (d) {
      S.data = d; cache = { data: d, at: Date.now() }; LS.set('k_komitmen', cache); S.status = ''; S.offlinePertama = false; render();
    }, function (e) {
      S.status = cache ? 'Offline · data ' + agoLabel(cache.at) : (e.offline ? 'Butuh internet untuk memuat pertama kali.' : e.message);
      S.offlinePertama = !cache && !!e.offline;
      render();
    });
  }

  // ================= util tampilan =================
  function babOf(id) { return (S.data.bab || []).filter(function (b) { return b.id === id; })[0]; }
  function lolosFilter(p) {
    switch (S.filter) {
      case 'usulan': return p.status === 'usulan' || p.ada_usulan;
      case 'dicabut': return p.status === 'dicabut';
      default: return p.status !== 'dicabut';
    }
  }
  function waktuLabel(p) {
    if (p.status === 'dicabut') return p.dicabut ? 'Dicabut ' + tgl(p.dicabut.tanggal) : 'Dicabut';
    if (p.status === 'usulan') return 'Usulan · belum berlaku';
    if (!p.berlaku_sejak) return '';
    return (p.versi >= 2 ? 'Diubah ' : 'Berlaku sejak ') + tgl(p.berlaku_sejak);
  }
  function sumberLabel(p) {
    if (p.sumber === 'pranikah' || p.sumber_asal === 'pranikah') return 'Perjanjian Pranikah';
    if (p.sumber === 'luar_evaluasi') return 'Di luar evaluasi';
    var s = S.data.pengesahan[p.pengesahan_id];
    return s && s.jenis === 'evaluasi' ? s.judul : 'Evaluasi';
  }
  function lokasiLabel(l) {
    return { judul: 'di judul', kata_kunci: 'di kata kunci', rujukan: 'di rujukan asli', keterangan: 'di keterangan', pembuka: 'di teks' }[l.di] ||
      (l.di === 'ayat' ? 'di ayat (' + (l.idx + 1) + ')' : '');
  }
  // highlight: cocokkan versi ternormalisasi (tanpa huruf besar/aksen) lalu petakan balik ke teks asli
  function hl(text, q) {
    text = String(text == null ? '' : text);
    var toks = C.normCari(q).split(' ').filter(Boolean);
    if (!toks.length) return esc(text);
    var norm = '', map = [];
    for (var i = 0; i < text.length; i++) { var n = C.normCari(text.charAt(i)) || (text.charAt(i) === ' ' ? ' ' : ''); for (var j = 0; j < n.length; j++) { norm += n.charAt(j); map.push(i); } }
    var on = new Array(text.length + 1).join('0').split('').map(Number);
    toks.forEach(function (t) {
      var re = new RegExp(/^\d+$/.test(t) ? '(^|[^0-9])(' + t + ')(?![0-9])' : '()(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'g'), m;
      while ((m = re.exec(norm))) {
        var a = m.index + m[1].length, b = a + m[2].length - 1;
        for (var k = map[a]; k <= map[b]; k++) on[k] = 1;
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    var out = '', open = false;
    for (var x = 0; x < text.length; x++) {
      if (on[x] && !open) { out += '<mark>'; open = true; }
      if (!on[x] && open) { out += '</mark>'; open = false; }
      out += esc(text.charAt(x));
    }
    return out + (open ? '</mark>' : '');
  }
  function potong(text, q) { // cuplikan di sekitar kata yang cocok
    var t = String(text || ''), toks = C.normCari(q).split(' ').filter(Boolean), nt = C.normCari(t), pos = -1;
    toks.forEach(function (k) { var i = nt.indexOf(k); if (i >= 0 && (pos < 0 || i < pos)) pos = i; });
    if (pos > 48) { var s = t.lastIndexOf(' ', pos - 30); return '…' + t.slice(s > 0 ? s + 1 : pos - 30); }
    return t;
  }
  // ---- catatan kaki: istilah definisi di dalam teks jadi pemicu, isinya tampil sebagai catatan kaki ----
  function istilahDef(exclId) {
    var out = [];
    S.data.pasal.forEach(function (d) {
      if (d.tipe !== 'definisi' || d.status !== 'berlaku' || d.id === exclId) return;
      var kata = [d.judul.replace(/\([^)]*\)/g, ' ').replace(/^\[[^\]]*\]\s*/, '').trim()], k = /\(([^)]+)\)/.exec(d.judul);
      if (k) kata.push(k[1].trim());
      kata.forEach(function (t) { if (t.length >= 3) out.push({ kata: t, def: d }); });
    });
    return out.sort(function (a, b) { return b.kata.length - a.kata.length; });
  }
  function fnTeks(text, q, ctx) {
    text = String(text == null ? '' : text);
    if (!ctx || !ctx.terms.length) return hl(text, q);
    var hits = [];
    ctx.terms.forEach(function (t) {
      var re = new RegExp('(^|[^A-Za-z0-9])(' + t.kata.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z0-9])', 'gi'), m;
      while ((m = re.exec(text))) {
        var a = m.index + m[1].length, b = a + m[2].length;
        if (!hits.some(function (h) { return a < h.b && b > h.a; })) hits.push({ a: a, b: b, def: t.def });
        if (re.lastIndex === m.index) re.lastIndex++;
      }
    });
    hits.sort(function (x, y) { return x.a - y.a; });
    var out = '', pos = 0;
    hits.forEach(function (h) {
      var n = ctx.order.indexOf(h.def.id); if (n < 0) { ctx.order.push(h.def.id); n = ctx.order.length - 1; }
      out += hl(text.slice(pos, h.a), q) + '<button type="button" class="fn" data-fn="' + esc(h.def.id) + '" aria-label="Arti ' + esc(h.def.judul) + ', catatan kaki ' + (n + 1) + '">' + hl(text.slice(h.a, h.b), q) + '<sup>' + (n + 1) + '</sup></button>';
      pos = h.b;
    });
    return out + hl(text.slice(pos), q);
  }
  function fnDaftar(ctx) {
    if (!ctx || !ctx.order.length) return '';
    return '<aside class="fn-list" aria-label="Catatan kaki"><div class="lbl">Catatan kaki · arti istilah</div><ol>' + ctx.order.map(function (id, i) {
      var d = S.data.pasal.filter(function (x) { return x.id === id; })[0];
      return '<li id="fn-' + (i + 1) + '"><b>' + esc(d.judul) + '</b> ' + esc(d.ayat.join(' ')) + ' <a href="#p/' + d.nomor + '">Buka</a></li>';
    }).join('') + '</ol></aside>';
  }
  function bukaFootnote(d) {
    var sh = bukaSheet(d.judul, '<ol class="ayat">' + d.ayat.map(function (a, i) { return '<li><span class="n">' + (d.ayat.length > 1 ? '(' + (i + 1) + ')' : '') + '</span><p>' + esc(a) + '</p></li>'; }).join('') + '</ol>' +
      '<p><a class="link" href="#p/' + d.nomor + '" data-buka>Buka definisi lengkap</a></p>');
    $('[data-buka]', sh.el).addEventListener('click', function () { sh.tutup(true); });
  }
  function bahasan(n) { return S.data.pasal.filter(function (x) { return x.nomor === n; })[0]; }
  function labelBab(p) { // pengganti "Pasal N": nama bab / jenis dokumen
    if (p.sumber_asal === 'pranikah') return p.rujukan_asli || 'Perjanjian Pranikah';
    if (p.tipe === 'definisi') return 'Definisi';
    var b = babOf(p.bab_id); return b ? b.judul : '';
  }
  function tags(p, besar) {
    var h = '';
    if (p.sumber_asal === 'pranikah') h += '<span class="tag">' + ICON.lock + 'Pranikah</span>';
    if (p.tipe === 'definisi') h += '<span class="tag">Definisi</span>';
    else if (besar) h += '<span class="tag">Kesepakatan</span>';
    if (p.status === 'usulan') h += '<span class="tag garis">Usulan</span>';
    else if (p.ada_usulan) h += '<span class="tag garis">Ada usulan</span>';
    if (p.status === 'dicabut') h += '<span class="tag">Dicabut</span>';
    return h;
  }
  function ttdSvg(d) {
    return '<svg viewBox="0 0 300 120" aria-hidden="true"><path d="' + esc(d) + '" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  // ================= daftar =================
  function rowHtml(p, hit) {
    var q = hit ? S.q : '', snip = p.pembuka || p.ayat[0] || '', lok = '';
    if (hit) {
      var l = hit.lokasi.filter(function (x) { return x.di === 'ayat' || x.di === 'keterangan' || x.di === 'pembuka'; })[0];
      if (l) snip = potong(l.di === 'ayat' ? p.ayat[l.idx] : l.di === 'pembuka' ? p.pembuka : p.keterangan[l.idx].isi, q);
      lok = lokasiLabel(hit.lokasi[0]);
    }
    var cur = String(currentNomor()) === String(p.nomor);
    return '<a class="row' + (p.status === 'usulan' ? ' usulan' : '') + (p.status === 'dicabut' ? ' dicabut' : '') + '" href="#p/' + p.nomor + '"' +
      (cur ? ' aria-current="true"' : '') + (hit ? ' data-fokus="' + esc(JSON.stringify(hit.lokasi[0])) + '"' : '') + '>' +
      '<div class="r1"><span class="jd">' + hl(p.judul, q) + '</span>' + tags(p) + '</div>' +
      (snip ? '<p class="snip">' + hl(snip, q) + '</p>' : '') +
      '<div class="meta">' + (hit && labelBab(p) ? '<span>' + esc(labelBab(p)) + '</span>' : '') + (lok ? '<span class="lok">' + esc(lok) + '</span>' : '') + '<span>' + esc(waktuLabel(p)) + '</span></div></a>';
  }
  function listBab(items) {
    var by = {}; items.forEach(function (p) { (by[p.bab_id] = by[p.bab_id] || []).push(p); });
    var urut = (S.data.bab || []).map(function (b) { return b.id; });
    Object.keys(by).forEach(function (id) { if (urut.indexOf(id) < 0) urut.push(id); });
    return urut.filter(function (id) { return by[id]; }).map(function (id) {
      var b = babOf(id);
      return '<section class="bab" aria-label="' + esc(b ? b.judul : 'Lainnya') + '"><h2 class="bab-h">' + esc(b ? b.judul : 'Lainnya') + '</h2>' +
        '<div class="rows">' + by[id].map(function (p) { return rowHtml(p); }).join('') + '</div></section>';
    }).join('');
  }
  function listPranikah(items) {
    if (!items.length) return '<div class="km-empty"><p>Belum ada isi perjanjian pranikah di sini.</p></div>';
    return '<p class="info-doc">Dokumen terpisah: teks asli perjanjian pranikah. Tidak bisa diubah, bisa diberi keterangan.</p>' + listBab(items);
  }
  function hurufAwal(s) { var c = C.normCari(String(s).replace(/^\[[^\]]*\]\s*/, '')).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; }
  function listAz(items) {
    var defs = items.filter(function (p) { return p.tipe === 'definisi'; })
      .sort(function (a, b) { return C.normCari(a.judul).localeCompare(C.normCari(b.judul), 'id'); });
    if (!defs.length) return '<div class="km-empty"><p>Belum ada definisi di daftar ini.</p></div>';
    var by = {}; defs.forEach(function (p) { var h = hurufAwal(p.judul); (by[h] = by[h] || []).push(p); });
    var huruf = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
    return '<p class="info-doc">Di dalam bahasan, kata yang punya definisi bertanda angka kecil. Ketuk untuk melihat artinya sebagai catatan kaki.</p><div class="az"><div class="az-list">' + huruf.filter(function (h) { return by[h]; }).map(function (h) {
      return '<section class="bab"><h2 class="az-h" id="az-' + (h === '#' ? 'lain' : h) + '">' + h + '</h2><div class="rows">' + by[h].map(function (p) { return rowHtml(p); }).join('') + '</div></section>';
    }).join('') + '</div><nav class="az-index" aria-label="Indeks huruf">' + huruf.map(function (h) {
      return '<button type="button" data-az="' + (h === '#' ? 'lain' : h) + '"' + (by[h] ? '' : ' disabled') + ' aria-label="Huruf ' + h + '">' + h + '</button>';
    }).join('') + '</nav></div>';
  }
  function hasilCari() {
    var semua = S.data.pasal, hits = C.cariKomitmen(semua, S.q).filter(function (h) { return lolosFilter(h.pasal); });
    var note = '';
    var html = note ? '<div class="km-note" role="status">' + note + '</div>' : '';
    if (!hits.length) {
      if (!note) html += emptyIl('kosong-pencarian', 'Tidak ada bahasan tentang “' + esc(S.q) + '”.', { cls: 'km-empty', role: 'status', size: 'sm',
        extra: '<p><button type="button" class="link" id="usul-dari-cari">Jadikan usulan bahasan baru</button></p>' });
      return html;
    }
    return html + '<p class="bab-h" role="status">' + hits.length + ' bahasan ditemukan</p><div class="rows">' + hits.map(function (h) { return rowHtml(h.pasal, h); }).join('') + '</div>';
  }
  function itemsHtml() {
    if (!S.data) return S.offlinePertama ? emptyIl('status-offline', esc(S.status), { cls: 'km-empty' })
      : '<div class="km-empty"><p>' + esc(S.status || 'Memuat…') + '</p></div>';
    if (!S.data.pasal.length) {
      return emptyIl('kosong-komitmen', 'Belum ada kesepakatan. Tulis yang pertama lewat <b>+ Bahasan baru</b>.', { cls: 'km-empty' });
    }
    if (S.q.trim()) return hasilCari();
    var def = S.tab === 'definisi', pra = S.tab === 'pranikah';
    var items = S.data.pasal.filter(function (p) {
      if (!lolosFilter(p)) return false;
      if (pra) return p.sumber_asal === 'pranikah';
      return p.sumber_asal !== 'pranikah' && (p.tipe === 'definisi') === def;
    });
    if (!items.length) return '<div class="km-empty"><p>' + ({ usulan: 'Tidak ada usulan yang menunggu.', dicabut: 'Belum ada yang dicabut.' }[S.filter] ||
      (pra ? 'Belum ada perjanjian pranikah di sini.' : def ? 'Belum ada definisi.' : 'Belum ada kesepakatan di sini.')) + '</p></div>';
    return pra ? listPranikah(items) : def ? listAz(items) : listBab(items);
  }
  function jumlahLabel(d) {
    var k = 0, f = 0, pr = 0;
    d.pasal.forEach(function (p) { if (p.status === 'berlaku') { if (p.sumber_asal === 'pranikah') pr++; else if (p.tipe === 'definisi') f++; else k++; } });
    return k + ' kesepakatan · ' + f + ' definisi' + (pr ? ' · ' + pr + ' pranikah' : '') + ' berlaku';
  }
  function listHtml() {
    var d = S.data, FIL = [['semua', 'Semua'], ['usulan', 'Usulan'], ['dicabut', 'Dicabut']];
    return '<header class="ph"><a class="ph-back" href="../" aria-label="Kembali ke Beranda">' + ICON.back + '</a>' +
      '<div class="ph-text"><h1>Komitmen</h1><p class="ph-sub">' + (d ? jumlahLabel(d) : '&nbsp;') + '</p></div>' +
      (S.status ? '<span class="km-status" role="status">' + esc(S.status) + '</span>' : '') + '</header>' +
      lembarDaftarHtml(d) +
      '<form class="km-search" role="search" id="cari-form"><label for="cari" class="hidden">Cari bahasan</label>' + ICON.search +
      '<input class="input" id="cari" type="search" placeholder="Cari kata" autocomplete="off" enterkeyhint="search" value="' + esc(S.q) + '">' +
      '<button type="button" class="clear' + (S.q ? '' : ' hidden') + '" id="cari-x" aria-label="Hapus pencarian">' + ICON.x + '</button></form>' +
      '<div class="chips" role="group" aria-label="Filter">' + FIL.map(function (f) {
        return '<button type="button" class="chip" data-filter="' + f[0] + '" aria-pressed="' + (S.filter === f[0]) + '">' + f[1] + '</button>';
      }).join('') + '</div>' +
      (S.q.trim() ? '' : '<div class="seg" role="group" aria-label="Modul"><button type="button" data-tab="kesepakatan" aria-pressed="' + (S.tab !== 'definisi') + '">Kesepakatan</button>' +
        '<button type="button" data-tab="definisi" aria-pressed="' + (S.tab === 'definisi') + '">Definisi A–Z</button>' +
        '<button type="button" data-tab="pranikah" aria-pressed="' + (S.tab === 'pranikah') + '">Pranikah</button></div>') +
      '<button type="button" class="btn baru" id="pasal-baru"' + (S.data ? '' : ' disabled') + '>+ Bahasan baru</button>' +
      '<div id="items">' + itemsHtml() + '</div>';
  }

  // ================= halaman pasal =================
  function currentNomor() { var m = /^#p\/(\d+)/.exec(location.hash); return m ? +m[1] : 0; }
  function pasalHtml(n) {
    var p = S.data && S.data.pasal.filter(function (x) { return x.nomor === n; })[0];
    if (!p) {
      return '<div class="pasal"><div class="pasal-top"><a class="back" href="#" aria-label="Kembali ke daftar">' + ICON.back + '</a></div>' +
        (S.data ? '<p class="km-empty">Bahasan ini tidak ada.</p>' : '<p class="km-empty">Memuat…</p>') + '</div>';
    }
    var q = S.fokus ? S.q : '', sah = S.data.pengesahan[p.pengesahan_id], w = waktuLabel(p);
    var fx = { terms: istilahDef(p.id), order: [] };
    var info = '';
    if (p.sumber_asal === 'pranikah') info += '<p class="info">Dokumen perjanjian pranikah, terpisah dari kesepakatan kita. Teks asli tidak bisa diubah, bisa diberi keterangan.</p>';
    if (p.status === 'usulan') info += '<p class="info kuning">Usulan. Belum berlaku sampai ditandatangani berdua.</p>';
    else if (p.ada_usulan) info += '<p class="info kuning">Ada usulan perubahan yang menunggu tanda tangan.</p>';
    if (p.status === 'dicabut' && p.dicabut) info += '<p class="info">Dicabut ' + esc(tgl(p.dicabut.tanggal)) + (p.dicabut.alasan ? ' · Alasan: ' + esc(p.dicabut.alasan) : '') + '</p>';
    var lihat = (p.terkait || []).length ? '<div class="lihat">Bahasan terkait: ' + p.terkait.map(function (x) {
      var t = bahasan(x); return t ? '<a href="#p/' + x + '">' + esc(t.judul) + (t.sumber_asal === 'pranikah' ? ' (pranikah)' : '') + '</a>' : '';
    }).filter(Boolean).join(', ') + '</div>' : '';
    var ttd = sah && sah.status === 'sah' ? '<div class="ttd" aria-label="' + esc('Disahkan ' + tgl(p.berlaku_sejak) + ' oleh ' + namaPasangan()) + '">' +
      '<figure>' + ttdSvg(sah.ttd_riki) + '<figcaption>' + esc(namaSlot('riki')) + '</figcaption></figure>' +
      '<figure>' + ttdSvg(sah.ttd_febie) + '<figcaption>' + esc(namaSlot('febie')) + '</figcaption></figure></div>' : '';
    var bisaUsul = p.status === 'berlaku' && !p.ada_usulan;
    var acts = [];
    if (bisaUsul && !p.terkunci) acts.push(['ubah', 'Ubah'], ['cabut', 'Cabut']);
    if (bisaUsul) acts.push(['ket', '+ Keterangan']);
    acts.push(['riwayat', 'Riwayat']);
    var tarik = p.status === 'usulan' && p.sumber_asal === 'app' ? '<button type="button" class="btn small ghost" id="tarik" data-id="' + esc(p.id) + '">Tarik usulan</button>' : '';
    var lembarLink = (p.lembar_usulan || []).map(function (id) {
      var l = lembarById(id); return l ? '<a class="btn small kuning" href="#s/' + esc(id) + '">' + ICON.pen + 'Buka lembar: ' + esc(l.judul) + '</a>' : '';
    }).join('');
    var tunda = (p.ditunda || []).length ? '<div class="tunda"><div class="lbl">Ditunda ke evaluasi berikutnya</div>' + p.ditunda.map(function (t) {
      return '<div class="tunda-i"><span>' + esc({ ubah: 'Perubahan', cabut: 'Pencabutan', baru: 'Bahasan baru', keterangan: 'Keterangan' }[t.jenis] || 'Usulan') +
        (t.alasan ? ': ' + esc(t.alasan) : '') + '</span><button type="button" class="btn small ghost" data-ulang="' + esc(t.id) + '">Ajukan lagi</button></div>';
    }).join('') + '</div>' : '';
    var html = '<article class="pasal' + (p.status === 'dicabut' ? ' dicabut' : '') + '" aria-labelledby="pasal-judul">' +
      '<div class="pasal-top"><a class="back" href="#" aria-label="Kembali ke daftar">' + ICON.back + '</a><span class="no">' + esc(labelBab(p)) + '</span></div>' +
      '<h2 id="pasal-judul">' + hl(p.judul, q) + '</h2><div class="tags">' + tags(p, true) + '</div>' +
      (p.rujukan_asli ? '<div class="rujukan">' + hl(p.rujukan_asli, q) + '</div>' : '') + info +
      (p.pembuka ? '<p class="pembuka" id="pembuka">' + fnTeks(p.pembuka, q, fx) + '</p>' : '') +
      '<ol class="ayat">' + p.ayat.map(function (a, i) {
        return '<li id="ayat-' + i + '"><span class="n">(' + (i + 1) + ')</span><p>' + fnTeks(a, q, fx) + '</p></li>';
      }).join('') + '</ol>' +
      p.keterangan.map(function (k, i) {
        return '<div class="ket" id="ket-' + i + '"><div class="lbl">Keterangan · disahkan ' + esc(tgl(k.berlaku_sejak)) + '</div><p>' + fnTeks(k.isi, q, fx) + '</p>' +
          (bisaUsul ? '<div class="ket-acts"><button type="button" class="link" data-ket-ganti="' + esc(k.id) + '">Ganti</button><button type="button" class="link" data-ket-cabut="' + esc(k.id) + '">Cabut</button></div>' : '') + '</div>';
      }).join('') + '<!--FN-->' + lihat + tunda +
      '<div class="pasal-foot"><div class="m">' + (w ? '<b>' + esc(w) + '</b>' : '') + (p.versi ? ' · Versi ' + p.versi : '') + ' · ' + esc(sumberLabel(p)) +
      (sah && sah.status === 'sah' ? '<br>Disahkan ' + esc(tgl(p.berlaku_sejak)) + ' · ' + esc(namaPasangan()) : '') + '</div>' + ttd + '</div>' +
      '<div class="pasal-acts">' + lembarLink + tarik + acts.map(function (a) { return '<button type="button" class="btn small" data-pact="' + a[0] + '" data-id="' + esc(p.id) + '">' + a[1] + '</button>'; }).join('') +
      (p.ada_usulan && p.status === 'berlaku' ? '<span class="cap">Selesaikan usulan yang ada dulu sebelum mengusulkan perubahan lain.</span>' : '') + '</div></article>';
    return html.replace('<!--FN-->', fnDaftar(fx));
  }
  function users() { return (boot && boot.users) || [{ id: 'riki', nama: 'Riki', buku: 'riki' }, { id: 'istri', nama: 'Febie', buku: 'istri' }]; }
  function namaSlot(slot) { var u = users().filter(function (x) { return C.slotTtd(x) === slot; })[0]; return u ? u.nama : (slot === 'riki' ? 'Riki' : 'Febie'); }
  function namaPasangan() { return namaSlot('riki') + ' & ' + namaSlot('febie'); }

  // ================= form pasal baru (usulan) =================
  function bukaFormBaru(awal) {
    awal = awal || {};
    var F = { tipe: awal.tipe || 'kesepakatan', ayat: [''] };
    var babs = S.data.bab || [];
    var scrim = document.createElement('div'); scrim.className = 'scrim';
    var sh = document.createElement('div'); sh.className = 'sheet km-form'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'fb-h');
    sh.innerHTML = '<div class="grab"></div><div class="sheet-h"><h3 id="fb-h">Bahasan baru</h3><button type="button" class="iconbtn" data-close aria-label="Tutup">' + ICON.x + '</button></div>' +
      '<p class="fb-sub">Disimpan sebagai <b>Usulan</b>. Berlaku setelah ditandatangani berdua.</p>' +
      '<form id="fb" novalidate>' +
      '<div class="field"><span class="lbl">Jenis</span><div class="seg" role="group" aria-label="Jenis bahasan">' +
        '<button type="button" data-tipe="kesepakatan">Kesepakatan</button><button type="button" data-tipe="definisi">Definisi</button></div></div>' +
      '<div class="field"><label for="fb-judul" id="fb-judul-l"></label><input class="input" id="fb-judul" maxlength="120" autocomplete="off" value="' + esc(awal.judul || '') + '"></div>' +
      '<div class="field" id="fb-bab-w"><label for="fb-bab">Bab (topik)</label><select class="input" id="fb-bab">' +
        babs.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc(b.judul) + '</option>'; }).join('') +
        '<option value="__baru">+ Bab baru…</option></select>' +
        '<input class="input hidden" id="fb-bab-baru" placeholder="Nama bab baru, misal Pengasuhan Anak" maxlength="60" autocomplete="off" aria-label="Nama bab baru"></div>' +
      '<div class="field"><span class="lbl" id="fb-ayat-l">Isi ayat</span><div id="fb-ayat"></div>' +
        '<button type="button" class="btn small ghost" id="fb-ayat-add">+ Tambah ayat</button></div>' +
      '<div class="field"><label for="fb-kunci">Kata kunci <span class="opt">(opsional, pisahkan dengan koma)</span></label><input class="input" id="fb-kunci" placeholder="misal: uang, belanja" autocomplete="off"></div>' +
      '<div class="field"><label for="fb-alasan">Alasan <span class="opt">(opsional)</span></label><input class="input" id="fb-alasan" placeholder="Kenapa bahasan ini perlu" autocomplete="off"></div>' +
      '<p class="fb-err" id="fb-err" role="alert"></p>' +
      '<button type="submit" class="btn">Simpan sebagai usulan</button></form>';
    document.body.appendChild(scrim); document.body.appendChild(sh);
    requestAnimationFrame(function () { scrim.classList.add('show'); sh.classList.add('show'); });
    var prevFocus = document.activeElement;
    function tutup() {
      scrim.classList.remove('show'); sh.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { scrim.remove(); sh.remove(); if (prevFocus && prevFocus.focus) prevFocus.focus(); }, 280);
    }
    function onKey(e) { if (e.key === 'Escape') tutup(); }
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('click', tutup);
    $('[data-close]', sh).addEventListener('click', tutup);
    function syncAyat() { $$('#fb-ayat textarea', sh).forEach(function (t, i) { F.ayat[i] = t.value; }); }
    function drawAyat() {
      $('#fb-ayat', sh).innerHTML = F.ayat.map(function (a, i) {
        return '<div class="fb-ayat"><span class="n">(' + (i + 1) + ')</span><textarea class="input" rows="2" aria-label="Ayat ' + (i + 1) + '" placeholder="' +
          (i ? 'Ayat berikutnya' : F.tipe === 'definisi' ? 'misal: Selingkuh adalah …' : 'misal: Kami sepakat …') + '">' + esc(a) + '</textarea>' +
          (F.ayat.length > 1 ? '<button type="button" class="iconbtn" data-del="' + i + '" aria-label="Hapus ayat ' + (i + 1) + '">' + ICON.x + '</button>' : '') + '</div>';
      }).join('');
      $$('[data-del]', sh).forEach(function (b) { b.addEventListener('click', function () { syncAyat(); F.ayat.splice(+b.getAttribute('data-del'), 1); drawAyat(); }); });
    }
    function drawTipe() {
      var def = F.tipe === 'definisi';
      $$('[data-tipe]', sh).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tipe') === F.tipe)); });
      $('#fb-judul-l', sh).textContent = def ? 'Istilah' : 'Judul';
      $('#fb-judul', sh).placeholder = def ? 'misal: Waktu pribadi' : 'misal: Tabungan darurat';
      $('#fb-bab-w', sh).classList.toggle('hidden', def);
      drawAyat();
    }
    $$('[data-tipe]', sh).forEach(function (b) { b.addEventListener('click', function () { syncAyat(); F.tipe = b.getAttribute('data-tipe'); drawTipe(); }); });
    var sel = $('#fb-bab', sh), babBaru = $('#fb-bab-baru', sh);
    if (!babs.length) sel.value = '__baru';
    function syncBab() { babBaru.classList.toggle('hidden', sel.value !== '__baru'); }
    sel.addEventListener('change', function () { syncBab(); if (sel.value === '__baru') babBaru.focus(); });
    syncBab();
    $('#fb-ayat-add', sh).addEventListener('click', function () { syncAyat(); F.ayat.push(''); drawAyat(); var t = $$('#fb-ayat textarea', sh); t[t.length - 1].focus(); });
    drawTipe();
    $('#fb', sh).addEventListener('submit', function (e) {
      e.preventDefault(); syncAyat();
      var errEl = $('#fb-err', sh), btn = $('#fb button[type=submit]', sh);
      errEl.textContent = ''; btn.disabled = true; btn.textContent = 'Menyimpan…';
      aksi('komitmen.usul_baru', {
          tipe: F.tipe, judul: $('#fb-judul', sh).value, ayat: F.ayat,
          bab_id: sel.value === '__baru' ? '' : sel.value, bab_baru: sel.value === '__baru' ? babBaru.value : '',
          kata_kunci: $('#fb-kunci', sh).value, alasan: $('#fb-alasan', sh).value
        }).then(function (r) {
          tutup(); S.q = ''; S.fokus = null; prevFocus = null;
          toast('Usulan “' + $('#fb-judul', sh).value.trim() + '” tersimpan');
          if (location.hash === '#p/' + r.nomor) render(); else location.hash = '#p/' + r.nomor;
        }, function (ex) { errEl.textContent = ex.message; btn.disabled = false; btn.textContent = 'Simpan sebagai usulan'; });
    });
    setTimeout(function () { $('#fb-judul', sh).focus(); }, 300);
  }

  // ================= lembar pengesahan & TTD (Fase 4b) =================
  function lembarById(id) { return S.data && (S.data.menunggu || []).filter(function (l) { return l.id === id; })[0]; }
  function currentLembar() { var m = /^#s\/([\w-]+)/.exec(location.hash); return m ? m[1] : ''; }
  function slotUser(slot) { return users().filter(function (u) { return C.slotTtd(u) === slot; })[0] || { id: slot === 'riki' ? 'riki' : 'istri', nama: namaSlot(slot), buku: slot === 'riki' ? 'riki' : 'istri' }; }
  function lembarDaftarHtml(d) {
    if (!d || !(d.menunggu || []).length) return '';
    var slot = d.slot_saya || C.slotTtd(ME), lain = slot === 'riki' ? 'febie' : 'riki';
    return '<section class="lembar-list" aria-labelledby="ll-h"><h2 class="bab-h" id="ll-h">' + ICON.pen + (d.menunggu_ttd ? d.menunggu_ttd + ' lembar menunggu tanda tanganmu' : 'Lembar pengesahan') + '</h2>' +
      '<div class="rows">' + d.menunggu.map(function (l) {
        var st = l['ttd_' + slot] ? 'Menunggu tanda tangan ' + namaSlot(lain) : l['ttd_' + lain] ? namaSlot(lain) + ' sudah menandatangani. Giliranmu.' : 'Belum ada tanda tangan';
        return '<a class="row' + (l['ttd_' + slot] ? '' : ' usulan') + '" href="#s/' + esc(l.id) + '"><div class="r1"><span class="jd">' + esc(l.judul) + '</span><span class="tag">' + l.items.length + ' item</span></div>' +
          '<div class="meta"><span>' + esc(st) + '</span></div></a>';
      }).join('') + '</div></section>';
  }
  var JENIS_LBL = { baru: 'Bahasan baru', ubah: 'Perubahan', cabut: 'Pencabutan' };
  function itemLembarHtml(it, l) {
    var ket = it.jenis_item === 'keterangan';
    var lbl = ket ? { baru: 'Keterangan baru', ganti: 'Ganti keterangan', cabut: 'Cabut keterangan' }[it.jenis] : JENIS_LBL[it.jenis];
    var daftar = function (arr, cls) { return arr.length ? '<ol class="ayat ' + cls + '">' + arr.map(function (a, i) { return '<li><span class="n">' + (ket ? '' : '(' + (i + 1) + ')') + '</span><p>' + esc(a) + '</p></li>'; }).join('') + '</ol>' : ''; };
    var isi = '';
    if (it.jenis === 'cabut') isi = '<div class="bv"><div class="bv-l">Yang dicabut</div>' + daftar(it.sebelum.length ? it.sebelum : it.sesudah, 'lama') + '</div>';
    else if (it.sebelum.length) isi = '<div class="bv"><div class="bv-l">Sebelum</div>' + daftar(it.sebelum, 'lama') + '</div><div class="bv"><div class="bv-l">Sesudah</div>' + daftar(it.sesudah, 'baru') + '</div>';
    else isi = '<div class="bv">' + daftar(it.sesudah, 'baru') + '</div>';
    if (it.pembuka) isi = '<p class="pembuka">' + esc(it.pembuka) + '</p>' + isi;
    var tk = ((bahasan(it.nomor) || { terkait: [] }).terkait || []).map(bahasan).filter(function (t) { return t && t.status !== 'dicabut'; });
    var cek = tk.length ? '<div class="lihat">Cek juga bahasan terkait: ' + tk.map(function (t) { return '<a href="#p/' + t.nomor + '">' + esc(t.judul) + '</a>'; }).join(', ') + '</div>' : '';
    return '<div class="li-item"><div class="li-h"><span class="tag kuning">' + esc(lbl) + '</span><a href="#p/' + it.nomor + '" class="li-no">' + esc(it.judul) + '</a></div>' + isi +
      (it.alasan ? '<p class="li-alasan"><b>Alasan:</b> ' + esc(it.alasan) + '</p>' : '') + cek +
      (l.status === 'menunggu' ? '<button type="button" class="btn small ghost" data-defer="' + esc(it.id) + '">Diskusikan dulu</button>' : '') + '</div>';
  }
  function lembarHtml(id) {
    var l = lembarById(id);
    var top = '<div class="pasal-top"><a class="back" href="#" aria-label="Kembali ke daftar">' + ICON.back + '</a><span class="no">Lembar Pengesahan</span></div>';
    if (!l) return '<div class="pasal">' + top + '<p class="km-empty">' + (S.data ? 'Lembar ini sudah sah, dibatalkan, atau tidak ada.' : 'Memuat…') + '</p></div>';
    var slot = S.data.slot_saya || C.slotTtd(ME);
    var pernyataan = 'Kami, ' + namaSlot('riki') + ' dan ' + namaSlot('febie') + ', sudah membaca semua perubahan di lembar ini dan menyepakatinya dengan sadar, tanpa paksaan. ' +
      'Kami berkomitmen menjalankannya bersama sampai kami sepakat mengubahnya lagi.';
    var kotak = ['riki', 'febie'].map(function (sl) {
      var d = l['ttd_' + sl], milikku = sl === slot, bisa = !d && (milikku || demo);
      return '<div class="ttd-box' + (d ? ' isi' : '') + '"><div class="ttd-nm">' + esc(namaSlot(sl)) + (milikku ? ' (kamu)' : '') + '</div>' +
        (d ? ttdSvg(d) + '<div class="ttd-at">' + esc(tgl(l['ttd_' + sl + '_at'])) + '</div>'
          : bisa ? '<button type="button" class="btn small kuning" data-sign="' + sl + '">' + ICON.pen + 'Tanda tangani' + (milikku ? '' : ' (simulasi)') + '</button>'
          : '<div class="ttd-wait">Menunggu tanda tangan ' + esc(namaSlot(sl)) + '</div>') + '</div>';
    }).join('');
    var lain = slot === 'riki' ? 'febie' : 'riki';
    var st = l['ttd_' + slot] ? 'Menunggu tanda tangan ' + namaSlot(lain) + '.' : l['ttd_' + lain] ? namaSlot(lain) + ' sudah menandatangani. Giliranmu.' : 'Baca semua item, lalu tanda tangani. Berlaku setelah kalian berdua tanda tangan.';
    return '<article class="pasal lembar" aria-labelledby="lb-h">' + top + '<h2 id="lb-h">' + esc(l.judul) + '</h2>' +
      '<p class="info kuning" role="status">' + esc(st) + '</p>' +
      '<div class="li-list">' + l.items.map(function (it) { return itemLembarHtml(it, l); }).join('') + '</div>' +
      '<blockquote class="pernyataan">' + esc(pernyataan) + '</blockquote>' +
      '<div class="ttd-grid">' + kotak + '</div>' +
      '<p class="cap">Tanda tangan di app adalah tanda komitmen pribadi berdua, bukan tanda tangan elektronik resmi.' + (l.items.length > 1 ? ' "Diskusikan dulu" mengeluarkan item dari lembar; tanda tangan yang sudah ada perlu diulang.' : '') + '</p></article>';
  }

  // ---------- sheet umum ----------
  function bukaSheet(judul, isiHtml, kelas) {
    var scrim = document.createElement('div'); scrim.className = 'scrim';
    var sh = document.createElement('div'); sh.className = 'sheet km-form ' + (kelas || ''); sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'sh-h');
    sh.innerHTML = '<div class="grab"></div><div class="sheet-h"><h3 id="sh-h">' + esc(judul) + '</h3><button type="button" class="iconbtn" data-close aria-label="Tutup">' + ICON.x + '</button></div>' + isiHtml;
    document.body.appendChild(scrim); document.body.appendChild(sh);
    requestAnimationFrame(function () { scrim.classList.add('show'); sh.classList.add('show'); });
    var prev = document.activeElement;
    var api = { el: sh, tutup: function (tanpaFokus) {
      scrim.classList.remove('show'); sh.classList.remove('show'); document.removeEventListener('keydown', onKey);
      setTimeout(function () { scrim.remove(); sh.remove(); if (!tanpaFokus && prev && prev.focus && document.contains(prev)) prev.focus(); }, 280);
    } };
    function onKey(e) { if (e.key === 'Escape') api.tutup(); }
    document.addEventListener('keydown', onKey);
    scrim.addEventListener('click', function () { api.tutup(); });
    $('[data-close]', sh).addEventListener('click', function () { api.tutup(); });
    return api;
  }
  function kirimForm(sh, btnLabel, action, payload, sukses) {
    var errEl = $('.fb-err', sh.el), btn = $('button[type=submit]', sh.el);
    errEl.textContent = ''; btn.disabled = true; btn.textContent = 'Menyimpan…';
    aksi(action, payload).then(function (r) { sh.tutup(true); sukses(r); }, function (ex) { errEl.textContent = ex.message; btn.disabled = false; btn.textContent = btnLabel; });
  }
  function keLembar(r, pesan) { toast(pesan); var h = '#s/' + r.pengesahan_id; if (location.hash === h) render(); else location.hash = h; }

  // ---------- Ubah pasal ----------
  function bukaFormUbah(p) {
    var ayat = p.ayat.slice();
    var sh = bukaSheet('Ubah: ' + p.judul, '<p class="fb-sub">Isi lama tetap berlaku sampai perubahan ditandatangani berdua.</p>' +
      '<form novalidate><div class="field"><span class="lbl">Isi ayat</span><div class="fb-ayat-w"></div><button type="button" class="btn small ghost" data-add>+ Tambah ayat</button></div>' +
      '<div class="field"><label for="fu-alasan">Alasan <span class="opt">(wajib, 1 kalimat cukup)</span></label><input class="input" id="fu-alasan" maxlength="200" autocomplete="off" placeholder="Kenapa perlu diubah"></div>' +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">Simpan usulan perubahan</button></form>');
    var w = $('.fb-ayat-w', sh.el);
    function sync() { $$('textarea', w).forEach(function (t, i) { ayat[i] = t.value; }); }
    function draw() {
      w.innerHTML = ayat.map(function (a, i) {
        return '<div class="fb-ayat"><span class="n">(' + (i + 1) + ')</span><textarea class="input" rows="3" aria-label="Ayat ' + (i + 1) + '">' + esc(a) + '</textarea>' +
          (ayat.length > 1 ? '<button type="button" class="iconbtn" data-del="' + i + '" aria-label="Hapus ayat ' + (i + 1) + '">' + ICON.x + '</button>' : '') + '</div>';
      }).join('');
      $$('[data-del]', w).forEach(function (b) { b.addEventListener('click', function () { sync(); ayat.splice(+b.getAttribute('data-del'), 1); draw(); }); });
    }
    draw();
    $('[data-add]', sh.el).addEventListener('click', function () { sync(); ayat.push(''); draw(); var t = $$('textarea', w); t[t.length - 1].focus(); });
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault(); sync();
      kirimForm(sh, 'Simpan usulan perubahan', 'komitmen.usul_ubah', { pasal_id: p.id, ayat: ayat, alasan: $('#fu-alasan', sh.el).value }, function (r) { keLembar(r, 'Usulan perubahan tersimpan'); });
    });
    setTimeout(function () { var t = $('textarea', w); if (t) t.focus(); }, 300);
  }
  // ---------- Cabut pasal ----------
  function bukaFormCabut(p) {
    var sh = bukaSheet('Cabut: ' + p.judul, '<p class="fb-sub">Bahasan tetap ada di arsip "Dicabut". Berlaku setelah ditandatangani berdua.</p>' +
      '<form novalidate><div class="field"><label for="fc-alasan">Alasan <span class="opt">(wajib)</span></label><textarea class="input" id="fc-alasan" rows="3" maxlength="300" placeholder="Kenapa bahasan ini dicabut"></textarea></div>' +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">Usulkan pencabutan</button></form>');
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault();
      kirimForm(sh, 'Usulkan pencabutan', 'komitmen.usul_cabut', { pasal_id: p.id, alasan: $('#fc-alasan', sh.el).value }, function (r) { keLembar(r, 'Usulan pencabutan tersimpan'); });
    });
    setTimeout(function () { $('#fc-alasan', sh.el).focus(); }, 300);
  }
  // ---------- Keterangan: baru / ganti / cabut ----------
  function bukaFormKet(p, jenis, lama) {
    jenis = jenis || 'baru';
    var judul = { baru: 'Keterangan: ', ganti: 'Ganti keterangan: ', cabut: 'Cabut keterangan: ' }[jenis] + p.judul;
    var label = jenis === 'cabut' ? 'Usulkan pencabutan' : 'Simpan usulan keterangan';
    var sh = bukaSheet(judul, '<p class="fb-sub">' + (jenis === 'cabut' ? 'Keterangan ini akan dicabut setelah ditandatangani berdua.' : 'Menjelaskan cara kalian menjalankan bahasan ini tanpa mengubah teks aslinya. Berlaku setelah ditandatangani berdua.') + '</p>' +
      (lama ? '<div class="ket"><div class="lbl">Keterangan sekarang</div><p>' + esc(lama.isi) + '</p></div>' : '') +
      '<form novalidate>' + (jenis === 'cabut' ? '' : '<div class="field"><label for="fk-isi">' + (jenis === 'ganti' ? 'Keterangan baru' : 'Isi keterangan') + '</label><textarea class="input" id="fk-isi" rows="4" maxlength="2000">' + esc(jenis === 'ganti' ? lama.isi : '') + '</textarea></div>') +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">' + label + '</button></form>');
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault();
      var isi = $('#fk-isi', sh.el);
      kirimForm(sh, label, 'komitmen.usul_keterangan', { pasal_id: p.id, jenis: jenis, menggantikan_id: lama ? lama.id : '', isi: isi ? isi.value : '' },
        function (r) { keLembar(r, 'Usulan keterangan tersimpan'); });
    });
    setTimeout(function () { var t = $('#fk-isi', sh.el); if (t) t.focus(); }, 300);
  }
  // ---------- Riwayat ----------
  function bukaRiwayat(p) {
    var sh = bukaSheet('Riwayat: ' + p.judul, '<div class="rw" aria-live="polite"><p class="fb-sub">Memuat…</p></div>');
    var box = $('.rw', sh.el);
    var ST = { berlaku: 'Berlaku', digantikan: 'Digantikan', usulan: 'Usulan', ditunda: 'Ditunda', dicabut: 'Dicabut' };
    baca('komitmen.history', { pasal_id: p.id }).then(function (r) {
      box.innerHTML = r.riwayat.length ? r.riwayat.map(function (x) {
        var ket = x.jenis_item === 'keterangan';
        var judul = ket ? { baru: 'Keterangan', ganti: 'Keterangan (ganti)', cabut: 'Cabut keterangan' }[x.jenis] : 'Versi ' + x.versi + ' · ' + (JENIS_LBL[x.jenis] || '');
        var isi = ket ? '<p>' + esc(x.isi) + '</p>' : x.jenis === 'cabut' ? '' : (x.pembuka ? '<p class="pembuka">' + esc(x.pembuka) + '</p>' : '') + '<ol class="ayat">' + x.ayat.map(function (a, i) { return '<li><span class="n">(' + (i + 1) + ')</span><p>' + esc(a) + '</p></li>'; }).join('') + '</ol>';
        return '<div class="rw-i ' + esc(x.status) + '"><div class="rw-h"><b>' + esc(judul) + '</b><span class="tag' + (x.status === 'berlaku' ? ' kuning' : '') + '">' + esc(ST[x.status] || x.status) + '</span></div>' +
          '<div class="rw-m">' + esc(x.berlaku_sejak ? 'Disahkan ' + tgl(x.berlaku_sejak) : 'Diusulkan ' + tgl(x.dibuat_at)) + (x.pengesahan_judul ? ' · ' + esc(x.pengesahan_judul) : '') + '</div>' +
          isi + (x.alasan ? '<p class="li-alasan"><b>Alasan:</b> ' + esc(x.alasan) + '</p>' : '') + '</div>';
      }).join('') : '<p class="fb-sub">Belum ada riwayat.</p>';
    }, function (e) { box.innerHTML = '<p class="fb-err">' + esc(e.offline ? 'Butuh koneksi internet untuk melihat riwayat.' : e.message) + '</p>'; });
  }
  // ---------- Kotak tanda tangan (gambar dengan jari) ----------
  function bukaPadTtd(l, slot) {
    var simulasi = slot !== (S.data.slot_saya || C.slotTtd(ME));
    var sh = bukaSheet('Tanda tangan ' + namaSlot(slot) + (simulasi ? ' (simulasi)' : ''), '<p class="fb-sub">' + esc(l.judul) + ' · ' + l.items.length + ' item</p>' +
      '<div class="pad-w"><canvas class="pad" width="600" height="240" aria-label="Kotak tanda tangan. Gambar tanda tanganmu di sini."></canvas><span class="pad-ph">Gambar tanda tanganmu di sini</span></div>' +
      '<p class="fb-err" role="alert"></p><div class="pad-acts"><button type="button" class="btn ghost" data-ulang>Ulangi</button><button type="button" class="btn kuning" data-simpan disabled>Simpan tanda tangan</button></div>', 'pad-sheet');
    var cv = $('canvas', sh.el), ctx = cv.getContext('2d'), garis = [], cur = null;
    var warna = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#fff';
    function titik(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 3000) / 10, Math.round((e.clientY - r.top) / r.height * 1200) / 10]; }
    function gambar() {
      ctx.clearRect(0, 0, cv.width, cv.height); ctx.strokeStyle = warna; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      garis.forEach(function (g) { ctx.beginPath(); g.forEach(function (t, i) { var x = t[0] * 2, y = t[1] * 2; if (i) ctx.lineTo(x, y); else { ctx.moveTo(x, y); ctx.lineTo(x + .1, y); } }); ctx.stroke(); });
      var ada = garis.length > 0;
      $('[data-simpan]', sh.el).disabled = !ada; $('.pad-ph', sh.el).style.display = ada ? 'none' : '';
    }
    cv.addEventListener('pointerdown', function (e) { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [titik(e)]; garis.push(cur); gambar(); });
    cv.addEventListener('pointermove', function (e) { if (!cur) return; var t = titik(e), a = cur[cur.length - 1]; if (Math.abs(t[0] - a[0]) + Math.abs(t[1] - a[1]) < 1.2) return; cur.push(t); gambar(); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function () { cur = null; }); });
    $('[data-ulang]', sh.el).addEventListener('click', function () { garis = []; gambar(); });
    $('[data-simpan]', sh.el).addEventListener('click', function () {
      var d = garis.map(function (g) { return 'M' + g[0].join(' ') + (g.length > 1 ? ' L' + g.slice(1).map(function (t) { return t.join(' '); }).join(' ') : ' L' + (g[0][0] + .1) + ' ' + g[0][1]); }).join(' ');
      var btn = this, errEl = $('.fb-err', sh.el); btn.disabled = true; btn.textContent = 'Menyimpan…'; errEl.textContent = '';
      aksi('pengesahan.sign', { id: l.id, ttd: d, isi_hash: l.isi_hash, slot: slot }, simulasi ? slotUser(slot) : null).then(function (r) {
        sh.tutup(true);
        if (r.sah) { toast('Sah! Semua item di lembar ini berlaku hari ini'); location.hash = ''; }
        else { toast('Tanda tangan tersimpan'); render(); }
      }, function (ex) { errEl.textContent = ex.message; btn.disabled = false; btn.textContent = 'Simpan tanda tangan'; });
    });
    gambar();
  }

  // ================= render & event =================
  var root = $('#km');
  function render() {
    var n = currentNomor(), sid = currentLembar();
    root.setAttribute('data-view', n || sid ? 'pasal' : 'list');
    var y = window.scrollY;
    var bar = document.getElementById('km-demo');
    if (demo && !bar) { bar = document.createElement('div'); bar.id = 'km-demo'; bar.className = 'demo-bar'; root.parentNode.insertBefore(bar, root); }
    if (bar && !demo) { bar.remove(); bar = null; }
    if (bar) bar.innerHTML = 'Mode demo, data hanya di HP ini.' + (conn ? ' <button type="button" id="demo-keluar">Keluar</button>' : ' <a href="../">Masuk</a>') +
      (adaSimulasi() ? ' <button type="button" id="demo-reset">Kosongkan</button>' : '');
    root.innerHTML = '<div class="km-list">' + listHtml() + '</div><div class="km-detail">' +
      (n ? pasalHtml(n) : sid ? lembarHtml(sid) : '<div class="km-empty"><p>Pilih bahasan untuk membaca isinya.</p></div>') + '</div>';
    bind();
    if (!n && !sid) window.scrollTo(0, y);
  }
  function renderItems() { // ketik di kolom cari: hanya daftar yang diperbarui, fokus input tetap
    var it = $('#items'); if (!it) return render();
    it.innerHTML = itemsHtml();
    $('#cari-x').classList.toggle('hidden', !S.q);
    var seg = $('.km-list .seg');
    if (!!S.q.trim() === !!seg) { var v = $('#cari').value, pos = $('#cari').selectionStart; render(); var c = $('#cari'); c.focus(); c.value = v; c.setSelectionRange(pos, pos); return; }
    bindRows();
  }
  function bindRows() {
    var uc = $('#usul-dari-cari', root); if (uc) uc.addEventListener('click', function () { bukaFormBaru({ judul: S.q.trim() }); });
    $$('.row[data-fokus]', root).forEach(function (a) {
      a.addEventListener('click', function () { try { S.fokus = JSON.parse(a.getAttribute('data-fokus')); } catch (e) { S.fokus = null; } });
    });
    $$('.row:not([data-fokus])', root).forEach(function (a) { a.addEventListener('click', function () { S.fokus = null; }); });
    $$('[data-az]', root).forEach(function (b) { b.addEventListener('click', function () {
      var el = document.getElementById('az-' + b.getAttribute('data-az')); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }); });
  }
  function bind() {
    var inp = $('#cari');
    inp.addEventListener('input', function () { S.q = inp.value; renderItems(); });
    $('#cari-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!S.q.trim() || !S.data) return;
      var hits = C.cariKomitmen(S.data.pasal, S.q).filter(function (h) { return lolosFilter(h.pasal); });
      if (hits.length) { S.fokus = hits[0].tingkat === 0 ? null : hits[0].lokasi[0]; location.hash = '#p/' + hits[0].pasal.nomor; inp.blur(); }
    });
    $('#cari-x').addEventListener('click', function () { S.q = ''; S.fokus = null; render(); $('#cari').focus(); });
    $$('[data-filter]', root).forEach(function (b) { b.addEventListener('click', function () { S.filter = b.getAttribute('data-filter'); LS.set('k_km_ui', { filter: S.filter, tab: S.tab }); render(); }); });
    $$('[data-tab]', root).forEach(function (b) { b.addEventListener('click', function () { S.tab = b.getAttribute('data-tab'); LS.set('k_km_ui', { filter: S.filter, tab: S.tab }); render(); }); });
    var bb = $('#pasal-baru'); if (bb) bb.addEventListener('click', function () { bukaFormBaru({ tipe: S.tab === 'definisi' ? 'definisi' : 'kesepakatan' }); });
    var dk = $('#demo-keluar'); if (dk) dk.addEventListener('click', function () {   // sama dengan Keluar di bar demo halaman lain
      if (!confirm('Keluar dari mode demo?')) return;
      ['k_conn', 'k_boot', 'k_months', 'k_outbox', 'k_demo', 'k_todos', 'k_komitmen', 'k_siklus', 'k_sk_tawar'].forEach(LS.del);
      location.href = '../';
    });
    var dr = $('#demo-reset'); if (dr) dr.addEventListener('click', function () { if (confirm('Hapus semua isian Komitmen di mode demo?')) resetDemo(); });
    var tk = $('#tarik'); if (tk) tk.addEventListener('click', function () {
      if (!confirm('Tarik usulan ini? Usulan hilang dari daftar dan lembar pengesahannya dibatalkan.')) return;
      tk.disabled = true;
      aksi('komitmen.tarik_usulan', { pasal_id: tk.getAttribute('data-id') }).then(function () { toast('Usulan ditarik'); if (location.hash) location.hash = ''; else render(); },
        function (e) { tk.disabled = false; toast(e.message); });
    });
    var pasalOf = function (id) { return S.data.pasal.filter(function (x) { return x.id === id; })[0]; };
    $$('[data-pact]', root).forEach(function (b) { b.addEventListener('click', function () {
      var p = pasalOf(b.getAttribute('data-id')), a = b.getAttribute('data-pact'); if (!p) return;
      if (a === 'ubah') bukaFormUbah(p); else if (a === 'cabut') bukaFormCabut(p); else if (a === 'ket') bukaFormKet(p, 'baru'); else bukaRiwayat(p);
    }); });
    $$('[data-ket-ganti],[data-ket-cabut]', root).forEach(function (b) { b.addEventListener('click', function () {
      var kid = b.getAttribute('data-ket-ganti') || b.getAttribute('data-ket-cabut');
      var p = S.data.pasal.filter(function (x) { return x.keterangan.some(function (k) { return k.id === kid; }); })[0];
      if (p) bukaFormKet(p, b.hasAttribute('data-ket-ganti') ? 'ganti' : 'cabut', p.keterangan.filter(function (k) { return k.id === kid; })[0]);
    }); });
    $$('[data-ulang]', root).forEach(function (b) { b.addEventListener('click', function () {
      b.disabled = true;
      aksi('komitmen.ajukan_ulang', { item_id: b.getAttribute('data-ulang') }).then(function (r) { keLembar(r, 'Usulan diajukan lagi'); }, function (e) { b.disabled = false; toast(e.message); });
    }); });
    var sid = currentLembar(), l = sid && lembarById(sid);
    $$('[data-defer]', root).forEach(function (b) { b.addEventListener('click', function () {
      if (!confirm('Diskusikan dulu? Item ini keluar dari lembar dan ditunda. Tanda tangan yang sudah ada di lembar ini perlu diulang.')) return;
      b.disabled = true;
      aksi('pengesahan.defer', { id: sid, item_id: b.getAttribute('data-defer') }).then(function (r) {
        toast('Ditunda ke evaluasi berikutnya'); if (r.status === 'batal') location.hash = ''; else render();
      }, function (e) { b.disabled = false; toast(e.message); });
    }); });
    $$('[data-sign]', root).forEach(function (b) { b.addEventListener('click', function () { if (l) bukaPadTtd(l, b.getAttribute('data-sign')); }); });
    $$('[data-fn]', root).forEach(function (b) { b.addEventListener('click', function () {
      var d = S.data.pasal.filter(function (x) { return x.id === b.getAttribute('data-fn'); })[0]; if (d) bukaFootnote(d);
    }); });
    bindRows();
  }
  function scrollFokus() {
    var n = currentNomor(), det = $('.km-detail');
    if (!n && currentLembar()) { if (window.matchMedia('(min-width: 900px)').matches) det.scrollTop = 0; else window.scrollTo(0, 0); return; }
    if (!n) return;
    if (window.matchMedia('(min-width: 900px)').matches) det.scrollTop = 0; else window.scrollTo(0, 0);
    var f = S.fokus, el = null;
    if (f && f.di === 'ayat') el = document.getElementById('ayat-' + f.idx);
    if (f && f.di === 'keterangan') el = document.getElementById('ket-' + f.idx);
    if (f && f.di === 'pembuka') el = document.getElementById('pembuka');
    if (!el) return;
    el.scrollIntoView({ block: 'center' });
    el.classList.add('fokus'); setTimeout(function () { el.classList.remove('fokus'); }, 1600);
  }
  window.addEventListener('hashchange', function () {
    var listY = window.scrollY;
    render();
    var detail = currentNomor() || currentLembar();
    if (detail) scrollFokus(); else { window.scrollTo(0, S.listY || 0); S.fokus = null; S.listY = 0; }
    if (detail) S.listY = S.listY || listY;
  });
  window.addEventListener('storage', function (e) { if (e.key === 'k_theme') location.reload(); });

  // fitur dimatikan admin → tutup halaman; aktif → pasang menu bawah bersama (shared/fitur.js)
  if (!Fitur.jaga('komitmen')) return;
  document.body.insertAdjacentHTML('beforeend', Fitur.navHtml('komitmen'));
  var ui = LS.get('k_km_ui', null);
  if (ui) { S.filter = ['semua', 'usulan', 'dicabut'].indexOf(ui.filter) >= 0 ? ui.filter : 'semua'; S.tab = ui.tab === 'definisi' || ui.tab === 'az' ? 'definisi' : ui.tab === 'pranikah' ? 'pranikah' : 'kesepakatan'; }
  load();
  if (currentNomor() || currentLembar()) scrollFokus();
  // offline: halaman ikut cache service worker yang sama dengan app
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('../sw.js').catch(function () {});
})();
