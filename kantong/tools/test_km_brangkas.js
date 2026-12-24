/*
 * Tes Kantong Mini & Brangkas (core.js). Jalankan: node kantong/tools/test_km_brangkas.js
 * Data sintetis. Fokus: aturan brief + perilaku lama (saldo, budget, ringkasan) tidak berubah kecuali saldo dompet.
 */
var path = require('path');
var C = require(path.join(__dirname, '..', '..', 'public', 'shared', 'core.js'));

var lulus = 0, gagal = 0;
function ok(nama, syarat, info) { if (syarat) { lulus++; return; } gagal++; console.log('GAGAL: ' + nama + (info === undefined ? '' : '  -> ' + info)); }
function eq(nama, dapat, harap) { ok(nama, JSON.stringify(dapat) === JSON.stringify(harap), 'dapat ' + JSON.stringify(dapat) + ', harap ' + JSON.stringify(harap)); }
function lempar(nama, fn, pesan) {
  try { fn(); gagal++; console.log('GAGAL: ' + nama + ' -> seharusnya ditolak, tapi lolos'); }
  catch (e) { ok(nama, !pesan || String(e.message).indexOf(pesan) >= 0, e.message); }
}
var NOW = '2026-12-05T10:00:00+07:00';
var RIKI = { id: 'u-riki', nama: 'Riki', buku: 'riki' }, FEBIE = { id: 'u-febie', nama: 'Febie', buku: 'istri' };
var NYALA = { kantong: true, agenda: true, komitmen: true, mood: true, kantong_mini: true, brangkas: true };

function seed() {
  return {
    Buku: [
      { id: 'riki', nama: 'Riki', tipe: 'Pribadi', pemilik: 'u-riki', urutan: 1 },
      { id: 'istri', nama: 'Febie', tipe: 'Pribadi', pemilik: 'u-febie', urutan: 2 },
      { id: 'rt', nama: 'Rumah Tangga', tipe: 'Bersama', pemilik: '', urutan: 3 }
    ],
    Users: [{ id: 'u-riki', nama: 'Riki', buku: 'riki' }, { id: 'u-febie', nama: 'Febie', buku: 'istri' }],
    Kategori: [{ id: 'makan', nama: 'Makan', tipe: 'Pengeluaran', buku: 'riki,istri,rt', warna: '#FFC2B0', hitung: true, aktif: true, urutan: 1 }],
    Kantong: [
      { id: 'bca-riki', nama: 'BCA Riki', jenis: 'Debit', buku: 'riki', saldo_awal: 10000000, per_tanggal: '2026-11-30', limit: 0, aktif: true, urutan: 1 },
      { id: 'bca-febie', nama: 'BCA Febie', jenis: 'Debit', buku: 'istri', saldo_awal: 5000000, per_tanggal: '2026-11-30', limit: 0, aktif: true, urutan: 2 },
      { id: 'rt-bca', nama: 'BCA RT', jenis: 'Debit', buku: 'rt', saldo_awal: 8000000, per_tanggal: '2026-11-30', limit: 0, aktif: true, urutan: 3 }
    ],
    Budget: [{ id: '2026-12|riki|makan', bulan: '2026-12', buku: 'riki', kategori: 'makan', nominal: 1000000 }],
    Transaksi: [{ id: 'tx1', tanggal: '2026-12-01', tipe: 'Pengeluaran', nominal: 50000, buku: 'riki', kategori: 'makan', kantong: 'bca-riki',
      kantong_tujuan: '', keterangan: 'Makan', reimburse: false, oleh: 'u-riki', sumber: 'app', dibuat: '2026-12-01T08:00:00+07:00', diubah: '', dihapus: '', terbayar: '', tx_balik: '' }]
  };
}
function baru(fitur) { var s = C.memoryStore(seed()); s.fitur = fitur === undefined ? NYALA : fitur; return s; }
function h(s, u, a, p) { return C.handle(s, u, a, p || {}, NOW); }
function saldo(s) { return h(s, RIKI, 'bootstrap').saldo; }
function ringkas(s, buku) { var m = h(s, RIKI, 'month', { bulan: '2026-12' }); return C.summarize({ Kategori: s.all('Kategori'), Kantong: s.all('Kantong'), Buku: s.all('Buku') }, m.transaksi, m.budget, buku); }

