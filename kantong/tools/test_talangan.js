/*
 * Tes talangan per orang & uang bersama yang dipegang. Data sintetis. Jalankan: node kantong/tools/test_talangan.js
 */
const path = require('path');
const C = require(path.join(__dirname, '..', '..', 'public', 'shared', 'core.js'));
let lulus = 0, gagal = 0;
function eq(nama, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) { lulus++; return; } gagal++; console.log('GAGAL: ' + nama + ' -> dapat ' + JSON.stringify(a) + ', harap ' + JSON.stringify(b)); }
function lempar(nama, fn, pola) { try { fn(); } catch (e) { eq(nama, pola.test(e.message) || e.message, true); return; } gagal++; console.log('GAGAL: ' + nama + ' -> seharusnya ditolak'); }
const R = { id: 'r', nama: 'R', buku: 'pr' }, F = { id: 'f', nama: 'F', buku: 'pf' }, NOW = '2026-12-24T10:00:00+07:00';
const kan = (id, buku) => ({ id, nama: id, jenis: 'Debit', buku, saldo_awal: 10000000, per_tanggal: '2026-11-30', limit: 0, aktif: true, urutan: 1 });
const baru = () => C.memoryStore({
  Buku: [{ id: 'pr', nama: 'R', tipe: 'Pribadi', pemilik: 'r', urutan: 1 }, { id: 'pf', nama: 'F', tipe: 'Pribadi', pemilik: 'f', urutan: 2 }, { id: 'rt', nama: 'Rumah Tangga', tipe: 'Bersama', urutan: 3 }],
  Users: [R, F], Kategori: [{ id: 'kes', nama: 'Kesehatan', tipe: 'Pengeluaran', buku: 'rt', warna: '#fff', hitung: true, aktif: true, urutan: 1, induk: '', pos: '' },
    { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'rt', warna: '#fff', hitung: true, aktif: true, urutan: 2, induk: '', pos: '' }],
  Kantong: [kan('kas', 'rt'), kan('bca', 'pr'), kan('cc', 'pr'), kan('man', 'pf')], Budget: []
});
const h = (st, a, p, u) => C.handle(st, u || R, a, p, NOW);
const tx = (st, id, p, u) => h(st, 'tx.save', { id, tanggal: '2026-12-10', tipe: 'Pengeluaran', buku: 'rt', kategori: 'kes', kantong: 'bca', ...p }, u).tx;
const tf = (st, id, nominal, ke, tanggal, x) => tx(st, id, { tipe: 'Transfer', nominal, kantong: 'kas', kantong_tujuan: ke, tanggal, ...x });
const dbOf = (st) => { const d = {}; Object.keys(C.SCHEMA).forEach((t) => { d[t] = st.all(t); }); return d; };
const grup = (st, p) => C.computePegangan(dbOf(st)).find((g) => g.pemilik === p) || { tunggu: [], pegang: [], baru: [] };
const pegang = (st, p) => grup(st, p).pegang.map((x) => [x.id, x.sisa]);
const utang = (st, p) => (C.computeUtang(dbOf(st)).find((u) => u.ke === p) || { jumlah: 0 }).jumlah;
const keluar = (st) => { const d = dbOf(st); return C.summarize(d, d.Transaksi.filter((t) => !t.dihapus), [], 'rt').pengeluaran; };
const saldo = (st) => C.computeSaldo(dbOf(st)).saldo;
// angka di kartu: total sisa yang dipegang harus sama dengan utang dikurangi talangan yang belum ditandai
function cocok(st) {
  const d = dbOf(st);
  return ['pr', 'pf'].every((p) => {
    const buka = C.computeTalangan(d).filter((t) => t.pemilik === p).reduce((s, t) => s + t.nominal, 0);
    return pegang(st, p).reduce((s, x) => s + x[1], 0) === Math.max(0, buka - utang(st, p));
  });
}

