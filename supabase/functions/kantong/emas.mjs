/*
 * Harga emas untuk Brangkas: harga BUYBACK Antam per gram (yang diterima saat menjual).
 * Hanya diambil saat user menekan "Cek harga terbaru" (aksi brangkas.harga_emas), tidak berjalan otomatis.
 * Tidak ada API resmi. Urutan sumber (dicek 11 Des 2026 dari server Supabase):
 *   1. logammulia.com (resmi). Saat ini menolak server (Akamai 403), tetap dicoba dulu kalau sudah dibuka lagi.
 *   2. galeri24.co.id/harga-emas: tabel "Harga ANTAM" (berat, harga jual, harga buyback), anak usaha Pegadaian.
 *   3. anekalogam.co.id: tabel LM Antam "Harga kami jual / Harga kami beli" (beli = buyback).
 *   (API komunitas logam-mulia.vercel.app sudah mati: 404, dihapus.)
 * Hasil yang lolos cek kewajaran disimpan di public.harga_emas (kantong_harga_emas_simpan). Kalau semua gagal,
 * app memakai harga terakhir berlabel "per tanggal X" dan user bisa mengisi harga manual.
 */
import { rpc } from './store.mjs';

export const SUMBER_EMAS = [
  { nama: 'logammulia.com', url: 'https://www.logammulia.com/id/sell/gold', parse: 'logammulia' },
  { nama: 'galeri24.co.id', url: 'https://galeri24.co.id/harga-emas', parse: 'galeri24' },
  { nama: 'anekalogam.co.id', url: 'https://www.anekalogam.co.id/id', parse: 'anekalogam' }
];
const MIN = 500000, MAKS = 20000000;   // batas wajar rupiah per gram
const wajar = (n) => Number.isFinite(n) && n >= MIN && n <= MAKS;
const angka = (s) => Number(String(s).replace(/[^0-9]/g, ''));
const BULAN = '(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember|Jan|Feb|Mar|Apr|Jun|Jul|Agu|Agt|Aug|Sep|Okt|Oct|Nov|Des|Dec)';

// HTML -> teks satu baris (tanpa script/style/tag)
export function teksHtml(html) {
  return String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
}
function tanggalDi(teks) {
  const m = String(teks || '').match(new RegExp('(\\d{1,2}\\s+' + BULAN + '\\s+\\d{4})(\\s+(\\d{1,2}[:.]\\d{2}))?', 'i'));
  return m ? (m[1] + (m[4] ? ' ' + m[4] : '')).trim() : '';
}

// logammulia.com: angka "Rp" pertama setelah kata buyback yang masuk akal.
export function parseHtmlBuyback(html) {
  const teks = teksHtml(html);
  const i = teks.search(/buy\s*back/i);
  if (i < 0) return null;
  const re = /Rp\.?\s*([0-9][0-9.,]{5,})/gi;
  re.lastIndex = i;
  let m;
  while ((m = re.exec(teks.slice(0, i + 4000)))) {
    const n = angka(m[1].replace(/[,.]\d{2}$/, ''));
    if (wajar(n)) return { harga: n, tanggal_sumber: tanggalDi(teks.slice(Math.max(0, i - 400), i + 1500)) };
  }
  return null;
}
// galeri24.co.id: "Diperbarui Jumat, 11 Desember 2026 Harga ANTAM Berat Harga Jual Harga Buyback 0.5 Rp.. Rp.. 1 Rp2.523.000 Rp2.187.000 ..."
// Hanya tabel "Harga ANTAM" persis (bukan ANTAM MULIA RETRO / BATIK / NON PEGADAIAN).
export function parseGaleri24(html) {
  const teks = teksHtml(html);
  const i = teks.search(/Harga ANTAM Berat Harga Jual Harga Buyback/i);
  if (i < 0) return null;
  const blok = teks.slice(i, i + 1500).split(/Diperbarui/i)[0];
  const m = blok.match(/(?:^|\s)1(?:[.,]0+)?\s+Rp\.?\s*([0-9.,]+)\s+Rp\.?\s*([0-9.,]+)/);
  if (!m) return null;
  const n = angka(m[2]);
  if (!wajar(n)) return null;
  return { harga: n, tanggal_sumber: tanggalDi(teks.slice(Math.max(0, i - 80), i)) };
}
// anekalogam.co.id: "Emas LM Harga kami jual Harga kami beli 0.5gram Rp .. Rp .. 1gram Rp 2.465.000 Rp 2.200.000 ..."
export function parseAnekaLogam(html) {
  const teks = teksHtml(html);
  const i = teks.search(/Harga kami jual Harga kami beli/i);
  if (i < 0) return null;
  const m = teks.slice(i, i + 1500).match(/(?:^|\s)1\s*gr(?:am)?\s+Rp\.?\s*([0-9.,]+)\s+Rp\.?\s*([0-9.,]+)/i);
  if (!m) return null;
  const n = angka(m[2]);
  if (!wajar(n)) return null;
  const t = teks.match(/Terakhir Diperbarui:?\s*([^*]{6,40})/i);
  return { harga: n, tanggal_sumber: tanggalDi(t ? t[1] : '') };
}
const PARSER = { logammulia: parseHtmlBuyback, galeri24: parseGaleri24, anekalogam: parseAnekaLogam };

async function ambilSatu(fetchLuar, s) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
  try {
    // User-Agent browser biasa: beberapa situs menolak UA yang tidak dikenal
    const res = await fetchLuar(s.url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'id-ID,id;q=0.9' }, signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const hasil = PARSER[s.parse](await res.text());
    if (!hasil) throw new Error('harga tidak ditemukan');
    return hasil;
  } finally { if (t) clearTimeout(t); }
}

// Ambil harga terbaru dari sumber, simpan, kembalikan { ok, emas, baru, catatan }.
// Gagal semua: emas = harga terakhir yang tersimpan (bisa null) + catatan alasan.
export async function cekHargaEmas(cfg, fetchLuar, nowIso) {
  const catatan = [];
  for (const s of SUMBER_EMAS) {
    try {
      const h = await ambilSatu(fetchLuar, s);
      const emas = await rpc(cfg, 'kantong_harga_emas_simpan', { p_harga: h.harga, p_tanggal: nowIso, p_sumber: s.nama + (h.tanggal_sumber ? ' · ' + h.tanggal_sumber : '') });
      return { ok: true, data: { emas, baru: true, catatan } };
    } catch (e) { catatan.push(s.nama + ': ' + String(e && e.message ? e.message : e).slice(0, 120)); }
  }
  console.error('harga emas: semua sumber gagal', catatan.join(' | '));
  let emas = null;
  try { emas = await rpc(cfg, 'kantong_harga_emas_terakhir', {}); } catch (e) { /* abaikan */ }
  return { ok: true, data: { emas, baru: false, catatan } };
}
export async function hargaEmasTerakhir(cfg) {
  try { return await rpc(cfg, 'kantong_harga_emas_terakhir', {}); } catch (e) { return null; }
}
