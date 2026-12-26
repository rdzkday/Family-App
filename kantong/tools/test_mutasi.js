/* Tes pembaca e-statement BCA & pencocok mutasi (tanpa browser, data karangan). Jalankan: node kantong/tools/test_mutasi.js */
const M = require('../../public/kantong/mutasi-baca.js'), { halamanBca } = require('./pdf_contoh.js');
let gagal = 0;
const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log((ok ? '✓ ' : '✗ ') + n + (ok ? '' : ' — ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b))); if (!ok) gagal++; };
const kode = (fn) => { try { fn(); return 'lolos'; } catch (e) { return e.kode; } };
const qr = (tgl, nama, sen, asli) => ({ tgl, kiri: ['TRANSAKSI DEBIT'], kanan: [asli ? 'TGL: ' + asli : '', 'QRC014', '00000.00' + nama], sen });
const tx = [
  { tgl: '01/12', kiri: ['KARTU KREDIT/PL'], kanan: ['1234567 0100', 'BCA CARD'], sen: -120000050 },
  { tgl: '01/12', kiri: ['BIAYA ADM'], kanan: [], sen: -1000000 },
  { tgl: '02/12', kiri: ['TARIKAN ATM 02/12'], kanan: [], sen: -10000000 },
  qr('03/12', 'KOPI SENJA', -2500000), qr('03/12', 'KOPI SENJA', -2500000), qr('05/12', 'WARUNG SAR', -1500000, '04/12'),
  { tgl: '06/12', kiri: ['TRSF E-BANKING DB'], kanan: ['0612/FTSCY/WS00001', '50000.00', 'iuran rt', 'SITI CONTOH'], sen: -5000000 },
  { tgl: '07/12', kiri: ['BI-FAST CR'], kanan: ['BIF TRANSFER DR', '542', 'BUDI CONTOH SAN'], sen: 300000000 },
  { tgl: '08/12', kiri: ['TRSF E-BANKING CR'], kanan: ['0812/FTSCY/WS00001', '75000.00', 'ganti makan', 'ANI CONTOH'], sen: 7500000 }
];
const d = { bulan: 'DESEMBER 2025', awal: 500000025, tx };
const r = M.bacaBca(halamanBca({ ...d, perHal: 4 }).concat(halamanBca({ bulan: 'DESEMBER 2025', awal: 0, tx: [], uangKode: 'SGD', ringkas: false })));
eq('rekening, bulan, valas dilewati', [r.rekening, r.bulan, r.valas], ['7890', '2025-12', 1]);
eq('jumlah baris & saldo akhir', [r.baris.length, r.saldoAkhir], [9, 500000025 + tx.reduce((s, x) => s + x.sen, 0)]);
eq('keterangan', r.baris.map((b) => b.ket), ['Bayar kartu kredit', 'Biaya admin bank', 'Tarik tunai ATM', 'Kopi Senja', 'Kopi Senja', 'Warung SAR', 'iuran rt Siti Contoh', 'Dari rekening sendiri', 'ganti makan ANI Contoh']);
eq('macam', r.baris.map((b) => b.macam), ['kartu', '', 'tunai', '', '', '', '', 'sendiri', '']);
eq('tanggal transaksi vs pembukuan', [r.baris[5].tanggal, r.baris[5].buku], ['2025-12-04', '2025-12-05']);
eq('nominal dibulatkan ke rupiah', r.baris[0].nominal, 1200001);
eq('lintas tahun', M.bacaBca(halamanBca({ bulan: 'JANUARI 2026', awal: 9e8, tx: [qr('01/01', 'TOKO', -100000, '31/12')] })).baris[0].tanggal, '2025-12-31');
eq('bulan tanpa transaksi', M.bacaBca(halamanBca({ bulan: 'MARET 2026', awal: 100000, tx: [] })).baris.length, 0);
eq('total tidak sama ditolak', kode(() => M.bacaBca(halamanBca({ ...d, salah: 100 }))), 'total');
eq('ringkasan hilang (halaman kurang) ditolak', kode(() => M.bacaBca(halamanBca({ ...d, perHal: 4 }).slice(0, 2))), 'total');
eq('bukan BCA ditolak', kode(() => M.bacaBca([{ lebar: 595, items: [{ s: 'Faktur', x: 10, y: 700 }] }])), 'format');
eq('dua bulan digabung ditolak', kode(() => M.bacaBca(halamanBca(d).concat(halamanBca({ bulan: 'JANUARI 2026', awal: 1, tx: [] })))), 'ganda');

const B = (tanggal, nominal, ket, arah = -1, buku) => ({ tanggal, buku: buku || tanggal, nominal, ket, arah });
const T = (id, tanggal, delta, teks = '') => ({ id, tanggal, delta, teks });
const st = (b, c) => { const h = M.cocokkan(b, c); return [h.hasil.map((x) => x.status + (x.tx ? ':' + x.tx : '')), h.sisa.map((x) => x.id)]; };
eq('tanggal & nominal sama = cocok', st([B('2025-12-03', 25000, 'Kopi')], [T('a', '2025-12-03', -25000, 'ngopi')]), [['cocok:a'], []]);
eq('dua transaksi kembar, satu catatan = satu tetap baru', st([B('2025-12-03', 25000, 'Kopi'), B('2025-12-03', 25000, 'Kopi')], [T('a', '2025-12-03', -25000)]), [['cocok:a', 'baru'], []]);
eq('selisih 1 hari tanpa kemiripan = ditanya', st([B('2025-12-03', 25000, 'Kopi')], [T('a', '2025-12-04', -25000, 'parkir')]), [['mirip:a'], []]);
eq('selisih 1 hari, keterangan mirip = cocok', st([B('2025-12-03', 25000, 'Kopi Senja')], [T('a', '2025-12-04', -25000, 'kopi')]), [['cocok:a'], []]);
eq('tanggal pembukuan juga dihitung', st([B('2025-12-04', 15000, 'Warung', -1, '2025-12-05')], [T('a', '2025-12-05', -15000)]), [['cocok:a'], []]);
eq('selisih 3 hari = bukan pasangan', st([B('2025-12-03', 25000, 'Kopi')], [T('a', '2025-12-06', -25000, 'kopi')]), [['baru'], ['a']]);
eq('arah beda = bukan pasangan', st([B('2025-12-03', 25000, 'Kopi')], [T('a', '2025-12-03', 25000, 'kopi')]), [['baru'], ['a']]);
eq('nominal beda, keterangan mirip = dicek', st([B('2025-12-03', 25000, 'Kopi Senja')], [T('a', '2025-12-03', -52000, 'kopi')]), [['beda:a'], []]);
eq('tanggal persis menang atas yang berdekatan', st([B('2025-12-03', 25000, 'X'), B('2025-12-04', 25000, 'Y')], [T('a', '2025-12-04', -25000)]), [['baru', 'cocok:a'], []]);
console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
