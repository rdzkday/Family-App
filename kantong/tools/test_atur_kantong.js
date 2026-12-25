/*
 * Tes layar Pengaturan > Kantong di mode demo (HP): buka-tutup, hapus kantong dengan konfirmasi, saldo khusus.
 * Jalankan: node kantong/tools/test_atur_kantong.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  await p.goto(A + '/pengaturan/#kantong'); await p.waitForSelector('[data-lipat]'); await jeda();
  cek('awalnya semua tertutup: 3 buku, saldo khusus, kategori', await p.locator('[data-lipat]').count() === 5 && await p.locator('[data-lipat][aria-expanded="true"]').count() === 0);
  await foto('1-tertutup');
  await p.click('[data-lipat="buku-riki"]'); await p.waitForSelector('[data-k]:visible');
  await p.click('[data-addk="riki"]'); await p.waitForSelector('#k-nama'); await p.fill('#k-nama', 'Rekening lama'); await p.fill('#k-saldo', '273722');
  await p.click('#k-save'); await jeda();
  cek('tetap terbuka setelah menyimpan', await p.getAttribute('[data-lipat="buku-riki"]', 'aria-expanded') === 'true');
  cek('ikon hapus hanya di kantong yang belum dipakai', await p.locator('#lipat-buku-riki [data-hapusk]').count() === 1 && /belum pernah dipakai/.test(await T('#lipat-buku-riki')), await T('#lipat-buku-riki'));
  await foto('2-terbuka');
  await p.click('#lipat-buku-riki [data-hapusk]'); await p.waitForSelector('#hk-ya'); await foto('3-konfirmasi');
  cek('popup menyebut saldo yang ikut hilang', /Rp 273\.722/.test(await T('.hapus-isi >> nth=-1')) && /Tidak bisa dibatalkan/.test(await T('.hapus-isi >> nth=-1')));
  await p.click('#hk-batal'); await jeda();
  cek('Batal: kantong tetap ada', await p.locator('#lipat-buku-riki [data-hapusk]').count() === 1);
  await p.click('#lipat-buku-riki [data-hapusk]'); await p.click('#hk-ya'); await jeda();
  cek('Hapus: kantong hilang', !/Rekening lama/.test(await T('#lipat-buku-riki')));
  await p.click('[data-k="rek-riki"]'); await p.click('#k-hapus'); await p.waitForSelector('#hk-ya');
  cek('punya catatan: ditawarkan nonaktif', /tidak bisa dihapus permanen/.test(await T('.hapus-isi >> nth=-1')) && (await p.textContent('#hk-ya')) === 'Nonaktifkan'); await foto('4-terpakai');
  await p.click('#hk-ya'); await jeda();
  cek('dinonaktifkan, riwayat tetap ada', /nonaktif/.test(await T('[data-k="rek-riki"]')) && await p.evaluate(() => S.boot.pakai['rek-riki'] > 0));
  await p.click('[data-lipat="buku-riki"]'); cek('bisa ditutup lagi', !(await p.locator('[data-k="rek-riki"]').isVisible()));
  await p.click('[data-lipat="saldo"]'); await p.waitForSelector('[data-ask]:visible'); await foto('5-saldo');
  await p.click('[data-addsk]'); await p.waitForSelector('#sa-save'); await p.selectOption('#sa-kat', { label: 'Hiburan' }); await p.fill('#sa-topup', '200000'); await p.click('#sa-save'); await jeda();
  const n = await p.locator('[data-ask]').count();
  await p.locator('[data-ask]', { hasText: 'Saldo Hiburan' }).click(); await p.click('#sa-hapus'); await p.click('#hk-ya'); await jeda();
  cek('saldo khusus: tambah lalu hapus', n === 5 && await p.locator('[data-ask]').count() === 4);
  await p.click('[data-lipat="kategori"]'); cek('kategori ikut bisa dibuka', await p.locator('#add-cat').isVisible());
  await p.reload(); await p.waitForSelector('[data-lipat]'); cek('keadaan buka-tutup diingat', await p.getAttribute('[data-lipat="saldo"]', 'aria-expanded') === 'true');
  if (FOTO) {
    await p.click('[data-lipat="kategori"]');
    await p.evaluate(() => localStorage.setItem('k_theme', '"light"')); await p.goto(A + '/pengaturan/?t#kantong'); await p.waitForSelector('[data-ask]:visible'); await p.click('[data-lipat="buku-riki"]'); await foto('6-terang');
    await p.setViewportSize({ width: 1280, height: 900 }); await foto('7-desktop');
  }
  for (const [w, u] of [[320, '/pengaturan/#kantong'], [390, '/pengaturan/#kantong']]) {
    await p.setViewportSize({ width: w, height: 700 }); await p.goto(A + u); await jeda();
    cek(w + 'px ' + u + ': tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  }
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
