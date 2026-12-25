/*
 * Tes saldo khusus (Pendidikan, Kesehatan, ...). Data sintetis. Jalankan: node kantong/tools/test_saldo.js
 * Aturan: topup = pengeluaran kategori itu; belanja dari saldo hanya mengurangi saldo & tidak dijumlah lagi.
 */
const path = require('path');
const C = require(path.join(__dirname, '..', '..', 'public', 'shared', 'core.js'));
let lulus = 0, gagal = 0;
function eq(nama, a, b) { if (JSON.stringify(a) === JSON.stringify(b)) { lulus++; return; } gagal++; console.log('GAGAL: ' + nama + ' -> dapat ' + JSON.stringify(a) + ', harap ' + JSON.stringify(b)); }
function lempar(nama, fn, pola) { try { fn(); } catch (e) { eq(nama, pola.test(e.message) || e.message, true); return; } gagal++; console.log('GAGAL: ' + nama + ' -> seharusnya ditolak'); }

const R = { id: 'r', nama: 'R', buku: 'pr' }, F = { id: 'f', nama: 'F', buku: 'pf' }, NOW = '2026-12-10T10:00:00+07:00';
const kat = (id, nama, x) => ({ id, nama, tipe: 'Pengeluaran', buku: 'rt', warna: '#fff', hitung: true, aktif: true, urutan: 1, induk: '', pos: 'kebutuhan', ...x });
const kan = (id, buku, saldo, x) => ({ id, nama: id, jenis: 'Debit', buku, saldo_awal: saldo, per_tanggal: '2026-11-30', limit: 0, aktif: true, urutan: 1, ...x });
function baru() {
  const st = C.memoryStore({
    Buku: [{ id: 'pr', nama: 'R', tipe: 'Pribadi', pemilik: 'r', urutan: 1 }, { id: 'pf', nama: 'F', tipe: 'Pribadi', pemilik: 'f', urutan: 2 }, { id: 'rt', nama: 'Rumah Tangga', tipe: 'Bersama', urutan: 3 }],
    Users: [R, F],
    Kategori: [kat('kes', 'Kesehatan'), kat('obat', 'Obat', { induk: 'kes' }), kat('dapur', 'Dapur'), kat('jajan', 'Jajan', { buku: 'pr' })],
    Kantong: [kan('kas', 'rt', 10000000), kan('bca', 'pr', 5000000), kan('sk', 'rt', 0), kan('cc', 'rt', 0, { jenis: 'Kredit' })],
    Budget: [{ id: 'b', bulan: '2026-12', buku: 'rt', kategori: 'kes', nominal: 500000 }]
  });
  h(st, 'kantong.save', { id: 'sk', nama: 'Saldo Kesehatan', saldo_kategori: 'kes', topup: 500000, batas: 5000000 });
  return st;
}
let n = 0;
function h(st, a, p, u) { return C.handle(st, u || R, a, p, NOW); }
function tx(st, p, u) { return h(st, 'tx.save', { id: p.id || 'tx' + (++n), tanggal: '2026-12-05', tipe: 'Pengeluaran', buku: 'rt', kategori: 'kes', kantong: 'kas', ...p }, u).tx; }
const dbOf = (st) => { const d = {}; Object.keys(C.SCHEMA).forEach((t) => { d[t] = st.all(t); }); return d; };
function sum(st, buku) { const d = dbOf(st); return C.summarize(d, d.Transaksi.filter((t) => !t.dihapus && t.tanggal.slice(0, 7) === '2026-12'), C.effectiveBudget(d, '2026-12'), buku || 'rt'); }
const saldo = (st, k) => C.computeSaldo(dbOf(st)).saldo[k || 'sk'];
const topup = (st, nom, x, u) => h(st, 'kantong.topup', { tanggal: '2026-12-02', dari: 'kas', items: [{ id: 'sk', nominal: nom || 500000 }], ...x }, u);
const status = (st) => { const d = dbOf(st); return C.statusSaldo(d.Kantong.find((k) => k.id === 'sk'), saldo(st), d.Transaksi.filter((t) => t.tanggal.slice(0, 7) === '2026-12')); };