// ---------------- fitur modular ----------------
console.log('Fitur modular');
eq('bawaan mati (setelan tanpa kunci)', C.fiturAktif({ kantong: true }, 'kantong_mini'), false);
eq('bawaan mati (setelan null / demo)', C.fiturAktif(null, 'brangkas'), false);
eq('nyala kalau admin menyalakan', C.fiturAktif({ brangkas: true }, 'brangkas'), true);
eq('ikut mati kalau Kantong mati', C.fiturAktif({ kantong: false, brangkas: true }, 'brangkas'), false);
eq('fitur lama tetap: tak disebut = aktif', C.fiturAktif({}, 'agenda'), true);
eq('fitur lama tetap: null = aktif', C.fiturAktif(null, 'kantong'), true);
lempar('aksi km ditolak saat mati', function () { h(baru({ kantong: true }), RIKI, 'km.list'); }, 'tidak aktif');
lempar('aksi brangkas ditolak saat Kantong mati', function () { h(baru({ kantong: false, brangkas: true }), RIKI, 'brangkas.list'); }, 'tidak aktif');

// ---------------- Kantong Mini ----------------
console.log('Kantong Mini');
var s = baru();
var saldoAwal = saldo(s);
var ringkasAwal = ringkas(s, 'riki');
var v = h(s, RIKI, 'km.save', { id: 'bali01', nama: 'Bali', jenis: 'sekali', mulai: '2026-12-10', sampai: '2026-12-14', mode_budget: 'total', budget: 6000000,
  member: [{ user_id: 'u-febie' }, { nama: 'Andi' }], tahap: [{ id: 'k-hotel', jenis: 'kategori', nama: 'Hotel', budget: 3000000 }, { id: 'k-makan', jenis: 'kategori', nama: 'Makan' }] });
eq('pemilik otomatis jadi member', v.member.map(function (m) { return m.nama; }), ['Riki', 'Febie', 'Andi']);
var mR = v.member[0].id, mF = v.member[1].id, mA = v.member[2].id;
eq('orang luar tanpa akun', v.member[2].user_id, '');
eq('status awal berjalan', v.km.status, 'berjalan');

// topup Riki dari BCA -> saldo dompet turun, bukan pengeluaran, tidak memakai budget
v = h(s, RIKI, 'km.tx.save', { id: 'kt01', km_id: 'bali01', tipe: 'topup', tanggal: '2026-12-05', nominal: 3000000, member: mR, dompet_kantong: 'bca-riki' });
eq('saldo KM bertambah', v.hitung.saldo, 3000000);
eq('saldo dompet BCA Riki turun', saldo(s)['bca-riki'], saldoAwal['bca-riki'] - 3000000);
var r1 = ringkas(s, 'riki');
eq('topup bukan pengeluaran', r1.pengeluaran, ringkasAwal.pengeluaran);
eq('budget bulanan tidak terpakai', r1.sisaBudget, ringkasAwal.sisaBudget);
eq('tampil sebagai transfer keluar (tidak dihitung)', r1.transferKeluar, 3000000);
var txd = s.all('Transaksi').filter(function (t) { return t.id === 'km-kt01'; })[0];
eq('baris dompet: transfer ke kantong virtual', [txd.tipe, txd.kantong, txd.kantong_tujuan, txd.sumber], ['Transfer', 'bca-riki', 'km:bali01', 'km']);
ok('keterangan dompet menyebut Kantong Mini', /Ke Kantong Mini: Bali/.test(txd.keterangan));
eq('utang antar buku tidak terpengaruh', h(s, RIKI, 'bootstrap').utang, []);
lempar('baris dompet tidak bisa diubah dari Kantong', function () { h(s, RIKI, 'tx.save', { id: 'km-kt01', tipe: 'Transfer', nominal: 1, tanggal: '2026-12-05', kantong: 'bca-riki', kantong_tujuan: 'rt-bca' }); }, 'Kantong Mini');
lempar('baris dompet tidak bisa dihapus dari Kantong', function () { h(s, RIKI, 'tx.delete', { id: 'km-kt01' }); }, 'Kantong Mini');

// topup Andi manual (orang luar, tanpa dompet)
h(s, RIKI, 'km.tx.save', { id: 'kt02', km_id: 'bali01', tipe: 'topup', nominal: 1500000, member: mA });
lempar('orang luar tidak bisa pakai dompet', function () { h(s, RIKI, 'km.tx.save', { id: 'kt03', km_id: 'bali01', tipe: 'topup', nominal: 1, member: mA, dompet_kantong: 'bca-riki' }); });
lempar('Riki tidak bisa pakai dompet Febie', function () { h(s, RIKI, 'km.tx.save', { id: 'kt03', km_id: 'bali01', tipe: 'topup', nominal: 1, member: mR, dompet_kantong: 'bca-febie' }); });

