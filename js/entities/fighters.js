/**
 * fighters.js — Kampı oyuncuyla birlikte savunan kurtulanlar: yürüme, nişan alma, ateş, yaralanma ve çizim.
 * Yalnızca duvar savunmasında bulunurlar; diğer modlarda liste boştur ve hiçbir iş yapılmaz.
 *
 * Durumlar: camp (ateş başında gönüllü) → move (yolda) → post (yerinde) ⇄ down (yaralı) → dead
 * Emirler (tuşlar, işaretler) orders.js'tedir; bu dosya yalnızca verilen emri yerine getirir.
 * Mermileri oyuncununkiler gibi gerçek ışındır: ıskalayabilir, duvara çarpabilir, uzuvlara göre hasar verir.
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, Z = SS.zombies, G = SS.gfx, V3 = THREE.Vector3, RIG = Z.rig, MAX = Math.min(6, RIG.ROWS), PI = Math.PI;
  /**
   * Silahlar. burst: art arda atış sayısı, rest: atış dizileri arası (sn), spread: dağılım (radyan), range: ateş açtıkları uzaklık (m).
   * Atış başına oyuncudan biraz zayıftırlar ama gerçek bir yüktürler: dört kişi ilk 6 dalgayı tutar, sonrasında oyuncu gerekir.
   * Zombiler dalga dalga güçlendiği için savaşçılar da atlattıkları her dalgada tecrübe kazanır (bkz. SKILL).
   */
  const GUNS = {
    rifle: { snd: 'rifle', dmg: 17, head: 2.4, rate: 0.105, mag: 30, burst: [3, 6], rest: [0.8, 1.6], spread: 0.014, range: 31, reload: 2.6, trace: 0.7, pierce: 1, push: 1.2, muz: [0, 0, -0.535], kick: 0.75 },
    smg: { snd: 'smg', dmg: 12, head: 2.2, rate: 0.080, mag: 32, burst: [5, 9], rest: [0.8, 1.5], spread: 0.021, range: 24, reload: 2.3, trace: 0.5, pierce: 1, push: 0.9, muz: [0, 0, -0.38], kick: 0.5 },
    sniper: { snd: 'sniper', dmg: 110, head: 2.6, rate: 1.7, mag: 5, burst: [1, 1], rest: [0.6, 1.4], spread: 0.0035, range: 50, reload: 3.0, trace: 1, pierce: 3, push: 3.2, muz: [0, 0.012, -0.715], kick: 1.5, bolt: true },
    mgun: { snd: 'mgun', dmg: 18, head: 2, rate: 0.092, mag: Infinity, burst: [8, 16], rest: [0.8, 1.6], spread: 0.017, range: 35, reload: 1, trace: 0.94, pierce: 2, push: 1.8, muz: [0, 0, -0.915], kick: 0.55 }
  };
  const NAMES = ['Mara', 'Deniz', 'Viktor', 'Ayla', 'Jonas', 'Nia', 'Emre', 'Tomas', 'Selin', 'Ravi', 'Elsa', 'Kerem'], ARMS = ['rifle', 'smg', 'rifle', 'sniper', 'smg', 'rifle'];
  /** Mont renkleri (gölgelendirici gömlek rengiyle çarpar). */
  const TINTS = [[0.40, 0.42, 0.33], [0.33, 0.38, 0.46], [0.50, 0.40, 0.30], [0.46, 0.28, 0.24], [0.36, 0.36, 0.38], [0.44, 0.43, 0.34]];
  /** camp: ateş başındaki yerler, posts: yer gösterilmeden çağrılanın duracağı yerler (x), stair: merdivenlerin x'i. */
  const FIRE = { x: 0, z: 24.4 }, CAMP = [[-3.5, 22.9], [3.6, 23.1], [-3.0, 27.0], [3.2, 26.8]], POSTS = [-3.7, 3.7, -8.4, 8.4, -5.9, 5.9, -1.5, 1.5], POST_Z = 14.80, LANE = 15.62, STAIRS = [-7.2, 7.2], FOOT = 20.75, TOP = 16.35, BLEED = 35, HP = 160, SKILL = 0.03, EDGE = SS.wall.SPAN - 1; // HP: can, SKILL: atlatılan dalga başına hasar artışı, EDGE: yürüme yolunda durulabilecek en uç x
  const list = []; let geos = null, mains = [], shadows = [], mirrors = [], guns = {}, joined = 0, hold = false, playerShot = 9;

  // --- Kurulum -------------------------------------------------------------------------------
  /** Aynı özniteliklere sahip iki geometriyi birleştirir (silah başına çizim sayısı azalsın). */
  function merge(a, b) {
    if (!b) return a; const g = new THREE.BufferGeometry(), na = a.attributes.position.count; for (const k in a.attributes) { const p = a.attributes[k], q = b.attributes[k], arr = new p.array.constructor(p.array.length + q.array.length); arr.set(p.array); arr.set(q.array, p.array.length); g.setAttribute(k, new THREE.BufferAttribute(arr, p.itemSize, p.normalized)); }
    const ia = a.index.array, ib = b.index.array, n = na + b.attributes.position.count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + na; g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  }
  /** Modelleri ve çizim listelerini bir kez kurar (kamp yüklenirken; açılış süresini uzatmaz). @param {THREE.Material} mat silahların materyali */
  async function build(mat, progress) {
    if (geos) return; const made = await SS.fighterModel.build(progress), prof = SS.settings.profile, skin = G.uber('SKINNED'), dark = prof.shadow ? G.depthOnly('SKINNED') : null;
    const inst = (g) => { for (const n of ['iA', 'iB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0; return g; }, share = (src) => { const g = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) if (k !== 'iA' && k !== 'iB') g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); return inst(g); };
    const add = (g, m, layer, scene) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; if (layer) q.layers.set(layer); scene.add(q); return g; };
    mains = made.map((lods) => lods.map((g) => add(inst(g), skin, 1, G.scene))); shadows = dark ? made.map((l) => add(share(l[2]), dark, 0, G.shadowScene)) : []; mirrors = prof.refl ? made.map((l) => add(share(l[2]), skin, 3, G.scene)) : [];
    for (const id of ['rifle', 'smg', 'sniper']) { const g = SS.weapons.models[id].geos; guns[id] = { body: merge(g.body, g.slide), mag: g.mag, mat }; } geos = made;
  }

  // --- Kişiler ---------------------------------------------------------------------------------
  const alive = (f) => f.state !== 'dead', active = (f) => alive(f) && f.state !== 'camp', able = (f) => f.state === 'move' || f.state === 'post';
  /** Yeni bir kişi oluşturur. @returns {object|null} yer yoksa null */
  function create(x, z) {
    if (!geos || list.length >= MAX) return null; const rows = new Set(list.map((f) => f.row)), names = new Set(list.map((f) => f.name)); let row = RIG.ROW; while (rows.has(row)) row++; const i = joined++, id = ARMS[i % ARMS.length], mk = (geo) => { const m = new THREE.Mesh(geo, guns[id].mat); m.matrixAutoUpdate = false; m.layers.set(1); G.scene.add(m); return m; };
    const f = SS.fighterPose.prepare({
      name: U.pick(NAMES.filter((n) => !names.has(n))), row, tint: TINTS[i % TINTS.length].map((c) => c * U.rand(0.9, 1.1)), scale: [1.03, 0.96, 1.0][i % 3] * U.rand(0.985, 1.015), seed: Math.random(), x, z, y: P.floorAt(x, z, 0.15, 0.3, 0.2), yaw: 0, aimYaw: 0, aimPitch: 0, cur: 0, phase: Math.random() * 6, state: 'camp', hp: HP, sinceHurt: 99, bleed: 0, deadT: 0, hide: 0, sink: 0,
      gunId: id, mode: 'own', ammo: GUNS[id].mag, ready: 0, manning: 0, fall: 0, kick: 0, flinch: 0, reloadT: 0, reloadD: 1, stage: 0, cool: 0, burst: 0, restT: 0, trace: Math.random(), target: null, think: Math.random() * 0.3, calm: 9, look: 0, face: i % SS.fighterModel.LOOKS.length, lookT: 0, lookTo: 0, heat: 0, hot: false, path: null, goal: null, slot: null, spot: null, turning: false
    }); f.yaw = f.aimYaw = Math.atan2(FIRE.x - x, FIRE.z - z); f.mesh = { body: mk(guns[id].body), mag: mk(guns[id].mag) }; list.push(f); SS.fighterPose.pose(f, 0); return f;
  }
  function remove(f) { leaveSlot(f); G.scene.remove(f.mesh.body); G.scene.remove(f.mesh.mag); const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); }
  /** Yeni oyun: herkesi kaldırır, ateş başına n gönüllü koyar. */
  function reset(n) { while (list.length) remove(list[0]); joined = (Math.random() * 6) | 0; hold = false; for (let i = 0; i < n; i++) volunteer(); }
  /** Ateş başına bir gönüllü daha gelir. @returns {object|null} */
  function volunteer() { const free = CAMP.find((c) => !list.some((f) => f.spot === c)); if (!free) return null; const f = create(free[0], free[1]); if (f) f.spot = free; return f; }
  /** Yeni savaşçı doğrudan merdivenin dibinde belirir ve duvara çıkar (kart). @returns {object|null} */
  function summon() { const f = create(STAIRS[(Math.random() * 2) | 0], FOOT + 1.2); if (f) recruit(f); return f; }
  /** Gönüllüyü duvardaki ilk boş yere çağırır. @returns {boolean} */
  function recruit(f) { if (f.state !== 'camp') return false; f.spot = null; f.state = 'post'; const x = POSTS.find((q) => !list.some((o) => o !== f && o.goal && o.goal.up && Math.abs(o.goal.x - q) < 1)); return go(f, { x: x === undefined ? U.rand(-EDGE, EDGE) : x, z: POST_Z, up: true }); }

  // --- Yol bulma: yer ızgarasında arama + merdivenler -------------------------------------------
  const CELL = 0.5, X0 = -24, Z0 = 16, NX = 96, NZ = 56, prev = new Int16Array(NX * NZ), px = (o) => X0 + (o % NX + 0.5) * CELL, pz = (o) => Z0 + (((o / NX) | 0) + 0.5) * CELL;
  const shut = (x, z) => P.isBlocked(x, z) || Math.hypot(x - FIRE.x, z - FIRE.z) < 2.75, clear = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.3); for (let i = 1; i < n; i++) if (shut(U.lerp(a.x, b.x, i / n), U.lerp(a.z, b.z, i / n))) return false; return true; };
  /** Noktaya en yakın boş hücre. @returns {number} hücre ya da -1 */
  function cell(x, z) { const ci = Math.floor((x - X0) / CELL), cj = Math.floor((z - Z0) / CELL); for (let r = 0; r < 7; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = ci + i, b = cj + j; if (a >= 0 && b >= 0 && a < NX && b < NZ && !shut(px(b * NX + a), pz(b * NX + a))) return b * NX + a; } return -1; }
  /** Kampın içinde yerde yol arar (genişlik öncelikli) ve köşeleri düzleştirir. @returns {{x,z}[]|null} */
  function walkway(from, to) {
    const s = cell(from.x, from.z), e = cell(to.x, to.z); if (s < 0 || e < 0) return null; prev.fill(-1); const q = [e]; prev[e] = e; for (let h = 0; h < q.length && prev[s] < 0; h++) { const o = q[h], i = o % NX, j = (o / NX) | 0, open = (a, b) => a >= 0 && b >= 0 && a < NX && b < NZ && !shut(px(b * NX + a), pz(b * NX + a)); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = (j + dz) * NX + i + dx; if (!open(i + dx, j + dz) || prev[n] >= 0 || (dx && dz && !(open(i + dx, j) && open(i, j + dz)))) continue; prev[n] = o; q.push(n); } }
    if (prev[s] < 0) return null; const pts = [{ x: from.x, z: from.z }]; for (let o = s; ; o = prev[o]) { pts.push({ x: px(o), z: pz(o) }); if (o === e) break; } if (!shut(to.x, to.z)) pts.push({ x: to.x, z: to.z }); const out = []; for (let i = 0; i < pts.length - 1;) { let k = pts.length - 1; while (k > i + 1 && !clear(pts[i], pts[k])) k--; out.push(pts[k]); i = k; } return out;
  }
  /** Savaşçının bulunduğu yerden hedefe ara noktalar; yukarı ve aşağı en yakın merdivenden geçer. @returns {{x,z}[]|null} */
  function route(f, g) {
    const up = f.y > 1.2; if (!up && !g.up) return walkway(f, g); if (up && g.up) return Math.abs(f.x - g.x) < 1 ? [g] : [{ x: f.x, z: LANE }, { x: g.x, z: LANE }, g]; const sx = STAIRS.reduce((a, b) => (Math.abs(f.x - b) + Math.abs(g.x - b) < Math.abs(f.x - a) + Math.abs(g.x - a) ? b : a)), foot = { x: sx, z: FOOT }, top = { x: sx, z: TOP };
    if (up) { const w = walkway(foot, g); return w && [{ x: f.x, z: LANE }, { x: sx, z: LANE }, top, foot, ...w]; } if (f.z < FOOT && Math.abs(f.x - sx) < 0.8) return [top, { x: sx, z: LANE }, { x: g.x, z: LANE }, g]; const w = walkway(f, foot); return w && [...w, foot, top, { x: sx, z: LANE }, { x: g.x, z: LANE }, g];
  }

  // --- Emirler -----------------------------------------------------------------------------------
  function leaveSlot(f) { if (f.slot) { if (f.slot.by === f) f.slot.by = null; f.slot = null; } }
  /** Hedefe yürütür. @param {{x,z,up,slot}} goal @returns {boolean} oraya yol var mı */
  function go(f, goal) {
    if (!able(f)) return false; if (!goal.slot) { goal.x = U.clamp(goal.x, -EDGE, EDGE); for (let n = 0; n < 8 && list.some((o) => o !== f && active(o) && o.goal && !!o.goal.up === !!goal.up && Math.hypot(o.goal.x - goal.x, o.goal.z - goal.z) < 0.95); n++) goal.x = U.clamp(goal.x + (goal.x > f.x ? -1 : 1), -EDGE, EDGE); }
    const way = route(f, goal); if (!way) return false; const old = goal.slot && goal.slot.by; if (old && old !== f) { leaveSlot(old); go(old, { x: goal.slot.x + 1.7, z: POST_Z, up: true }); } leaveSlot(f); if (goal.slot) { f.slot = goal.slot; f.slot.by = f; } f.goal = goal; f.path = way; f.state = 'move'; f.target = null; return true;
  }
  /** Dünyadaki bir noktaya gönderir; duvarın dışını gösterince o hizada duvara çıkar. */
  function goTo(f, x, y, z) { if (![x, y, z].every(Number.isFinite)) return false; const up = z < 16.9 && (y > 1.2 || z < SS.wall.Z + 0.6); return go(f, up ? { x, z: U.clamp(z, POST_Z, 15.9), up: true } : { x: U.clamp(x, -22, 22), z: U.clamp(z, 17.2, 28.2), up: false }); }
  /** Makineli tüfeğin başına gönderir. @param {object} slot SS.mgun.slots öğesi */
  const man = (f, slot) => go(f, { x: slot.x, z: slot.z + SS.mgun.STAND, up: true, slot });

  // --- Yaralanma -----------------------------------------------------------------------------------
  /** Zombinin vurabileceği en yakın kişi. @returns {object|null} */
  function near(o, r) { let b = null, bd = r; for (const f of list) { if (f.state === 'down' || f.state === 'dead' || Math.abs(f.y - o.y) > 1.3) continue; const d = Math.hypot(f.x - o.x, f.z - o.z); if (d < bd) { bd = d; b = f; } } return b; }
  /** Zombi darbesi. @param {object} f savaşçı @param {object} o zombi @param {number} r erişim */
  function hurt(f, o, r) {
    if (f.state === 'down' || f.state === 'dead' || Math.hypot(f.x - o.x, f.z - o.z) > r || Math.abs(f.y - o.y) > 1.5) return; f.hp -= o.t.dmg; f.sinceHurt = 0; f.flinch = 1; f.reloadT = f.reloadT > 0 ? f.reloadD : 0; const at = { x: f.x, y: f.y + 1.4, z: f.z }; SS.audio.at('hurt', at, 1, U.rand(0.95, 1.25)); SS.fx.blood(f.x, f.y + 1.25, f.z, f.x - o.x, 0.2, f.z - o.z, 0.7); if (f.hp > 0) return;
    if (f.state === 'camp') f.spot = null; f.hp = 0; f.state = 'down'; f.bleed = BLEED; f.path = null; f.target = null; f.reloadT = 0; leaveSlot(f); SS.audio.at('cloth', at, 1, 0.7); SS.hud.toast(SS.t('ftDown', { n: f.name }));
  }
  /** Yaralıyı ayağa kaldırır. @param {number} hp */
  function revive(f, hp) { if (f.state !== 'down') return false; f.hp = hp; f.sinceHurt = 0; f.state = 'post'; const g = f.goal || { x: f.x, z: f.z, up: f.y > 1.2 }; f.goal = { x: f.x, z: f.z, up: f.y > 1.2 }; SS.audio.at('cloth', { x: f.x, y: f.y + 1, z: f.z }, 1, 0.9); f.after = g.slot ? null : g; return true; }
  /** Dalga bitince: yaralılar kaldırılır, herkes toparlanır. */
  function rest() { for (const f of list) { if (f.state === 'down') revive(f, HP * 0.6); else if (alive(f)) f.hp = HP; } }

  // --- Hedef seçme ve ateş ------------------------------------------------------------------------
  const eye = new V3(), aim = new V3(), org = new V3(), d = new V3(), hitP = new V3(), imp = new V3(), muz = new V3(), side = new V3(), back = new V3();
  const onGun = (f) => !!f.slot && f.state === 'post' && SS.mgun.used !== f.slot, spec = (f) => GUNS[f.manning > 0.5 && onGun(f) ? 'mgun' : f.gunId];
  /** Duvar dibindeki zombiye ateş ederken siperden öne eğilme payı (m); geriden bakınca kum torbaları görüşü keser. */
  const LEAN = 0.27, atFoot = (f, o) => !f.slot && f.y > 1.2 && o.z < SS.wall.Z && o.z > SS.wall.Z - 3.5;
  /** Görebildiği en tehlikeli zombi: içeridekiler, tırmananlar ve yakındakiler önce gelir. */
  function pick(f) {
    const D = spec(f), gun = D === GUNS.mgun, best = [], range = hold ? 3.2 : D.range; eye.set(f.x, f.y + 1.58 * f.scale, f.z); for (const o of Z.list) { if (o.dead) continue; const dx = o.x - f.x, dz = o.z - f.z, dist = Math.hypot(dx, dz); if (dist > range) continue; if (gun) { const yaw = U.wrapAngle(Math.atan2(dx, dz) - PI), pit = Math.atan2(o.y + 1.2 * o.scale - f.y - SS.mgun.PIVOT, dist); if (Math.abs(yaw) > SS.mgun.ARC.yaw || pit < SS.mgun.ARC.down) continue; } const w = dist - (o.z > SS.wall.Z + 0.5 ? 16 : 0) - (o.climb ? 9 : 0) - (o.type === 'runner' ? 4 : 0) - (o === f.target ? 3 : 0); best.push({ o, w }); }
    best.sort((a, b) => a.w - b.w); for (let i = 0; i < best.length && i < 4; i++) { const o = best[i].o; if (P.sight(eye.x, eye.y, atFoot(f, o) ? SS.wall.Z + 0.8 - LEAN : eye.z, o.x, o.y + 1.25 * o.scale, o.z) && !friendly(f, o)) return o; } return null;
  }
  /** Ateş hattında oyuncu veya başka bir savaşçı var mı? */
  function friendly(f, o) { const dx = o.x - f.x, dz = o.z - f.z, l = Math.hypot(dx, dz) || 1, inWay = (q) => { if (q === f || Math.abs(q.y - f.y) > 1.2) return false; const ex = q.x - f.x, ez = q.z - f.z, t = (ex * dx + ez * dz) / l; return t > 0.25 && t < Math.min(l, 9) && Math.abs(ex * dz - ez * dx) / l < 0.42; }; return (SS.player.alive && inWay(SS.player)) || list.some((q) => able(q) && inWay(q)); }

  /** Bir mermi atar: ışın, hasar, iz, kovan, ses. */
  function shoot(f, D) {
    const gun = D === GUNS.mgun; org.set(f.x, f.y + 1.58 * f.scale, f.z); if (gun) org.set(f.slot.x, SS.wall.DECK + SS.mgun.PIVOT, f.slot.z); aim.set(Math.sin(f.aimYaw) * Math.cos(f.aimPitch), Math.sin(f.aimPitch), Math.cos(f.aimYaw) * Math.cos(f.aimPitch)); const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * D.spread * (f.cur > 0.5 ? 2 : 1); side.set(Math.cos(f.aimYaw), 0, -Math.sin(f.aimYaw)); d.copy(aim).addScaledVector(side, Math.cos(a) * r); d.y += Math.sin(a) * r; d.normalize();
    const w = P.raycast(org.x, org.y, org.z, d.x, d.y, d.z, 110), wt = w ? w.t : 110, wn = w && { x: w.nx, y: w.ny, z: w.nz, mat: w.box ? w.box.mat : 'stone' }; let n = 0, end = wt, dmg = D.dmg * (1 + 0.15 * SS.cards.level('power')) * (1 + SKILL * Math.max(0, SS.director.state.wave - 1));
    for (const h of Z.raycast(org, d, wt)) { hitP.copy(org).addScaledVector(d, h.t); const k = h.part === 'head' ? D.head : h.part === 'body' ? 1 : 0.7; SS.fx.blood(hitP.x, hitP.y, hitP.z, d.x, d.y, d.z, h.part === 'head' ? 1.3 : 0.7); imp.copy(d).multiplyScalar(D.push); h.o.ally = true; /* ödül ve başarımlar oyuncunun kendi vuruşundan sayılsın */ Z.damage(h.o, dmg * k, h.part, imp); if (!h.o.dead) h.o.ally = false; SS.audio.at('hit', hitP, 0.4, U.rand(0.85, 1.15)); dmg *= 0.65; if (++n >= D.pierce) { end = h.t; break; } }
    if (n < D.pierce && wn && Math.random() < 0.7) { hitP.copy(org).addScaledVector(d, wt); SS.fx.impact(hitP.x, hitP.y, hitP.z, wn.x, wn.y, wn.z, wn.mat); }
    SS.fighterPose.gunPoint(f, D.muz, muz); f.trace += D.trace; if (f.trace >= 1) { f.trace -= 1; if (end > 4) SS.fx.tracer(muz, hitP.copy(org).addScaledVector(d, end), 170); }
    f.kick = Math.min(1.6, f.kick + D.kick); f.cool = D.rate * U.rand(0.95, 1.12); if (!gun) f.ammo--; const cam = G.camera.position, cd = Math.hypot(cam.x - f.x, cam.z - f.z); for (let i = 0; i < 2; i++) SS.fx.spawn({ type: 5, x: muz.x + d.x * i * 0.07, y: muz.y + d.y * i * 0.07, z: muz.z + d.z * i * 0.07, size: 0.13 * (i ? 0.7 : 1), grow: 0, life: 0.042, c: [4.2, 2.5, 1.1] }); if (playerShot > 0.12 && cd < 16) SS.fx.light(0, muz.x, muz.y, muz.z, [5, 3, 1.4], 8, 0.05); if (f.burst === 1 || D.bolt) SS.fx.spawn({ type: 0, x: muz.x, y: muz.y, z: muz.z, vx: d.x * 1.2, vy: 0.35, vz: d.z * 1.2, size: 0.05, grow: 0.4, life: 0.6, c: [0.5, 0.5, 0.52], a: 0.14, drag: 3 });
    if (cd < 18 && !D.bolt) SS.fx.casing(SS.fighterPose.gunPoint(f, [0.03, 0.01, 0], hitP), back.set(-side.x, 0, -side.z).multiplyScalar(U.rand(1.4, 2.2)).add(imp.set(0, U.rand(1.1, 1.8), 0))); SS.audio.at(D.snd, muz, gun ? 1.25 : 1.05, U.rand(0.95, 1.06));
    if (gun) { f.heat = Math.min(1, f.heat + SS.mgun.HEAT.shot * SS.mgun.cooling); if (f.heat >= 1) { f.hot = true; f.burst = 0; SS.audio.at('hiss', muz, 0.8, 1); } }
  }
  /** Nişan hizalanınca kısa atış dizileri yapar. */
  function fight(f, dt, D, o) {
    eye.set(f.x, f.y + 1.58 * f.scale, f.z); if (D === GUNS.mgun) eye.set(f.slot.x, SS.wall.DECK + SS.mgun.PIVOT, f.slot.z); const dx = o.x - eye.x, dz = o.z - eye.z, dist = Math.hypot(dx, dz), ty = Math.atan2(dx, dz), tp = Math.atan2(o.y + (o.climb ? 0.9 : 1.22) * o.scale - eye.y, dist), k = 1 - Math.exp(-9 * dt), ey = U.wrapAngle(ty - f.aimYaw); f.aimYaw += ey * k; f.aimPitch += (tp - f.aimPitch) * k;
    if (f.ready < 0.9 || f.reloadT > 0 || f.cool > 0 || f.hot || Math.abs(ey) > Math.max(0.03, 0.30 / dist) || f.flinch > 0.4) return; if (f.burst <= 0) { f.restT -= dt; if (f.restT > 0) return; f.burst = U.rand(D.burst[0], D.burst[1] + 0.99) | 0; } if (D !== GUNS.mgun && f.ammo <= 0) return; shoot(f, D); if (--f.burst <= 0) f.restT = U.rand(D.rest[0], D.rest[1]);
  }
  /** Şarjör değiştirme zaman çizelgesi ve sesleri. */
  function reload(f, dt) {
    const D = GUNS[f.gunId]; if (f.reloadT <= 0) { if (f.manning > 0.5 || f.ammo > (f.target ? 0 : D.mag * 0.5)) return; f.reloadT = f.reloadD = D.reload; f.stage = 0; f.burst = 0; } const was = 1 - f.reloadT / f.reloadD; f.reloadT = Math.max(0, f.reloadT - dt); const k = 1 - f.reloadT / f.reloadD; for (const [t, name] of [[0.18, 'magout'], [0.66, 'magin'], [0.84, 'bolt']]) if (was < t && k >= t) SS.audio.at(name, { x: f.x, y: f.y + 1.3, z: f.z }, 0.6, 1); if (f.reloadT <= 0) f.ammo = D.mag;
  }

  // --- Kare başına -----------------------------------------------------------------------------------
  /** Yol boyunca yürütür. */
  function walk(f, dt) {
    const w = f.path[0], dx = w.x - f.x, dz = w.z - f.z, dist = Math.hypot(dx, dz), last = f.path.length === 1; let left = dist; for (let i = 1; i < f.path.length; i++) left += Math.hypot(f.path[i].x - f.path[i - 1].x, f.path[i].z - f.path[i - 1].z); f.cur = U.damp(f.cur, left > 5 ? 3.9 : left > 0.7 ? 2.2 : 1.1, 6, dt); const step = Math.min(dist, f.cur * dt); if (dist > 1e-4) { f.x += dx / dist * step; f.z += dz / dist * step; } if (dist - step < (last ? 0.04 : 0.22)) f.path.shift();
    if (dist > 0.05) f.yaw += U.wrapAngle(Math.atan2(dx, dz) - f.yaw) * Math.min(1, dt * 9); f.aimYaw += U.wrapAngle(f.yaw - f.aimYaw) * Math.min(1, dt * 8); f.aimPitch = U.damp(f.aimPitch, 0, 6, dt); if (!f.path.length) { f.path = null; f.state = 'post'; f.calm = 0.5; }
  }
  /** Görev yerinde: tüfeğin başına geçer, gövdesini hedefe çevirir, boşta etrafa bakınır. */
  function stand(f, dt, D, busy) {
    let tx = f.x, tz = f.z; const s = f.slot; if (s) { if (onGun(f)) { const y = U.clamp(U.wrapAngle(f.aimYaw - PI), -SS.mgun.ARC.yaw, SS.mgun.ARC.yaw); tx = s.x + Math.sin(y) * SS.mgun.STAND; tz = s.z + Math.cos(y) * SS.mgun.STAND; } else { tx = s.x + (s.x > EDGE - 2 ? -1.35 : 1.35); tz = 15.0; } } else if (f.goal) { tx = f.goal.x; tz = f.goal.z; if (f.target && atFoot(f, f.target)) tz = SS.wall.Z + 0.8 - LEAN; }
    const dx = tx - f.x, dz = tz - f.z, dist = Math.hypot(dx, dz), step = Math.min(dist, 2.0 * dt); if (dist > 1e-4) { f.x += dx / dist * step; f.z += dz / dist * step; } f.manning = U.damp(f.manning, s && onGun(f) && dist < 0.3 ? 1 : 0, 9, dt); const moving = f.manning > 0.8 ? 0 : step / dt;
    if (!busy) { const home = f.state === 'camp' ? watch(f) : PI; f.aimYaw += U.wrapAngle(home - f.aimYaw) * Math.min(1, dt * 3); f.aimPitch = U.damp(f.aimPitch, f.manning > 0.5 ? -0.12 : 0, 3, dt); }
    const want = f.aimYaw - (f.manning > 0.5 ? 0 : 0.30 * f.ready), err = U.wrapAngle(want - f.yaw); if (Math.abs(err) > (f.manning > 0.5 ? 0.25 : 0.55)) f.turning = true; if (f.turning) { f.yaw += err * Math.min(1, dt * 6); if (Math.abs(err) < 0.06) f.turning = false; } f.cur = U.damp(f.cur, Math.max(moving, f.turning ? 0.55 : 0), 10, dt);
    if (s && f.manning > 0.8) { f.aimYaw = PI + U.clamp(U.wrapAngle(f.aimYaw - PI), -SS.mgun.ARC.yaw, SS.mgun.ARC.yaw); f.aimPitch = U.clamp(f.aimPitch, SS.mgun.ARC.down, SS.mgun.ARC.up); SS.mgun.point(s, f.aimYaw - PI, f.aimPitch, f.kick * 0.010); }
  }
  /** Ateş başındaki gönüllü yaklaşan oyuncuya döner, yoksa ateşe bakar. @returns {number} yön */
  function watch(f) { const p = SS.player; return p.alive && Math.hypot(p.x - f.x, p.z - f.z) < 7 && Math.abs(p.y - f.y) < 1.5 ? Math.atan2(p.x - f.x, p.z - f.z) : Math.atan2(FIRE.x - f.x, FIRE.z - f.z); }

  /** Bir kişiyi ilerletir. */
  function tick(f, dt, time) {
    f.kick = Math.max(0, f.kick - f.kick * 13 * dt - dt * 0.2); f.flinch = Math.max(0, f.flinch - dt * 2.2); f.cool -= dt; f.sinceHurt += dt; f.heat = Math.max(0, f.heat - (f.burst > 0 ? 0 : SS.mgun.HEAT.cool * dt / SS.mgun.cooling)); if (f.hot && f.heat < SS.mgun.HEAT.resume) f.hot = false;
    if (f.state === 'down' || f.state === 'dead') { f.fall = Math.min(1, f.fall + dt * 1.7); f.cur = 0; f.kick = f.ready = f.manning = 0; if (f.state === 'down') { f.bleed -= dt; if (f.bleed <= 0) { f.state = 'dead'; SS.audio.at('hurt', { x: f.x, y: f.y + 0.4, z: f.z }, 0.8, 0.7); SS.hud.toast(SS.t('ftDead', { n: f.name })); } } else { f.deadT += dt; if (f.deadT > 9) f.sink += dt * 0.12; } f.y = U.damp(f.y, P.floorAt(f.x, f.z, 0.15, f.y + 0.1, 0.3), 14, dt); return; }
    f.fall = Math.max(0, f.fall - dt * 0.75); if (f.fall > 0) { f.cur = 0; return; } if (f.after) { const g = f.after; f.after = null; go(f, g); } if (f.sinceHurt > 6) f.hp = Math.min(HP, f.hp + dt * 6);
    f.think -= dt; if (f.think <= 0) { f.think = U.rand(0.2, 0.3); f.target = pick(f); } if (f.target && f.target.dead) { f.target = null; f.think = Math.min(f.think, 0.1); f.burst = 0; f.restT = Math.max(f.restT, 0.2); }
    const D = spec(f), o = f.target, close = o && Math.hypot(o.x - f.x, o.z - f.z) < 3.6 && Math.abs(o.y - f.y) < 1.5, moving = f.state === 'move' && !close, busy = !!o && !moving; f.calm = busy ? 0 : f.calm + dt; f.ready = U.damp(f.ready, busy || (f.calm < 1.6 && !moving) ? 1 : 0, busy ? 8 : 5, dt); if (f.mode !== (D === GUNS.mgun ? 'mgun' : 'own')) { f.mode = D === GUNS.mgun ? 'mgun' : 'own'; f.burst = 0; }
    if (moving) { f.manning = U.damp(f.manning, 0, 9, dt); walk(f, dt); } else { if (busy) fight(f, dt, D, o); if (f.state === 'move') { f.cur = U.damp(f.cur, 0, 10, dt); f.yaw += U.wrapAngle(f.aimYaw - f.yaw) * Math.min(1, dt * 6); } else stand(f, dt, D, busy); } reload(f, dt);
    f.lookT -= dt; if (f.lookT <= 0) { f.lookT = U.rand(1.5, 4.5); f.lookTo = f.calm > 2 ? U.rand(-0.75, 0.75) : 0; } f.look = U.damp(f.look, f.lookTo, 3, dt); f.y = U.damp(f.y, P.floorAt(f.x, f.z, 0.15, f.y + 0.1, 0.3), 16, dt); const b = f.phase; f.phase += dt * f.cur / f.scale * U.lerp(3.5, 2.15, U.smooth(1.5, 4.2, f.cur)); if (f.cur > 0.8 && Math.floor(b / PI) !== Math.floor(f.phase / PI)) SS.audio.at('step', { x: f.x, y: f.y, z: f.z }, 0.35, U.rand(0.85, 1.05));
  }
  /** Oyuncu savaşçının içinden geçmesin: yumuşakça yana itilir. */
  function bump() { const p = SS.player; if (!p.alive || p.mount) return; for (const f of list) { if (f.fall > 0.3 || Math.abs(p.y - f.y) > 1.2) continue; const dx = p.x - f.x, dz = p.z - f.z, dist = Math.hypot(dx, dz); if (dist < 0.5 && dist > 1e-3) { p.x += dx / dist * (0.5 - dist) * 0.35; p.z += dz / dist * (0.5 - dist) * 0.35; } } }

  const cd = new V3(), seen = [], m4 = new THREE.Matrix4(), one = new V3(1, 1, 1), qs = new THREE.Quaternion();
  /* Sırttaki silah yassı yüzüyle sırta yaslanır, namlusu omuza doğru çapraz yukarı bakar (sütunlar: silahın x, y, z eksenleri). */
  const SLUNG = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(0, 0, -1), new V3(Math.cos(0.55), -Math.sin(0.55), 0), new V3(-Math.sin(0.55), -Math.cos(0.55), 0)));
  /** Silahın çizim matrisini yazar; makineli tüfeğin başındayken kendi silahı sırtındadır. */
  function drawGun(f) {
    const b = f.mesh.body, m = f.mesh.mag; b.visible = m.visible = f.sink < 0.4; if (f.manning > 0.5) { const c = f.qw[SS.zombieModel.B.chest]; hitP.set(0.02, -0.06, f.face === 2 ? -0.30 : -0.150).multiplyScalar(f.scale).applyQuaternion(c).add(f.pw[SS.zombieModel.B.chest]); qs.copy(c).multiply(SLUNG); m4.compose(hitP, qs, one); b.matrix.copy(m4); m.matrix.copy(m4); }
    else { b.matrix.compose(f.gun.p, f.gun.q, one); m.visible = m.visible && f.mag.on; hitP.copy(f.gun.p).add(f.mag.off); m.matrix.compose(hitP, f.gun.q, one); } b.matrixWorldNeedsUpdate = m.matrixWorldNeedsUpdate = true;
  }

  /** Herkesi ilerletir ve çizer. @param {boolean} play oyun sürüyor mu (menüde ve oyun sonunda yalnızca çizilir) */
  function update(dt, time, play) {
    if (!geos) return; playerShot += dt; for (const l of mains) for (const g of l) g.instanceCount = 0; for (const g of shadows) g.instanceCount = 0; for (const g of mirrors) g.instanceCount = 0; if (!list.length) return;
    if (play) { for (let i = list.length - 1; i >= 0; i--) { const f = list[i]; tick(f, dt, time); if (f.sink > 0.7) remove(f); } bump(); }
    const cam = G.camera.position; cd.set(0, 0, -1).applyQuaternion(G.camera.quaternion); seen.length = 0; const put = (g, f) => { const n = g.instanceCount++; g.attributes.iA.setXYZW(n, f.row, f.tint[0], f.tint[1], f.tint[2]); g.attributes.iB.setXYZW(n, f.hp < 60 ? 0.35 - f.hp * 0.004 : 0, f.seed, -1, 0); g.attributes.iA.needsUpdate = g.attributes.iB.needsUpdate = true; };
    for (const f of list) { SS.fighterPose.pose(f, time); const dx = f.x - cam.x, dz = f.z - cam.z, dist = Math.hypot(dx, dz), vis = dist < 3 || (dx * cd.x + dz * cd.z) / dist > 0.15; f.camD = dist; drawGun(f); if (!vis) { f.mesh.body.visible = f.mesh.mag.visible = false; continue; } RIG.pack(f); seen.push(f); } seen.sort((a, b) => a.camD - b.camD);
    for (let i = 0; i < seen.length; i++) { const f = seen[i]; put(mains[f.face][f.camD < 5 && i < 2 ? 0 : f.camD < 16 ? 1 : 2], f); if (shadows[f.face] && f.camD < 20) put(shadows[f.face], f); if (mirrors[f.face] && f.camD < 20 && f.y < 1.2) put(mirrors[f.face], f); /* yukarıdakinin su birikintisindeki yansıması görülmez; çizmemek kare başına ~1 ms kazandırır */ }
  }
  SS.events.on('shot', () => { playerShot = 0; });

  SS.fighters = {
    MAX, HP, GUNS, list, build, reset, volunteer, summon, recruit, go, goTo, man, near, hurt, revive, rest, route, update, able, active,
    /** Ateş kes: yalnızca dibine gelen zombiye ateş edilir. */ get hold() { return hold; }, set hold(v) { hold = !!v; for (const f of list) f.think = 0; },
    /** Duvara çağrılmış ve hayatta olanlar. */ get count() { return list.filter(active).length; }, /** Ateş başında bekleyenler. */ get waiting() { return list.filter((f) => f.state === 'camp').length; }, get full() { return list.length >= MAX; }
  };
})(window.SS);
