/*
 * Tes cari di Kantong > Riwayat (keterangan, kategori, nominal), mode demo (HP).
 * Jalankan: node kantong/tools/test_riwayat_cari.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', deviceScaleFactor: 1 }), galat = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  const foto = async (n) => { if (FOTO) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(FOTO, n + '.png'), fullPage: true }); } };
  await p.goto(A + '/');
  await p.evaluate(() => { localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })); localStorage.setItem('k_onboard', '1'); });
  const buka = async () => { await p.goto(A + '/kantong/?t=' + Math.random()); await p.getByText('Riwayat', { exact: true }).first().click(); await p.waitForSelector('#rw'); await p.click('[data-buku="all"]'); };
  await buka();
  // nominal pasti, supaya tidak tergantung isi demo
  await p.evaluate(() => {
    const asli = ensureMonth(S.bulan), dasar = asli.transaksi.filter((t) => t.tipe === 'Pengeluaran')[0];
    const tx = [[50000, 'Uji bensin'], [500000, 'Uji servis'], [150000, 'Uji nomor 77'], [1500000, 'Uji sewa'], [1250, 'Uji parkir']]
      .map((x, i) => Object.assign({}, dasar, { id: 'uji' + i, nominal: x[0], keterangan: x[1] }));
    window.ensureMonth = () => Object.assign({}, asli, { transaksi: tx });
  });
  const cari = async (q) => { await p.fill('#q', q); return (await p.locator('#rw [data-tx]').evaluateAll((l) => l.map((x) => +x.getAttribute('data-tx').slice(3)))).sort().join(); };
  for (const [q, harap] of [['50000', '0'], ['50.000', '0'], ['Rp 50.000', '0'], ['rp50.000,00', '0'], ['50rb', '0'], ['50 ribu', '0'], ['50k', '0'],
    ['50', '0,1'], ['500', '1'], ['1,5jt', '3'], ['1.5 juta', '3'], ['1.500.000', '3'], ['150', '2'], ['1.250', '4'], ['77', '2'], ['bensin', '0'], ['uji', '0,1,2,3,4'], ['12/12', ''], ['999', ''], ['', '0,1,2,3,4'], ['999', '']]) {
    const h = await cari(q); cek('cari "' + q + '"', h === harap, { h, harap });
  }
  cek('kosong: sebut yang dicari', (await p.textContent('#rw')).includes('Tidak ada "999" di '), await p.textContent('#rw'));
  await foto('1-kosong');
  await cari('<b>x'); cek('kata cari aman dari HTML', await p.locator('#rw b').count() === 0);
  await cari('50'); await foto('2-hasil');
  await p.setViewportSize({ width: 320, height: 700 }); await p.fill('#q', ''); await foto('3-320');
  cek('320px: placeholder tidak terpotong', await p.evaluate(() => {
    const i = document.querySelector('#q'), g = getComputedStyle(i), c = document.createElement('canvas').getContext('2d'); c.font = g.font;
    return c.measureText(i.placeholder).width <= i.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight) - 20; // 20 = tombol hapus bawaan
  }));
  await p.evaluate(() => localStorage.setItem('k_theme', '"light"')); await p.setViewportSize({ width: 1280, height: 900 }); await buka(); await p.fill('#q', '999999999'); await foto('4-terang-desktop');
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
