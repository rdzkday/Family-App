/* Kantong — Deposit: uang dompet bersama yang dititipkan ke dompet pribadi per kategori.
   Kartu ringkas (Catat & Ringkasan), rincian sisa, pakai, dan kembalikan. Aturan hitungnya di shared/core.js (bagian "deposit").
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

function depositGrup(sel) {
  var grup = {}, urut = [];
  ((S.boot && S.boot.deposit) || []).forEach(function (p) {
    if (!(p.sisa > 0) || !bukuById(p.buku) || !bukuById(p.pemilik)) return;
    if (sel && sel !== 'all' && sel !== p.buku && sel !== p.pemilik) return;
    var k = p.buku + '|' + p.pemilik;
    if (!grup[k]) { grup[k] = { key: k, buku: p.buku, pemilik: p.pemilik, total: 0, isi: [] }; urut.push(k); }
    grup[k].total += p.sisa; grup[k].isi.push(p);
  });
  return urut.map(function (k) { grup[k].isi.sort(function (a, b) { return b.sisa - a.sisa; }); return grup[k]; });
}

// ---------- kartu ringkas ----------
function renderDeposit(root, sel) {
  if (!root) return;
  root.innerHTML = depositGrup(sel).map(function (g) {
    return '<button type="button" class="card tal-kartu" data-dep-open="' + esc(g.key) + '"><span class="main"><b>Deposit ' + esc(bukuById(g.pemilik).nama) + '</b>' +
      '<span class="num">' + rp(g.total) + '</span></span><span class="tal-lihat">See more</span></button>';
  }).join('');
  $$('[data-dep-open]', root).forEach(function (b) { b.addEventListener('click', function () { openDepositSheet(b.getAttribute('data-dep-open')); }); });
}

// ---------- rincian ----------
function openDepositSheet(key) {
  var id = key.split('|'), rt = bukuById(id[0]), org = bukuById(id[1]);
  if (!rt || !org) return;
  openSheet('Deposit ' + org.nama, function (sh) {
    var g = depositGrup('all').filter(function (x) { return x.key === key; })[0], isi = g ? g.isi : [], bisa = canWrite(org.id) && canWrite(rt.id);
    var riwayat = [];
    Object.keys(S.months).forEach(function (b) { (S.months[b].transaksi || []).forEach(function (t) {
      if (!C.isDeposit(t)) return;
      var a = C.bukuOfKantong(db(), t.kantong), z = C.bukuOfKantong(db(), t.kantong_tujuan);
      if ((a === org.id && (z || t.buku) === rt.id) || (a === rt.id && z === org.id)) riwayat.push(t);
    }); });
    riwayat = riwayat.sort(function (a, b) { return (b.tanggal + String(b.dibuat || '9')).localeCompare(a.tanggal + String(a.dibuat || '9')); }).slice(0, 30);
    sh.el.innerHTML = '<div class="reim-sum dep-total"><div class="num big">' + rp(g ? g.total : 0) + '</div></div>' +
      '<div class="list">' + (isi.length ? isi.map(function (p, i) {
        var k = kategoriOf(p.kategori) || { nama: 'Tanpa kategori', warna: '#94A3B8' };
        return '<div class="dep-row" style="--c:' + k.warna + '"><div class="tal-row"><span class="main"><span class="t1">' + esc(k.nama) + '</span><span class="t2 num">' +
          (p.saldo ? 'Dari ' + esc((C.byId(db().Kantong)[p.saldo] || {}).nama || 'saldo khusus') + ', t' : 'T') + 'erakhir diisi ' + esc(shortDate(p.tanggal)) + '</span></span><span class="amt num">' + rp(p.sisa) + '</span></div>' +
          (bisa ? '<div class="row2"><button type="button" class="btn small" data-dep-pakai="' + i + '" aria-label="Pakai deposit ' + esc(k.nama) + '">Pakai</button>' +
            '<button type="button" class="btn small ghost" data-dep-kembali="' + i + '" aria-label="Kembalikan deposit ' + esc(k.nama) + '">Kembalikan</button></div>' : '') + '</div>';
      }).join('') : '<div class="empty">Tidak ada sisa deposit.</div>') + '</div>' +
      (bisa || !isi.length ? '' : '<p class="hint">Hanya ' + esc(org.nama) + ' yang bisa memakai atau mengembalikan deposit ini.</p>') +
      (riwayat.length ? '<div class="section-h tal-h"><h2>Riwayat</h2></div><div class="list">' + riwayat.map(function (t) { return txRow(t, t.tipe === 'Transfer' ? org.id : rt.id); }).join('') + '</div>' : '');
    bindTxRows(sh.el);
    $$('[data-dep-pakai]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
      var p = isi[+b.getAttribute('data-dep-pakai')]; sh.close();
      openSheet('Pakai deposit', function (s2) {
        txForm(s2.el, { tipe: 'Pengeluaran', buku: p.buku, kategori: p.kategori, kantong: depositKantong(p), walManual: true, depo: true }, { allowAdd: true, onDone: function () { s2.close(); } });
      });
    }); });
    $$('[data-dep-kembali]', sh.el).forEach(function (b) { b.addEventListener('click', function () { var p = isi[+b.getAttribute('data-dep-kembali')]; sh.close(); openDepositKembali(p); }); });
  });
}

// ---------- kembalikan sisa ----------
function openDepositKembali(p) {
  var d = db(), rt = bukuById(p.buku), k = kategoriOf(p.kategori) || { nama: '' };
  var dari = d.Kantong.filter(function (x) { return x.buku === p.pemilik && C.bool(x.aktif); });
  // deposit dari saldo khusus kembali ke saldo itu juga, supaya hitungannya tetap benar
  var ke = d.Kantong.filter(function (x) { return p.saldo ? x.id === p.saldo : x.buku === p.buku && C.bool(x.aktif) && !C.isSaldoKhusus(x) && x.jenis !== 'Kredit'; });
  if (!dari.length || !ke.length) { toast('Belum ada kantong aktif untuk pengembalian', true); return; }
  var ada = function (list, id) { return list.some(function (x) { return x.id === id; }) ? id : list[0].id; };
  var f = { nominal: p.sisa, dari: ada(dari, p.kantong), ke: ada(ke, p.asal), tanggal: todayISO() };
  openSheet('Kembalikan deposit', function (sh) {
    var chips = function (attr, list, sel) { return '<div class="chips wrap" role="group">' + list.map(function (x) { return '<button type="button" class="chip" ' + attr + '="' + esc(x.id) + '" aria-pressed="' + (x.id === sel) + '">' + esc(x.nama) + '</button>'; }).join('') + '</div>'; };
    sh.el.innerHTML = '<div class="reim-sum"><div class="t1">Sisa deposit ' + esc(k.nama) + '</div><div class="num big">' + rp(p.sisa) + '</div></div>' +
      '<div class="field"><label for="dk-amt">Nominal dikembalikan</label><input id="dk-amt" class="input num" inputmode="numeric" autocomplete="off" value="' + fmt(f.nominal) + '"></div>' +
      '<div class="field"><span class="lbl">Uang keluar dari</span>' + chips('data-dkd', dari, f.dari) + '</div>' +
      '<div class="field"><span class="lbl">Kembali ke kantong ' + esc(rt.nama) + '</span>' + chips('data-dkk', ke, f.ke) + '</div>' +
      '<div class="field"><label for="dk-tgl">Tanggal</label><input id="dk-tgl" class="input" type="date" value="' + esc(f.tanggal) + '"></div>' +
      '<p class="hint">Tidak dihitung sebagai pemasukan atau pengeluaran.</p><div class="err" id="dk-err" role="alert"></div><button type="button" class="btn" id="dk-save">Kembalikan</button>';
    var a = $('#dk-amt', sh.el);
    a.addEventListener('input', function () { f.nominal = parseNum(a.value); a.value = f.nominal ? fmt(f.nominal) : ''; $('#dk-err', sh.el).textContent = ''; });
    [['data-dkd', 'dari'], ['data-dkk', 'ke']].forEach(function (x) {
      $$('[' + x[0] + ']', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        f[x[1]] = b.getAttribute(x[0]); $$('[' + x[0] + ']', sh.el).forEach(function (y) { y.setAttribute('aria-pressed', String(y === b)); });
      }); });
    });
    $('#dk-tgl', sh.el).addEventListener('change', function (e) { f.tanggal = e.target.value || todayISO(); });
    $('#dk-save', sh.el).addEventListener('click', function () {
      var t;
      try {
        t = C.cleanTx({ id: uid(), tanggal: f.tanggal, tipe: 'Transfer', nominal: f.nominal, buku: p.pemilik, kategori: p.kategori, kantong: f.dari, kantong_tujuan: f.ke,
          keterangan: 'Sisa deposit ' + k.nama, deposit: true }, db(), me(), null);
        C.cekDeposit(db(), S.boot.deposit || [], C.geserDeposit(db(), S.boot.deposit || [], [], [t]));
      } catch (e) { $('#dk-err', sh.el).textContent = e.message; return; }
      t.deposit = true;
      enqueue('tx.save', t); toast('Deposit dikembalikan'); sh.close(); refresh();
    });
  });
}
