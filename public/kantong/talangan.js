/* Kantong — Talangan per orang: kartu ringkas (Catat & Ringkasan), rincian pengeluaran yang belum diganti,
   uang dompet bersama yang masih dipegang orang itu, dan penandaan sudah dibayar.
   Data dari bootstrap: S.boot.talangan, S.boot.utang, S.boot.pegangan (shared/core.js computePegangan). */
'use strict';

function talanganGrup(sel) {
  var grup = {}, urut = [], boot = S.boot || {};
  function slot(bersama, pemilik) {
    if (sel && sel !== 'all' && sel !== bersama && sel !== pemilik) return null;
    var k = bersama + '|' + pemilik;
    if (!grup[k]) { grup[k] = { key: k, bersama: bersama, pemilik: pemilik, items: [], pegang: [], baru: [], saldo: 0 }; urut.push(k); }
    return grup[k];
  }
  (boot.talangan || []).forEach(function (t) { var g = slot(t.buku, t.pemilik); if (g) { g.items.push(t); g.saldo -= t.nominal; } });
  (boot.utang || []).forEach(function (u) { var g = slot(u.dari, u.ke); if (g) g.saldo += u.jumlah; });
  (boot.pegangan || []).forEach(function (p) {
    var g = slot(p.buku, p.pemilik); if (!g) return;
    g.items = g.items.concat(p.tunggu || []); g.pegang = p.pegang || []; g.baru = p.baru || [];
  });
  return urut.map(function (k) {
    var g = grup[k];
    g.items = g.items.slice().sort(function (a, b) { return b.tanggal < a.tanggal ? -1 : (b.tanggal > a.tanggal ? 1 : 0); });
    g.total = g.items.reduce(function (s, t) { return s + t.nominal; }, 0);
    // saldo di sini = utang di luar pengeluaran yang belum ditandai: minus = uang bersama yang masih dipegang, plus = kurang bayar
    g.dipegang = Math.max(0, -g.saldo); g.kurang = Math.max(0, g.saldo);
    return g;
  }).filter(function (g) { return (g.items.length || g.saldo || g.baru.length) && bukuById(g.bersama) && bukuById(g.pemilik); });
}
function talanganByKey(key) { return talanganGrup('all').filter(function (g) { return g.key === key; })[0] || null; }

function talanganSelisih(g) {
  var rt = esc(bukuById(g.bersama).nama), org = esc(bukuById(g.pemilik).nama), n = g.total + g.kurang - g.dipegang;
  if (n > 0) return rt + ' masih harus ganti <b class="num">' + rp(n) + '</b> ke ' + org + '.';
  if (n < 0) return 'Setelah semua talangan ditutup, ' + org + ' masih pegang <b class="num">' + rp(-n) + '</b>.';
  return 'Uang yang dipegang pas dengan talangannya.';
}
function talanganAngka(g) {
  var baris = function (l, n) { return '<span class="tal-angka"><span>' + l + '</span><b class="num">' + n + '</b></span>'; };
  return baris('Belum diganti' + (g.items.length ? ' (' + g.items.length + ')' : ''), rp(g.total)) +
    baris('Uang ' + esc(bukuById(g.bersama).nama) + ' dipegang', rp(g.dipegang)) +
    (g.kurang ? baris('Kurang bayar sebelumnya', rp(g.kurang)) : '');
}

// Peruntukan uang yang dipegang: keterangannya; kalau kosong, dugaan dari pengeluaran yang nominalnya sama persis.
function talanganDugaan(g, p) {
  if (p.tipe !== 'Transfer' || p.keterangan.trim()) return null;
  var c = g.items.filter(function (t) { return t.nominal === p.sisa; });
  return c.filter(function (t) { return t.tanggal <= p.tanggal; })[0] || c[0] || null;
}
function talanganNama(list) { return C.namaPeruntukan(list, C.byId(db().Kategori)); }
function talanganUntuk(g, p) {
  if (p.keterangan.trim()) return p.keterangan;
  var x = talanganDugaan(g, p);
  return x ? 'Sepertinya pengganti ' + talanganNama([x]) : p.tipe === 'Transfer' ? 'Peruntukan belum diisi' : 'Pemasukan ' + bukuById(g.bersama).nama;
}

