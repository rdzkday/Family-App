/*
 * Tes data Libur nasional & cuti bersama (public/agenda/libur.js) sesuai SKB 3 Menteri.
 * Jalankan: node kantong/tools/test_libur.js
 */
var path = require('path');
var L = require(path.join(__dirname, '..', '..', 'public', 'agenda', 'libur.js'));
var lulus = 0, gagal = 0;
function eq(nama, dapat, harap) {
  if (JSON.stringify(dapat) === JSON.stringify(harap)) { lulus++; return; }
  gagal++; console.log('GAGAL: ' + nama + ' -> dapat ' + JSON.stringify(dapat) + ', harap ' + JSON.stringify(harap));
}
function hitung(th, j) { return L.LIBUR_ID[th].filter(function (x) { return x[1] === j; }).length; }

// jumlah sesuai SKB
eq('2026: 17 libur nasional (SKB 1497/2/5 Th 2025)', hitung(2026, 'L'), 17);
eq('2026: 8 cuti bersama', hitung(2026, 'C'), 8);
eq('2027: 18 libur nasional (SKB 1205/3/2 Th 2026)', hitung(2027, 'L'), 18);
eq('2027: 8 cuti bersama', hitung(2027, 'C'), 8);

// format & tanggal valid, urut, tanpa duplikat
Object.keys(L.LIBUR_ID).forEach(function (th) {
  var prev = '';
  L.LIBUR_ID[th].forEach(function (x) {
    var iso = th + '-' + x[0], d = new Date(iso + 'T00:00:00Z');
    eq(iso + ' tanggal valid', !isNaN(d) && d.toISOString().slice(0, 10) === iso, true);
    eq(iso + ' jenis L/C', x[1] === 'L' || x[1] === 'C', true);
    eq(iso + ' ada nama', typeof x[2] === 'string' && x[2].length > 3, true);
    eq(iso + ' urut & unik', x[0] > prev, true);
    prev = x[0];
  });
});

// tanggal tetap & contoh dari SKB
eq('17 Agustus 2026', L.liburHari('2026-08-17'), { jenis: 'libur', nama: 'Proklamasi Kemerdekaan RI' });
eq('Idul Fitri 2026: 21 Mar', L.liburHari('2026-03-21').jenis, 'libur');
eq('cuti bersama Natal 2026', L.liburHari('2026-12-24').jenis, 'cuti');
eq('Imlek 2027 libur 6 Feb, cuti 5 Feb', [L.liburHari('2027-02-06').jenis, L.liburHari('2027-02-05').jenis], ['libur', 'cuti']);
eq('Idul Fitri 2027: 10-11 Mar libur', [L.liburHari('2027-03-10').jenis, L.liburHari('2027-03-11').jenis], ['libur', 'libur']);
eq('Idul Fitri 2027: cuti 9, 12, 15 Mar', ['09', '12', '15'].map(function (d) { return L.liburHari('2027-03-' + d).jenis; }), ['cuti', 'cuti', 'cuti']);
eq('Isra Mikraj dua kali di 2027', ['2027-01-05', '2027-12-26'].map(function (d) { return L.liburHari(d).nama; }), ['Isra Mikraj Nabi Muhammad SAW', 'Isra Mikraj Nabi Muhammad SAW']);
eq('hari biasa bukan libur', L.liburHari('2026-12-14'), null);
eq('tahun tanpa data: kosong', L.liburBulan('2030-01'), {});
eq('liburBulan Maret 2026: 7 tanggal', Object.keys(L.liburBulan('2026-03')).length, 7);
eq('liburBulan hanya bulan itu', Object.keys(L.liburBulan('2026-02')), ['2026-02-16', '2026-02-17']);
eq('liburAdaTahun', [L.liburAdaTahun('2027'), L.liburAdaTahun('2031')], [true, false]);

console.log('Libur nasional: ' + lulus + ' lulus, ' + gagal + ' gagal');
process.exit(gagal ? 1 : 0);