// pengeluaran dari saldo dibagi rata 3 orang (sisa pembulatan ke yang pertama)
v = h(s, RIKI, 'km.tx.save', { id: 'kt04', km_id: 'bali01', tipe: 'keluar', nominal: 3000001, kategori: 'k-hotel', keterangan: 'Hotel', bagi: { cara: 'rata', ke: {} } });
eq('rata 3 orang + sisa', C.KM.bagi(3000001, { cara: 'rata', ke: {} }, [mR, mF, mA]), (function () { var o = {}; o[mR] = 1000001; o[mF] = 1000000; o[mA] = 1000000; return o; })());
eq('saldo KM setelah belanja', v.hitung.saldo, 1499999);
// tab "1 orang" dihapus dari form: Rata dengan satu orang dipilih harus sama hasilnya
eq('rata 1 orang = cara satu (lama)', C.KM.bagi(750000, { cara: 'rata', ke: (function () { var o = {}; o[mA] = 1; return o; })() }, [mR, mF, mA]),
  C.KM.bagi(750000, { cara: 'satu', ke: (function () { var o = {}; o[mA] = 1; return o; })() }, [mR, mF, mA]));
eq('pengeluaran KM tidak memengaruhi budget bulanan', ringkas(s, 'riki').sisaBudget, ringkasAwal.sisaBudget);

// Febie menalangi makan dari dompetnya (dibayar oleh) -> topup Febie + pengeluaran; hanya untuk Febie & Andi (porsi 1:1)
lempar('kategori tak dikenal ditolak', function () { h(s, FEBIE, 'km.tx.save', { id: 'kt05', km_id: 'bali01', tipe: 'keluar', nominal: 600000, dibayar: mF, kategori: 'zzz' }); });
v = h(s, FEBIE, 'km.tx.save', { id: 'kt05', km_id: 'bali01', tipe: 'keluar', nominal: 600000, dibayar: mF, dompet_kantong: 'bca-febie', kategori: 'k-makan',
  bagi: { cara: 'porsi', ke: (function () { var o = {}; o[mF] = 1; o[mA] = 1; return o; })() } });
eq('talangan tidak mengurangi saldo KM', v.hitung.saldo, 1499999);
eq('talangan = setoran Febie', v.hitung.per[mF].masuk, 600000);
eq('dompet Febie turun', saldo(s)['bca-febie'], saldoAwal['bca-febie'] - 600000);
eq('realisasi per kategori', v.hitung.pos.map(function (p) { return [p.nama, p.terpakai]; }), [['Hotel', 3000001], ['Makan', 600000]]);
eq('sisa budget total', v.hitung.sisa_budget, 6000000 - 3600001);
// ringkasan kartu Beranda: pemasukan = topup + talangan; saldo = pemasukan - pengeluaran
eq('pemasukan KM = topup + talangan', v.hitung.masuk, 3000000 + 1500000 + 600000);
eq('saldo = pemasukan - pengeluaran', v.hitung.saldo, v.hitung.masuk - v.hitung.keluar);
var kl = h(s, RIKI, 'km.list').kantong_mini[0];
eq('km.list membawa data kartu Beranda', [kl.nama, kl.mulai, kl.sampai, kl.saldo, kl.masuk, kl.keluar, kl.status], ['Bali', '2026-12-10', '2026-12-14', 1499999, 5100000, 3600001, 'berjalan']);
lempar('nominal per orang harus pas', function () { h(s, RIKI, 'km.tx.save', { id: 'kt06', km_id: 'bali01', tipe: 'keluar', nominal: 100, bagi: { cara: 'nominal', ke: (function () { var o = {}; o[mR] = 50; return o; })() } }); }, 'harus sama');
lempar('belanja dari saldo melebihi saldo ditolak', function () { h(s, RIKI, 'km.tx.save', { id: 'kt06', km_id: 'bali01', tipe: 'keluar', nominal: 99999999 }); }, 'tidak cukup');

