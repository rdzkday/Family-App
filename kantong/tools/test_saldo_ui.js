/*
 * Tes layar saldo khusus di mode demo (HP): pengingat topup, konfirmasi, belanja, saldo baru.
 * Jalankan: node kantong/tools/test_saldo_ui.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PUBLIC = path.join(__dirname, '..', '..', 'public'), FOTO = process.env.FOTO || '';
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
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
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), galat = [];
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('dialog', (d) => d.accept());
  const foto = async (n) => { if (FOTO) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(FOTO, n + '.png') }); } };
  const jeda = () => p.waitForTimeout(700);
  const S = (fn, x) => p.evaluate(fn, x);
  const ringkas = () => S(() => { const m = S.months[thisMonth()], r = C.summarize(db(), m.transaksi, m.budget, 'rt'); return { keluar: r.pengeluaran, topup: r.topupSaldo, dari: r.dariSaldo, saldo: S.boot.saldo['sk-kesehatan'], kas: S.boot.saldo['kas-rt'] }; });
  await p.goto(A + '/');
  await p.evaluate(() => { localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })); localStorage.setItem('k_onboard', '1'); });
  await p.goto(A + '/kantong/'); await p.waitForSelector('[data-sk-topup]');
  // pengenalan fitur (sekali per HP) ditutup dulu kalau muncul
  await p.evaluate(() => { document.querySelectorAll('.ob, .onb, #onboarding').forEach((e) => e.remove()); });
  const ingat = await p.textContent('#home-topup');
  cek('pengingat: 3 saldo, Fashion yang penuh tidak ikut', /3 saldo/.test(ingat) && ingat.includes('Rp 2.000.000'), ingat);
  cek('4 saldo tampil', await p.locator('#home-saldo [data-sk]').count() === 4);
  cek('Fashion: penuh', /Penuh/.test(await p.textContent('[data-sk="sk-fashion"]')));
  await foto('1-catat'); await p.locator('#home-saldo').scrollIntoViewIfNeeded(); await foto('2-daftar');

  const awal = await ringkas();
  await p.click('[data-sk-topup]'); await p.waitForSelector('#tp-save');
  await p.fill('[data-tn="1"]', '9000000'); await p.click('#tp-save');
  cek('lewat batas ditolak', /melewati batas/.test(await p.textContent('#tp-err')));
  await p.fill('[data-tn="1"]', '500000'); await foto('3-topup');
  await p.click('#tp-save'); await jeda();
  const t1 = await ringkas();
  cek('topup dihitung pengeluaran & pindah dari dompet', t1.keluar - awal.keluar === 2000000 && awal.kas - t1.kas === 2000000 && t1.saldo - awal.saldo === 500000, [awal, t1]);
  cek('pengingat hilang', (await p.textContent('#home-topup')) === '');

  // belanja: pilih kategori Kesehatan -> otomatis dibayar dari Saldo Kesehatan
  await p.click('[data-fbuku="rt"]'); await p.fill('#f-amt', '300000'); await p.click('#f-kat');
  await p.fill('#kp-q', 'Kesehatan'); await p.click('.kp-list [data-k]'); await p.waitForTimeout(400);
  cek('kantong otomatis Saldo Kesehatan', (await p.getAttribute('[data-wal="sk-kesehatan"]', 'aria-pressed')) === 'true');
  cek('petunjuk tampil', /Hanya mengurangi Saldo Kesehatan/.test(await p.textContent('#f-hint')));
  await p.locator('#f-hint').scrollIntoViewIfNeeded(); await foto('4-belanja');
  await p.fill('#f-ket', 'Berobat'); await p.click('#f-save'); await jeda();
  const t2 = await ringkas();
  cek('belanja hanya mengurangi saldo, total tetap', t2.keluar === t1.keluar && t2.dari - t1.dari === 300000 && t1.saldo - t2.saldo === 300000 && t2.kas === t1.kas, [t1, t2]);
  cek('form kembali ke kantong biasa', !(await p.locator('[data-wal^="sk-"][aria-pressed="true"]').count()));

  // mengetik keterangan tidak kehilangan fokus walau kantong berganti otomatis
  await p.click('#f-ket'); await p.keyboard.type('Berobat', { delay: 15 });
  cek('fokus tetap di keterangan', await p.inputValue('#f-ket') === 'Berobat' && await S(() => document.activeElement.id === 'f-ket'));
  cek('tebakan kategori ikut memilih saldo', (await p.getAttribute('[data-wal="sk-kesehatan"]', 'aria-pressed')) === 'true');

  await p.click('[data-sk="sk-kesehatan"]'); await p.waitForSelector('#sk-belanja');
  cek('rincian: riwayat & total bulan ini', /Berobat/.test(await p.textContent('.sheet-b')) && /Topup bulan ini/.test(await p.textContent('.sheet-b')));
  await foto('5-rincian');
  cek('tambah saldo tidak ada di halaman Kantong', !(await p.locator('[data-sk-add]').count()));
  await p.click('#sk-atur'); await p.waitForSelector('[data-ask="sk-kesehatan"]');   // pindah ke Pengaturan, bagian Saldo khusus terbuka
  await p.click('[data-ask="sk-kesehatan"]'); await p.waitForSelector('#sa-save'); await p.waitForTimeout(400); await foto('6-atur');
  await p.fill('#sa-batas', '6000000'); await p.click('#sa-save'); await jeda();
  cek('batas tersimpan, saldo tidak berubah', await S(() => { const k = C.byId(db().Kantong)['sk-kesehatan']; return k.batas === 6000000 && k.topup === 500000; }) && (await S(() => S.boot.saldo['sk-kesehatan'])) === t2.saldo);
  await p.click('[data-addsk]'); await p.waitForSelector('#sa-save');
  await p.selectOption('#sa-kat', { label: 'Hiburan' });
  cek('nama otomatis', await p.inputValue('#sa-nama') === 'Saldo Hiburan');
  await p.fill('#sa-topup', '200000'); await p.click('#sa-save'); await jeda();
  cek('saldo baru dibuat', await p.locator('[data-ask]').count() === 5);

  await p.goto(A + '/kantong/#ringkasan'); await p.waitForSelector('#rk'); await p.click('[data-buku="rt"]'); await p.waitForSelector('#rk-saldo [data-sk]');
  cek('Ringkasan: dipakai dari saldo', /Dipakai dari saldo khusus/.test(await p.textContent('#rk')));
  await foto('7-ringkasan');
  await p.locator('[data-cat]', { hasText: 'Kesehatan' }).first().click(); await p.waitForSelector('#cd .tx');
  cek('rincian kategori: topup dihitung, belanja diberi label', /Topup saldo/.test(await p.textContent('#cd')) && /Dari Saldo Kesehatan/.test(await p.textContent('#cd')));
  await foto('8-kategori');
  await p.goto(A + '/'); await p.waitForSelector('#br-kantong .br-big');
  cek('Beranda: saldo khusus terpisah', /Belum termasuk saldo khusus/.test(await p.textContent('#br-kantong')));
  await foto('9-beranda');
  for (const u of ['/pengaturan/#kantong', '/agenda/']) { await p.goto(A + u); await jeda(); }
  if (FOTO) {
    await S(() => localStorage.setItem('k_theme', '"light"'));
    await p.goto(A + '/kantong/'); await p.waitForSelector('#home-saldo [data-sk]'); await p.locator('#home-saldo').scrollIntoViewIfNeeded(); await foto('10-terang');
    await p.setViewportSize({ width: 1280, height: 900 }); await foto('11-desktop');
  }
  for (const [w, u] of [[320, '/kantong/'], [390, '/kantong/#ringkasan']]) {
    await p.setViewportSize({ width: w, height: 700 }); await p.goto(A + u); await jeda();
    cek(w + 'px ' + u + ': tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  }
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
