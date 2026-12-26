/*
 * Tes reimburse: setujui (sudah diganti) atau tolak (jadi pengeluaran pribadi). Jalankan: node kantong/tools/test_reimburse.js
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
const re = (st, p, u) => h(st, 'tx.reimburse', p, u).tx;
const sum = (st, b) => { const d = dbOf(st); return C.summarize(d, d.Transaksi.filter((t) => !t.dihapus), {}, b); };
const kel = (st) => ['rt', 'pr', 'pf'].map((b) => sum(st, b).pengeluaran);
const saldo = (st) => { const s = C.computeSaldo(dbOf(st)); return [s.kas, s.man]; };
const ambil = (st, id) => st.all('Transaksi').find((t) => t.id === id);

let st = baru();
tx(st, 'a', { nominal: 100, buku: 'rt', kategori: 'kes', kantong: 'man', reimburse: true }, F);
const awal = saldo(st);
eq('menunggu: pengeluaran RT', kel(st), [100, 0, 0]);
let t = re(st, { id: 'a', tolak: true });
eq('ditolak pasangan: jadi pengeluaran pribadi yang membayar', [t.buku, t.reimburse, C.isTolak(t), kel(st)], ['pf', false, true, [0, 0, 100]]);
eq('ditolak: tidak jadi talangan / utang, saldo tetap', [C.computeTalangan(dbOf(st)).length, C.computeUtang(dbOf(st)).length, saldo(st)], [0, 0, awal]);
eq('kiriman ulang aman', re(st, { id: 'a', tolak: true }).buku, 'pf');
eq('diedit pemiliknya: tetap ditolak & kategori asal boleh', (({ buku, kategori }) => [buku, kategori])(tx(st, 'a', { nominal: 120, buku: 'pf', kategori: 'kes', kantong: 'man' }, F)), ['pf', 'kes']);
eq('tanda ditolak bertahan setelah diedit', C.isTolak(ambil(st, 'a')), true);
lempar('disetujui saat ditolak: harus dibatalkan dulu', () => re(st, { id: 'a', bayar: true, dari: 'kas', kantong: 'man' }), /bukan reimburse/);
t = re(st, { id: 'a', tolak: false });
eq('batal tolak: kembali menunggu di RT', [t.buku, t.kategori, t.reimburse, t.tx_balik, kel(st)], ['rt', 'kes', true, '', [120, 0, 0]]);
t = re(st, { id: 'a', bayar: true, dari: 'kas', kantong: 'man' });
eq('disetujui pasangan: uang masuk ke kantong yang membayar, tetap pengeluaran RT', [!!t.terbayar, saldo(st), kel(st)], [true, [awal[0] - 120, awal[1] - 20 + 120], [120, 0, 0]]);
lempar('sudah di-reimburse tidak bisa ditolak', () => re(st, { id: 'a', tolak: true }), /Batalkan dulu/);
lempar('pihak luar: tidak bisa memasukkan uang ke kantong pasangan', () => { re(st, { id: 'a', bayar: false }); re(st, { id: 'a', bayar: true, kantong: 'man' }); }, /tidak bisa memakai/);

// kategori pribadi dengan nama sama dipakai
st = baru(); h(st, 'kategori.save', { nama: 'Lain-lain', tipe: 'Pengeluaran', buku: 'rt' });
tx(st, 'b', { nominal: 5, buku: 'rt', kategori: 'lr', kantong: 'man', reimburse: true }, F);
eq('kategori bernama sama di dompet pribadi', re(st, { id: 'b', tolak: true }).kategori, 'lf');
eq('batal: kategori asal kembali', re(st, { id: 'b', tolak: false }, F).kategori, 'lr');
// reimburse pribadi (mis. kantor) & dibayar dari kantong RT
tx(st, 'c', { nominal: 7, buku: 'pf', kategori: 'lf', kantong: 'man', reimburse: true }, F);
lempar('reimburse pribadi pasangan tidak bisa ditolak', () => re(st, { id: 'c', tolak: true }), /hanya bisa melihat/);
eq('reimburse pribadi ditolak: tetap pribadi', re(st, { id: 'c', tolak: true }, F).buku, 'pf');
tx(st, 'd', { nominal: 9, buku: 'rt', kategori: 'kes', kantong: 'kas', reimburse: true });
eq('dibayar dari kantong RT: tetap RT', re(st, { id: 'd', tolak: true }).buku, 'rt');
lempar('bukan reimburse', () => { tx(st, 'e', { nominal: 1, kantong: 'kas' }); re(st, { id: 'e', tolak: true }); }, /bukan reimburse/);
// talangan biasa (tidak ditandai reimburse) juga bisa ditolak
tx(st, 'g', { nominal: 11, kantong: 'man' }, F);
const tal = () => [C.computeTalangan(dbOf(st)).length, C.computeUtang(dbOf(st)).length];
eq('talangan sebelum ditolak', tal(), [1, 1]);
eq('talangan ditolak: pribadi, utang hilang', [re(st, { id: 'g', tolak: true }).buku, tal()], ['pf', [0, 0]]);
t = re(st, { id: 'g', tolak: false });
eq('batal: kembali jadi talangan, bukan reimburse', [t.buku, t.reimburse, tal()], ['rt', false, [1, 1]]);
eq('batal dikirim ulang aman', re(st, { id: 'g', tolak: false }).buku, 'rt');
eq('diajukan lagi lewat form: tanda ditolak lepas', (({ reimburse, tx_balik }) => [reimburse, tx_balik])(tx(st, 'c', { nominal: 7, buku: 'pf', kategori: 'lf', kantong: 'man', reimburse: true }, F)), [true, '']);
// kasus nyata (26 Des): reimburse di buku pribadi tidak tampil di mana pun di Ringkasan, dan yang sudah dibayar tetap terhitung "menunggu"
st = baru();
tx(st, 'icloud', { nominal: 59000, buku: 'pr', kategori: 'lr', kantong: 'cc', reimburse: true, tanggal: '2026-11-09' });
tx(st, 'dental', { nominal: 250000, buku: 'rt', kantong: 'cc', reimburse: true });
tx(st, 'kantor', { nominal: 40000, buku: 'rt', kantong: 'kas', reimburse: true });
const tunggu = () => C.computeReimburse(dbOf(st)).map((x) => [x.id, x.talangan]);
eq('semua reimburse terdaftar, lintas buku & bulan', tunggu(), [['icloud', false], ['dental', true], ['kantor', false]]);
eq('bootstrap mengirim daftarnya', h(st, 'bootstrap', {}).reimburse.length, 3);
eq('yang bertanda talangan = isi kartu Talangan', C.computePegangan(dbOf(st)).flatMap((g) => g.tunggu.map((x) => x.id)), ['dental']);
eq('menunggu: angka sama dengan daftarnya', sum(st, 'all').reimburseMenunggu, 349000);
h(st, 'talangan.lunas', { ids: ['dental'], nominal: 250000, kantong: 'kas', kantong_tujuan: 'bca' });
eq('sudah dibayar uang keluarga: tidak lagi menunggu, tetap pengeluaran', (({ reimburseMenunggu, reimburseDiganti, pengeluaran }) => [reimburseMenunggu, reimburseDiganti, pengeluaran])(sum(st, 'rt')), [40000, 250000, 290000]);
tx(st, 'icloud', { nominal: 59000, buku: 'rt', kantong: 'cc', reimburse: true });
eq('dipindah ke Rumah Tangga: masuk Talangan', tunggu(), [['icloud', true], ['kantor', false]]);

// mengubah kategori tidak boleh merusak catatan
st = baru();
const kat = (p) => h(st, 'kategori.save', p);
tx(st, 'k1', { nominal: 100, buku: 'pr', kategori: 'lr' });
lempar('tipe kategori terpakai tidak bisa diubah', () => kat({ id: 'lr', nama: 'Lain-lain', buku: 'pr', tipe: 'Pemasukan' }), /tipenya tidak bisa diubah/);
kat({ id: 'gigi', nama: 'Gigi', buku: 'rt', tipe: 'Pengeluaran' });
st.upsert('Kantong', { ...kan('skes', 'rt'), saldo_kategori: 'kes' });
lempar('kategori saldo khusus tidak bisa jadi sub', () => kat({ id: 'kes', nama: 'Kesehatan', buku: 'rt', induk: 'gigi' }), /saldo khusus/);
lempar('kategori saldo khusus tidak bisa dinonaktifkan', () => kat({ id: 'kes', nama: 'Kesehatan', buku: 'rt', aktif: false }), /saldo khusus/);
eq('ganti namanya tetap boleh', kat({ id: 'kes', nama: 'Sehat', buku: 'rt' }).kategori.nama, 'Sehat');
tx(st, 'g1', { nominal: 50, kategori: 'gigi', kantong: 'man', reimburse: true }, F);
re(st, { id: 'g1', tolak: true });
h(st, 'kategori.delete', { id: 'gigi', tx_ke: 'kes' }, R);
t = re(st, { id: 'g1', tolak: false });
eq('kategori asal dihapus: batal tolak memakai penggantinya', [t.buku, t.kategori, t.reimburse], ['rt', 'kes', true]);
console.log(lulus + ' cek lulus, ' + gagal + ' gagal.'); process.exit(gagal ? 1 : 0);