// kasus nyata: reimburse 2jt menunggu, lalu ada transfer 2jt tanpa keterangan
let st = baru();
tx(st, 'modal', { nominal: 2000000, reimburse: true });
tf(st, 'tf', 2000000, 'bca', '2026-12-23');
eq('transfer lepas = uang yang dipegang', pegang(st, 'pr'), [['tf', 2000000]]);
eq('reimburse tampil sebagai belum diganti', grup(st, 'pr').tunggu.map((t) => t.id), ['modal']);
const s0 = saldo(st);
h(st, 'talangan.lunas', { ids: ['modal'], titipan: true, tanggal: '2026-12-23' });
eq('ditutup pakai uang itu: keduanya beres', [pegang(st, 'pr'), grup(st, 'pr').tunggu, utang(st, 'pr')], [[], [], 0]);
eq('saldo kantong tidak berubah', saldo(st), s0);
eq('tetap dihitung pengeluaran', keluar(st), 2000000);
eq('masuk daftar terakhir ditutup', grup(st, 'pr').baru.map((t) => t.id), ['modal']);
lempar('tidak bisa ditutup dua kali', () => h(st, 'talangan.lunas', { ids: ['modal'], titipan: true }), /sudah dilunasi/);
h(st, 'talangan.batal', { ids: ['modal'] });
eq('dibatalkan: kembali seperti semula', [pegang(st, 'pr'), grup(st, 'pr').tunggu.length, keluar(st)], [[['tf', 2000000]], 1, 2000000]);
h(st, 'talangan.lunas', { ids: ['modal'], titipan: true });
h(st, 'tx.reimburse', { id: 'modal', bayar: false });
eq('dibatalkan dari transaksinya juga bisa', pegang(st, 'pr'), [['tf', 2000000]]);

// dua orang, sebagian terpakai (yang terlama dulu)
st = baru();
tf(st, 'a', 199000, 'man', '2026-12-04'); tf(st, 'b', 300000, 'man', '2026-12-05');
tx(st, 'x', { nominal: 250000, kantong: 'man' }, F); tx(st, 'y', { nominal: 100000, kantong: 'man', reimburse: true }, F);
eq('sebelum ditandai: semua masih tercatat dipegang', [pegang(st, 'pf'), cocok(st)], [[['a', 199000], ['b', 300000]], true]);
h(st, 'talangan.lunas', { ids: ['x'], titipan: true }, F);
eq('sisa dari transfer kedua', [pegang(st, 'pf'), cocok(st)], [[['b', 249000]], true]);
tx(st, 'z', { nominal: 400000, kantong: 'man' }, F);
lempar('uang yang dipegang kurang: ditolak', () => h(st, 'talangan.lunas', { ids: ['z'], titipan: true }), /tidak cukup/);
const l = h(st, 'talangan.lunas', { ids: ['y', 'z'], nominal: 251000, kantong: 'kas', kantong_tujuan: 'man' }).tx;
eq('sebagian dari yang dipegang, sisanya transfer', [pegang(st, 'pf'), utang(st, 'pf'), cocok(st)], [[], 0, true]);
eq('total pengeluaran tidak dobel', keluar(st), 750000);
h(st, 'tx.delete', { id: l.id });
eq('transfer dihapus: belanja & uang kembali', [pegang(st, 'pf'), grup(st, 'pf').tunggu.map((t) => t.id), cocok(st)], [[['b', 249000]], ['y'], true]);
lempar('campur dua orang ditolak', () => { tx(st, 'riki', { nominal: 1 }); h(st, 'talangan.lunas', { ids: ['z', 'riki'], titipan: true }); }, /satu orang/);

// ubah belanja yang sudah ditutup
st = baru(); tf(st, 'a', 100000, 'bca', '2026-12-01'); tx(st, 'x', { nominal: 100000, reimburse: true });
h(st, 'talangan.lunas', { ids: ['x'], titipan: true });
tx(st, 'x', { nominal: 100000, reimburse: true, keterangan: 'ubah' });
eq('ubah keterangan: tetap tertutup', [pegang(st, 'pr'), grup(st, 'pr').tunggu.length], [[], 0]);
tx(st, 'x', { nominal: 100000, reimburse: true, kantong: 'kas' });
eq('ternyata dibayar Dompet RT: tandanya lepas', [pegang(st, 'pr'), st.all('Transaksi').find((t) => t.id === 'x').terbayar], [[['a', 100000]], '']);

// jalur lama tetap: reimburse "rb-" tidak membuat uang dipegang, reimburse lewat transfer talangan tetap tertutup saat diubah
st = baru(); tx(st, 'w', { nominal: 80000, reimburse: true });
h(st, 'tx.reimburse', { id: 'w', bayar: true, dari: 'kas', kantong: 'bca' });
eq('rb-: tidak dipegang & tidak berutang', [pegang(st, 'pr'), utang(st, 'pr')], [[], 0]);
tx(st, 'v', { nominal: 70000, reimburse: true });
h(st, 'talangan.lunas', { ids: ['v'], nominal: 70000, kantong: 'kas', kantong_tujuan: 'bca' });
tx(st, 'v', { nominal: 70000, reimburse: true, keterangan: 'ubah' });
eq('ln- untuk reimburse: tetap tertutup', [pegang(st, 'pr'), utang(st, 'pr'), keluar(st)], [[], 0, 150000]);
tx(st, 'inc', { tipe: 'Pemasukan', kategori: 'gaji', nominal: 500000 });
eq('pemasukan RT di rekening pribadi = dipegang', [pegang(st, 'pr'), cocok(st)], [[['inc', 500000]], true]);
eq('bootstrap mengirim rincian', Array.isArray(h(st, 'bootstrap', {}).pegangan), true);

