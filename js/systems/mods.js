/**
 * mods.js — Silah eklentileri: tanımlar, parça sayacı ve hangi silahta neyin takılı olduğu.
 * Çizim ve atış burada yapılmaz; weapons.js, apply() ile hesaplanan silah değerlerini kullanır.
 * Parça kazandırmanın tek kapısı addPart()'tır: ileride başka bir ödül yöntemi istenirse
 * oyunun geri kalanına dokunmadan yalnızca oradan bağlanabilir.
 */
(function (SS) {
  'use strict';
  /** Hangi silaha hangi eklentiler takılabilir. */
  const FOR = { pistol: ['suppressor', 'extmag', 'laser'], smg: ['suppressor', 'extmag', 'laser', 'grip'], shotgun: ['choke', 'extmag', 'laser'], rifle: ['suppressor', 'extmag', 'laser', 'grip'], sniper: ['suppressor', 'extmag'], mgun: [] };
  /** Susturucunun namluya eklediği uzunluk (metre). */
  const SUP_LEN = { pistol: 0.125, smg: 0.14, rifle: 0.155, sniper: 0.18 };
  /** Eklentilerin etkisi. d: silah değerlerinin KOPYASI (asıl tanım hiç değişmez), id: silah. */
  const EFFECT = {
    suppressor(d, id) { d.quiet = true; d.noise *= 0.3; d.dmg *= 0.92; d.muz = [d.muz[0], d.muz[1], d.muz[2] - SUP_LEN[id]]; },
    choke(d) { d.spread *= 0.6; d.range = 26; d.muz = [d.muz[0], d.muz[1], d.muz[2] - 0.035]; },
    extmag(d) { d.mag = Math.round(d.mag * 1.5); if (!d.shell) d.reload *= 1.15; },
    laser(d) { d.spread *= 0.5; d.laser = true; },
    grip(d) { d.kick = [d.kick[0] * 0.6, d.kick[1] * 0.6]; d.vk *= 0.8; }
  };
  let parts = 0; const owned = new Set(), fitted = new Set(), key = (id, m) => id + ':' + m;
  const valid = (id, m) => Object.prototype.hasOwnProperty.call(FOR, id) && FOR[id].includes(m);

  /** Yeni oyun: bir parçayla başlanır ki oyuncu eklentileri hemen deneyebilsin. */
  function reset() { parts = 1; owned.clear(); fitted.clear(); }
  /** Kayıt noktası için kopya alır / geri yükler. */
  const snapshot = () => ({ parts, owned: [...owned], fitted: [...fitted] });
  function restore(s) { parts = s.parts; owned.clear(); fitted.clear(); s.owned.forEach((k) => owned.add(k)); s.fitted.forEach((k) => fitted.add(k)); SS.events.emit('mods'); }
  /** Parça kazandırır. @param {number} [n] adet (geçersiz veya negatifse yok sayılır). */
  function addPart(n) { n = n === undefined ? 1 : Math.floor(Number(n)); if (!Number.isFinite(n) || n <= 0) return; parts += n; SS.events.emit('mods'); }

  /**
   * Eklentiyi takar/söker. İlk takış bir parça harcar; sonrası ücretsizdir.
   * @returns {boolean} değişiklik oldu mu (parça yoksa veya eklenti silaha uymuyorsa false)
   */
  function toggle(id, m) {
    if (!valid(id, m)) return false; const k = key(id, m); if (!owned.has(k)) { if (parts < 1) return false; parts--; owned.add(k); fitted.add(k); } else if (fitted.has(k)) fitted.delete(k); else fitted.add(k);
    SS.weapons.applyMods(id); SS.events.emit('mods'); return true;
  }
  const has = (id, m) => fitted.has(key(id, m)), owns = (id, m) => owned.has(key(id, m));
  /** Silahın temel değerlerinden, takılı eklentilerle etkin değerleri üretir. */
  function apply(id, base) { const d = Object.assign({}, base); for (const m of FOR[id]) if (has(id, m)) EFFECT[m](d, id); return d; }

  SS.mods = { FOR, SUP_LEN, reset, snapshot, restore, addPart, toggle, has, owns, apply, get parts() { return parts; } };
})(window.SS);