// settle: jumlah net = saldo; rencana = kas kembalikan sisa + transfer antar member
var hh = v.hitung, jum = 0;
Object.keys(hh.per).forEach(function (id) { jum += hh.per[id].net; });
eq('jumlah selisih semua member = saldo KM', jum, hh.saldo);
eq('net Riki (setor 3jt, pakai 1jt+1)', hh.per[mR].net, 3000000 - 1000001);
eq('net Febie (setor 600rb, pakai 1jt + 300rb)', hh.per[mF].net, 600000 - 1300000);
eq('net Andi (setor 1,5jt, pakai 1jt + 300rb)', hh.per[mA].net, 1500000 - 1300000);
var rc = hh.rencana;
eq('kas didahulukan untuk mengembalikan sisa', rc[0].dari, 'kas');
ok('jumlah transfer paling banyak n-1 (4 pihak)', rc.length <= 3, rc.length);
var sim = {}; Object.keys(hh.per).forEach(function (id) { sim[id] = hh.per[id].net; }); sim.kas = -hh.saldo;
rc.forEach(function (r) { sim[r.dari] += r.nominal; sim[r.ke] -= r.nominal; });
ok('setelah rencana dijalankan semua nol', Object.keys(sim).every(function (k) { return sim[k] === 0; }), JSON.stringify(sim));
eq('rencana minimal sederhana: A utang 100 ke B', C.KM.rencana({ a: -100, b: 100 }), [{ dari: 'a', ke: 'b', nominal: 100 }]);

// jalankan rencana: kembali (kas -> member) dan settle (member -> member)
h(s, RIKI, 'km.status', { id: 'bali01', status: 'hitung' });
lempar('saat dihitung tidak bisa topup', function () { h(s, RIKI, 'km.tx.save', { id: 'kt07', km_id: 'bali01', tipe: 'topup', nominal: 1, member: mR }); }, 'dihitung');
lempar('belum lunas tidak bisa selesai', function () { h(s, RIKI, 'km.status', { id: 'bali01', status: 'selesai' }); }, 'BELUM_LUNAS');
var dompetSebelum = saldo(s)['bca-riki'];
rc.forEach(function (r, i) {
  if (r.dari === 'kas') {
    var dk = r.ke === mR ? 'bca-riki' : '';
    v = h(s, RIKI, 'km.tx.save', { id: 'kb0' + i, km_id: 'bali01', tipe: 'kembali', nominal: r.nominal, member: r.ke, dompet_kantong: dk });
  } else v = h(s, RIKI, 'km.tx.save', { id: 'ks0' + i, km_id: 'bali01', tipe: 'settle', nominal: r.nominal, member: r.dari, ke: r.ke });
});
eq('semua lunas', [v.hitung.lunas, v.hitung.saldo], [true, 0]);
ok('pengembalian sisa ke dompet Riki menambah saldo', saldo(s)['bca-riki'] > dompetSebelum);
var kembaliTx = s.all('Transaksi').filter(function (t) { return t.sumber === 'km' && t.kantong === 'km:bali01'; })[0];
if (kembaliTx) {
  eq('dari KM: buku kosong (transfer masuk)', kembaliTx.buku, '');
  ok('masuk tampil sebagai transfer masuk Riki', ringkas(s, 'riki').transferMasuk > 0);
}
lempar('melebihi saldo tidak bisa dikembalikan', function () { h(s, RIKI, 'km.tx.save', { id: 'kb99', km_id: 'bali01', tipe: 'kembali', nominal: 1, member: mR }); }, 'Melebihi');
v = h(s, RIKI, 'km.status', { id: 'bali01', status: 'selesai' });
eq('selesai = arsip', v.km.status, 'selesai');
lempar('arsip tidak bisa diubah', function () { h(s, RIKI, 'km.tx.save', { id: 'kt08', km_id: 'bali01', tipe: 'settle', nominal: 1, member: mR, ke: mF }); }, 'arsip');

// teks WA & CSV
ok('teks WA memuat settle-up', /Settle-up/.test(C.KM.teksWa(v)) && /lunas/.test(C.KM.teksWa(v)));
var csv = C.KM.csv(v);
ok('CSV memuat pengeluaran & tabel member', /Hotel/.test(csv) && /Andi/.test(csv) && /Settle-up/.test(csv));

// privasi: pasangan bukan member tidak melihat
var s2 = baru();
h(s2, RIKI, 'km.save', { id: 'rumah01', nama: 'Bangun rumah', jenis: 'panjang', mode_budget: 'tahap',
  tahap: [{ id: 't-pondasi', jenis: 'tahap', nama: 'Pondasi', budget: 50000000 }, { id: 't-atap', jenis: 'tahap', nama: 'Atap', budget: 30000000 },
    { id: 'k-semen', jenis: 'kategori', induk: 't-pondasi', nama: 'Semen', budget: 10000000 }] });
