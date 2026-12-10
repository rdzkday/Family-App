/*
 * Tes core.js tanpa data asli. Jalankan: node kantong/tools/test_core.js
 * Semua data di sini sintetis, aman dipakai di repo publik.
 */
var path = require('path');
var C = require(path.join(__dirname, '..', '..', 'public', 'shared', 'core.js'));

var lulus = 0, gagal = 0;
function ok(nama, syarat, info) {
  if (syarat) { lulus++; return; }
  gagal++;
  console.log('GAGAL: ' + nama + (info === undefined ? '' : '  -> ' + info));
}
function eq(nama, dapat, harap) { ok(nama, dapat === harap, 'dapat ' + JSON.stringify(dapat) + ', harap ' + JSON.stringify(harap)); }
function lempar(nama, fn) {
  try { fn(); gagal++; console.log('GAGAL: ' + nama + ' -> seharusnya ditolak, tapi lolos'); }
  catch (e) { ok(nama, true); }
}

var NOW = '2026-11-02T10:00:00+07:00';
var BL = '2026-11';

function seed() {
  return {
    Buku: [
      { id: 'riki', nama: 'Riki', tipe: 'Pribadi', pemilik: 'u-riki', urutan: 1 },
      { id: 'istri', nama: 'Febie', tipe: 'Pribadi', pemilik: 'u-febie', urutan: 2 },
      { id: 'rt', nama: 'Rumah Tangga', tipe: 'Bersama', pemilik: '', urutan: 3 }
    ],
    Users: [
      { id: 'u-riki', nama: 'Riki', buku: 'riki' },
      { id: 'u-febie', nama: 'Febie', buku: 'istri' }
    ],
    Kategori: [
      { id: 'makan', nama: 'Makan', tipe: 'Pengeluaran', buku: 'riki,istri,rt', warna: '#FFC2B0', hitung: true, aktif: true, urutan: 1 },
      { id: 'dapur', nama: 'Belanja dapur', tipe: 'Pengeluaran', buku: 'rt', warna: '#B8E6CF', hitung: true, aktif: true, urutan: 2 },
      { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'riki,istri', warna: '#C9B8FF', hitung: true, aktif: true, urutan: 3 },
      { id: 'titipan', nama: 'Titipan', tipe: 'Pengeluaran', buku: 'riki', warna: '#999999', hitung: false, aktif: true, urutan: 4 }
    ],
    Kantong: [
      { id: 'bca', nama: 'BCA', jenis: 'Debit', buku: 'riki', saldo_awal: 10000000, per_tanggal: '2026-10-31', limit: 0, aktif: true, urutan: 1 },
      { id: 'cash-riki', nama: 'Cash', jenis: 'Cash', buku: 'riki', saldo_awal: 500000, per_tanggal: '2026-10-31', limit: 0, aktif: true, urutan: 2 },
      { id: 'rek-febie', nama: 'Rekening', jenis: 'Debit', buku: 'istri', saldo_awal: 3000000, per_tanggal: '2026-10-31', limit: 0, aktif: true, urutan: 3 },
      { id: 'kas-rt', nama: 'Dompet RT', jenis: 'Debit', buku: 'rt', saldo_awal: 0, per_tanggal: '2026-10-31', limit: 0, aktif: true, urutan: 4 }
    ],
    Budget: [
      { id: BL + '|riki|makan', bulan: BL, buku: 'riki', kategori: 'makan', nominal: 1000000 },
      { id: BL + '|riki|setoran-rt', bulan: BL, buku: 'riki', kategori: 'setoran-rt', nominal: 5000000 },
      { id: BL + '|rt|dapur', bulan: BL, buku: 'rt', kategori: 'dapur', nominal: 3000000 }
    ],
    Transaksi: []
  };
}

function tx(o) {
  var t = { id: o.id, tanggal: o.tanggal || BL + '-05', tipe: o.tipe, nominal: o.nominal,
    buku: o.buku || '', kategori: o.kategori || '', kantong: o.kantong || '', kantong_tujuan: o.tujuan || '',
    keterangan: o.ket || '', reimburse: !!o.reimburse, oleh: o.oleh || 'u-riki', sumber: o.sumber || 'app',
    dibuat: NOW, diubah: '', dihapus: o.dihapus || '', terbayar: o.terbayar || '', tx_balik: o.balik || '' };
  return t;
}

function setup(txs) {
  var s = seed();
  s.Transaksi = (txs || []).slice();
  var store = C.memoryStore(s);
  return store;
}
function usr(store, id) { return C.byId(store.all('Users'))[id]; }
function dbOf(store) {
  var db = {};
  Object.keys(C.SCHEMA).forEach(function (t) { db[t] = store.all(t); });
  return db;
}
function ringkas(store, bukuSel) {
  var db = dbOf(store);
  var bulanTx = db.Transaksi.filter(function (t) { return !t.dihapus && String(t.tanggal).slice(0, 7) === BL; });
  return C.summarize(db, bulanTx, C.effectiveBudget(db, BL), bukuSel);
}
function utangAntara(store, bersama, pribadi) {
  var us = C.computeUtang(dbOf(store));
  var f = us.filter(function (u) { return u.dari === bersama && u.ke === pribadi; })[0];
  return f ? f.jumlah : 0;
}

// ---------------------------------------------------------------- versi & salinan core
eq('versi core naik ke 1.15.0', C.VERSION, '1.15.0');
(function () {
  // core.mjs (Edge Function Supabase) harus persis hasil build_core.js
  var fs = require('fs'), build = require(path.join(__dirname, 'build_core.js'));
  Object.keys(build.targets).forEach(function (f) {
    var ada = fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8');
    ok('salinan core sinkron: ' + f + ' (jalankan node kantong/tools/build_core.js)', ada === build.targets[f]);
  });
})();

// ---------------------------------------------------------------- arah transfer
(function () {
  var db = dbOf(setup());
  eq('pribadi -> bersama = topup', C.arahTransfer(db, tx({ id: 'a', tipe: 'Transfer', nominal: 1, kantong: 'bca', tujuan: 'kas-rt' })), 'topup');
  eq('bersama -> pribadi = ganti', C.arahTransfer(db, tx({ id: 'b', tipe: 'Transfer', nominal: 1, kantong: 'kas-rt', tujuan: 'bca' })), 'ganti');
  eq('dalam buku sendiri bukan keduanya', C.arahTransfer(db, tx({ id: 'c', tipe: 'Transfer', nominal: 1, kantong: 'bca', tujuan: 'cash-riki' })), '');
  eq('antar buku pribadi bukan keduanya', C.arahTransfer(db, tx({ id: 'd', tipe: 'Transfer', nominal: 1, kantong: 'bca', tujuan: 'rek-febie' })), '');
  eq('pengeluaran bukan transfer', C.arahTransfer(db, tx({ id: 'e', tipe: 'Pengeluaran', nominal: 1, buku: 'riki', kategori: 'makan', kantong: 'bca' })), '');
})();

// ---------------------------------------------------------------- topup masuk hitungan
(function () {
  var store = setup([
    tx({ id: 't1', tipe: 'Transfer', nominal: 5000000, buku: 'riki', kantong: 'bca', tujuan: 'kas-rt', ket: 'Topup RT' }),
    tx({ id: 't2', tipe: 'Pengeluaran', nominal: 200000, buku: 'riki', kategori: 'makan', kantong: 'bca' }),
    tx({ id: 't3', tipe: 'Pengeluaran', nominal: 400000, buku: 'rt', kategori: 'dapur', kantong: 'kas-rt' })
  ]);
  // transfer internal (setoran pribadi -> dompet bersama) bukan pengeluaran/pemasukan
  var r = ringkas(store, 'riki');
  eq('topup bukan pengeluaran Riki', r.pengeluaran, 200000);
  eq('topup tercatat sebagai transfer keluar', r.transferKeluar, 5000000);
  eq('porsi setoran tetap tercatat (info)', r.setoran, 5000000);
  ok('setoran tidak muncul sebagai kategori pengeluaran', !r.perKategori.some(function (k) { return k.id === 'setoran-rt'; }));
  eq('budget setoran lama tidak dihitung', r.budgetTotal, 1000000);

  var rt = ringkas(store, 'rt');
  eq('topup bukan pemasukan RT', rt.pemasukan, 0);
  eq('topup tercatat sebagai transfer masuk RT', rt.transferMasuk, 5000000);
  eq('porsi setoran masuk (info)', rt.setoranMasuk, 5000000);
  eq('pengeluaran RT = belanja nyata', rt.pengeluaran, 400000);
  ok('setoran masuk tidak muncul di pemasukan', !rt.perMasuk.some(function (k) { return k.id === 'setoran-rt-in'; }));
  // pindah antar kantong dalam satu buku: tidak dicatat sama sekali
  var dalam = ringkas(setup([tx({ id: 'p1', tipe: 'Transfer', nominal: 750000, buku: 'riki', kantong: 'bca', tujuan: 'cash-riki' })]), 'riki');
  eq('pindah kantong sebuku: bukan pengeluaran', dalam.pengeluaran, 0);
  eq('pindah kantong sebuku: bukan transfer keluar', dalam.transferKeluar, 0);

  var all = ringkas(store, 'all');
  eq('tampilan semua tidak dobel hitung topup', all.pengeluaran, 600000);
  eq('tampilan semua tidak catat pemasukan topup', all.pemasukan, 0);
  eq('tampilan semua tidak catat setoran', all.setoran, 0);
})();

// ---------------------------------------------------------------- penggantian bukan pengeluaran
(function () {
  var store = setup([
    tx({ id: 'g1', tipe: 'Transfer', nominal: 300000, buku: 'rt', kantong: 'kas-rt', tujuan: 'bca', ket: 'Ganti talangan' })
  ]);
  var rt = ringkas(store, 'rt');
  eq('penggantian bukan pengeluaran RT', rt.pengeluaran, 0);
  eq('penggantian tercatat transfer keluar RT', rt.transferKeluar, 300000);
  var r = ringkas(store, 'riki');
  eq('penggantian bukan pemasukan Riki', r.pemasukan, 0);
  eq('penggantian tercatat transfer masuk Riki', r.transferMasuk, 300000);
})();

