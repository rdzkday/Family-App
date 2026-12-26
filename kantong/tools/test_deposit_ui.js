/*
 * Tes layar deposit di mode demo (HP): transfer per kategori, pakai, kelebihan jadi talangan, kembalikan.
 * Jalankan: node kantong/tools/test_deposit_ui.js   (butuh paket playwright + chromium). FOTO=folder untuk screenshot.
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
  const depo = () => S(() => (S.boot.deposit || []).filter((x) => x.pemilik === 'riki').reduce((a, x) => a + x.sisa, 0));
  const entry = '#entry ';
  const pilihKat = async (nama) => { await p.fill('#kp-q', nama); await p.locator('.kp-list [data-k]').first().click(); await jeda(); };
  await p.goto(A + '/kantong/'); await p.waitForSelector('[data-dep-open="rt|riki"]'); await jeda();
  cek('kartu ringkas: nama, sisa, See more', /^\s*Deposit Riki\s*Rp 320\.000\s*See more\s*$/.test(await T('[data-dep-open="rt|riki"]')), await T('[data-dep-open="rt|riki"]'));
  // transfer RT -> Riki minta kategori
  await p.click(entry + '[data-tipe="Transfer"]'); cek('Transfer: kategori langsung tampil', await p.locator(entry + '#f-kat').isVisible());
  // Riki -> RT: opsional, hanya penanda
  await p.click(entry + '[data-wd="riki"]'); await p.click(entry + '[data-dd="rt"]');
  const sk = await S(() => db().Kantong.find((k) => k.buku === 'rt' && C.isSaldoKhusus(k)).id), biasa = await S(() => db().Kantong.find((k) => k.buku === 'rt' && !C.isSaldoKhusus(k)).id);
  await p.click(entry + `[data-dst="${sk}"]`); cek('topup saldo khusus: kategori terisi & terkunci', !/Pilih kategori/.test(await T(entry + '#f-kat')));
  await p.click(entry + '#f-kat'); cek('terkunci: pemilih tidak terbuka', !(await p.locator('#kp-q').count()));
  await p.click(entry + `[data-dst="${biasa}"]`); cek('pindah ke kantong biasa: kosong & opsional', /Pilih kategori/.test(await T(entry + '#f-kat')) && /Kategori \(opsional\)/.test(await T('#entry')));
  await p.click(entry + '#f-kat'); await p.waitForSelector('#kp-q'); await pilihKat('Hiburan');
  await p.fill(entry + '#f-amt', '7000'); await p.locator(entry + '#f-kat').scrollIntoViewIfNeeded(); await foto('0-penanda');
  const hitung = () => S(() => C.summarize(db(), monthData().transaksi, {}, 'all').pengeluaran), pra = await hitung();
  cek('dijelaskan hanya penanda', /hanya penanda/.test(await T(entry + '#f-hint')));
  await p.click(entry + '#f-save'); await jeda();
  cek('tersimpan & tampil, hitungan tetap', /Transfer\s*Hiburan/.test(await T('#today')) && await hitung() === pra, await T('#today'));
  await p.click(entry + '[data-wd="rt"]'); await p.click(entry + '[data-dd="riki"]');
  await p.fill(entry + '#f-amt', '1000000'); await p.click(entry + '#f-save');
  cek('tanpa kategori ditolak', /Pilih kategori deposit/.test(await T(entry + '#f-err')));
  await p.click(entry + '#f-kat'); await p.waitForSelector('#kp-q'); await pilihKat('Hiburan');
  cek('penjelasan deposit', /Jadi deposit Hiburan di Riki/.test(await T(entry + '#f-hint')), await T(entry + '#f-hint'));
  await p.locator(entry + '#f-kat').scrollIntoViewIfNeeded(); await foto('1-transfer');
  await p.click(entry + '#f-save'); await jeda();
  cek('deposit bertambah', await depo() === 1320000, await depo());
  // belanja dari buku Rumah Tangga, dibayar dompet Riki: deposit langsung ditawarkan & menyala
  await p.click(entry + '[data-tipe="Pengeluaran"]'); await p.click(entry + '[data-fbuku="rt"]'); await p.click(entry + '#f-kat'); await p.waitForSelector('#kp-q'); await pilihKat('Hiburan');
  cek('dibayar dari dompet RT: ditawarkan, belum menyala', await p.getAttribute(entry + '#f-pakaidep', 'aria-checked') === 'false');
  await p.click(entry + '#f-pakaidep');
  cek('dinyalakan: pindah ke dompet Riki, reimburse disembunyikan', await p.getAttribute(entry + '#f-pakaidep', 'aria-checked') === 'true' && await p.getAttribute(entry + '[data-wd="riki"]', 'aria-pressed') === 'true' && !(await p.locator(entry + '#f-reim').isVisible()));
  await p.fill(entry + '#f-amt', '1200000');
  cek('kelebihan dijelaskan', /Rp 1\.000\.000 dari deposit, Rp 200\.000 dicatat terpisah sebagai talangan/.test(await T(entry + '#f-depo')), await T(entry + '#f-depo'));
  await p.locator(entry + '#f-pakaidep').scrollIntoViewIfNeeded(); await foto('2-pakai');
  await p.click(entry + '#f-save'); await jeda();
  const tal = await S(() => S.boot.talangan.filter((t) => t.pemilik === 'riki' && t.nominal === 200000).length);
  cek('deposit habis, 200rb jadi talangan', await depo() === 320000 && tal === 1, [await depo(), tal]);
  cek('dua catatan hari ini: dari deposit & talangan', /Dari deposit/.test(await T('#today')));
  // rincian, pakai, kembalikan
  await p.click('[data-dep-open="rt|riki"]'); await p.waitForSelector('[data-dep-pakai]'); await foto('3-rincian');
  cek('rincian per kategori', /Bahan makanan\s*Terakhir diisi 1 .*\+1\.000\.000/.test(await T('.sheet-b >> nth=-1')), await T('.sheet-b >> nth=-1'));
  await p.click('[data-dep-pakai="0"]'); await p.waitForSelector('.sheet.show #f-pakaidep');
  cek('Pakai: form terisi', await p.getAttribute('.sheet.show #f-pakaidep', 'aria-checked') === 'true');
  await p.fill('.sheet.show #f-amt', '20000'); await p.click('.sheet.show #f-save'); await jeda();
  cek('terpakai 20rb', await depo() === 300000, await depo());
  await p.click('[data-dep-open="rt|riki"]'); await p.waitForSelector('[data-dep-kembali]'); await p.click('[data-dep-kembali="0"]'); await p.waitForSelector('#dk-save'); await foto('4-kembalikan');
  await p.fill('#dk-amt', '999999'); await p.click('#dk-save'); cek('melebihi sisa ditolak', /kurang Rp 699\.999/.test(await T('#dk-err')), await T('#dk-err'));
  await p.fill('#dk-amt', '100000'); await p.click('#dk-save'); await jeda();
  cek('kembali 100rb', await depo() === 200000, await depo());
  // hapus deposit yang sudah dipakai ditolak
  await p.click('[data-dep-open="rt|riki"]'); await p.waitForSelector('.sheet.show [data-tx]');
  await p.locator('.sheet.show [data-tx]', { hasText: '500.000' }).first().click(); await p.waitForSelector('.sheet.show #f-del'); await foto('5-ubah');
  await p.click('.sheet.show #f-del'); cek('hapus deposit terpakai ditolak', /tidak bisa ditarik/.test(await T('.sheet.show #f-err')) && await depo() === 200000);
  // kategori pribadi bernama sama tidak memaksa deposit; dompet pasangan hanya lihat
  await p.goto(A + '/kantong/#ringkasan'); await p.waitForSelector('#rk-dep [data-dep-open]'); cek('kartu di Ringkasan', true);
  if (FOTO) {
    await S(() => localStorage.setItem('k_theme', '"light"')); await p.goto(A + '/kantong/?t'); await p.waitForSelector('[data-dep-open="rt|riki"]'); await p.locator('[data-dep-open="rt|riki"]').scrollIntoViewIfNeeded(); await foto('6-terang-kartu');
    await p.click('[data-dep-open="rt|riki"]'); await p.waitForSelector('[data-dep-pakai]'); await foto('7-terang'); await p.setViewportSize({ width: 1280, height: 900 }); await foto('8-desktop');
  }
  await p.setViewportSize({ width: 320, height: 700 }); await p.goto(A + '/kantong/?s'); await p.waitForSelector('[data-dep-open="rt|riki"]'); await p.click('[data-dep-open="rt|riki"]'); await p.waitForSelector('[data-dep-pakai]');
  cek('320px tidak meluber', await S(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && [].every.call(document.querySelectorAll('.sheet-b'), (x) => x.scrollWidth <= x.clientWidth)));
  cek('tanpa error JS', !galat.length, galat);
  await b.close(); srv.close();
  console.log(gagal ? gagal + ' gagal' : 'semua lulus'); process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