// peruntukan: transfer tanpa keterangan dipasangkan ke pengeluaran yang dimaksud, bukan yang terlama
st = baru();
tf(st, 'lama', 300000, 'bca', '2026-12-01', { keterangan: 'icloud' }); tf(st, 'pas', 2000000, 'bca', '2026-12-23');
tx(st, 'modal', { nominal: 2000000, reimburse: true, keterangan: 'Membersamai desember' });
const satu = (id) => st.all('Transaksi').find((t) => t.id === id);
lempar('transfer yang dipilih kurang: ditolak', () => h(st, 'talangan.lunas', { ids: ['modal'], titipan: true, transfer: 'lama' }), /tidak cukup/);
h(st, 'talangan.lunas', { ids: ['modal'], titipan: true, transfer: 'pas' });
eq('transfer yang tepat terpakai', [pegang(st, 'pr'), utang(st, 'pr'), cocok(st)], [[['lama', 300000]], -300000, true]);
eq('keterangan transfer terisi peruntukannya', [satu('pas').keterangan, satu('lama').keterangan], ['Pengganti Membersamai desember', 'icloud']);
eq('tetap pengeluaran, bisa dibatalkan', [keluar(st), grup(st, 'pr').baru.map((t) => t.id)], [2000000, ['modal']]);
h(st, 'talangan.batal', { ids: ['modal'] });
eq('batal: transfer & keterangannya kembali', [pegang(st, 'pr').length, satu('pas').keterangan, satu('modal').terbayar], [2, '', '']);
h(st, 'talangan.lunas', { ids: ['modal'], titipan: true });
eq('tanpa memilih transfer: yang nominalnya pas dipakai', satu('modal').tx_balik, 'pas');
tx(st, 'pas', { nominal: 2000000, kantong: 'kas', keterangan: 'ternyata belanja RT' });
eq('transfer diubah jadi pengeluaran: tandanya lepas', [satu('modal').terbayar, cocok(st)], ['', true]);
tx(st, 'a1', { nominal: 1000, keterangan: 'Laundry' }); tx(st, 'a2', { nominal: 1000 }); tx(st, 'a3', { nominal: 1000 });
eq('transfer baru bernama pengeluaran yang diganti', h(st, 'talangan.lunas', { ids: ['a1', 'a2', 'a3'], nominal: 3000, kantong: 'kas', kantong_tujuan: 'bca' }).tx.keterangan, 'Pengganti Laundry, Kesehatan +1 lainnya');

// acak: kartu & rincian selalu cocok, saldo & total tidak pernah berubah karena penutupan pakai titipan
let bibit = 7; const acak = (n) => { bibit = (bibit * 1103515245 + 12345) % 2147483648; return bibit % n; };
let rusak = 0;
for (let i = 0; i < 150; i++) {
  st = baru();
  for (let j = 0; j < 14; j++) {
    const k = ['bca', 'cc', 'man'][acak(3)], n = (1 + acak(20)) * 10000, tg = '2026-12-' + String(1 + acak(24)).padStart(2, '0');
    try {
      const a = acak(6), d = dbOf(st), org = acak(2) ? 'pr' : 'pf';
      const buka = C.computeTalangan(d).filter((t) => t.pemilik === org).concat(grup(st, org).tunggu).filter(() => acak(2)).map((t) => t.id);
      if (a < 2) tx(st, 't' + j, { nominal: n, kantong: k, reimburse: !!acak(2), tanggal: tg }, k === 'man' ? F : R);
      else if (a === 2) tf(st, 'f' + j, n, k, tg);
      else if (a === 3) { const s = JSON.stringify([saldo(st), keluar(st)]); h(st, 'talangan.lunas', { ids: buka, titipan: true }); if (s !== JSON.stringify([saldo(st), keluar(st)])) rusak++; }
      else if (a === 4) h(st, 'talangan.lunas', { ids: buka, nominal: n, kantong: 'kas', kantong_tujuan: org === 'pr' ? 'bca' : 'man' });
      else { const q = d.Transaksi.filter((t) => !t.dihapus); if (q.length) h(st, 'tx.delete', { id: q[acak(q.length)].id }); }
    } catch (e) { if (!/tidak cukup|Pilih dulu/.test(e.message)) { rusak++; console.log(e.message); } }
    if (!cocok(st)) rusak++;
  }
}
eq('150 skenario acak selalu cocok', rusak, 0);
console.log('\n' + lulus + ' cek lulus, ' + gagal + ' gagal.');
process.exit(gagal ? 1 : 0);
