/* Lingkungan app. Dimuat paling awal di setiap halaman (sebelum skrip lain).
   Production HANYA di domain production di bawah; domain lain (web staging, preview Vercel, localhost)
   memakai backend staging (Edge Function "kantong-staging", hanya akun tes). Kalau nanti menambah domain
   production baru, tambahkan di PRODUKSI: tanpa itu web baru memakai staging dan akun asli ditolak (aman). */
(function () {
  var PRODUKSI = ['dompet-app.vercel.app', 'dompet-app-membersamai.vercel.app', 'dompet-app-git-main-membersamai.vercel.app'];
  var DASAR = 'https://serskylzlevhjidqrvjm.supabase.co/functions/v1/';
  var prod = PRODUKSI.indexOf(location.hostname) >= 0;
  window.KANTONG_ENV = prod ? 'production' : 'staging';
  if (!window.KANTONG_API) window.KANTONG_API = DASAR + (prod ? 'kantong' : 'kantong-staging');
  if (prod) return;
  document.title = '[STAGING] ' + document.title;
  function tanda() {
    if (document.getElementById('env-staging')) return;
    var el = document.createElement('div');
    el.id = 'env-staging';
    el.textContent = 'STAGING';
    el.setAttribute('aria-label', 'Web staging: hanya data tes');
    el.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 4px);left:50%;transform:translateX(-50%);z-index:2147483647;' +
      'background:#F59E0B;color:#1F1300;font:700 11px/1 system-ui,sans-serif;letter-spacing:.08em;padding:4px 10px;border-radius:999px;pointer-events:none;opacity:.92';
    document.body.appendChild(el);
  }
  if (document.body) tanda(); else document.addEventListener('DOMContentLoaded', tanda);
})();