// ---------- kartu ringkas ----------
function renderTalangan(root, sel) {
  if (!root) return;
  root.innerHTML = talanganGrup(sel).filter(function (g) { return g.items.length || g.saldo; }).map(function (g) {
    return '<button type="button" class="card tal-kartu" data-tal-open="' + esc(g.key) + '">' +
      '<span class="main"><b>Talangan ' + esc(bukuById(g.pemilik).nama) + '</b><span class="num">' + rp(g.total + g.kurang) + '</span></span><span class="tal-lihat">See more</span></button>';
  }).join('');
  $$('[data-tal-open]', root).forEach(function (b) {
    b.addEventListener('click', function () { openTalanganSheet(b.getAttribute('data-tal-open')); });
  });
}

// ---------- reimburse yang diganti pihak luar (di luar kartu Talangan) ----------
// Semua reimburse yang menunggu. Bulan yang sudah dimuat dibaca dari transaksinya (langsung ikut perubahan), bulan lain dari server.
var REIM_MUAT = {};
function reimTunggu() {
  var out = [];
  Object.keys(S.months).forEach(function (b) { ((S.months[b] || {}).transaksi || []).forEach(function (t) { if (reimStatus(t) === 'wait') out.push(t); }); });
  ((S.boot && S.boot.reimburse) || []).forEach(function (t) {
    var b = t.tanggal.slice(0, 7); if (S.months[b]) return;
    out.push(t);
    if (!REIM_MUAT[b]) { REIM_MUAT[b] = 1; setTimeout(function () { ensureMonth(b); }, 0); }   // dimuat sekali supaya bisa dibuka
  });
  return out.sort(function (a, b) { return String(a.tanggal).localeCompare(String(b.tanggal)); });
}
function reimLuar(buku) { return reimTunggu().filter(function (t) { return t.buku === buku && !C.isTalanganReimburse(db(), t); }); }
function reimJumlah(list) { return list.reduce(function (s, t) { return s + t.nominal; }, 0); }
function renderReimburse(root, sel) {
  if (!root) return;
  root.innerHTML = db().Buku.filter(function (b) { return !sel || sel === 'all' || sel === b.id; }).map(function (b) {
    var list = reimLuar(b.id); if (!list.length) return '';
    return '<button type="button" class="card tal-kartu" data-reim-open="' + esc(b.id) + '"><span class="main"><b>Reimburse ' + esc(b.nama) + ' (' + list.length + ')</b><span class="num">' + rp(reimJumlah(list)) + '</span></span><span class="tal-lihat">See more</span></button>';
  }).join('');
  $$('[data-reim-open]', root).forEach(function (x) { x.addEventListener('click', function () { openReimburseSheet(x.getAttribute('data-reim-open')); }); });
}
function openReimburseSheet(buku) {
  var b = bukuById(buku), rt = db().Buku.filter(function (x) { return x.tipe === 'Bersama'; })[0];
  openSheet('Reimburse ' + b.nama, function (sh) {
    function draw() {
      var list = reimLuar(buku), bisa = canWrite(buku);
      if (!list.length) { sh.el.innerHTML = '<div class="empty">Semua reimburse sudah beres.</div>'; return; }
      sh.el.innerHTML = '<div class="tal-ring"><span class="tal-angka"><span>Belum diganti (' + list.length + ')</span><b class="num">' + rp(reimJumlah(list)) + '</b></span>' +
        '<p>' + (b.tipe === 'Bersama' || !rt ? 'Dibayar dari kantong ' + esc(b.nama) + ', jadi yang mengganti pihak luar.' :
          'Tercatat di buku ' + esc(b.nama) + ', jadi yang mengganti pihak luar (kantor, teman). Kalau ' + esc(rt.nama) + ' yang harus mengganti, ketuk transaksinya lalu ganti Buku ke ' + esc(rt.nama) + '.') + '</p></div>' +
        '<div class="list" style="margin-top:16px">' + list.map(function (t) {
          var k = kategoriOf(t.kategori), judul = t.keterangan || (k ? k.nama : 'Pengeluaran'), meta = [shortDate(t.tanggal)];
          if (k && t.keterangan) meta.push(k.nama);
          meta.push(kantongLabel(t.kantong));
          return '<div class="tal-row"><button type="button" class="main" data-reim-tx="' + esc(t.id) + '"><span class="t1">' + esc(judul) + '</span><span class="t2">' + esc(meta.join(' · ')) + '</span></button>' +
            '<span class="tal-kanan"><span class="amt num">' + rp(t.nominal) + '</span>' + (bisa ? reimAksi(t.id, judul) : '') + '</span></div>';
        }).join('') + '</div>';
      var usai = function () { draw(); refresh(); }, item = function (x, a) { return list.filter(function (t) { return t.id === x.getAttribute(a); })[0]; };
      $$('[data-setuju]', sh.el).forEach(function (x) { x.addEventListener('click', function () { openBayarSheet(item(x, 'data-setuju'), usai); }); });
      $$('[data-tolak]', sh.el).forEach(function (x) { x.addEventListener('click', function () { openTolakSheet(item(x, 'data-tolak'), usai); }); });
      $$('[data-reim-tx]', sh.el).forEach(function (x) { x.addEventListener('click', function () {
        var t = findTx(x.getAttribute('data-reim-tx'));
        if (t) { sh.close(); openTxSheet(t); return; }
        toast('Memuat catatannya, ketuk sekali lagi'); ensureMonth(item(x, 'data-reim-tx').tanggal.slice(0, 7));
      }); });
    }
    draw();
  });
}