// contoh yang disepakati: topup 500rb, berobat 300rb -> total 500rb, dari saldo 300rb, sisa 200rb
let st = baru(), s;
topup(st); tx(st, { id: 'obat1', nominal: 300000, kantong: 'sk', kategori: 'obat' });
s = sum(st);
eq('total pengeluaran = topup saja', s.pengeluaran, 500000);
eq('kategori Kesehatan = topup', s.perKategori.map((k) => [k.id, k.total, k.sisa]), [['kes', 500000, 0]]);
eq('dipakai dari saldo terpisah', [s.dariSaldo, s.perSaldo], [300000, [{ id: 'sk', total: 300000 }]]);
eq('sisa budget dipotong topup', s.sisaBudget, 0);
eq('saldo khusus & dompet RT', [saldo(st), saldo(st, 'kas')], [200000, 9500000]);
eq('tampilan Semua sama', sum(st, 'all').pengeluaran, 500000);
eq('belanja langsung dari dompet tetap dihitung', (tx(st, { nominal: 50000 }), sum(st).pengeluaran), 550000);
tx(st, { nominal: 700000, kantong: 'sk' });
eq('saldo boleh minus', [saldo(st), sum(st).pengeluaran], [-500000, 550000]);

// topup: sekali per bulan, aman dikirim dua kali / oleh pasangan
eq('topup kedua bulan sama dilewati', topup(st, 500000, {}, F).dilewati, ['sk']);
eq('tidak dobel', sum(st).topupSaldo, 500000);
h(st, 'tx.delete', { id: 'tp-2026-12-sk' });
eq('topup dihapus = tidak dihitung', sum(st).topupSaldo, 0);
topup(st, 400000);
eq('bisa topup lagi setelah dihapus', sum(st).topupSaldo, 400000);
lempar('topup dari buku lain ditolak', () => topup(st, 1, { dari: 'bca' }), /dompet yang sama/);
lempar('topup dari saldo khusus ditolak', () => topup(st, 1, { dari: 'sk' }), /sumber/);
lempar('topup ke kantong biasa ditolak', () => h(st, 'kantong.topup', { dari: 'kas', items: [{ id: 'cc', nominal: 1 }] }), /tidak ditemukan/);
// topup dipindah ke bulan lain: bulan ini bisa topup lagi tanpa menimpa
st = baru(); topup(st);
tx(st, { id: 'tp-2026-12-sk', tanggal: '2026-11-30', tipe: 'Transfer', nominal: 500000, kantong_tujuan: 'sk' });
topup(st, 300000);
eq('topup yang tanggalnya dipindah tidak tertimpa', [sum(st).topupSaldo, st.all('Transaksi').length], [300000, 2]);

// transfer manual
st = baru();
let t = tx(st, { id: 'm', tipe: 'Transfer', nominal: 200000, kantong_tujuan: 'sk' });
eq('transfer manual ke saldo = topup', [t.kategori, t.saldo_khusus, sum(st).pengeluaran], ['kes', 'sk', 200000]);
tx(st, { id: 'm', tipe: 'Transfer', nominal: 200000, kantong_tujuan: 'cc' });
eq('tujuan diganti = bukan topup lagi', sum(st).pengeluaran, 0);
tx(st, { tipe: 'Transfer', nominal: 100000, kantong: 'bca', kantong_tujuan: 'sk' });
eq('topup langsung dari pribadi: pengeluaran RT, bukan pribadi', [sum(st).pengeluaran, sum(st, 'pr').pengeluaran, sum(st, 'all').pengeluaran], [100000, 0, 100000]);
tx(st, { tipe: 'Transfer', nominal: 50000, kantong: 'sk', kantong_tujuan: 'kas' });
eq('tarik balik ke dompet: tidak dihitung', sum(st).pengeluaran, 100000);
eq('tanda dari input diabaikan', tx(st, { nominal: 1, saldo_khusus: 'sk' }).saldo_khusus, '');
lempar('belanja pribadi dari saldo khusus ditolak', () => tx(st, { nominal: 1, buku: 'pr', kategori: 'jajan', kantong: 'sk' }), /hanya untuk belanja Rumah Tangga/);

