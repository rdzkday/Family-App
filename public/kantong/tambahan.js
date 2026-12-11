/* Kantong — helper bersama halaman tambahan (Kantong Mini & Brangkas). Hanya dipakai kantong/mini/ & kantong/brangkas/.
   Skrip biasa (bukan modul). Data diambil langsung dari server (perlu online), tidak lewat antrean offline. */
'use strict';

function tbAktif(id) { return !!S.boot && C.fiturAktif(S.boot.fitur || null, id); }
function tbMati(el, nama) {
  el.innerHTML = pageHead(nama, '', '', 'href="../" aria-label="Kembali ke Kantong"') +
    '<div class="card"><p class="muted" style="margin:0">' + esc(nama) + ' belum aktif untuk rumah tangga ini. Minta admin menyalakannya di Panel Admin › Fitur.</p></div>';
}
function tbHead(title, sub, actions, back) { return pageHead(title, sub, actions, back || 'href="../" aria-label="Kembali ke Kantong"'); }
// input rupiah (titik ribuan otomatis)
function rpField(id, label, val, ph) {
  return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" class="input num" inputmode="numeric" autocomplete="off" placeholder="' + (ph || '0') + '" value="' + (val ? fmt(val) : '') + '" data-rp></div>';
}
function bindRp(root) {
  $$('[data-rp]', root).forEach(function (i) {
    i.addEventListener('input', function () { var n = parseNum(i.value); i.value = n ? fmt(n) : ''; });
  });
}
function nilaiRp(root, id) { var i = $('#' + id, root); return i ? parseNum(i.value) : 0; }
function nilaiDes(root, id) { var i = $('#' + id, root); return i ? Number(String(i.value || '').replace(',', '.')) || 0 : 0; }
function teksField(id, label, val, ph, type) {
  return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" class="input" ' + (type ? 'type="' + type + '" ' : '') + 'autocomplete="off" placeholder="' + esc(ph || '') + '" value="' + esc(val == null ? '' : val) + '"></div>';
}
function segHtml(attr, opsi, pilih) {
  return '<div class="seg" role="group">' + opsi.map(function (o) {
    return '<button type="button" ' + attr + '="' + esc(o[0]) + '" aria-pressed="' + (o[0] === pilih) + '">' + esc(o[1]) + '</button>';
  }).join('') + '</div>';
}
function chipHtml(attr, id, label, on, warna) {
  return '<button type="button" class="chip" ' + attr + '="' + esc(id) + '" aria-pressed="' + !!on + '"' + (warna ? ' style="--c:' + warna + '"' : '') + '>' +
    (warna ? '<span class="dot" style="background:' + warna + '"></span>' : '') + esc(label) + '</button>';
}
// kantong dompet asli yang boleh dipakai user. pribadiSaja: hanya buku pribadinya.
function tbDompet(pribadiSaja) {
  var u = me();
  return db().Kantong.filter(function (k) { return C.bool(k.aktif) && canWrite(k.buku) && (!pribadiSaja || k.buku === u.buku); })
    .sort(function (a, b) { return (b.buku === u.buku) - (a.buku === u.buku) || a.urutan - b.urutan; });
}
function dompetChips(attr, pilih, pribadiSaja, tanpaLabel) {
  var ks = tbDompet(pribadiSaja), saldo = (S.boot && S.boot.saldo) || {};
  return '<div class="chips wrap" role="group">' + chipHtml(attr, '', tanpaLabel || 'Tanpa dompet', !pilih) + ks.map(function (k) {
    return '<button type="button" class="chip" ' + attr + '="' + esc(k.id) + '" aria-pressed="' + (pilih === k.id) + '" style="--c:' + bukuColor(k.buku) + '"><span class="dot" style="background:' + bukuColor(k.buku) + '"></span>' +
      esc(k.nama) + ' <span class="faint num">' + compactRp(saldo[k.id] || 0) + '</span></button>';
  }).join('') + '</div>';
}
function compactRp(n) {
  var a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 1e9) return s + (a / 1e9).toFixed(1).replace('.', ',') + ' M';
  if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' jt';
  if (a >= 1e3) return s + Math.round(a / 1e3) + ' rb';
  return s + fmt(a);
}
function tbTanggal(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? (+p[2]) + ' ' + BULAN[+p[1] - 1].slice(0, 3) + ' ' + p[0] : iso; }
function tbErr(e) { return e && e.offline ? 'Tidak ada koneksi. Kantong Mini & Brangkas perlu online.' : (e && e.message) || 'Gagal'; }
// panggil server; setelah berhasil, sinkron dompet (saldo) di belakang
function tbCall(action, payload, btn) {
  if (btn) { btn.disabled = true; btn.dataset.teks = btn.textContent; btn.textContent = 'Menyimpan…'; }
  return rpc(action, payload).then(function (d) {
    if (btn) { btn.disabled = false; btn.textContent = btn.dataset.teks; }
    sync();
    return d;
  }, function (e) {
    if (btn) { btn.disabled = false; btn.textContent = btn.dataset.teks; }
    throw e;
  });
}
// unduh / bagikan file teks (CSV)
function tbUnduh(nama, isi, tipe) {
  var blob = new Blob(['﻿' + isi], { type: tipe || 'text/csv;charset=utf-8' });
  try {
    var file = new File([blob], nama, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: nama }).catch(function () {}); return; }
  } catch (e) { /* lanjut unduh */ }
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function tbBagikanTeks(teks) {
  if (navigator.share) { navigator.share({ text: teks }).catch(function () {}); return; }
  window.open('https://wa.me/?text=' + encodeURIComponent(teks), '_blank', 'noopener');
}
