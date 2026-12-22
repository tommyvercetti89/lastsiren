/**
 * hud.js — Ekran arayüzü: can, mermi, görev, nişangâh, uyarılar.
 * Yazılar her zaman textContent ile basılır (HTML enjeksiyonu mümkün değildir) ve DOM'a
 * yalnızca değer değiştiğinde dokunulur (performans).
 */
(function (SS) {
  'use strict';
  const $ = (id) => document.getElementById(id), U = SS.U, cache = new Map(); let els = null, hitT = 0, bannerT = 0, scoped = false; const v = new THREE.Vector3(); let marker = null; const dmg = [];
  /** Metni yalnızca değiştiyse yazar. */
  function text(el, s) { s = String(s); if (cache.get(el) !== s) { cache.set(el, s); el.textContent = s; } }
  function style(el, prop, val) { const k = el.id + prop; if (cache.get(k) !== val) { cache.set(k, val); el.style[prop] = val; } }
  function init() { els = {}; for (const id of ['hud', 'hp', 'hpfill', 'stam', 'mag', 'res', 'wname', 'wkind', 'slots', 'objective', 'objsub', 'toast', 'banner', 'bannersub', 'prompt', 'cross', 'hit', 'dmg', 'scope', 'marker', 'mdist', 'meds', 'mols', 'score', 'wave', 'fps', 'subtitle', 'progress', 'progfill', 'nparts', 'tmeds', 'tmols', 'tparts']) { els[id] = $(id); if (!els[id]) throw new Error('Arayüz öğesi eksik: ' + id); } for (let i = 0; i < 4; i++) { const d = document.createElement('i'); els.dmg.appendChild(d); dmg.push({ el: d, t: 0, a: 0 }); } }
  const visible = (on) => { els.hud.hidden = !on; };

  /** Silah adı ve yuvaları. */
  function weapons() { const W = SS.weapons; text(els.wname, SS.t('w.' + W.current)); text(els.wkind, SS.t('k.' + W.current)); els.slots.replaceChildren(...W.ORDER.map((id) => { const s = document.createElement('span'); s.textContent = W.DEF[id].key; s.className = (W.inv[id] ? 'own' : '') + (id === W.current ? ' on' : ''); return s; })); ammo(); items(); }
  function ammo() { if (SS.weapons.current === 'mgun') { const M = SS.mgun; text(els.mag, SS.t('pct', { n: Math.round(M.heat * 100) })); text(els.res, SS.t(M.hot ? 'mgHot' : 'mgHeat')); els.mag.classList.toggle('low', M.hot || M.heat > 0.75); return; } const w = SS.weapons.inv[SS.weapons.current]; text(els.mag, w.mag); text(els.res, w.res === Infinity ? '∞' : w.res); els.mag.classList.toggle('low', w.mag <= SS.weapons.DEF[SS.weapons.current].mag * 0.25); }
  function items() { text(els.meds, SS.player.medkits); text(els.mols, SS.player.molotovs); text(els.nparts, SS.mods.parts); text(els.tmeds, SS.player.medkits); text(els.tmols, SS.player.molotovs); text(els.tparts, SS.mods.parts); }
  /** Parmakla oynarken klavye tuşu ipuçlarını ([H] kullan gibi) metinden çıkarır. */
  function noKeys(s) { if (!SS.input.touch) return s; s = String(s).replace(/\s*\[[BGH]\].*$/, '').replace(/\[E\]\s*/, ''); return s.charAt(0).toLocaleUpperCase(SS.i18n.lang) + s.slice(1); }
  /** Kısa bilgi yazısı. */
  function toast(s) { text(els.toast, noKeys(s)); els.toast.classList.remove('show'); void els.toast.offsetWidth; els.toast.classList.add('show'); }
  /** Ekran ortasında büyük duyuru. */
  function banner(t, sub) { text(els.banner, t); text(els.bannersub, sub || ''); els.banner.parentElement.classList.add('show'); bannerT = 4; }
  let subT = 0;
  /** Alt yazı (telsiz konuşmaları). */
  function subtitle(s, sec) { text(els.subtitle, s); els.subtitle.classList.add('show'); subT = sec || 5; }
  function objective(t, sub) { text(els.objective, t); sub = sub || ''; text(els.objsub, SS.input.touch ? sub.replace(/\[X\]\s*/, '') : sub); }
  function hitmarker(head, kill) { hitT = 0.16; els.hit.className = kill ? 'kill' : head ? 'head' : ''; }
  /** Hasarın geldiği yönü gösterir. ang: dünya açısı. */
  function damageFrom(ang) { const d = dmg.reduce((a, b) => (b.t < a.t ? b : a)); d.t = 1.3; d.a = ang; }
  /** Hedef işaretçisi; null ile gizlenir. */
  function setMarker(p) { marker = p; }
  function prompt(s, k) { SS.touch.prompt(!!s); if (!s) { style(els.prompt, 'display', 'none'); } else { style(els.prompt, 'display', 'block'); text(els.prompt.firstElementChild, noKeys(s)); } style(els.progress, 'display', k > 0 ? 'block' : 'none'); if (k > 0) style(els.progfill, 'width', Math.round(k * 100) + '%'); }
  function scope(on) { if (on !== scoped) { scoped = on; els.scope.hidden = !on; } }

  function update(dt, time) {
    const p = SS.player, W = SS.weapons; text(els.hp, Math.ceil(p.hp)); style(els.hpfill, 'transform', 'scaleX(' + (p.hp / p.maxHp).toFixed(3) + ')'); els.hpfill.classList.toggle('low', p.hp < 35); style(els.stam, 'transform', 'scaleX(' + p.stamina.toFixed(2) + ')'); style(els.stam, 'opacity', p.stamina > 0.98 ? '0' : '1');
    const gap = Math.round(6 + W.spread * innerHeight * 0.42); style(els.cross, 'opacity', p.alive && W.ads < 0.4 && !p.sprint && p.healing <= 0 ? '1' : '0'); if (cache.get('gap') !== gap) { cache.set('gap', gap); els.cross.style.setProperty('--g', gap + 'px'); } hitT -= dt; style(els.hit, 'opacity', hitT > 0 ? '1' : '0');
    for (const d of dmg) { if (d.t > 0) { d.t -= dt; d.el.style.opacity = U.clamp(d.t, 0, 1); d.el.style.transform = 'rotate(' + (Math.PI - (d.a - p.yaw)) + 'rad) translateY(-21vh)'; } else if (d.el.style.opacity !== '0') d.el.style.opacity = '0'; }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) els.banner.parentElement.classList.remove('show'); } if (subT > 0) { subT -= dt; if (subT <= 0) els.subtitle.classList.remove('show'); }
    if (marker && p.alive) { v.set(marker.x, marker.y || 1.4, marker.z); const d = Math.hypot(marker.x - p.x, marker.z - p.z); v.project(SS.gfx.camera); let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -1; } const m = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.8, 1); if (m > 1 || v.z > 1) { const k = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.8) || 1; x /= k; y /= k; } els.marker.style.transform = 'translate(' + ((x * 0.5 + 0.5) * innerWidth).toFixed(1) + 'px,' + ((0.5 - y * 0.5) * innerHeight).toFixed(1) + 'px)'; style(els.marker, 'opacity', d < 2.5 ? '0' : '0.85'); text(els.mdist, Math.round(d) + ' m'); } else style(els.marker, 'opacity', '0');
    const s = SS.settings.values.showFps; style(els.fps, 'display', s ? 'block' : 'none'); if (s) { const g = SS.gfx.stats(); text(els.fps, Math.round(g.fps) + ' FPS · ' + SS.t('pct', { n: Math.round(g.scale * 100) })); }
  }
  function status(score, wave) { text(els.score, SS.i18n.num(score)); text(els.wave, wave || ''); }

  SS.hud = { init, visible, weapons, ammo, items, toast, banner, subtitle, objective, hitmarker, damageFrom, setMarker, prompt, scope, update, status };
})(window.SS);
