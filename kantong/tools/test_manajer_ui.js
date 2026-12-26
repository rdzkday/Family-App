/*
 * Tes layar peran manajer keuangan di mode demo (HP): selain manajer hanya melihat budget & kategori Rumah Tangga.
 * Jalankan: node kantong/tools/test_manajer_ui.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  await S(() => localStorage.setItem('k_theme', '"dark"'));
  const buka = async (q) => { await p.goto(A + '/pengaturan/?' + q + '#kantong'); await p.waitForSelector('[data-ak="budget"]'); await jeda(); };
  const tutup = async () => { await p.click('.sheet.show [data-close]'); await jeda(); };
  const budgetRt = async () => { await p.click('[data-ak="budget"]'); await p.waitForSelector('[data-bb="rt"]'); await p.click('[data-bb="rt"]'); await p.waitForSelector('#be [data-bv]'); await jeda(); };
  await buka('a'); await budgetRt();
  cek('manajer: budget RT bisa diubah', await p.locator('#b-save').count() === 1 && await p.locator('#be [data-bv]:disabled').count() === 0);
  await tutup();
  await p.click('[data-gm]'); await foto('0-ganti'); await p.click('.sheet.show [data-mj="istri"]'); await jeda();
  cek('peran diserahkan & dijelaskan', /Manajer keuangan: Febie.*Mengatur budget dan kategori Rumah Tangga/.test(await T('#kantong, body')));
  await foto('1-pengaturan');
  await budgetRt(); await foto('2-budget');
  cek('bukan manajer: budget RT hanya lihat', await p.locator('#b-save, #b-reset, #b-auto').count() === 0 && await p.locator('#be [data-bv]:not(:disabled)').count() === 0 && /diatur Febie/.test(await T('#be')));
  await p.click('[data-bb="riki"]'); await p.waitForSelector('#b-save');
  cek('budget pribadi tetap bisa diubah', await p.locator('#be [data-bv]:disabled').count() === 0); await tutup();
  if (!(await p.locator('#add-cat').isVisible())) await p.click('[data-lipat="kategori"]');
  const baris = (n) => p.locator('#ak-kategori .ak-row', { hasText: n });
  await baris('Laundry').locator('[data-c]').click(); await p.waitForSelector('.sheet.show .readonly-note'); await foto('3-kategori');
  cek('kategori RT terkunci', await p.locator('#c-save, #c-hapus').count() === 0 && /diatur Febie/.test(await T('.sheet.show .readonly-note')) && await p.locator('#c-lepas').count() === 0);
  await tutup();
  await baris('Laundry').locator('[data-pakaik]').click(); await jeda();
  cek('tetap bisa Pakai di dompet sendiri', /Riki/.test(await baris('Laundry').textContent()));
  await baris('Laundry').locator('[data-c]').click(); await p.waitForSelector('#c-lepas'); await foto('4-lepas'); await p.click('#c-lepas'); await jeda();
  cek('bisa dilepas dari dompet sendiri', !/Riki/.test(await baris('Laundry').textContent()));
  await p.click('#add-cat'); await p.waitForSelector('#c-nama');
  cek('kategori baru: buku RT tidak bisa dipilih', await p.locator('[data-cb="rt"]').isDisabled() && !(await p.locator('[data-cb="riki"]').isDisabled()));
  await p.goto(A + '/kantong/'); await p.waitForSelector('#entry #f-kat');
  const pilihan = (buku) => S((x) => openKategoriPicker({ buku: x, tipe: 'Pengeluaran', kategori: '' }, { allowAdd: true }, () => {}), buku);
  await pilihan('rt'); await p.waitForSelector('#kp-q'); await jeda();
  cek('catat RT: tanpa tombol kategori baru, ada penjelasan', await p.locator('#kp-add').count() === 0 && /diatur Febie/.test(await T('#kp-box')) && await p.locator('.kp-list [data-k]').count() > 3);
  await p.locator('#kp-box .hint').scrollIntoViewIfNeeded(); await foto('5-pilih'); await tutup();
  await pilihan('riki'); await p.waitForSelector('#kp-add'); cek('catat pribadi: tetap bisa tambah kategori', true);
  await S(() => localStorage.setItem('k_theme', '"light"'));
  await buka('b'); await budgetRt(); await foto('6-terang');
  if (FOTO) { await p.setViewportSize({ width: 1280, height: 900 }); await foto('7-desktop'); }
  await p.setViewportSize({ width: 320, height: 700 }); await buka('c');
  cek('320px tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await foto('8-kecil');
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