eq('pasangan bukan member: tidak terlihat', h(s2, FEBIE, 'km.list').kantong_mini.length, 0);
lempar('pasangan bukan member: tidak bisa buka', function () { h(s2, FEBIE, 'km.get', { id: 'rumah01' }); }, 'tidak ditemukan');
lempar('pasangan bukan member: tidak bisa input', function () { h(s2, FEBIE, 'km.tx.save', { id: 'x1x1', km_id: 'rumah01', tipe: 'topup', nominal: 1 }); });
var vr = h(s2, RIKI, 'km.get', { id: 'rumah01' });
eq('budget tahap = jumlah tahap', vr.hitung.budget, 80000000);
lempar('jangka panjang tidak ditutup', function () { h(s2, RIKI, 'km.status', { id: 'rumah01', status: 'selesai' }); });
h(s2, RIKI, 'km.tx.save', { id: 'rt01', km_id: 'rumah01', tipe: 'topup', nominal: 20000000, member: vr.member[0].id, dompet_kantong: 'rt-bca' });
eq('topup dari dompet RT memotong saldo RT', saldo(s2)['rt-bca'], 8000000 - 20000000);
vr = h(s2, RIKI, 'km.tx.save', { id: 'rt02', km_id: 'rumah01', tipe: 'keluar', nominal: 4000000, tahap: 't-pondasi', kategori: 'k-semen' });
eq('realisasi tahap Pondasi', vr.hitung.pos.filter(function (p) { return p.id === 't-pondasi'; })[0].terpakai, 4000000);
lempar('tahap terpakai tidak bisa dihapus', function () { h(s2, RIKI, 'km.save', { id: 'rumah01', nama: 'Bangun rumah', jenis: 'panjang', mode_budget: 'tahap', tahap: [] }); }, 'dipakai');
// hapus transaksi KM -> baris dompet ikut terhapus (saldo kembali)
h(s2, RIKI, 'km.tx.hapus', { id: 'rt01' });
eq('hapus topup KM mengembalikan saldo dompet', saldo(s2)['rt-bca'], 8000000);
lempar('anggota lain tidak bisa ubah pengaturan', function () {
  h(s, FEBIE, 'km.save', { id: 'bali01', nama: 'x' });
});

// ---------------- Brangkas ----------------
console.log('Brangkas');
var b = baru(), awal = saldo(b), ringB = ringkas(b, 'riki');
var bv = h(b, RIKI, 'brangkas.save', { id: 'emas01', jenis: 'emas_fisik', nama: 'Antam 10g', pemilik: 'saya', detail: { merek: 'Antam' },
  modal: 15000000, unit: 10, dompet_kantong: 'bca-riki', tanggal: '2026-12-02' });
