/*
 * Komitmen — Fase 4a baca & cari + Fase 4b usul (baru/ubah/cabut/keterangan), Lembar Pengesahan & TTD (claude/komitmen-brief.md §6, §8, §9).
 * Data dari aksi `komitmen.list`, disimpan di cache HP (localStorage) supaya baca & cari jalan offline.
 * Mode demo / belum terhubung: berisi pasal contoh (shared/demo.js), tersimpan di HP ini saja (k_km_demo4).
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
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13 7l4 4"/></svg>'
  };

  // ================= mode demo: berisi pasal contoh =================
  // Isi dari shared/demo.js (bab, pasal berlaku, 1 usulan menunggu TTD). Cadangan: hanya user.
  function demoSeed() {
    if (window.DemoIsi) { try { return window.DemoIsi.komitmen(C); } catch (e) { /* pakai cadangan */ } }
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
  var S = { data: null, q: '', filter: 'berlaku', tab: 'kesepakatan', status: '', fokus: null, pilih: {}, lepas: null };
  var ME = (boot && boot.user) || { id: 'riki', nama: 'Riki', buku: 'riki' };

  // mode demo: data disimpan di HP supaya isian tetap ada setelah reload
  var DEMO_KEY = 'k_km_demo4';
  function demoStore() {
    var d = LS.get(DEMO_KEY, null);
    if (!d) { d = demoSeed(); LS.set(DEMO_KEY, d); }   // dibuat sekali (id pasal acak)
    return C.memoryStore(d);
  }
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
  function resetDemo() { try { localStorage.removeItem(DEMO_KEY); } catch (e) { /* abaikan */ } S.data = demoData(); location.hash = ''; render(); toast('Data demo kembali ke contoh awal'); }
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
      case 'dicabut': return p.status === 'dicabut';
      default: return p.status === 'berlaku';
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
    var sh = bukaSheet(d.judul, '<div class="isi">' + d.ayat.map(function (a) { return paragrafHtml(a, esc); }).join('') + '</div>' +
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

  // ================= isi bahasan (tanpa ayat) =================
  // Isi disimpan sebagai teks (boleh beberapa paragraf). Data lama berupa beberapa ayat tampil sebagai paragraf.
  // Teks asli pranikah tetap bernomor seperti di akta.
  function isiTeks(p) { return (p.ayat || []).join('\n\n'); }
  function paragrafHtml(text, render) {
    return String(text || '').split(/\n{2,}/).map(function (para) {
      return para.trim() ? '<p>' + para.split('\n').map(render).join('<br>') + '</p>' : '';
    }).join('');
  }
  function isiHtml(p, q, fx) {
    var r = function (t) { return fnTeks(t, q, fx); };
    if (p.sumber_asal === 'pranikah') {
      return '<ol class="ayat">' + p.ayat.map(function (a, i) {
        return '<li id="ayat-' + i + '"><span class="n">(' + (i + 1) + ')</span><p>' + r(a) + '</p></li>';
      }).join('') + '</ol>';
    }
    return '<div class="isi">' + p.ayat.map(function (a, i) { return '<div id="ayat-' + i + '">' + paragrafHtml(a, r) + '</div>'; }).join('') + '</div>';
  }
  function namaUser(id) { var u = users().filter(function (x) { return x.id === id; })[0]; return u ? u.nama : (id === 'istri' || id === 'u-febie' ? namaSlot('febie') : id ? namaSlot('riki') : ''); }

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
  function listAz(items) {
    var urut = items.slice().sort(function (a, b) { return C.normCari(a.judul).localeCompare(C.normCari(b.judul), 'id'); });
    return '<div class="rows">' + urut.map(function (p) { return rowHtml(p); }).join('') + '</div>';
  }
  function listBab(items) {   // dipakai dokumen pranikah: urut bab akta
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
  function hasilCari() {
    var hits = C.cariKomitmen(S.data.pasal, S.q);
    if (!hits.length) return emptyIl('kosong-pencarian', 'Tidak ada bahasan tentang “' + esc(S.q) + '”.', { cls: 'km-empty', role: 'status', size: 'sm',
      extra: '<p><button type="button" class="link" id="usul-dari-cari">Jadikan usulan bahasan baru</button></p>' });
    return '<p class="bab-h" role="status">' + hits.length + ' bahasan ditemukan</p><div class="rows">' + hits.map(function (h) { return rowHtml(h.pasal, h); }).join('') + '</div>';
  }
  function itemsHtml() {
    if (!S.data) return S.offlinePertama ? emptyIl('status-offline', esc(S.status), { cls: 'km-empty' })
      : '<div class="km-empty"><p>' + esc(S.status || 'Memuat…') + '</p></div>';
    if (!S.data.pasal.length) return emptyIl('kosong-komitmen', 'Belum ada kesepakatan. Tulis yang pertama lewat <b>Bahasan baru</b>.', { cls: 'km-empty' });
    if (S.q.trim()) return hasilCari();
    if (S.filter === 'usulan') return usulanIsiHtml();
    var pra = S.tab === 'pranikah';
    var items = S.data.pasal.filter(function (p) {
      if (!lolosFilter(p)) return false;
      if (pra) return p.sumber_asal === 'pranikah';
      // definisi tampil sebagai catatan kaki, tidak di daftar (kecuali arsip dicabut)
      return p.sumber_asal !== 'pranikah' && (p.tipe !== 'definisi' || S.filter === 'dicabut');
    });
    if (!items.length) return '<div class="km-empty"><p>' + (S.filter === 'dicabut' ? 'Belum ada yang dicabut.' :
      pra ? 'Perjanjian pranikah belum disahkan. Lihat di Usulan.' : 'Belum ada kesepakatan yang disetujui.') + '</p></div>';
    return pra ? listPranikah(items) : listAz(items);
  }
  function jumlahLabel(d) {
    var k = 0, f = 0, pr = 0;
    d.pasal.forEach(function (p) { if (p.status === 'berlaku') { if (p.sumber_asal === 'pranikah') pr++; else if (p.tipe === 'definisi') f++; else k++; } });
    return k + ' kesepakatan · ' + f + ' catatan kaki' + (pr ? ' · ' + pr + ' pranikah' : '') + ' berlaku';
  }
  function usulanRingkasHtml(d) {   // kartu di atas daftar: jumlah usulan & lembar yang menunggu TTD
    if (!d || S.filter === 'usulan') return '';
    var n = (d.usulan || []).length, saya = d.menunggu_ttd || 0;
    if (!n) return '';
    return '<a class="usulan-card' + (saya ? ' kuning' : '') + '" href="#u">' + ICON.pen + '<span><b>' + n + ' usulan belum disahkan</b>' +
      (saya ? '<br>' + saya + ' lembar menunggu tanda tanganmu' : (d.menunggu || []).length ? '<br>Menunggu tanda tangan pasangan' : '<br>Pilih yang mau disahkan, lalu tanda tangan') + '</span></a>';
  }
  // notifikasi di app: bahasan yang dicabut pasangan & belum dibaca di HP ini
  var KUNCI_BACA = 'k_km_cabut_dibaca';
  function cabutBaru(d) {
    if (!d) return [];
    var baca = LS.get(KUNCI_BACA, {}) || {}, batas = baca[ME.id] || '';
    return d.pasal.filter(function (p) { return p.status === 'dicabut' && p.dicabut && p.dicabut.oleh && p.dicabut.oleh !== ME.id && p.dicabut.tanggal > batas; });
  }
  function cabutBannerHtml(d) {
    var c = cabutBaru(d);
    if (!c.length) return '';
    return '<section class="notif-cabut" role="status" aria-label="Pemberitahuan"><div class="lbl">Dicabut pasanganmu</div>' + c.map(function (p) {
      return '<p><b>' + esc(namaUser(p.dicabut.oleh)) + '</b> mencabut <a href="#p/' + p.nomor + '">' + esc(p.judul) + '</a> · ' + esc(tgl(p.dicabut.tanggal)) +
        (p.dicabut.alasan ? '<br><span class="cap">Alasan: ' + esc(p.dicabut.alasan) + '</span>' : '') + '</p>';
    }).join('') + '<button type="button" class="link" id="cabut-baca">Tandai sudah dibaca</button></section>';
  }
  function listHtml() {
    var d = S.data, nU = d ? (d.usulan || []).length : 0, FIL = [['berlaku', 'Disetujui'], ['usulan', 'Usulan' + (nU ? ' (' + nU + ')' : '')], ['dicabut', 'Dicabut']];
    return '<header class="ph"><a class="ph-back" href="../" aria-label="Kembali ke Beranda">' + ICON.back + '</a>' +
      '<div class="ph-text"><h1>Komitmen</h1><p class="ph-sub">' + (d ? jumlahLabel(d) : '&nbsp;') + '</p></div>' +
      (S.status ? '<span class="km-status" role="status">' + esc(S.status) + '</span>' : '') + '</header>' +
      cabutBannerHtml(d) + usulanRingkasHtml(d) +
      '<form class="km-search" role="search" id="cari-form"><label for="cari" class="hidden">Cari bahasan</label>' + ICON.search +
      '<input class="input" id="cari" type="search" placeholder="Cari kata" autocomplete="off" enterkeyhint="search" value="' + esc(S.q) + '">' +
      '<button type="button" class="clear' + (S.q ? '' : ' hidden') + '" id="cari-x" aria-label="Hapus pencarian">' + ICON.x + '</button></form>' +
      '<div class="chips" role="group" aria-label="Filter">' + FIL.map(function (f) {
        return '<button type="button" class="chip" data-filter="' + f[0] + '" aria-pressed="' + (S.filter === f[0]) + '">' + f[1] + '</button>';
      }).join('') + '</div>' +
 (S.q.trim() || S.filter === 'usulan' ? '' : '<div class="seg" role="group" aria-label="Dokumen"><button type="button" data-tab="kesepakatan" aria-pressed="' + (S.tab !== 'pranikah') + '">Kesepakatan</button>' +
        '<button type="button" data-tab="pranikah" aria-pressed="' + (S.tab === 'pranikah') + '">Pranikah</button></div>') +
      '<button type="button" class="btn baru" id="pasal-baru"' + (S.data ? '' : ' disabled') + '>' + ICON.plus + 'Bahasan baru</button>' +
      '<div id="items">' + itemsHtml() + '</div>';
  }

  // ================= halaman bahasan =================
  function currentNomor() { var m = /^#p\/(\d+)/.exec(location.hash); return m ? +m[1] : 0; }
  function currentLembar() { var m = /^#s\/([\w-]+)/.exec(location.hash); return m ? m[1] : ''; }
    function topBack(label) { return '<div class="pasal-top"><a class="back" href="#" aria-label="Kembali ke daftar">' + ICON.back + '</a><span class="no">' + esc(label) + '</span></div>'; }
  function pasalHtml(n) {
    var p = S.data && S.data.pasal.filter(function (x) { return x.nomor === n; })[0];
    if (!p) return '<div class="pasal">' + topBack('') + '<p class="km-empty">' + (S.data ? 'Bahasan ini tidak ada.' : 'Memuat…') + '</p></div>';
    var q = S.fokus ? S.q : '', sah = S.data.pengesahan[p.pengesahan_id], w = waktuLabel(p);
    var fx = { terms: istilahDef(p.id), order: [] };
    var info = '';
    if (p.sumber_asal === 'pranikah') info += '<p class="info">Dokumen perjanjian pranikah, terpisah dari kesepakatan kita. Teks asli tidak bisa diubah, bisa diberi keterangan.</p>';
    if (p.status === 'usulan') info += '<p class="info kuning">Usulan. Belum berlaku sampai disahkan berdua. <a href="#u">Lihat usulan</a></p>';
    else if (p.ada_usulan) info += '<p class="info kuning">Ada usulan untuk bahasan ini yang belum disahkan. <a href="#u">Lihat usulan</a></p>';
    if (p.status === 'dicabut' && p.dicabut) info += '<p class="info">Dicabut ' + (p.dicabut.oleh ? 'oleh ' + esc(namaUser(p.dicabut.oleh)) + ' ' : '') + esc(tgl(p.dicabut.tanggal)) + (p.dicabut.alasan ? ' · Alasan: ' + esc(p.dicabut.alasan) : '') + '</p>';
    var pembuka = p.pembuka ? '<p class="pembuka" id="pembuka">' + fnTeks(p.pembuka, q, fx) + '</p>' : '';
    var isi = isiHtml(p, q, fx);
    var berlaku = p.status === 'berlaku';
    var ket = p.keterangan.length ? '<section class="ket-w" aria-label="Keterangan">' + p.keterangan.map(function (k, i) {
      return '<div class="ket" id="ket-' + i + '"><div class="lbl">Keterangan · ' + esc(namaUser(k.dibuat_oleh) || '—') + ' · ' + esc(tgl(k.dibuat_at || k.berlaku_sejak)) + '</div>' +
        paragrafHtml(k.isi, function (t) { return fnTeks(t, q, fx); }) +
        (berlaku ? '<div class="ket-acts"><button type="button" class="link" data-ket-ganti="' + esc(k.id) + '">Ubah</button><button type="button" class="link" data-ket-hapus="' + esc(k.id) + '">Hapus</button></div>' : '') + '</div>';
    }).join('') + '</section>' : '';
    var fnDaftarHtml = fnDaftar(fx);   // definisi yang sudah jadi catatan kaki tidak diulang di "Bahasan terkait"
    var terkait = (p.terkait || []).map(bahasan).filter(function (t) { return t && fx.order.indexOf(t.id) < 0; });
    var lihat = terkait.length ? '<div class="lihat">Bahasan terkait: ' + terkait.map(function (t) {
      return '<a href="#p/' + t.nomor + '">' + esc(t.judul) + (t.sumber_asal === 'pranikah' ? ' (pranikah)' : '') + '</a>';
    }).join(', ') + '</div>' : '';
    var ttd = sah && sah.status === 'sah' ? '<div class="ttd" aria-label="' + esc('Disahkan ' + tgl(p.berlaku_sejak) + ' oleh ' + namaPasangan()) + '">' +
      '<figure>' + ttdSvg(sah.ttd_riki) + '<figcaption>' + esc(namaSlot('riki')) + '</figcaption></figure>' +
      '<figure>' + ttdSvg(sah.ttd_febie) + '<figcaption>' + esc(namaSlot('febie')) + '</figcaption></figure></div>' : '';
    var acts = [];
    if (berlaku && !p.ada_usulan && !p.terkunci) acts.push(['ubah', 'Ubah'], ['cabut', 'Cabut']);
    if (berlaku) acts.push(['ket', 'Tambah keterangan']);
    if (p.status === 'dicabut' && !p.terkunci) acts.push(['kembali', 'Kembalikan'], ['hapus', 'Hapus dari daftar']);
    acts.push(['riwayat', 'Riwayat']);
    return '<article class="pasal' + (p.status === 'dicabut' ? ' dicabut' : '') + '" aria-labelledby="pasal-judul">' + topBack(labelBab(p)) +
      '<h2 id="pasal-judul">' + hl(p.judul, q) + '</h2><div class="tags">' + tags(p, true) + '</div>' + info + pembuka + isi + ket +
      fnDaftarHtml + lihat +
      '<div class="pasal-foot"><div class="m">' + (w ? '<b>' + esc(w) + '</b>' : '') + (p.versi ? ' · Versi ' + p.versi : '') + ' · ' + esc(sumberLabel(p)) +
      (sah && sah.status === 'sah' ? '<br>Disahkan ' + esc(tgl(p.berlaku_sejak)) + ' · ' + esc(namaPasangan()) : '') + '</div>' + ttd + '</div>' +
      '<div class="pasal-acts">' + acts.map(function (a) { return '<button type="button" class="btn small" data-pact="' + a[0] + '" data-id="' + esc(p.id) + '">' + a[1] + '</button>'; }).join('') + '</div></article>';
  }
  function users() { return (boot && boot.users) || [{ id: 'riki', nama: 'Riki', buku: 'riki' }, { id: 'istri', nama: 'Febie', buku: 'istri' }]; }
  function namaSlot(slot) { var u = users().filter(function (x) { return C.slotTtd(x) === slot; })[0]; return u ? u.nama : (slot === 'riki' ? 'Riki' : 'Febie'); }
  function namaPasangan() { return namaSlot('riki') + ' & ' + namaSlot('febie'); }

  // ================= usulan & pengesahan sekaligus =================
  var JENIS_LBL = { baru: 'Bahasan baru', ubah: 'Perubahan', cabut: 'Pencabutan' };
  function labelItem(it) {
    if (it.jenis_item === 'keterangan') return { baru: 'Keterangan', ganti: 'Ganti keterangan', cabut: 'Hapus keterangan' }[it.jenis] || 'Keterangan';
    if (it.tipe === 'definisi') return { baru: 'Definisi baru', ubah: 'Ubah definisi', cabut: 'Cabut definisi' }[it.jenis];
    return JENIS_LBL[it.jenis] || 'Usulan';
  }
  function itemIsiHtml(it) {
    var blok = function (arr) { return arr.map(function (a) { return paragrafHtml(a, esc); }).join(''); };
    var isi = '';
    if (it.jenis === 'cabut') isi = '<div class="bv"><div class="bv-l">Yang dicabut</div><div class="isi lama">' + blok(it.sebelum.length ? it.sebelum : it.sesudah) + '</div></div>';
    else if (it.sebelum.length) isi = '<div class="bv"><div class="bv-l">Sebelum</div><div class="isi lama">' + blok(it.sebelum) + '</div></div><div class="bv"><div class="bv-l">Sesudah</div><div class="isi baru">' + blok(it.sesudah) + '</div></div>';
    else isi = '<div class="bv"><div class="isi baru">' + blok(it.sesudah) + '</div></div>';
    if (it.pembuka) isi = '<p class="pembuka">' + esc(it.pembuka) + '</p>' + isi;
    return isi + (it.alasan ? '<p class="li-alasan"><b>Alasan:</b> ' + esc(it.alasan) + '</p>' : '');
  }
  function itemHtml(it, o) {   // o: { cek: bool|null, hapus: bool }
    var oleh = namaUser(it.dibuat_oleh), kapan = tgl(it.dibuat_at);
    return '<div class="li-item' + (o.cek === false ? ' lepas' : '') + '">' +
      '<div class="li-h">' + (o.cek == null ? '' : '<input type="checkbox" class="cek" data-cek="' + esc(it.id) + '"' + (o.cek ? ' checked' : '') + ' aria-label="Pilih ' + esc(it.judul) + '">') +
      '<span class="tag kuning">' + esc(labelItem(it)) + '</span>' + (it.sumber_asal === 'pranikah' ? '<span class="tag">' + ICON.lock + 'Pranikah</span>' : '') +
      '<a href="#p/' + it.nomor + '" class="li-no">' + esc(it.judul) + '</a></div>' + itemIsiHtml(it) +
      '<div class="li-m">' + esc((oleh ? 'Diusulkan ' + oleh : 'Diusulkan') + (kapan ? ' · ' + kapan : '')) +
      (o.hapus ? '<button type="button" class="link merah" data-hapus-usulan="' + esc(it.id) + '">Hapus usulan</button>' : '') + '</div></div>';
  }
  // definisi yang istilahnya muncul di isi sebuah topik ikut terpilih bersama topik itu
  function definisiTerkait(it, pool) {
    if (it.tipe === 'definisi') return [];
    var teks = C.normCari(it.sesudah.join(' '));
    return pool.filter(function (d) {
      if (d.tipe !== 'definisi' || d.id === it.id) return false;
      var kata = C.normCari(d.judul.replace(/\([^)]*\)/g, ' '));
      return kata && teks.indexOf(kata) >= 0;
    });
  }
  function usulanIsiHtml() {
    var d = S.data;
    var slot = d.slot_saya || C.slotTtd(ME), lain = slot === 'riki' ? 'febie' : 'riki';
    var lembar = (d.menunggu || []).map(function (l) {
      var st = l['ttd_' + slot] ? 'Menunggu tanda tangan ' + namaSlot(lain) : namaSlot(lain) + ' sudah tanda tangan. Giliranmu.';
      return '<a class="row' + (l['ttd_' + slot] ? '' : ' usulan') + '" href="#s/' + esc(l.id) + '"><div class="r1"><span class="jd">' + esc(l.judul) + '</span><span class="tag">' + l.items.length + ' usulan</span></div>' +
        '<div class="meta"><span>' + esc(st) + '</span></div></a>';
    }).join('');
    var pool = (d.usulan || []).filter(function (i) { return !i.sesi_id; });
    if (!S.pilih) S.pilih = {};
    Object.keys(S.pilih).forEach(function (id) { if (!pool.some(function (i) { return i.id === id; })) delete S.pilih[id]; });
    var nPilih = Object.keys(S.pilih).length;
    return '<div class="usulan-w">' + (lembar ? '<section aria-labelledby="ll-h"><h3 class="bab-h" id="ll-h">' + ICON.pen + 'Lembar menunggu tanda tangan</h3><div class="rows">' + lembar + '</div></section>' : '') +
      '<section aria-labelledby="up-h"><h3 class="bab-h" id="up-h">Belum disahkan (' + pool.length + ')</h3>' +
      (pool.length ? '<p class="fb-sub">Pilih usulan yang mau disahkan sekarang, lalu tanda tangan. Yang tidak dipilih tetap di sini untuk lain waktu.</p>' +
        '<div class="pilih-bar"><button type="button" class="link" id="pilih-semua">' + (nPilih === pool.length ? 'Batal pilih semua' : 'Pilih semua') + '</button></div>' +
        '<div class="li-list">' + pool.map(function (it) { return itemHtml(it, { cek: !!S.pilih[it.id], hapus: true }); }).join('') + '</div>' +
        '<div class="sticky-acts"><button type="button" class="btn kuning" id="ttd-pilih"' + (nPilih ? '' : ' disabled') + '>' + ICON.pen + 'Tanda tangani ' + nPilih + ' usulan</button></div>'
        : '<p class="km-empty">Tidak ada usulan baru. Tambah lewat <b>Bahasan baru</b>.</p>') + '</section></div>';
  }
  function lembarById(id) { return S.data && (S.data.menunggu || []).filter(function (l) { return l.id === id; })[0]; }
  function lembarHtml(id) {
    var l = lembarById(id);
    if (!l) return '<div class="pasal">' + topBack('Lembar Pengesahan') + '<p class="km-empty">' + (S.data ? 'Lembar ini sudah sah, dibatalkan, atau tidak ada.' : 'Memuat…') + '</p></div>';
    var slot = S.data.slot_saya || C.slotTtd(ME), lain = slot === 'riki' ? 'febie' : 'riki', sudah = !!l['ttd_' + slot];
    if (!S.lepas || S.lepas.id !== id) S.lepas = { id: id, ids: {} };
    var nLepas = Object.keys(S.lepas.ids).length, nPakai = l.items.length - nLepas;
    var pernyataan = 'Kami, ' + namaSlot('riki') + ' dan ' + namaSlot('febie') + ', sudah membaca semua usulan di lembar ini dan menyepakatinya dengan sadar, tanpa paksaan. ' +
      'Kami berkomitmen menjalankannya bersama sampai kami sepakat mengubahnya lagi.';
    var kotak = ['riki', 'febie'].map(function (sl) {
      var dd = l['ttd_' + sl];
      return '<div class="ttd-box' + (dd ? ' isi' : '') + '"><div class="ttd-nm">' + esc(namaSlot(sl)) + (sl === slot ? ' (kamu)' : '') + '</div>' +
        (dd ? ttdSvg(dd) + '<div class="ttd-at">' + esc(tgl(l['ttd_' + sl + '_at'])) + '</div>' : '<div class="ttd-wait">Belum tanda tangan</div>') + '</div>';
    }).join('');
    var st = sudah ? 'Kamu sudah tanda tangan. Menunggu ' + namaSlot(lain) + '.' : namaSlot(lain) + ' sudah tanda tangan. Baca, lepas yang belum disetujui, lalu tanda tangan.';
    var aksi = sudah
      ? (nLepas ? '<button type="button" class="btn" id="lembar-atur">Keluarkan ' + nLepas + ' usulan dari lembar</button>' : '') +
        (demo && !nLepas ? '<button type="button" class="btn kuning" id="lembar-ttd">' + ICON.pen + 'Tanda tangani sebagai ' + esc(namaSlot(lain)) + ' (simulasi)</button>' : '') +
        '<button type="button" class="btn ghost" id="lembar-batal">Batalkan lembar</button>'
      : '<button type="button" class="btn kuning" id="lembar-ttd"' + (nPakai ? '' : ' disabled') + '>' + ICON.pen + 'Tanda tangani ' + nPakai + ' usulan</button>';
    return '<article class="pasal lembar" aria-labelledby="lb-h">' + topBack('Lembar Pengesahan') + '<h2 id="lb-h">' + esc(l.judul) + '</h2>' +
      '<p class="info kuning" role="status">' + esc(st) + '</p>' +
      '<div class="li-list">' + l.items.map(function (it) { return itemHtml(it, { cek: !S.lepas.ids[it.id], hapus: true }); }).join('') + '</div>' +
      (nLepas ? '<p class="cap">Usulan yang dilepas tetap membawa tanda tangan yang sudah ada. Nanti cukup ditandatangani yang belum.</p>' : '') +
      '<blockquote class="pernyataan">' + esc(pernyataan) + '</blockquote>' +
      '<div class="ttd-grid">' + kotak + '</div><div class="sticky-acts">' + aksi + '</div>' +
      '<p class="cap">Tanda tangan di app adalah tanda komitmen pribadi berdua, bukan tanda tangan elektronik resmi.</p></article>';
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
  function keUsulan(pesan) { toast(pesan); if (location.hash === '#u') render(); else location.hash = '#u'; }
  function autoTinggi(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 480) + 'px'; }

  // ---------- editor definisi (catatan kaki), dipakai form bahasan baru & ubah ----------
  function defEditorHtml(defs, i) {
    return '<div class="field"><span class="lbl">Definisi <span class="opt">(catatan kaki, opsional)</span></span>' +
      '<p class="hint">Istilah yang muncul di isi akan bertanda angka kecil; ketuk untuk melihat artinya.</p><div class="def-w">' +
      defs.map(function (d, j) {
        return '<div class="def-row"><input class="input" data-def-ist="' + j + '" placeholder="Istilah, misal: Dana darurat" maxlength="120" autocomplete="off" value="' + esc(d.istilah) + '" aria-label="Istilah ' + (j + 1) + '">' +
          '<textarea class="input" data-def-arti="' + j + '" rows="2" placeholder="Artinya" aria-label="Arti istilah ' + (j + 1) + '">' + esc(d.arti) + '</textarea>' +
          '<p class="def-warn" data-def-warn="' + j + '"></p>' +
          '<button type="button" class="link merah" data-def-del="' + j + '">Hapus definisi</button></div>';
      }).join('') + '</div><button type="button" class="btn small ghost" data-def-add="' + i + '">' + ICON.plus + 'Tambah definisi</button></div>';
  }
  function defBaca(box) {
    return $$('.def-row', box).map(function (r) { return { istilah: $('[data-def-ist]', r).value, arti: $('[data-def-arti]', r).value }; });
  }
  function defPeringatan(box, isi) {   // istilah yang tidak ada di isi → catatan kaki tidak muncul
    var n = C.normCari(isi);
    $$('.def-row', box).forEach(function (r) {
      var ist = C.normCari($('[data-def-ist]', r).value.replace(/\([^)]*\)/g, ' ')), w = $('.def-warn', r);
      w.textContent = ist && n.indexOf(ist) < 0 ? 'Istilah ini belum muncul di isi, catatan kakinya tidak akan tampil di sini.' : '';
    });
  }

  // ---------- form bahasan baru: beberapa topik sekaligus ----------
  function bukaFormBaru(awal) {
    awal = awal || {};
    var T = [{ judul: awal.judul || '', isi: '', defs: [] }];
    var sh = bukaSheet('Bahasan baru', '<p class="fb-sub">Tulis satu atau beberapa topik sekaligus, misalnya hasil evaluasi. Semua masuk daftar <b>Usulan</b> dan berlaku setelah disahkan berdua.</p>' +
      '<form novalidate><div id="fb-topik"></div><button type="button" class="btn ghost" id="fb-topik-add">' + ICON.plus + 'Tambah topik</button>' +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">Simpan sebagai usulan</button></form>');
    var box = $('#fb-topik', sh.el);
    function sync() {
      $$('.topik', box).forEach(function (el, i) {
        T[i].judul = $('[data-judul]', el).value; T[i].isi = $('[data-isi]', el).value; T[i].defs = defBaca(el);
      });
    }
    function draw(fokus) {
      box.innerHTML = T.map(function (t, i) {
        return '<fieldset class="topik"><legend>Topik ' + (i + 1) + '</legend>' +
          (T.length > 1 ? '<button type="button" class="iconbtn topik-del" data-topik-del="' + i + '" aria-label="Hapus topik ' + (i + 1) + '">' + ICON.x + '</button>' : '') +
          '<div class="field"><label for="tj-' + i + '">Judul topik</label><input class="input" id="tj-' + i + '" data-judul maxlength="120" autocomplete="off" placeholder="misal: Dana darurat" value="' + esc(t.judul) + '"></div>' +
          '<div class="field"><label for="ti-' + i + '">Isi bahasan</label><textarea class="input" id="ti-' + i + '" data-isi rows="5" placeholder="Tulis kesepakatannya seperti biasa. Enter dua kali untuk paragraf baru.">' + esc(t.isi) + '</textarea></div>' +
          defEditorHtml(t.defs, i) + '</fieldset>';
      }).join('');
      $$('textarea', box).forEach(function (ta) { autoTinggi(ta); ta.addEventListener('input', function () { autoTinggi(ta); }); });
      $$('.topik', box).forEach(function (el) {
        var cek = function () { defPeringatan(el, $('[data-isi]', el).value); };
        el.addEventListener('input', cek); cek();
      });
      $$('[data-topik-del]', box).forEach(function (b) { b.addEventListener('click', function () { sync(); T.splice(+b.getAttribute('data-topik-del'), 1); draw(); }); });
      $$('[data-def-add]', box).forEach(function (b) { b.addEventListener('click', function () {
        sync(); var i = +b.getAttribute('data-def-add'); T[i].defs.push({ istilah: '', arti: '' }); draw();
        var ist = $$('.topik', box)[i].querySelectorAll('[data-def-ist]'); ist[ist.length - 1].focus();
      }); });
      $$('[data-def-del]', box).forEach(function (b) { b.addEventListener('click', function () {
        sync(); var el = b.closest('.topik'), i = $$('.topik', box).indexOf(el); T[i].defs.splice(+b.getAttribute('data-def-del'), 1); draw();
      }); });
      if (fokus != null) { var f = $$('[data-judul]', box)[fokus]; if (f) f.focus(); }
    }
    draw();
    $('#fb-topik-add', sh.el).addEventListener('click', function () { sync(); T.push({ judul: '', isi: '', defs: [] }); draw(T.length - 1); });
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault(); sync();
      var topik = T.map(function (t) { return { judul: t.judul, isi: t.isi, definisi: t.defs }; });
      kirimForm(sh, 'Simpan sebagai usulan', 'komitmen.usul_baru', { topik: topik }, function (r) {
        S.q = ''; S.fokus = null;
        keUsulan(r.pasal.length > 1 ? r.pasal.length + ' topik masuk daftar usulan' : 'Usulan tersimpan');
      });
    });
    setTimeout(function () { var f = $('[data-judul]', box); if (f) f.focus(); }, 300);
  }

  // ---------- Ubah bahasan ----------
  function bukaFormUbah(p) {
    var defs = [];
    var sh = bukaSheet('Ubah: ' + p.judul, '<p class="fb-sub">Isi lama tetap berlaku sampai perubahan disahkan berdua.</p>' +
      '<form novalidate><div class="field"><label for="fu-isi">Isi bahasan</label><textarea class="input" id="fu-isi" rows="6">' + esc(isiTeks(p)) + '</textarea></div>' +
      '<div id="fu-def"></div>' +
      '<div class="field"><label for="fu-alasan">Alasan <span class="opt">(opsional)</span></label><input class="input" id="fu-alasan" maxlength="200" autocomplete="off" placeholder="Kenapa perlu diubah"></div>' +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">Simpan usulan perubahan</button></form>');
    var ta = $('#fu-isi', sh.el), dw = $('#fu-def', sh.el);
    autoTinggi(ta); ta.addEventListener('input', function () { autoTinggi(ta); defPeringatan(dw, ta.value); });
    function draw() {
      dw.innerHTML = defEditorHtml(defs, 0);
      dw.addEventListener('input', function () { defPeringatan(dw, ta.value); });
      defPeringatan(dw, ta.value);
      $('[data-def-add]', dw).addEventListener('click', function () { defs = defBaca(dw); defs.push({ istilah: '', arti: '' }); draw(); var x = $$('[data-def-ist]', dw); x[x.length - 1].focus(); });
      $$('[data-def-del]', dw).forEach(function (b) { b.addEventListener('click', function () { defs = defBaca(dw); defs.splice(+b.getAttribute('data-def-del'), 1); draw(); }); });
    }
    draw();
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault();
      kirimForm(sh, 'Simpan usulan perubahan', 'komitmen.usul_ubah', { pasal_id: p.id, isi: ta.value, definisi: defBaca(dw), alasan: $('#fu-alasan', sh.el).value },
        function () { keUsulan('Usulan perubahan tersimpan'); });
    });
    setTimeout(function () { ta.focus(); }, 300);
  }
  // ---------- Cabut bahasan: langsung berlaku, pasangan diberi notifikasi ----------
  function bukaFormCabut(p) {
    var sh = bukaSheet('Cabut: ' + p.judul, '<p class="fb-sub">Langsung tidak berlaku, tanpa tanda tangan. ' + esc(namaSlot(C.slotTtd(ME) === 'riki' ? 'febie' : 'riki')) +
      ' akan dapat notifikasi. Masih bisa dikembalikan selama belum dihapus dari daftar.</p>' +
      '<form novalidate><div class="field"><label for="fc-alasan">Alasan <span class="opt">(opsional)</span></label><textarea class="input" id="fc-alasan" rows="3" maxlength="300" placeholder="Kenapa bahasan ini dicabut"></textarea></div>' +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">Cabut sekarang</button></form>');
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault();
      kirimForm(sh, 'Cabut sekarang', 'komitmen.cabut', { pasal_id: p.id, alasan: $('#fc-alasan', sh.el).value }, function () { toast('Dicabut. Pasanganmu diberi notifikasi.'); render(); });
    });
    setTimeout(function () { $('#fc-alasan', sh.el).focus(); }, 300);
  }
  // ---------- Keterangan: langsung tersimpan, tanpa tanda tangan ----------
  function bukaFormKet(p, lama) {
    var sh = bukaSheet((lama ? 'Ubah keterangan: ' : 'Keterangan: ') + p.judul, '<p class="fb-sub">Menjelaskan cara kalian menjalankan bahasan ini. Langsung tersimpan, dicatat siapa yang menulis dan kapan.</p>' +
      '<form novalidate><div class="field"><label for="fk-isi">Isi keterangan</label><textarea class="input" id="fk-isi" rows="4" maxlength="2000">' + esc(lama ? lama.isi : '') + '</textarea></div>' +
      '<p class="fb-err" role="alert"></p><button type="submit" class="btn">Simpan keterangan</button></form>');
    var ta = $('#fk-isi', sh.el); autoTinggi(ta); ta.addEventListener('input', function () { autoTinggi(ta); });
    $('form', sh.el).addEventListener('submit', function (e) {
      e.preventDefault();
      kirimForm(sh, 'Simpan keterangan', 'komitmen.keterangan_simpan', { pasal_id: p.id, ganti_id: lama ? lama.id : '', isi: ta.value },
        function () { toast('Keterangan tersimpan'); render(); });
    });
    setTimeout(function () { ta.focus(); }, 300);
  }
  // ---------- Riwayat ----------
  function bukaRiwayat(p) {
    var sh = bukaSheet('Riwayat: ' + p.judul, '<div class="rw" aria-live="polite"><p class="fb-sub">Memuat…</p></div>');
    var box = $('.rw', sh.el);
    var ST = { berlaku: 'Berlaku', digantikan: 'Digantikan', usulan: 'Usulan', ditunda: 'Usulan', dicabut: 'Dihapus', dihapus: 'Dihapus' };
    baca('komitmen.history', { pasal_id: p.id }).then(function (r) {
      var item = r.riwayat.filter(function (x) { return x.status !== 'dihapus'; });
      box.innerHTML = item.length ? item.map(function (x) {
        var ket = x.jenis_item === 'keterangan';
        var judul = ket ? 'Keterangan' : 'Versi ' + x.versi + ' · ' + (JENIS_LBL[x.jenis] || '');
        var isi = ket ? paragrafHtml(x.isi, esc) : x.jenis === 'cabut' ? '' : (x.pembuka ? '<p class="pembuka">' + esc(x.pembuka) + '</p>' : '') + '<div class="isi">' + x.ayat.map(function (a) { return paragrafHtml(a, esc); }).join('') + '</div>';
        var meta = ket ? (namaUser(x.dibuat_oleh) ? namaUser(x.dibuat_oleh) + ' · ' : '') + tgl(x.dibuat_at || x.berlaku_sejak)
          : (x.berlaku_sejak ? 'Disahkan ' + tgl(x.berlaku_sejak) : 'Diusulkan ' + tgl(x.dibuat_at)) + (x.pengesahan_judul ? ' · ' + x.pengesahan_judul : '');
        return '<div class="rw-i ' + esc(x.status) + '"><div class="rw-h"><b>' + esc(judul) + '</b><span class="tag' + (x.status === 'berlaku' ? ' kuning' : '') + '">' + esc(ST[x.status] || x.status) + '</span></div>' +
          '<div class="rw-m">' + esc(meta) + '</div>' + isi + (x.alasan ? '<p class="li-alasan"><b>Alasan:</b> ' + esc(x.alasan) + '</p>' : '') + '</div>';
      }).join('') : '<p class="fb-sub">Belum ada riwayat.</p>';
    }, function (e) { box.innerHTML = '<p class="fb-err">' + esc(e.offline ? 'Butuh koneksi internet untuk melihat riwayat.' : e.message) + '</p>'; });
  }
  // ---------- Kotak tanda tangan (gambar dengan jari) ----------
  function bukaPadTtd(judul, sub, kirim) {   // kirim(pathTtd) → Promise
    var sh = bukaSheet(judul, '<p class="fb-sub">' + esc(sub) + '</p>' +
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
      kirim(d).then(function () { sh.tutup(true); }, function (ex) { errEl.textContent = ex.message; btn.disabled = false; btn.textContent = 'Simpan tanda tangan'; });
    });
    gambar();
  }
  function slotUser(slot) { return users().filter(function (u) { return C.slotTtd(u) === slot; })[0] || { id: slot === 'riki' ? 'riki' : 'istri', nama: namaSlot(slot), buku: slot === 'riki' ? 'riki' : 'istri' }; }
  function ttdPilihan() {
    var ids = Object.keys(S.pilih || {});
    bukaPadTtd('Tanda tangan ' + namaSlot(S.data.slot_saya || C.slotTtd(ME)), ids.length + ' usulan akan disahkan setelah pasanganmu ikut tanda tangan.', function (d) {
      return aksi('pengesahan.mulai', { item_ids: ids, ttd: d }).then(function (r) { S.pilih = {}; toast('Tanda tangan tersimpan. Menunggu pasanganmu.'); location.hash = '#s/' + r.id; });
    });
  }
  function ttdLembar(l) {
    var slot = S.data.slot_saya || C.slotTtd(ME), lain = slot === 'riki' ? 'febie' : 'riki';
    var penanda = demo && l['ttd_' + slot] ? lain : slot;   // mode demo: simulasikan pasangan
    var keep = l.items.filter(function (it) { return !S.lepas.ids[it.id]; }).map(function (it) { return it.id; });
    bukaPadTtd('Tanda tangan ' + namaSlot(penanda) + (penanda !== slot ? ' (simulasi)' : ''), keep.length + ' usulan · ' + l.judul, function (d) {
      return aksi('pengesahan.sign', { id: l.id, ttd: d, isi_hash: l.isi_hash, item_ids: keep }, penanda !== slot ? slotUser(penanda) : null).then(function (r) {
        S.lepas = null;
        if (r.sah) { toast('Sah! ' + keep.length + ' usulan berlaku hari ini'); S.filter = 'berlaku'; simpanUi(); location.hash = ''; } else { toast('Tanda tangan tersimpan'); render(); }
      });
    });
  }

  // ================= render & event =================
  var root = $('#km');
  function render() {
    if (location.hash === '#u') { S.filter = 'usulan'; S.q = ''; simpanUi(); history.replaceState(null, '', location.pathname + location.search); }
    var n = currentNomor(), sid = currentLembar();
    root.setAttribute('data-view', n || sid ? 'pasal' : 'list');
    var y = window.scrollY;
    var bar = document.getElementById('km-demo');
    if (demo && !bar) { bar = document.createElement('div'); bar.id = 'km-demo'; bar.className = 'demo-bar'; root.parentNode.insertBefore(bar, root); }
    if (bar && !demo) { bar.remove(); bar = null; }
    if (bar) bar.innerHTML = 'Mode demo, data hanya di HP ini.' + (conn ? ' <button type="button" id="demo-keluar">Keluar</button>' : ' <a href="../">Masuk</a>') +
      (adaSimulasi() ? ' <button type="button" id="demo-reset">Reset contoh</button>' : '');
    root.innerHTML = '<div class="km-list">' + listHtml() + '</div><div class="km-detail">' +
      (n ? pasalHtml(n) : sid ? lembarHtml(sid) : '<div class="km-empty"><p>Pilih bahasan untuk membaca isinya.</p></div>') + '</div>';
    bind();
    if (!n && !sid) window.scrollTo(0, y);
  }
  function simpanUi() { LS.set('k_km_ui', { filter: S.filter, tab: S.tab }); }
  function renderItems() { // ketik di kolom cari: hanya daftar yang diperbarui, fokus input tetap
    var it = $('#items'); if (!it) return render();
    it.innerHTML = itemsHtml();
    $('#cari-x').classList.toggle('hidden', !S.q);
    var seg = $('.km-list .seg'), mauSeg = !S.q.trim() && S.filter !== 'usulan';
    if (mauSeg !== !!seg) { var v = $('#cari').value, pos = $('#cari').selectionStart; render(); var c = $('#cari'); c.focus(); c.value = v; c.setSelectionRange(pos, pos); return; }
    bindRows();
  }
  function pasalOf(id) { return S.data.pasal.filter(function (x) { return x.id === id; })[0]; }
  function bindRows() {
    var uc = $('#usul-dari-cari', root); if (uc) uc.addEventListener('click', function () { bukaFormBaru({ judul: S.q.trim() }); });
    $$('.row[data-fokus]', root).forEach(function (a) {
      a.addEventListener('click', function () { try { S.fokus = JSON.parse(a.getAttribute('data-fokus')); } catch (e) { S.fokus = null; } });
    });
    $$('.row:not([data-fokus])', root).forEach(function (a) { a.addEventListener('click', function () { S.fokus = null; }); });
    // daftar usulan: pilih, hapus, tanda tangan
    var pool = S.data ? (S.data.usulan || []).filter(function (i) { return !i.sesi_id; }) : [];
    $$('.usulan-w [data-cek]', root).forEach(function (c) { c.addEventListener('change', function () {
      var id = c.getAttribute('data-cek'), it = pool.filter(function (x) { return x.id === id; })[0];
      if (c.checked) { S.pilih[id] = 1; if (it) definisiTerkait(it, pool).forEach(function (d) { S.pilih[d.id] = 1; }); }
      else delete S.pilih[id];
      renderItems();
    }); });
    var ps = $('#pilih-semua', root); if (ps) ps.addEventListener('click', function () {
      var semua = Object.keys(S.pilih).length === pool.length; S.pilih = {};
      if (!semua) pool.forEach(function (i) { S.pilih[i.id] = 1; });
      renderItems();
    });
    var tp = $('#ttd-pilih', root); if (tp) tp.addEventListener('click', ttdPilihan);
    $$('[data-hapus-usulan]', root).forEach(function (b) { b.addEventListener('click', function () {
      if (!confirm('Hapus usulan ini? Tidak bisa dikembalikan.')) return;
      b.disabled = true;
      aksi('komitmen.hapus_usulan', { item_id: b.getAttribute('data-hapus-usulan') }).then(function () { toast('Usulan dihapus'); render(); }, function (e) { b.disabled = false; toast(e.message); });
    }); });
  }
  function bind() {
    var inp = $('#cari');
    inp.addEventListener('input', function () { S.q = inp.value; renderItems(); });
    $('#cari-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!S.q.trim() || !S.data) return;
      var hits = C.cariKomitmen(S.data.pasal, S.q);
      if (hits.length) { S.fokus = hits[0].lokasi[0]; location.hash = '#p/' + hits[0].pasal.nomor; inp.blur(); }
    });
    $('#cari-x').addEventListener('click', function () { S.q = ''; S.fokus = null; render(); $('#cari').focus(); });
    $$('[data-filter]', root).forEach(function (b) { b.addEventListener('click', function () { S.filter = b.getAttribute('data-filter'); simpanUi(); render(); }); });
    $$('[data-tab]', root).forEach(function (b) { b.addEventListener('click', function () { S.tab = b.getAttribute('data-tab'); simpanUi(); render(); }); });
    var bb = $('#pasal-baru'); if (bb) bb.addEventListener('click', function () { bukaFormBaru(); });
    var cb = $('#cabut-baca'); if (cb) cb.addEventListener('click', function () {
      var baca = LS.get(KUNCI_BACA, {}) || {}, maks = baca[ME.id] || '';
      cabutBaru(S.data).forEach(function (p) { if (p.dicabut.tanggal > maks) maks = p.dicabut.tanggal; });
      baca[ME.id] = maks; LS.set(KUNCI_BACA, baca); render();
    });
    var dk = $('#demo-keluar'); if (dk) dk.addEventListener('click', function () {   // sama dengan Keluar di bar demo halaman lain
      if (!confirm('Keluar dari mode demo?')) return;
      ['k_conn', 'k_boot', 'k_months', 'k_outbox', 'k_demo', 'k_todos', 'k_komitmen', 'k_siklus', 'k_sk_tawar'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } });
      location.href = '../';
    });
    var dr = $('#demo-reset'); if (dr) dr.addEventListener('click', function () { if (confirm('Hapus semua isian Komitmen di mode demo?')) resetDemo(); });
    $$('[data-pact]', root).forEach(function (b) { b.addEventListener('click', function () {
      var p = pasalOf(b.getAttribute('data-id')), a = b.getAttribute('data-pact'); if (!p) return;
      if (a === 'ubah') bukaFormUbah(p);
      else if (a === 'cabut') bukaFormCabut(p);
      else if (a === 'ket') bukaFormKet(p);
      else if (a === 'kembali') {
        if (!confirm('Kembalikan “' + p.judul + '”? Isinya berlaku lagi seperti sebelum dicabut.')) return;
        b.disabled = true; aksi('komitmen.batal_cabut', { pasal_id: p.id }).then(function () { toast('Berlaku lagi'); render(); }, function (e) { b.disabled = false; toast(e.message); });
      } else if (a === 'hapus') {
        if (!confirm('Hapus “' + p.judul + '” dari daftar? Tidak tampil lagi di app dan tidak bisa dikembalikan.')) return;
        b.disabled = true; aksi('komitmen.hapus_dicabut', { pasal_id: p.id }).then(function () { toast('Dihapus dari daftar'); location.hash = ''; }, function (e) { b.disabled = false; toast(e.message); });
      } else bukaRiwayat(p);
    }); });
    $$('[data-ket-ganti]', root).forEach(function (b) { b.addEventListener('click', function () {
      var kid = b.getAttribute('data-ket-ganti');
      var p = S.data.pasal.filter(function (x) { return x.keterangan.some(function (k) { return k.id === kid; }); })[0];
      if (p) bukaFormKet(p, p.keterangan.filter(function (k) { return k.id === kid; })[0]);
    }); });
    $$('[data-ket-hapus]', root).forEach(function (b) { b.addEventListener('click', function () {
      if (!confirm('Hapus keterangan ini?')) return;
      b.disabled = true;
      aksi('komitmen.keterangan_hapus', { id: b.getAttribute('data-ket-hapus') }).then(function () { toast('Keterangan dihapus'); render(); }, function (e) { b.disabled = false; toast(e.message); });
    }); });
    $$('[data-fn]', root).forEach(function (b) { b.addEventListener('click', function () {
      var d = pasalOf(b.getAttribute('data-fn')); if (d) bukaFootnote(d);
    }); });
    // lembar pengesahan: lepas usulan, tanda tangan, keluarkan, batalkan
    var sid = currentLembar(), l = sid && lembarById(sid);
    if (l) {
      $$('.km-detail [data-cek]', root).forEach(function (c) { c.addEventListener('change', function () {
        var id = c.getAttribute('data-cek'); if (c.checked) delete S.lepas.ids[id]; else S.lepas.ids[id] = 1; render();
      }); });
      var lt = $('#lembar-ttd'); if (lt) lt.addEventListener('click', function () { ttdLembar(l); });
      var la = $('#lembar-atur'); if (la) la.addEventListener('click', function () {
        var keep = l.items.filter(function (it) { return !S.lepas.ids[it.id]; }).map(function (it) { return it.id; });
        la.disabled = true;
        aksi('pengesahan.atur', { id: l.id, isi_hash: l.isi_hash, item_ids: keep }).then(function () { S.lepas = null; toast('Usulan dikeluarkan dari lembar'); render(); },
          function (e) { la.disabled = false; toast(e.message); });
      });
      var lb = $('#lembar-batal'); if (lb) lb.addEventListener('click', function () {
        if (!confirm('Batalkan lembar ini? Semua usulannya kembali ke daftar Usulan dan tanda tangan dibuang.')) return;
        lb.disabled = true;
        aksi('pengesahan.batal', { id: l.id }).then(function () { toast('Lembar dibatalkan'); S.filter = 'usulan'; simpanUi(); location.hash = ''; }, function (e) { lb.disabled = false; toast(e.message); });
      });
    }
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
  if (ui) { S.filter = ['berlaku', 'usulan', 'dicabut'].indexOf(ui.filter) >= 0 ? ui.filter : 'berlaku'; S.tab = ui.tab === 'pranikah' ? 'pranikah' : 'kesepakatan'; }
  load();
  if (currentNomor() || currentLembar()) scrollFokus();
  // offline: halaman ikut cache service worker yang sama dengan app
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('../sw.js').catch(function () {});
})();