// ---------- rincian ----------
function openTalanganSheet(key) {
  var g0 = talanganByKey(key); if (!g0) return;
  openSheet('Talangan ' + bukuById(g0.pemilik).nama, function (sh) {
    function draw() {
      var g = talanganByKey(key);
      if (!g) { sh.el.innerHTML = '<div class="empty">Semua talangan sudah beres.</div>'; return; }
      var rt = bukuById(g.bersama), org = bukuById(g.pemilik), bisa = canWrite(g.bersama);
      var baris = function (t) {
        var k = kategoriOf(t.kategori), meta = [shortDate(t.tanggal)];
        if (k && t.keterangan) meta.push(k.nama);
        meta.push(kantongLabel(t.kantong)); if (t.reimburse) meta.push('reimburse');
        return { judul: esc(t.keterangan || (k ? k.nama : 'Pengeluaran')), meta: esc(meta.join(' · ')) };
      };
      sh.el.innerHTML = '<div class="tal-ring">' + talanganAngka(g) + '<p>' + talanganSelisih(g) + '</p></div>' +
        '<div class="section-h tal-h"><h2>Belum diganti</h2>' + (g.items.length > 1 && bisa ? '<button type="button" class="aside lnk" id="tl-semua">' + 'Setujui semua' + '</button>' : '') + '</div>' +
        '<div class="list">' + (g.items.length ? g.items.map(function (t) {
          var x = baris(t);
          return '<div class="tal-row" data-tal="' + esc(t.id) + '"><span class="main"><span class="t1">' + x.judul + '</span><span class="t2">' + x.meta + '</span></span>' +
            '<span class="tal-kanan"><span class="amt num">' + rp(t.nominal) + '</span>' + (bisa ? reimAksi(t.id, t.keterangan || (kategoriOf(t.kategori) || {}).nama || 'pengeluaran') : '') + '</span></div>';
        }).join('') : '<div class="empty">Tidak ada pengeluaran yang menunggu diganti.</div>') + '</div>' +
        '<div class="section-h tal-h"><h2>Uang ' + esc(rt.nama) + ' yang dipegang</h2></div>' +
        '<div class="list">' + (g.pegang.length ? g.pegang.map(function (p) {
          var duga = bisa && talanganDugaan(g, p);
          return '<div class="tal-peg"><button type="button" class="tal-row" data-peg="' + esc(p.id) + '" data-bln="' + esc(p.tanggal.slice(0, 7)) + '"><span class="main"><span class="t1">' + esc(talanganUntuk(g, p)) + '</span>' +
            '<span class="t2">' + esc(shortDate(p.tanggal) + ' · ' + (p.kantong_tujuan ? kantongLabel(p.kantong) + ' ke ' + kantongLabel(p.kantong_tujuan) : 'masuk ke ' + kantongLabel(p.kantong))) + (p.sisa < p.nominal ? ' · sisa dari ' + rp(p.nominal) : '') + '</span></span>' +
            '<span class="amt num">' + rp(p.sisa) + '</span></button>' + (duga ? '<button type="button" class="btn small ghost" data-pasang="' + esc(p.id) + '" data-ke="' + esc(duga.id) + '">Ya, pasangkan</button>' : '') + '</div>';
        }).join('') : '<div class="empty">' + esc(org.nama) + ' tidak sedang memegang uang ' + esc(rt.nama) + '.</div>') + '</div>' +
        (g.pegang.length ? '<p class="hint">Transfer dari ' + esc(rt.nama) + ' ke ' + esc(org.nama) + ' yang belum dipasangkan ke pengeluarannya. Ketuk untuk mengisi peruntukan atau memperbaikinya.</p>' : '') +
        (g.baru.length ? '<div class="section-h tal-h"><h2>Terakhir ditutup</h2></div><div class="list">' + g.baru.map(function (t) {
          var x = baris(t);
          return '<div class="tal-row"><span class="main"><span class="t1">' + x.judul + '</span><span class="t2 num">' + rp(t.nominal) + ' · ditutup ' + esc(shortDate(t.terbayar)) + '</span></span>' +
            (bisa ? '<button type="button" class="btn small ghost" data-batal="' + esc(t.id) + '">Batalkan</button>' : '') + '</div>';
        }).join('') + '</div>' : '');

      var usai = function () { draw(); refresh(); }, item = function (b, a) { return g.items.filter(function (t) { return t.id === b.getAttribute(a); }); };
      $$('[data-setuju]', sh.el).forEach(function (b) { b.addEventListener('click', function () { openLunasSheet(g, item(b, 'data-setuju'), usai); }); });
      $$('[data-tolak]', sh.el).forEach(function (b) { b.addEventListener('click', function () { openTolakSheet(Object.assign({ tipe: 'Pengeluaran' }, item(b, 'data-tolak')[0]), usai); }); });
      if ($('#tl-semua', sh.el)) $('#tl-semua', sh.el).addEventListener('click', function () { openLunasSheet(g, g.items, usai); });
      $$('[data-peg]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        var t = findTx(b.getAttribute('data-peg'));
        if (t) { sh.close(); openTxSheet(t); return; }
        ensureMonth(b.getAttribute('data-bln')); toast('Memuat catatan ' + monthName(b.getAttribute('data-bln')) + ', ketuk sekali lagi');
      }); });
      $$('[data-pasang]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        var id = b.getAttribute('data-ke');
        enqueue('talangan.lunas', { ids: [id], titipan: true, nominal: 0, transfer: b.getAttribute('data-pasang'), tanggal: todayISO() });
        toast('Dipasangkan, sudah ditandai dibayar'); draw(); refresh();
      }); });
      $$('[data-batal]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        enqueue('talangan.batal', { ids: [b.getAttribute('data-batal')] }); toast('Dibatalkan, kembali ke daftar'); draw(); refresh();
      }); });
    }
    draw();
  });
}