eq('setor dari dompet memotong saldo', saldo(b)['bca-riki'], awal['bca-riki'] - 15000000);
eq('setor bukan pengeluaran & tidak memotong budget', [ringkas(b, 'riki').pengeluaran, ringkas(b, 'riki').sisaBudget], [ringB.pengeluaran, ringB.sisaBudget]);
var tb = b.all('Transaksi').filter(function (t) { return t.sumber === 'brangkas'; })[0];
eq('di dompet hanya "Ke Brangkas" tanpa detail aset', [tb.keterangan, tb.kantong_tujuan], ['Ke Brangkas', 'brangkas']);
eq('emas tanpa harga: nilai = modal', bv.aset[0].hitung.nilai, 15000000);
lempar('Brangkas Sendiri hanya dari dompet pribadi pemilik', function () {
  h(b, RIKI, 'brangkas.save', { id: 'emas02', jenis: 'emas_fisik', pemilik: 'saya', modal: 1000, unit: 1, dompet_kantong: 'rt-bca' });
}, 'pribadi');
// privasi
eq('Brangkas Sendiri tidak terlihat pasangan', h(b, FEBIE, 'brangkas.list').aset.length, 0);
lempar('pasangan tidak bisa mencairkan', function () { h(b, FEBIE, 'brangkas.cair', { id: 'c-x1', aset_id: 'emas01', nominal: 1, semua: true }); }, 'tidak ditemukan');
// harga emas otomatis (dari server) & manual
b.hargaEmas = { harga: 1800000, tanggal: '2026-12-04T08:30:00+07:00', sumber: 'logammulia.com' };
bv = h(b, RIKI, 'brangkas.list');
eq('nilai emas = gram x buyback', bv.aset[0].hitung.nilai, 18000000);
eq('untung', bv.aset[0].hitung.untung, 3000000);
h(b, RIKI, 'brangkas.nilai', { id: 'n-emas1', aset_id: 'emas01', tanggal: '2026-12-05', harga: 1850000 });
eq('harga manual lebih baru dipakai', h(b, RIKI, 'brangkas.list').aset[0].hitung.nilai, 18500000);
// cair sebagian dengan untung: modal = transfer, untung = Pemasukan "Hasil investasi"
var sebelum = saldo(b)['bca-riki'];
bv = h(b, RIKI, 'brangkas.cair', { id: 'c-emas1', aset_id: 'emas01', tanggal: '2026-12-05', unit: 4, nominal: 7400000, dompet_kantong: 'bca-riki' });
var a1 = bv.aset[0].hitung;
eq('sisa gram', a1.unit, 6);
eq('modal berkurang proporsional', a1.modal, 9000000);
eq('saldo dompet bertambah senilai diterima', saldo(b)['bca-riki'], sebelum + 7400000);
var rb = ringkas(b, 'riki');
eq('keuntungan dicatat sebagai pemasukan', rb.pemasukan - ringB.pemasukan, 1400000);
eq('bagian modal = transfer masuk', rb.transferMasuk, 6000000);
eq('kategori Hasil investasi tersembunyi (sistem)', C.isSistem({ id: C.KAT_HASIL_INVESTASI }), true);
// cair rugi: cukup transfer senilai yang diterima
var b2 = baru();
h(b2, RIKI, 'brangkas.save', { id: 'saham01', jenis: 'saham', pemilik: 'saya', detail: { kode: 'BBCA', harga_rata: 10000 }, modal: 10000000, unit: 10, dompet_kantong: 'bca-riki' });
var s2a = saldo(b2)['bca-riki'];
h(b2, RIKI, 'brangkas.cair', { id: 'c-sh1', aset_id: 'saham01', semua: true, nominal: 8000000, dompet_kantong: 'bca-riki' });
eq('rugi: dompet bertambah senilai diterima', saldo(b2)['bca-riki'], s2a + 8000000);
eq('rugi: tidak ada pemasukan', ringkas(b2, 'riki').pemasukan, 0);
var bh = h(b2, RIKI, 'brangkas.list').aset[0].hitung;
eq('cair semua = status cair, keluar dari total', [bh.status, h(b2, RIKI, 'brangkas.list').ringkas.total], ['cair', 0]);
eq('rugi tampil di riwayat Brangkas', bh.untung_cair, -2000000);
// hapus riwayat cair -> baris dompet ikut terhapus
h(b2, RIKI, 'brangkas.riwayat.hapus', { id: 'c-sh1' });
eq('hapus riwayat cair: saldo dompet kembali', saldo(b2)['bca-riki'], s2a);
// saham perlu update bulanan; nilai manual
eq('saham tanpa update = perlu update', h(b2, RIKI, 'brangkas.list').aset[0].hitung.perlu_update, true);
h(b2, RIKI, 'brangkas.nilai', { id: 'n-sh1', aset_id: 'saham01', tanggal: '2026-12-05', nominal: 11000000 });
var bh2 = h(b2, RIKI, 'brangkas.list').aset[0].hitung;
eq('nilai manual', [bh2.nilai, bh2.perlu_update], [11000000, false]);