// ---------------------------------------------------------------- daftar talangan
(function () {
  var store = setup([
    tx({ id: 'x1', tanggal: BL + '-03', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca', ket: 'Pasar' }),
    tx({ id: 'x2', tanggal: BL + '-01', tipe: 'Pengeluaran', nominal: 90000, buku: 'rt', kategori: 'dapur', kantong: 'cash-riki', ket: 'Sayur' }),
    tx({ id: 'x3', tipe: 'Pengeluaran', nominal: 80000, buku: 'rt', kategori: 'dapur', kantong: 'kas-rt', ket: 'Pakai dompet RT' }),
    tx({ id: 'x4', tipe: 'Pengeluaran', nominal: 70000, buku: 'riki', kategori: 'makan', kantong: 'bca', ket: 'Makan sendiri' }),
    tx({ id: 'x5', tipe: 'Pengeluaran', nominal: 60000, buku: 'rt', kategori: 'dapur', kantong: 'bca', ket: 'Sudah lunas', terbayar: BL + '-04', balik: 'ln-x' }),
    tx({ id: 'x6', tipe: 'Pengeluaran', nominal: 50000, buku: 'rt', kategori: 'dapur', kantong: 'bca', ket: 'Reimburse kantor', reimburse: true }),
    tx({ id: 'x7', tipe: 'Pengeluaran', nominal: 40000, buku: 'rt', kategori: 'dapur', kantong: 'bca', ket: 'Dihapus', dihapus: NOW })
  ]);
  var tl = C.computeTalangan(dbOf(store));
  eq('jumlah talangan', tl.length, 2);
  eq('urut dari tanggal paling lama', tl[0].id, 'x2');
  eq('talangan kedua', tl[1].id, 'x1');
  eq('pemilik talangan terbaca', tl[0].pemilik, 'riki');
  eq('buku talangan terbaca', tl[0].buku, 'rt');
  ok('belanja pakai dompet RT bukan talangan', !tl.some(function (t) { return t.id === 'x3'; }));
  ok('belanja buku sendiri bukan talangan', !tl.some(function (t) { return t.id === 'x4'; }));
  ok('yang sudah lunas tidak muncul', !tl.some(function (t) { return t.id === 'x5'; }));
  ok('reimburse kantor bukan talangan', !tl.some(function (t) { return t.id === 'x6'; }));
  ok('yang dihapus tidak muncul', !tl.some(function (t) { return t.id === 'x7'; }));
})();

// ---------------------------------------------------------------- pelunasan: nominal pas
(function () {
  var store = setup([
    tx({ id: 'p1', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca' }),
    tx({ id: 'p2', tipe: 'Pengeluaran', nominal: 90000, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  eq('utang sebelum lunas', utangAntara(store, 'rt', 'riki'), 240000);
  var res = C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['p1', 'p2'], nominal: 240000, kantong: 'kas-rt', kantong_tujuan: 'bca', tanggal: BL + '-10' }, NOW);
  eq('total talangan yang dipilih', res.total, 240000);
  eq('selisih nol', res.selisih, 0);
  eq('transfer tercatat di buku bersama', res.tx.buku, 'rt');
  eq('nominal transfer', res.tx.nominal, 240000);
  eq('utang lunas', utangAntara(store, 'rt', 'riki'), 0);
  eq('daftar talangan kosong', C.computeTalangan(dbOf(store)).length, 0);
  var saldo = C.computeSaldo(dbOf(store)).saldo;
  // BCA keluar 240rb saat belanja, lalu masuk 240rb saat diganti, jadi kembali utuh
  eq('saldo BCA kembali utuh setelah diganti', saldo.bca, 10000000);
  eq('saldo Dompet RT turun', saldo['kas-rt'], -240000);
  var rt = ringkas(store, 'rt');
  eq('pengeluaran RT tetap penuh setelah lunas', rt.pengeluaran, 240000);
})();

// ---------------------------------------------------------------- pelunasan: kurang bayar
(function () {
  var store = setup([
    tx({ id: 'k1', tipe: 'Pengeluaran', nominal: 500000, buku: 'rt', kategori: 'dapur', kantong: 'bca' }),
    tx({ id: 'k2', tipe: 'Pengeluaran', nominal: 500000, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  var res = C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['k1', 'k2'], nominal: 600000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  eq('selisih kurang tercatat', res.selisih, -400000);
  eq('sisa utang jalan terus', utangAntara(store, 'rt', 'riki'), 400000);
  eq('transaksi hilang dari daftar talangan', C.computeTalangan(dbOf(store)).length, 0);
})();

// ---------------------------------------------------------------- pelunasan: lebih bayar jadi titipan
(function () {
  var store = setup([
    tx({ id: 'l1', tipe: 'Pengeluaran', nominal: 487500, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  var res = C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['l1'], nominal: 500000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  eq('selisih lebih tercatat', res.selisih, 12500);
  eq('kelebihan jadi titipan (utang negatif)', utangAntara(store, 'rt', 'riki'), -12500);
  var saldo = C.computeSaldo(dbOf(store)).saldo;
  // keluar 487.500 saat belanja, masuk 500.000 saat diganti: kelebihan 12.500 nyangkut di kantong Riki
  eq('saldo ikut nominal riil, bukan total talangan', saldo.bca, 10000000 - 487500 + 500000);
})();

// ---------------------------------------------------------------- titipan menutup talangan berikutnya
(function () {
  var store = setup([
    tx({ id: 'c1', tanggal: BL + '-02', tipe: 'Pengeluaran', nominal: 100000, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['c1'], nominal: 250000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  eq('titipan setelah lebih bayar', utangAntara(store, 'rt', 'riki'), -150000);
  C.handle(store, usr(store, 'u-riki'), 'tx.save',
    { id: 'c2', tanggal: BL + '-08', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca', keterangan: 'Belanja lagi' }, NOW);
  eq('talangan baru termakan titipan', utangAntara(store, 'rt', 'riki'), 0);
  eq('tetap muncul di daftar sampai ditandai', C.computeTalangan(dbOf(store)).length, 1);
})();

// ---------------------------------------------------------------- batalkan pelunasan lewat hapus transfer
(function () {
  var store = setup([
    tx({ id: 'b1', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca' }),
    tx({ id: 'b2', tipe: 'Pengeluaran', nominal: 90000, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  var res = C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['b1', 'b2'], nominal: 240000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  C.handle(store, usr(store, 'u-febie'), 'tx.delete', { id: res.tx.id }, NOW);
  eq('dua transaksi balik ke daftar talangan', C.computeTalangan(dbOf(store)).length, 2);
  eq('utang kembali penuh', utangAntara(store, 'rt', 'riki'), 240000);
  var map = C.byId(dbOf(store).Transaksi);
  eq('tanda terbayar dilepas', map.b1.terbayar, '');
  eq('tautan transfer dilepas', map.b1.tx_balik, '');
})();

// ---------------------------------------------------------------- hapus satu talangan, transfer gabungan aman
(function () {
  var store = setup([
    tx({ id: 'h1', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca' }),
    tx({ id: 'h2', tipe: 'Pengeluaran', nominal: 90000, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  var res = C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['h1', 'h2'], nominal: 240000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  C.handle(store, usr(store, 'u-febie'), 'tx.delete', { id: 'h1' }, NOW);
  var map = C.byId(dbOf(store).Transaksi);
  eq('transfer gabungan tidak ikut terhapus', map[res.tx.id].dihapus, '');
  eq('transaksi lain masih lunas', map.h2.terbayar !== '', true);
  eq('kelebihan jadi titipan', utangAntara(store, 'rt', 'riki'), -150000);
})();

// ---------------------------------------------------------------- edit talangan yang sudah lunas
(function () {
  var store = setup([
    tx({ id: 'e1', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca' }),
    tx({ id: 'e2', tipe: 'Pengeluaran', nominal: 90000, buku: 'rt', kategori: 'dapur', kantong: 'bca' })
  ]);
  var res = C.handle(store, usr(store, 'u-febie'), 'talangan.lunas',
    { ids: ['e1', 'e2'], nominal: 240000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  C.handle(store, usr(store, 'u-riki'), 'tx.save',
    { id: 'e1', tanggal: BL + '-05', tipe: 'Pengeluaran', nominal: 200000, buku: 'rt', kategori: 'dapur', kantong: 'bca', keterangan: 'Nominal dibetulkan' }, NOW);
  var map = C.byId(dbOf(store).Transaksi);
  eq('transfer gabungan tetap utuh saat nominal diedit', map[res.tx.id].nominal, 240000);
  eq('status lunas dipertahankan', map.e1.tx_balik, res.tx.id);
  eq('selisih nominal muncul sebagai utang', utangAntara(store, 'rt', 'riki'), 50000);

  C.handle(store, usr(store, 'u-riki'), 'tx.save',
    { id: 'e2', tanggal: BL + '-05', tipe: 'Pengeluaran', nominal: 90000, buku: 'riki', kategori: 'makan', kantong: 'bca', keterangan: 'Pindah ke buku sendiri' }, NOW);
  var map2 = C.byId(dbOf(store).Transaksi);
  eq('pindah buku melepas tanda lunas', map2.e2.terbayar, '');
  eq('transfer gabungan tetap ada', map2[res.tx.id].dihapus, '');
})();

// ---------------------------------------------------------------- reimburse kantor tidak terganggu
(function () {
  var store = setup([
    tx({ id: 'r1', tipe: 'Pengeluaran', nominal: 300000, buku: 'riki', kategori: 'makan', kantong: 'bca', ket: 'Jamuan klien', reimburse: true })
  ]);
  var sebelum = ringkas(store, 'riki');
  eq('reimburse menunggu tetap dihitung', sebelum.pengeluaran, 300000);
  eq('penanda menunggu terisi', sebelum.reimburseMenunggu, 300000);
  C.handle(store, usr(store, 'u-riki'), 'tx.reimburse', { id: 'r1', bayar: true, kantong: 'bca', tanggal: BL + '-09' }, NOW);
  var sesudah = ringkas(store, 'riki');
  eq('setelah terbayar keluar dari pengeluaran', sesudah.pengeluaran, 0);
  eq('tercatat sebagai reimburse terbayar', sesudah.reimburse, 300000);
  eq('pemasukan otomatis tidak dihitung pendapatan', sesudah.pemasukan, 0);
  ok('reimburse kantor tidak masuk daftar talangan', C.computeTalangan(dbOf(store)).length === 0);
})();

// ---------------------------------------------------------------- kategori otomatis dibuat saat bootstrap
(function () {
  var store = setup([]);
  var boot = C.handle(store, usr(store, 'u-riki'), 'bootstrap', {}, NOW);
  var kmap = C.byId(store.all('Kategori'));
  ok('kategori setoran dibuat', !!kmap['setoran-rt']);
  ok('kategori setoran masuk dibuat', !!kmap['setoran-rt-in']);
  eq('tipe kategori setoran', kmap['setoran-rt'].tipe, 'Pengeluaran');
  eq('setoran dihitung ke budget', C.bool(kmap['setoran-rt'].hitung), true);
  ok('bootstrap mengirim daftar talangan', Array.isArray(boot.talangan));
  var jml = store.all('Kategori').length;
  C.handle(store, usr(store, 'u-riki'), 'bootstrap', {}, NOW);
  eq('bootstrap kedua tidak bikin duplikat', store.all('Kategori').length, jml);
})();

// ---------------------------------------------------------------- validasi dan izin
(function () {
  var store = setup([
    tx({ id: 'v1', tipe: 'Pengeluaran', nominal: 150000, buku: 'rt', kategori: 'dapur', kantong: 'bca' }),
    tx({ id: 'v2', tipe: 'Pengeluaran', nominal: 70000, buku: 'riki', kategori: 'makan', kantong: 'bca' }),
    tx({ id: 'v3', tipe: 'Pengeluaran', nominal: 60000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie' })
  ]);
  var febie = usr(store, 'u-febie');
  lempar('tanpa transaksi dipilih ditolak', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: [], nominal: 1000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  });
  lempar('nominal nol ditolak', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['v1'], nominal: 0, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  });
  lempar('kantong asal pribadi ditolak', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['v1'], nominal: 1000, kantong: 'bca', kantong_tujuan: 'cash-riki' }, NOW);
  });
  lempar('kantong tujuan bersama ditolak', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['v1'], nominal: 1000, kantong: 'kas-rt', kantong_tujuan: 'kas-rt' }, NOW);
  });
  lempar('transaksi buku pribadi ditolak', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['v2'], nominal: 1000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  });
  lempar('kantong tujuan tidak cocok pemilik talangan', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['v3'], nominal: 1000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  });
  lempar('transaksi tidak dikenal ditolak', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['tidak-ada'], nominal: 1000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  });
  C.handle(store, febie, 'talangan.lunas', { ids: ['v1'], nominal: 150000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  lempar('transaksi yang sudah lunas tidak bisa dilunasi dua kali', function () {
    C.handle(store, febie, 'talangan.lunas', { ids: ['v1'], nominal: 150000, kantong: 'kas-rt', kantong_tujuan: 'bca' }, NOW);
  });
  ok('Riki juga boleh mencatat pelunasan (buku bersama)',
    !!C.handle(store, usr(store, 'u-riki'), 'talangan.lunas', { ids: ['v3'], nominal: 60000, kantong: 'kas-rt', kantong_tujuan: 'rek-febie' }, NOW).tx);
})();

// ---------------------------------------------------------------- kategori tak dihitung tetap diabaikan
(function () {
  var store = setup([
    tx({ id: 'n1', tipe: 'Pengeluaran', nominal: 100000, buku: 'riki', kategori: 'titipan', kantong: 'bca' }),
    tx({ id: 'n2', tipe: 'Pengeluaran', nominal: 50000, buku: 'riki', kategori: 'makan', kantong: 'bca' })
  ]);
  eq('kategori hitung=false tidak masuk total', ringkas(store, 'riki').pengeluaran, 50000);
})();

// ================================================================ todo.*
function todoStore() { var st = setup([]); return st; }
function todoCall(store, uid, action, payload, now) { return C.handle(store, usr(store, uid), action, payload, now || NOW); }
function todoById(store, id) { return C.byId(store.all('Todo'))[id]; }

// ---------------------------------------------------------------- todo: tanpa waktu tidak membuat event
(function () {
  var st = todoStore();
  var r = todoCall(st, 'u-riki', 'todo.save', { id: 'td1', judul: '  Beli   galon ' });
  eq('todo.judul dirapikan', r.todo.judul, 'Beli galon');
  eq('todo.pemilik default diri sendiri', r.todo.pemilik, 'u-riki');
  eq('todo.tanpa waktu: tidak ada event', r.todo.gcal_event_id, '');
  eq('todo.tanpa waktu: status kosong', r.todo.gcal_status, '');
  eq('todo.tanpa waktu: kalender tidak disentuh', Object.keys(st.calendar.events).length, 0);
  eq('todo.durasi default 30', r.todo.durasi, 30);
  eq('todo.oleh tercatat', r.todo.oleh, 'u-riki');
})();

// ---------------------------------------------------------------- todo: dengan waktu masuk kalender
(function () {
  var st = todoStore();
  var r = todoCall(st, 'u-febie', 'todo.save', { id: 'td2', judul: 'Jemput paket', tanggal: '2026-11-18', jam: '14:00', durasi: 45 });
  eq('todo.event dibuat', r.todo.gcal_status, 'ok');
  ok('todo.id event tersimpan', !!r.todo.gcal_event_id);
  var ev = st.calendar.events[r.todo.gcal_event_id];
  eq('todo.judul event pakai prefix inisial', ev.judul, '[F] Jemput paket');
  eq('todo.event mulai', ev.mulai, '2026-11-18T14:00');
  eq('todo.event akhir ikut durasi', ev.akhir, '2026-11-18T14:45');
  eq('todo.event bukan seharian', ev.seharian, false);
  eq('todo.warna per pemilik (user kedua)', ev.warna, 1);
  var b = todoCall(st, 'u-riki', 'todo.save', { id: 'td3', judul: 'Bayar listrik', pemilik: 'bersama', tanggal: '2026-11-20' });
  var evb = st.calendar.events[b.todo.gcal_event_id];
  eq('todo.bersama pakai prefix [B]', evb.judul, '[B] Bayar listrik');
  eq('todo.tanggal tanpa jam = seharian', evb.seharian, true);
  eq('todo.warna bersama', evb.warna, 'bersama');
  eq('todo.jam kosong tidak menghasilkan mulai', evb.mulai, undefined);
})();

// ---------------------------------------------------------------- todo: ubah waktu, hapus waktu, hapus to-do
(function () {
  var st = todoStore();
  var r = todoCall(st, 'u-riki', 'todo.save', { id: 'td4', judul: 'Servis AC', tanggal: '2026-11-18', jam: '09:00' });
  var evId = r.todo.gcal_event_id;
  r = todoCall(st, 'u-riki', 'todo.save', { id: 'td4', judul: 'Servis AC', tanggal: '2026-11-19', jam: '10:30', durasi: 60 });
  eq('todo.ubah waktu: event yang sama dipakai', r.todo.gcal_event_id, evId);
  eq('todo.ubah waktu: event pindah', st.calendar.events[evId].mulai, '2026-11-19T10:30');
  eq('todo.ubah waktu: hanya 1 event', Object.keys(st.calendar.events).length, 1);
  r = todoCall(st, 'u-riki', 'todo.save', { id: 'td4', judul: 'Servis AC', tanggal: '' });
  eq('todo.hapus waktu: event dihapus', Object.keys(st.calendar.events).length, 0);
  eq('todo.hapus waktu: id event dikosongkan', r.todo.gcal_event_id, '');
  eq('todo.hapus waktu: to-do tetap ada', todoById(st, 'td4').dihapus, '');
  r = todoCall(st, 'u-riki', 'todo.save', { id: 'td4', judul: 'Servis AC', tanggal: '2026-11-21', jam: '08:00' });
  ok('todo.pasang waktu lagi: event baru', !!r.todo.gcal_event_id && Object.keys(st.calendar.events).length === 1);
  todoCall(st, 'u-riki', 'todo.delete', { id: 'td4' });
  eq('todo.hapus to-do: event ikut terhapus', Object.keys(st.calendar.events).length, 0);
  ok('todo.hapus to-do: soft delete', !!todoById(st, 'td4').dihapus);
  ok('todo.hapus kedua kali idempoten', !!todoCall(st, 'u-riki', 'todo.delete', { id: 'td4' }).id);
  eq('todo.list tidak memuat yang dihapus', todoCall(st, 'u-riki', 'todo.list', {}).todos.length, 0);
  lempar('todo.simpan ulang yang sudah dihapus ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'td4', judul: 'X' }); });
})();

// ---------------------------------------------------------------- todo: selesai
(function () {
  var st = todoStore();
  todoCall(st, 'u-riki', 'todo.save', { id: 'td5', judul: 'Bayar listrik', pemilik: 'bersama', tanggal: '2026-11-18', jam: '19:00' });
  var r = todoCall(st, 'u-febie', 'todo.done', { id: 'td5', selesai: true });
  eq('todo.selesai tercatat', r.todo.selesai, true);
  eq('todo.siapa yang menyelesaikan', r.todo.selesai_oleh, 'u-febie');
  var ev = st.calendar.events[r.todo.gcal_event_id];
  eq('todo.selesai: event dibiarkan, judul diberi centang', ev.judul, '[B] ✓ Bayar listrik');
  eq('todo.selesai: event tidak dihapus', Object.keys(st.calendar.events).length, 1);
  r = todoCall(st, 'u-riki', 'todo.done', { id: 'td5', selesai: false });
  eq('todo.batal selesai: centang hilang', st.calendar.events[r.todo.gcal_event_id].judul, '[B] Bayar listrik');
  eq('todo.batal selesai: selesai_oleh kosong', r.todo.selesai_oleh, '');
})();

// ---------------------------------------------------------------- todo: izin
(function () {
  var st = todoStore();
  todoCall(st, 'u-riki', 'todo.save', { id: 'tr', judul: 'Punya Riki' });
  todoCall(st, 'u-febie', 'todo.save', { id: 'tf', judul: 'Punya Febie', tanggal: '2026-11-18' });
  todoCall(st, 'u-riki', 'todo.save', { id: 'tb', judul: 'Bersama', pemilik: 'bersama' });
  var semua = todoCall(st, 'u-febie', 'todo.list', {}).todos;
  eq('todo.semua orang bisa lihat semua', semua.length, 3);
  var untukku = semua.filter(function (t) { return C.canWriteTodo(usr(st, 'u-febie'), t); }).map(function (t) { return t.id; }).sort();
  eq('todo.filter Untukku Febie = milik Febie + bersama', untukku.join(','), 'tb,tf');
  lempar('todo.Febie tidak bisa ubah milik Riki', function () { todoCall(st, 'u-febie', 'todo.save', { id: 'tr', judul: 'Diubah' }); });
  lempar('todo.Febie tidak bisa centang milik Riki', function () { todoCall(st, 'u-febie', 'todo.done', { id: 'tr', selesai: true }); });
  lempar('todo.Febie tidak bisa hapus milik Riki', function () { todoCall(st, 'u-febie', 'todo.delete', { id: 'tr' }); });
  lempar('todo.Riki tidak bisa ubah milik Febie', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'tf', judul: 'Diubah' }); });
  eq('todo.milik Riki tidak berubah', todoById(st, 'tr').judul, 'Punya Riki');
  ok('todo.Febie bisa ubah bersama', !!todoCall(st, 'u-febie', 'todo.save', { id: 'tb', judul: 'Bersama diubah' }).todo);
  ok('todo.Riki bisa buat to-do untuk Febie', !!todoCall(st, 'u-riki', 'todo.save', { id: 'tf2', judul: 'Untuk Febie', pemilik: 'u-febie' }).todo);
  lempar('todo.setelah dibuat untuk Febie, Riki tidak bisa ubah lagi', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'tf2', judul: 'X' }); });
  lempar('todo.pemilik tidak dikenal ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'tx', judul: 'X', pemilik: 'orang-lain' }); });
})();

// ---------------------------------------------------------------- todo: validasi
(function () {
  var st = todoStore();
  lempar('todo.judul kosong ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'v1', judul: '   ' }); });
  lempar('todo.tanggal salah ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'v1', judul: 'X', tanggal: '18-11-2026' }); });
  lempar('todo.jam salah ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'v1', judul: 'X', tanggal: '2026-11-18', jam: '25:00' }); });
  lempar('todo.durasi terlalu kecil ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'v1', judul: 'X', tanggal: '2026-11-18', jam: '10:00', durasi: 1 }); });
  lempar('todo.id kosong ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { judul: 'X' }); });
  var r = todoCall(st, 'u-riki', 'todo.save', { id: 'v2', judul: 'X', jam: '10:00' });
  eq('todo.jam tanpa tanggal disimpan (jam opsional to-do)', r.todo.jam, '10:00');
  eq('todo.jam tanpa tanggal tidak masuk kalender', C.todoPerluEvent(r.todo), false);
  lempar('todo.jam tanpa tanggal tetap divalidasi', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'v3', judul: 'X', jam: '24:61' }); });
  var panjang = new Array(200).join('a');
  eq('todo.judul dipotong 120', todoCall(st, 'u-riki', 'todo.save', { id: 'v3', judul: panjang }).todo.judul.length, 120);
  eq('todo.event lewat tengah malam', C.todoEventSpec({ id: 'x', judul: 'X', pemilik: 'u-riki', tanggal: '2026-12-31', jam: '23:50', durasi: 30 }, dbOf(st)).akhir, '2027-01-01T00:20');
})();

// ---------------------------------------------------------------- todo: kalender gagal -> to-do tetap tersimpan, bisa coba lagi
(function () {
  var st = todoStore();
  st.calendar.gagal = 'Kalender tidak bisa diakses';
  var r = todoCall(st, 'u-riki', 'todo.save', { id: 'g1', judul: 'Dokter gigi', tanggal: '2026-11-18', jam: '15:00' });
  eq('todo.gagal: to-do tetap tersimpan', todoById(st, 'g1').judul, 'Dokter gigi');
  eq('todo.gagal: status gagal', r.todo.gcal_status, 'gagal');
  eq('todo.gagal: pesan tersimpan', r.todo.gcal_error, 'Kalender tidak bisa diakses');
  eq('todo.gagal: tidak ada event', r.todo.gcal_event_id, '');
  st.calendar.gagal = '';
  r = todoCall(st, 'u-riki', 'todo.sync', { id: 'g1' });
  eq('todo.coba lagi: berhasil', r.todo.gcal_status, 'ok');
  ok('todo.coba lagi: event dibuat', !!st.calendar.events[r.todo.gcal_event_id]);
  lempar('todo.coba lagi milik orang lain ditolak', function () { todoCall(st, 'u-febie', 'todo.sync', { id: 'g1' }); });
  // tanpa adapter kalender sama sekali (server belum setup)
  var st2 = todoStore(); st2.calendar = null;
  var r2 = todoCall(st2, 'u-riki', 'todo.save', { id: 'g2', judul: 'X', tanggal: '2026-11-18' });
  eq('todo.tanpa kalender: status gagal jelas', r2.todo.gcal_status, 'gagal');
  eq('todo.tanpa kalender: to-do tanpa waktu tetap bersih', todoCall(st2, 'u-riki', 'todo.save', { id: 'g3', judul: 'Y' }).todo.gcal_status, '');
})();

// ---------------------------------------------------------------- todo: request ulang (offline/retry) tidak bikin event dobel
(function () {
  var st = todoStore();
  var p = { id: 'd1', judul: 'Arisan', tanggal: '2026-11-22', jam: '16:00', durasi: 30 };
  var a = todoCall(st, 'u-riki', 'todo.save', p);
  var b = todoCall(st, 'u-riki', 'todo.save', p);
  eq('todo.ulang: event sama', b.todo.gcal_event_id, a.todo.gcal_event_id);
  eq('todo.ulang: tetap 1 event', Object.keys(st.calendar.events).length, 1);
  var r = todoCall(st, 'u-riki', 'batch', { ops: [
    { opId: 'a', action: 'todo.save', payload: p },
    { opId: 'b', action: 'todo.done', payload: { id: 'd1', selesai: true } },
    { opId: 'c', action: 'todo.list' }
  ] });
  eq('todo.batch semua ok', r.results.map(function (x) { return x.ok; }).join(','), 'true,true,true');
  eq('todo.batch list memuat hasil terbaru', r.results[2].data.todos[0].selesai, true);
  eq('todo.batch tetap 1 event', Object.keys(st.calendar.events).length, 1);
})();

// ---------------------------------------------------------------- todo: list membuang yang selesai lama
(function () {
  var st = todoStore();
  todoCall(st, 'u-riki', 'todo.save', { id: 'l1', judul: 'Lama' }, '2026-09-01T10:00:00+07:00');
  todoCall(st, 'u-riki', 'todo.done', { id: 'l1', selesai: true }, '2026-09-02T10:00:00+07:00');
  todoCall(st, 'u-riki', 'todo.save', { id: 'l2', judul: 'Baru selesai' });
  todoCall(st, 'u-riki', 'todo.done', { id: 'l2', selesai: true });
  todoCall(st, 'u-riki', 'todo.save', { id: 'l3', judul: 'Belum selesai' }, '2026-09-01T10:00:00+07:00');
  var ids = todoCall(st, 'u-riki', 'todo.list', {}).todos.map(function (t) { return t.id; }).sort().join(',');
  eq('todo.list: selesai lama disembunyikan, yang belum selesai tetap', ids, 'l2,l3');
})();

// ================================================================ catatan & agenda evaluasi (Beranda)
(function () {
  var st = todoStore();
  var r = todoCall(st, 'u-riki', 'todo.save', { id: 'c1', tipe: 'catatan', isi: 'Ide kado Ibu\nsyal rajut', tanggal: '2026-11-20', jam: '10:00' });
  eq('catatan: judul dari baris pertama', r.todo.judul, 'Ide kado Ibu');
  eq('catatan: isi utuh', r.todo.isi, 'Ide kado Ibu\nsyal rajut');
  eq('catatan: waktu dibuang', r.todo.tanggal + '|' + r.todo.jam, '|');
  eq('catatan: tidak pernah masuk kalender', Object.keys(st.calendar.events).length, 0);
  eq('catatan: tipe tersimpan', todoById(st, 'c1').tipe, 'catatan');
  lempar('catatan: tidak bisa dicentang', function () { todoCall(st, 'u-riki', 'todo.done', { id: 'c1', selesai: true }); });
  lempar('catatan kosong ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'c2', tipe: 'catatan', isi: '  ' }); });
  var b = todoCall(st, 'u-febie', 'todo.save', { id: 'c3', tipe: 'catatan', isi: 'Daftar belanja', pemilik: 'bersama' });
  eq('catatan bersama boleh', b.todo.pemilik, 'bersama');
  lempar('catatan pribadi orang lain tidak bisa diubah', function () { todoCall(st, 'u-febie', 'todo.save', { id: 'c1', tipe: 'catatan', isi: 'x' }); });
  var lama = todoCall(st, 'u-riki', 'todo.save', { id: 'o1', judul: 'Baris lama tanpa tipe' });
  st.data.Todo.forEach(function (x) { if (x.id === 'o1') x.tipe = ''; });
  eq('baris lama tanpa tipe dianggap to-do', C.todoTipe(todoById(st, 'o1')), 'todo');
  ok('tipe ngawur ditolak', (function () { try { todoCall(st, 'u-riki', 'todo.save', { id: 'z', judul: 'x', tipe: 'rahasia' }); return false; } catch (e) { return true; } })());
  void lama;
})();

(function () {
  var st = todoStore();
  lempar('evaluasi tanpa tanggal ditolak', function () { todoCall(st, 'u-riki', 'todo.save', { id: 'e0', tipe: 'evaluasi' }); });
  var r = todoCall(st, 'u-riki', 'todo.save', { id: 'e1', tipe: 'evaluasi', tanggal: '2026-11-29', jam: '19:00', durasi: 60 });
  eq('evaluasi: judul default', r.todo.judul, 'Evaluasi bulanan');
  eq('evaluasi: default bersama', r.todo.pemilik, 'bersama');
  eq('evaluasi: masuk kalender', r.todo.gcal_status, 'ok');
  eq('evaluasi: prefix [B]', st.calendar.events[r.todo.gcal_event_id].judul, '[B] Evaluasi bulanan');
  var todos = st.all('Todo');
  eq('pengingat: 7 jam sebelum belum muncul', C.evaluasiPengingat(todos, '2026-11-29T12:00'), null);
  var p = C.evaluasiPengingat(todos, '2026-11-29T13:00');
  ok('pengingat: tepat 6 jam sebelum muncul', !!p);
  eq('pengingat: sisa menit', p && p.menit, 360);
  ok('pengingat: selama acara masih muncul', !!C.evaluasiPengingat(todos, '2026-11-29T19:30'));
  eq('pengingat: setelah acara selesai hilang', C.evaluasiPengingat(todos, '2026-11-29T20:00'), null);
  todoCall(st, 'u-febie', 'todo.done', { id: 'e1', selesai: true });
  eq('pengingat: evaluasi selesai tidak muncul', C.evaluasiPengingat(st.all('Todo'), '2026-11-29T15:00'), null);
  todoCall(st, 'u-riki', 'todo.save', { id: 'e2', tipe: 'evaluasi', tanggal: '2026-12-27' });
  ok('pengingat: seharian muncul mulai 18.00 hari sebelumnya', !!C.evaluasiPengingat(st.all('Todo'), '2026-12-26T18:00') && !C.evaluasiPengingat(st.all('Todo'), '2026-12-26T17:59'));
  todoCall(st, 'u-riki', 'todo.save', { id: 'b1', judul: 'To-do biasa', tanggal: '2026-12-27', jam: '09:00' });
  eq('pengingat: to-do biasa tidak dihitung', C.evaluasiPengingat(st.all('Todo'), '2026-12-27T08:00').todo.id, 'e2');
})();

// ================================================================ KOMITMEN (Fase 4a: baca & cari)
// Isi di bawah sintetis/placeholder, BUKAN isi kesepakatan asli.
function komitmenSeed() {
  var s = seed();
  var T1 = '2026-10-01T20:00:00+07:00', T2 = '2026-11-01T20:00:00+07:00';
  var A = function (x) { return JSON.stringify(x); };
  s.KomitmenBab = [
    { id: 'bab-def', nomor: 'II', judul: 'Definisi', urutan: 2, dibuat_at: T1, dihapus: '' },
    { id: 'bab-pra', nomor: 'I', judul: 'Perjanjian Pranikah', urutan: 1, dibuat_at: T1, dihapus: '' },
    { id: 'bab-lama', nomor: 'IX', judul: 'Terhapus', urutan: 9, dibuat_at: T1, dihapus: T2 }
  ];
  var P = function (id, nomor, bab, tipe, judul, status, versiId, extra) {
    var o = { id: id, nomor: nomor, bab_id: bab, tipe: tipe, judul: judul, kata_kunci: '', sumber_asal: 'app', rujukan_asli: '', terkunci: false,
      status: status, versi_berlaku_id: versiId, dibuat_oleh: 'u-riki', dibuat_at: T1, diubah_at: T1, dihapus: '' };
    Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
    return o;
  };
  s.KomitmenPasal = [
    P('p3', 3, 'bab-pra', 'kesepakatan', 'Harta bawaan', 'berlaku', 'v3-1', { sumber_asal: 'pranikah', terkunci: 'TRUE', rujukan_asli: 'Pasal 3 Perjanjian Pranikah', kata_kunci: 'aset, harta' }),
    P('p4', 4, 'bab-def', 'kesepakatan', 'Chat pribadi', 'berlaku', 'v4-2'),
    P('p12', 12, 'bab-def', 'kesepakatan', 'Waktu berdua', 'berlaku', 'v12-1', { kata_kunci: 'kencan' }),
    P('p13', 13, 'bab-pra', 'kesepakatan', 'Utang', 'berlaku', 'v13-1', { sumber_asal: 'pranikah', terkunci: true, rujukan_asli: 'Pasal 13 Perjanjian Pranikah' }),
    P('p16', 16, 'bab-def', 'definisi', 'Selingkuh', 'berlaku', 'v16-1'),
    P('p17', 17, 'bab-def', 'definisi', 'Lawan jenis', 'berlaku', 'v17-1'),
    P('p18', 18, 'bab-def', 'kesepakatan', 'Aturan lama', 'dicabut', 'v18-2'),
    P('p19', 19, 'bab-def', 'kesepakatan', 'Usulan baru', 'usulan', ''),
    P('p20', 20, 'bab-def', 'kesepakatan', 'Salah input', 'berlaku', 'v20-1', { dihapus: T2 })
  ];
  var V = function (id, pasal, versi, ayat, jenis, status, sejak, sah, alasan) {
    return { id: id, pasal_id: pasal, versi: versi, isi_ayat: typeof ayat === 'string' ? ayat : A(ayat), alasan: alasan || '', jenis: jenis, sumber: 'evaluasi',
      evaluasi_id: '', pengesahan_id: sah || '', status: status, berlaku_sejak: sejak || '', dibuat_oleh: 'u-riki', dibuat_at: sejak || T2 };
  };
  s.KomitmenVersi = [
    V('v3-1', 'p3', 1, ['[Contoh] Harta yang dibawa sebelum menikah tetap milik masing-masing.', '[Contoh] Hasilnya juga.'], 'baru', 'berlaku', T1, 'sah-pra'),
    V('v4-1', 'p4', 1, ['Versi lama ayat satu.'], 'baru', 'digantikan', T1, 'sah-pra'),
    V('v4-2', 'p4', 2, ['Chat dengan lawan jenis secukupnya.', 'Tidak menyembunyikan percakapan yang bisa dianggap selingkuh.'], 'ubah', 'berlaku', T2, 'sah-okt', 'Diperjelas'),
    V('v4-3', 'p4', 3, ['Usulan perubahan.'], 'ubah', 'usulan', '', 'sah-nov'),
    V('v12-1', 'p12', 1, ['Satu malam per minggu tanpa HP.'], 'baru', 'berlaku', T1, 'sah-pra'),
    V('v13-1', 'p13', 1, ['Utang 12 bulan sebelum menikah ditanggung sendiri.'], 'baru', 'berlaku', T1, 'sah-pra'),
    V('v16-1', 'p16', 1, 'Selingkuh adalah [placeholder].', 'baru', 'berlaku', T1, 'sah-pra'),
    V('v17-1', 'p17', 1, ['Lawan jenis adalah [placeholder].'], 'baru', 'berlaku', T1, 'sah-pra'),
    V('v18-1', 'p18', 1, ['Isi aturan lama.'], 'baru', 'digantikan', T1, 'sah-pra'),
    V('v18-2', 'p18', 2, [], 'cabut', 'berlaku', T2, 'sah-okt', 'Sudah tidak relevan'),
    V('v19-1', 'p19', 1, ['Isi usulan.'], 'baru', 'usulan', '', 'sah-nov'),
    V('v20-1', 'p20', 1, ['Terhapus permanen.'], 'baru', 'berlaku', T1, 'sah-pra')
  ];
  var K = function (id, pasal, isi, status, sejak, jenis) {
    return { id: id, pasal_id: pasal, isi: isi, menggantikan_id: '', jenis: jenis || 'baru', evaluasi_id: '', pengesahan_id: 'sah-okt', status: status,
      berlaku_sejak: sejak, dibuat_oleh: 'u-febie', dibuat_at: sejak || T2 };
  };
  s.KomitmenKeterangan = [
    K('k2', 'p3', 'Keterangan kedua, termasuk hadiah dari lawan jenis.', 'berlaku', T2),
    K('k1', 'p3', 'Keterangan pertama.', 'berlaku', T1),
    K('k0', 'p3', 'Keterangan yang sudah diganti.', 'digantikan', T1),
    K('k9', 'p3', 'Keterangan usulan.', 'usulan', '')
  ];
  s.Pengesahan = [
    { id: 'sah-pra', judul: 'Perjanjian Pranikah', jenis: 'pranikah', evaluasi_id: '', ttd_riki: 'M0 0L10 10', ttd_riki_at: T1, ttd_febie: 'M0 10L10 0', ttd_febie_at: T1, isi_hash: 'x', status: 'sah', dibuat_at: T1 },
    { id: 'sah-okt', judul: 'Evaluasi Okt 2026', jenis: 'evaluasi', evaluasi_id: '', ttd_riki: 'M1 1', ttd_riki_at: T2, ttd_febie: 'M2 2', ttd_febie_at: T2, isi_hash: 'y', status: 'sah', dibuat_at: T2 },
    { id: 'sah-nov', judul: 'Evaluasi Nov 2026', jenis: 'evaluasi', evaluasi_id: '', ttd_riki: 'M3 3', ttd_riki_at: T2, ttd_febie: '', ttd_febie_at: '', isi_hash: '', status: 'menunggu', dibuat_at: T2 },
    { id: 'sah-batal', judul: 'Batal', jenis: 'tunggal', evaluasi_id: '', ttd_riki: '', ttd_riki_at: '', ttd_febie: '', ttd_febie_at: '', isi_hash: '', status: 'batal', dibuat_at: T2 }
  ];
  return s;
}
function komCall(st, uid, action, payload) {
  var u = st.all('Users').filter(function (x) { return x.id === uid; })[0];
  return C.handle(st, u, action, payload || {}, NOW);
}

(function () {
  var st = C.memoryStore(komitmenSeed());
  var L = komCall(st, 'u-riki', 'komitmen.list');
  var by = {}; L.pasal.forEach(function (p) { by[p.nomor] = p; });
  eq('komitmen.bab urut & yang dihapus hilang', L.bab.map(function (b) { return b.nomor; }).join(','), 'I,II');
  eq('komitmen.pasal terhapus tidak dikirim', !!by[20], false);
  eq('komitmen.urut nomor', L.pasal.map(function (p) { return p.nomor; }).join(','), '3,4,12,13,16,17,18,19');
  eq('komitmen.jumlah berlaku', L.berlaku, 6);
  // pranikah
  eq('komitmen.pranikah terkunci', by[3].terkunci, true);
  eq('komitmen.pranikah sumber_asal', by[3].sumber_asal, 'pranikah');
  eq('komitmen.kata kunci jadi array', by[3].kata_kunci.join('|'), 'aset|harta');
  eq('komitmen.ayat dari JSON', by[3].ayat.length, 2);
  eq('komitmen.ayat teks biasa = satu ayat', by[16].ayat.join('|'), 'Selingkuh adalah [placeholder].');
  eq('komitmen.keterangan hanya yang berlaku, urut tanggal', by[3].keterangan.map(function (k) { return k.id; }).join(','), 'k1,k2');
  eq('komitmen.ada usulan keterangan ditandai', by[3].ada_usulan, true);
  // versi
  eq('komitmen.ubah: tampil versi 2', by[4].versi, 2);
  eq('komitmen.ubah: isi versi berlaku, bukan usulan', by[4].ayat[0], 'Chat dengan lawan jenis secukupnya.');
  eq('komitmen.ubah: tanggal = TTD versi berlaku', by[4].berlaku_sejak, '2026-11-01T20:00:00+07:00');
  eq('komitmen.ubah: usulan perubahan ditandai', by[4].ada_usulan, true);
  eq('komitmen.versi 1 tanpa usulan', by[12].ada_usulan, false);
  // cabut & usulan
  eq('komitmen.dicabut: status', by[18].status, 'dicabut');
  eq('komitmen.dicabut: isi terakhir tetap terbaca', by[18].ayat[0], 'Isi aturan lama.');
  eq('komitmen.dicabut: alasan', by[18].dicabut && by[18].dicabut.alasan, 'Sudah tidak relevan');
  eq('komitmen.usulan pasal baru: isi usulan tampil', by[19].ayat[0], 'Isi usulan.');
  eq('komitmen.usulan pasal baru: belum ada tanggal berlaku', by[19].berlaku_sejak, '');
  eq('komitmen.usulan pasal baru: belum ada TTD', by[19].pengesahan_id, '');
  // pengesahan
  ok('komitmen.lembar dirujuk ikut dikirim', !!L.pengesahan['sah-pra'] && !!L.pengesahan['sah-okt']);
  eq('komitmen.lembar yang belum sah tidak dikirim sebagai TTD pasal', !!L.pengesahan['sah-nov'], false);
  eq('komitmen.menunggu TTD Riki (sudah TTD)', L.menunggu_ttd, 0);
  eq('komitmen.menunggu TTD Febie', komCall(st, 'u-febie', 'komitmen.list').menunggu_ttd, 1);
  eq('komitmen.slot TTD Riki', C.slotTtd({ id: 'u-riki', buku: 'riki' }), 'riki');
  eq('komitmen.slot TTD pasangan', C.slotTtd({ id: 'istri', buku: 'istri' }), 'febie');
  eq('komitmen.slot TTD master rumah tangga lain', C.slotTtd({ id: 'budi', buku: 'budi', peran: 'master' }), 'riki');
  eq('komitmen.slot TTD anggota rumah tangga lain', C.slotTtd({ id: 'ani', buku: 'ani', peran: 'anggota' }), 'febie');
  // lihat juga
  eq('komitmen.lihat juga definisi Selingkuh', by[16].lihat_juga.join(','), '4');
  eq('komitmen.lihat juga definisi Lawan jenis (ayat + keterangan)', by[17].lihat_juga.join(','), '3,4');
  eq('komitmen.lihat juga hanya untuk definisi', by[4].lihat_juga.length, 0);
  // tidak menyentuh kalender
  eq('komitmen.tidak membuat event kalender', Object.keys(st.calendar.events).length, 0);
  // riwayat
  var H = komCall(st, 'u-febie', 'komitmen.history', { pasal_id: 'p4' });
  eq('komitmen.history terbaru dulu', H.riwayat.map(function (r) { return r.id; }).join(','), 'v4-3,v4-2,v4-1');
  eq('komitmen.history judul lembar', H.riwayat[1].pengesahan_judul, 'Evaluasi Okt 2026');
  ok('komitmen.history pranikah memuat keterangan', komCall(st, 'u-riki', 'komitmen.history', { pasal_id: 'p3' }).riwayat.some(function (r) { return r.jenis_item === 'keterangan'; }));
  lempar('komitmen.history pasal tak dikenal', function () { komCall(st, 'u-riki', 'komitmen.history', { pasal_id: 'x' }); });
  lempar('komitmen.history pasal terhapus', function () { komCall(st, 'u-riki', 'komitmen.history', { pasal_id: 'p20' }); });
  lempar('komitmen.aksi fase berikutnya belum ada', function () { komCall(st, 'u-riki', 'komitmen.propose', {}); });
  // kosong
  var kosong = C.handle(C.memoryStore(seed()), { id: 'u-riki', nama: 'Riki', buku: 'riki' }, 'komitmen.list', {}, NOW);
  eq('komitmen.tanpa data: daftar kosong', kosong.pasal.length + kosong.bab.length + kosong.berlaku, 0);
})();

// ---------------------------------------------------------------- komitmen: pencarian
(function () {
  var L = C.handle(C.memoryStore(komitmenSeed()), { id: 'u-riki', nama: 'Riki', buku: 'riki' }, 'komitmen.list', {}, NOW);
  var cari = function (q) { return C.cariKomitmen(L.pasal, q); };
  var nomor = function (q) { return cari(q).map(function (h) { return h.pasal.nomor; }).join(','); };
  eq('cari.angka: nomor', C.nomorDariKueri('12'), 12);
  eq('cari."pasal 12"', C.nomorDariKueri('pasal 12'), 12);
  eq('cari."Psl. 12"', C.nomorDariKueri('Psl. 12'), 12);
  eq('cari."  PASAL   7 "', C.nomorDariKueri('  PASAL   7 '), 7);
  eq('cari."12a" bukan nomor', C.nomorDariKueri('12a'), 0);
  eq('cari."12" → Pasal 12 paling atas', cari('12')[0].pasal.nomor, 12);
  eq('cari."12" juga temukan angka 12 di isi', nomor('12'), '12,13');
  eq('cari."pasal 12" → Pasal 12 paling atas', cari('pasal 12')[0].pasal.nomor, 12);
  eq('cari."psl 12" → Pasal 12 paling atas', cari('psl 12')[0].pasal.nomor, 12);
  eq('cari.nomor tingkat 0', cari('psl 12')[0].tingkat, 0);
  eq('cari."3" tidak cocok "13"', nomor('3'), '3');
  eq('cari.kosong', cari('   ').length, 0);
  // isi
  var lj = cari('lawan jenis');
  eq('cari."lawan jenis": judul dulu, lalu isi & keterangan', lj.map(function (h) { return h.pasal.nomor; }).join(','), '17,3,4');
  var h4 = lj.filter(function (h) { return h.pasal.nomor === 4; })[0];
  eq('cari."lawan jenis": lokasi di ayat (1)', h4.lokasi[0].di + h4.lokasi[0].idx, 'ayat0');
  var h3 = lj.filter(function (h) { return h.pasal.nomor === 3; })[0];
  eq('cari."lawan jenis": lokasi di keterangan', h3.lokasi[0].di, 'keterangan');
  eq('cari.huruf besar diabaikan', nomor('SELINGKUH'), nomor('selingkuh'));
  eq('cari."selingkuh": definisi dulu, pemakai istilah sesudahnya', nomor('selingkuh'), '16,4');
  eq('cari.kata kunci', cari('kencan')[0].pasal.nomor, 12);
  eq('cari.kata kunci tingkat 2', cari('kencan')[0].tingkat, 2);
  eq('cari."pasal 3 pranikah" → rujukan asli', nomor('pasal 3 pranikah'), '3');
  eq('cari.rujukan: lokasi', cari('pasal 3 pranikah')[0].lokasi[0].di, 'rujukan');
  eq('cari.semua kata harus ada', nomor('selingkuh kencan'), '');
  eq('cari.tidak ketemu', cari('zzz').length, 0);
  eq('cari.aksen diabaikan', C.normCari('Kafé'), 'kafe');
  ok('cari.isi dicabut tetap bisa dicari (UI yang menyaring)', cari('aturan lama').length === 1);
  eq('cari.ayatDari array', C.ayatDari(['a', 2]).join('|'), 'a|2');
  eq('cari.ayatDari kosong', C.ayatDari('').length, 0);
  var t0 = Date.now(); for (var i = 0; i < 200; i++) cari('lawan jenis'); 
  ok('cari.cepat (200 kali < 1 detik)', Date.now() - t0 < 1000, (Date.now() - t0) + ' ms');
})();

// ================================================================ Ruang Catat (jurnal pribadi)
(function () {
  var st = todoStore();
  var isi = JSON.stringify({ date: '2026-11-02', mood: 2, emotions: ['Lelah'], tags: [], answers: [] });
  var r = todoCall(st, 'u-febie', 'jurnal.save', { id: 'u-febie|2026-11-02', isi: isi });
  eq('jurnal: tanggal dari id', r.jurnal.tanggal, '2026-11-02');
  eq('jurnal: jenis entri', r.jurnal.jenis, 'entri');
  todoCall(st, 'u-febie', 'jurnal.save', { id: 'u-febie|_pengaturan', isi: '{"profile":{"name":"F"}}' });
  eq('jurnal: Febie lihat 2 baris miliknya', todoCall(st, 'u-febie', 'jurnal.list', {}).jurnal.length, 2);
  eq('jurnal: Riki tidak lihat jurnal Febie', todoCall(st, 'u-riki', 'jurnal.list', {}).jurnal.length, 0);
  lempar('jurnal: Riki tidak bisa tulis id Febie', function () { todoCall(st, 'u-riki', 'jurnal.save', { id: 'u-febie|2026-11-03', isi: '{}' }); });
  lempar('jurnal: Riki tidak bisa hapus id Febie', function () { todoCall(st, 'u-riki', 'jurnal.delete', { id: 'u-febie|2026-11-02' }); });
  lempar('jurnal: tanggal ngawur ditolak', function () { todoCall(st, 'u-febie', 'jurnal.save', { id: 'u-febie|kemarin', isi: '{}' }); });
  lempar('jurnal: isi bukan JSON ditolak', function () { todoCall(st, 'u-febie', 'jurnal.save', { id: 'u-febie|2026-11-04', isi: 'halo' }); });
  todoCall(st, 'u-febie', 'jurnal.delete', { id: 'u-febie|2026-11-02' });
  eq('jurnal: hapus menyembunyikan baris', todoCall(st, 'u-febie', 'jurnal.list', {}).jurnal.length, 1);
  eq('jurnal: isi dikosongkan setelah dihapus', C.byId(st.all('Jurnal'))['u-febie|2026-11-02'].isi, '');
})();

// ---------- Komitmen Fase 4b: ubah, cabut, keterangan, lembar & TTD ----------
(function () {
  var st = C.memoryStore(komitmenSeed());
  var R = 'u-riki', F = 'u-febie', SIG = 'M10 10 L 50 40 L 90 20';
  var L = function (u) { return komCall(st, u || R, 'komitmen.list'); };
  var P = function (n, u) { return L(u).pasal.filter(function (p) { return p.nomor === n; })[0]; };
  var lembar = function (id, u) { return komCall(st, u || R, 'pengesahan.get', { id: id }); };
  var tt = function (u, id, extra) { var l = lembar(id, u); var p = { id: id, ttd: SIG, isi_hash: l.isi_hash }; Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; }); return komCall(st, u, 'pengesahan.sign', p); };
  // pranikah dikunci
  lempar('4b: ubah pasal pranikah ditolak', function () { komCall(st, R, 'komitmen.usul_ubah', { pasal_id: 'p3', ayat: ['x'], alasan: 'a' }); });
  lempar('4b: cabut pasal pranikah ditolak', function () { komCall(st, R, 'komitmen.usul_cabut', { pasal_id: 'p3', alasan: 'a' }); });
  lempar('4b: ubah tanpa alasan ditolak', function () { komCall(st, R, 'komitmen.usul_ubah', { pasal_id: 'p12', ayat: ['Dua malam'] }); });
  lempar('4b: ubah tanpa perubahan ditolak', function () { komCall(st, R, 'komitmen.usul_ubah', { pasal_id: 'p12', ayat: ['Satu malam per minggu tanpa HP.'], alasan: 'a' }); });
  lempar('4b: pasal yang masih punya usulan ditolak', function () { komCall(st, R, 'komitmen.usul_ubah', { pasal_id: 'p4', ayat: ['baru'], alasan: 'a' }); });
  // ubah p12
  var u = komCall(st, R, 'komitmen.usul_ubah', { pasal_id: 'p12', ayat: ['Dua malam per minggu tanpa HP.', ''], alasan: 'Lebih sering' });
  eq('4b: ubah → nomor tetap', u.nomor, 12);
  eq('4b: ubah → isi lama masih berlaku sebelum TTD', P(12).ayat[0], 'Satu malam per minggu tanpa HP.');
  eq('4b: ubah → ditandai ada usulan', P(12).ada_usulan, true);
  var l = lembar(u.pengesahan_id);
  eq('4b: lembar berisi 1 item sebelum vs sesudah', l.items.length + '|' + l.items[0].sebelum[0] + '|' + l.items[0].sesudah.join('/'), '1|Satu malam per minggu tanpa HP.|Dua malam per minggu tanpa HP.');
  lempar('4b: TTD kosong ditolak', function () { komCall(st, R, 'pengesahan.sign', { id: u.pengesahan_id, ttd: '', isi_hash: l.isi_hash }); });
  lempar('4b: TTD hash beda ditolak', function () { komCall(st, R, 'pengesahan.sign', { id: u.pengesahan_id, ttd: SIG, isi_hash: 'salah' }); });
  lempar('4b: tidak bisa isi kotak pasangan', function () { tt(R, u.pengesahan_id, { slot: 'febie' }); });
  lempar('4b: path TTD berisi kode ditolak', function () { komCall(st, R, 'pengesahan.sign', { id: u.pengesahan_id, ttd: 'M0 0"/><script>', isi_hash: l.isi_hash }); });
  var r1 = tt(R, u.pengesahan_id);
  eq('4b: TTD pertama belum sah', r1.sah, false);
  eq('4b: TTD pertama → isi lama masih berlaku', P(12).versi, 1);
  eq('4b: Febie lihat lembar menunggu', L(F).menunggu_ttd >= 1, true);
  var r2 = tt(F, u.pengesahan_id);
  eq('4b: TTD kedua → sah', r2.sah, true);
  eq('4b: TTD kedua → versi 2 berlaku', P(12).versi + '|' + P(12).ayat.join('/'), '2|Dua malam per minggu tanpa HP.');
  eq('4b: tanggal berlaku = waktu TTD kedua', P(12).berlaku_sejak, NOW);
  eq('4b: versi lama → digantikan', C.byId(st.all('KomitmenVersi'))['p12-v1'] ? C.byId(st.all('KomitmenVersi'))['p12-v1'].status : C.byId(st.all('KomitmenVersi'))['v12-1'].status, 'digantikan');
  eq('4b: lembar sah tampil di pasal', L().pengesahan[u.pengesahan_id].status, 'sah');
  lempar('4b: lembar sah tidak bisa ditandatangani lagi', function () { tt(R, u.pengesahan_id); });
  // cabut p13
  var c = komCall(st, F, 'komitmen.usul_cabut', { pasal_id: 'p17', alasan: 'Sudah lunas' });
  tt(F, c.pengesahan_id); tt(R, c.pengesahan_id);
  eq('4b: cabut → status dicabut', P(17).status, 'dicabut');
  eq('4b: cabut → isi terakhir tetap terbaca + alasan', P(17).ayat[0] + '|' + P(17).dicabut.alasan, 'Lawan jenis adalah [placeholder].|Sudah lunas');
  // keterangan pada pasal pranikah: baru, ganti
  var k = komCall(st, R, 'komitmen.usul_keterangan', { pasal_id: 'p3', isi: 'Keterangan baru dari Riki.' });
  tt(R, k.pengesahan_id); tt(F, k.pengesahan_id);
  eq('4b: keterangan baru berlaku di pasal pranikah', P(3).keterangan.some(function (x) { return x.isi === 'Keterangan baru dari Riki.'; }), true);
  var g = komCall(st, F, 'komitmen.usul_keterangan', { pasal_id: 'p3', jenis: 'ganti', menggantikan_id: 'k1', isi: 'Keterangan pertama, versi baru.' });
  tt(F, g.pengesahan_id); tt(R, g.pengesahan_id);
  var isiK = P(3).keterangan.map(function (x) { return x.isi; });
  eq('4b: ganti keterangan → lama hilang, baru tampil', isiK.indexOf('Keterangan pertama.') < 0 && isiK.indexOf('Keterangan pertama, versi baru.') >= 0, true);
  var kc = komCall(st, R, 'komitmen.usul_keterangan', { pasal_id: 'p3', jenis: 'cabut', menggantikan_id: 'k2' });
  tt(R, kc.pengesahan_id); tt(F, kc.pengesahan_id);
  eq('4b: cabut keterangan', P(3).keterangan.some(function (x) { return x.id === 'k2'; }), false);
  // TTD batal saat isi berubah: lembar dengan 2 item, satu didiskusikan dulu
  var a = komCall(st, R, 'komitmen.usul_keterangan', { pasal_id: 'p16', isi: 'Ket A' });
  var la = lembar(a.pengesahan_id);
  tt(R, a.pengesahan_id);
  // tambahkan item kedua ke lembar yang sama (simulasi evaluasi) → isi berubah
  var rows = st.all('KomitmenKeterangan'); var extra = JSON.parse(JSON.stringify(rows.filter(function (x) { return x.id === a.keterangan_id; })[0]));
  extra.id = 'k-extra'; extra.isi = 'Ket B'; st.upsert('KomitmenKeterangan', extra);
  var lb = lembar(a.pengesahan_id, F);
  eq('4b: isi berubah setelah TTD → TTD Riki batal', lb.ttd_riki, '');
  ok('4b: hash berubah', lb.isi_hash !== la.isi_hash);
  komCall(st, F, 'pengesahan.defer', { id: a.pengesahan_id, item_id: 'k-extra' });
  var ld = lembar(a.pengesahan_id);
  eq('4b: diskusikan dulu → item keluar dari lembar', ld.items.length, 1);
  eq('4b: diskusikan dulu → item jadi ditunda', C.byId(st.all('KomitmenKeterangan'))['k-extra'].status, 'ditunda');
  eq('4b: ditunda tampil di pasal', P(16).ditunda.length, 1);
  komCall(st, R, 'pengesahan.defer', { id: a.pengesahan_id, item_id: a.keterangan_id });
  eq('4b: lembar kosong → batal', C.byId(st.all('Pengesahan'))[a.pengesahan_id].status, 'batal');
  var au = komCall(st, R, 'komitmen.ajukan_ulang', { item_id: 'k-extra' });
  eq('4b: ajukan ulang → lembar baru berisi item', lembar(au.pengesahan_id).items.length, 1);
  // usulan pasal baru disahkan
  var b = komCall(st, R, 'komitmen.usul_baru', { tipe: 'definisi', judul: 'Waktu pribadi', ayat: ['Waktu sendiri tanpa diganggu.'] });
  tt(R, b.pengesahan_id); tt(F, b.pengesahan_id);
  eq('4b: pasal baru sah → berlaku', P(b.nomor).status + '|' + P(b.nomor).versi, 'berlaku|1');
  eq('4b: tidak ada lembar tersisa untuk pasal baru', P(b.nomor).lembar_usulan.length, 0);
})();

(function () {
  var T = '2026-11-17', dasar = { tipe: 'todo', judul: 'x', gcal_status: 'gagal', gcal_error: 'Google Calendar belum disiapkan' };
  var kemarin = Object.assign({}, dasar, { tanggal: '2026-11-16' }), besok = Object.assign({}, dasar, { tanggal: '2026-11-18' });
  var hariIni = Object.assign({}, dasar, { tanggal: '2026-11-17' }), selesai = Object.assign({}, besok, { selesai: true });
  eq('sync massal: to-do kemarin tidak ikut', C.todoSyncMassal(kemarin, T), false);
  eq('sync massal: to-do besok ikut', C.todoSyncMassal(besok, T), true);
  eq('sync massal: to-do hari ini ikut', C.todoSyncMassal(hariIni, T), true);
  eq('sync massal: to-do selesai tidak ikut', C.todoSyncMassal(selesai, T), false);
  eq('sync massal: pending tidak ikut', C.todoSyncMassal(Object.assign({ _pending: true }, besok), T), false);
  eq('sync massal: status ok tidak ikut', C.todoSyncMassal(Object.assign({}, besok, { gcal_status: 'ok' }), T), false);
  eq('lewat belum disiapkan tampil netral', C.todoTidakDikirimLewat(kemarin, T), true);
  eq('mendatang belum disiapkan tetap error', C.todoTidakDikirimLewat(besok, T), false);
  eq('lewat gagal 403 tetap error', C.todoTidakDikirimLewat(Object.assign({}, kemarin, { gcal_error: 'Google Calendar 403' }), T), false);
})();

// ---------- fitur modular: aksi fitur nonaktif ditolak ----------
(function () {
  console.log('\nFitur modular');
  eq('aksi tx milik kantong', C.fiturDariAksi('tx.save').id, 'kantong');
  eq('aksi month milik kantong', C.fiturDariAksi('month').id, 'kantong');
  eq('aksi todo milik agenda', C.fiturDariAksi('todo.list').id, 'agenda');
  eq('aksi kalender milik agenda', C.fiturDariAksi('kalender.status').id, 'agenda');
  eq('aksi pengesahan milik komitmen', C.fiturDariAksi('pengesahan.sign').id, 'komitmen');
  eq('aksi jurnal milik mood', C.fiturDariAksi('jurnal.save').id, 'mood');
  eq('aksi siklus ikut agenda', C.fiturDariAksi('siklus.list').id, 'agenda');
  eq('bootstrap bukan milik fitur', C.fiturDariAksi('bootstrap'), null);
  eq('monthly bukan aksi month', C.fiturDariAksi('monthly'), null);
  eq('setelan null = semua aktif', C.fiturAktif(null, 'agenda'), true);
  eq('fitur tak disebut = aktif', C.fiturAktif({ kantong: false }, 'agenda'), true);
  var st = setup([]), u = usr(st, 'riki');
  st.fitur = { kantong: true, agenda: false, komitmen: true, mood: true };
  lempar('todo.list ditolak saat agenda mati', function () { C.handle(st, u, 'todo.list', {}, NOW); });
  ok('month tetap jalan saat agenda mati', !!C.handle(st, u, 'month', { bulan: BL }, NOW).bulan);
  var boot = C.handle(st, u, 'bootstrap', {}, NOW);
  eq('bootstrap membawa setelan fitur', boot.fitur.agenda, false);
  var b = C.handle(st, u, 'batch', { ops: [{ opId: 'a', action: 'todo.list' }, { opId: 'b', action: 'month', payload: { bulan: BL } }] }, NOW);
  eq('batch: op fitur mati gagal', b.results[0].ok, false);
  eq('batch: pesan jelas', b.results[0].error, 'Fitur Agenda tidak aktif');
  eq('batch: op lain tetap jalan', b.results[1].ok, true);
})();

// ---------------------------------------------------------------- komitmen: teks pembuka (pasal akta tanpa nomor ayat) + pengesahan pranikah
(function () {
  var T = '2026-11-19T10:00:00+07:00';
  var sd = seed();
  sd.KomitmenBab = [{ id: 'b1', nomor: 'I', judul: 'Akta', urutan: 1, dibuat_at: T, dihapus: '' }];
  var P = function (id, nomor, tipe, judul, bab) {
    return { id: id, nomor: nomor, bab_id: bab, tipe: tipe, judul: judul, kata_kunci: 'pranikah', sumber_asal: 'pranikah', rujukan_asli: 'Pasal ' + nomor + ' Akta Contoh',
      terkunci: true, status: 'usulan', versi_berlaku_id: '', dibuat_oleh: 'u-riki', dibuat_at: T, diubah_at: T, dihapus: '' };
  };
  var V = function (pid, isi) {
    return { id: pid + '-v1', pasal_id: pid, versi: 1, isi_ayat: JSON.stringify(isi), alasan: '', jenis: 'baru', sumber: 'pranikah', evaluasi_id: '',
      pengesahan_id: 'sah-pra', status: 'usulan', berlaku_sejak: '', dibuat_oleh: 'u-riki', dibuat_at: T };
  };
  sd.KomitmenPasal = [P('a1', 1, 'definisi', 'Istilah Contoh (ISC)', ''), P('a2', 2, 'kesepakatan', 'Akibat', 'b1')];
  sd.KomitmenVersi = [V('a1', { pembuka: 'Para pihak sepakat bahwa istilah contoh mencakup [placeholder].', ayat: [] }),
    V('a2', { pembuka: 'Apabila ISC terjadi, maka :', ayat: ['Ayat satu [placeholder];', 'Ayat dua\na. butir'] })];
  sd.KomitmenKeterangan = [];
  sd.Pengesahan = [{ id: 'sah-pra', judul: 'Perjanjian Pranikah', jenis: 'pranikah', evaluasi_id: '', ttd_riki: '', ttd_riki_at: '', ttd_febie: '', ttd_febie_at: '',
    isi_hash: '', status: 'menunggu', dibuat_at: T }];
  var st = C.memoryStore(sd);
  var L = komCall(st, 'u-riki', 'komitmen.list');
  var by = {}; L.pasal.forEach(function (p) { by[p.nomor] = p; });
  eq('pembuka.tampil di view', by[2].pembuka, 'Apabila ISC terjadi, maka :');
  eq('pembuka.ayat tetap bernomor dari 1', by[2].ayat.length, 2);
  eq('pembuka.pasal tanpa ayat', by[1].ayat.length, 0);
  eq('pembuka.ayatDari objek', C.ayatDari('{"pembuka":"x","ayat":["a"]}').join('|'), 'a');
  eq('pembuka.pembukaDari array = kosong', C.pembukaDari('["a"]'), '');
  var h = C.cariKomitmen(L.pasal, 'mencakup');
  eq('pembuka.bisa dicari', h.length && h[0].pasal.nomor, 1);
  eq('pembuka.lokasi', h[0].lokasi[0].di, 'pembuka');
  eq('pembuka.lihat juga lewat singkatan dalam kurung', by[1].lihat_juga.join(','), '2');
  eq('pembuka.usulan belum berlaku', L.berlaku, 0);
  eq('pembuka.lembar menunggu TTD', L.menunggu_ttd, 1);
  var lb = komCall(st, 'u-riki', 'pengesahan.get', { id: 'sah-pra' });
  eq('pembuka.lembar berisi 2 item', lb.items.length, 2);
  eq('pembuka.ikut tampil di lembar', lb.items[1].pembuka, 'Apabila ISC terjadi, maka :');
  lempar('pembuka.pasal pranikah tidak bisa diubah', function () { komCall(st, 'u-riki', 'komitmen.usul_ubah', { pasal_id: 'a2', ayat: ['x'], alasan: 'y' }); });
  komCall(st, 'u-riki', 'pengesahan.sign', { id: 'sah-pra', isi_hash: lb.isi_hash, ttd: 'M0 0L5 5' });
  var r = komCall(st, 'u-febie', 'pengesahan.sign', { id: 'sah-pra', isi_hash: lb.isi_hash, ttd: 'M0 5L5 0' });
  eq('pembuka.TTD kedua: sah', r.sah, true);
  var L2 = komCall(st, 'u-febie', 'komitmen.list');
  eq('pembuka.setelah sah: 2 berlaku', L2.berlaku, 2);
  eq('pembuka.setelah sah: pembuka tetap', L2.pasal[1].pembuka, 'Apabila ISC terjadi, maka :');
  eq('pembuka.tanggal berlaku = TTD kedua', L2.pasal[0].berlaku_sejak, NOW);
})();

// ---------------------------------------------------------------- template kategori, sub, budget 40:30:20:10, manajer
(function () {
  console.log('\nTemplate kategori');
  function kosong() {
    var s = seed(); s.Kategori = []; s.Budget = []; s.Transaksi = [];
    s.Buku[2].manajer = 'u-febie';
    return C.memoryStore(s);
  }
  function h(st, uid, action, p) { return C.handle(st, usr(st, uid), action, p || {}, NOW); }
  function katBuku(st, b) { return st.all('Kategori').filter(function (k) { return C.scopeOf(k).indexOf(b) >= 0; }); }

  var st = kosong();
  eq('buku kosong di awal', C.bukuKosong(dbOf(st), 'riki'), true);
  h(st, 'u-riki', 'bootstrap');   // bikin kategori sistem setoran
  eq('kategori sistem tidak bikin buku tidak kosong', C.bukuKosong(dbOf(st), 'riki'), true);
  eq('rt juga masih kosong', C.bukuKosong(dbOf(st), 'rt'), true);

  var n1 = C.templateDaftar('pribadi', 'simpel').length, n2 = C.templateDaftar('pribadi', 'menengah').length, n3 = C.templateDaftar('pribadi', 'detail').length;
  ok('template 1 daftar: semua level sama', n1 === n2 && n2 === n3, [n1, n2, n3].join(','));
  eq('pribadi = 8 pengeluaran + 6 pemasukan', n1, 14);
  eq('rt = 19 pengeluaran + 1 pemasukan', C.templateDaftar('rt', 'simpel').length, 20);
  eq('nama sesuai daftar keluarga', C.templateDaftar('pribadi', 'simpel')[0].nama, 'Makan/jajan');
  ok('template rt tidak membuat Setoran', !C.templateDaftar('rt', 'detail').some(function (x) { return /setoran/i.test(x.nama); }));

  var r1 = h(st, 'u-riki', 'kategori.template', { buku: 'riki', level: 'menengah' });
  eq('template dibuat', r1.dibuat, n2);
  eq('buku riki tidak kosong lagi', C.bukuKosong(dbOf(st), 'riki'), false);
  var r2 = h(st, 'u-riki', 'kategori.template', { buku: 'riki', level: 'menengah' });
  eq('template 2x tidak dobel', r2.dibuat, 0);
  eq('template 2x: semua dilewati', r2.dilewati.length, n2);
  eq('jumlah kategori riki tetap', katBuku(st, 'riki').filter(function (k) { return !C.isSistem(k); }).length, n2);
  var r3 = h(st, 'u-riki', 'kategori.template', { buku: 'riki', level: 'detail' });
  eq('level lain: tidak ada tambahan', r3.dibuat, 0);
  // struktur tambahan untuk tes sub & budget (template sekarang tanpa sub)
  function tambah(nama, induk, pos) {
    return h(st, 'u-riki', 'kategori.save', { nama: nama, tipe: 'Pengeluaran', buku: 'riki', induk: induk || '', pos: pos || '' }).kategori;
  }
  var kMakan = C.byId(st.all('Kategori'))['riki-makan-jajan'];
  tambah('Makan', kMakan.id); tambah('Kopi & jajan', kMakan.id);
  var kHib = tambah('Hiburan', '', 'kebutuhan'); tambah('Nongkrong', kHib.id); tambah('Langganan', kHib.id);
  var kCic = tambah('Cicilan & utang', '', 'cicilan'); tambah('Paylater', kCic.id);
  tambah('Tabungan', '', 'tabungan'); tambah('Sedekah', '', 'sosial');
  ok('kategori template hanya 1 buku', katBuku(st, 'riki').filter(function (k) { return !C.isSistem(k); }).every(function (k) { return k.buku === 'riki'; }));

  var kat = st.all('Kategori'), by = {};
  kat.forEach(function (k) { if (k.buku === 'riki') by[(k.induk ? C.byId(kat)[k.induk].nama + ' > ' : '') + k.nama] = k; });
  ok('sub punya induk', by['Makan/jajan > Kopi & jajan'] && by['Makan/jajan > Kopi & jajan'].induk === by['Makan/jajan'].id);
  eq('sub mewarisi pos dari induk', by['Cicilan & utang > Paylater'].pos, 'cicilan');
  eq('id template dari nama', by['Makan/jajan'].id, 'riki-makan-jajan');
  eq('pemasukan tanpa pos', by['Gaji'].pos, '');

  lempar('template buku orang lain ditolak', function () { h(st, 'u-febie', 'kategori.template', { buku: 'riki', level: 'simpel' }); });
  try { h(st, 'u-riki', 'kategori.template', { buku: 'rt', level: 'simpel' }); ok('template rt oleh non-manajer ditolak', false); }
  catch (e) { eq('template rt oleh non-manajer ditolak', e.message, 'Hanya manajer keuangan yang bisa mengatur ini'); }
  eq('template rt oleh manajer boleh', h(st, 'u-febie', 'kategori.template', { buku: 'rt', level: 'simpel' }).dibuat, 20);
  lempar('level tidak dikenal ditolak', function () { h(st, 'u-riki', 'kategori.template', { buku: 'riki', level: 'super' }); });

  console.log('\nAnti dobel & sub-kategori');
  lempar('nama sama beda kapital/spasi ditolak', function () { h(st, 'u-riki', 'kategori.save', { nama: '  makan/JAJAN ', tipe: 'Pengeluaran', buku: 'riki' }); });
  var lain = h(st, 'u-febie', 'kategori.save', { nama: 'Makan/jajan', tipe: 'Pengeluaran', buku: 'istri' });
  ok('nama sama di buku lain boleh', !!lain.kategori);
  var subBaru = h(st, 'u-riki', 'kategori.save', { nama: 'Bakso', tipe: 'Pengeluaran', buku: 'riki', induk: by['Makan/jajan'].id, pos: 'sosial' });
  eq('sub manual mewarisi pos induk', subBaru.kategori.pos, 'kebutuhan');
  lempar('sub dari sub ditolak', function () { h(st, 'u-riki', 'kategori.save', { nama: 'Bakso urat', tipe: 'Pengeluaran', buku: 'riki', induk: subBaru.kategori.id }); });
  lempar('nama sub dobel di induk sama ditolak', function () { h(st, 'u-riki', 'kategori.save', { nama: 'bakso', tipe: 'Pengeluaran', buku: 'riki', induk: by['Makan/jajan'].id }); });
  ok('nama sub sama di induk lain boleh', !!h(st, 'u-riki', 'kategori.save', { nama: 'Bakso', tipe: 'Pengeluaran', buku: 'riki', induk: by['Hiburan'].id }).kategori);
  lempar('induk yang punya sub tidak bisa jadi sub', function () { h(st, 'u-riki', 'kategori.save', { id: by['Hiburan'].id, nama: 'Hiburan', tipe: 'Pengeluaran', buku: 'riki', induk: by['Makan/jajan'].id }); });
  lempar('sub beda tipe dengan induk ditolak', function () { h(st, 'u-riki', 'kategori.save', { nama: 'Bonus makan', tipe: 'Pemasukan', buku: 'riki', induk: by['Makan/jajan'].id }); });
  h(st, 'u-riki', 'kategori.save', { id: by['Hiburan'].id, nama: 'Hiburan', tipe: 'Pengeluaran', buku: 'riki', pos: 'sosial' });
  eq('ubah pos induk -> sub ikut', C.byId(st.all('Kategori'))[by['Hiburan > Nongkrong'].id].pos, 'sosial');
  h(st, 'u-riki', 'kategori.save', { id: by['Hiburan'].id, nama: 'Hiburan', tipe: 'Pengeluaran', buku: 'riki', pos: 'kebutuhan' });

  console.log('\nBudget 40:30:20:10');
  var b1 = h(st, 'u-riki', 'budget.rencana', { buku: 'riki', penghasilan: 10000000, rasio: '40,30,20,10', bulan: BL });
  var belum = b1.belum_dialokasikan.reduce(function (t, x) { return t + x.nominal; }, 0);
  eq('total budget = penghasilan - belum dialokasikan', b1.total, 10000000 - belum);
  eq('semua pos punya kategori -> tidak ada sisa', belum, 0);
  eq('pos kebutuhan 4jt', b1.pos[0].nominal, 4000000);
  var itemsK = b1.pos[0].kategori.map(function (k) { return b1.items[k]; });
  ok('dibagi rata, dibulatkan ke ribuan', itemsK.slice(1).every(function (v) { return v % 1000 === 0; }), itemsK.join(','));
  eq('sisa pembulatan ke induk pertama', itemsK.reduce(function (a, b) { return a + b; }, 0), 4000000);
  var eff = C.effectiveBudget(dbOf(st), BL).riki.items;
  eq('budget tersimpan', eff[by['Cicilan & utang'].id], 3000000);
  ok('budget hanya di induk', Object.keys(eff).every(function (k) { var kk = C.byId(st.all('Kategori'))[k]; return !kk || !kk.induk; }));
  eq('rencana tersimpan di buku', C.byId(st.all('Buku')).riki.penghasilan, 10000000);
  eq('bootstrap kirim rencana', h(st, 'u-riki', 'bootstrap').rencana.riki.rasio, '40,30,20,10');
  lempar('rasio tidak 100 ditolak', function () { h(st, 'u-riki', 'budget.rencana', { buku: 'riki', penghasilan: 10000000, rasio: '40,30,20,20' }); });
  lempar('rasio bukan 4 angka ditolak', function () { h(st, 'u-riki', 'budget.rencana', { buku: 'riki', penghasilan: 10000000, rasio: '50,50' }); });
  lempar('budget otomatis buku orang lain ditolak', function () { h(st, 'u-febie', 'budget.rencana', { buku: 'riki', penghasilan: 1000000 }); });
  lempar('budget otomatis rt oleh non-manajer ditolak', function () { h(st, 'u-riki', 'budget.rencana', { buku: 'rt', penghasilan: 1000000 }); });
  var ubah = {}; ubah[by['Hiburan'].id] = 123000;
  var b2 = h(st, 'u-riki', 'budget.rencana', { buku: 'riki', penghasilan: 10000000, items: ubah, bulan: BL });
  eq('nominal per kategori bisa diubah', b2.items[by['Hiburan'].id], 123000);

  // pos tanpa kategori -> belum_dialokasikan, tidak disimpan
  var b3 = C.bagiRencana([{ key: 'a', pos: 'kebutuhan' }, { key: 'b', pos: 'kebutuhan' }, { key: 'c', pos: 'kebutuhan' }], 10000000, '40,30,20,10');
  eq('pos kosong dikembalikan', b3.belum_dialokasikan.length, 3);
  eq('total = penghasilan - belum dialokasikan', Object.keys(b3.items).reduce(function (t, k) { return t + b3.items[k]; }, 0), 10000000 - 6000000);
  eq('dibagi 3: induk pertama dapat sisa', b3.items.a, 4000000 - 2 * 1333000);

  console.log('\nBudget: pendapatan, kunci, 12 bulan, reset');
  eq('rencana ikut simpan pendapatan', C.effectiveBudget(dbOf(st), BL).riki.pendapatan, 10000000);
  ok('pendapatan bukan kategori', !(C.BUDGET_PENDAPATAN in C.effectiveBudget(dbOf(st), BL).riki.items));
  eq('bulan depan ikut pendapatan terakhir', C.effectiveBudget(dbOf(st), '2027-03').riki.pendapatan, 10000000);
  var it = {}; it[by['Hiburan'].id] = 500000;
  h(st, 'u-riki', 'budget.save', { bulan: '2027-01', buku: 'riki', items: it, pendapatan: 12000000 });
  eq('rencana bulan depan tersimpan', C.effectiveBudget(dbOf(st), '2027-01').riki.items[by['Hiburan'].id], 500000);
  eq('bulan sebelum tidak berubah', C.effectiveBudget(dbOf(st), '2026-12').riki.pendapatan, 10000000);
  eq('bulan sesudah ikut terbaru', C.effectiveBudget(dbOf(st), '2027-05').riki.pendapatan, 12000000);
  lempar('bulan lewat terkunci', function () { h(st, 'u-riki', 'budget.save', { bulan: '2026-10', buku: 'riki', items: {} }); });
  lempar('lebih dari 12 bulan ditolak', function () { h(st, 'u-riki', 'budget.save', { bulan: '2027-12', buku: 'riki', items: {} }); });
  h(st, 'u-riki', 'budget.save', { bulan: '2027-11', buku: 'riki', items: {} });
  h(st, 'u-riki', 'budget.save', { bulan: '2026-12', buku: 'riki', reset: true });
  var r0 = C.effectiveBudget(dbOf(st), '2026-12').riki;
  eq('reset: pendapatan 0', r0.pendapatan, 0);
  ok('reset: semua budget 0', Object.keys(r0.items).every(function (k) { return r0.items[k] === 0; }));
  eq('reset: bulan lalu utuh', C.effectiveBudget(dbOf(st), BL).riki.pendapatan, 10000000);
  eq('reset: bulan depan utuh', C.effectiveBudget(dbOf(st), '2027-01').riki.pendapatan, 12000000);
  h(st, 'u-riki', 'budget.save', { bulan: '2027-02', buku: 'riki', reset: true });
  eq('reset tanpa snapshot bulan depan: bulan depan tetap angka lama', C.effectiveBudget(dbOf(st), '2027-03').riki.pendapatan, 12000000);

  console.log('\nLaporan: sub dijumlah ke induk');
  var bl = C.effectiveBudget(dbOf(st), BL);
  st.upsert('Transaksi', tx({ id: 's1', tipe: 'Pengeluaran', nominal: 50000, buku: 'riki', kategori: by['Makan/jajan > Kopi & jajan'].id, kantong: 'bca' }));
  st.upsert('Transaksi', tx({ id: 's2', tipe: 'Pengeluaran', nominal: 30000, buku: 'riki', kategori: by['Makan/jajan'].id, kantong: 'bca' }));
  var rs = ringkas(st, 'riki');
  var mk = rs.perKategori.filter(function (k) { return k.id === by['Makan/jajan'].id; })[0];
  eq('pengeluaran sub masuk induk', mk && mk.total, 80000);
  ok('sub tidak tampil sendiri', !rs.perKategori.some(function (k) { return k.id === by['Makan/jajan > Kopi & jajan'].id; }));
  eq('rincian sub tersedia', mk.sub.length, 2);
  eq('sisa budget induk dihitung dari sub', mk.sisa, bl.riki.items[by['Makan/jajan'].id] - 80000);
  var c = h(st, 'u-riki', 'tx.save', { id: 's3', tanggal: BL + '-06', tipe: 'Pengeluaran', nominal: 10000, buku: 'riki', kategori: by['Makan/jajan > Makan'].id, kantong: 'bca' });
  ok('catat transaksi di sub boleh', !!c.tx);
  // budget lama di kategori tanpa induk tetap jalan
  eq('budget lama tetap jalan (tanpa setoran)', ringkas(setup([]), 'riki').budgetTotal, 1000000);

  console.log('\nManajer keuangan');
  var sm = C.memoryStore(seed());
  lempar('manajer hanya untuk buku bersama', function () { h(sm, 'u-riki', 'buku.manajer', { buku: 'riki', user: 'u-riki' }); });
  lempar('user tidak ada ditolak', function () { h(sm, 'u-riki', 'buku.manajer', { buku: 'rt', user: 'x' }); });
  lempar('rt tanpa manajer: template ditolak', function () { h(sm, 'u-riki', 'kategori.template', { buku: 'rt', level: 'simpel' }); });
  eq('siapa pun boleh pilih manajer pertama', h(sm, 'u-riki', 'buku.manajer', { buku: 'rt', user: 'u-febie' }).buku.manajer, 'u-febie');
  lempar('bukan manajer tidak bisa ganti', function () { h(sm, 'u-riki', 'buku.manajer', { buku: 'rt', user: 'u-riki' }); });
  eq('manajer saat ini bisa ganti', h(sm, 'u-febie', 'buku.manajer', { buku: 'rt', user: 'u-riki' }).buku.manajer, 'u-riki');
  ok('anggota tetap bisa tambah kategori manual di rt', !!h(sm, 'u-febie', 'kategori.save', { nama: 'Jajan anak', tipe: 'Pengeluaran', buku: 'rt' }).kategori);
  eq('aksi buku.* milik kantong', C.fiturDariAksi('buku.manajer').id, 'kantong');
})();

// ---------------------------------------------------------------- hapus kategori
(function () {
  console.log('\nHapus kategori');
  var s = seed(); s.Kategori = []; s.Budget = []; s.Transaksi = [];
  s.Buku[2].manajer = 'u-febie';
  var st = C.memoryStore(s);
  function h(uid, action, p) { return C.handle(st, usr(st, uid), action, p || {}, NOW); }
  function kat() { return C.byId(st.all('Kategori')); }
  function simpan(nama, buku, induk, pos, uid) {
    return h(uid || 'u-riki', 'kategori.save', { nama: nama, tipe: 'Pengeluaran', buku: buku || 'riki', induk: induk || '', pos: pos || '' }).kategori;
  }
  h('u-riki', 'bootstrap');
  var A = simpan('Hiburan', 'riki', '', 'kebutuhan'), A1 = simpan('Nongkrong', 'riki', A.id), A2 = simpan('Langganan', 'riki', A.id);
  var B = simpan('Gaya hidup', 'riki', '', 'sosial');
  var Cc = simpan('Makan', 'riki', '', 'kebutuhan');
  st.upsert('Transaksi', tx({ id: 'h1', tipe: 'Pengeluaran', nominal: 10000, buku: 'riki', kategori: A.id, kantong: 'bca' }));
  st.upsert('Transaksi', tx({ id: 'h2', tipe: 'Pengeluaran', nominal: 20000, buku: 'riki', kategori: A1.id, kantong: 'bca' }));
  h('u-riki', 'budget.save', { bulan: BL, buku: 'riki', items: (function () { var o = {}; o[A.id] = 500000; o[B.id] = 100000; return o; })() });

  // 1) induk dengan sub -> sub pindah ke induk lain; transaksi & budget ikut
  var r = h('u-riki', 'kategori.delete', { id: A.id, sub_ke: B.id });
  ok('kategori terhapus', !kat()[A.id]);
  eq('sub pindah ke induk lain', kat()[A1.id].induk, B.id);
  eq('sub ikut pos induk baru', kat()[A2.id].pos, 'sosial');
  eq('transaksi induk pindah ke tujuan sub', C.byId(st.all('Transaksi')).h1.kategori, B.id);
  eq('transaksi sub tetap di sub', C.byId(st.all('Transaksi')).h2.kategori, A1.id);
  eq('budget digabung ke induk tujuan', C.effectiveBudget(dbOf(st), BL).riki.items[B.id], 600000);
  ok('budget lama hilang', !(A.id in C.effectiveBudget(dbOf(st), BL).riki.items));
  eq('ringkasan hasil', [r.sub, r.transaksi, r.budget_pindah].join(','), '2,1,1');
  eq('hapus 2x idempoten', h('u-riki', 'kategori.delete', { id: A.id }).id, A.id);

  // 2) induk dengan sub -> buat kategori baru (nama sama boleh)
  var r2 = h('u-riki', 'kategori.delete', { id: B.id, sub_ke: '_baru', nama_baru: 'Gaya hidup' });
  ok('kategori baru dibuat', !!r2.kategori_baru && kat()[r2.kategori_baru.id]);
  eq('kategori baru mewarisi pos', r2.kategori_baru.pos, 'sosial');
  eq('sub pindah ke kategori baru', kat()[A1.id].induk, r2.kategori_baru.id);
  eq('transaksi ikut ke kategori baru', C.byId(st.all('Transaksi')).h1.kategori, r2.kategori_baru.id);
  eq('budget ikut ke kategori baru', C.effectiveBudget(dbOf(st), BL).riki.items[r2.kategori_baru.id], 600000);
  lempar('nama kategori baru kosong ditolak', function () { h('u-riki', 'kategori.delete', { id: r2.kategori_baru.id, sub_ke: '_baru', nama_baru: ' ' }); });
  lempar('nama kategori baru dobel ditolak', function () { h('u-riki', 'kategori.delete', { id: r2.kategori_baru.id, sub_ke: '_baru', nama_baru: 'makan' }); });

  // 3) sub jadi kategori utama
  var G = r2.kategori_baru;
  h('u-riki', 'kategori.delete', { id: G.id, sub_ke: '', tx_ke: Cc.id });
  eq('sub jadi kategori utama', kat()[A1.id].induk, '');
  eq('sub mewarisi pos induk lama', kat()[A2.id].pos, 'sosial');
  eq('transaksi ke pengganti pilihan', C.byId(st.all('Transaksi')).h1.kategori, Cc.id);

  // 4) hapus sub -> transaksi ke induknya
  var S1 = simpan('Bakso', 'riki', Cc.id);
  st.upsert('Transaksi', tx({ id: 'h3', tipe: 'Pengeluaran', nominal: 5000, buku: 'riki', kategori: S1.id, kantong: 'bca' }));
  h('u-riki', 'kategori.delete', { id: S1.id });
  eq('transaksi sub pindah ke induk', C.byId(st.all('Transaksi')).h3.kategori, Cc.id);

  // 5) aturan
  lempar('ada transaksi tanpa pengganti ditolak', function () { h('u-riki', 'kategori.delete', { id: A1.id }); });
  ok('ditolak = tidak ada yang berubah', !!kat()[A1.id]);
  var masuk = h('u-riki', 'kategori.save', { nama: 'Gaji', tipe: 'Pemasukan', buku: 'riki' }).kategori;
  lempar('pengganti beda tipe ditolak', function () { h('u-riki', 'kategori.delete', { id: A1.id, tx_ke: masuk.id }); });
  lempar('kategori sistem tidak bisa dihapus', function () { h('u-riki', 'kategori.delete', { id: C.KAT_SETORAN }); });
  lempar('kategori buku orang lain ditolak', function () { h('u-febie', 'kategori.delete', { id: Cc.id }); });
  var R = simpan('Dapur', 'rt', '', 'kebutuhan', 'u-febie');
  lempar('pengganti di buku lain ditolak', function () { h('u-riki', 'kategori.delete', { id: A1.id, tx_ke: R.id }); });
  var X = simpan('Jajan', 'riki', '', 'kebutuhan'), X1 = simpan('Makan', 'riki', X.id);
  lempar('sub jadi utama bentrok nama ditolak', function () { h('u-riki', 'kategori.delete', { id: X.id, sub_ke: '' }); });
  lempar('sub hanya ke kategori utama', function () { h('u-riki', 'kategori.delete', { id: X.id, sub_ke: S1.id }); });
  // budget tanpa pengganti di buku itu: dihapus, bulan tetap punya snapshot
  h('u-riki', 'budget.save', { bulan: BL, buku: 'riki', items: (function () { var o = {}; o[X.id] = 70000; return o; })() });
  h('u-riki', 'kategori.delete', { id: X.id, sub_ke: Cc.id === X.id ? '' : '_baru', nama_baru: 'Jajan lagi' });
  ok('budget ikut kategori baru', C.effectiveBudget(dbOf(st), BL).riki.items[kat()[X1.id].induk] === 70000);
})();

// ---------------------------------------------------------------- dana Rumah Tangga berkategori (v1.15)
(function () {
  var BL2 = '2026-12';
  function ringkasBulan(store, bukuSel, bulan) {
    var db = dbOf(store);
    var m = C.handle(store, usr(store, 'u-riki'), 'month', { bulan: bulan }, NOW);
    return C.summarize(db, m.transaksi, m.budget, bukuSel, m.dana_awal);
  }
  function kat(s, id) { return s.perKategori.filter(function (k) { return k.id === id; })[0] || { total: 0, budget: 0 }; }
  function dana(store) { return C.danaList(dbOf(store)).filter(function (d) { return d.bersama === 'rt' && d.pemilik === 'istri' && d.kategori === 'dapur'; })[0]; }
  var store = setup([]);
  var febie = usr(store, 'u-febie');
  function simpan(o) { return C.handle(store, febie, 'tx.save', o, NOW).tx; }

  // 1) transfer RT -> Febie dengan kategori tersimpan
  var d1 = simpan({ id: 'd1', tanggal: BL + '-02', tipe: 'Transfer', nominal: 500000, kategori: 'dapur', kantong: 'kas-rt', kantong_tujuan: 'rek-febie', keterangan: 'Dana belanja' });
  eq('kategori dana tersimpan', d1.kategori, 'dapur');
  eq('dana: buku = buku bersama', d1.buku, 'rt');
  var rt = ringkasBulan(store, 'rt', BL);
  eq('dana dihitung pengeluaran RT', rt.pengeluaran, 500000);
  eq('dana masuk kategori dapur', kat(rt, 'dapur').total, 500000);
  eq('dana memakai budget dapur', kat(rt, 'dapur').sisa, 2500000);
  eq('dana bukan transfer keluar RT', rt.transferKeluar, 0);
  eq('dana keluar tercatat', rt.danaKeluar, 500000);
  var fb = ringkasBulan(store, 'istri', BL);
  eq('dana bukan pemasukan Febie', fb.pemasukan, 0);
  eq('dana bukan pengeluaran Febie', fb.pengeluaran, 0);
  eq('dana = transfer masuk Febie', fb.transferMasuk, 500000);
  eq('saldo Febie naik', C.computeSaldo(dbOf(store)).saldo['rek-febie'], 3500000);
  eq('dana: sisa 500rb', dana(store).sisa, 500000);
  eq('dana tidak masuk utang biasa', utangAntara(store, 'rt', 'istri'), 0);

  // 2) Febie belanja dapur pakai rekening sendiri (buku RT): tidak dobel, memakai dana
  simpan({ id: 'b1', tanggal: BL + '-03', tipe: 'Pengeluaran', nominal: 300000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie', keterangan: 'Pasar' });
  rt = ringkasBulan(store, 'rt', BL);
  eq('belanja dari dana tidak dobel', rt.pengeluaran, 500000);
  eq('dana: sisa 200rb', dana(store).sisa, 200000);
  eq('ditutup dana = bukan talangan', C.computeTalangan(dbOf(store)).length, 0);
  eq('semua buku: tetap 500rb', ringkasBulan(store, 'all', BL).pengeluaran, 500000);
  eq('pribadi Febie tetap 0 pengeluaran', ringkasBulan(store, 'istri', BL).pengeluaran, 0);

  // 3) belanja melebihi dana: kelebihan = kekurangan yang perlu ditransfer lagi
  simpan({ id: 'b2', tanggal: BL + '-04', tipe: 'Pengeluaran', nominal: 350000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie', keterangan: 'Belanja bulanan' });
  rt = ringkasBulan(store, 'rt', BL);
  eq('lebih dari dana: dihitung belanja nyata', rt.pengeluaran, 650000);
  eq('dana: kurang 150rb', dana(store).sisa, -150000);
  eq('kekurangan tidak masuk daftar talangan', C.computeTalangan(dbOf(store)).length, 0);

  // 4) RT transfer kekurangan dengan kategori yang sama: seimbang, pengeluaran tidak bertambah
  simpan({ id: 'd2', tanggal: BL + '-05', tipe: 'Transfer', nominal: 150000, kategori: 'dapur', kantong: 'kas-rt', kantong_tujuan: 'rek-febie' });
  rt = ringkasBulan(store, 'rt', BL);
  eq('transfer kekurangan tidak menambah pengeluaran', rt.pengeluaran, 650000);
  eq('dana seimbang', dana(store).sisa, 0);
  eq('saldo Febie kembali utuh', C.computeSaldo(dbOf(store)).saldo['rek-febie'], 3000000);

  // 5) sisa dana dibawa ke bulan berikutnya, tidak dihitung dua kali
  simpan({ id: 'd3', tanggal: BL + '-20', tipe: 'Transfer', nominal: 400000, kategori: 'dapur', kantong: 'kas-rt', kantong_tujuan: 'rek-febie' });
  simpan({ id: 'b3', tanggal: BL2 + '-02', tipe: 'Pengeluaran', nominal: 250000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie' });
  eq('bulan dana dikirim: dihitung 1.05 jt', ringkasBulan(store, 'rt', BL).pengeluaran, 1050000);
  eq('bulan berikutnya: belanja dari sisa tidak dihitung lagi', ringkasBulan(store, 'rt', BL2).pengeluaran, 0);
  simpan({ id: 'b4', tanggal: BL2 + '-03', tipe: 'Pengeluaran', nominal: 200000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie' });
  eq('bulan berikutnya: hanya kelebihan dari sisa', ringkasBulan(store, 'rt', BL2).pengeluaran, 50000);
  eq('dana: kurang 50rb', dana(store).sisa, -50000);
  eq('month: dana_awal hanya transaksi sebelum bulan', C.handle(store, febie, 'month', { bulan: BL2 }, NOW).dana_awal['rt|istri|dapur'].masuk, 1050000);
  eq('bootstrap kirim dana', C.handle(store, febie, 'bootstrap', {}, NOW).dana.length, 1);

  // 6) validasi & transfer lain tetap tanpa kategori
  lempar('kembalikan dana saat tidak ada sisa ditolak', function () { simpan({ id: 'tp', tanggal: BL + '-06', tipe: 'Transfer', nominal: 100000, kategori: 'dapur', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' }); });
  var t2 = simpan({ id: 'tp', tanggal: BL + '-06', tipe: 'Transfer', nominal: 100000, kantong: 'rek-febie', kantong_tujuan: 'kas-rt' });
  eq('setoran pribadi -> RT tanpa kategori tetap boleh', t2.kategori, '');
  var t4 = C.handle(store, usr(store, 'u-riki'), 'tx.save', { tanggal: BL + '-06', tipe: 'Transfer', nominal: 100000, kategori: 'dapur', kantong: 'cash-riki', kantong_tujuan: 'bca', id: 'tw' }, NOW).tx;
  eq('pindah antar pribadi: kategori dibuang', t4.kategori, '');
  lempar('dana kategori pemasukan ditolak', function () { simpan({ id: 'x', tanggal: BL + '-06', tipe: 'Transfer', nominal: 1, kategori: 'gaji', kantong: 'kas-rt', kantong_tujuan: 'rek-febie' }); });
  lempar('dana kategori tidak dihitung ditolak', function () { simpan({ id: 'x', tanggal: BL + '-06', tipe: 'Transfer', nominal: 1, kategori: 'titipan', kantong: 'kas-rt', kantong_tujuan: 'rek-febie' }); });
  var t3 = simpan({ id: 'tn', tanggal: BL + '-06', tipe: 'Transfer', nominal: 100000, kantong: 'kas-rt', kantong_tujuan: 'rek-febie' });
  eq('transfer RT -> pribadi tanpa kategori tetap boleh', t3.kategori, '');

  // 7) kategori lain tanpa dana tetap jadi talangan biasa
  var s2 = setup([
    tx({ id: 'q1', tipe: 'Transfer', nominal: 500000, buku: 'rt', kategori: 'dapur', kantong: 'kas-rt', tujuan: 'rek-febie' }),
    tx({ id: 'q2', tipe: 'Pengeluaran', nominal: 80000, buku: 'rt', kategori: 'makan', kantong: 'rek-febie', oleh: 'u-febie' })
  ]);
  var tl = C.computeTalangan(dbOf(s2));
  eq('kategori tanpa dana tetap talangan', tl.length === 1 && tl[0].id, 'q2');
  eq('utang biasa hanya dari talangan non-dana', utangAntara(s2, 'rt', 'istri'), 80000);
  eq('summarize tanpa dana_awal tetap jalan', ringkas(s2, 'rt').pengeluaran, 580000);
})();

// ---------------------------------------------------------------- kembalikan sisa dana (v1.15, opsi A: bulan pengembalian)
(function () {
  var BL2 = '2026-12';
  var store = setup([]), febie = usr(store, 'u-febie');
  function simpan(o) { return C.handle(store, febie, 'tx.save', o, NOW).tx; }
  function rtBulan(bulan) {
    var m = C.handle(store, febie, 'month', { bulan: bulan }, NOW);
    return C.summarize(dbOf(store), m.transaksi, m.budget, 'rt', m.dana_awal);
  }
  function febieBulan(bulan) {
    var m = C.handle(store, febie, 'month', { bulan: bulan }, NOW);
    return C.summarize(dbOf(store), m.transaksi, m.budget, 'istri', m.dana_awal);
  }
  function dana() { return C.danaList(dbOf(store)).filter(function (d) { return d.kategori === 'dapur'; })[0]; }
  simpan({ id: 'd1', tanggal: BL + '-02', tipe: 'Transfer', nominal: 500000, kategori: 'dapur', kantong: 'kas-rt', kantong_tujuan: 'rek-febie' });
  simpan({ id: 'b1', tanggal: BL + '-03', tipe: 'Pengeluaran', nominal: 300000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie' });

  // kembali di bulan yang sama: pengeluaran = belanja nyata
  var k1 = simpan({ id: 'k1', tanggal: BL + '-10', tipe: 'Transfer', nominal: 50000, kategori: 'dapur', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' });
  eq('kategori pengembalian tersimpan', k1.kategori, 'dapur');
  eq('kembali: buku = buku pribadi pengirim', k1.buku, 'istri');
  eq('kembali sebulan: pengeluaran RT turun', rtBulan(BL).pengeluaran, 450000);
  eq('dana: dikembalikan tercatat', dana().kembali, 50000);
  eq('dana: sisa 150rb', dana().sisa, 150000);
  var fb = febieBulan(BL);
  eq('kembali bukan pengeluaran Febie', fb.pengeluaran, 0);
  eq('kembali bukan setoran', fb.setoran, 0);
  eq('kembali = transfer keluar Febie', fb.transferKeluar, 50000);
  eq('kembali bukan transfer masuk RT', rtBulan(BL).transferMasuk, 0);
  eq('kembali tercatat danaKembali RT', rtBulan(BL).danaKembali, 50000);
  eq('saldo Dompet RT bertambah', C.computeSaldo(dbOf(store)).saldo['kas-rt'], -450000);
  eq('kembali tidak masuk utang', utangAntara(store, 'rt', 'istri'), 0);

  // batas: tidak boleh melebihi sisa
  lempar('kembali melebihi sisa ditolak', function () { simpan({ id: 'k2', tanggal: BL2 + '-01', tipe: 'Transfer', nominal: 150001, kategori: 'dapur', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' }); });
  lempar('kembali kategori tanpa dana ditolak', function () { simpan({ id: 'k2', tanggal: BL2 + '-01', tipe: 'Transfer', nominal: 1000, kategori: 'makan', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' }); });
  // ubah pengembalian sendiri: dihitung tanpa dirinya
  eq('ubah pengembalian sampai batas sisa boleh', simpan({ id: 'k1', tanggal: BL + '-10', tipe: 'Transfer', nominal: 200000, kategori: 'dapur', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' }).nominal, 200000);
  eq('dana: sisa 0 setelah ubah', dana().sisa, 0);
  eq('bulan dana: = belanja nyata 300rb', rtBulan(BL).pengeluaran, 300000);
  simpan({ id: 'k1', tanggal: BL + '-10', tipe: 'Transfer', nominal: 50000, kategori: 'dapur', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' });

  // opsi A: kembali di bulan berikutnya mengurangi pengeluaran bulan pengembalian, bulan lalu tetap
  simpan({ id: 'k2', tanggal: BL2 + '-01', tipe: 'Transfer', nominal: 150000, kategori: 'dapur', kantong: 'rek-febie', kantong_tujuan: 'kas-rt' });
  eq('bulan lalu tidak berubah', rtBulan(BL).pengeluaran, 450000);
  eq('bulan pengembalian minus', rtBulan(BL2).pengeluaran, -150000);
  var kd = rtBulan(BL2).perKategori.filter(function (k) { return k.id === 'dapur'; })[0];
  eq('kategori dapur bulan pengembalian minus', kd && kd.total, -150000);
  eq('dana habis', dana().sisa, 0);
  eq('total 2 bulan = belanja nyata', rtBulan(BL).pengeluaran + rtBulan(BL2).pengeluaran, 300000);
  // belanja setelah sisa dikembalikan = kekurangan
  simpan({ id: 'b2', tanggal: BL2 + '-05', tipe: 'Pengeluaran', nominal: 40000, buku: 'rt', kategori: 'dapur', kantong: 'rek-febie' });
  eq('belanja setelah dikembalikan: kurang', dana().sisa, -40000);
  eq('bulan pengembalian: -150rb + 40rb', rtBulan(BL2).pengeluaran, -110000);
  // hapus pengembalian = dana kembali tersedia
  C.handle(store, febie, 'tx.delete', { id: 'k2' }, NOW);
  eq('hapus pengembalian: sisa kembali', dana().sisa, 110000);
})();

console.log('\n' + lulus + ' cek lulus, ' + gagal + ' gagal.');
process.exit(gagal ? 1 : 0);