// catatan lama tidak berubah saat kantong dijadikan / dilepas dari saldo khusus
st = baru(); topup(st); tx(st, { id: 'x', nominal: 100000, kantong: 'sk' });
h(st, 'kantong.save', { id: 'sk', nama: 'Saldo Kesehatan', saldo_kategori: '' });
eq('dilepas: hitungan lama tetap', [sum(st).pengeluaran, sum(st).dariSaldo], [500000, 100000]);
tx(st, { id: 'y', nominal: 70000, kantong: 'sk' });
h(st, 'kantong.save', { id: 'sk', nama: 'Saldo Kesehatan', saldo_kategori: 'kes', topup: 1 });
tx(st, { id: 'y', nominal: 80000, kantong: 'sk' });
eq('diubah nominalnya: tetap seperti saat dicatat', [sum(st).pengeluaran, sum(st).dariSaldo], [580000, 100000]);

// batas
st = baru();
eq('perlu topup', [status(st).perlu, status(st).saran], [true, 500000]);
h(st, 'kantong.save', { id: 'sk', nama: 'S', saldo_sekarang: 4800000 });
eq('field saldo khusus tidak hilang saat simpan biasa', [st.all('Kantong')[2].saldo_kategori, st.all('Kantong')[2].batas], ['kes', 5000000]);
eq('topup terakhir dipaskan', status(st).saran, 200000);
topup(st, 200000);
eq('penuh: berhenti', [status(st).penuh, status(st).perlu], [true, false]);
tx(st, { nominal: 1000000, kantong: 'sk' });
eq('bulan yang sama sudah topup: tidak diingatkan lagi', status(st).perlu, false);
const kk = dbOf(st).Kantong.find((k) => k.id === 'sk');
eq('bulan berikutnya aktif lagi', [C.statusSaldo(kk, saldo(st), []).perlu, C.statusSaldo(kk, saldo(st), []).saran], [true, 500000]);
eq('tanpa batas selalu topup rutin', C.statusSaldo({ ...kk, batas: 0 }, 1e9, []).saran, 500000);

// talangan & reimburse yang diganti dari saldo khusus
st = baru(); topup(st);
tx(st, { id: 'tal', nominal: 150000, kantong: 'bca' });
eq('talangan: dihitung dulu', sum(st).pengeluaran, 650000);
const l = h(st, 'talangan.lunas', { ids: ['tal'], nominal: 150000, kantong: 'sk', kantong_tujuan: 'bca', tanggal: '2026-12-06' }).tx;
eq('diganti dari saldo = tidak dijumlah lagi', [sum(st).pengeluaran, sum(st).dariSaldo, saldo(st)], [500000, 150000, 350000]);
eq('utang lunas', C.computeUtang(dbOf(st)), []);
tx(st, { id: 'tal', nominal: 150000, kantong: 'bca', keterangan: 'ubah' });
eq('diubah: tanda tetap', sum(st).dariSaldo, 150000);
h(st, 'tx.delete', { id: l.id });
eq('pelunasan dihapus = dihitung lagi', [sum(st).pengeluaran, sum(st).dariSaldo], [650000, 0]);
tx(st, { id: 're', nominal: 90000, kantong: 'bca', reimburse: true });
h(st, 'tx.reimburse', { id: 're', bayar: true, kantong: 'bca', dari: 'sk' });
eq('reimburse dari saldo', [sum(st).pengeluaran, sum(st).dariSaldo], [650000, 90000]);
h(st, 'tx.reimburse', { id: 're', bayar: false });
eq('reimburse dibatalkan', [sum(st).pengeluaran, sum(st).dariSaldo], [740000, 0]);
tx(st, { id: 'kantor', nominal: 60000, kantong: 'sk', reimburse: true });
h(st, 'tx.reimburse', { id: 'kantor', bayar: true, kantong: 'sk' });
eq('dari saldo lalu diganti pihak luar', [sum(st).pengeluaran, sum(st).dariSaldo, sum(st).reimburse], [740000, 0, 60000]);

