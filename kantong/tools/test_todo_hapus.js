/*
 * Tes ikon hapus di daftar to-do: sekali ketuk langsung hilang, bisa diurungkan, permanen setelah jeda / saat halaman ditinggalkan.
 * Jalankan: node kantong/tools/test_todo_hapus.js   (butuh paket playwright + chromium). SHOT=<folder> untuk menyimpan screenshot.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let gagal = 0;
function cek(nama, ok, info) { console.log((ok ? '✓ ' : '✗ ') + nama + (ok ? '' : ' — ' + info)); if (!ok) gagal++; }

const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(PUBLIC, p);
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPE[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const URL_AGENDA = 'http://127.0.0.1:' + srv.address().port + '/agenda/';
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  const p = await c.newPage(), galat = [];
  p.setDefaultTimeout(8000);
  let dialog = 0;
  p.on('pageerror', (e) => galat.push(e.message));
  p.on('dialog', (d) => { dialog++; d.dismiss(); });
  await p.goto(URL_AGENDA);
  await p.evaluate(() => localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })));
  await p.goto(URL_AGENDA); await p.waitForSelector('#td-new'); await p.waitForTimeout(500);
  for (const j of ['Tes sapu halaman', 'Tes bayar tagihan dan air bulan ini sebelum tanggal dua puluh supaya tidak kena denda', 'Tes servis kipas']) {
    await p.fill('#td-new', j); await p.press('#td-new', 'Enter'); await p.waitForTimeout(150);
  }
  const baris = (j) => p.locator('.todo-row', { hasText: j });
  const hapus = (j) => baris(j).locator('[data-tdel]').click();
  const ada = async (j) => (await baris(j).count()) > 0;
  const tersimpan = (j) => p.evaluate((x) => todos().some((t) => t.judul === x), j);

  const u = await p.evaluate(() => {   // cari & ukur sekaligus: daftar bisa digambar ulang oleh sinkron di antaranya
    const r = Array.from(document.querySelectorAll('.todo-row')).find((x) => x.textContent.includes('Tes bayar tagihan'));
    const d = r.querySelector('[data-tdel]').getBoundingClientRect(), m = r.querySelector('.todo-main').getBoundingClientRect(), l = r.parentNode.getBoundingClientRect();
    return { w: d.width, h: d.height, kanan: d.left >= m.right && d.right <= l.right };
  });
  cek('ikon hapus di kanan, area sentuh 44px', u.w >= 44 && u.h >= 44 && u.kanan, JSON.stringify(u));

  await hapus('Tes sapu halaman');
  cek('sekali ketuk langsung hilang, tanpa dialog / sheet', !(await ada('Tes sapu halaman')) && !dialog && !(await p.locator('.sheet').count()), 'masih ada');
  await p.evaluate(() => sync()); await p.waitForTimeout(300);
  cek('tetap tersembunyi setelah sinkron', !(await ada('Tes sapu halaman')), 'muncul lagi');
  if (process.env.SHOT) for (const tema of ['dark', 'light']) {
    await p.evaluate((t) => document.documentElement.setAttribute('data-theme', t), tema); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(process.env.SHOT, 'todo-' + tema + '.png') });
  }
  await p.click('.toast-aksi');
  cek('Urungkan mengembalikan to-do', await ada('Tes sapu halaman'), 'tidak kembali');
  await p.waitForTimeout(5300);
  cek('setelah diurungkan tidak terhapus belakangan', (await ada('Tes sapu halaman')) && (await tersimpan('Tes sapu halaman')), 'terhapus');

  await baris('Tes servis kipas').locator('.todo-chk').click(); await p.waitForTimeout(200);
  await hapus('Tes servis kipas'); await hapus('Tes sapu halaman');
  cek('hapus beruntun: yang pertama langsung dikirim', !(await tersimpan('Tes servis kipas')) && !(await ada('Tes sapu halaman')), 'belum');
  await p.waitForTimeout(5300);
  cek('permanen setelah jeda, tombol Urungkan hilang', !(await tersimpan('Tes sapu halaman')) && !(await p.locator('.toast-aksi').count()), 'belum');

  await hapus('Tes bayar tagihan');
  await p.goto(URL_AGENDA); await p.waitForSelector('#td-new'); await p.waitForTimeout(600);
  cek('halaman ditinggalkan sebelum jeda habis: tetap terhapus', !(await ada('Tes bayar tagihan')), 'muncul lagi');

  const izin = await p.evaluate(() => {
    const t = (o) => todoRow(Object.assign({ id: 'x', tipe: 'todo', judul: 'x', isi: '', pemilik: me().id, tanggal: '', jam: '' }, o));
    const lain = todoPemilikList().filter((x) => x.id !== me().id && x.id !== C.TODO_BERSAMA)[0].id;
    const punya = (h) => h.indexOf('data-tdel') >= 0;
    return [punya(t({})), punya(t({ pemilik: C.TODO_BERSAMA })), punya(t({ pemilik: lain })), punya(t({ tanggal: '2026-12-24' })), punya(t({ tipe: 'catatan', isi: 'x' }))].join();
  });
  cek('ikon hanya di to-do sendiri & bersama (bukan milik pasangan, agenda, catatan)', izin === 'true,true,false,false,false', izin);
  cek('tanpa error JS', !galat.length, galat.join(' | '));
  await b.close(); srv.close();
  console.log(gagal ? '\n' + gagal + ' tes GAGAL' : '\nSemua tes lulus');
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
