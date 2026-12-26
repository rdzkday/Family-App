/* Tes pembaca e-statement BCA, riwayat Jago & pencocok mutasi (tanpa browser, data karangan). Jalankan: node kantong/tools/test_mutasi.js */
const M = require('../../public/kantong/mutasi-baca.js'), { halamanBca, halamanJago } = require('./pdf_contoh.js');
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

// ---------- Jago ----------
const J = { dari: '01 Dec 2025', sampai: '31 Dec 2025', awal: 100000042, tx: [
  { tgl: '01 Dec 2025', sumber: ['Belanja Harian', 'Movement between Pockets'], rinci: ['Pocket Money Out', 'ID# 251201-AAAA-BBBBBB'], sen: 45000000 },
  { tgl: '02 Dec 2025', sumber: ['SITI CONTOH', 'Bank SMBC Indonesia', '90000000001'], rinci: ['Outgoing Transfer', 'ID# 251202JAGB0000001', '4'], catatan: 'iuran rt', sen: -5000000 },
  { tgl: '03 Dec 2025', sumber: ['BUDI CONTOH', 'SANTOSO', 'BCA 1234567890'], rinci: ['Outgoing Transfer', 'ID# 251203JAGB000002', '68'], catatan: 'wifi', sen: -41230000 },
  { tgl: '04 Dec 2025', sumber: ['Term Deposit', '300000000002'], rinci: ['Principal Placement', 'ID# 251204-CCCC-DDDDDD'], sen: -15000000 },
  { tgl: '05 Dec 2025', sumber: ['kopisenja.com/', 'GoPay', '9360000000000000001'], rinci: ['QRIS Payment', 'ID# 251205-EEEE-FFFFFF'], sen: -1850000 },
  { tgl: '06 Dec 2025', sumber: ['BUDI CONTOH', 'SANT', 'Mandiri 1670000004321'], rinci: ['Incoming Transfer', 'ID# 251206-GGGG-HHHHHH'], sen: 1234567800, desimal: true },
  { tgl: '07 Dec 2025', sumber: ['liburan', 'Movement between pockets'], rinci: ['Movement between', 'pockets', 'ID# 251207-IIII-JJJJJJ'], sen: -90000000 },
  { tgl: '08 Dec 2025', sumber: ['PT CONTOH JAYA', 'DBS 3300000001'], rinci: ['Incoming Transfer', 'ID# 251208-KKKK-LLLLLL'], catatan: '-', sen: 65000000, desimal: true }] };
const j = M.baca(halamanJago(J), '2025-12-20');
eq('Jago dikenali sendiri', [j.bank, j.pocket, j.rekening, j.bulan, j.baris.length], ['JAGO', 'Main Pocket', '1234', '2025-12', 8]);
eq('Jago: saldo awal & akhir', [j.saldoAwal, j.saldoAkhir], [J.awal, J.awal + J.tx.reduce((s, x) => s + x.sen, 0)]);
eq('Jago: lengkap sampai tanggal PDF dibuat', [j.mulai, j.sampai, M.baca(halamanJago(J)).sampai, M.baca(halamanJago(J), '2026-01-05').sampai], ['2025-12-01', '2025-12-20', '2025-12-31', '2025-12-31']);
eq('Jago: keterangan', j.baris.map((b) => b.ket), ['Dari pocket Belanja Harian', 'iuran rt Siti Contoh', 'wifi', 'Penempatan deposito', 'kopisenja.com/', 'Dari rekening sendiri', 'Ke pocket liburan', 'PT Contoh Jaya']);
eq('Jago: pindah uang sendiri', j.baris.map((b) => b.macam ? 1 : 0), [1, 0, 1, 1, 0, 1, 1, 0]);
eq('Jago: rekening / pocket lawan', [j.baris[0].lawan, j.baris[2].lawan, j.baris[5].lawan], [{ nama: 'Belanja Harian' }, { bank: 'BCA', rekening: '7890' }, { bank: 'MANDIRI', rekening: '4321' }]);
eq('Jago: bulan tanpa transaksi', M.baca(halamanJago({ ...J, tx: [] })).saldoAkhir, J.awal);
eq('Jago: saldo akhir beda ditolak', kode(() => M.baca(halamanJago({ ...J, salah: 100 }))), 'total');
eq('Jago: baris hilang (difilter) ditolak', kode(() => { const h = halamanJago(J); h[0].items = h[0].items.filter((i) => !(i.y < 580 && i.y > 550)); return M.baca(h); }) !== 'lolos', true);
eq('Jago: halaman kurang ditolak', kode(() => M.baca(halamanJago(J).slice(0, 1))), 'total');
eq('Jago: lebih dari satu bulan ditolak', kode(() => M.baca(halamanJago({ ...J, dari: '15 Nov 2025' }))), 'ganda');
eq('BCA tetap dikenali lewat pintu yang sama', M.baca(halamanBca(d)).bank, 'BCA');
eq('PDF lain ditolak', kode(() => M.baca([{ lebar: 595, items: [{ s: 'Faktur', x: 10, y: 700 }] }])), 'format');

// ---------- contoh format yang disamarkan ----------
const sm = M.samarkan([{ lebar: 595, items: [{ s: 'Saldo Awal', x: 20, y: 700 }, { s: 'BUDI Çontoh 0812', x: 90.4, y: 700 }, { s: 'PERI', x: 20, y: 680 }, { s: 'ODE', x: 40, y: 680 }, { s: '01 Des 2025', x: 60, y: 680 }, { s: '-1.234,56', x: 200, y: 680 }] }]);
eq('contoh: istilah bank tetap, nama & angka disamarkan', sm, '#1/1 lebar 595\n700.0 20:Saldo Awal | 90:XXXX Xxxxxx 9999\n680.0 20:PERI | 40:ODE | 60:99 Des 9999 | 200:-9.999,99');
eq('contoh: tidak ada data asli yang lolos', /BUDI|SANTOSO|SITI|kopi|[0-8]/i.test(M.samarkan(halamanJago(J)).replace(/^#.*$/gm, '').replace(/^[\d.]+ /gm, '').replace(/(^|\| )\d+:/gm, '')), false);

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
