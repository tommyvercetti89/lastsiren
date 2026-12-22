/**
 * cards.js — Duvar savunmasında her dalgadan sonra çıkan üç geliştirme kartı.
 * Yeni kart eklemek için CARDS'a bir satır, i18n.js'e 'c.<id>' ve 'c.<id>.d' metinleri yeterlidir.
 * Kartların silaha etkisi tune() ile hesaplanır; diğer modlarda bütün düzeyler 0'dır, yani hiçbir şey değişmez.
 */
(function (SS) {
  'use strict';
  const GUNS = ['shotgun', 'rifle', 'sniper'], lv = Object.create(null); let hand = [];
  const level = (id) => lv[id] || 0, nextGun = () => GUNS.find((g) => !SS.weapons.inv[g]), refresh = () => { for (const id of SS.weapons.ALL) SS.weapons.applyMods(id); };
  const hurtWall = () => SS.wall.segs.some((s) => s.dead || s.hp < SS.wall.maxHp * 0.999);
  /** group: aynı elde aynı gruptan iki kart çıkmaz. max: en çok kaç kez alınabilir. can: şu an işe yarar mı. info: açıklamadaki {w} gibi yer tutucular. */
  const CARDS = [
    { id: 'gun', group: 'weapon', max: 3, can: () => !!nextGun(), info: () => ({ w: SS.t('w.' + (nextGun() || GUNS[0])) }), give: () => { const g = nextGun(); SS.weapons.give(g); if (!SS.mgun.used) SS.weapons.select(g); SS.hud.weapons(); SS.events.emit('weapon', g); } },
    { id: 'power', group: 'weapon', max: 10, give: refresh }, { id: 'hands', group: 'weapon', max: 4, give: refresh }, { id: 'pouch', group: 'weapon', max: 3, give: () => { refresh(); SS.weapons.refill(99); } }, { id: 'parts', group: 'supply', max: 99, give: () => SS.mods.addPart(2) },
    { id: 'wall', group: 'wall', max: 10, give: () => { SS.wall.strengthen(1.25); for (const s of SS.wall.segs) SS.wall.repair(s, 1); } }, { id: 'spikes', group: 'wall', max: 4, give: () => SS.wall.setThorns(level('spikes')) }, { id: 'crew', group: 'wall', max: 3, give: () => {} }, { id: 'mats', group: 'wall', max: 99, can: hurtWall, give: () => SS.siege.addMats(5) },
    { id: 'mgun', group: 'mgun', max: 4, can: () => !SS.mgun.full, give: () => SS.mgun.add() }, { id: 'barrel', group: 'mgun', max: 3, give: () => SS.mgun.coolBy(0.72) },
    { id: 'vest', group: 'health', max: 4, give: () => { const p = SS.player; p.maxHp += 25; p.hp = p.maxHp; } }, { id: 'regen', group: 'health', max: 3, give: () => { SS.player.regen += 20; } }, { id: 'kit', group: 'supply', max: 99, can: () => SS.player.medkits < 3 || SS.player.molotovs < 3, give: () => { const p = SS.player; p.medkits = Math.min(3, p.medkits + 2); p.molotovs = Math.min(3, p.molotovs + 2); } },
    { id: 'barrels', group: 'supply', max: 99, can: () => SS.weapons.barrels.filter((b) => b.dead).length >= 2, give: () => SS.weapons.restoreBarrels() }, { id: 'people', group: 'camp', max: 99, give: () => SS.siege.addPeople(6) },
    { id: 'fighter', group: 'camp', max: 99, can: () => !SS.fighters.full, give: () => SS.fighters.summon() }
  ];

  /** Kart düzeylerine göre silah değerlerini değiştirir (d kopyadır, asıl tanım bozulmaz). */
  function tune(d) { const p = level('power'), h = level('hands'), m = level('pouch'); if (p) d.dmg *= 1 + 0.15 * p; if (h) d.reload *= Math.pow(0.85, h); if (m && d.max !== Infinity) d.max = Math.round(d.max * (1 + 0.4 * m)); return d; }
  /** Yeni oyun: bütün kartları siler. */
  function reset() { for (const k in lv) delete lv[k]; hand = []; }

  /** Üç farklı kart çeker; önce farklı gruplardan seçmeye çalışır. @returns {object[]} */
  function draw() {
    const pool = CARDS.filter((c) => level(c.id) < c.max && (!c.can || c.can())), out = []; for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    for (const strict of [true, false]) for (const c of pool) if (out.length < 3 && !out.includes(c) && !(strict && out.some((q) => q.group === c.group))) out.push(c); return (hand = out);
  }
  /** Eldeki i. kartı uygular. @returns {boolean} geçerli miydi (aynı el iki kez kullanılamaz) */
  function pick(i) { const c = hand[i]; if (!c) return false; hand = []; lv[c.id] = level(c.id) + 1; c.give(); SS.hud.items(); SS.hud.ammo(); SS.audio.play('pickup', 0.7, 0.85); SS.hud.toast(SS.t('cardGot', { c: SS.t('c.' + c.id) })); return true; }

  /** Kartları çizer. @param {HTMLElement} root @param {function(number)} onPick */
  function render(root, onPick) {
    const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
    root.replaceChildren(...hand.map((c, i) => { const b = document.createElement('button'), n = level(c.id); b.className = 'g-' + c.group; b.append(el('small', SS.t('g.' + c.group)), el('b', SS.t('c.' + c.id)), el('p', SS.t('c.' + c.id + '.d', c.info ? c.info() : undefined)), el('span', n ? SS.t('cardLevel', { n: n + 1 }) : SS.t('cardNew')), el('kbd', String(i + 1))); b.onclick = () => onPick(i); return b; }));
  }

  SS.cards = { CARDS, tune, reset, draw, pick, render, level, get hand() { return hand.slice(); } };
})(window.SS);
