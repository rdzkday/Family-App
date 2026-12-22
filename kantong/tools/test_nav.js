/*
 * Tes menu bawah bersama: posisinya harus sama persis di semua halaman (bug: di Komitmen & Journal menu naik saat dibuka di iPhone).
 * Chromium tidak meniru app terpasang di iPhone, jadi penyebabnya ikut dijaga: meta app terpasang harus sama di semua halaman,
 * dan yang di-scroll adalah dokumen (bukan kotak di dalam halaman).
 * Jalankan: node kantong/tools/test_nav.js   (butuh paket playwright + chromium)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const HALAMAN = ['/', '/kantong/', '/agenda/', '/komitmen/', '/daily-mood/'];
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
  const ASAL = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(ASAL + '/');
    await p.evaluate(() => localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })));
    let acuan = null;
    for (const u of HALAMAN) {
      await p.goto(ASAL + u); await p.waitForSelector('.br-nav'); await p.waitForTimeout(600);
      const ukur = () => p.evaluate(() => JSON.stringify(['.br-nav', '.br-nav svg', '.br-nav a span:last-child'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 10) / 10);
      })));
      const pos = await ukur();
      if (!acuan) acuan = pos;
      cek(w + 'px ' + u + ': posisi menu sama dengan Beranda', pos === acuan, pos + ' vs ' + acuan);
      await p.evaluate(() => window.scrollTo(0, 300)); await p.waitForTimeout(100);
      cek(w + 'px ' + u + ': menu diam saat di-scroll', (await ukur()) === acuan, await ukur());
      const d = await p.evaluate(() => ({
        meta: ['apple-mobile-web-app-capable', 'apple-mobile-web-app-status-bar-style'].map((n) => (document.querySelector('meta[name="' + n + '"]') || {}).content).join(),
        kotak: Array.from(document.querySelectorAll('#view, #km')).some((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)),
        lebar: document.documentElement.scrollWidth - document.documentElement.clientWidth
      }));
      cek(w + 'px ' + u + ': meta app terpasang + dokumen yang di-scroll', d.meta === 'yes,black-translucent' && !d.kotak && d.lebar <= 0, JSON.stringify(d));
    }
    await p.close();
  }
  await b.close(); srv.close();
  console.log(gagal ? '\n' + gagal + ' tes GAGAL' : '\nSemua tes lulus');
  process.exit(gagal ? 1 : 0);
})();
