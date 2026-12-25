/*
 * Tes layar kategori bersama di mode demo (HP): Pakai kategori pasangan, laporan dibagi per dompet.
 * Jalankan: node kantong/tools/test_kategori_bersama_ui.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('dialog', (d) => d.accept());
  const foto = async (n) => { if (FOTO) { await p.waitForTimeout(350); await p.screenshot({ path: path.join(FOTO, n + '.png') }); } };
  const jeda = () => p.waitForTimeout(700);
  const S = (fn, x) => p.evaluate(fn, x);
  const T = async (sel) => (await p.textContent(sel)).replace(/\s+/g, ' ');
  await p.goto(A + '/');
  await p.evaluate(() => { localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })); localStorage.setItem('k_onboard', '1'); });
  const list = '#ak-kategori ', baris = (n) => p.locator(list + '.ak-row', { hasText: n });
  await S(() => localStorage.setItem('k_theme', '"dark"'));
  await p.goto(A + '/pengaturan/#kantong'); await p.waitForSelector('[data-lipat="kategori"]'); await p.click('[data-lipat="kategori"]'); await p.waitForSelector(list + '[data-c]'); await jeda();
  cek('nama sama = satu baris dengan semua dompetnya', await baris('Makan/jajan').count() === 1 && /Riki.*Febie/.test(await baris('Makan/jajan').textContent()), await baris('Makan/jajan').allTextContents());
  await baris('Makan/jajan').locator('[data-c]').click(); await p.waitForSelector('[data-ck]'); await foto('1-pilih');
  cek('kembar lama: pilih punya siapa', await p.locator('[data-ck]').count() === 2); await p.click('.sheet.show [data-close]'); await jeda();
  const n0 = await S(() => S.boot.kategori.length);
  await jeda(); await baris('Laundry').evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto('2-pengaturan');
  await baris('Laundry').locator('[data-pakaik]').click(); await jeda();
  cek('Pakai: Riki ikut, tidak ada kategori baru', /Riki/.test(await baris('Laundry').textContent()) && !(await baris('Laundry').locator('[data-pakaik]').count()) && await S(() => S.boot.kategori.length) === n0);
  await p.click('#add-cat'); await p.waitForSelector('#c-nama'); await p.fill('#c-nama', 'hiburan');
  cek('ketik nama yang sudah ada: dijelaskan', /"Hiburan" sudah dipakai Rumah Tangga/.test(await T('#c-sama')), await T('#c-sama')); await foto('3-tambah');
  await p.click('#c-save'); await jeda(); cek('ikut memakai, bukan membuat baru', await S(() => S.boot.kategori.length) === n0 && /Riki/.test(await baris('Hiburan').textContent()));
  await p.goto(A + '/kantong/'); await p.waitForSelector('#entry #f-kat'); await p.click('#entry #f-kat'); await p.waitForSelector('#kp-q'); await p.fill('#kp-q', 'laundry'); await p.click('.kp-list [data-k]');
  await p.fill('#entry #f-amt', '45000'); await p.click('#entry #f-save'); await jeda();
  await p.goto(A + '/kantong/?r#ringkasan'); await p.waitForSelector('#rk'); await p.click('[data-buku="all"]'); await p.waitForSelector('.bagi-ket');
  const lau = p.locator('[data-cat]', { hasText: 'Laundry' });
  const t = (await lau.textContent()).replace(/\s+/g, ' ');
  cek('satu garis dibagi per dompet', await lau.count() === 1 && await lau.locator('.meter.bagi i').count() === await lau.locator('.bagi-ket > span').count() && /Riki Rp 45\.000/.test(t), t);
  const cocok = await S(() => { const m = S.months[S.bulan], s = C.summarize(db(), m.transaksi, m.budget, 'all'); return C.gabungKategori(s.perKategori).reduce((a, x) => a + Object.values(x.perBuku).reduce((q, v) => q + v, 0), 0) === s.pengeluaran; });
  cek('jumlah semua bagian = total pengeluaran', cocok);
  const mj = p.locator('[data-cat]', { hasText: 'Makan/jajan' }); await jeda(); await mj.evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto('4-ringkasan');
  await mj.click(); await p.waitForSelector('#cd .bagi-ket'); await foto('5-rincian');
  cek('rincian: Riki & Febie', /Riki Rp/.test(await T('#cd')) && /Febie Rp/.test(await T('#cd')) && !/Per sub-kategori/.test(await T('#cd')), await T('#cd'));
  if (FOTO) {
    await S(() => localStorage.setItem('k_theme', '"light"')); await p.goto(A + '/kantong/?t#ringkasan'); await p.waitForSelector('#rk'); await p.click('[data-buku="all"]'); await p.waitForSelector('.bagi-ket'); await jeda(); await p.locator('[data-cat]').first().evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto('6-terang');
    await p.setViewportSize({ width: 1280, height: 900 }); await foto('7-desktop');
  }
  for (const u of ['/kantong/?s#ringkasan', '/pengaturan/?s#kantong']) {
    await p.setViewportSize({ width: 320, height: 700 }); await p.goto(A + u); await jeda(); if (/ringkasan/.test(u)) { await p.click('[data-buku="all"]'); await p.waitForSelector('.bagi-ket'); }
    cek('320px ' + u + ' tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  }
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
