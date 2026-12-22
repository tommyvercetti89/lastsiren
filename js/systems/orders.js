/**
 * orders.js — Kurtulan savaşçılara emir verme ve onların ekrandaki küçük ad etiketleri.
 *
 * Tek tuş yeter (Z; dokunmatikte bayrak düğmesi):
 *   savaşçıya bak + bas  → onu seçer (seçiliyse bırakır)
 *   yere/duvara bak + bas → seçili (yoksa en yakın) savaşçı oraya gider
 *   makineliye bak + bas  → savaşçı tüfeğin başına geçer
 *   basılı tut            → herkese "ateş kes" / "ateş serbest"
 * Ateş başındaki gönüllüyü çağırma ve yaralıyı kaldırma E ile yapılır (bkz. items.js).
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, F = SS.fighters, G = SS.gfx, HOLD = 0.45, FAR = 48, V3 = THREE.Vector3;
  const org = new V3(), dir = new V3(), v = new V3(), tags = []; let held = -1, fired = false, chosen = null, chosenT = 0, taught = false, mark = null, root = null;

  /** Etiket öğelerini bir kez oluşturur: kişi başına bir tane, bir de hedef işareti. */
  function init() { root = document.getElementById('tags'); if (!root) throw new Error('Arayüz öğesi eksik: tags'); for (let i = 0; i <= F.MAX; i++) { const el = document.createElement('div'), b = document.createElement('b'), a = document.createElement('i'); el.append(b, a); el.style.opacity = '0'; root.append(el); tags.push({ el, b, o: 0, shown: '0', text: '', cls: '' }); } }
  /** Yeni oyun. */
  function reset() { held = -1; fired = false; chosen = null; mark = null; for (const t of tags) { t.o = 0; t.shown = '0'; t.el.style.opacity = '0'; } }

  // --- E ile yapılanlar ---
  const need = (f) => (f && f.state === 'camp' ? 'ftCall' : f && f.state === 'down' ? 'ftHelp' : null);
  /** Çağırma ve kaldırma noktalarını kaydeder; noktalar kişiyle birlikte hareket eder. */
  function uses() {
    for (let i = 0; i < F.MAX; i++) { const at = () => F.list[i], away = 999; SS.items.use({ get x() { return at() ? at().x : away; }, get y() { return at() ? at().y + (at().state === 'down' ? 0.35 : 1.25) : away; }, get z() { return at() ? at().z : away; }, get time() { return at() && at().state === 'down' ? 2.2 : 0.15; }, label: () => (need(at()) ? SS.t(need(at()), { n: at().name }) : null), near: () => { const f = at(), p = SS.player; if (!need(f) || Math.abs(f.y - p.y) > 1) return Infinity; const d = Math.hypot(f.x - p.x, f.z - p.z); return d < 1.7 ? d : Infinity; }, done: () => serve(at()) }); }
  }
  function serve(f) {
    if (!f) return; if (f.state === 'down') { if (F.revive(f, F.HP * 0.55)) { SS.hud.toast(SS.t('ftUp', { n: f.name })); SS.audio.play('pickup', 0.6, 0.8); } return; }
    if (!F.recruit(f)) return; SS.audio.play('bolt', 0.5, 1); SS.hud.toast(SS.t('ftJoin', { n: f.name })); if (!taught) { taught = true; SS.director.after(1.5, () => SS.hud.subtitle(SS.t(SS.input.touch ? 'ftTeachT' : 'ftTeach'), 11)); }
  }

  // --- Z ile yapılanlar ---
  /** Bakışın geçtiği savaşçı. @returns {{f,t}|null} */
  function aimedFighter(max) { let best = null; for (const f of F.list) { if (!F.able(f)) continue; const dx = f.x - org.x, dy = f.y + 1.1 - org.y, dz = f.z - org.z, t = dx * dir.x + dy * dir.y + dz * dir.z; if (t < 0.4 || t > max) continue; const r = Math.hypot(dx - dir.x * t, dz - dir.z * t), h = Math.abs(dy - dir.y * t); if (r < 0.34 + t * 0.012 && h < 1.0 + t * 0.012 && (!best || t < best.t)) best = { f, t }; } return best; }
  /** Bakışın geçtiği kurulu makineli tüfek. @returns {{s,t}|null} */
  function aimedGun(max) { let best = null; for (let i = 0; i < SS.mgun.count; i++) { const s = SS.mgun.slots[i], dx = s.x - org.x, dy = SS.wall.DECK + SS.mgun.PIVOT - 0.15 - org.y, dz = s.z + 0.1 - org.z, t = dx * dir.x + dy * dir.y + dz * dir.z; if (t < 0.4 || t > max || SS.mgun.used === s) continue; if (Math.hypot(dx - dir.x * t, dz - dir.z * t) < 0.42 + t * 0.012 && Math.abs(dy - dir.y * t) < 0.6 + t * 0.012 && (!best || t < best.t)) best = { s, t }; } return best; }
  /** Noktaya en yakın, emir alabilecek savaşçı; makineli başındakiler yalnızca seçilirse yerinden kalkar. */
  function closest(x, z) { let b = null, bd = Infinity; for (const f of F.list) { if (!F.able(f)) continue; const d = Math.hypot(f.x - x, f.z - z) + (f.slot ? 60 : 0) + (f.state === 'move' ? 8 : 0); if (d < bd) { bd = d; b = f; } } return b; }
  const say = (key, f) => { SS.hud.toast(SS.t(key, f && { n: f.name })); };

  /** Kısa basış: bakılan şeye göre seçer ya da gönderir. */
  function tap() {
    if (!F.list.some(F.able)) { say('ftNone'); SS.audio.play('dry', 0.4, 1.2); return; } org.copy(G.camera.position); SS.player.dir(dir); const h = P.raycast(org.x, org.y, org.z, dir.x, dir.y, dir.z, 80), wall = h ? h.t : 80, who = aimedFighter(Math.min(FAR, wall + 0.6)), gun = aimedGun(Math.min(FAR, wall + 0.6));
    if (who && (!gun || who.t < gun.t + 0.9)) { chosen = chosen === who.f ? null : who.f; chosenT = 14; SS.audio.play('click', 0.5, chosen ? 1.35 : 1); return; }
    if (gun) { const f = chosen && F.able(chosen) ? chosen : gun.s.by || closest(gun.s.x, gun.s.z); if (f.slot === gun.s && f.state !== 'camp') { say('ftOnGun', f); return; } obey(f, F.man(f, gun.s), { x: gun.s.x, y: SS.wall.DECK, z: gun.s.z + 0.6 }, 'ftGun'); return; }
    let t = wall; if (!h || t > FAR) { if (Math.abs(dir.z) < 0.05) { say('ftWhere'); return; } t = (SS.wall.Z + 0.8 - org.z) / dir.z; if (t < 0 || t > FAR) t = Math.min(wall, FAR); } const x = org.x + dir.x * t, y = org.y + dir.y * t, z = org.z + dir.z * t, f = chosen && F.able(chosen) ? chosen : closest(x, z); obey(f, F.goTo(f, x, y, z), null, 'ftGo');
  }
  /** Emrin sonucunu bildirir ve hedefi kısa süre işaretler. */
  function obey(f, ok, at, key) { if (!ok) { say('ftWhere'); SS.audio.play('dry', 0.4, 1.2); return; } chosen = null; say(key, f); SS.audio.play('click', 0.6, 1.2); const g = at || { x: f.goal.x, y: f.goal.up ? SS.wall.DECK : 0, z: f.goal.z }; mark = { x: g.x, y: g.y + 0.25, z: g.z, t: 2.4 }; }
  /** Uzun basış: herkes ateş keser ya da serbest kalır. */
  function toggle() { F.hold = !F.hold; SS.audio.play('click', 0.7, F.hold ? 0.8 : 1.3); SS.hud.toast(SS.t(F.hold ? 'ftHold' : 'ftFree')); }

  // --- Etiketler ---
  /** Bir etiketi dünyadaki noktaya yerleştirir; yalnızca değişen öğeye dokunur. */
  function place(t, x, y, z, want, text, cls, dt) { v.set(x, y, z).project(G.camera); const on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; t.o = U.damp(t.o, on ? want : 0, 9, dt); const o = t.o < 0.02 ? '0' : t.o.toFixed(2); if (o !== t.shown) { t.shown = o; t.el.style.opacity = o; } if (o === '0') return; if (text !== t.text) { t.text = text; t.b.textContent = text; } if (cls !== t.cls) { t.cls = cls; t.el.className = cls; } t.el.style.transform = 'translate(' + ((v.x * 0.5 + 0.5) * innerWidth).toFixed(1) + 'px,' + ((0.5 - v.y * 0.5) * innerHeight).toFixed(1) + 'px)'; }
  /** Ad yalnızca bakınca, seçiliyken, yaralıyken veya gönüllüye yaklaşınca görünür: ekran kalabalıklaşmasın. */
  function show(dt) {
    const p = SS.player, c = G.camera.position; org.copy(c); p.dir(dir); const calm = 1 - SS.weapons.ads * 0.7; for (let i = 0; i < F.MAX; i++) {
      const t = tags[i], f = F.list[i]; if (!f || f.state === 'dead') { if (t.o > 0) place(t, 0, 0, 0, 0, t.text, t.cls, dt); continue; } const dx = f.x - c.x, dy = f.y + 1.2 - c.y, dz = f.z - c.z, d = Math.hypot(dx, dy, dz) || 1, look = (dx * dir.x + dy * dir.y + dz * dir.z) / d; let want = 0, text = f.name, cls = F.hold ? 'hold' : '';
      if (f.state === 'down') { want = 0.95; cls = 'down'; text = f.name + ' · ' + Math.ceil(f.bleed); } else if (f === chosen) { want = 0.95; cls = 'sel'; } else if (f.state === 'camp') { want = d < 16 ? 0.75 : 0; cls = 'camp'; } else if (d < 26 && d > 1 && look > 1 - 0.012 - 0.05 / d) want = 0.7 * calm; place(t, f.x, f.y + (f.state === 'down' ? 0.75 : 2.0), f.z, p.alive ? want : 0, text, cls, dt);
    } const t = tags[F.MAX]; if (mark) { mark.t -= dt; place(t, mark.x, mark.y, mark.z, mark.t > 0 ? 0.8 : 0, '', 'sel', dt); if (mark.t < -1) mark = null; }
  }

  /** Tuşu ve etiketleri bir kare ilerletir (yalnızca duvar savunmasında çağrılır). */
  function update(dt) {
    const down = !!SS.input.down.KeyZ && SS.player.alive; if (down) { held = held < 0 ? 0 : held + dt; if (held >= HOLD && !fired) { fired = true; if (F.count) toggle(); else say('ftNone'); } } else { if (held >= 0 && !fired && SS.player.alive) tap(); held = -1; fired = false; }
    if (chosen && (!F.able(chosen) || (chosenT -= dt) <= 0)) chosen = null; show(dt); SS.touch.order(F.count > 0 && SS.player.alive);
  }
  /* Duraklatma veya odak kaybı tuşu bırakılmış gibi gösterir; bu bir emir sayılmamalı. */
  SS.events.on('inputclear', () => { held = -1; fired = false; });

  SS.orders = { init, reset, uses, update, get chosen() { return chosen; } };
})(window.SS);
