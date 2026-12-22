/**
 * pwa.js — Oyunun telefona/bilgisayara uygulama gibi kurulması ve çevrimdışı açılması.
 * Yalnızca bir web adresinden (https veya yerel sunucu) açılınca çalışır; dosyaya çift
 * tıklayınca tarayıcı buna izin vermediği için sessizce atlanır ve oyun aynen çalışır.
 */
(function (SS) {
  'use strict';
  const web = location.protocol === 'https:' || (location.protocol === 'http:' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  const installed = () => navigator.standalone === true || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let offer = null; const button = document.getElementById('b-install'), hint = document.getElementById('ioshint');

  if (web) {
    // Bildirim dosyası file:// altında engellendiği için bağlantısı yalnızca burada eklenir.
    const link = document.createElement('link'); link.rel = 'manifest'; link.href = 'manifest.webmanifest'; document.head.appendChild(link);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('[kurulum] çevrimdışı destek açılamadı:', e.message));
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; button.hidden = false; });
    addEventListener('appinstalled', () => { offer = null; button.hidden = true; });
    // iPhone/iPad kurulum penceresi açtırmaz; kullanıcıya nereye dokunacağı söylenir.
    hint.hidden = !ios || installed();
  }
  button.addEventListener('click', async () => { if (!offer) return; const o = offer; offer = null; button.hidden = true; try { await o.prompt(); } catch (e) { console.warn('[kurulum] pencere açılamadı:', e.message); } });

  SS.pwa = { installed, ios };
})(window.SS);
