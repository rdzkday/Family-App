/*
 * Tes layar talangan di mode demo (HP): kartu, rincian, tandai dibayar pakai uang yang dipegang, batalkan.
 * Jalankan: node kantong/tools/test_talangan_ui.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  const T = async (sel) => (await p.textContent(sel)).replace(/\s+/g, ' ');
  await p.goto(A + '/');
  await p.evaluate(() => { localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })); localStorage.setItem('k_onboard', '1'); });
  await p.goto(A + '/kantong/#ringkasan'); await p.waitForSelector('#rk'); await p.click('[data-buku="rt"]'); await p.waitForSelector('[data-tal-open="rt|istri"]');
  const kartu = await T('[data-tal-open="rt|istri"]');
  cek('kartu Febie: belum diganti & uang yang dipegang', /Rp 315\.000/.test(kartu) && /Rp 499\.000/.test(kartu), kartu);
  cek('kartu menyebut peruntukannya', /Titip bayar BPJS/.test(kartu) && /Sepertinya pengganti Internet rumah/.test(await T('[data-tal-open="rt|riki"]')));
  await p.click('[data-tal-open="rt|riki"]'); await p.waitForSelector('[data-pasang]'); await foto('0-peruntukan');
  await p.click('[data-pasang]'); await p.waitForTimeout(900);
  cek('dipasangkan sekali ketuk', !(await p.locator('[data-pasang]').count()) && /tidak sedang memegang uang/.test(await T('.sheet-b')) && !/belanja/i.test(await T('.sheet-b')));
  await p.click('.sheet [data-close]'); await p.waitForTimeout(500);
  await p.locator('[data-tal-open="rt|istri"]').scrollIntoViewIfNeeded(); await foto('1-kartu');
  await p.click('[data-tal-open="rt|istri"]'); await p.waitForSelector('[data-peg]');
  const isi = await T('.sheet-b');
  cek('rincian: 2 belanja, 1 transfer, sisa akhir', await p.locator('[data-tal]').count() === 2 && /Titip bayar BPJS/.test(isi) && /masih pegang Rp 184\.000/.test(isi), isi);
  await foto('2-rincian');
  await p.check('[data-tal] >> nth=0'); await p.waitForSelector('#tl-bayar'); await foto('3-dipilih');
  await p.click('#tl-semua'); await p.click('#tl-bayar'); await p.waitForSelector('#ln-save');
  cek('bawaan: pakai uang yang dipegang, tanpa transfer', !(await p.locator('#ln-amt').count()) && /tanpa transfer baru/.test(await T('#ln-hint'))); await foto('4-bayar');
  await p.click('[data-lm=""]'); cek('bisa pilih transfer baru', await p.inputValue('#ln-amt') === '315.000'); await foto('5-transfer');
  await p.click('[data-lm="1"]'); await p.click('#ln-save'); await p.waitForTimeout(900);
  const usai = await T('.sheet-b');
  cek('tertutup, sisa dipegang 184rb', /Tidak ada pengeluaran yang menunggu/.test(usai) && /sisa dari Rp 499\.000/.test(usai) && /Rp 184\.000/.test(usai), usai);
  await p.click('.sheet [data-close]'); await p.waitForTimeout(500); await p.click('[data-tal-open="rt|istri"]'); await p.waitForSelector('[data-batal]'); await foto('6-ditutup');
  cek('daftar terakhir ditutup', await p.locator('[data-batal]').count() === 2);
  await p.click('[data-batal] >> nth=0'); await p.waitForTimeout(900);
  await p.click('.sheet [data-close]'); await p.waitForTimeout(500); await p.click('[data-tal-open="rt|istri"]'); await p.waitForSelector('[data-tal]');
  cek('batalkan: kembali ke daftar', await p.locator('[data-tal]').count() === 1);
  await p.click('[data-peg]'); await p.waitForSelector('#f-amt >> nth=-1'); await p.waitForTimeout(400);
  cek('ketuk uang yang dipegang membuka transaksinya', await p.locator('.sheet.show #f-ket').inputValue() === 'Titip bayar BPJS');
  await p.goto(A + '/kantong/'); await p.waitForSelector('#home-utang [data-tal-open]');
  if (FOTO) {
    await p.evaluate(() => localStorage.setItem('k_theme', '"light"')); await p.goto(A + '/kantong/?t'); await p.waitForSelector('[data-tal-open="rt|istri"]');
    await p.click('[data-tal-open="rt|istri"]'); await p.waitForSelector('[data-tal]'); await p.check('[data-tal] >> nth=0'); await foto('7-terang');
    await p.setViewportSize({ width: 1280, height: 900 }); await foto('8-desktop');
  }
  for (const [w, u] of [[320, '/kantong/'], [390, '/kantong/#ringkasan']]) {
    await p.setViewportSize({ width: w, height: 700 }); await p.goto(A + u); await jeda();
    cek(w + 'px ' + u + ': tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  }
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
