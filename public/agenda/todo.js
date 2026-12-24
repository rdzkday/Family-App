/* Agenda — To-do & catatan rumah tangga: data, baris, sheet, dan tab To-do.
   Skrip biasa (bukan modul): nama top-level dipakai bersama file js/ lain. Urutan muat ada di tiap index.html halaman. */
'use strict';

// ================= to-do rumah tangga =================
// Sumber kebenaran: S.todos (dari server, aksi todo.list). Perubahan lewat outbox, sama seperti transaksi.
function todos() { return S.todos || []; }
function findTodo(id) { return todos().filter(function (t) { return t.id === id; })[0] || null; }
function upsertTodoLocal(t) {
  var list = todos(), i = -1;
  for (var k = 0; k < list.length; k++) if (list[k].id === t.id) i = k;
  if (i >= 0) list[i] = t; else list.push(t);
  S.todos = list;
}
function todoPemilikList() {
  return db().Users.map(function (u) { return { id: u.id, nama: u.nama, warna: bukuColor(u.buku) }; })
    .concat([{ id: C.TODO_BERSAMA, nama: 'Bersama', warna: 'var(--b-rt)' }]);
}
function todoPemilikInfo(id) {
  return todoPemilikList().filter(function (p) { return p.id === id; })[0] || { id: id, nama: id, warna: 'var(--surface-3)' };
}
function canWriteTodo(t) { return C.canWriteTodo(me(), t); }
// To-do = tugas tanpa waktu (tercatat tanggal dibuat). Agenda = punya tanggal/jam, tampil di Kalender & Google Calendar.
function isAgenda(t) { return C.todoTipe(t) !== 'catatan' && !!t.tanggal; }
function isTugas(t) { return C.todoTipe(t) === 'todo' && !t.tanggal; }
function todoDibuatLabel(t) {
  var d = String(t.dibuat || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
  var l = dayLabel(d);
  return 'Dibuat ' + (l === 'Hari ini' || l === 'Kemarin' ? l.toLowerCase() : l) + (d.slice(0, 4) !== todayISO().slice(0, 4) ? ' ' + d.slice(0, 4) : '');
}
// To-do berjam: notifikasi HP sekali di jam itu, yang pertama tiba setelah to-do dibuat/diubah (aturan sama dengan push.mjs)
function todoIngatTanggal(t) {
  var ms = Date.parse(t.diubah || t.dibuat || ''), d = isNaN(ms) ? new Date() : new Date(ms);
  var iso = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  return t.jam < pad(d.getHours()) + ':' + pad(d.getMinutes()) ? C.addDays(iso, 1) : iso;
}
function todoJamLabel(t) {
  if (t.tanggal || !t.jam) return '';
  return (!C.bool(t.selesai) && todoIngatTanggal(t) === C.addDays(todayISO(), 1) ? 'Besok ' : '') + String(t.jam).replace(':', '.');
}
function todoIngatTeks(pemilik, jam) {
  var siapa = pemilik === C.TODO_BERSAMA ? 'Kalian' : pemilik === me().id ? 'Kamu' : userName(pemilik);
  return siapa + ' diingatkan ' + (jam < nowHM() ? 'besok' : 'hari ini') + ' jam ' + jam.replace(':', '.');
}
// To-do hanya untuk satu orang: diri sendiri atau pasangan (diri sendiri di urutan pertama).
// To-do lama milik "Bersama" tetap tampil di kedua daftar.
function todoOrang() {
  var aku = me().id;
  return db().Users.slice().sort(function (a, b) { return (a.id === aku ? 0 : 1) - (b.id === aku ? 0 : 1); });
}
function todoUntuk() {
  var id = S.prefs.todoUntuk;
  return db().Users.some(function (u) { return u.id === id; }) ? id : me().id;
}
function todoUntukNama(id) { return id === me().id ? 'Untukku' : 'Untuk ' + userName(id); }
function tugasUntuk(id) { return todos().filter(function (t) { return isTugas(t) && (t.pemilik === id || t.pemilik === C.TODO_BERSAMA); }); }
// pembuat catatan (baris lama tanpa pembuat: pemiliknya)
function catatanPembuat(t) {
  var id = t.oleh || t.pemilik;
  return { id: id, nama: todoPemilikInfo(id).nama, warna: todoPemilikInfo(id).warna };
}
function catatanTag(t) { var p = catatanPembuat(t); return '<span class="tag" style="--c:' + p.warna + '"><i></i>' + esc(p.nama) + '</span>'; }
function todoFilter() { return S.prefs.todoFilter || 'untukku'; }
function todoMatch(t, f) {
  if (f === 'semua') return true;
  if (f === 'bersama') return t.pemilik === C.TODO_BERSAMA;
  return canWriteTodo(t);                       // Untukku = milikku + bersama
}
function todoDefaultPemilik() { return todoFilter() === 'bersama' ? C.TODO_BERSAMA : me().id; }
function nowHM() { var d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function todoTerlewat(t) {
  if (C.bool(t.selesai) || !t.tanggal) return false;
  var today = todayISO();
  return t.tanggal < today || (t.tanggal === today && !!t.jam && t.jam < nowHM());
}
function todoWaktuLabel(t) {
  if (!t.tanggal) return '';
  var today = todayISO(), lbl;
  if (t.tanggal === today) lbl = 'Hari ini';
  else if (t.tanggal === C.addDays(today, 1)) lbl = 'Besok';
  else if (t.tanggal === C.addDays(today, -1)) lbl = 'Kemarin';
  else {
    var d = dateObj(t.tanggal);
    lbl = HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3) + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
  }
  return lbl + (t.jam ? ' ' + t.jam : ' · seharian');
}
function todoSorted(list) {
  // yang punya waktu dulu (paling dekat di atas), lalu tanpa waktu (terbaru di atas)
  return list.slice().sort(function (a, b) {
    var ka = a.tanggal ? 0 : 1, kb = b.tanggal ? 0 : 1;
    if (ka !== kb) return ka - kb;
    if (!ka) { var sa = a.tanggal + 'T' + (a.jam || ''), sb = b.tanggal + 'T' + (b.jam || ''); if (sa !== sb) return sa < sb ? -1 : 1; }
    else if ((a.jam || '') !== (b.jam || '')) { if (!a.jam || !b.jam) return a.jam ? -1 : 1; return a.jam < b.jam ? -1 : 1; }   // to-do berjam dulu, urut jam
    return String(b.dibuat || '').localeCompare(String(a.dibuat || ''));
  });
}
// status kalender per baris (UX copy dari brief: menunggu koneksi / menyinkronkan / tersinkron / gagal)
function todoStatusHtml(t) {
  if (!t.tanggal) {
    var dl = todoDibuatLabel(t), jl = todoJamLabel(t);
    return (jl ? '<span class="td-st jam">' + ICON.clock + esc(jl) + '</span>' : '') + (dl ? '<span class="td-st">' + esc(dl) + '</span>' : '');
  }
  var waktu = esc(todoWaktuLabel(t));
  if (t._pending) {
    var sedang = S.syncing || !S.lastError;
    return '<span class="td-st wait">' + ICON.clock + waktu + ' · ' + (sedang ? 'Menyinkronkan…' : 'Menunggu koneksi') + '</span>';
  }
  if (C.todoTidakDikirimLewat(t, todayISO())) return '<span class="td-st">' + ICON.cal + waktu + ' · Tidak dikirim (sudah lewat)</span>';
  if (t.gcal_status === 'gagal') return '<span class="td-st bad">' + ICON.calx + waktu + '</span>';
  if (t.gcal_status === 'ok') return '<span class="td-st ok">' + ICON.cal + waktu + '</span>';
  return '<span class="td-st">' + ICON.cal + waktu + '</span>';
}
var IKON_HAPUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
function todoRow(t) {
  var bisa = canWriteTodo(t), selesai = C.bool(t.selesai), p = todoPemilikInfo(t.pemilik);
  if (C.todoTipe(t) === 'catatan') return catatanRow(t);
  var tags = C.todoTipe(t) === 'evaluasi' ? '<span class="tag" style="--c:#FCD34D"><i></i>Evaluasi</span>' : '';
  if (isTugas(t) && t.pemilik !== C.TODO_BERSAMA) {
    if (t.oleh && t.oleh !== t.pemilik) tags += '<span class="tag">dari ' + esc(userName(t.oleh)) + '</span>';
  } else if (t.pemilik !== me().id) tags += '<span class="tag" style="--c:' + p.warna + '"><i></i>' + esc(p.nama) + '</span>';
  if (selesai && t.pemilik === C.TODO_BERSAMA && t.selesai_oleh) tags += '<span class="tag">oleh ' + esc(userName(t.selesai_oleh)) + '</span>';
  var gagal = !t._pending && t.gcal_status === 'gagal' && C.todoPerluEvent(t);
  var lewatNetral = gagal && C.todoTidakDikirimLewat(t, todayISO());
  return '<div class="todo-row' + (selesai ? ' done' : '') + (todoTerlewat(t) ? ' late' : '') + '">' +
    '<button type="button" class="todo-chk" role="checkbox" aria-checked="' + selesai + '" data-tdone="' + esc(t.id) + '" aria-label="' + (selesai ? 'Batalkan selesai' : 'Tandai selesai') + ': ' + esc(t.judul) + '"' + (bisa ? '' : ' disabled') + '></button>' +
    '<div class="todo-main" role="button" tabindex="0" data-todo="' + esc(t.id) + '"><span class="t1">' + esc(t.judul) + '</span>' +
    (String(t.isi || '').trim() ? '<span class="note-more">' + esc(clRingkas(t.isi).slice(0, 90)) + '</span>' : '') +
    '<span class="t2">' + todoStatusHtml(t) + clProgresHtml(t.isi) + tags + '</span>' +
    (gagal ? '<button type="button" class="td-retry" data-tretry="' + esc(t.id) + '"' + (bisa ? '' : ' disabled') + '>' + (lewatNetral ? ICON.cal + 'Kirim ke kalender' : ICON.calx + 'Gagal masuk kalender. Coba lagi') + '</button>' : '') +
    '</div>' +
    // pomodoro (hanya halaman Agenda): to-do untukku & Bersama yang belum selesai
    (typeof Pomo !== 'undefined' && isTugas(t) && !selesai && (t.pemilik === me().id || t.pemilik === C.TODO_BERSAMA) ? '<button type="button" class="todo-pomo' + (Pomo.p && Pomo.p.id === t.id ? ' aktif' : '') + '" data-tpomo="' + esc(t.id) + '" aria-label="Pomodoro: ' + esc(t.judul) + '">' + IKON_TIMER + '</button>' : '') +
    // hapus langsung dari daftar: hanya to-do yang boleh diubah (agenda & evaluasi tetap lewat sheet, karena event kalendernya ikut terhapus)
    (bisa && isTugas(t) ? '<button type="button" class="todo-del" data-tdel="' + esc(t.id) + '" aria-label="Hapus: ' + esc(t.judul) + '">' + IKON_HAPUS + '</button>' : '') +
    '</div>';
}
function catatanRow(t) {
  var isi = String(t.isi || t.judul), waktu = catatanWaktuLabel(t);
  var sisa = isi.indexOf('\n') >= 0 ? clRingkas(isi.slice(isi.indexOf('\n') + 1)) : '';
  return '<div class="todo-row note"><span class="note-ic" aria-hidden="true">' + ICON.note + '</span>' +
    '<div class="todo-main" role="button" tabindex="0" data-todo="' + esc(t.id) + '"><span class="t1">' + esc(catatanJudul(t)) + '</span>' +
    '<span class="t2">' + (sisa ? '<span class="note-more">' + esc(sisa.slice(0, 90)) + '</span>' : '') +
    catatanTag(t) + clProgresHtml(isi) + (waktu ? '<span class="td-st">' + esc(waktu) + '</span>' : '') + '</span></div></div>';
}
// "Diedit hari ini 14.05" / "Dibuat Sen, 3 Des" — waktu lokal dari stempel ISO (UTC) dibuat/diubah
function catatanWaktuLabel(t) {
  var dib = Date.parse(t.dibuat || ''), diu = Date.parse(t.diubah || '');
  var ts = isNaN(diu) ? dib : diu;
  if (isNaN(ts)) return '';
  var edit = !isNaN(dib) && !isNaN(diu) && diu - dib > 60000;
  var d = new Date(ts), iso = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  var l = dayLabel(iso);
  if (l === 'Hari ini' || l === 'Kemarin') l = l.toLowerCase() + ' ' + pad(d.getHours()) + '.' + pad(d.getMinutes());
  else if (iso.slice(0, 4) !== todayISO().slice(0, 4)) l += ' ' + iso.slice(0, 4);
  return (edit ? 'Diedit ' : 'Dibuat ') + l;
}
// ---------- checklist di teks (catatan & deskripsi to-do) ----------
// Disimpan sebagai teks biasa: baris diawali "☐ " (belum) atau "☑ " (sudah). Tanpa perubahan skema/server.
// Ketikan "- [ ]", "[ ]", "[]", "[x]" di awal baris diubah otomatis jadi ☐/☑ saat disimpan.
var CL_RE = /^(\s*)([☐☑])\s?(.*)$/;
function clBaris(teks) {
  return String(teks || '').split('\n').map(function (l) {
    var m = CL_RE.exec(l);
    return m ? { cek: m[2] === '☑', teks: m[3] } : { cek: null, teks: l };
  });
}
function clHitung(teks) {
  var b = clBaris(teks).filter(function (x) { return x.cek !== null; });
  return { total: b.length, done: b.filter(function (x) { return x.cek; }).length };
}
function clNormal(teks) {
  return String(teks || '').split('\n').map(function (l) {
    return l.replace(/^(\s*)(?:[-*]\s*)?\[\s?\]\s*/, '$1☐ ').replace(/^(\s*)(?:[-*]\s*)?\[[xX]\]\s*/, '$1☑ ').replace(/^(\s*)([☐☑])(?=\S)/, '$1$2 ');
  }).join('\n');
}
function clLepas(l) { return String(l || '').replace(/^\s*[☐☑]\s?/, ''); }
// judul catatan = baris pertama tanpa tanda checklist
function catatanJudulDari(isi) {
  var ls = String(isi || '').split('\n').map(function (l) { return clLepas(l).replace(/\s+/g, ' ').trim(); });
  return (ls[0] || ls.filter(Boolean)[0] || '').slice(0, 120);
}
function catatanJudul(t) { return clLepas(t.judul) || catatanJudulDari(t.isi); }
// ringkasan 1 baris untuk daftar: isi selain baris pertama (catatan) / deskripsi (to-do)
function clRingkas(teks) {
  return clBaris(teks).map(function (b) { return b.teks.trim(); }).filter(Boolean).join(' · ');
}
function clProgresHtml(teks) {
  var h = clHitung(teks);
  return h.total ? '<span class="td-st cl-prog' + (h.done === h.total ? ' ok' : '') + '">' + ICON.check + h.done + '/' + h.total + '</span>' : '';
}
// isi panjang/berdeskripsi dibuka dulu dalam mode lihat; to-do pendek tanpa deskripsi langsung ke form ubah (seperti sebelumnya)
function todoPerluLihat(t) {
  if (C.todoTipe(t) === 'catatan') return true;
  return !!String(t.isi || '').trim() || String(t.judul || '').length > 60;
}
// Enter di baris checklist → baris baru ikut "☐ "; Enter di item kosong → keluar dari checklist
function clPasangEditor(ta, onChange) {
  function lanjut(e) {
    if (e.type === 'keydown' ? (e.key !== 'Enter' || e.shiftKey || e.isComposing) : (e.inputType !== 'insertLineBreak' && e.inputType !== 'insertParagraph')) return;
    var v = ta.value, s = ta.selectionStart;
    if (s !== ta.selectionEnd) return;
    var ls = v.lastIndexOf('\n', s - 1) + 1, baris = v.slice(ls, s), m = /^(\s*)[☐☑]\s?/.exec(baris);
    if (!m) return;
    e.preventDefault();
    var sisa = v.slice(s).split('\n')[0];
    if (!baris.slice(m[0].length).trim() && !sisa.trim()) ta.setRangeText(m[1], ls, s, 'end');
    else ta.setRangeText('\n' + m[1] + '☐ ', s, s, 'end');
    onChange(ta.value);
  }
  ta.addEventListener('keydown', lanjut);
  ta.addEventListener('beforeinput', lanjut);
}
// tombol Checklist: jadikan/lepas baris yang dipilih (atau baris kursor) sebagai item checklist
function clToggleBaris(ta) {
  var v = ta.value, a = ta.selectionStart, b = ta.selectionEnd;
  var ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', b); if (le < 0) le = v.length;
  var lines = v.slice(ls, le).split('\n');
  var ada = lines.some(function (l) { return CL_RE.test(l); });
  var lepas = ada && lines.every(function (l) { return !l.trim() || CL_RE.test(l); });
  var baru = lines.map(function (l) {
    if (lepas) return l.replace(/^(\s*)[☐☑]\s?/, '$1');
    if (CL_RE.test(l) || (!l.trim() && lines.length > 1)) return l;
    return l.replace(/^(\s*)/, '$1☐ ');
  });
  ta.focus();
  ta.setRangeText(baru.join('\n'), ls, le, 'end');
  return ta.value;
}
function clEditorHtml(id, label, val, ph, dis, rows) {
  return '<div class="field" style="margin-top:4px"><div class="cl-lbl"><label for="' + id + '">' + label + '</label>' +
    (dis ? '' : '<button type="button" class="cl-tool" data-cltool="' + id + '" aria-label="Jadikan checklist">' + '<span class="cl-box" aria-hidden="true"></span>Checklist</button>') + '</div>' +
    '<textarea id="' + id + '" class="input" rows="' + (rows || 6) + '" maxlength="2000" placeholder="' + ph + '"' + dis + '>' + esc(val) + '</textarea></div>';
}
// isi teks + checklist untuk mode lihat. judul = baris pertama dicetak tebal (khusus catatan)
function clLihatHtml(teks, opsi) {
  var baris = clBaris(teks), dis = opsi.bisa ? '' : ' disabled';
  // spasi kosong berlebih di awal/akhir dibuang
  return '<div class="nv">' + baris.map(function (b, i) {
    if (i === 0 && opsi.lewatiPertama) return '';
    if (b.cek === null) {
      if (!b.teks.trim()) return '<div class="nv-gap"></div>';
      return '<p class="nv-p' + (i === 0 && opsi.judulPertama ? ' nv-h' : '') + '">' + esc(b.teks) + '</p>';
    }
    return '<button type="button" class="nv-item" role="checkbox" aria-checked="' + b.cek + '" data-nvi="' + i + '"' + dis + '>' +
      '<span class="cl-box" aria-hidden="true"></span><span class="nv-t">' + esc(b.teks || ' ') + '</span></button>';
  }).join('') + '</div>';
}
// ubah satu baris teks (centang/tambah item) lalu simpan seluruh baris to-do apa adanya
function todoSimpanTeks(t, teks) {
  var catatan = C.todoTipe(t) === 'catatan';
  teks = clNormal(teks);
  if (teks.length > 2000) { toast('Teks terlalu panjang (maks 2000 karakter)', true); return false; }
  var payload = { id: t.id, tipe: C.todoTipe(t), judul: catatan ? catatanJudulDari(teks) : t.judul, isi: teks, pemilik: t.pemilik,
    tanggal: t.tanggal || '', jam: t.jam || '', durasi: t.durasi };
  try { payload = C.cleanTodo(payload, db(), me(), t); } catch (e) { toast(e.message, true); return false; }
  enqueue('todo.save', payload);
  return true;
}
function clToggleItem(t, i) {
  var lines = String(t.isi || '').split('\n'), m = CL_RE.exec(lines[i] || '');
  if (!m) return false;
  lines[i] = m[1] + (m[2] === '☑' ? '☐ ' : '☑ ') + m[3];
  return todoSimpanTeks(t, lines.join('\n'));
}
function clTambahItem(t, teks) {
  var lines = String(t.isi || '').split('\n'), last = -1;
  lines.forEach(function (l, k) { if (CL_RE.test(l)) last = k; });
  var item = '☐ ' + teks.replace(/\s+/g, ' ').trim();
  if (last < 0) lines.push(item); else lines.splice(last + 1, 0, item);
  return todoSimpanTeks(t, lines.join('\n').replace(/^\n+/, ''));
}
function bindTodoRows(root) {
  if (!root) return;
  $$('[data-tdone]', root).forEach(function (b) { b.addEventListener('click', function () { toggleTodoDone(findTodo(b.getAttribute('data-tdone'))); }); });
  $$('[data-todo]', root).forEach(function (el) {
    var buka = function (e) {
      if (e.target.closest && e.target.closest('[data-tretry]')) return;
      var t = findTodo(el.getAttribute('data-todo'));
      if (t) openTodoSheet(t);
    };
    el.addEventListener('click', buka);
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka(e); } });
  });
  $$('[data-tdel]', root).forEach(function (b) { b.addEventListener('click', function () {
    var i = $$('[data-tdel]', root).indexOf(b);
    hapusTodoLangsung(findTodo(b.getAttribute('data-tdel')));
    var sisa = $$('[data-tdel]', root), next = sisa[Math.min(i, sisa.length - 1)];   // fokus keyboard tidak hilang
    if (next) next.focus({ preventScroll: true });
  }); });
  $$('[data-tretry]', root).forEach(function (b) { b.addEventListener('click', function (e) {
    e.stopPropagation();
    var t = findTodo(b.getAttribute('data-tretry'));
    if (!t || !canWriteTodo(t)) return;
    enqueue('todo.sync', { id: t.id }); toast('Mencoba masuk ke kalender lagi…');
  }); });
}
// Hapus langsung dari daftar, bisa diurungkan. Baris disembunyikan dulu; todo.delete baru dikirim setelah waktu urungkan habis
// (server menolak menyimpan ulang to-do yang sudah dihapus) atau saat app ditinggalkan.
var HAPUS_JEDA = 5000, hapusTunda = null;   // { id, timer }
function hapusTodoLangsung(t) {
  if (!t || !canWriteTodo(t)) return;
  hapusTodoKirim();
  hapusTunda = { id: t.id, timer: setTimeout(hapusTodoKirim, HAPUS_JEDA) };
  refresh();
  toast('To-do dihapus');
  var el = $('#toast'), b = document.createElement('button');
  b.type = 'button'; b.className = 'toast-aksi'; b.textContent = 'Urungkan';
  b.addEventListener('click', function () {
    if (!hapusTunda || hapusTunda.id !== t.id) return;
    clearTimeout(hapusTunda.timer); hapusTunda = null;
    refresh(); toast('To-do dikembalikan');
  });
  el.appendChild(b);
  clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.className = 'toast'; b.remove(); }, HAPUS_JEDA);
}
function hapusTodoKirim() {
  if (!hapusTunda) return;
  var id = hapusTunda.id; clearTimeout(hapusTunda.timer); hapusTunda = null;
  if (S.conn && findTodo(id)) enqueue('todo.delete', { id: id });
}
window.addEventListener('pagehide', hapusTodoKirim);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') hapusTodoKirim(); });
function toggleTodoDone(t) {
  if (!t) return;
  if (!canWriteTodo(t)) { toast('To-do ini milik ' + todoPemilikInfo(t.pemilik).nama + ', hanya bisa dilihat', true); return; }
  var selesai = !C.bool(t.selesai);
  enqueue('todo.done', { id: t.id, selesai: selesai });
  toast(selesai ? 'Selesai: ' + t.judul : 'Dikembalikan ke daftar');
}
// simpan dari form cepat maupun sheet; validasi memakai aturan yang sama dengan server
function simpanTodo(f, existing, errEl) {
  var tipe = f.tipe || 'todo', waktu = tipe === 'evaluasi' || (tipe === 'todo' && f.aturWaktu);
  var isiBaru = clNormal(tipe === 'catatan' || f.pakaiDesk !== false ? f.isi || '' : '');
  var payload = { id: f.id || uid(), tipe: tipe, judul: tipe === 'catatan' ? catatanJudulDari(isiBaru) : f.judul, isi: isiBaru, pemilik: f.pemilik,
    tanggal: waktu ? f.tanggal : '', jam: waktu ? (f.seharian ? '' : f.jam) : (tipe === 'todo' ? f.jamTodo || '' : ''), durasi: f.durasi, ke_gcal: waktu ? f.keGcal !== false : true };
  try { payload = C.cleanTodo(payload, db(), me(), existing); }
  catch (e) { if (errEl) errEl.textContent = e.message; else toast(e.message, true); return null; }
  if (errEl) errEl.textContent = '';
  enqueue('todo.save', payload);
  if (tipe === 'catatan') toast(existing ? 'Catatan diperbarui' : 'Catatan tersimpan');
  else if (existing && existing.tanggal && !payload.tanggal) toast('Jadi to-do tanpa waktu.' + (existing.gcal_event_id ? ' Event kalender ikut dihapus.' : ''));
  else if (payload.tanggal) toast((existing ? 'Agenda diperbarui' : 'Agenda tersimpan') + (payload.ke_gcal ? '. Masuk ke Google Calendar.' : '. Hanya di app, tidak masuk Google Calendar.'));
  else toast((existing ? 'Perubahan disimpan' : 'Tersimpan') + (payload.jam && !(existing && C.bool(existing.selesai)) ? '. ' + todoIngatTeks(payload.pemilik, payload.jam) : ''));
  return payload;
}
var TODO_DURASI_PILIHAN = [[15, '15 mnt'], [30, '30 mnt'], [45, '45 mnt'], [60, '1 jam'], [90, '1,5 jam'], [120, '2 jam'], [180, '3 jam']];
function openTodoSheet(t, init) {
  var editable = !t || canWriteTodo(t);
  var now = new Date(), jamDefault = pad((now.getHours() + 1) % 24) + ':00';
  var f = t
    ? { id: t.id, tipe: C.todoTipe(t), judul: t.judul, isi: t.isi || '', pemilik: t.pemilik, aturWaktu: !!t.tanggal, tanggal: t.tanggal || todayISO(),
      seharian: !!t.tanggal && !t.jam, jam: t.jam || jamDefault, jamTodo: t.tanggal ? '' : t.jam || '', durasi: C.num(t.durasi) || C.TODO_DURASI,
      pakaiDesk: !!String(t.isi || '').trim(), lihat: todoPerluLihat(t), keGcal: C.todoKeGcal(t) }
    : Object.assign({ id: '', tipe: 'todo', judul: '', isi: '', pemilik: todoDefaultPemilik(), aturWaktu: false, tanggal: todayISO(), seharian: false, jam: jamDefault, jamTodo: '', durasi: C.TODO_DURASI, pakaiDesk: false, lihat: false, keGcal: true }, init || {});
  if (!t && f.tipe === 'catatan') f.pemilik = C.TODO_BERSAMA;   // catatan dibaca & diubah berdua; yang tampil hanya tag pembuatnya
  if (!t && f.tipe === 'todo' && !f.aturWaktu && !(init && (init.agenda || init.pemilik))) f.pemilik = todoUntuk();
  if (f.tipe === 'evaluasi') { f.aturWaktu = true; if (!f.judul) f.judul = C.EVALUASI_JUDUL; }
  if (!t && init && init.agenda) f.aturWaktu = true;
  // to-do tidak punya waktu; agenda (aturWaktu) wajib bertanggal
  var namaDari = function () { return f.tipe === 'catatan' ? 'catatan' : f.tipe === 'evaluasi' ? 'jadwal evaluasi' : f.aturWaktu ? 'agenda' : 'to-do'; };
  var NAMA = namaDari();
  function judulSheetDari() {
    if (!t) return ({ todo: f.aturWaktu ? 'Agenda baru' : 'To-do baru', catatan: 'Catatan baru', evaluasi: 'Jadwalkan evaluasi' })[f.tipe];
    if (f.lihat) return f.tipe === 'catatan' ? 'Catatan' : 'Detail ' + NAMA;
    return editable ? 'Ubah ' + NAMA : 'Detail ' + NAMA;
  }
  openSheet(judulSheetDari(), function (sh) {
    function setJudulSheet() {
      var h = sh.el.parentNode.querySelector('.sheet-h h3'); if (h) h.textContent = judulSheetDari();
      // catatan dalam mode lihat tampil layar penuh; form ubah tetap sheet biasa
      sh.el.parentNode.classList.toggle('sheet-full', f.tipe === 'catatan' && !!f.lihat);
    }
    // ---------- mode lihat: baca dulu, centang item checklist langsung, tombol Ubah untuk masuk form ----------
    var lihatSig = '', pantau = null, tarik = null;
    function hentikanPantau() { clearInterval(pantau); clearInterval(tarik); pantau = tarik = null; }
    function drawLihat() {
      var cur = findTodo(t.id);
      if (!cur) { hentikanPantau(); sh.close(); return; }   // dihapus (oleh pasangan) saat sheet terbuka
      t = cur; lihatSig = String(cur.diubah) + '|' + cur.isi + '|' + cur.judul + '|' + cur.selesai;
      var catatan = C.todoTipe(cur) === 'catatan', teks = catatan ? String(cur.isi || cur.judul || '') : String(cur.isi || '');
      var h = clHitung(teks), p = todoPemilikInfo(cur.pemilik), selesai = C.bool(cur.selesai);
      var b0 = clBaris(teks)[0], judulCt = catatan && b0 && b0.cek === null ? b0.teks.trim() : '';
      var meta = (catatan ? catatanTag(cur) : '<span class="tag" style="--c:' + p.warna + '"><i></i>' + esc(p.nama) + '</span>') +
        (catatan ? (catatanWaktuLabel(cur) ? '<span class="td-st">' + esc(catatanWaktuLabel(cur)) + '</span>' : '') : todoStatusHtml(cur)) + clProgresHtml(teks);
      sh.el.innerHTML = (editable ? '' : '<div class="readonly-note">' + ICON.lock + '<span>' + (catatan ? 'Catatan' : 'To-do') + ' ini milik ' + esc(p.nama) + '. Hanya bisa kamu lihat.</span></div>') +
        (catatan ? (judulCt ? '<h4 class="nv-judul">' + esc(judulCt) + '</h4>' : '') :
          '<div class="nv-todo' + (selesai ? ' done' : '') + '"><button type="button" class="todo-chk" role="checkbox" aria-checked="' + selesai + '" id="nv-done" aria-label="' + (selesai ? 'Batalkan selesai' : 'Tandai selesai') + '"' + (editable ? '' : ' disabled') + '></button>' +
          '<h4 class="nv-judul">' + esc(cur.judul) + '</h4></div>') +
        '<div class="nv-meta">' + meta + '</div>' +
        (teks.trim() ? (catatan ? '' : '<div class="nv-lbl">Deskripsi</div>') + clLihatHtml(teks, { bisa: editable, judulPertama: catatan && !judulCt, lewatiPertama: !!judulCt }) : '') +
        (editable && h.total ? '<div class="nv-add"><span class="cl-box" aria-hidden="true"></span><input id="nv-add-in" class="nv-add-in" type="text" maxlength="200" placeholder="Tambah item checklist…" autocomplete="off" enterkeyhint="done" aria-label="Tambah item checklist"></div>' : '') +
        (editable ? '<div class="nv-foot"><button type="button" class="btn" id="nv-ubah">Ubah ' + NAMA + '</button></div>' : '');
      $$('[data-nvi]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        if (clToggleItem(t, +b.getAttribute('data-nvi'))) drawLihat();
      }); });
      var dn = $('#nv-done', sh.el); if (dn) dn.addEventListener('click', function () { toggleTodoDone(t); drawLihat(); });
      var add = $('#nv-add-in', sh.el);
      if (add) add.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return; e.preventDefault();
        var v = add.value.trim(); if (!v) return;
        if (clTambahItem(t, v)) { drawLihat(); var a2 = $('#nv-add-in', sh.el); if (a2) a2.focus(); }
      });
      var ub = $('#nv-ubah', sh.el); if (ub) ub.addEventListener('click', function () {
        var c = findTodo(t.id) || t;
        f.judul = c.judul; f.isi = c.isi || ''; f.pakaiDesk = !!String(c.isi || '').trim(); f.pemilik = c.pemilik;
        f.lihat = false; hentikanPantau(); setJudulSheet(); draw();
      });
      // perubahan dari pasangan (mis. sama-sama centang daftar belanja) ikut tampil tanpa tutup sheet
      if (!pantau) {
        pantau = setInterval(function () {
          if (sh.closed || !f.lihat) { hentikanPantau(); return; }
          var c = findTodo(t.id), ad = $('#nv-add-in', sh.el);
          if (!c) { drawLihat(); return; }
          if (String(c.diubah) + '|' + c.isi + '|' + c.judul + '|' + c.selesai === lihatSig) return;
          if (ad && document.activeElement === ad && ad.value) return;   // jangan ganggu yang sedang mengetik
          drawLihat(); if (ad && document.activeElement === ad) { var a3 = $('#nv-add-in', sh.el); if (a3) a3.focus(); }
        }, 1000);
        if (t.pemilik === C.TODO_BERSAMA) tarik = setInterval(function () {
          if (sh.closed) { hentikanPantau(); return; }
          if (document.visibilityState === 'visible' && !S.syncing) sync();
        }, 15000);
      }
    }
    // to-do: satu orang saja; agenda & evaluasi boleh Bersama. To-do lama milik Bersama tetap menampilkan pilihannya
    function pilihanPemilik() {
      return todoPemilikList().filter(function (p) { return p.id !== C.TODO_BERSAMA || f.aturWaktu || f.tipe !== 'todo' || (t && isTugas(t) && t.pemilik === C.TODO_BERSAMA); });
    }
    function hintText() {
      if (f.tipe === 'catatan') return f.pemilik === C.TODO_BERSAMA ? 'Bisa dibaca dan diubah berdua.' : 'Bisa dibaca berdua, hanya kamu yang bisa mengubah.';
      if (!f.aturWaktu) return f.jamTodo ? todoIngatTeks(f.pemilik, f.jamTodo) + ' lewat notifikasi, di HP yang notifikasinya aktif (Pengaturan › Agenda).' : 'Isi jam kalau mau diingatkan lewat notifikasi HP.';
      if (!f.keGcal) return 'Agenda hanya di app (Kalender Family App), tidak masuk Google Calendar.';
      var spec = C.todoEventSpec({ id: f.id || 'x', judul: f.judul || 'to-do', pemilik: f.pemilik, tanggal: f.tanggal, jam: f.seharian ? '' : f.jam, durasi: f.durasi, selesai: t ? t.selesai : false }, db());
      var kapan = todoWaktuLabel({ tanggal: f.tanggal, jam: f.seharian ? '' : f.jam });
      if (!spec.seharian) kapan += '–' + spec.akhir.slice(11);
      return 'Masuk ke Google Calendar "Rumah Kita" sebagai ' + spec.judul + ' · ' + kapan + '.';
    }
    function draw() {
      setJudulSheet();
      if (f.lihat) return drawLihat();
      var dis = editable ? '' : ' disabled';
      var pil = TODO_DURASI_PILIHAN.slice();
      if (!pil.some(function (x) { return x[0] === f.durasi; })) pil.push([f.durasi, f.durasi + ' mnt']);
      var catatan = f.tipe === 'catatan', evaluasi = f.tipe === 'evaluasi';
      sh.el.innerHTML = (editable ? '' : '<div class="readonly-note">' + ICON.lock + '<span>' + (catatan ? 'Catatan' : 'To-do') + ' ini milik ' + esc(todoPemilikInfo(f.pemilik).nama) + '. Hanya bisa kamu lihat.</span></div>') +
        (catatan
          ? clEditorHtml('td-isi', 'Catatan', f.isi, 'Tulis catatan… Ketuk Checklist untuk daftar centang, mis. belanja', dis, 8)
          : '<div class="field" style="margin-top:4px"><label for="td-judul">' + (f.aturWaktu ? 'Nama agenda' : 'Apa yang mau dikerjain?') + '</label><input id="td-judul" class="input" maxlength="120" placeholder="' + (f.aturWaktu ? 'mis. kontrol ke dokter' : 'mis. beli galon') + '" autocomplete="off" value="' + esc(f.judul) + '"' + dis + '></div>' +
            '<button type="button" class="cl-opt" role="checkbox" id="td-deskon" aria-checked="' + f.pakaiDesk + '"' + dis + '><span class="cl-box" aria-hidden="true"></span>Tambah deskripsi</button>' +
            (f.pakaiDesk ? clEditorHtml('td-desk', 'Deskripsi', f.isi, 'Detail, langkah, atau daftar yang perlu dibawa…', dis, 4) : '')) +
        (catatan ? '' : '<div class="field"><span class="lbl">Untuk</span><div class="chips wrap" role="group" aria-label="Pemilik to-do">' + pilihanPemilik().map(function (p) {
          return '<button type="button" class="chip" data-tp="' + esc(p.id) + '" aria-pressed="' + (f.pemilik === p.id) + '" style="--c:' + p.warna + '"' + dis + '><span class="dot" style="background:' + p.warna + '"></span>' + esc(p.nama) + '</button>';
        }).join('') + '</div></div>') +
        (!catatan && !evaluasi && !f.aturWaktu ? '<div class="field"><label for="td-jamtodo">Jam <span class="opsional">(opsional)</span></label><div class="td-jam-row">' +
          '<input id="td-jamtodo" class="input" type="time" step="300" value="' + esc(f.jamTodo) + '"' + dis + '>' +
          (f.jamTodo && editable ? '<button type="button" class="btn small ghost" id="td-jamhapus">Hapus jam</button>' : '') + '</div></div>' : '') +
        (f.aturWaktu && !catatan ?
          '<div class="field row2"><div><label for="td-tgl">Tanggal</label><input id="td-tgl" class="input" type="date" value="' + esc(f.tanggal) + '"' + dis + '></div>' +
          '<div><label for="td-jam">Jam</label><input id="td-jam" class="input" type="time" step="300" value="' + esc(f.jam) + '"' + (f.seharian || !editable ? ' disabled' : '') + '></div></div>' +
          toggleHtml('td-seharian', 'Seharian', 'Tanpa jam, muncul sebagai event sehari penuh', f.seharian).replace('<button ', '<button' + dis + ' ') +
          (!f.seharian ? '<div class="field"><span class="lbl">Durasi</span><div class="chips" role="group" aria-label="Durasi">' + pil.map(function (x) {
            return '<button type="button" class="chip" data-td="' + x[0] + '" aria-pressed="' + (f.durasi === x[0]) + '"' + dis + '>' + x[1] + '</button>';
          }).join('') + '</div></div>' : '') : '') +
        (f.aturWaktu && !catatan ? toggleHtml('td-gcal', 'Masukkan ke Google Calendar', f.keGcal ? 'Event dibuat di kalender "Rumah Kita"' : 'Hanya tampil di app', f.keGcal).replace('<button ', '<button' + dis + ' ') : '') +
        '<div class="hint" id="td-hint">' + esc(hintText()) + '</div>' +
        (catatan || evaluasi || !editable ? '' : '<button type="button" class="td-ubah-jenis" id="td-jenis">' + (f.aturWaktu ? 'Tidak perlu waktu? Jadikan to-do' : ICON.cal + 'Butuh tanggal & jam? Jadikan agenda') + '</button>') +
        (t && t.gcal_status === 'gagal' && C.todoPerluEvent(t) && !t._pending ? '<div class="hint" style="color:var(--todo-bad)">Terakhir gagal masuk kalender: ' + esc(t.gcal_error || 'tidak diketahui') + '</div>' : '') +
        '<div class="err" id="td-err" role="alert"></div>' +
        (editable ? '<button type="button" class="btn" id="td-save">' + (t ? 'Simpan perubahan' : 'Simpan') + '</button>' +
          (t && todoPerluLihat(t) ? '<button type="button" class="btn ghost" id="td-batal" style="margin-top:10px">Batal</button>' : '') +
          (t ? '<button type="button" class="btn danger" id="td-del">Hapus ' + NAMA + '</button>' : '') : '');
      if (!editable) return;
      var judul = $('#td-judul', sh.el), isi = $('#td-isi', sh.el) || $('#td-desk', sh.el);
      if (judul) {
        judul.addEventListener('input', function () { f.judul = judul.value; $('#td-hint', sh.el).textContent = hintText(); });
        judul.addEventListener('keydown', function (e) { if (e.key === 'Enter') simpan(); });
      }
      if (isi) {
        isi.addEventListener('input', function () { f.isi = isi.value; });
        clPasangEditor(isi, function (v) { f.isi = v; });
      }
      $$('[data-cltool]', sh.el).forEach(function (b) {
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keyboard HP tetap terbuka
        b.addEventListener('click', function () { if (isi) f.isi = clToggleBaris(isi); });
      });
      var dk = $('#td-deskon', sh.el); if (dk) dk.addEventListener('click', function () {
        f.pakaiDesk = !f.pakaiDesk; draw();
        if (f.pakaiDesk) { var d = $('#td-desk', sh.el); if (d) d.focus(); }
      });
      var bt = $('#td-batal', sh.el); if (bt) bt.addEventListener('click', function () { f.lihat = true; setJudulSheet(); draw(); });
      $$('[data-tp]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        f.pemilik = b.getAttribute('data-tp');
        $$('[data-tp]', sh.el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $('#td-hint', sh.el).textContent = hintText();
      }); });
      var tw = $('#td-jenis', sh.el); if (tw) tw.addEventListener('click', function () { f.aturWaktu = !f.aturWaktu; if (!pilihanPemilik().some(function (p) { return p.id === f.pemilik; })) f.pemilik = me().id; if (f.aturWaktu && f.jamTodo) { f.jam = f.jamTodo; f.seharian = false; } NAMA = namaDari(); var h = sh.el.parentNode.querySelector('.sheet-h h3'); if (h && !t) h.textContent = f.aturWaktu ? 'Agenda baru' : 'To-do baru'; draw(); });
      var jt = $('#td-jamtodo', sh.el);
      if (jt) jt.addEventListener('change', function () { var ada = !!f.jamTodo; f.jamTodo = (jt.value || '').slice(0, 5); if (ada !== !!f.jamTodo) draw(); else $('#td-hint', sh.el).textContent = hintText(); });
      var jh = $('#td-jamhapus', sh.el); if (jh) jh.addEventListener('click', function () { f.jamTodo = ''; draw(); });
      var tgl = $('#td-tgl', sh.el), jam = $('#td-jam', sh.el), sehari = $('#td-seharian', sh.el);
      if (tgl) tgl.addEventListener('change', function () { f.tanggal = tgl.value || todayISO(); $('#td-hint', sh.el).textContent = hintText(); });
      if (jam) jam.addEventListener('change', function () { if (jam.value) f.jam = jam.value.slice(0, 5); $('#td-hint', sh.el).textContent = hintText(); });
      if (sehari) sehari.addEventListener('click', function () { f.seharian = !f.seharian; draw(); });
      var tgc = $('#td-gcal', sh.el); if (tgc) tgc.addEventListener('click', function () { f.keGcal = !f.keGcal; draw(); });
      $$('[data-td]', sh.el).forEach(function (b) { b.addEventListener('click', function () {
        f.durasi = +b.getAttribute('data-td');
        $$('[data-td]', sh.el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        $('#td-hint', sh.el).textContent = hintText();
      }); });
      $('#td-save', sh.el).addEventListener('click', simpan);
      var del = $('#td-del', sh.el);
      if (del) del.addEventListener('click', function () {
        if (!confirm('Hapus ' + NAMA + ' ini?' + (t.gcal_event_id ? ' Event di Google Calendar ikut dihapus.' : ''))) return;
        enqueue('todo.delete', { id: t.id }); toast(NAMA.charAt(0).toUpperCase() + NAMA.slice(1) + ' dihapus'); sh.close();
      });
    }
    function simpan() {
      var hasil = simpanTodo(f, t, $('#td-err', sh.el));
      if (!hasil) return;
      // ubah to-do/catatan yang panjang/berdeskripsi → kembali ke mode lihat; selain itu sheet ditutup seperti biasa
      if (t && todoPerluLihat(hasil)) { f.lihat = true; setJudulSheet(); draw(); }
      else sh.close();
    }
    draw();
    if (!t) { var j = $('#td-judul', sh.el) || $('#td-isi', sh.el); if (j && !f.judul && !f.isi) setTimeout(function () { j.focus(); }, 300); }
  });
}
var TodoView = {
  render: function (el) {
    var self = this;
    el.innerHTML = agendaHead() +
      (todoOrang().length > 1 ? '<div class="seg" role="group" aria-label="To-do untuk siapa">' + todoOrang().map(function (u) {
        return '<button type="button" data-tf="' + esc(u.id) + '" aria-pressed="' + (todoUntuk() === u.id) + '">' + esc(todoUntukNama(u.id)) + '</button>';
      }).join('') + '</div>' : '') +
      '<div id="td-list" style="margin-top:14px"></div>' +
      '<div class="agenda-dock todo-add"><input id="td-new" class="input" type="text" maxlength="120" placeholder="Tulis to-do, lalu Enter" autocomplete="off" enterkeyhint="done" aria-label="To-do baru">' +
      '<div class="td-jam-dock"><button type="button" class="td-jam-btn" id="td-jam-tg" aria-label="Tambah jam (opsional)">' + ICON.clock + '</button>' +
      '<input id="td-jam-new" class="td-jam-in" type="time" step="300" aria-label="Jam to-do (opsional)" hidden>' +
      '<button type="button" class="td-jam-x" id="td-jam-x" aria-label="Hapus jam" hidden>' + ICON.x + '</button></div>' +
      '<button type="button" class="btn small" id="td-kirim" aria-label="Simpan to-do">' + ICON.plus + '</button></div>';
    $$('[data-tf]', el).forEach(function (b) { b.addEventListener('click', function () {
      S.prefs.todoUntuk = b.getAttribute('data-tf'); persist(); tulisUntuk();
      $$('[data-tf]', el).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      self.update(el);
    }); });
    var inp = $('#td-new', el), jamTg = $('#td-jam-tg', el), jamIn = $('#td-jam-new', el), jamX = $('#td-jam-x', el);
    function tulisUntuk() { inp.placeholder = todoUntuk() === me().id ? 'Tulis to-do, lalu Enter' : 'To-do untuk ' + userName(todoUntuk()); }
    tulisUntuk();
    // jam opsional: default tanpa jam. Ikon jam → pilih jam; ✕ → kembali tanpa jam
    function jamMode(on) {
      jamTg.hidden = on; jamIn.hidden = !on; jamX.hidden = !on;
      if (!on) jamIn.value = '';
    }
    jamTg.addEventListener('click', function () {
      jamMode(true); jamIn.focus();
      try { if (jamIn.showPicker) jamIn.showPicker(); } catch (e) { /* tidak didukung: cukup fokus */ }
    });
    jamX.addEventListener('click', function () { jamMode(false); inp.focus(); });
    function tambah() {
      var judul = inp.value.trim(); if (!judul) { inp.focus(); return; }
      if (simpanTodo({ judul: judul, pemilik: todoUntuk(), aturWaktu: false, jamTodo: (jamIn.value || '').slice(0, 5), durasi: C.TODO_DURASI }, null)) { inp.value = ''; jamMode(false); inp.focus(); }
    }
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tambah(); } });
    var kirim = $('#td-kirim', el);
    kirim.addEventListener('mousedown', function (e) { e.preventDefault(); });   // keyboard HP tetap terbuka
    kirim.addEventListener('click', tambah);
    agendaDockKeyboard($('.agenda-dock', el));
    this.update(el);
  },
  update: function (el) {
    var box = $('#td-list', el); if (!box) return this.render(el);
    if (S.todos === null) { box.innerHTML = skeleton(3); return; }
    var aku = todoUntuk() === me().id;
    var list = tugasUntuk(todoUntuk()).filter(function (t) { return !(hapusTunda && hapusTunda.id === t.id); });
    var buka = todoSorted(list.filter(function (t) { return !C.bool(t.selesai); }));
    var beres = list.filter(function (t) { return C.bool(t.selesai); })
      .sort(function (a, b) { return String(b.diubah || '').localeCompare(String(a.diubah || '')); }).slice(0, 20);
    var html;
    if (!buka.length && !beres.length) html = '<div class="list">' + emptyIl('kosong-todo', aku ? 'Belum ada to-do. Tulis satu hal yang mau dikerjain hari ini.' : 'Belum ada to-do untuk ' + userName(todoUntuk()) + '. Tulis di bawah untuk menitipkan satu.') + '</div>';
    else {
      html = buka.length ? '<div class="list todo-list">' + buka.map(todoRow).join('') + '</div>'
        : '<div class="list">' + emptyIl('kosong-todo', 'Semua beres. Tulis to-do berikutnya di bawah.') + '</div>';
      if (beres.length) html += '<section class="section"><div class="section-h"><h2>Selesai</h2><span class="aside">' + beres.length + ' terakhir</span></div><div class="list todo-list">' + beres.map(todoRow).join('') + '</div></section>';
    }
    box.innerHTML = html;
    bindTodoRows(box);
  }
};
