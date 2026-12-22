(function(){
  // Journal (dulu Daily Mood). Satu halaman: rantai catat, kalender (mood + agenda + libur), catatan tanggal terpilih, refleksi & PDF.
  // fitur dimatikan admin → tutup halaman (shared/fitur.js). Id fitur tetap 'mood'.
  if (!window.Fitur.jaga('mood')) return;
  // tema dari Beranda › Pengaturan (sama untuk semua halaman)
  try { if (JSON.parse(localStorage.getItem('k_theme')) === 'light') document.documentElement.setAttribute('data-theme', 'light'); } catch (e) {}
  const KEY = window.DM_DATA.KEY;
  const MOODS = [
    {v:1,label:'Berat',c:'var(--m1)',hex:'#EF5B63'},
    {v:2,label:'Kurang',c:'var(--m2)',hex:'#F28A2E'},
    {v:3,label:'Biasa',c:'var(--m3)',hex:'#E9B92C'},
    {v:4,label:'Baik',c:'var(--m4)',hex:'#3FB873'},
    {v:5,label:'Sangat baik',c:'var(--m5)',hex:'#2E9E6B'}
  ];
  const EMO_POS = ['Senang','Tenang','Bersyukur','Bangga','Lega','Semangat'];
  const EMO_NEG = ['Cemas','Sedih','Lelah','Kesal','Marah','Kecewa','Kesepian','Bingung','Takut'];
  const { AGES, BASE_TAGS, CONDITIONS } = window.DM_DATA;
  const BANK = {
    any:['Satu hal kecil yang kamu syukuri hari ini?','Apa yang paling menyita pikiranmu hari ini?','Kalau hari ini punya judul, apa judulnya?','Apa yang tubuhmu rasakan sekarang?','Siapa yang kamu temui hari ini, dan bagaimana rasanya?','Hal apa yang ingin kamu lepaskan sebelum tidur?','Apa satu hal yang kamu lakukan dengan baik hari ini?','Apa yang kamu butuhkan tapi belum kamu dapatkan?'],
    low:['Apa yang terjadi sebelum perasaan ini muncul?','Apa yang biasanya sedikit membantu saat kamu merasa seperti ini?','Kalau temanmu merasakan hal yang sama, apa yang akan kamu katakan padanya?','Pikiran apa yang paling sering muncul hari ini?'],
    high:['Apa yang membuat hari ini terasa lebih ringan?','Momen apa yang ingin kamu ingat dari hari ini?','Siapa yang berperan membuat harimu baik?']
  };
  // Lencana rantai catat (hari berturut-turut). Afirmasi: menghargai waktu yang diluangkan, bukan menilai isi.
  const LENCANA = [
    {n:3, nama:'Langkah awal', teks:'Tiga hari berturut-turut kamu menyempatkan diri mendengarkan perasaanmu. Awal yang baik.'},
    {n:7, nama:'Seminggu penuh', teks:'Seminggu penuh kamu memberi dirimu ruang setiap hari. Itu bentuk sayang pada diri sendiri.'},
    {n:14, nama:'Dua minggu', teks:'Dua minggu tanpa putus. Kebiasaan kecil ini mulai jadi bagian dari harimu.'},
    {n:30, nama:'Sebulan', teks:'Sebulan penuh mencatat. Kamu sekarang punya cerita satu bulan utuh untuk direfleksikan.'},
    {n:60, nama:'Dua bulan', teks:'Dua bulan. Konsistensimu menunjukkan kamu serius merawat diri.'},
    {n:100, nama:'Seratus hari', teks:'Seratus hari. Bukan hal kecil: kamu hadir untuk dirimu sendiri seratus kali.'},
    {n:180, nama:'Setengah tahun', teks:'Setengah tahun bersama jurnalmu. Lihat sejauh apa kamu sudah melangkah.'},
    {n:365, nama:'Setahun', teks:'Setahun penuh. Terima kasih sudah setia menemani dirimu sendiri.'}
  ];

  const pad = n => String(n).padStart(2,'0');
  const iso = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
  const parse = s => { const p = s.split('-').map(Number); return new Date(p[0], p[1]-1, p[2]); };
  const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
  const selisihHari = (a,b) => Math.round((parse(b) - parse(a))/864e5);
  const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const fmtLong = s => { const d = parse(s); return HARI[d.getDay()]+', '+d.getDate()+' '+BULAN[d.getMonth()]+' '+d.getFullYear(); };
  const fmtShort = s => { const d = parse(s); return d.getDate()+' '+BULAN[d.getMonth()].slice(0,3); };
  const fmtBulan = ym => BULAN[Number(ym.slice(5,7))-1]+' '+ym.slice(0,4);
  const koma = (x, n) => x.toFixed(n == null ? 1 : n).replace('.',',');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uniq = a => a.filter((x,i) => a.indexOf(x) === i);
  const daftarKata = a => a.length <= 1 ? (a[0] || '') : a.slice(0,-1).join(', ') + ' dan ' + a[a.length-1];
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  // `let` supaya tanggal ikut ganti kalau app dibiarkan terbuka lewat tengah malam
  let todayIso = iso(new Date());

  // mulai kosong (tanpa data contoh)
  function fresh(){ return {profile:null, entries:{}, custom:[], randomToo:true, demo:false}; }

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)) || null; } catch(e){ state = null; }
  if (!state) state = fresh();
  // Mode demo: langsung berisi profil & jurnal contoh (shared/demo.js), ditandai demo supaya tidak pernah dikirim ke server.
  // Di luar mode demo, data contoh dibuang (profil ikut dibuang hanya kalau profil itu juga contoh).
  const MODE_DEMO = (() => { const c = lsGet('k_conn'); return !!c && c.mode === 'demo'; })();
  if (MODE_DEMO && window.DemoIsi && !state.profile && !Object.keys(state.entries || {}).length) {
    const contoh = window.DemoIsi.mood();
    state.profile = contoh.profile; state.entries = contoh.entries; state.demo = true; state.demoProfil = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  if (state.demo && !MODE_DEMO) {   // data contoh versi lama / keluar dari demo: dibuang
    state.entries = {}; state.demo = false;
    if (state.demoProfil) { state.profile = null; delete state.demoProfil; }
  }
  function simpanLokal(){ try { localStorage.setItem(KEY, JSON.stringify(state)); } catch(e){ toast('Gagal menyimpan, memori perangkat penuh?'); } }
  function save(){ simpanLokal(); antreKirim(); }

  // ================= Sinkron ke Supabase (pribadi) =================
  // Pakai kode koneksi yang sama dengan Beranda/Kantong. Satu baris per hari + satu baris pengaturan.
  // Perubahan masuk antrean dulu (jalan offline), dikirim saat online. Data contoh tidak pernah dikirim.
  const RC_CONN = lsGet('k_conn');
  const RC_USER = (() => { const b = lsGet('k_boot'); return b && b.user ? b.user.id : ''; })();
  const REMOTE = !!(RC_CONN && RC_CONN.mode === 'remote' && RC_USER);
  const SYNC_KEY = window.DM_DATA.SYNC_KEY;
  let sy = { snap: {}, outbox: [], at: 0 };
  try { sy = Object.assign(sy, JSON.parse(localStorage.getItem(SYNC_KEY)) || {}); } catch (e) {}
  function sySave(){ try { localStorage.setItem(SYNC_KEY, JSON.stringify(sy)); } catch (e) {} }
  // keadaan lokal sebagai peta kunci -> JSON (yang dibandingkan dengan snapshot terakhir dari server)
  function petaLokal(){
    const m = {};
    if (state.profile) m._pengaturan = window.DM_DATA.pengaturanIsi(state);
    if (!state.demo) Object.keys(state.entries || {}).forEach(k => { m[k] = JSON.stringify(state.entries[k]); });
    return m;
  }
  // Journal tidak punya fitur hapus entri: HP TIDAK PERNAH mengirim jurnal.delete.
  // Entri yang ada di snapshot tapi tidak ada di HP (mis. penyimpanan browser terhapus) berarti data HP yang hilang,
  // bukan niat menghapus: kunci itu dilepas dari snapshot supaya sinkron berikutnya mengambilnya lagi dari server.
  function antreKirim(){
    if (!REMOTE) return;
    const lokal = petaLokal(), ops = {};
    sy.outbox.forEach(o => { if (o.action !== 'jurnal.delete') ops[o.k] = o; });   // antrean hapus lama (bug) dibuang
    Object.keys(lokal).forEach(k => { if (lokal[k] !== sy.snap[k]) { ops[k] = { k, action: 'jurnal.save', isi: lokal[k] }; sy.snap[k] = lokal[k]; } });
    Object.keys(sy.snap).forEach(k => { if (lokal[k] === undefined && !ops[k]) delete sy.snap[k]; });
    sy.outbox = Object.keys(ops).map(k => ops[k]);
    sySave();
    kirim();
  }
  function rcRpc(action, payload){
    return fetch(RC_CONN.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: RC_CONN.token, action, payload: payload || {} }) })
      .then(r => { if (!r.ok) throw new Error('Server ' + r.status); return r.json(); })
      .then(j => { if (!j.ok) { const e = new Error(j.error || 'Gagal'); e.server = true; throw e; } return j.data; });
  }
  let sedangKirim = false, ulang = false, ulangTarik = false;
  function kirim(tarik){
    if (!REMOTE) return Promise.resolve();
    if (sedangKirim) { ulang = true; if (tarik) ulangTarik = true; return Promise.resolve(); }   // permintaan tarik tidak boleh hilang
    sedangKirim = true;
    const ops = sy.outbox.slice();
    const batch = ops.map((o, i) => ({ opId: 'o' + i, action: o.action, payload: o.action === 'jurnal.save' ? { id: RC_USER + '|' + o.k, isi: o.isi } : { id: RC_USER + '|' + o.k } }));
    if (tarik) batch.push({ opId: '_list', action: 'jurnal.list' });
    // agenda (hanya baca) untuk kalender Journal: event di tanggal itu ikut memengaruhi perasaan
    if (tarik && agendaAktif()) batch.push({ opId: '_todo', action: 'todo.list' });
    if (!batch.length) { sedangKirim = false; return Promise.resolve(); }
    return rcRpc('batch', { ops: batch }).then(d => {
      const terkirim = {};
      let list = null;
      d.results.forEach(r => {
        if (r.opId === '_todo') { if (r.ok && r.data && Array.isArray(r.data.todos)) { agendaServer = r.data.todos; agendaPerBulan = null; if (mode === 'catat' && tab === 'jurnal') render(); } return; }
        if (r.opId === '_list') { if (r.ok) list = r.data.jurnal || []; return; }
        const o = ops[Number(r.opId.slice(1))];
        if (r.ok) terkirim[o.k] = o; else toast('Gagal sinkron: ' + r.error);
      });
      sy.outbox = sy.outbox.filter(o => terkirim[o.k] !== o);
      if (list) gabung(list);       // setelah antrean dibersihkan: entri yang baru terkirim tidak dianggap masih antre
      sy.at = Date.now(); sySave(); tandaSinkron();
    }).catch(() => { tandaSinkron(true); }).then(() => {
      sedangKirim = false;
      if (ulang) { const t = ulangTarik; ulang = false; ulangTarik = false; kirim(t); }
    });
  }
  // terapkan data server ke HP. Yang masih antre di HP menang (belum sempat terkirim).
  // Entri yang tidak ada di HP selalu diambil dari server. Entri HP tidak pernah dihapus karena server tidak memilikinya:
  // salinan HP dikirim ulang ke server (memulihkan data server).
  function gabung(rows){
    const antre = {}; sy.outbox.forEach(o => { antre[o.k] = 1; });
    const server = {};
    rows.forEach(r => { const k = String(r.id).slice(RC_USER.length + 1); server[k] = r.isi; });
    let berubah = false, kirimUlang = false;
    Object.keys(server).forEach(k => {
      if (antre[k]) return;
      const adaDiHp = k === '_pengaturan' ? !!state.profile : !!(state.entries && state.entries[k]);
      if (server[k] === sy.snap[k] && adaDiHp) return;
      let v; try { v = JSON.parse(server[k]); } catch (e) { return; }
      if (k === '_pengaturan') { state.profile = v.profile || state.profile; state.custom = v.custom || []; state.randomToo = v.randomToo !== false; state.lastBackup = v.lastBackup || ''; }
      else { if (state.demo) { state.entries = {}; state.demo = false; } state.entries[k] = v; }
      sy.snap[k] = server[k]; berubah = true;
    });
    Object.keys(sy.snap).forEach(k => {          // server tidak punya: kirim ulang salinan HP
      if (server[k] !== undefined || antre[k]) return;
      delete sy.snap[k]; kirimUlang = true;
    });
    if (berubah) { lencanaDiam(); simpanLokal(); if (!document.querySelector('#ans:focus')) render(); }
    if (kirimUlang) { sySave(); antreKirim(); }
  }
  function tandaSinkron(gagal){
    const el = document.querySelector('.lock'); if (!el) return;
    const ic = el.querySelector('svg') ? el.querySelector('svg').outerHTML : '';
    el.innerHTML = ic + (!REMOTE ? 'Hanya di perangkat ini' : gagal || sy.outbox.length ? 'Belum terkirim · ' + sy.outbox.length : 'Tersimpan · hanya kamu');
  }

  // Minta browser tidak menghapus data otomatis (terutama Safari/iPhone)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch(e){}

  // ================= Agenda & libur (hanya baca) =================
  // Sumber: daftar to-do dari server (saat online) atau salinan Agenda di HP (k_todos). Yang tampil: agenda milikku + bersama.
  let agendaServer = null, agendaPerBulan = null;
  function agendaAktif(){ return window.Fitur.aktif('agenda'); }
  function agendaPeta(){
    if (agendaPerBulan) return agendaPerBulan;
    const m = {};
    if (agendaAktif()) {
      const src = agendaServer || lsGet('k_todos') || [];
      src.forEach(t => {
        if (!t || t.dihapus || !t.tanggal || String(t.tipe || 'todo') === 'catatan') return;
        if (RC_USER && t.pemilik !== 'bersama' && t.pemilik !== RC_USER) return;
        (m[t.tanggal] = m[t.tanggal] || []).push(t);
      });
      Object.keys(m).forEach(k => m[k].sort((a,b) => String(a.jam || '99').localeCompare(String(b.jam || '99'))));
    }
    return (agendaPerBulan = m);
  }
  const agendaHari = k => agendaPeta()[k] || [];
  function liburPada(k){
    if (typeof window.liburHari !== 'function') return null;
    const pr = lsGet('k_prefs');
    if (pr && pr.liburTampil === false) return null;
    return window.liburHari(k);
  }

  // ================= Rantai catat (streak) & lencana =================
  function tanggalTercatat(){ return Object.keys(state.entries || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= todayIso && state.entries[k] && state.entries[k].mood).sort(); }
  function rantaiTerpanjang(keys){
    let best = 0, run = 0, prev = null;
    keys.forEach(k => { run = prev && selisihHari(prev, k) === 1 ? run + 1 : 1; if (run > best) best = run; prev = k; });
    return best;
  }
  function rantai(){
    const keys = tanggalTercatat(), set = new Set(keys);
    const hariIni = set.has(todayIso);
    let cur = 0, d = hariIni ? parse(todayIso) : addDays(parse(todayIso), -1);
    while (set.has(iso(d))) { cur++; d = addDays(d, -1); }
    return { cur, best: rantaiTerpanjang(keys), hariIni, total: keys.length };
  }
  // lencana yang sudah diraih dicatat tanpa perayaan (data dari server / perangkat baru / pertama kali dibuka)
  function lencanaDiam(){
    const best = rantai().best;
    state.lencana = uniq((state.lencana || []).concat(LENCANA.filter(l => best >= l.n).map(l => l.n)));
  }
  // setelah pengguna mencatat: lencana baru dirayakan sekali
  function cekLencanaBaru(){
    const best = rantai().best, punya = state.lencana || [];
    const baru = LENCANA.filter(l => best >= l.n && punya.indexOf(l.n) < 0);
    if (!baru.length) return false;
    state.lencana = uniq(punya.concat(baru.map(l => l.n))); simpanLokal();
    rayakan(baru[baru.length - 1]);
    return true;
  }
  if (!state.lencana) { lencanaDiam(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function apiSvg(nyala){
    const luar = 'M12 2.5c2.8 3 6 6.2 6 10.6a6 6 0 0 1-12 0c0-2.9 1.6-5 3.3-6.4-.1 2 .6 3.4 1.8 4C11.3 8.4 11.6 5.4 12 2.5z';
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (nyala
      ? '<path d="'+luar+'" fill="var(--m2)"/><path d="M12 12.3c1.4 1.3 2.6 2.5 2.6 4.2a2.6 2.6 0 0 1-5.2 0c0-1.6 1.1-2.9 2.6-4.2z" fill="var(--m3)"/>'
      : '<path d="'+luar+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>') + '</svg>';
  }

  // ================= Keadaan tampilan =================
  // ?tab=berdua atau #berdua (dari Pengaturan) membuka Couple Journaling
  let tab = (new URLSearchParams(location.search).get('tab') === 'berdua' || location.hash === '#berdua') ? 'berdua' : 'jurnal';
  let mode = 'catat';            // catat | refleksi
  let onboardStep = 0;
  let draftProfile = {name:'', age:'', conditions:[], extraTags:[]};
  let calMonth = todayIso.slice(0,7);
  let selDay = todayIso;
  const ref = { jenis:'bulan', bulan: todayIso.slice(0,7), tahun: Number(todayIso.slice(0,4)), from: iso(addDays(new Date(),-29)), to: todayIso, tulisan: true };
  let stepIdx = 0;
  let randomPrompt = null;

  const view = document.getElementById('view');
  const tabsEl = document.getElementById('tabs');
  const toastEl = document.getElementById('toast');
  let toastT;
  function toast(msg, lama){ toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(()=>toastEl.classList.remove('show'), lama || 1800); }

  function face(v){
    const m = MOODS[v-1];
    const mouths = {1:'M14 31 Q24 23 34 31',2:'M15 30 Q24 26 33 30',3:'M15 29 L33 29',4:'M14 27 Q24 34 34 27',5:'M13 26 Q24 38 35 26 Z'};
    const brows = v===1 ? '<path d="M12 15 L19 17 M36 15 L29 17" stroke="var(--face)" stroke-width="2.4" stroke-linecap="round"/>' : '';
    const cheeks = v>=4 ? '<circle cx="12" cy="26" r="3" fill="#fff" opacity=".35"/><circle cx="36" cy="26" r="3" fill="#fff" opacity=".35"/>' : '';
    const eyes = v===5 ? '<path d="M14 20 Q17 16 20 20 M28 20 Q31 16 34 20" stroke="var(--face)" stroke-width="2.6" fill="none" stroke-linecap="round"/>' : '<circle cx="17" cy="20" r="2.6" fill="var(--face)"/><circle cx="31" cy="20" r="2.6" fill="var(--face)"/>';
    const mouth = v===5 ? '<path d="'+mouths[5]+'" fill="var(--face)"/>' : '<path d="'+mouths[v]+'" stroke="var(--face)" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3 C36 3 45 11 45 24 C45 37 36 45 24 45 C11 45 3 37 3 24 C3 11 12 3 24 3Z" fill="'+m.c+'"/>'+cheeks+brows+eyes+mouth+'</svg>';
  }

  function influenceTags(p){
    if (!p) return BASE_TAGS;
    let t = [];
    CONDITIONS.forEach(g => g.items.forEach(it => { if (p.conditions.includes(it.id)) t = t.concat(it.tags); }));
    return uniq(t.concat(BASE_TAGS, p.extraTags || []));
  }

  function pickRandom(mood){
    let pool = BANK.any.slice();
    if (mood && mood <= 2) pool = pool.concat(BANK.low, BANK.low);
    if (mood && mood >= 4) pool = pool.concat(BANK.high, BANK.high);
    let p; do { p = pool[Math.floor(Math.random()*pool.length)]; } while (pool.length > 1 && p === randomPrompt);
    return p;
  }

  function promptSteps(entry){
    const steps = state.custom.slice();
    if (state.randomToo || !steps.length){
      if (!randomPrompt){
        const prev = entry && entry.answers.find(a => !state.custom.includes(a.prompt));
        randomPrompt = prev ? prev.prompt : pickRandom(entry && entry.mood);
      }
      steps.push(randomPrompt);
    }
    return steps;
  }

  function conditionPicker(p){
    return CONDITIONS.map(g => {
      const items = g.items.filter(it => !it.ages || it.ages.includes(p.age) || p.conditions.includes(it.id));
      return '<div class="card"><h3>'+g.group+'</h3><div class="chips">'+items.map(it => '<button type="button" class="chip" data-cond="'+it.id+'" aria-pressed="'+p.conditions.includes(it.id)+'">'+esc(it.label)+'</button>').join('')+'</div></div>';
    }).join('');
  }
  function extraTagEditor(p){
    const list = (p.extraTags||[]).map((t,i) => '<button type="button" class="chip" data-rmtag="'+i+'" aria-label="Hapus '+esc(t)+'" aria-pressed="true">'+esc(t)+'<svg class="ik" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="width:14px;height:14px;margin-left:6px;vertical-align:-2px"><path d="M6 6l12 12M18 6L6 18"/></svg></button>').join('');
    return '<div class="card"><h3>Ada hal lain yang sering memengaruhi?</h3><div class="chips">'+(list||'<span class="small muted">Belum ada.</span>')+'</div><div class="row"><input type="text" id="newTag" placeholder="Contoh: Hobi, Ibadah, Hewan peliharaan" style="flex:1;min-width:160px"><button type="button" class="btn sm" data-act="add-tag">Tambah</button></div></div>';
  }

  function renderOnboard(){
    tabsEl.classList.add('hidden');
    const p = draftProfile;
    if (onboardStep === 0){
      view.innerHTML = '<div class="hero">'+ilus('onboarding-05-daily-mood','lg')+'<h2>Kenalan dulu</h2><p class="muted">Dua pertanyaan singkat supaya pilihan di jurnal pas dengan kondisimu. '+(REMOTE ? 'Tersimpan di akunmu, hanya kamu yang bisa membaca.' : 'Semua tersimpan di perangkat ini.')+'</p></div>' +
        '<div class="card"><label for="nm"><h3>Mau dipanggil siapa?</h3></label><input type="text" id="nm" value="'+esc(p.name)+'" placeholder="Opsional"></div>' +
        '<div class="card"><h3>Usia kamu</h3><div class="age">'+AGES.map(a => '<button type="button" class="chip" data-age="'+a+'" aria-pressed="'+(p.age===a)+'">'+a+'</button>').join('')+'</div></div>' +
        '<button type="button" class="btn wide" data-act="ob-next" '+(p.age?'':'disabled')+'>Lanjut</button>';
    } else {
      view.innerHTML = '<div><p class="muted small">Langkah 2 dari 2</p><h1>Apa yang sedang kamu jalani?</h1><p class="muted small">Pilih semua yang sesuai. Ini menentukan pilihan "apa yang memengaruhi" di jurnal harianmu, dan bisa diubah kapan saja di Beranda › Pengaturan › Journal.</p></div>' +
        conditionPicker(p) + extraTagEditor(p) +
        '<div class="row"><button type="button" class="btn ghost" data-act="ob-back">Kembali</button><button type="button" class="btn" style="flex:1" data-act="ob-done">Mulai mencatat</button></div>';
    }
  }

  function greeting(){
    const h = new Date().getHours();
    const g = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
    return g + (state.profile && state.profile.name ? ', '+esc(state.profile.name) : '');
  }

  // ================= Halaman Jurnal (satu halaman) =================
  function renderStreak(){
    const r = rantai();
    const next = LENCANA.find(l => r.cur < l.n);
    const pesan = r.hariIni ? 'Hari ini sudah tercatat. Terima kasih sudah meluangkan waktu.'
      : r.cur ? 'Catat hari ini supaya rantainya tidak putus.' : (r.total ? 'Mulai rantai baru hari ini, satu ketukan sudah cukup.' : 'Mulai rantai pertamamu hari ini, satu ketukan sudah cukup.');
    const lagi = next ? (next.n - r.cur) : 0;
    const badges = LENCANA.map(l => { const on = r.best >= l.n; return '<button type="button" class="lencana'+(on?' on':'')+'" data-lencana="'+l.n+'" aria-label="Lencana '+l.nama+', '+l.n+' hari'+(on?', sudah diraih':', belum diraih')+'"><b>'+l.n+'</b></button>'; }).join('');
    return '<section class="card streak" aria-labelledby="st-h">' +
      '<div class="st-top"><span class="st-api'+(r.hariIni?' nyala':'')+'">'+apiSvg(r.cur > 0)+'</span>' +
      '<div class="st-txt"><h2 id="st-h"><span class="st-n">'+r.cur+'</span> hari beruntun</h2><p class="small muted">Terpanjang '+r.best+' hari · '+r.total+' hari tercatat</p></div></div>' +
      '<p class="small">'+pesan+(next ? ' '+(lagi === 1 ? 'Besok' : lagi+' hari lagi')+' menuju lencana <b>'+next.nama+'</b>.' : '')+'</p>' +
      '<div class="lencana-row" role="group" aria-label="Lencana rantai catat">'+badges+'</div></section>';
  }

  function renderKalender(){
    const y = Number(calMonth.slice(0,4)), m = Number(calMonth.slice(5,7)) - 1;
    const first = (new Date(y,m,1).getDay() + 6) % 7, days = new Date(y,m+1,0).getDate();   // minggu mulai Senin, sama dengan Kalender Agenda
    let cells = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>'<div class="dow" aria-hidden="true">'+d+'</div>').join('');
    for (let i=0;i<first;i++) cells += '<div class="day pad" aria-hidden="true"></div>';
    let adaAg = false, adaLb = false;
    for (let d=1; d<=days; d++){
      const k = calMonth+'-'+pad(d), e = state.entries[k], ag = agendaHari(k), lb = liburPada(k);
      if (ag.length) adaAg = true; if (lb) adaLb = true;
      const cls = ['day']; if (k===todayIso) cls.push('today'); if (k===selDay) cls.push('sel'); if (k>todayIso) cls.push('nanti'); if (lb) cls.push('lb'); if (e) cls.push('isi');
      const lbl = fmtLong(k)+(e ? ', mood '+MOODS[e.mood-1].label : k > todayIso ? '' : ', belum dicatat')+(ag.length ? ', '+ag.length+' agenda' : '')+(lb ? ', '+lb.nama : '');
      cells += '<button type="button" class="'+cls.join(' ')+'" data-day="'+k+'" aria-label="'+esc(lbl)+'" aria-pressed="'+(k===selDay)+'">'+(e ? face(e.mood) : '')+'<span class="n">'+d+'</span>'+(ag.length ? '<i class="ag" aria-hidden="true"></i>' : '')+'</button>';
    }
    const leg = (adaAg ? '<span><i class="ag"></i>Agenda</span>' : '') + (adaLb ? '<span><b class="lbn">1</b>Libur</span>' : '');
    return '<section class="card" aria-label="Kalender jurnal"><div class="calhead"><button type="button" class="iconbtn" data-act="prev" aria-label="Bulan sebelumnya">'+IK.kiri+'</button><h2>'+fmtBulan(calMonth)+'</h2>' +
      '<div class="row" style="gap:6px">'+(calMonth !== todayIso.slice(0,7) ? '<button type="button" class="btn ghost sm" data-act="cal-today">Hari ini</button>' : '')+'<button type="button" class="iconbtn" data-act="next" aria-label="Bulan berikutnya">'+IK.kanan+'</button></div></div>' +
      '<div class="cal">'+cells+'</div>'+(leg ? '<div class="cal-leg small muted">'+leg+'</div>' : '')+'</section>';
  }

  function renderHari(){
    const k = selDay, n = selisihHari(k, todayIso), ag = agendaHari(k), lb = liburPada(k);
    const ket = n === 0 ? 'Hari ini' : n === 1 ? 'Kemarin' : n > 1 ? n+' hari lalu' : 'Belum tiba';
    let html = '<div class="row between" style="align-items:flex-start"><div><h2 id="hari-h">'+fmtLong(k)+'</h2><p class="small muted">'+ket+(n > 0 && !state.entries[k] ? ' · belum dicatat, boleh diisi sekarang' : '')+'</p></div>' +
      (n !== 0 ? '<button type="button" class="btn ghost sm" data-act="ke-hari-ini">Ke hari ini</button>' : '')+'</div>';
    if (lb) html += '<p class="ev-lb"><i aria-hidden="true"></i><span><b>'+(lb.jenis === 'libur' ? 'Libur nasional' : 'Cuti bersama')+'</b> · '+esc(lb.nama)+'</span></p>';
    if (agendaAktif()){
      html += ag.length ? '<div><h3 class="sub-h">Agenda di tanggal ini</h3><ul class="ag-list">'+ag.map(t => '<li><span class="ag-j">'+(t.jam ? esc(t.jam) : 'Seharian')+'</span><span class="ag-t">'+esc(t.judul || '')+'</span>'+(t.pemilik === 'bersama' ? '<span class="ag-b">Bersama</span>' : '')+'</li>').join('')+'</ul><p class="small muted">Agenda bisa ikut memengaruhi perasaan. Tulis kalau ada yang terasa.</p></div>'
        : '<p class="small muted">Tidak ada agenda di tanggal ini.</p>';
    }
    return '<section class="card" aria-labelledby="hari-h" id="hari">'+html+'</section>';
  }

  function renderCatat(){
    const k = selDay;
    if (k > todayIso) return '<div class="card"><p class="muted">Tanggal ini belum tiba. Catatannya bisa diisi saat harinya.</p></div>';
    const e = state.entries[k], hariIni = k === todayIso;
    let html = '<div class="card"><h3>'+(hariIni ? 'Gimana perasaanmu hari ini?' : 'Gimana perasaanmu hari itu?')+'</h3><div class="moods" role="group" aria-label="Pilih mood">' +
      MOODS.map(m => '<button type="button" class="mood'+(e && e.mood!==m.v ? ' dim' : '')+'" data-mood="'+m.v+'" aria-pressed="'+(!!e && e.mood===m.v)+'">'+face(m.v)+m.label+'</button>').join('') +
      '</div><p class="small muted">'+(e ? 'Tersimpan. Sisanya opsional, isi kalau mau.' : hariIni ? 'Satu ketukan sudah cukup.' : 'Catatan susulan tetap dihitung dalam rantai.')+'</p></div>';
    if (e){
      const emos = e.mood >= 4 ? EMO_POS.concat(EMO_NEG) : e.mood <= 2 ? EMO_NEG.concat(EMO_POS) : EMO_NEG.slice(0,3).concat(EMO_POS, EMO_NEG.slice(3));
      html += '<div class="card"><h3>Emosi yang muncul</h3><div class="chips">'+emos.map(x => '<button type="button" class="chip emo" data-emo="'+x+'" aria-pressed="'+e.emotions.includes(x)+'">'+x+'</button>').join('')+'</div></div>';
      html += '<div class="card"><h3>Apa yang memengaruhi?</h3><div class="chips">'+influenceTags(state.profile).map(x => '<button type="button" class="chip" data-tag="'+esc(x)+'" aria-pressed="'+e.tags.includes(x)+'">'+esc(x)+'</button>').join('')+'</div></div>';
      const steps = promptSteps(e);
      if (stepIdx >= steps.length) stepIdx = steps.length - 1;
      const cur = steps[stepIdx];
      const isRandom = cur === randomPrompt && !state.custom.includes(cur);
      const ans = (e.answers.find(a => a.prompt === cur) || {}).text || '';
      const dots = steps.map((s,i) => { const done = e.answers.some(a => a.prompt===s && a.text); return '<span class="'+(i===stepIdx?'on':done?'done':'')+'"></span>'; }).join('');
      html += '<div class="card"><div class="row between"><span class="small muted">'+(isRandom ? 'Prompt acak' : 'Prompt pilihanmu')+(steps.length>1 ? ' · '+(stepIdx+1)+' dari '+steps.length : '')+'</span>'+(isRandom ? '<button type="button" class="btn ghost sm" data-act="shuffle">Acak lagi</button>' : '')+'</div>' +
        '<p class="prompt">'+esc(cur)+'</p>' +
        '<textarea id="ans" aria-label="Jawabanmu" placeholder="Satu kalimat juga cukup…">'+esc(ans)+'</textarea>' +
        '<div class="row between">'+(steps.length>1 ? '<div class="stepper" aria-hidden="true">'+dots+'</div>' : '<span></span>') +
        '<div class="row">'+(stepIdx>0 ? '<button type="button" class="btn ghost sm" data-act="step-prev">Sebelumnya</button>' : '') +
        (stepIdx < steps.length-1 ? '<button type="button" class="btn sm" data-act="step-next">Berikutnya</button>' : '<button type="button" class="btn sm" data-act="step-done">Selesai</button>')+'</div></div></div>';
    }
    return html;
  }

  function renderJurnal(){
    view.innerHTML = '<div><p class="muted small">'+fmtLong(todayIso)+'</p><h2 class="greet">'+greeting()+'</h2></div>' +
      renderStreak() + renderKalender() + renderHari() + renderCatat() +
      '<section class="card"><h3>Refleksi bulanan & tahunan</h3><p class="small muted">Kesimpulan dari catatanmu, lengkap dengan kalender mood. Bisa diunduh sebagai PDF.</p><button type="button" class="btn ghost wide" data-act="refleksi">Buka refleksi</button></section>';
  }

  // ================= Refleksi (bulan / tahun / rentang) + PDF =================
  function periode(){
    if (ref.jenis === 'bulan'){ const y = Number(ref.bulan.slice(0,4)), m = Number(ref.bulan.slice(5,7)); return { from: ref.bulan+'-01', to: ref.bulan+'-'+pad(new Date(y,m,0).getDate()), judul: fmtBulan(ref.bulan), nama: ref.bulan }; }
    if (ref.jenis === 'tahun') return { from: ref.tahun+'-01-01', to: ref.tahun+'-12-31', judul: 'Tahun '+ref.tahun, nama: String(ref.tahun) };
    return { from: ref.from, to: ref.to, judul: fmtShort(ref.from)+' '+ref.from.slice(0,4)+' - '+fmtShort(ref.to)+' '+ref.to.slice(0,4), nama: ref.from+' sd '+ref.to };
  }
  const rata = es => es.length ? es.reduce((s,e)=>s+e.mood,0)/es.length : 0;
  const hitung = arr => { const c = {}; arr.forEach(x => c[x]=(c[x]||0)+1); return Object.entries(c).sort((a,b)=>b[1]-a[1]); };
  function analisis(from, to){
    const akhir = to < todayIso ? to : todayIso;
    const es = Object.values(state.entries).filter(e => e && e.mood && e.date >= from && e.date <= akhir).sort((a,b)=>a.date<b.date?-1:1);
    // hari dihitung sejak mulai mencatat (bukan dari awal periode), supaya refleksi tahun pertama tidak terasa menghakimi
    const semua = tanggalTercatat(), mulai = semua.length && semua[0] > from ? semua[0] : from;
    const totalDays = akhir >= mulai ? selisihHari(mulai, akhir) + 1 : 0;
    const avg = rata(es);
    let trend = 'Belum cukup catatan untuk melihat arah (minimal 4 hari).';
    if (es.length >= 4){
      const h = Math.floor(es.length/2), a1 = rata(es.slice(0,h)), a2 = rata(es.slice(h));
      trend = a2 - a1 > 0.4 ? 'Mood cenderung membaik di paruh kedua.' : a1 - a2 > 0.4 ? 'Mood cenderung menurun di paruh kedua.' : 'Mood cenderung stabil sepanjang periode ini.';
    }
    const minM = Math.min(...es.map(e=>e.mood)), maxM = Math.max(...es.map(e=>e.mood));
    const hardest = es.filter(e => e.mood===minM).map(e=>e.date), best = es.filter(e => e.mood===maxM).map(e=>e.date);
    const emos = hitung([].concat(...es.map(e=>e.emotions || [])));
    const tags = hitung([].concat(...es.map(e=>e.tags || [])));
    const pos = emos.filter(([k]) => EMO_POS.includes(k)).reduce((s,x)=>s+x[1],0), neg = emos.filter(([k]) => EMO_NEG.includes(k)).reduce((s,x)=>s+x[1],0);
    const rantaiP = rantaiTerpanjang(es.map(e=>e.date));
    // pengaruh tiap hal: rata-rata mood saat hal itu dicentang dibanding rata-rata seluruh periode (minimal 3 kali & 6 catatan)
    const efek = es.length >= 6 ? tags.filter(([,c]) => c >= 3).map(([k]) => { const x = es.filter(e => (e.tags||[]).includes(k)); return { k, n: x.length, avg: rata(x), d: rata(x) - avg }; }) : [];
    const efekRendah = efek.filter(x => x.d <= -0.5).sort((a,b)=>a.d-b.d)[0] || null, efekTinggi = efek.filter(x => x.d >= 0.5).sort((a,b)=>b.d-a.d)[0] || null;
    // agenda
    const ag = {}; es.forEach(e => { const l = agendaHari(e.date); if (l.length) ag[e.date] = l; });
    const esAg = es.filter(e => ag[e.date]), esNo = es.filter(e => !ag[e.date]);
    const agBanding = agendaAktif() && esAg.length >= 3 && esNo.length >= 3 ? { ag: rata(esAg), no: rata(esNo), nAg: esAg.length, nNo: esNo.length } : null;
    const agJudul = (list) => { const out = []; list.forEach(e => ag[e.date].forEach(t => { if (out.length < 5) out.push({ judul: t.judul || '', date: e.date }); })); return out; };
    const agBerat = agJudul(esAg.filter(e => e.mood <= 2)), agRingan = agJudul(esAg.filter(e => e.mood >= 4));
    // per bulan (untuk tahun / rentang panjang)
    const perBulan = {}; es.forEach(e => { (perBulan[e.date.slice(0,7)] = perBulan[e.date.slice(0,7)] || []).push(e); });
    const bulanan = Object.keys(perBulan).sort().map(b => ({ b, n: perBulan[b].length, avg: rata(perBulan[b]) }));
    const layak = bulanan.filter(x => x.n >= 3);
    const bulanTerbaik = layak.length >= 2 ? layak.slice().sort((a,b)=>b.avg-a.avg)[0] : null;
    const bulanTerberat = layak.length >= 2 ? layak.slice().sort((a,b)=>a.avg-b.avg)[0] : null;
    return { from, to, mulai, es, totalDays, avg, trend, hardest, best, emos, tags, pos, neg, rantaiP, efekRendah, efekTinggi, ag, agBanding, agBerat, agRingan, bulanan, bulanTerbaik, bulanTerberat,
      dist: MOODS.map(m => es.filter(e=>e.mood===m.v).length) };
  }
  const labelMood = avg => MOODS[Math.max(0, Math.round(avg)-1)].label;
  // Kesimpulan umum: dihitung dari catatan, hanya kalimat yang datanya cukup
  function kesimpulan(a, jenis){
    if (!a.es.length) return [];
    const P = [], pct = a.totalDays ? Math.round(a.es.length / a.totalDays * 100) : 0;
    P.push((a.mulai > a.from ? 'Sejak mulai menulis jurnal pada '+fmtShort(a.mulai)+', kamu' : 'Kamu')+' mencatat '+a.es.length+' dari '+a.totalDays+' hari ('+pct+'%)'+(a.rantaiP >= 3 ? ', dengan rantai terpanjang '+a.rantaiP+' hari berturut-turut.' : '.'));
    P.push('Rata-rata mood '+koma(a.avg)+' dari 5 ('+labelMood(a.avg)+'). '+a.trend);
    if (a.emos.length){
      let s = 'Emosi yang paling sering hadir: '+daftarKata(a.emos.slice(0,3).map(x=>x[0]))+'.';
      if (a.pos + a.neg >= 5) s += ' Emosi menyenangkan muncul '+a.pos+' kali, emosi berat '+a.neg+' kali.';
      P.push(s);
    }
    if (a.tags.length){
      let s = 'Yang paling sering memengaruhi: '+daftarKata(a.tags.slice(0,3).map(x=>x[0]))+'.';
      if (a.efekRendah) s += ' Saat "'+a.efekRendah.k+'" ikut memengaruhi, mood rata-rata '+koma(a.efekRendah.avg)+', lebih rendah dari biasanya.';
      if (a.efekTinggi) s += ' Saat "'+a.efekTinggi.k+'" hadir, mood rata-rata '+koma(a.efekTinggi.avg)+', lebih tinggi dari biasanya.';
      P.push(s);
    }
    if (a.agBanding){
      const d = a.agBanding.ag - a.agBanding.no;
      P.push('Di hari yang ada agenda, mood rata-rata '+koma(a.agBanding.ag)+' ('+a.agBanding.nAg+' hari); tanpa agenda '+koma(a.agBanding.no)+' ('+a.agBanding.nNo+' hari).' +
        (Math.abs(d) < 0.3 ? ' Agenda tidak banyak mengubah perasaanmu.' : d < 0 ? ' Hari yang padat agenda cenderung terasa lebih berat.' : ' Hari dengan agenda justru cenderung terasa lebih baik.'));
    }
    if (a.agBerat.length) P.push('Hari-hari berat bertepatan dengan agenda: '+a.agBerat.slice(0,3).map(x => x.judul+' ('+fmtShort(x.date)+')').join(', ')+'.');
    if (jenis !== 'bulan' && a.bulanTerbaik && a.bulanTerberat && a.bulanTerbaik.b !== a.bulanTerberat.b)
      P.push('Bulan paling ringan: '+fmtBulan(a.bulanTerbaik.b)+' (rata-rata '+koma(a.bulanTerbaik.avg)+'). Bulan paling berat: '+fmtBulan(a.bulanTerberat.b)+' (rata-rata '+koma(a.bulanTerberat.avg)+').');
    return P;
  }
  function pertanyaan(jenis){
    return jenis === 'tahun' ? ['Apa tiga hal yang paling kamu syukuri tahun ini?','Bulan mana yang paling berat, dan apa yang membantumu melewatinya?','Kebiasaan apa yang ingin kamu bawa ke tahun depan, dan mana yang ingin kamu tinggalkan?','Apa yang ingin kamu katakan pada dirimu setahun lalu?']
      : ['Momen apa dari periode ini yang ingin kamu ingat?','Apa yang paling menguras energimu, dan apa yang bisa sedikit diubah ke depan?','Siapa yang menemanimu melewati hari-hari berat?','Satu hal kecil apa yang ingin kamu lakukan untuk dirimu berikutnya?'];
  }

  function bulanMiniHtml(ym, besar){
    const y = Number(ym.slice(0,4)), m = Number(ym.slice(5,7)) - 1;
    const first = (new Date(y,m,1).getDay() + 6) % 7, days = new Date(y,m+1,0).getDate();
    let c = '';
    for (let i=0;i<first;i++) c += '<i class="px kosong"></i>';
    for (let d=1; d<=days; d++){ const e = state.entries[ym+'-'+pad(d)]; c += e && e.mood ? (besar ? '<i class="px f">'+face(e.mood)+'</i>' : '<i class="px" style="background:'+MOODS[e.mood-1].c+'"></i>') : '<i class="px'+(ym+'-'+pad(d) > todayIso ? ' nanti' : '')+'"></i>'; }
    return '<div class="mini'+(besar?' besar':'')+'" aria-hidden="true">'+c+'</div>';
  }
  function ilustrasiHtml(a, per){
    if (ref.jenis === 'bulan') return bulanMiniHtml(ref.bulan, true);
    const bulan = [];
    if (ref.jenis === 'tahun') for (let i=1;i<=12;i++) bulan.push(ref.tahun+'-'+pad(i));
    else { let b = per.from.slice(0,7); while (b <= per.to.slice(0,7) && bulan.length < 24){ bulan.push(b); const y = Number(b.slice(0,4)), m = Number(b.slice(5,7)); b = m === 12 ? (y+1)+'-01' : y+'-'+pad(m+1); } }
    return '<div class="tahun">'+bulan.map(b => { const x = a.bulanan.find(z => z.b === b); return '<div class="tb'+(x?'':' redup')+'"><div class="tb-h"><b>'+BULAN[Number(b.slice(5,7))-1].slice(0,3)+'</b><span class="small muted">'+(x ? koma(x.avg) : '-')+'</span></div>'+bulanMiniHtml(b, false)+'</div>'; }).join('')+'</div>';
  }

  function renderRefleksi(){
    const per = periode(), a = analisis(per.from, per.to), P = kesimpulan(a, ref.jenis);
    const seg = [['bulan','Bulan'],['tahun','Tahun'],['rentang','Rentang']].map(x => '<button type="button" data-ref="'+x[0]+'" aria-pressed="'+(ref.jenis===x[0])+'">'+x[1]+'</button>').join('');
    const nav = ref.jenis === 'rentang'
      ? '<div class="row"><div style="flex:1;min-width:130px"><label for="from" class="small muted">Dari</label><input type="date" id="from" value="'+ref.from+'" max="'+todayIso+'"></div><div style="flex:1;min-width:130px"><label for="to" class="small muted">Sampai</label><input type="date" id="to" value="'+ref.to+'" max="'+todayIso+'"></div></div>'
      : '<div class="calhead"><button type="button" class="iconbtn" data-act="ref-prev" aria-label="Periode sebelumnya">'+IK.kiri+'</button><h2>'+per.judul+'</h2><button type="button" class="iconbtn" data-act="ref-next" aria-label="Periode berikutnya"'+(per.to >= todayIso ? ' disabled' : '')+'>'+IK.kanan+'</button></div>';
    let html = '<div class="row between"><button type="button" class="btn ghost sm" data-act="back-jurnal">'+IK.kiri+'Jurnal</button></div>' +
      '<div><h1>Refleksi</h1><p class="muted small">Kesimpulan dihitung otomatis dari catatanmu. Bukan diagnosis, cukup jadi bahan merenung.</p></div>' +
      '<div class="card"><div class="seg" role="group" aria-label="Jenis periode">'+seg+'</div>'+nav+'</div>';
    if (!a.es.length){
      view.innerHTML = html + '<div class="card"><p class="muted">Belum ada catatan di periode ini. Isi dari kalender di halaman Jurnal, catatan hari yang sudah lewat juga boleh.</p></div>';
      return;
    }
    const maxE = a.emos.length ? a.emos[0][1] : 1;
    html += '<div class="card"><h3>Kalender mood</h3>'+ilustrasiHtml(a, per) +
      '<div class="legend small muted">'+MOODS.map(m => '<span><i style="background:'+m.c+'"></i>'+m.label+'</span>').join('')+'</div></div>' +
      '<div class="card"><h3>Kesimpulan</h3><div class="stats"><div class="stat"><span class="small muted">Dicatat</span><b>'+a.es.length+'/'+a.totalDays+'</b><span class="small muted">hari</span></div>' +
      '<div class="stat"><span class="small muted">Rata-rata</span><b>'+koma(a.avg)+'</b><span class="small muted">'+labelMood(a.avg)+'</span></div>' +
      '<div class="stat"><span class="small muted">Rantai terpanjang</span><b>'+a.rantaiP+'</b><span class="small muted">hari</span></div></div>' +
      '<ul class="simpul">'+P.map(p => '<li>'+esc(p)+'</li>').join('')+'</ul></div>' +
      '<div class="card"><h3>Emosi yang sering muncul</h3>'+(a.emos.length ? '<div class="bars">'+a.emos.slice(0,6).map(([k,v]) => '<div class="bar"><span>'+k+'</span><span class="t"><i style="width:'+Math.round(v/maxE*100)+'%"></i></span><span class="c">'+v+'×</span></div>').join('')+'</div>' : '<p class="small muted">Belum ada emosi yang dicatat.</p>')+'</div>' +
      '<div class="card"><h3>Yang paling memengaruhi</h3>'+(a.tags.length ? '<div class="chips">'+a.tags.slice(0,8).map(([k,v]) => '<span class="chip static">'+esc(k)+' · '+v+'</span>').join('')+'</div>' : '<p class="small muted">Belum ada yang dicatat.</p>')+'</div>';
    if (a.agBerat.length || a.agRingan.length)
      html += '<div class="card"><h3>Agenda & perasaan</h3>' +
        (a.agBerat.length ? '<p class="small muted">Di hari yang berat</p><ul class="ag-list">'+a.agBerat.map(x => '<li><span class="ag-j">'+fmtShort(x.date)+'</span><span class="ag-t">'+esc(x.judul)+'</span></li>').join('')+'</ul>' : '') +
        (a.agRingan.length ? '<p class="small muted">Di hari yang baik</p><ul class="ag-list">'+a.agRingan.map(x => '<li><span class="ag-j">'+fmtShort(x.date)+'</span><span class="ag-t">'+esc(x.judul)+'</span></li>').join('')+'</ul>' : '') + '</div>';
    html += '<div class="card"><h3>Pertanyaan untuk direnungkan</h3><ol class="tanya">'+pertanyaan(ref.jenis).map(q => '<li>'+q+'</li>').join('')+'</ol></div>' +
      '<div class="card"><h3>Simpan atau kirim</h3><label class="switch"><input type="checkbox" id="ref-tulisan"'+(ref.tulisan?' checked':'')+'> Sertakan tulisan harian</label>' +
      '<button type="button" class="btn wide" data-act="pdf">Unduh / bagikan PDF</button>' +
      (navigator.share ? '<button type="button" class="btn ghost wide" data-act="share-text">Bagikan sebagai teks</button>' : '') +
      '<button type="button" class="btn ghost wide" data-act="copy">Salin sebagai teks</button><p class="small muted">PDF berisi kalender mood, kesimpulan, dan pertanyaan refleksi. Matikan "tulisan harian" kalau mau dikirim ke orang lain tanpa isi jurnalmu.</p></div>';
    view.innerHTML = html;
  }

  function summaryText(){
    const per = periode(), a = analisis(per.from, per.to);
    const L = ['JOURNAL: REFLEKSI '+per.judul.toUpperCase(), fmtLong(a.from)+' - '+fmtLong(a.to), '', 'KESIMPULAN'].concat(kesimpulan(a, ref.jenis).map(p => '- '+p), ['']);
    L.push('EMOSI YANG SERING MUNCUL', a.emos.length ? a.emos.slice(0,6).map(([k,v])=>k+' ('+v+'x)').join(', ') : '-', '');
    L.push('YANG PALING MEMENGARUHI', a.tags.length ? a.tags.slice(0,6).map(([k,v])=>k+' ('+v+'x)').join(', ') : '-', '');
    L.push('PERTANYAAN UNTUK DIRENUNGKAN'); pertanyaan(ref.jenis).forEach((q,i) => L.push((i+1)+'. '+q));
    if (ref.tulisan){
      L.push('', 'CATATAN HARIAN');
      a.es.forEach(e => { L.push('', fmtLong(e.date)+' - '+MOODS[e.mood-1].label+((e.emotions||[]).length?' ('+e.emotions.join(', ')+')':'')); (a.ag[e.date]||[]).forEach(t => L.push('  Agenda: '+(t.jam ? t.jam+' ' : '')+t.judul)); (e.answers||[]).filter(x=>x.text).forEach(x => L.push('- '+x.text)); });
    }
    return L.join('\n');
  }

  // ---------- PDF (jsPDF, A4). Ilustrasi = kalender mood tiap bulan yang terisi ----------
  const pdfTxt = s => String(s).replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/…/g,'...').replace(/·/g,'-').replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g,'');
  function buildPdf(){
    const per = periode(), a = analisis(per.from, per.to);
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error('nolib');
    const doc = new J({unit:'mm', format:'a4'});
    const M = 16, PW = 210 - 2*M, INK = [20,23,28], MUT = [91,100,114], LINE = [226,229,235], ACC = [101,80,200], AGC = [47,95,191], LBC = [200,40,50];
    const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
    let y = 20;
    const need = h => { if (y + h > 282){ doc.addPage(); y = 20; } };
    const head = t => { need(16); y += 5; doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor(...ACC); doc.text(pdfTxt(t), M, y); y += 2.2; doc.setDrawColor(...LINE); doc.line(M, y, M+PW, y); y += 6; doc.setTextColor(...INK); };
    const para = (t, size, warna, indent) => { const s = size || 10.5, x = M + (indent || 0); doc.setFont('helvetica','normal'); doc.setFontSize(s); doc.setTextColor(...(warna || INK)); doc.splitTextToSize(pdfTxt(t), PW - (indent || 0)).forEach(l => { need(s*0.5); doc.text(l, x, y); y += s*0.46; }); y += 1.6; doc.setTextColor(...INK); };
    // wajah mood kecil: lingkaran warna + mata + mulut
    const wajah = (cx, cy, r, v) => {
      doc.setFillColor(...hex(MOODS[v-1].hex)); doc.circle(cx, cy, r, 'F');
      if (r < 2.2) return;
      doc.setFillColor(...INK); doc.circle(cx - r*0.35, cy - r*0.2, r*0.11, 'F'); doc.circle(cx + r*0.35, cy - r*0.2, r*0.11, 'F');
      doc.setDrawColor(...INK); doc.setLineWidth(r*0.09);
      const x0 = cx - r*0.4, w = r*0.8;
      if (v >= 4) doc.lines([[w*0.3, r*0.32, w*0.7, r*0.32, w, 0]], x0, cy + r*0.18, [1,1], 'S');
      else if (v === 3) doc.line(x0, cy + r*0.35, x0 + w, cy + r*0.35);
      else doc.lines([[w*0.3, -r*0.28, w*0.7, -r*0.28, w, 0]], x0, cy + r*0.48, [1,1], 'S');
      doc.setLineWidth(0.2);
    };
    // satu bulan sebagai kalender; besar = dengan wajah, angka tanggal, tanda agenda & libur
    const gambarBulan = (ym, x, y0, w, besar) => {
      const yy = Number(ym.slice(0,4)), m = Number(ym.slice(5,7)) - 1, first = (new Date(yy,m,1).getDay() + 6) % 7, days = new Date(yy,m+1,0).getDate();
      const cell = w/7; let top = y0;
      if (besar){ doc.setFont('helvetica','bold'); doc.setFontSize(8); doc.setTextColor(...MUT); ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].forEach((d,i) => doc.text(d, x + i*cell + cell/2, top + 3, {align:'center'})); top += 6; }
      for (let d=1; d<=days; d++){
        const i = first + d - 1, cx = x + (i%7)*cell, cy = top + Math.floor(i/7)*cell, k = ym+'-'+pad(d), e = state.entries[k];
        const g = besar ? 1.2 : 0.45;
        doc.setFillColor(243,244,247); doc.roundedRect(cx + g/2, cy + g/2, cell - g, cell - g, besar ? 2.2 : 0.8, besar ? 2.2 : 0.8, 'F');
        if (e && e.mood){ if (besar) wajah(cx + cell/2, cy + cell/2 + 0.6, cell*0.32, e.mood); else { doc.setFillColor(...hex(MOODS[e.mood-1].hex)); doc.roundedRect(cx + g/2, cy + g/2, cell - g, cell - g, 0.8, 0.8, 'F'); } }
        if (besar){
          const lb = liburPada(k);
          doc.setFont('helvetica','bold'); doc.setFontSize(7); doc.setTextColor(...(lb ? LBC : MUT)); doc.text(String(d), cx + 2.2, cy + 4.2);
          if (agendaHari(k).length){ doc.setFillColor(...AGC); doc.circle(cx + cell - 2.8, cy + 3, 0.9, 'F'); }
        }
      }
      return (top - y0) + Math.ceil((first + days)/7) * cell;
    };
    const legenda = () => { need(8); let x = M; doc.setFontSize(8.5); doc.setFont('helvetica','normal'); MOODS.forEach(m => { doc.setFillColor(...hex(m.hex)); doc.circle(x + 1.6, y - 1.2, 1.6, 'F'); doc.setTextColor(...MUT); doc.text(m.label, x + 4.6, y); x += 6 + doc.getTextWidth(m.label) + 4; });
      if (agendaAktif()){ doc.setFillColor(...AGC); doc.circle(x + 1.2, y - 1.2, 0.9, 'F'); doc.text('Ada agenda', x + 3.6, y); } y += 6; doc.setTextColor(...INK); };

    // ---- halaman 1: judul + ilustrasi + kesimpulan ----
    doc.setFont('helvetica','bold'); doc.setFontSize(10); doc.setTextColor(...ACC); doc.text('JOURNAL', M, y); y += 9;
    doc.setFontSize(24); doc.setTextColor(...INK); doc.text(pdfTxt('Refleksi '+per.judul), M, y); y += 7;
    doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.setTextColor(...MUT);
    doc.text(pdfTxt((state.profile && state.profile.name ? state.profile.name+' - ' : '')+fmtLong(a.from)+' sampai '+fmtLong(a.to < todayIso ? a.to : todayIso)), M, y); y += 8;
    if (ref.jenis === 'bulan'){ y += gambarBulan(ref.bulan, M + 14, y, PW - 28, true) + 4; legenda(); }
    else {
      const bulan = ref.jenis === 'tahun' ? Array.from({length:12}, (_, i) => ref.tahun+'-'+pad(i+1)) : a.bulanan.map(x => x.b).slice(0, 12);
      const kol = 4, gap = 6, w = (PW - gap*(kol-1)) / kol;
      for (let r = 0; r < Math.ceil(bulan.length/kol); r++){
        need(w + 10); let tinggi = 0;
        bulan.slice(r*kol, r*kol+kol).forEach((b, i) => {
          const x = M + i*(w+gap), info = a.bulanan.find(z => z.b === b);
          doc.setFont('helvetica','bold'); doc.setFontSize(9); doc.setTextColor(...(info ? INK : MUT)); doc.text(BULAN[Number(b.slice(5,7))-1], x, y);
          doc.setFont('helvetica','normal'); doc.setTextColor(...MUT); doc.text(info ? koma(info.avg)+' - '+info.n+' hr' : '-', x + w, y, {align:'right'});
          tinggi = Math.max(tinggi, gambarBulan(b, x, y + 2, w, false));
        });
        y += tinggi + 8;
      }
      legenda();
    }
    // angka utama
    need(20); const bw = (PW - 8)/3;
    [['Dicatat', a.es.length+'/'+a.totalDays+' hari'], ['Rata-rata mood', koma(a.avg)+' ('+labelMood(a.avg)+')'], ['Rantai terpanjang', a.rantaiP+' hari']].forEach((s, i) => {
      const x = M + i*(bw+4); doc.setFillColor(246,244,253); doc.roundedRect(x, y, bw, 16, 3, 3, 'F');
      doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text(s[0], x + 4, y + 6);
      doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor(...INK); doc.text(pdfTxt(s[1]), x + 4, y + 12.5);
    });
    y += 21;
    head('Kesimpulan');
    kesimpulan(a, ref.jenis).forEach(p => { need(6); doc.setFillColor(...ACC); doc.circle(M + 1.2, y - 1.3, 0.8, 'F'); para(p, 10.5, INK, 5); });
    head('Emosi yang sering muncul');
    if (a.emos.length){ const mx = a.emos[0][1]; a.emos.slice(0,6).forEach(([k,v]) => { need(7); doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.text(k, M, y); doc.setFillColor(238,234,251); doc.roundedRect(M+30, y-3.2, PW-45, 3.6, 1.8, 1.8, 'F'); doc.setFillColor(...ACC); doc.roundedRect(M+30, y-3.2, Math.max(3,(PW-45)*v/mx), 3.6, 1.8, 1.8, 'F'); doc.text(v+'x', M+PW, y, {align:'right'}); y += 6.5; }); y += 1; }
    else para('Belum ada emosi yang dicatat.', 10, MUT);
    head('Yang paling memengaruhi');
    para(a.tags.length ? a.tags.slice(0,8).map(([k,v])=>k+' ('+v+'x)').join(',  ') : 'Belum ada yang dicatat.');
    if (a.agBerat.length || a.agRingan.length){
      head('Agenda & perasaan');
      if (a.agBerat.length) para('Di hari yang berat: '+a.agBerat.map(x => x.judul+' ('+fmtShort(x.date)+')').join(', ')+'.');
      if (a.agRingan.length) para('Di hari yang baik: '+a.agRingan.map(x => x.judul+' ('+fmtShort(x.date)+')').join(', ')+'.');
    }
    head('Pertanyaan untuk direnungkan');
    pertanyaan(ref.jenis).forEach((q, i) => { need(22); para((i+1)+'. '+q, 10.5); doc.setDrawColor(...LINE); [0,7].forEach(d => doc.line(M+5, y+3+d, M+PW, y+3+d)); y += 16; });

    // ---- tahun / rentang: satu halaman per bulan yang terisi ----
    if (ref.jenis !== 'bulan'){
      a.bulanan.forEach(x => {
        doc.addPage(); y = 20;
        const y2 = Number(x.b.slice(0,4)), m2 = Number(x.b.slice(5,7));
        const ab = analisis(x.b+'-01', x.b+'-'+pad(new Date(y2,m2,0).getDate()));
        doc.setFont('helvetica','bold'); doc.setFontSize(18); doc.setTextColor(...INK); doc.text(fmtBulan(x.b), M, y); y += 6;
        doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.setTextColor(...MUT); doc.text(ab.es.length+' hari tercatat - rata-rata '+koma(ab.avg)+' ('+labelMood(ab.avg)+')', M, y); y += 7;
        y += gambarBulan(x.b, M + 30, y, PW - 60, true) + 4; legenda();
        head('Kesimpulan bulan ini'); kesimpulan(ab, 'bulan').slice(1).forEach(p => { need(6); doc.setFillColor(...ACC); doc.circle(M + 1.2, y - 1.3, 0.8, 'F'); para(p, 10.5, INK, 5); });
      });
    }

    // ---- tulisan harian (opsional) ----
    if (ref.tulisan){
      doc.addPage(); y = 20; head('Catatan harian');
      a.es.forEach(e => {
        need(12); doc.setFillColor(...hex(MOODS[e.mood-1].hex)); doc.circle(M+1.8, y-1.3, 1.8, 'F');
        doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.setTextColor(...INK); doc.text(pdfTxt(fmtLong(e.date)+'  -  '+MOODS[e.mood-1].label), M+6, y); y += 5;
        const meta = [(e.emotions||[]).join(', '), (e.tags||[]).join(', ')].filter(Boolean).join('  |  ');
        if (meta) para(meta, 9, MUT, 6);
        (a.ag[e.date] || []).forEach(t => para('Agenda: '+(t.jam ? t.jam+' ' : '')+(t.judul || ''), 9, AGC, 6));
        (e.answers||[]).filter(x=>x.text).forEach(x => para(x.text, 10.5, INK, 6));
        y += 2;
      });
    }
    // nomor halaman
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++){ doc.setPage(i); doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(...MUT); doc.text(pdfTxt('Journal - Refleksi '+per.judul+'   '+i+'/'+n), 105, 290, {align:'center'}); }
    return doc.output('blob');
  }

  // Simpan PDF: di iPhone/Android pakai lembar "Bagikan" (bisa langsung ke WA/Files), di laptop unduh biasa
  async function saveFile(blob, filename, title){
    try {
      const file = new File([blob], filename, {type:blob.type});
      if (navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share({files:[file], title:title});
        return 'shared';
      }
    } catch(e){ if (e && e.name === 'AbortError') return 'cancelled'; }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'downloaded';
  }

  // ---------- Perayaan lencana ----------
  const dlg = document.getElementById('rayakan');
  function rayakan(l){
    if (!dlg) { toast('Lencana baru: '+l.nama, 3000); return; }
    dlg.innerHTML = '<div class="ry"><span class="ry-api">'+apiSvg(true)+'<b>'+l.n+'</b></span><h2 id="ry-h">'+l.n+' hari beruntun</h2><p class="ry-nama">Lencana '+l.nama+'</p><p>'+l.teks+'</p>' +
      '<button type="button" class="btn wide" data-act="ry-tutup" autofocus>Lanjut mencatat</button></div>';
    if (typeof dlg.showModal === 'function') { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } } else dlg.setAttribute('open', '');
  }
  if (dlg) dlg.addEventListener('click', ev => { if (ev.target === dlg || ev.target.closest('[data-act="ry-tutup"]')) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); } });

  const IK = {
    kiri: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    kanan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
  };

  function render(){
    if (!state.profile){ renderOnboard(); return; }
    tabsEl.classList.remove('hidden');
    document.querySelectorAll('nav.tabs button').forEach(b => { if (b.dataset.tab===tab) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
    if (tab === 'berdua') { window.Berdua.render(view); return; }   // Couple Journaling (berdua.js)
    if (mode === 'refleksi') renderRefleksi(); else renderJurnal();
  }

  function editableProfile(){ return state.profile || draftProfile; }
  function persistName(){ const nm = document.getElementById('nm'); if (nm) editableProfile().name = nm.value.trim(); }
  function saveAnswer(){
    const ta = document.getElementById('ans'); const e = state.entries[selDay]; if (!ta || !e) return;
    const cur = promptSteps(e)[stepIdx]; const txt = ta.value.trim();
    e.answers = e.answers.filter(a => a.prompt !== cur);
    if (txt) e.answers.push({prompt:cur, text:txt});
    save();
  }
  function pilihHari(k){
    saveAnswer();
    if (k !== selDay){ randomPrompt = null; stepIdx = 0; }
    selDay = k; calMonth = k.slice(0,7);
  }
  // simpan mood untuk tanggal k (hari ini atau susulan). Mengembalikan true kalau entri baru.
  function setMood(k, v){
    const first = !state.entries[k];
    const e = state.entries[k] || {date:k, emotions:[], tags:[], answers:[]};
    e.mood = v; state.entries[k] = e;
    if (first){ randomPrompt = null; stepIdx = 0; }
    save();
    return first;
  }

  tabsEl.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-tab]'); if (!b || !b.dataset.tab) return;
    if (tab === 'jurnal') saveAnswer();
    tab = b.dataset.tab; mode = 'catat'; render(); window.scrollTo(0, 0);
  });

  view.addEventListener('click', async ev => {
    const t = ev.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.age){ persistName(); editableProfile().age = d.age; if (state.profile) save(); render(); return; }
    if (d.cond){ persistName(); const p = editableProfile(); p.conditions = p.conditions.includes(d.cond) ? p.conditions.filter(x=>x!==d.cond) : p.conditions.concat(d.cond); if (state.profile) save(); t.setAttribute('aria-pressed', p.conditions.includes(d.cond)); return; }
    if (d.rmtag !== undefined){ persistName(); const p = editableProfile(); p.extraTags.splice(Number(d.rmtag),1); if (state.profile) save(); render(); return; }
    if (d.mood){
      const first = setMood(selDay, Number(d.mood));
      render();
      if (!(first && cekLencanaBaru())){
        const r = rantai();
        toast(!first ? 'Mood diperbarui' : selDay === todayIso && r.cur >= 2 ? r.cur+' hari beruntun. Terima kasih sudah meluangkan waktu.' : selDay === todayIso ? 'Tersimpan. Terima kasih sudah meluangkan waktu.' : 'Catatan '+fmtShort(selDay)+' tersimpan', first ? 2800 : 1800);
      }
      return;
    }
    if (d.emo || d.tag){
      const e = state.entries[selDay]; if (!e) return; const key = d.emo ? 'emotions' : 'tags'; const val = d.emo || d.tag;
      e[key] = e[key].includes(val) ? e[key].filter(x=>x!==val) : e[key].concat(val);
      save(); t.setAttribute('aria-pressed', e[key].includes(val)); return;
    }
    if (d.day){
      const sebelum = selDay;
      pilihHari(d.day); render();
      if (d.day !== sebelum){ const h = document.getElementById('hari'); if (h && h.getBoundingClientRect().top > window.innerHeight * 0.7) h.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block:'start'}); }
      return;
    }
    if (d.lencana){ const l = LENCANA.find(x => String(x.n) === d.lencana); if (l) toast('Lencana '+l.nama+': '+l.n+' hari beruntun'+(rantai().best >= l.n ? ', sudah diraih' : ''), 2400); return; }
    if (d.ref){ ref.jenis = d.ref; render(); return; }
    switch (d.act){
      case 'ob-next': persistName(); onboardStep = 1; render(); window.scrollTo(0, 0); break;
      case 'ob-back': onboardStep = 0; render(); break;
      case 'ob-done': state.profile = draftProfile; save(); tab = 'jurnal'; render(); toast('Siap mencatat'); break;
      case 'add-tag': { persistName(); const inp = document.getElementById('newTag'); const v = inp.value.trim(); if (!v){ inp.focus(); return; } const p = editableProfile(); if (!p.extraTags.includes(v)) p.extraTags.push(v); if (state.profile) save(); render(); break; }
      case 'shuffle': saveAnswer(); { const e = state.entries[selDay]; const old = randomPrompt; randomPrompt = pickRandom(e.mood); e.answers = e.answers.filter(a => a.prompt !== old || a.text); save(); } render(); break;
      case 'step-prev': saveAnswer(); stepIdx--; render(); break;
      case 'step-next': saveAnswer(); stepIdx++; render(); break;
      case 'step-done': saveAnswer(); toast(selDay === todayIso ? 'Catatan hari ini tersimpan' : 'Catatan '+fmtShort(selDay)+' tersimpan'); render(); break;
      case 'prev': case 'next': { const y = Number(calMonth.slice(0,4)), m = Number(calMonth.slice(5,7)) - 1 + (d.act === 'next' ? 1 : -1); const x = new Date(y, m, 1); calMonth = x.getFullYear()+'-'+pad(x.getMonth()+1); render(); break; }
      case 'cal-today': calMonth = todayIso.slice(0,7); render(); break;
      case 'ke-hari-ini': pilihHari(todayIso); render(); break;
      case 'refleksi': saveAnswer(); mode = 'refleksi'; ref.bulan = calMonth <= todayIso.slice(0,7) ? calMonth : todayIso.slice(0,7); ref.tahun = Number(ref.bulan.slice(0,4)); render(); window.scrollTo(0, 0); break;
      case 'back-jurnal': mode = 'catat'; render(); window.scrollTo(0, 0); break;
      case 'ref-prev': case 'ref-next': {
        const s = d.act === 'ref-next' ? 1 : -1;
        if (ref.jenis === 'tahun') ref.tahun += s;
        else { const y = Number(ref.bulan.slice(0,4)), m = Number(ref.bulan.slice(5,7)) - 1 + s; const x = new Date(y, m, 1); ref.bulan = x.getFullYear()+'-'+pad(x.getMonth()+1); }
        render(); break;
      }
      case 'copy': try { await navigator.clipboard.writeText(summaryText()); toast('Teks refleksi disalin'); } catch(e){ toast('Browser menolak menyalin, coba lagi'); } break;
      case 'share-text': try { await navigator.share({title:'Refleksi Journal', text:summaryText()}); } catch(e){ if (!e || e.name !== 'AbortError') toast('Gagal membagikan, pakai Salin'); } break;
      case 'pdf': {
        let blob; try { blob = buildPdf(); } catch(e){ toast('PDF belum bisa dibuat, coba Salin sebagai teks'); return; }
        const r = await saveFile(blob, 'Journal '+periode().nama+'.pdf', 'Refleksi Journal');
        toast(r === 'cancelled' ? 'Dibatalkan' : r === 'shared' ? 'PDF siap dikirim' : 'PDF diunduh');
        break;
      }
    }
  });

  view.addEventListener('change', ev => {
    const t = ev.target;
    if (t.id === 'nm' && state.profile){ state.profile.name = t.value.trim(); save(); }
    if (t.id === 'ref-tulisan') ref.tulisan = t.checked;
    if (t.id === 'from' || t.id === 'to'){ ref[t.id] = t.value || ref[t.id]; if (ref.from > ref.to){ const x = ref.from; ref.from = ref.to; ref.to = x; } render(); }
  });
  view.addEventListener('input', ev => { if (ev.target.id === 'ans') saveAnswer(); });
  view.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    if (ev.target.id === 'newTag'){ ev.preventDefault(); view.querySelector('[data-act="add-tag"]').click(); }
  });

  // Saat app dibuka lagi (mis. besok pagi), ganti ke tanggal hari ini
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const now = iso(new Date());
    if (now !== todayIso){ saveAnswer(); const diHariIni = selDay === todayIso; todayIso = now; if (diHariIni){ selDay = now; calMonth = now.slice(0,7); randomPrompt = null; stepIdx = 0; } render(); }
  });

  // service worker app utama (scope /) juga meng-cache Journal
  if ('serviceWorker' in navigator && location.protocol === 'https:'){
    window.addEventListener('load', () => { navigator.serviceWorker.register('../sw.js').catch(()=>{}); });
  }

  // Mood dari Beranda: ?mood=berat|lelah|biasa|baik|senang (urutan 1–5 sama dengan MOODS di sini)
  let rayakanBeranda = false;
  (function moodDariBeranda(){
    const q = new URLSearchParams(location.search).get('mood');
    const v = ['berat','lelah','biasa','baik','senang'].indexOf(q) + 1;
    if (history.replaceState && q !== null) history.replaceState(null, '', location.pathname);
    if (!v) return;
    selDay = todayIso;
    rayakanBeranda = setMood(todayIso, v);
    setTimeout(() => toast('Mood dari Beranda: ' + MOODS[v-1].label), 300);
  })();

  render();
  if (rayakanBeranda) cekLencanaBaru();
  document.body.insertAdjacentHTML('beforeend', Fitur.navHtml('mood'));   // menu bawah bersama (shared/fitur.js)
  tandaSinkron();
  if (REMOTE) {
    antreKirim();                 // data lama di HP ikut terkirim sekali (kalau bukan data contoh)
    kirim(true);
    window.addEventListener('online', () => kirim(true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kirim(true); });
  }
})();
