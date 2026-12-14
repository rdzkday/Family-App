/* Agenda — Libur nasional & cuti bersama Indonesia (tanggal merah di Kalender).
   Sumber resmi: SKB 3 Menteri (Menag, Menaker, MenPAN-RB).
   - 2026: SKB No. 1497, 2, 5 Tahun 2025 (19 Sep 2025): 17 libur nasional + 8 cuti bersama.
   - 2027: SKB No. 1205, 3, 2 Tahun 2026 (15 Sep 2026): 18 libur nasional + 8 cuti bersama.
   Dicek silang dengan github.com/guangrei/APIHariLibur_V2 (data Google Calendar). Kalau beda, ikut SKB.
   Tahun baru: tambahkan setelah SKB terbit (biasanya Sep–Okt), lalu jalankan node kantong/tools/test_libur.js.
   Skrip biasa (bukan modul) di browser; di Node diekspor untuk tes. */
'use strict';

// L = libur nasional, C = cuti bersama
var LIBUR_ID = {
  2026: [
    ['01-01', 'L', 'Tahun Baru 2026 Masehi'],
    ['01-16', 'L', 'Isra Mikraj Nabi Muhammad SAW'],
    ['02-16', 'C', 'Tahun Baru Imlek 2577 Kongzili'],
    ['02-17', 'L', 'Tahun Baru Imlek 2577 Kongzili'],
    ['03-18', 'C', 'Hari Suci Nyepi (Tahun Baru Saka 1948)'],
    ['03-19', 'L', 'Hari Suci Nyepi (Tahun Baru Saka 1948)'],
    ['03-20', 'C', 'Idul Fitri 1447 H'],
    ['03-21', 'L', 'Idul Fitri 1447 H'],
    ['03-22', 'L', 'Idul Fitri 1447 H'],
    ['03-23', 'C', 'Idul Fitri 1447 H'],
    ['03-24', 'C', 'Idul Fitri 1447 H'],
    ['04-03', 'L', 'Wafat Yesus Kristus'],
    ['04-05', 'L', 'Kebangkitan Yesus Kristus (Paskah)'],
    ['05-01', 'L', 'Hari Buruh Internasional'],
    ['05-14', 'L', 'Kenaikan Yesus Kristus'],
    ['05-15', 'C', 'Kenaikan Yesus Kristus'],
    ['05-27', 'L', 'Idul Adha 1447 H'],
    ['05-28', 'C', 'Idul Adha 1447 H'],
    ['05-31', 'L', 'Hari Raya Waisak 2570 BE'],
    ['06-01', 'L', 'Hari Lahir Pancasila'],
    ['06-16', 'L', 'Tahun Baru Islam 1448 H'],
    ['08-17', 'L', 'Proklamasi Kemerdekaan RI'],
    ['08-25', 'L', 'Maulid Nabi Muhammad SAW'],
    ['12-24', 'C', 'Kelahiran Yesus Kristus'],
    ['12-25', 'L', 'Kelahiran Yesus Kristus (Natal)']
  ],
  2027: [
    ['01-01', 'L', 'Tahun Baru 2027 Masehi'],
    ['01-05', 'L', 'Isra Mikraj Nabi Muhammad SAW'],
    ['02-05', 'C', 'Tahun Baru Imlek 2578 Kongzili'],
    ['02-06', 'L', 'Tahun Baru Imlek 2578 Kongzili'],
    ['03-08', 'L', 'Hari Suci Nyepi (Tahun Baru Saka 1949)'],
    ['03-09', 'C', 'Idul Fitri 1448 H'],
    ['03-10', 'L', 'Idul Fitri 1448 H'],
    ['03-11', 'L', 'Idul Fitri 1448 H'],
    ['03-12', 'C', 'Idul Fitri 1448 H'],
    ['03-15', 'C', 'Idul Fitri 1448 H'],
    ['03-25', 'C', 'Wafat Yesus Kristus'],
    ['03-26', 'L', 'Wafat Yesus Kristus'],
    ['03-28', 'L', 'Kebangkitan Yesus Kristus (Paskah)'],
    ['05-01', 'L', 'Hari Buruh Internasional'],
    ['05-06', 'L', 'Kenaikan Yesus Kristus'],
    ['05-17', 'L', 'Idul Adha 1448 H'],
    ['05-18', 'C', 'Idul Adha 1448 H'],
    ['05-19', 'C', 'Hari Raya Waisak 2571 BE'],
    ['05-20', 'L', 'Hari Raya Waisak 2571 BE'],
    ['06-01', 'L', 'Hari Lahir Pancasila'],
    ['06-06', 'L', 'Tahun Baru Islam 1449 H'],
    ['08-15', 'L', 'Maulid Nabi Muhammad SAW'],
    ['08-17', 'L', 'Proklamasi Kemerdekaan RI'],
    ['12-24', 'C', 'Kelahiran Yesus Kristus'],
    ['12-25', 'L', 'Kelahiran Yesus Kristus (Natal)'],
    ['12-26', 'L', 'Isra Mikraj Nabi Muhammad SAW']
  ]
};

// { 'YYYY-MM-DD': { jenis: 'libur'|'cuti', nama } } untuk satu bulan 'YYYY-MM'
function liburBulan(b) {
  var out = {}, th = LIBUR_ID[b.slice(0, 4)] || [];
  th.forEach(function (x) {
    var iso = b.slice(0, 4) + '-' + x[0];
    if (iso.slice(0, 7) === b) out[iso] = { jenis: x[1] === 'L' ? 'libur' : 'cuti', nama: x[2] };
  });
  return out;
}
function liburHari(iso) { return liburBulan(iso.slice(0, 7))[iso] || null; }
function liburAdaTahun(th) { return !!LIBUR_ID[th]; }

if (typeof module !== 'undefined') module.exports = { LIBUR_ID: LIBUR_ID, liburBulan: liburBulan, liburHari: liburHari, liburAdaTahun: liburAdaTahun };
