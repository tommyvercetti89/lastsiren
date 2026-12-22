/**
 * sw.js — Çevrimdışı destek (service worker).
 * Önce ağa bakar ki yeni sürüm hemen gelsin; ağ yoksa veya çok yavaşsa kayıtlı kopyayı verir.
 * Yalnızca bu oyunun kendi dosyalarına karışır. Yeni bir dosya eklenirse FILES listesine de yazılmalıdır.
 */
'use strict';
const PREFIX = 'last-siren-', CACHE = PREFIX + 'v4', WAIT = 4000;
const FILES = [
  'index.html', 'manifest.webmanifest', 'css/style.css', 'lib/three.min.js',
  'js/core/utils.js', 'js/core/settings.js', 'js/core/i18n.js', 'js/core/input.js', 'js/core/pwa.js', 'js/core/progress.js',
  'js/gfx/textures.js', 'js/gfx/shaders.js', 'js/gfx/lightvolume.js', 'js/gfx/pipeline.js', 'js/gfx/sdf.js', 'js/gfx/fx.js',
  'js/world/builder.js', 'js/world/physics.js', 'js/world/props.js', 'js/world/area.js', 'js/world/map.js', 'js/world/hall.js', 'js/world/camp.js',
  'js/entities/barricades.js', 'js/entities/wall.js', 'js/entities/zombieModel.js', 'js/entities/zombies.js', 'js/entities/player.js', 'js/entities/weaponModels.js', 'js/entities/weapons.js', 'js/entities/mgun.js', 'js/entities/fighterModel.js', 'js/entities/fighterPose.js', 'js/entities/fighters.js',
  'js/systems/mods.js', 'js/systems/audio.js', 'js/systems/touch.js', 'js/systems/hud.js', 'js/systems/items.js', 'js/systems/markers.js', 'js/systems/shop.js', 'js/systems/cards.js', 'js/systems/orders.js', 'js/systems/siege.js', 'js/systems/director.js', 'js/main.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'
];
const SCOPE = new URL('./', self.location).href, KNOWN = new Set(FILES.map((f) => new URL(f, SCOPE).href));

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
// Aynı adreste başka oyunlar da olabilir (GitHub Pages): yalnızca kendi eski kayıtlarımız silinir.
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

/** Dosyayı ağdan ister, başarılıysa kaydını tazeler; olmazsa kayıttan verir. key: kayıttaki adres. */
async function serve(request, key) {
  const cache = await caches.open(CACHE), net = fetch(key, { cache: 'no-cache' }).then(async (r) => { if (r.ok && r.type === 'basic') { try { await cache.put(key, r.clone()); } catch (err) { console.warn('[çevrimdışı] kaydedilemedi:', err.message); } } return r; });
  const late = new Promise((done) => setTimeout(done, WAIT, null)); let res = null; try { res = await Promise.race([net, late]); } catch (err) { console.info('[çevrimdışı] ağ yok, kayıtlı kopya kullanılıyor'); }
  if (res && res.ok) return res; return (await cache.match(key)) || res || net;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url); u.search = u.hash = ''; const key = u.href === SCOPE ? SCOPE + 'index.html' : u.href; if (KNOWN.has(key)) e.respondWith(serve(e.request, key));
});
