/* Pembuat PDF contoh untuk tes mutasi bank. Meniru tata letak e-statement BCA & riwayat pocket Jago, SEMUA isinya karangan (tanpa data asli).
   Dipakai test_mutasi.js & test_mutasi_ui.js. */
const uang = (sen) => (sen / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// tx: { tgl:'dd/mm', kiri:[...], kanan:[...], sen, saldo?:true }  (sen negatif = DB)
function halamanBca({ bulan, awal, tx, ringkas, uangKode = 'IDR', rek = '1234567890', perHal = 14, salah = 0 }) {
  const hal = []; let items, y;
  const t = (s, x) => items.push({ s, x, y });
  const kanan = (s, akhir) => items.push({ s, x: akhir - s.length * 4.45, y });
  const kop = () => {
    items = []; hal.push({ lebar: 595, items });
    y = 760; t('REKENING TAHAPAN', 60);
    y = 730; t('BUDI CONTOH SANTOSO', 45); t('NO. REKENING', 320); t(':', 400); t(rek.slice(0, 1) + ' ' + rek.slice(1), 410);
    y = 715; t('JL MAWAR 1', 45); t('PE RIOD E', 320); t(':', 400); t(bulan.replace(/(.{3})/, '$1 '), 410);
    y = 700; t('MATA U ANG', 320); t(':', 400); t(uangKode.slice(0, 2) + ' ' + uangKode.slice(2), 410);
    y = 640; t('TANGGAL', 45); t('KETERANGAN', 150); t('CBG', 308); t('MUTASI', 400); t('SALDO', 535); y = 620;
  };
  kop();
  let jalan = awal, cr = 0, db = 0, nc = 0, nd = 0;
  t(tx.length ? tx[0].tgl.replace(/^\d\d/, '01') : '01/01', 45); t('SALDO AWAL', 89); kanan(uang(awal), 569); y -= 12;
  if (!tx.length) t('TRANSAKSI TIDAK TERSEDIA', 200);
  tx.forEach((x, i) => {
    if (i && i % perHal === 0) { t('Bersambung ke halaman berikut', 400); kop(); }
    jalan += x.sen; if (x.sen < 0) { db -= x.sen; nd++; } else { cr += x.sen; nc++; }
    const akhirHari = !tx[i + 1] || tx[i + 1].tgl !== x.tgl;
    t(x.tgl, 45); kanan(uang(Math.abs(x.sen)), 437); if (x.sen < 0) t('DB', 442); if (akhirHari) kanan(uang(jalan), 569);
    for (let n = 0; n < Math.max(x.kiri.length, x.kanan.length); n++) { if (x.kiri[n]) t(x.kiri[n], 89); if (x.kanan[n]) t(x.kanan[n], 194); y -= 10; }
    y -= 2;
  });
  if (ringkas !== false) {
    [['SALDO AWAL', uang(awal), ''], ['MUTASI CR', uang(cr), nc], ['MUTASI DB', uang(db + salah), nd], ['SALDO AKHIR', uang(jalan), '']].forEach((r) => { y -= 12; t(r[0], 180); t(':', 260); t(r[1], 280); if (r[2] !== '') t(String(r[2]), 380); });
  }
  return hal;
}
const uangJago = (sen, desimal) => { const a = Math.abs(sen), r = Math.floor(a / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return r + (desimal || a % 100 ? ',' + String(a % 100).padStart(2, '0') : ''); };
// tx: { tgl:'01 Dec 2025', sumber:[...], rinci:[...], catatan?, sen }   salah = saldo cetak digeser (sen)
function halamanJago({ dari, sampai, awal, tx, pocket = 'Main Pocket', rek = '100000001234', perHal = 6, salah = 0 }) {
  const hal = []; let items, y, jalan = awal;
  const t = (s, x) => items.push({ s, x, y }), kanan = (s, akhir) => t(s, akhir - s.length * 4.45);
  const kaki = () => { y = 31; t('PT Bank Jago Tbk is licensed and supervised', 103); y = 27; t('www.jago.com', 522); };
  const kop = () => { items = []; hal.push({ lebar: 595, items }); y = 810; t('Pocket Transactions History', 375); y = 648; [['Date & Time', 24], ['Source/Destination', 86], ['Transaction Details', 186], ['Notes', 290], ['Amount', 455], ['Balance', 543]].forEach((x) => t(x[0], x[1])); y = 605; };
  kop();
  const akhir = awal + tx.reduce((s, x) => s + x.sen, 0) + salah;
  y = 754; t('BUDI CONTOH SANTOSO', 20); y = 736; t(pocket + ' ' + rek, 20); y = 706; t('Showing IDR transaction from', 20); t('Latest Balance per ' + sampai, 452); y = 692; t(dari + ' - ' + sampai, 20); t('IDR ' + uangJago(akhir, true), 492);
  y = 625; t(dari.slice(3), 24); y = 605;
  tx.forEach((x, i) => {
    if (i && i % perHal === 0) { kaki(); kop(); }
    jalan += x.sen;
    if (x.catatan) { y += 0.4; t(x.catatan, 290); y -= 0.4; }
    t(x.tgl, 24); kanan((x.sen < 0 ? '-' : '+') + uangJago(x.sen, x.desimal), 485); kanan(uangJago(jalan, true), 571);
    for (let n = 0; n < Math.max(x.sumber.length, x.rinci.length, 2); n++) { if (n === 1) t('10:0' + (i % 10), 24); if (x.sumber[n]) t(x.sumber[n], 86); if (x.rinci[n]) t(x.rinci[n], 186); y -= 12; }
    y -= 6;
  });
  y -= 60; t('Disclaimer', 20); y -= 20; t('This document is your list of Jago Transaction History', 20); kaki();
  return hal;
}
function pdf(halaman) {
  const obj = [], kids = halaman.map((_, i) => (4 + i * 2) + ' 0 R').join(' ');
  obj.push('<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${kids}] /Count ${halaman.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  halaman.forEach((h, i) => {
    const isi = 'BT /F1 8 Tf\n' + h.items.map((x) => `1 0 0 1 ${x.x.toFixed(2)} ${x.y.toFixed(2)} Tm (${x.s.replace(/[\\()]/g, '\\$&')}) Tj`).join('\n') + '\nET';
    obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`);
  });
  let out = '%PDF-1.4\n'; const pos = [];
  obj.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n` + pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
module.exports = { halamanBca, halamanJago, pdf };
