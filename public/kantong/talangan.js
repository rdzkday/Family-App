/* Kantong — Talangan per orang: kartu ringkas (Catat & Ringkasan), rincian pengeluaran yang belum diganti,
   uang dompet bersama yang masih dipegang orang itu, dan penandaan sudah dibayar.
   Data dari bootstrap: S.boot.talangan, S.boot.utang, S.boot.pegangan (shared/core.js computePegangan). */
'use strict';

function talPilih() { S.pilihTalangan = S.pilihTalangan || {}; return S.pilihTalangan; }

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
    return '<section class="section"><button type="button" class="card tal tal-kartu" data-tal-open="' + esc(g.key) + '">' +
      '<span class="tal-judul"><b>Talangan ' + esc(bukuById(g.pemilik).nama) + ' buat ' + esc(bukuById(g.bersama).nama) + '</b><span class="tal-lihat">Lihat rincian</span></span>' +
      talanganAngka(g) + (g.pegang.length ? '<span class="tal-untuk">' + esc(g.pegang.slice(0, 2).map(function (p) { return talanganUntuk(g, p); }).join(', ') + (g.pegang.length > 2 ? ' +' + (g.pegang.length - 2) + ' lainnya' : '')) + '</span>' : '') + '</button></section>';
  }).join('');
  $$('[data-tal-open]', root).forEach(function (b) {
    b.addEventListener('click', function () { openTalanganSheet(b.getAttribute('data-tal-open')); });
  });
}

// ---------- rincian ----------
function openTalanganSheet(key) {
  var g0 = talanganByKey(key); if (!g0) return;
  var pilih = talPilih();
  openSheet('Talangan ' + bukuById(g0.pemilik).nama, function (sh) {
    function draw() {
      var g = talanganByKey(key);
      if (!g) { sh.el.innerHTML = '<div class="empty">Semua talangan sudah beres.</div>'; return; }
      var rt = bukuById(g.bersama), org = bukuById(g.pemilik), bisa = canWrite(g.bersama);
      var dipilih = g.items.filter(function (t) { return pilih[t.id]; });
      var nPilih = dipilih.reduce(function (s, t) { return s + t.nominal; }, 0);
      var baris = function (t) {
        var k = kategoriOf(t.kategori), meta = [shortDate(t.tanggal)];
        if (k && t.keterangan) meta.push(k.nama);
        meta.push(kantongLabel(t.kantong)); if (t.reimburse) meta.push('reimburse');
        return { judul: esc(t.keterangan || (k ? k.nama : 'Pengeluaran')), meta: esc(meta.join(' · ')) };
      };
      sh.el.innerHTML = '<div class="tal-ring">' + talanganAngka(g) + '<p>' + talanganSelisih(g) + '</p></div>' +
        '<div class="section-h tal-h"><h2>Belum diganti</h2>' + (g.items.length > 1 && bisa ? '<button type="button" class="aside lnk" id="tl-semua">' + (dipilih.length === g.items.length ? 'Batal pilih' : 'Pilih semua') + '</button>' : '') + '</div>' +
        '<div class="list">' + (g.items.length ? g.items.map(function (t) {
          var x = baris(t);
          return '<label class="tal-row"><input type="checkbox" data-tal="' + esc(t.id) + '"' + (pilih[t.id] ? ' checked' : '') + (bisa ? '' : ' disabled') + '>' +
            '<span class="main"><span class="t1">' + x.judul + '</span><span class="t2">' + x.meta + '</span></span><span class="amt num">' + rp(t.nominal) + '</span></label>';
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
        }).join('') + '</div>' : '') +
        (dipilih.length ? '<div class="tal-bayar"><span class="main"><b>' + dipilih.length + ' dipilih</b><span class="num">' + rp(nPilih) + '</span></span><button type="button" class="btn" id="tl-bayar">Tandai dibayar</button></div>' : '');

      $$('[data-tal]', sh.el).forEach(function (c) { c.addEventListener('change', function () {
        var id = c.getAttribute('data-tal'); if (c.checked) pilih[id] = true; else delete pilih[id];
        draw(); var lagi = $$('[data-tal]', sh.el).filter(function (x) { return x.getAttribute('data-tal') === id; })[0]; if (lagi) lagi.focus({ preventScroll: true });
      }); });
      var s = $('#tl-semua', sh.el);
      if (s) s.addEventListener('click', function () {
        var semua = dipilih.length === g.items.length;
        g.items.forEach(function (t) { if (semua) delete pilih[t.id]; else pilih[t.id] = true; }); draw();
      });
      $$('[data-peg]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        var t = findTx(b.getAttribute('data-peg'));
        if (t) { sh.close(); openTxSheet(t); return; }
        ensureMonth(b.getAttribute('data-bln')); toast('Memuat catatan ' + monthName(b.getAttribute('data-bln')) + ', ketuk sekali lagi');
      }); });
      $$('[data-pasang]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        var id = b.getAttribute('data-ke'); delete pilih[id];
        enqueue('talangan.lunas', { ids: [id], titipan: true, nominal: 0, transfer: b.getAttribute('data-pasang'), tanggal: todayISO() });
        toast('Dipasangkan, sudah ditandai dibayar'); draw(); refresh();
      }); });
      $$('[data-batal]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        enqueue('talangan.batal', { ids: [b.getAttribute('data-batal')] }); toast('Dibatalkan, kembali ke daftar'); draw(); refresh();
      }); });
      var y = $('#tl-bayar', sh.el);
      if (y) y.addEventListener('click', function () { openLunasSheet(g, dipilih, function () { draw(); refresh(); }); });
    }
    draw();
  });
}

// ---------- tandai dibayar: pakai uang yang dipegang dan / atau transfer baru ----------
function openLunasSheet(g, items, onDone) {
  var d = db(), pilih = talPilih(), rt = bukuById(g.bersama), org = bukuById(g.pemilik);
  var total = items.reduce(function (s, t) { return s + t.nominal; }, 0), pakai = Math.min(g.dipegang, total);
  var froms = d.Kantong.filter(function (k) { return k.buku === g.bersama && C.bool(k.aktif) && k.jenis !== 'Kredit'; });
  var tos = d.Kantong.filter(function (k) { return k.buku === g.pemilik && C.bool(k.aktif); });
  var terakhir = items[0].kantong, adaReimburse = items.some(function (t) { return t.reimburse; });
  var f = { titipan: pakai > 0, tanggal: todayISO(),
    kantong: ((froms.filter(function (k) { return !C.isSaldoKhusus(k); })[0] || froms[0]) || {}).id || '',
    kantong_tujuan: ((tos.filter(function (k) { return k.id === terakhir; })[0] || tos[0]) || {}).id || '' };
  var perlu = function () { return total - (f.titipan ? pakai : 0); };
  f.nominal = perlu();
  openSheet('Tandai sudah dibayar', function (sh) {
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
        '<p class="hint" id="ln-hint">' + hint() + '</p><div class="err" id="ln-err" role="alert"></div><button type="button" class="btn" id="ln-save">' + (tf ? 'Catat transfer' : 'Tandai sudah dibayar') + '</button>';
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
        items.forEach(function (t) { delete pilih[t.id]; });
        toast(items.length + ' talangan ditandai dibayar'); sh.close(); if (onDone) onDone();
      });
    }
    draw();
  });
}
