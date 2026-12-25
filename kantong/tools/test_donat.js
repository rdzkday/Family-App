/*
 * Tes kartu donat ketuk di Kantong > Ringkasan, mode demo (HP): isi kartu, ketuk potongan, warna sama dengan daftar.
 * Jalankan: node kantong/tools/test_donat.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', deviceScaleFactor: 2 }), galat = [];
  p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => galat.push(e.message));
  const foto = async (n) => { if (FOTO) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(FOTO, n + '.png'), fullPage: true }); } };
  const T = async (sel) => (await p.textContent(sel)).replace(/\s+/g, ' ');
  const buka = async () => { await p.goto(A + '/kantong/?t=' + Math.random()); await p.getByText('Ringkasan', { exact: true }).first().click(); await p.waitForSelector('.dn'); };
  // titik tengah potongan ke-i (dalam px layar), dihitung dari data yang sama dengan app
  const titik = (i) => p.evaluate((i) => {
    const s = C.summarize(db(), ensureMonth(S.bulan).transaksi, ensureMonth(S.bulan).budget, S.bukuView), d = donatData(S.bukuView === 'all' ? C.gabungKategori(s.perKategori) : s.perKategori, s.pengeluaran);
    let a = 0; for (let j = 0; j < i; j++) a += d.seg[j].total; a = (a + d.seg[i].total / 2) / d.total * 2 * Math.PI;
    document.querySelector('.dn').scrollIntoView({ block: 'center' });
    const k = document.querySelector('.dn svg').getBoundingClientRect(), r = 97 / 224 * k.width;
    return { x: k.left + k.width / 2 + r * Math.sin(a), y: k.top + k.height / 2 - r * Math.cos(a), nama: d.seg[i].nama, nilai: rp(d.seg[i].total), warna: d.seg.map((x) => x.warna), jumlah: d.seg.length };
  }, i);
  await p.goto(A + '/');
  await p.evaluate(() => { localStorage.setItem('k_conn', JSON.stringify({ mode: 'demo' })); localStorage.setItem('k_onboard', '1'); });
  await buka();
  cek('isi kartu: hanya pemasukan, pengeluaran, selisih', (await p.locator('.dn-stats dt').allTextContents()).join() === 'Pemasukan,Pengeluaran,Selisih');
  cek('awal: total pengeluaran di tengah', /^Pengeluaran ?Rp/.test(await T('.dn-mid')), await T('.dn-mid'));
  await p.click('[data-buku="all"]'); await foto('1-semua');
  for (let i = 0; i < (await titik(0)).jumlah; i++) {
    const t = await titik(i); await p.mouse.click(t.x, t.y); const isi = await T('.dn-mid');
    cek('ketuk ' + t.nama, isi.includes(t.nama) && isi.includes(t.nilai) && await p.locator('.dn-seg[aria-pressed="true"]').count() === 1, isi);
    if (i === 0) await foto('2-dipilih');
  }
  const t0 = await titik(0);
  cek('6 besar + sisanya, semua warna berbeda', t0.jumlah === 7 && new Set(t0.warna).size === 7, t0.warna);
  const daftar = await p.locator('.list [data-cat]').evaluateAll((l) => l.slice(0, 7).map((x) => x.style.getPropertyValue('--c').trim()));
  cek('warna daftar Per kategori sama dengan donat', daftar.join() === t0.warna.join(), daftar);
  await p.mouse.click(t0.x, t0.y); await p.evaluate(() => RingkasanView.update(document.querySelector('.dn').closest('#rk').parentElement));
  cek('pilihan bertahan setelah sinkron', (await T('.dn-mid')).includes(t0.nama));
  const k = await p.locator('.dn').boundingBox(); await p.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
  cek('ketuk tengah: kembali ke total', /^Pengeluaran/.test(await T('.dn-mid')) && await p.locator('.dn-seg.redup').count() === 0);
  await p.locator('.dn-seg').nth(1).focus(); await p.keyboard.press('Enter');
  cek('bisa dengan keyboard', await p.locator('.dn-seg').nth(1).getAttribute('aria-pressed') === 'true');
  await p.click('[data-buku="riki"]'); cek('ganti buku: kembali ke total', /^Pengeluaran/.test(await T('.dn-mid')));
  await foto('3-riki');
  const batas = await p.evaluate(() => {
    const satu = donatData([{ id: 'a', nama: 'A', warna: '#FFC2B0', total: 5 }], 5), kosong = donatData([{ id: 'a', nama: 'A', warna: '', total: 0 }], 0);
    return { satu: satu.seg.length, kosong: kosong.seg.length, nan: /NaN|Infinity/.test(donatHtml(satu) + donatHtml(kosong)), abu: donatData([{ id: 'a', nama: 'A', warna: '#808080', total: 5 }], 5).seg[0].warna };
  });
  cek('satu kategori, kosong, dan warna abu aman', batas.satu === 1 && batas.kosong === 0 && !batas.nan && /^#/.test(batas.abu), batas);
  await p.evaluate(() => { window.ensureMonth = () => ({ transaksi: [], budget: {} }); RingkasanView.update(document.querySelector('#rk').parentElement); });
  cek('bulan kosong: ada keterangan', (await T('.dn-mid')).includes('Belum ada pengeluaran'), await T('.dn-mid')); await foto('4-kosong');
  await p.evaluate(() => localStorage.setItem('k_theme', '"light"')); await buka(); await p.click('[data-buku="all"]'); await foto('5-terang');
  await p.setViewportSize({ width: 320, height: 700 }); await foto('6-320');
  cek('320px: tidak meluber', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  await p.setViewportSize({ width: 1280, height: 900 }); await foto('7-desktop');
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
