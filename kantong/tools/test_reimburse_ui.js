/*
 * Tes layar reimburse di mode demo (HP): tombol centang & silang, tolak jadi pengeluaran pribadi, batalkan.
 * Jalankan: node kantong/tools/test_reimburse_ui.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  await p.goto(A + '/kantong/'); await p.waitForSelector('#home-reim .tx-reim'); await jeda();
  const kotak = '#home-reim ', cari = () => S(() => Object.values(S.months).flatMap((m) => m.transaksi).filter((t) => /museum/i.test(t.keterangan)).sort((a, b) => b.tanggal.localeCompare(a.tanggal))[0]);
  const awal = await S(() => Object.values(S.months).flatMap((m) => m.transaksi).filter((t) => reimStatus(t) === 'wait').length);
  cek('tiap reimburse punya centang & silang', await p.locator(kotak + '[data-setuju]').count() === Math.min(5, awal) && await p.locator(kotak + '[data-tolak]').count() === Math.min(5, awal), awal);
  await p.locator('#home-reim').evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto('1-daftar');
  const ukur = await p.locator(kotak + '[data-tolak]').first().boundingBox(); cek('target sentuh 44px', ukur.width >= 44 && ukur.height >= 44, ukur);
  // tolak
  const id = await S(() => { const t = Object.values(S.months).flatMap((m) => m.transaksi).filter((x) => reimStatus(x) === 'wait' && x.buku === 'rt' && C.bukuOfKantong(db(), x.kantong) === 'istri')[0]; return t && t.id; });
  cek('ada reimburse Febie untuk dites', !!id);
  const cariTx = () => S((x) => { const t = findTx(x); return { buku: t.buku, st: reimStatus(t), ter: t.terbayar }; }, id);
  await p.goto(A + '/kantong/#riwayat'); await p.waitForSelector('#rw'); await S((x) => { S.bukuView = 'all'; S.bulan = findTx(x).tanggal.slice(0, 7); }, id); await S(() => RiwayatView.render(document.querySelector('#rw').parentElement)); await jeda();
  await p.click(`[data-tolak="${id}"]`); await p.waitForSelector('#tl-ya');
  cek('sheet menjelaskan akibatnya', /Jadi pengeluaran pribadi Febie/.test(await T('.sheet.show'))); await foto('2-tolak');
  await p.click('#tl-ya'); await jeda();
  cek('ditolak: pindah ke Febie', JSON.stringify(await cariTx()) === JSON.stringify({ buku: 'istri', st: 'tolak', ter: '' }), await cariTx());
  cek('baris: label ditolak, tanpa tombol', /Reimburse ditolak/.test(await T(`[data-tx="${id}"]`)) && !(await p.locator(`[data-tolak="${id}"]`).count()));
  await p.locator(`[data-tx="${id}"]`).evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto('3-ditolak');
  await p.click(`[data-tx="${id}"]`); await p.waitForSelector('#f-batal-tolak'); await foto('4-detail'); await p.click('#f-batal-tolak'); await jeda();
  cek('batalkan: kembali menunggu di Rumah Tangga', (await cariTx()).st === 'wait' && (await cariTx()).buku === 'rt', await cariTx());
  // setujui
  await p.click(`[data-setuju="${id}"]`); await p.waitForSelector('#bt-save'); await foto('5-setujui');
  cek('uang masuk default ke kantong Febie', await S((x) => document.querySelector('[data-bk][aria-pressed="true"]').getAttribute('data-bk') === findTx(x).kantong, id));
  await p.click('#bt-save'); await jeda();
  cek('disetujui: sudah di-reimburse', (await cariTx()).st === 'paid' && /Sudah di-reimburse/.test(await T(`[data-tx="${id}"]`)), await cariTx());
  if (FOTO) { await S(() => localStorage.setItem('k_theme', '"light"')); await p.goto(A + '/kantong/?t'); await p.waitForSelector('#home-reim .tx-reim'); await jeda(); await p.locator('#home-reim').evaluate((e) => e.scrollIntoView({ block: 'center' })); await foto('6-terang'); }
  // reimburse di buku pribadi: ada kartunya sendiri di Ringkasan, bulan lama ikut, bisa dipindah ke Rumah Tangga
  await p.setViewportSize({ width: 390, height: 844 }); await p.goto(A + '/kantong/?r'); await p.waitForSelector('#home-reim'); await jeda();
  const pr = await S(() => {
    const k = db().Kategori.find((x) => x.tipe === 'Pengeluaran' && C.scopeOf(x).includes('riki')), w = db().Kantong.find((x) => x.buku === 'riki'), lama = shiftMonth(thisMonth(), -2) + '-09';
    const buat = (id, tanggal, nominal, keterangan) => enqueue('tx.save', { id, tanggal, tipe: 'Pengeluaran', nominal, buku: 'riki', kategori: k.id, kantong: w.id, kantong_tujuan: '', keterangan, reimburse: true });
    buat('rp-1', todayISO(), 107500, 'Taksi kantor'); buat('rp-2', lama, 59000, 'Icloud'); return w.id;
  });
  await jeda(); await S(() => { delete S.months[shiftMonth(thisMonth(), -2)]; });
  await p.goto(A + '/kantong/?r#ringkasan'); await p.waitForSelector('[data-buku="all"]'); await p.click('[data-buku="all"]'); await p.waitForSelector('[data-reim-open="riki"]');
  cek('kartu Reimburse Riki: total semua bulan', /Reimburse Riki \(2\)\s*Rp 166\.500/.test(await T('[data-reim-open="riki"]')), await T('[data-reim-open="riki"]')); await p.locator('[data-reim-open]').first().scrollIntoViewIfNeeded(); await foto('7-kartu-reimburse');
  await p.click('[data-buku="rt"]'); await jeda(); cek('buku Rumah Tangga: bukan miliknya, tidak tampil', !(await p.locator('[data-reim-open="riki"]').count()));
  await p.click('[data-buku="all"]'); await p.click('[data-reim-open="riki"]'); await p.waitForSelector('[data-reim-tx="rp-1"]'); await foto('8-rincian-reimburse');
  cek('rincian: centang & silang per baris', await p.locator('.sheet [data-setuju]').count() === 2 && await p.locator('.sheet [data-tolak]').count() === 2);
  await p.click('[data-reim-tx="rp-1"]'); await p.waitForSelector('.sheet.show #f-hint');
  cek('form: peringatan tidak masuk Talangan', /tidak masuk Talangan/.test(await T('.sheet.show #f-hint')), await T('.sheet.show #f-hint')); await jeda(); await foto('9-form');
  await p.click('.sheet.show [data-fbuku="rt"]');
  cek('pindah buku: kantong yang membayar tetap', await p.getAttribute('.sheet.show [data-wal][aria-pressed="true"]', 'data-wal') === pr && /berutang ke Riki/.test(await T('.sheet.show #f-hint')));
  await p.click('.sheet.show #f-kat'); await p.locator('.kp-list [data-k]').first().click(); await jeda(); await p.locator('#f-save').last().click(); await jeda();
  cek('sekarang masuk Talangan Riki', await S(() => talanganByKey('rt|riki').items.some((t) => t.id === 'rp-1') && reimLuar('riki').map((t) => t.id).join() === 'rp-2'));
  await p.click('[data-reim-open="riki"]'); await p.waitForSelector('.sheet.show [data-setuju="rp-2"]'); await p.click('.sheet.show [data-setuju="rp-2"]'); await p.waitForSelector('#bt-save'); await p.click('#bt-save'); await jeda();
  { const sisa = [await S(() => [...document.querySelectorAll('.sheet.show')].map((x) => x.textContent).join('|')), await p.locator('[data-reim-open="riki"]').count(), await S(() => [Object.keys(S.months), reimTunggu().map((t) => t.id), (S.boot.reimburse || []).map((t) => t.id)])]; cek('dibayar: kartunya hilang', /sudah beres/.test(sisa[0]) && !sisa[1], sisa); }
  await p.setViewportSize({ width: 320, height: 700 }); await p.goto(A + '/kantong/?s'); await p.waitForSelector('#home-reim .tx-reim'); await jeda();
  cek('320px tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  cek('320px: label tidak tertimpa tombol', await S(() => [...document.querySelectorAll('.tx-reim')].every((r) => { const a = r.querySelector('.reim-aksi').getBoundingClientRect(); return [...r.querySelectorAll('.t1,.tag')].every((x) => { const b = x.getBoundingClientRect(); return b.right <= a.left + 1 || b.bottom <= a.top + 1; }) && r.querySelector('.amt').getBoundingClientRect().bottom <= a.top + 8; })));
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