// pengaturan
st = baru();
const simpan = (p) => () => h(st, 'kantong.save', { nama: 'X', jenis: 'Debit', buku: 'rt', topup: 1, ...p });
lempar('satu kategori satu saldo', simpan({ saldo_kategori: 'kes' }), /sudah dipakai/);
lempar('sub-kategori ditolak', simpan({ saldo_kategori: 'obat' }), /kategori pengeluaran utama/);
lempar('kategori tak dikenal ditolak', simpan({ saldo_kategori: 'zz' }), /kategori pengeluaran utama/);
lempar('buku pribadi ditolak', simpan({ saldo_kategori: 'jajan', buku: 'pr' }), /buku bersama/);
lempar('kartu kredit ditolak', simpan({ saldo_kategori: 'dapur', jenis: 'Kredit' }), /kredit/);
lempar('kategori yang dipakai saldo tidak bisa dihapus', () => h(st, 'kategori.delete', { id: 'kes' }), /dipakai saldo khusus/);
h(st, 'kantong.save', { id: 'sk', nama: 'S', saldo_kategori: '' });
tx(st, { tipe: 'Transfer', nominal: 1, kantong: 'bca', kantong_tujuan: 'cc' });

// hapus kantong: hanya yang belum pernah dipakai
(function () {
  const s = baru();
  const kan = (id) => s.all('Kantong').some((k) => k.id === id);
  h(s, 'kantong.save', { id: 'kosong', nama: 'Kosong', buku: 'rt', jenis: 'Debit', saldo_sekarang: 273722 });
  eq('belum dipakai: jumlah catatan 0', h(s, 'bootstrap', {}).pakai.kosong, 0);
  h(s, 'kantong.delete', { id: 'kosong' });
  eq('kantong kosong terhapus', kan('kosong'), false);
  eq('hapus dua kali aman', h(s, 'kantong.delete', { id: 'kosong' }), { id: 'kosong' });
  h(s, 'kantong.save', { id: 'dipakai', nama: 'Dipakai', buku: 'rt', jenis: 'Debit' });
  h(s, 'tx.save', { id: 'hk1', tanggal: '2026-12-10', tipe: 'Transfer', nominal: 1000, buku: 'rt', kantong: 'kas', kantong_tujuan: 'dipakai' });
  eq('tujuan transfer ikut dihitung', h(s, 'bootstrap', {}).pakai.dipakai, 1);
  let pesan = ''; try { h(s, 'kantong.delete', { id: 'dipakai' }); } catch (e) { pesan = e.message; }
  eq('punya catatan: ditolak', [/tidak bisa dihapus/.test(pesan), kan('dipakai')], [true, true]);
  h(s, 'tx.delete', { id: 'hk1' });
  h(s, 'kantong.delete', { id: 'dipakai' });
  eq('catatannya sudah dihapus: boleh', kan('dipakai'), false);
  pesan = ''; try { h(s, 'kantong.delete', { id: 'bca' }, { id: 'lain', nama: 'L', buku: 'x' }); } catch (e) { pesan = e.message; }
  eq('kantong orang lain ditolak', /hanya bisa melihat/.test(pesan), true);
})();

console.log('\n' + lulus + ' cek lulus, ' + gagal + ' gagal.');
process.exit(gagal ? 1 : 0);