// ---------- tandai dibayar: pakai uang yang dipegang dan / atau transfer baru ----------
function openLunasSheet(g, items, onDone) {
  var d = db(), rt = bukuById(g.bersama), org = bukuById(g.pemilik);
  var total = items.reduce(function (s, t) { return s + t.nominal; }, 0), pakai = Math.min(g.dipegang, total);
  var froms = d.Kantong.filter(function (k) { return k.buku === g.bersama && C.bool(k.aktif) && k.jenis !== 'Kredit'; });
  var tos = d.Kantong.filter(function (k) { return k.buku === g.pemilik && C.bool(k.aktif); });
  var terakhir = items[0].kantong, adaReimburse = items.some(function (t) { return t.reimburse; });
  var f = { titipan: pakai > 0, tanggal: todayISO(),
    kantong: ((froms.filter(function (k) { return !C.isSaldoKhusus(k); })[0] || froms[0]) || {}).id || '',
    kantong_tujuan: ((tos.filter(function (k) { return k.id === terakhir; })[0] || tos[0]) || {}).id || '' };
  var perlu = function () { return total - (f.titipan ? pakai : 0); };
  f.nominal = perlu();
  openSheet('Setujui reimburse', function (sh) {
    var chip = function (attr, id, label, on) { return '<button type="button" class="chip" ' + attr + '="' + esc(id) + '" aria-pressed="' + on + '">' + esc(label) + '</button>'; };
    function hint() {
      var s = f.nominal - perlu(), h = [];
      if (f.titipan) h.push(rp(pakai) + ' diambil dari uang ' + rt.nama + ' yang sudah dipegang ' + org.nama + ', tanpa transfer baru.');
      if (perlu() > 0 || f.nominal > 0) h.push(s === 0 ? 'Transfer ' + rp(f.nominal) + ' dicatat sekarang.' : s > 0 ? 'Lebih ' + rp(s) + ', tercatat sebagai uang ' + rt.nama + ' yang dipegang ' + org.nama + '.' : 'Kurang ' + rp(-s) + ', tetap tercatat sebagai utang ' + rt.nama + '.');
      if (C.isSaldoKhusus(C.byId(froms)[f.kantong]) && perlu() > 0) h.push('Dibayar dari ' + kantongLabel(f.kantong) + ', jadi tidak dijumlah lagi ke total pengeluaran.');
      if (adaReimburse) h.push('Reimburse yang diganti kantor atau pihak luar jangan ditandai di sini, tandai dari transaksinya.');
      return esc(h.join(' '));
    }
    function draw() {
      var tf = perlu() > 0;
      sh.el.innerHTML = '<div class="reim-sum"><div class="t1">' + esc(talanganNama(items)) + '</div><div class="num big">' + rp(total) + '</div></div>' +
        (pakai > 0 ? '<div class="field"><span class="lbl">Dibayar pakai</span><div class="chips wrap" role="group">' + chip('data-lm', '1', 'Uang yang dipegang (' + rp(g.dipegang) + ')', f.titipan) + chip('data-lm', '', 'Transfer baru', !f.titipan) + '</div></div>' : '') +
        (tf ? '<div class="field"><label for="ln-amt">Nominal transfer' + (f.titipan ? ' kekurangannya' : '') + '</label><input id="ln-amt" class="input num" inputmode="numeric" autocomplete="off" value="' + fmt(f.nominal) + '"></div>' +
          '<div class="field"><span class="lbl">Uang keluar dari</span><div class="chips wrap" role="group">' + froms.map(function (k) { return chip('data-lf', k.id, k.nama, k.id === f.kantong); }).join('') + '</div></div>' +
          '<div class="field"><span class="lbl">Masuk ke kantong ' + esc(org.nama) + '</span><div class="chips wrap" role="group">' + tos.map(function (k) { return chip('data-lt', k.id, k.nama, k.id === f.kantong_tujuan); }).join('') + '</div></div>' : '') +
        '<div class="field"><label for="ln-tgl">Tanggal dibayar</label><input id="ln-tgl" class="input" type="date" value="' + esc(f.tanggal) + '"></div>' +
        '<p class="hint" id="ln-hint">' + hint() + '</p><div class="err" id="ln-err" role="alert"></div><button type="button" class="btn" id="ln-save">' + 'Setujui, sudah di-reimburse' + '</button>';
      $$('[data-lm]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.titipan = !!b.getAttribute('data-lm'); f.nominal = perlu(); draw(); }); });
      $$('[data-lf]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.kantong = b.getAttribute('data-lf'); draw(); }); });
      $$('[data-lt]', sh.el).forEach(function (b) { b.addEventListener('click', function () { f.kantong_tujuan = b.getAttribute('data-lt'); draw(); }); });
      var a = $('#ln-amt', sh.el);
      if (a) a.addEventListener('input', function () { f.nominal = parseNum(a.value); a.value = f.nominal ? fmt(f.nominal) : ''; $('#ln-hint', sh.el).innerHTML = hint(); });
      $('#ln-tgl', sh.el).addEventListener('change', function (e) { f.tanggal = e.target.value || todayISO(); });
      $('#ln-save', sh.el).addEventListener('click', function () {
        var err = $('#ln-err', sh.el), p = { ids: items.map(function (t) { return t.id; }), nominal: f.nominal, tanggal: f.tanggal };
        if (tf) {
          if (!f.nominal) { err.textContent = 'Isi nominal transfernya dulu'; return; }
          if (!f.kantong || !f.kantong_tujuan) { err.textContent = 'Pilih kantong asal dan tujuan'; return; }
          p.kantong = f.kantong; p.kantong_tujuan = f.kantong_tujuan; p.keterangan = 'Pengganti ' + talanganNama(items);
        } else { p.titipan = true; p.nominal = 0; }
        enqueue('talangan.lunas', p);
        toast(items.length === 1 ? 'Sudah di-reimburse: ' + rp(total) : items.length + ' talangan sudah di-reimburse'); sh.close(); if (onDone) onDone();
      });
    }
    draw();
  });
}
