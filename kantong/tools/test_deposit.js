/*
 * Tes deposit: transfer dompet bersama -> pribadi per kategori. Data sintetis. Jalankan: node kantong/tools/test_deposit.js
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
    { id: 'obat', nama: 'Obat', tipe: 'Pengeluaran', buku: 'rt', warna: '#fff', hitung: true, aktif: true, urutan: 1, induk: 'kes', pos: '' },
    { id: 'fas', nama: 'Fashion', tipe: 'Pengeluaran', buku: 'rt', warna: '#fff', hitung: true, aktif: true, urutan: 1, induk: '', pos: '' },
    { id: 'gaji', nama: 'Gaji', tipe: 'Pemasukan', buku: 'rt', warna: '#fff', hitung: true, aktif: true, urutan: 2, induk: '', pos: '' }],
  Kantong: [kan('kas', 'rt'), Object.assign(kan('skes', 'rt'), { saldo_kategori: 'kes', topup: 0, batas: 0 }), kan('bca', 'pr'), kan('cc', 'pr'), kan('man', 'pf')], Budget: []
});
const h = (st, a, p, u) => C.handle(st, u || R, a, p, NOW);
const tx = (st, id, p, u) => h(st, 'tx.save', { id, tanggal: '2026-12-10', tipe: 'Pengeluaran', buku: 'rt', kategori: 'kes', kantong: 'bca', ...p }, u).tx;
const tf = (st, id, nominal, ke, tanggal, x) => tx(st, id, { tipe: 'Transfer', nominal, kantong: 'kas', kantong_tujuan: ke, tanggal, ...x });
const dbOf = (st) => { const d = {}; Object.keys(C.SCHEMA).forEach((t) => { d[t] = st.all(t); }); return d; };
const depo = (st, saldo, kat) => (C.computeDeposit(dbOf(st)).find((p) => p.kategori === (kat || 'kes') && p.saldo === (saldo || '')) || { sisa: 0 }).sisa;
const utang = (st) => C.computeUtang(dbOf(st)).reduce((s, u) => s + u.jumlah, 0);
const tal = (st) => C.computeTalangan(dbOf(st)).map((t) => [t.id, t.nominal]);
const keluar = (st, b) => { const d = dbOf(st); return C.summarize(d, d.Transaksi.filter((t) => !t.dihapus), [], b || 'rt').pengeluaran; };
const saldo = (st) => C.computeSaldo(dbOf(st)).saldo;
const isi = (st, id, nominal, x) => tf(st, id, nominal, 'bca', '2026-12-10', { deposit: true, ...x });
const pakai = (st, id, nominal, x) => h(st, 'tx.save', { id, tanggal: '2026-12-11', tipe: 'Pengeluaran', buku: 'rt', kategori: 'kes', kantong: 'bca', nominal, pakai_deposit: true, pecah_id: id + '-p', ...x });

// contoh Riki: deposit 1jt, belanja 300rb
let st = baru(); isi(st, 'd1', 1000000);
eq('deposit belum pengeluaran', [depo(st), keluar(st), utang(st), C.computePegangan(dbOf(st)).length], [1000000, 0, 0, 0]);
pakai(st, 'b1', 300000);
eq('dihitung saat dibelanjakan', [depo(st), keluar(st), utang(st), tal(st)], [700000, 300000, 0, []]);
eq('saldo kantong', [saldo(st).kas, saldo(st).bca], [9000000, 10700000]);

// transfer lain: kategori hanya penanda, tidak mengubah hitungan apa pun
{
  const sp = baru(), angka = () => [keluar(sp), keluar(sp, 'pr'), utang(sp), depo(sp)];
  const p1 = tx(sp, 'p1', { tipe: 'Transfer', nominal: 100000, buku: 'pr', kantong: 'bca', kantong_tujuan: 'kas', kategori: 'fas' });
  eq('setoran: kategori tersimpan, tidak dihitung', [p1.kategori, C.isPenanda(p1), angka()], ['fas', true, [0, 0, 0, 0]]);
  eq('penanda bisa dikosongkan', tx(sp, 'p1', { tipe: 'Transfer', nominal: 100000, buku: 'pr', kantong: 'bca', kantong_tujuan: 'kas', kategori: '' }).kategori, '');
  eq('kategori tak cocok dibuang', ['gaji', 'xx'].map((kategori) => tx(sp, 'p2', { tipe: 'Transfer', nominal: 1, buku: 'pr', kantong: 'bca', kantong_tujuan: 'kas', kategori }).kategori), ['', '']);
  eq('di luar dompetnya dibuang', tx(sp, 'p3', { tipe: 'Transfer', nominal: 1, buku: 'pr', kantong: 'bca', kantong_tujuan: 'cc', kategori: 'kes' }).kategori, '');
  eq('topup saldo khusus tetap ikut saldonya', tx(sp, 'p4', { tipe: 'Transfer', nominal: 5, kantong: 'kas', kantong_tujuan: 'skes', kategori: 'fas' }).kategori, 'kes');
}

// kembalikan sisa
const kembali = (id, nominal, x) => h(st, 'tx.save', { id, tanggal: '2026-12-12', tipe: 'Transfer', nominal, buku: 'pr', kategori: 'kes', kantong: 'bca', kantong_tujuan: 'kas', deposit: true, ...x });
lempar('kembali melebihi sisa ditolak', () => kembali('k0', 700001), /Sisa deposit Kesehatan kurang Rp 1/);
kembali('k1', 200000);
eq('kembali sebagian', [depo(st), keluar(st), utang(st), saldo(st).kas], [500000, 300000, 0, 9200000]);
lempar('hapus deposit yang sudah dipakai ditolak', () => h(st, 'tx.delete', { id: 'd1' }), /sudah dipakai/);
lempar('kecilkan deposit di bawah yang dipakai ditolak', () => isi(st, 'd1', 400000), /sudah dipakai/);
lempar('ganti kategori deposit yang sudah dipakai ditolak', () => isi(st, 'd1', 1000000, { kategori: 'fas' }), /sudah dipakai/);
eq('ditolak = tidak ada yang berubah', depo(st), 500000);
h(st, 'tx.delete', { id: 'k1' }); eq('pengembalian dihapus: sisa kembali', depo(st), 700000);
h(st, 'tx.delete', { id: 'b1' }); eq('belanja dihapus: sisa kembali', [depo(st), keluar(st)], [1000000, 0]);
h(st, 'tx.delete', { id: 'd1' }); eq('deposit utuh bisa dihapus', depo(st), 0);

// kurang: sisanya jadi talangan, dan kiriman ulang tidak dobel
st = baru(); isi(st, 'd1', 300000); const r1 = pakai(st, 'b1', 500000);
eq('300 deposit + 200 talangan', [r1.tx.nominal, r1.pecahan.map((t) => t.nominal), depo(st), tal(st), keluar(st), utang(st)], [300000, [200000], 0, [['b1-p', 200000]], 500000, 200000]);
pakai(st, 'b1', 500000);
eq('kiriman ulang diabaikan', [depo(st), tal(st), keluar(st)], [0, [['b1-p', 200000]], 500000]);
h(st, 'talangan.lunas', { ids: ['b1-p'], nominal: 200000, kantong: 'kas', kantong_tujuan: 'bca', tanggal: '2026-12-12' });
eq('talangan diganti, deposit tidak terganggu', [tal(st), utang(st), depo(st)], [[], 0, 0]);
lempar('belanja deposit bukan talangan', () => h(st, 'talangan.lunas', { ids: ['b1'], nominal: 1, kantong: 'kas', kantong_tujuan: 'bca' }), /sudah dilunasi/);

// ubah belanja
st = baru(); isi(st, 'd1', 300000); pakai(st, 'b1', 200000);
pakai(st, 'b1', 250000, { pecah_id: 'x1' }); eq('naik, masih cukup', [depo(st), tal(st)], [50000, []]);
pakai(st, 'b1', 400000, { pecah_id: 'x2' }); eq('naik melewati sisa: kelebihan talangan', [depo(st), tal(st), keluar(st)], [0, [['x2', 100000]], 400000]);
pakai(st, 'b1', 300000, { pakai_deposit: false, pecah_id: '' }); eq('deposit dimatikan: jadi talangan', [depo(st), utang(st)], [300000, 400000]);
pakai(st, 'b1', 300000, { pecah_id: 'x3' }); eq('dinyalakan lagi', [depo(st), utang(st)], [0, 100000]);
pakai(st, 'b1', 300000, { kategori: 'fas', pakai_deposit: undefined, pecah_id: 'x4' }); eq('pindah kategori: deposit lepas', [depo(st), utang(st)], [300000, 400000]);

// kategori, sub, dan orang
st = baru(); isi(st, 'd1', 300000);
pakai(st, 'b1', 100000, { kategori: 'obat' }); eq('sub-kategori ikut induknya', depo(st), 200000);
pakai(st, 'b2', 50000, { kategori: 'fas' }); eq('kategori lain tidak memotong', [depo(st), tal(st)], [200000, [['b2', 50000]]]);
h(st, 'tx.save', { id: 'b3', tanggal: '2026-12-11', tipe: 'Pengeluaran', buku: 'rt', kategori: 'kes', kantong: 'man', nominal: 70000, pakai_deposit: true }, F);
eq('deposit R tidak terpakai F', depo(st), 200000);
pakai(st, 'b4', 10000, { pakai_deposit: undefined }); eq('tidak diminta = talangan biasa', [depo(st), tal(st).length], [200000, 3]);
lempar('deposit wajib berkategori', () => isi(st, 'd9', 1000, { kategori: '' }), /Pilih kategori deposit/);

// transfer lama & penggantian talangan tidak berubah
st = baru(); tf(st, 'lama', 499000, 'bca', '2026-12-01');
eq('tanpa tanda deposit: tetap uang yang dipegang', [depo(st), utang(st)], [0, -499000]);
isi(st, 'lama', 499000); eq('transfer lama yang belum terpakai bisa jadi deposit', [depo(st), utang(st)], [499000, 0]);
st = baru(); tx(st, 't1', { nominal: 80000 }); h(st, 'talangan.lunas', { ids: ['t1'], nominal: 80000, kantong: 'kas', kantong_tujuan: 'bca', tanggal: '2026-12-12' });
const ln = dbOf(st).Transaksi.find((t) => t.id.indexOf('ln-') === 0);
lempar('pengganti talangan tidak bisa jadi deposit', () => isi(st, ln.id, 80000), /sudah dipakai mengganti talangan/);
isi(st, 'd1', 100000); tx(st, 't2', { nominal: 90000 });
lempar('talangan tidak ditutup diam-diam dari deposit', () => h(st, 'talangan.lunas', { ids: ['t2'], titipan: true, tanggal: '2026-12-12' }), /tidak cukup/);

// dari saldo khusus: sudah dihitung saat topup
st = baru(); tx(st, 'tp', { tipe: 'Transfer', nominal: 500000, kantong: 'kas', kantong_tujuan: 'skes' });
eq('topup dihitung', keluar(st), 500000);
isi(st, 'd1', 400000, { kantong: 'skes' }); pakai(st, 'b1', 450000);
eq('dari saldo khusus tidak dobel, kelebihan dihitung', [keluar(st), depo(st, 'skes'), tal(st)], [550000, 0, [['b1-p', 50000]]]);
st = baru(); isi(st, 'd1', 400000, { kantong: 'skes' });
lempar('sisanya tidak bisa kembali ke kantong lain', () => h(st, 'tx.save', { id: 'k1', tanggal: '2026-12-12', tipe: 'Transfer', nominal: 1000, buku: 'pr', kategori: 'kes', kantong: 'bca', kantong_tujuan: 'kas', deposit: true }), /Sisa deposit/);
h(st, 'tx.save', { id: 'k2', tanggal: '2026-12-12', tipe: 'Transfer', nominal: 400000, buku: 'pr', kategori: 'kes', kantong: 'bca', kantong_tujuan: 'skes', deposit: true });
eq('kembali ke saldo khusus bukan topup', [keluar(st), depo(st, 'skes'), saldo(st).skes], [0, 0, 10000000]);
lempar('saldo khusus hanya untuk kategorinya', () => isi(st, 'd2', 1000, { kantong: 'skes', kategori: 'fas' }), /hanya untuk kategori Kesehatan/);

console.log(lulus + ' cek lulus, ' + gagal + ' gagal.'); process.exit(gagal ? 1 : 0);