// deposito: terkunci, bunga dipotong pajak 20%
var b3 = baru();
var bd = h(b3, RIKI, 'brangkas.save', { id: 'depo01', jenis: 'deposito', pemilik: 'bersama', detail: { bunga: 4, tenor: 12, mulai: '2025-12-05' }, modal: 100000000, dompet_kantong: 'rt-bca' });
var dh = bd.aset[0].hitung;
eq('jatuh tempo dari mulai + tenor', dh.jatuh_tempo, '2026-12-05');
eq('bunga setahun setelah pajak 20%', dh.nilai, 100000000 + Math.round(100000000 * 0.04 * 365 / 365 * 0.8));
eq('jatuh tempo hari ini = tidak terkunci lagi', dh.terkunci, false);
var b4 = baru();
h(b4, RIKI, 'brangkas.save', { id: 'depo02', jenis: 'deposito', pemilik: 'bersama', detail: { bunga: 5, tenor: 6, mulai: '2026-11-05' }, modal: 10000000 });
eq('aset lama tanpa dompet: saldo dompet tidak berubah', saldo(b4)['rt-bca'], 8000000);
eq('deposito belum jatuh tempo terkunci', h(b4, RIKI, 'brangkas.list').aset[0].hitung.terkunci, true);
eq('Brangkas Bersama terlihat pasangan', h(b4, FEBIE, 'brangkas.list').aset.length, 1);
lempar('cair terkunci butuh konfirmasi', function () { h(b4, FEBIE, 'brangkas.cair', { id: 'c-d2', aset_id: 'depo02', semua: true, nominal: 9900000, dompet_kantong: 'bca-febie' }); }, 'TERKUNCI');
h(b4, FEBIE, 'brangkas.cair', { id: 'c-d2', aset_id: 'depo02', semua: true, nominal: 9900000, dompet_kantong: 'bca-febie', paksa: true });
eq('Brangkas Bersama bisa cair ke dompet pribadi anggota', saldo(b4)['bca-febie'], 5000000 + 9900000);
eq('pencair tercatat', h(b4, RIKI, 'brangkas.list').riwayat.filter(function (r) { return r.tipe === 'cair'; })[0].oleh, 'u-febie');
// show/hide & total aset
var b5 = baru();
h(b5, RIKI, 'brangkas.save', { id: 'rd01', jenis: 'reksa_dana', pemilik: 'saya', modal: 2000000 });
h(b5, RIKI, 'brangkas.save', { id: 'prop01', jenis: 'properti', pemilik: 'bersama', modal: 500000000 });
var rk = h(b5, RIKI, 'brangkas.list').ringkas;
eq('total aset Brangkas', rk.total, 502000000);
h(b5, RIKI, 'brangkas.tampil', { id: 'prop01', tampil: false });
rk = h(b5, RIKI, 'brangkas.list').ringkas;
eq('aset di-hide tidak dihitung', rk.total, 2000000);
var ta = C.Brangkas.totalAset({ Buku: b5.all('Buku'), Kantong: b5.all('Kantong') }, RIKI, saldo(b5), rk);
eq('total aset = cash pribadi + RT + Brangkas (tanpa dompet pasangan)', ta.total, (10000000 - 50000) + 8000000 + 2000000);
// kupon SBN -> pemasukan hasil investasi
var b6 = baru();
h(b6, RIKI, 'brangkas.save', { id: 'sbn01', jenis: 'sbn', pemilik: 'saya', detail: { seri: 'ORI025', bunga: 6.5 }, modal: 5000000 });
h(b6, RIKI, 'brangkas.kupon', { id: 'kp01', aset_id: 'sbn01', nominal: 24375, dompet_kantong: 'bca-riki' });
eq('kupon masuk sebagai pemasukan', ringkas(b6, 'riki').pemasukan, 24375);
eq('SBN nilai = pokok', h(b6, RIKI, 'brangkas.list').aset[0].hitung.nilai, 5000000);
// proyeksi
eq('proyeksi 10% 2 tahun', C.Brangkas.proyeksi(1000000, 10, 2).akhir, 1210000);
// p2p gagal bayar
var b7 = baru();
h(b7, RIKI, 'brangkas.save', { id: 'p2p01', jenis: 'p2p', pemilik: 'saya', detail: { bunga: 12, tenor: 12, mulai: '2026-06-05', gagal_bayar: true }, modal: 1000000 });
eq('p2p gagal bayar: nilai 0 sampai diisi', h(b7, RIKI, 'brangkas.list').aset[0].hitung.nilai, 0);

// isian opsional (permintaan Riki 11 Des 2026): tambah aset tanpa modal / tanpa apa pun
var b8 = baru(), awal8 = saldo(b8);
var v8 = h(b8, RIKI, 'brangkas.save', { id: 'kosong01', jenis: 'reksa_dana', pemilik: 'saya' });
eq('aset tanpa isian apa pun tersimpan', [v8.aset[0].aset.nama, v8.aset[0].hitung.modal, v8.aset[0].hitung.nilai], ['Reksa dana', 0, 0]);
eq('aset kosong tanpa riwayat', v8.riwayat.length, 0);
v8 = h(b8, RIKI, 'brangkas.save', { id: 'hadiah01', jenis: 'emas_fisik', pemilik: 'saya', unit: 5 });
var e8 = v8.aset.filter(function (x) { return x.aset.id === 'hadiah01'; })[0].hitung;
eq('emas tanpa modal: gram tetap tercatat', [e8.unit, e8.modal], [5, 0]);
b8.hargaEmas = { harga: 2187000, tanggal: '2026-12-11T09:00:00+07:00', sumber: 'galeri24.co.id' };
e8 = h(b8, RIKI, 'brangkas.list').aset.filter(function (x) { return x.aset.id === 'hadiah01'; })[0].hitung;
eq('emas tanpa modal dinilai dari harga buyback', [e8.nilai, e8.untung], [10935000, 10935000]);
lempar('dari dompet tetap wajib modal', function () { h(b8, RIKI, 'brangkas.save', { id: 'x0001', jenis: 'emas_fisik', pemilik: 'saya', unit: 1, dompet_kantong: 'bca-riki' }); }, 'Isi modal');
eq('aset ditolak tidak tersimpan setengah', h(b8, RIKI, 'brangkas.list').aset.some(function (x) { return x.aset.id === 'x0001'; }), false);
h(b8, RIKI, 'brangkas.setor', { id: 's-hadiah2', aset_id: 'hadiah01', unit: 1 });
eq('setor jumlah tanpa nominal (opsional)', h(b8, RIKI, 'brangkas.list').aset.filter(function (x) { return x.aset.id === 'hadiah01'; })[0].hitung.unit, 6);
lempar('setor tanpa nominal & tanpa jumlah ditolak', function () { h(b8, RIKI, 'brangkas.setor', { id: 's-kosong', aset_id: 'hadiah01' }); }, 'Nominal');
lempar('setor dari dompet tetap wajib nominal', function () { h(b8, RIKI, 'brangkas.setor', { id: 's-dompet', aset_id: 'hadiah01', unit: 1, dompet_kantong: 'bca-riki' }); }, 'Nominal');
eq('aset tanpa modal tidak menyentuh dompet', saldo(b8), awal8);

