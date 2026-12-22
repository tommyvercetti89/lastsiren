/**
 * items.js — Yerdeki eşyalar (cephane, ilk yardım, silah, sigorta) ve E tuşuyla etkileşim.
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L, U = SS.U, G = SS.gfx, list = [], uses = []; const geo = {}; let mat = null, hold = 0, holdRef = null, run = { ammo: [], med: [], molotov: [] }; /* run: bu oyunda seçilen, dalga aralarında yenilenen noktalar */ const f = new THREE.Vector3();
  const INFO = { ammo: { c: [0.30, 0.21, 0.07] }, med: { c: [0.36, 0.07, 0.06] }, molotov: { c: [0.38, 0.18, 0.05] }, weapon: { c: [0.14, 0.23, 0.33] }, fuse: { c: [0.55, 0.38, 0.08] }, part: { c: [0.10, 0.28, 0.24] } }; // hale renkleri (bilerek sönük)
  const AUTO = new Set(['ammo', 'med', 'molotov', 'part']); // üstünden geçince alınanlar

  /** Eşya modellerini kurar. */
  function init(m) {
    mat = m; const B = SS.Builder; let b = new B(); const gr = { m: L.PAINT, c: [0.28, 0.32, 0.2], ec: [0.4, 0.45, 0.3], g: 0.6 }; b.bbox(0, 0.11, 0, 0.42, 0.2, 0.26, 0.012, gr); b.bbox(0, 0.225, 0, 0.44, 0.035, 0.28, 0.01, gr); b.bbox(0, 0.13, 0.135, 0.09, 0.07, 0.02, 0.004, { m: L.METAL, c: [0.5, 0.5, 0.5], k: 7 }); b.box(-0.17, 0.05, 0.1305, -0.06, 0.16, 0.1315, { m: L.PAINT, c: [0.9, 0.75, 0.2] }); geo.ammo = b.finish()[0].geo;
    b = new B(); const r = { m: L.CLOTH, c: [0.62, 0.08, 0.06], ec: [0.74, 0.2, 0.16] }; b.bbox(0, 0.13, 0, 0.36, 0.25, 0.16, 0.03, r); b.box(-0.03, 0.05, 0.0805, 0.03, 0.21, 0.083, { m: L.PAINT, c: [1, 1, 1], e: 0.4 }); b.box(-0.08, 0.10, 0.0805, 0.08, 0.16, 0.083, { m: L.PAINT, c: [1, 1, 1], e: 0.4 }); b.tube([-0.07, 0.25, 0], [0.07, 0.25, 0], 0.014, 0.014, 6, { m: L.CLOTH, c: [0.1, 0.1, 0.1] }); geo.med = b.finish()[0].geo;
    b = new B(); b.tube([0, 0, 0], [0, 0.16, 0], 0.036, 0.036, 9, { m: L.GLASS, c: [1, 1, 0.4], cap: 1, g: 1.2 }); b.tube([0, 0.16, 0], [0, 0.27, 0], 0.03, 0.013, 9, { m: L.GLASS, c: [1, 0.9, 0.5] }); b.tube([0, 0.26, 0], [0.03, 0.33, 0], 0.016, 0.006, 6, { m: L.CLOTH, c: [0.9, 0.85, 0.75] }); geo.molotov = b.finish()[0].geo;
    b = new B(); b.tube([-0.13, 0.05, 0], [0.13, 0.05, 0], 0.045, 0.045, 12, { m: L.PAINT, c: [0.92, 0.88, 0.78], g: 1, cap: 1 }); for (const s of [1, -1]) b.tube([s * 0.13, 0.05, 0], [s * 0.19, 0.05, 0], 0.05, 0.05, 12, { m: L.METAL, c: [0.95, 0.7, 0.35], k: 7, cap: 1 }); b.box(-0.05, 0.094, -0.012, 0.05, 0.097, 0.012, { m: L.PAINT, c: [1, 0.5, 0.05], e: 3 }); geo.fuse = b.finish()[0].geo;
    b = new B(); const cs = { m: L.PAINT, c: [0.13, 0.15, 0.15], ec: [0.3, 0.33, 0.33], g: 0.6 }, tl = { m: L.PAINT, c: [0.2, 0.62, 0.52] }; b.bbox(0, 0.055, 0, 0.32, 0.10, 0.20, 0.012, cs); b.bbox(0, 0.112, 0, 0.33, 0.02, 0.21, 0.008, cs); for (const q of [-0.1, 0.1]) b.bbox(q, 0.085, 0.104, 0.035, 0.05, 0.012, 0.003, { m: L.METAL, c: [0.6, 0.6, 0.6], k: 7 }); b.box(-0.05, 0.1222, -0.105, 0.05, 0.1232, 0.105, tl); b.tube([-0.05, 0.145, 0], [0.05, 0.145, 0], 0.010, 0.010, 6, Object.assign({ cap: 1 }, cs)); geo.part = b.finish()[0].geo;
  }

  /** Eşya ekler. kind: ammo|med|molotov|weapon|fuse|part, id: silah kimliği. */
  function add(kind, x, y, z, id, temp) {
    let m; if (kind === 'weapon') { m = new THREE.Group(); const g = SS.weapons.models[id].geos; for (const k of ['body', 'slide', 'mag']) if (!(id === 'shotgun' && k === 'mag')) m.add(new THREE.Mesh(g[k], mat)); m.rotation.set(0, 1.35, Math.PI / 2 * 0.98); m.position.set(x, y + 0.03, z); } else { m = new THREE.Mesh(geo[kind], mat); m.position.set(x, y, z); m.rotation.y = Math.random() * 6; }
    m.traverse((q) => q.layers.set(1)); G.scene.add(m); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; const it = { kind, id, x, y, z, m, glow: SS.fx.glow(x, y + 0.16, z, kind === 'fuse' ? 0.55 : 0.38, INFO[kind].c), life: temp ? 50 : Infinity }; list.push(it); return it;
  }
  function remove(it) { G.scene.remove(it.m); it.glow.on = false; const g = SS.fx.glows.indexOf(it.glow); if (g >= 0) SS.fx.glows.splice(g, 1); const i = list.indexOf(it); if (i >= 0) list.splice(i, 1); }
  /** Diziden rastgele n farklı eleman seçer (asıl dizi değişmez). */
  function sample(arr, n) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a.slice(0, n); }
  /** Üç sigortayı üç FARKLI binaya dağıtır. */
  function pickFuses(all) { return sample([...new Set(all.map((q) => q.place))], 3).map((k) => U.pick(all.filter((q) => q.place === k))); }
  /** Eşyaları her oyunda farklı yerlere dağıtır. @param {boolean} campaign senaryo mu */
  function reset(campaign) { while (list.length) remove(list[0]); uses.length = 0; const S = SS.map.spots; sample(S.weapons, S.loot.length).forEach((w, i) => add('weapon', w.x, w.y, w.z, S.loot[i])); if (campaign) pickFuses(S.fuses).forEach((q) => { add('fuse', q.x, q.y, q.z).place = q.place; }); for (const k in run) run[k] = sample(S[k], S.counts[k]); sample(S.parts, campaign ? S.counts.parts : 3).forEach(([x, z, y]) => add('part', x, y, z)); restock(); }
  /** Boş bir parça noktasına eklenti parçası koyar (sonsuz modda dalga ödülü). */
  function dropPart() { const free = SS.map.spots.parts.filter(([x, z]) => !list.some((i) => i.kind === 'part' && Math.hypot(i.x - x, i.z - z) < 0.5)); if (free.length) { const [x, z, y] = U.pick(free); add('part', x, y, z); } }
  /** Alınmış sarf malzemelerini yeniler (sonsuz modda her dalgada). */
  function restock() { const put = (kind, arr) => arr.forEach(([x, z, y]) => { if (!list.some((i) => i.kind === kind && Math.hypot(i.x - x, i.z - z) < 0.5)) add(kind, x, y, z); }); for (const k in run) put(k, run[k]); }
  /** Kayıt noktası: yerdeki eşyaların kopyası ve geri yüklenmesi. */
  const snapshot = () => ({ run: Object.assign({}, run), list: list.filter((i) => !i.taken).map(({ kind, id, x, y, z, place, life }) => ({ kind, id, x, y, z, place, life })) });
  function restore(s) { while (list.length) remove(list[0]); uses.length = 0; run = Object.assign({}, s.run); for (const q of s.list) { const it = add(q.kind, q.x, q.y, q.z, q.id); it.place = q.place; it.life = q.life; } }

  /**
   * E ile kullanılan nokta ekler. o: {x,y,z,label:()=>string|null, time: basılı tutma sn, done:()=>void}
   */
  function use(o) { uses.push(o); return o; }
  function unuse(o) { const i = uses.indexOf(o); if (i >= 0) uses.splice(i, 1); }

  function take(it) {
    const p = SS.player, W = SS.weapons; if (it.kind === 'ammo') { if (!W.refill(2)) return false; SS.hud.ammo(); SS.hud.toast(SS.t('gotAmmo')); } else if (it.kind === 'med') { if (p.medkits >= 3) return false; p.medkits++; SS.hud.toast(SS.t('gotMed')); } else if (it.kind === 'molotov') { if (p.molotovs >= 3) return false; p.molotovs++; SS.hud.toast(SS.t('gotMolotov')); } else if (it.kind === 'part') { SS.mods.addPart(1); SS.hud.toast(SS.t('gotPart')); }
    else if (it.kind === 'weapon') { const n = W.give(it.id); SS.hud.toast(SS.t(n ? 'gotWeapon' : 'gotWeaponAmmo', { w: SS.t('w.' + it.id) })); if (n) W.select(it.id); SS.hud.weapons(); if (n) SS.events.emit('weapon', it.id); } else if (it.kind === 'fuse') { it.taken = true; SS.events.emit('fuse', it); } SS.audio.play(it.kind === 'weapon' ? 'bolt' : 'pickup', 0.6, 1); SS.hud.items(); remove(it); return true;
  }

  function update(dt) {
    const p = SS.player; for (let i = list.length - 1; i >= 0; i--) { const it = list[i]; it.life -= dt; if (it.life <= 0) { remove(it); continue; } if (p.alive && AUTO.has(it.kind) && Math.hypot(it.x - p.x, it.z - p.z) < 1.05 && Math.abs(it.y - p.y) < 1.4) take(it); }
    if (!p.alive) { SS.hud.prompt(null, 0); return; } if (p.mount) { hold = 0; holdRef = null; SS.hud.prompt(SS.mgun.hint(), 0); return; } p.dir(f); let best = null, bd = 2.6; const c = G.camera.position; const test = (o, item) => { const dx = o.x - c.x, dy = o.y - c.y, dz = o.z - c.z, d = Math.hypot(dx, dy, dz), a = (dx * f.x + dy * f.y + dz * f.z) / (d || 1); if (d < bd && a > 0.72 && (item || o.label())) { bd = d; best = { o, item }; } };
    for (const it of list) if (it.kind === 'weapon' || it.kind === 'fuse') test(it, true); for (const u of uses) test(u, false); /* nişan alınan yoksa yanında durulan iş (near: uzaklık, uygun değilse Infinity) */ if (!best) { let nd = Infinity; for (const u of uses) { const n = u.near ? u.near() : Infinity; if (n < nd && u.label()) { nd = n; best = { o: u, item: false }; } } } if (!best) { hold = 0; holdRef = null; SS.hud.prompt(null, 0); return; } const o = best.o;
    if (best.item) { SS.hud.prompt(o.kind === 'weapon' ? SS.t('takeWeapon', { w: SS.t('w.' + o.id) }) : SS.t('takeFuse'), 0); if (SS.input.hit('KeyE')) take(o); return; }
    const lab = o.label(); if (!lab) { SS.hud.prompt(null, 0); return; } if (holdRef !== o) { holdRef = o; hold = 0; } if (o.ready && !o.ready()) { SS.hud.prompt(lab, 0); return; } hold = SS.input.down.KeyE ? hold + dt : 0; SS.hud.prompt(lab, hold / o.time); if (hold >= o.time) { hold = 0; o.done(); }
  }
  SS.items = { init, add, reset, snapshot, restore, restock, dropPart, use, unuse, update, list };
})(window.SS);
