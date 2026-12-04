/*
 * Harga emas untuk Brangkas: harga BUYBACK Antam per gram (yang diterima saat menjual).
 * Hanya diambil saat user menekan "Cek harga terbaru" (aksi brangkas.harga_emas), tidak berjalan otomatis.
 * Tidak ada API resmi. Urutan sumber:
 *   1. logammulia.com halaman buyback (resmi, HTML; update sekitar 08.30 WIB)
 *   2. API komunitas ferryops/logam-mulia (tidak resmi): /api/price-gold-antam-sell -> [[timestamp_ms, harga], ...]
 * Hasil yang lolos cek kewajaran disimpan di public.harga_emas (kantong_harga_emas_simpan). Kalau semua gagal,
 * app memakai harga terakhir berlabel "per tanggal X" dan user bisa mengisi harga manual.
 */
import { rpc } from './store.mjs';

export const SUMBER_EMAS = [
  { nama: 'logammulia.com', url: 'https://www.logammulia.com/id/sell/gold', jenis: 'html' },
  { nama: 'logam-mulia.vercel.app (komunitas, tidak resmi)', url: 'https://logam-mulia.vercel.app/api/price-gold-antam-sell', jenis: 'json' }
];
const MIN = 500000, MAKS = 20000000;   // batas wajar rupiah per gram
const wajar = (n) => Number.isFinite(n) && n >= MIN && n <= MAKS;
const angka = (s) => Number(String(s).replace(/[^0-9]/g, ''));

// Cari harga buyback 1 gram di HTML: angka "Rp" pertama setelah kata buyback yang masuk akal.
export function parseHtmlBuyback(html) {
  const teks = String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const i = teks.search(/buy\s*back/i);
  if (i < 0) return null;
  const re = /Rp\.?\s*([0-9][0-9.,]{5,})/gi;
  re.lastIndex = i;
  let m;
  while ((m = re.exec(teks.slice(0, i + 4000)))) {
    const n = angka(m[1].replace(/[,.]\d{2}$/, ''));
    if (wajar(n)) {
      const tgl = teks.slice(Math.max(0, i - 400), i + 1500).match(/(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}[^0-9]{0,6}(\d{1,2}[:.]\d{2})?)/);
      return { harga: n, tanggal_sumber: tgl ? tgl[1].trim() : '' };
    }
  }
  return null;
}
export function parseJsonKomunitas(data) {
  if (!Array.isArray(data) || !data.length) return null;
  const last = data.filter((x) => Array.isArray(x) && x.length >= 2).sort((a, b) => Number(a[0]) - Number(b[0])).pop();
  if (!last || !wajar(Number(last[1]))) return null;
  return { harga: Math.round(Number(last[1])), tanggal_sumber: new Date(Number(last[0])).toISOString() };
}

async function ambilSatu(fetchLuar, s) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const t = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
  try {
    const res = await fetchLuar(s.url, { headers: { 'User-Agent': 'Mozilla/5.0 (FamilyApp harga emas)', Accept: s.jenis === 'json' ? 'application/json' : 'text/html' }, signal: ctrl ? ctrl.signal : undefined });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const hasil = s.jenis === 'json' ? parseJsonKomunitas(JSON.parse(await res.text())) : parseHtmlBuyback(await res.text());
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
  let emas = null;
  try { emas = await rpc(cfg, 'kantong_harga_emas_terakhir', {}); } catch (e) { /* abaikan */ }
  return { ok: true, data: { emas, baru: false, catatan } };
}
export async function hargaEmasTerakhir(cfg) {
  try { return await rpc(cfg, 'kantong_harga_emas_terakhir', {}); } catch (e) { return null; }
}