// ---------------- tidak mengubah perilaku lama ----------------
console.log('Perilaku lama');
var lama = baru();
eq('bootstrap tetap jalan dengan tabel baru kosong', typeof h(lama, RIKI, 'bootstrap').saldo, 'object');
eq('transaksi lama tetap bisa diubah', h(lama, RIKI, 'tx.save', { id: 'tx1', tanggal: '2026-12-01', tipe: 'Pengeluaran', nominal: 60000, buku: 'riki', kategori: 'makan', kantong: 'bca-riki' }).tx.nominal, 60000);
ok('kantong virtual dikenali', C.isVirtual('km:abc') && C.isVirtual('brangkas') && !C.isVirtual('bca-riki'));

// ---------------- tampilan (Impeccable polish) ----------------
console.log('Tampilan');
var fsT = require('fs'), pathT = require('path'), WEB = pathT.join(__dirname, '../../public/');
var css = fsT.readFileSync(WEB + 'shared/styles.css', 'utf8');
ok('.row2 pakai minmax(0) supaya input tanggal Mulai/Selesai Kantong Mini tidak meluber', /\.row2\s*\{[^}]*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/.test(css));
var miniJs = fsT.readFileSync(WEB + 'kantong/mini.js', 'utf8');
ok('form pengeluaran Kantong Mini tanpa tab "1 orang"', miniJs.indexOf("['satu', '1 orang']") < 0);
ok('keterangan di paling bawah form (setelah tanggal)', miniJs.indexOf("teksField('kt-ket'") > miniJs.indexOf("teksField('kt-tgl'"));
ok('ganti cara bagi: semua member terpilih', /kmBagiSemua\(ids, x\)/.test(miniJs));
ok('input nominal per orang pakai awalan Rp', /class="rp-in"><span aria-hidden="true">Rp<\/span>/.test(miniJs));
ok('tombol Buat Kantong Mini ikut kolom tengah di desktop', /\.tb-page #view > \.btn\s*\{\s*display:\s*flex/.test(fsT.readFileSync(WEB + 'kantong/tambahan.css', 'utf8')));
ok('tombol Kantong Mini/Brangkas di Catat tanpa garis bawah', /\.pintu \{[^}]*text-decoration:\s*none/.test(fsT.readFileSync(WEB + 'kantong/kantong.css', 'utf8')));
ok('kartu Kantong Mini & Brangkas di Catat punya ilustrasi sendiri', /kantong_mini: \['mini'/.test(fsT.readFileSync(WEB + 'kantong/catat.js', 'utf8')) && /brangkas: \['brangkas'/.test(fsT.readFileSync(WEB + 'kantong/catat.js', 'utf8')));
ok('kantong.css dimuat di halaman Kantong & tersimpan offline', /href="kantong\.css"/.test(fsT.readFileSync(WEB + 'kantong/index.html', 'utf8')) && /'kantong\/kantong\.css'/.test(fsT.readFileSync(WEB + 'sw.js', 'utf8')));
var EMOJI =/[\u{1F300}-\u{1FAFF}☀-⛿✅❌✔✕✖]/u;
['kantong/mini.js', 'kantong/brangkas.js', 'kantong/template.js', 'kantong/transaksi.js', 'shared/ui.js', 'daily-mood/berdua.js', 'admin/index.html'].forEach(function (f) {
  var baris = fsT.readFileSync(WEB + f, 'utf8').split('\n').filter(function (l) { return EMOJI.test(l) && !/^\s*\/\//.test(l); });
  ok(f + ': tanpa emoji/glyph sebagai ikon', !baris.length, baris[0]);
});

console.log('\n' + lulus + ' cek lulus, ' + gagal + ' gagal.');
if (gagal) process.exit(1);
