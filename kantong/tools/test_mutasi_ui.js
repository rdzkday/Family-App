/*
 * Tes layar mutasi bank di mode demo (HP): unggah PDF, cocokkan, kategori wajib, simpan, unggah ulang tidak dobel.
 * PDF dibuat saat tes dari data demo + karangan. Jalankan: node kantong/tools/test_mutasi_ui.js   FOTO=folder untuk screenshot.
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright'), { halamanBca, halamanJago, pdf } = require('./pdf_contoh.js');
const PUBLIC = path.join(__dirname, '..', '..', 'public'), FOTO = process.env.FOTO || '';
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const BLN = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
let gagal = 0;
function cek(nama, ok, info) { console.log((ok ? '✓ ' : '✗ ') + nama + (ok ? '' : ' — ' + JSON.stringify(info))); if (!ok) gagal++; }
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(PUBLIC, p);
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const A = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), galat = [], muat = [];
  p.on('pageerror', (e) => galat.push(e.message)); p.on('dialog', (d) => d.accept()); p.on('request', (r) => muat.push(r.url()));
  const foto = async (n, full) => { if (FOTO) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(FOTO, n + '.png'), fullPage: !!full }); } };
  const S = (fn, x) => p.evaluate(fn, x), teks = (s) => p.textContent(s);
  const unggah = (isi, nama) => p.setInputFiles('#mt-file', { name: nama || 'mutasi.pdf', mimeType: 'application/pdf', buffer: isi });
  await p.goto(A + '/');
  await S(() => { localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })); localStorage.setItem('k_onboard', '1'); });
  await p.goto(A + '/kantong/'); await p.waitForSelector('[data-mutasi]');
  await S(() => { document.querySelectorAll('.ob, .onb, #onboarding').forEach((e) => e.remove()); });
  await p.locator('[data-mutasi]').scrollIntoViewIfNeeded(); await foto('1-pintu');
  cek('pdf.js tidak dimuat sebelum dipakai', !muat.some((u) => /pdf\.(worker\.)?min/.test(u)));

  // catatan demo bulan lalu di rekening BCA -> dasar mutasi
  const app = await S(async () => {
    const bl = shiftMonth(thisMonth(), -1); await rpc('month', { bulan: bl }).then((m) => { S.months[bl] = m; });
    const akhir = C.addDays(thisMonth() + '-01', -1), efek = (t) => C.txEffects(t).reduce((s, e) => s + (e[0] === 'rek-riki' ? e[1] : 0), 0);
    const ini = await rpc('month', { bulan: thisMonth() });
    return { bl, akhir, saldo: S.boot.saldo['rek-riki'] - ini.transaksi.reduce((s, t) => s + efek(t), 0), tx: S.months[bl].transaksi.map((t) => ({ id: t.id, tgl: t.tanggal, n: efek(t), ket: t.keterangan })).filter((t) => t.n).sort((a, z) => a.tgl.localeCompare(z.tgl)) };
  });
  const dm = (iso) => iso.slice(8) + '/' + iso.slice(5, 7), mm = app.bl.slice(5);
  const hilang = app.tx[app.tx.length - 1];   // ada di app, tidak di bank
  let mut = app.tx.slice(0, -1).map((t) => ({ tgl: dm(t.tgl), kiri: ['TRANSAKSI DEBIT'], kanan: ['QRC014', '00000.00' + (t.ket || 'X').replace(/[^\x20-\x7e]/g, '')], sen: t.n * 100 }));
  const baru = [
    { tgl: '09/' + mm, kiri: ['TRANSAKSI DEBIT'], kanan: ['QRC014', '00000.00KOPI CONTOH'], sen: -2300000 },
    { tgl: '09/' + mm, kiri: ['TRANSAKSI DEBIT'], kanan: ['QRC014', '00000.00KOPI CONTOH'], sen: -2300000 },
    { tgl: '11/' + mm, kiri: ['TARIKAN ATM 11/' + mm], kanan: [], sen: -33300000 },
    { tgl: '12/' + mm, kiri: ['BI-FAST CR'], kanan: ['BIF TRANSFER DR', '542', 'BUDI CONTOH SAN'], sen: 44400000 },
    { tgl: '13/' + mm, kiri: ['BIAYA ADM'], kanan: [], sen: -1000000 }];
  mut = mut.concat(baru).sort((a, z) => a.tgl.localeCompare(z.tgl));
  const total = mut.reduce((s, x) => s + x.sen, 0);
  const isi = { bulan: BLN[+mm - 1] + ' ' + app.bl.slice(0, 4), awal: 0, tx: mut };
  // saldo akhir bank = saldo app + yang belum dicatat - yang tidak ada di bank
  isi.awal = (app.saldo - hilang.n) * 100 + baru.reduce((s, x) => s + x.sen, 0) - total;
  const file = pdf(halamanBca(isi).concat(halamanBca({ bulan: isi.bulan, awal: 0, tx: [], uangKode: 'SGD', ringkas: false })));

  await p.click('[data-mutasi]'); await p.waitForSelector('.mt-file'); await foto('2-unggah');
  await unggah(Buffer.from('bukan pdf')); await p.waitForSelector('.err'); cek('bukan PDF: pesan jelas', /bukan PDF/.test(await teks('.err')), await teks('.err'));
  await unggah(pdf(halamanBca({ ...isi, salah: 500 }))); await p.waitForFunction(() => /total di PDF/.test((document.querySelector('.err') || {}).textContent || ''));
  cek('total tidak cocok: ditolak', true); await foto('3-galat');
  await unggah(pdf([{ lebar: 595, items: [{ s: 'Saldo Awal', x: 20, y: 700 }, { s: 'BUDI CONTOH 1234567890', x: 90, y: 700 }] }])); await p.waitForFunction(() => /belum dikenali/.test((document.querySelector('.err') || {}).textContent || ''));
  const ct = await p.inputValue('#mt-contoh'); cek('bank lain: contoh format tersamar', /Saldo Awal/.test(ct) && !/BUDI|12345/.test(ct), ct); await foto('3b-contoh', true);
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await p.click('#mt-salin'); await p.waitForTimeout(200);
  cek('contoh format tersalin', await S(() => navigator.clipboard.readText()) === ct);
  await S(() => { window.KANTONG_ENV = 'production'; }); await unggah(pdf([{ lebar: 595, items: [{ s: 'Faktur', x: 20, y: 700 }] }])); await p.waitForFunction(() => MT.tahap === 'awal' && MT.err);
  cek('production: tanpa contoh format', await p.locator('#mt-contoh').count() === 0); await S(() => { window.KANTONG_ENV = 'staging'; });
  await unggah(file); await p.waitForSelector('.mt-saldo');
  cek('kantong BCA tertebak', await p.getAttribute('[data-mtw="rek-riki"]', 'aria-pressed') === 'true');
  const h1 = await S(() => { const h = mtHitung(); return { baru: h.baru.length, cocok: h.cocok.length, cek: h.cek.length, sisa: h.sisa.map((x) => x.id), selisih: h.selisih, saran: h.saran.length }; });
  cek('5 belum dicatat, sisanya cocok', h1.baru === 5 && h1.cocok === mut.length - 5 && !h1.cek, h1);
  cek('yang tidak ada di bank tampil', h1.sisa.length === 1 && h1.sisa[0] === hilang.id, h1.sisa);
  cek('selisih saldo sesuai', h1.selisih === -(baru.reduce((s, x) => s + x.sen, 0) / 100 - hilang.n), h1.selisih);
  cek('belum ada kategori: simpan mati', await p.isDisabled('#mt-simpan'), await teks('#mt-simpan'));
  await foto('4-hasil', true); await foto('4b-layar');

  const br = (t) => p.locator('.mt-row', { hasText: t });
  await br('Kopi Contoh').first().locator('[data-mtk]').click(); await p.waitForSelector('.kp-list'); await p.locator('.kp-row', { hasText: 'Makan/jajan' }).first().click(); await p.waitForTimeout(400);
  cek('baris kembar dapat saran, belum ikut simpan', /Simpan 1 transaksi/.test(await teks('#mt-simpan')) && await br('Kopi Contoh').locator('[data-mtok]').count() === 1, await teks('#mt-simpan'));
  await foto('5-saran');
  await p.click('#mt-saran'); cek('terima saran', /Simpan 3 transaksi/.test(await teks('#mt-simpan')), await teks('#mt-simpan'));   // kopi x2 + tarik tunai ke Cash
  await br('Dari rekening sendiri').locator('[data-mt]').click(); await p.waitForSelector('#mt-selesai'); await foto('6-rincian');
  await p.click('.seg [data-tipe="Pemasukan"]'); await p.click('#mt-selesai'); await p.waitForTimeout(400);
  await br('Dari rekening sendiri').locator('[data-mtk]').click(); await p.waitForSelector('.kp-list'); await p.locator('.kp-row').first().click(); await p.waitForTimeout(400);
  await br('Biaya admin').locator('[data-mt]').click(); await p.click('#mt-lewat'); await p.waitForTimeout(400);
  cek('dilewati pindah kelompok', await p.locator('[data-mtl="lewat"]').count() === 1);
  const n0 = await S(() => mtSemuaTx().length);
  await p.click('#mt-simpan'); await p.waitForFunction(() => !MT.sibuk && mtHitung().baru.length === 0);
  const n1 = await S(() => ({ n: mtSemuaTx().length, h: mtHitung() }));
  cek('4 transaksi tersimpan', n1.n === n0 + 4, [n0, n1.n]);
  cek('tersimpan = cocok', n1.h.cocok.length === mut.length - 1 && n1.h.lewat.length === 1, [n1.h.cocok.length, n1.h.lewat.length]);
  cek('tarik tunai jadi transfer ke Cash', await S(() => mtSemuaTx().some((t) => t.tipe === 'Transfer' && t.nominal === 333000 && t.kantong === 'rek-riki' && t.kantong_tujuan === 'cash-riki')));
  await foto('7-selesai', true);

  await p.reload(); await p.waitForSelector('[data-mutasi]'); await p.click('[data-mutasi]'); await p.waitForSelector('.mt-file'); await unggah(file, 'lagi.pdf'); await p.waitForSelector('.mt-saldo');
  cek('unggah ulang: tidak ada yang dobel', await S(() => mtHitung().baru.length) === 1, await teks('#mt'));   // hanya biaya admin yang tadi dilewati
  await p.click('[data-mtl="cocok"] summary'); await p.waitForTimeout(200); await foto('8-ulang');

  // selisih 1 hari -> user memutuskan
  await S(() => { const t = MT.data.baris[0]; t.tanggal = t.buku = C.addDays(t.tanggal, 1); t.ket = MT.baris[0].ket = 'Zzzz'; MutasiView.gambar(); });
  if (await p.locator('.mt-cek').count()) {
    await foto('9-cek', true);
    const s0 = await S(() => mtHitung().cocok.length); await p.locator('[data-mtsama]').first().click();
    cek('ditandai sama -> cocok', await S(() => mtHitung().cocok.length) === s0 + 1);
  } else cek('selisih tanggal perlu dicek', false);

  // saldo awal kantong diisi di tengah bulan: transaksi sebelum itu tidak ikut disimpan kecuali diminta
  const lama = await S(() => { const k = C.byId(db().Kantong)['rek-riki']; k.per_tanggal = MT.data.bulan + '-12'; MT.baris.forEach((r) => { r.lewati = false; }); MT.data.baris.push({ no: 99, tanggal: MT.data.bulan + '-10', buku: MT.data.bulan + '-10', arah: -1, sen: 7700, nominal: 77, jalan: 0, ket: 'Lama', macam: '' }); MT.baris.push(Object.assign({}, MT.baris[0], { id: uid(), ket: 'Lama', kategori: '', saran: false })); MutasiView.gambar(); const h = mtHitung(); return [h.lama.length, h.baru.length]; });
  cek('sebelum saldo awal: dipisah', lama[0] === 1 && lama[1] === 1, lama);
  await p.click('[data-mtl="lama"] summary'); await foto('9b-lama', true);
  await p.click('#mt-lama'); cek('catat juga: masuk daftar', await S(() => mtHitung().baru.length) === 2);

  // Jago: dikenali sendiri, pocket & rekening tujuan disarankan, bulan berjalan tidak menuduh catatan setelah PDF dibuat
  await p.click('#mt-lain'); await p.waitForSelector('.mt-file');
  await S(() => { const k = db().Kantong, a = C.byId(k)['rek-riki']; k.push(Object.assign({}, a, { id: 'jago-1', nama: 'Jago', per_tanggal: '' }), Object.assign({}, a, { id: 'jago-2', nama: 'Jago Belanja Harian', per_tanggal: '' })); window.mtMuatCatatan = () => Promise.resolve(); });
  const M3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], tj = (n) => n + ' ' + M3[+mm - 1] + ' ' + app.bl.slice(0, 4);
  await unggah(pdf(halamanJago({ dari: tj('01'), sampai: tj(app.akhir.slice(8)), awal: 100000000, tx: [
    { tgl: tj('02'), sumber: ['Belanja Harian', 'Movement between Pockets'], rinci: ['Pocket Money In', 'ID# 1-A'], sen: -20000000 },
    { tgl: tj('03'), sumber: ['BUDI CONTOH', 'SANTOSO', 'BCA 1234567890'], rinci: ['Outgoing Transfer', 'ID# 1-B'], catatan: 'wifi', sen: -41230000 },
    { tgl: tj('04'), sumber: ['kopisenja.com/', 'GoPay', '9360000000000000001'], rinci: ['QRIS Payment', 'ID# 1-C'], sen: -1850000 }] })), 'jago.pdf');
  await p.waitForSelector('.mt-kantong');
  cek('Jago: judul memuat nama pocket', /Jago Main Pocket •••• 1234/.test(await teks('#view')), await teks('#view'));
  await p.click('[data-mtw="jago-1"]');
  const jg = await S(() => MT.baris.map((r) => [r.tipe, r.lawan, r.saran]));
  cek('Jago: pocket & rekening BCA jadi saran, belum tersimpan', JSON.stringify(jg.slice(0, 2)) === '[["Transfer","jago-2",true],["Transfer","rek-riki",true]]' && jg[2][0] === 'Pengeluaran', jg);
  await foto('12-jago', true);

  if (FOTO) {
    await S(() => { localStorage.setItem('k_theme', '"light"'); applyTheme && setTheme('light'); MT.baris.forEach((r) => { r.lewati = false; }); MutasiView.gambar(); });
    await foto('10-terang', true); await p.setViewportSize({ width: 1280, height: 900 }); await foto('11-desktop');
  }
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(200);
  cek('320px tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await p.click('[data-mtback]'); await p.waitForSelector('#entry'); cek('kembali ke Catat', true);
  cek('isi PDF tidak disimpan di HP', await S(() => !Object.values(localStorage).some((v) => /1234567890|BUDI/.test(v))));
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
