/*
 * Tes kategori bersama: satu nama dipakai beberapa dompet, catatan terpisah, laporan digabung. Jalankan: node kantong/tools/test_kategori_bersama.js
 */
const path = require('path');
const C = require(path.join(__dirname, '..', '..', 'public', 'shared', 'core.js'));
let lulus = 0, gagal = 0;
function eq(nama, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) { lulus++; return; } gagal++; console.log('GAGAL: ' + nama + ' -> dapat ' + JSON.stringify(a) + ', harap ' + JSON.stringify(b)); }
function lempar(nama, fn, pola) { try { fn(); } catch (e) { eq(nama, pola.test(e.message) || e.message, true); return; } gagal++; console.log('GAGAL: ' + nama + ' -> seharusnya ditolak'); }
const R = { id: 'r', nama: 'R', buku: 'pr' }, F = { id: 'f', nama: 'F', buku: 'pf' }, NOW = '2026-12-24T10:00:00+07:00';
const kan = (id, buku) => ({ id, nama: id, jenis: 'Debit', buku, saldo_awal: 10000000, per_tanggal: '2026-11-30', limit: 0, aktif: true, urutan: 1 });
const kt = (id, nama, buku, x) => ({ id, nama, tipe: 'Pengeluaran', buku, warna: '#ffffff', hitung: true, aktif: true, urutan: 1, induk: '', pos: '', ...x });
const baru = () => C.memoryStore({
  Buku: [{ id: 'pr', nama: 'R', tipe: 'Pribadi', pemilik: 'r', urutan: 1 }, { id: 'pf', nama: 'F', tipe: 'Pribadi', pemilik: 'f', urutan: 2 }, { id: 'rt', nama: 'Rumah Tangga', tipe: 'Bersama', urutan: 3 }],
  Users: [R, F], Kategori: [kt('lr', 'Lain-lain', 'pr'), kt('lf', 'Lain lain', 'pf'), kt('kes', 'Kesehatan', 'rt'), kt('gaji', 'Gaji', 'pr', { tipe: 'Pemasukan' })],
  Kantong: [kan('kas', 'rt'), kan('bca', 'pr'), kan('cc', 'pr'), kan('man', 'pf')], Budget: []
});
const h = (st, a, p, u) => C.handle(st, u || R, a, p, NOW);
const tx = (st, id, p, u) => h(st, 'tx.save', { id, tanggal: '2026-12-10', tipe: 'Pengeluaran', buku: 'rt', kategori: 'kes', kantong: 'bca', ...p }, u).tx;
const tf = (st, id, nominal, ke, tanggal, x) => tx(st, id, { tipe: 'Transfer', nominal, kantong: 'kas', kantong_tujuan: ke, tanggal, ...x });
const dbOf = (st) => { const d = {}; Object.keys(C.SCHEMA).forEach((t) => { d[t] = st.all(t); }); return d; };
const save = (st, p, u) => h(st, 'kategori.save', p, u);
const kat = (st, id) => st.all('Kategori').find((k) => k.id === id);
const ring = (st, b, bud) => { const d = dbOf(st); return C.summarize(d, d.Transaksi.filter((t) => !t.dihapus), bud || {}, b); };
eq('kunci nama', ['Lain lain', 'LAIN-LAIN', 'Makan dan jajan', 'Makan/jajan', 'Ojol dan emoney', 'Dandan', 'Sedekah'].map(C.kunciNama), ['lain lain', 'lain lain', 'makan jajan', 'makan jajan', 'ojol emoney', 'dandan', 'sedekah']);

// contoh Riki: febie 200, riki 230, rt 320 = 750
let st = baru(); const n0 = st.all('Kategori').length;
const r = save(st, { nama: 'Lain-Lain', tipe: 'Pengeluaran', buku: 'rt' });
eq('nama sama di dompet lain: ikut memakai, tidak membuat baru', [r.bersama, st.all('Kategori').length, C.scopeOf(r.kategori).slice(-1)], [true, n0, ['rt']]);
tx(st, 'a', { nominal: 230000, buku: 'pr', kategori: 'lr', kantong: 'bca' });
tx(st, 'b', { nominal: 200000, buku: 'pf', kategori: 'lf', kantong: 'man' }, F);
tx(st, 'c', { nominal: 320000, buku: 'rt', kategori: r.kategori.id, kantong: 'kas' });
const g = C.gabungKategori(ring(st, 'all').perKategori);
eq('laporan Semua: satu baris 750rb dibagi per dompet', [g.length, g[0].total, g[0].perBuku.pr, g[0].perBuku.pf, g[0].perBuku.rt, g[0].pct], [1, 750000, 230000, 200000, 320000, 1]);
eq('per dompet tetap terpisah', ['pr', 'pf', 'rt'].map((b) => ring(st, b).pengeluaran), [230000, 200000, 320000]);
const b1 = C.gabungKategori(ring(st, 'all', { pr: { items: { lr: 300000 } } }).perKategori)[0];
eq('budget tetap milik dompetnya', [b1.budget, b1.budBuku], [300000, { pr: 300000 }]);

// pakai kategori pasangan
st = baru();
lempar('belum dipakai: F tidak bisa mencatat di kategori R', () => tx(st, 'x', { nominal: 1, buku: 'pf', kategori: 'gaji', tipe: 'Pemasukan', kantong: 'man' }, F), /tidak tersedia/);
save(st, { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'pr,pf' }, F);
eq('setelah Pakai: bisa', [tx(st, 'x', { nominal: 5, buku: 'pf', kategori: 'gaji', tipe: 'Pemasukan', kantong: 'man' }, F).kategori, kat(st, 'gaji').warna, kat(st, 'gaji').aktif], ['gaji', '#ffffff', true]);
tx(st, 'y', { nominal: 7, buku: 'pr', kategori: 'gaji', tipe: 'Pemasukan' });
eq('pemasukan juga dibagi', C.gabungKategori(ring(st, 'all').perMasuk).map((x) => [x.total, x.perBuku.pf, x.perBuku.pr]), [[12, 5, 7]]);
lempar('tidak bisa dinonaktifkan selama dipakai pasangan', () => save(st, { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'pr,pf', aktif: false }), /masih dipakai F/);
lempar('tidak bisa melepas dompet pasangan', () => save(st, { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'pf' }, F), /orang lain/);
save(st, { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'pr' }, F);
eq('lepas dari dompet sendiri, catatan tetap ada', [kat(st, 'gaji').buku, ring(st, 'pf').pemasukan], ['pr', 5]);
lempar('sudah ada di dompet sendiri: ditolak', () => save(st, { nama: 'lain lain', tipe: 'Pengeluaran', buku: 'pr' }), /sudah ada/);
eq('beda tipe tidak digabung', save(st, { nama: 'Gaji', tipe: 'Pengeluaran', buku: 'rt' }).bersama, undefined);
console.log(lulus + ' cek lulus, ' + gagal + ' gagal.'); process.exit(gagal ? 1 : 0);
