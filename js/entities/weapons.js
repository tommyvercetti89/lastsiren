/**
 * weapons.js — Silah mantığı (atış, şarjör, nişan), elde silah animasyonları, yakın dövüş,
 * molotof ve patlamalar.
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, G = SS.gfx, I = SS.input, V3 = THREE.Vector3, L = SS.textures.L;
  /**
   * Silah tanımları. dmg: mermi hasarı, head: kafa çarpanı, rate: atışlar arası sn, spread: kalçadan dağılım (radyan),
   * kick: [yukarı, yan] kamera tepmesi, hip/ads: silahın ekrandaki yeri, muz: namlu ucu, pierce: delip geçilen zombi sayısı,
   * trace: duvar savunmasında izli mermi oranı (0.28 ≈ her 3-4 mermiden biri). mgun yalnızca duvardaki sabit tüfektir (bkz. mgun.js).
   */
  const BASE = {
    pistol: { key: 1, dmg: 27, head: 3, rate: 0.13, auto: false, mag: 15, max: Infinity, spread: 0.012, kick: [1.5, 0.5], hip: [0.095, -0.108, -0.40], ads: [0, -0.0232, -0.34], muz: [0, 0.002, -0.125], reload: 1.35, pierce: 1, push: 1.3, snd: 'pistol', qrate: 1.2, noise: 22, vk: 0.9, trace: 0.28 },
    smg: { key: 2, dmg: 19, head: 2.6, rate: 0.073, auto: true, mag: 32, max: 192, spread: 0.022, kick: [0.62, 0.5], hip: [0.105, -0.128, -0.36], ads: [0, -0.0652, -0.27], muz: [0, 0, -0.38], reload: 1.9, pierce: 1, push: 1.0, snd: 'smg', qrate: 1.1, noise: 26, vk: 0.55, trace: 0.5 },
    shotgun: { key: 3, dmg: 16, pellets: 9, head: 2, rate: 0.82, auto: false, mag: 7, max: 42, spread: 0.050, kick: [4.6, 1.0], hip: [0.110, -0.118, -0.34], ads: [0, -0.0330, -0.26], muz: [0, 0.008, -0.605], reload: 0.5, shell: true, pierce: 1, push: 3.1, snd: 'shotgun', noise: 34, vk: 2.3, trace: 1 },
    rifle: { key: 4, dmg: 34, head: 2.8, rate: 0.098, auto: true, mag: 30, max: 180, spread: 0.020, kick: [0.95, 0.62], hip: [0.108, -0.130, -0.35], ads: [0, -0.0660, -0.27], muz: [0, 0, -0.535], reload: 2.1, pierce: 2, push: 1.6, snd: 'rifle', qrate: 0.95, noise: 32, vk: 0.8, trace: 0.7 },
    sniper: { key: 5, dmg: 230, head: 4, rate: 1.25, auto: false, mag: 5, max: 30, spread: 0.055, kick: [5.2, 1.0], hip: [0.112, -0.138, -0.33], ads: [0, -0.0620, -0.21], muz: [0, 0.012, -0.715], reload: 2.6, pierce: 5, push: 4.2, snd: 'sniper', qrate: 0.72, noise: 45, vk: 2.5, trace: 1 },
    mgun: { key: 0, dmg: 40, head: 2.4, rate: 0.088, auto: true, mag: Infinity, max: Infinity, spread: 0.011, kick: [0.34, 0.3], hip: [0, -0.215, -0.56], ads: [0, -0.110, -0.50], muz: [0, 0, -0.915], reload: 1, pierce: 3, push: 2.2, snd: 'mgun', noise: 48, vk: 0.42, trace: 0.94 }
  };
  /** Etkin değerler: BASE + takılı eklentiler (bkz. mods.js). Diğer modüller hep bunu okur. */
  const DEF = Object.assign({}, BASE);
  const ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper'];
  /** Elde taşınanlar + duvardaki sabit makineli tüfek. */
  const ALL = [...ORDER, 'mgun'];
  const W = { DEF, ORDER, ALL, tracers: false, current: 'pistol', last: 'smg', ads: 0, inv: {}, models: {} };
  const root = new THREE.Object3D(); let cool = 0, reloadT = 0, reloadStage = 0, draw = 1, pending = null, melee = 0, meleeHit = false, spreadAdd = 0, trigger = false, throwT = 0, shots = 0, slideT = 0, sprintK = 0, trace = 0, before = 'pistol';
  const kick = { z: 0, vz: 0, r: 0, vr: 0, y: 0, vy: 0 }, off = new V3(), rot = new THREE.Euler(0, 0, 0, 'YXZ'), inv = new THREE.Quaternion(), org = new V3(), fwd = new V3(), d = new V3(), right = new V3(), up = new V3(), tmp = new V3(), imp = new V3(), muzW = new V3(), leftOff = new V3(), magOff = new V3();
  const bottles = [], barrels = []; let bottleGeo, barrelGeo, worldMat, laserDot = null;

  /** Silah modellerini kurar. @param {THREE.Material} mat Harita materyali (yerdeki silahlar için). */
  async function init(mat, progress) {
    worldMat = mat; const vm = G.uber('VIEWMODEL'); root.matrixAutoUpdate = true; G.scene.add(root); let n = 0;
    for (const id of ALL) {
      const g = SS.weaponModels.BUILD[id](), h = SS.weaponModels.handsFor(id), grp = new THREE.Group(), mk = (geo) => { const m = new THREE.Mesh(geo, vm); m.frustumCulled = false; m.renderOrder = -10; m.layers.set(2); return m; };
      const M = { grp, geos: g, body: mk(g.body), slide: mk(g.slide), mag: mk(g.mag), right: mk(h.right), left: mk(h.left) }; grp.add(M.body, M.slide, M.mag, M.right, M.left); M.mods = {}; for (const q of SS.mods.FOR[id]) { const m = mk(SS.weaponModels.modGeo(id, q)); m.visible = false; M.mods[q] = m; (q === 'extmag' && id !== 'shotgun' ? M.mag : grp).add(m); } grp.visible = false; if (id === 'shotgun') M.mag.visible = false; root.add(grp); W.models[id] = M; await progress(++n / ALL.length);
    }
    let b = new SS.Builder(); b.tube([0, -0.1, 0], [0, 0.06, 0], 0.036, 0.036, 9, { m: L.GLASS, c: [1.4, 1.0, 0.4].map((q) => Math.min(1, q)), g: 1.2, cap: 1 }); b.tube([0, 0.06, 0], [0, 0.10, 0], 0.036, 0.014, 9, { m: L.GLASS, c: [1, 0.9, 0.5] }); b.tube([0, 0.10, 0], [0, 0.17, 0], 0.014, 0.014, 7, { m: L.GLASS, c: [1, 0.9, 0.5] }); b.tube([0, 0.16, 0], [0.02, 0.23, 0], 0.016, 0.006, 6, { m: L.CLOTH, c: [1, 0.7, 0.4], e: 1.2 }); bottleGeo = b.finish()[0].geo;
    b = new SS.Builder(); const red = { m: L.RUST, c: [1, 0.24, 0.16], s: 0.7, cap: 1 }; b.tube([0, 0, 0], [0, 0.9, 0], 0.29, 0.29, 14, red); for (const y of [0.01, 0.3, 0.6, 0.87]) b.tube([0, y, 0], [0, y + 0.03, 0], 0.305, 0.305, 14, red); b.tube([0, 0.38, 0], [0, 0.54, 0], 0.293, 0.293, 14, { m: L.PAINT, c: [1, 0.8, 0.12] }); barrelGeo = b.finish()[0].geo;
  }

  /** Yeni oyun: envanter ve varilleri sıfırlar. */
  function reset(all) {
    W.inv = {}; SS.mods.reset(); ALL.forEach(applyMods); trace = 0; laserDot = SS.fx.glow(0, -9, 0, 0.02, [1.5, 0.05, 0.03]); laserDot.on = false; give('pistol'); give('smg'); if (all) ORDER.forEach(give); W.current = 'smg'; W.last = 'pistol'; cool = reloadT = melee = throwT = 0; draw = 0; pending = null; W.ads = 0; for (const q of bottles) G.scene.remove(q.m); bottles.length = 0; for (const q of barrels) { G.scene.remove(q.m); const i = P.boxes.indexOf(q.box); if (i >= 0) P.boxes.splice(i, 1); } barrels.length = 0;
    placeBarrels(SS.map.spots.barrels); P.buildNav(); show(); SS.hud.weapons();
  }
  /** Verilen [x, z, y] noktalarına patlayıcı varil koyar (yol ızgarasını çağıran yeniler). */
  function placeBarrels(spots) {
    for (const [x, z, y] of spots) { const m = new THREE.Mesh(barrelGeo, worldMat); m.position.set(x, y, z); m.rotation.y = x * 7; m.updateMatrix(); m.matrixAutoUpdate = false; G.scene.add(m); const o = { m, x, y, z, hp: 40, dead: false, fuse: -1 }; o.box = P.add(x, z, 0.28, 0.28, y, y + 0.9, 0, { mat: 'metal', noShadow: true, barrel: o }); barrels.push(o); }
  }
  /** Patlamış varilleri yerine koyar (dükkân). */
  function restoreBarrels() { const gone = barrels.filter((b) => b.dead); for (const b of gone) { barrels.splice(barrels.indexOf(b), 1); const i = P.boxes.indexOf(b.box); if (i >= 0) P.boxes.splice(i, 1); } placeBarrels(gone.map((b) => [b.x, b.z, b.y])); P.buildNav(); }
  /** Kayıt noktası için envanterin kopyası. */
  function snapshot() { const inv = {}; for (const id in W.inv) inv[id] = Object.assign({}, W.inv[id]); return { inv, current: W.current, last: W.last }; }
  /** snapshot() ile alınan envanteri geri yükler; eklentiler (mods) önceden yüklenmiş olmalıdır. */
  function restore(s) { W.inv = {}; for (const id in s.inv) W.inv[id] = Object.assign({}, s.inv[id]); W.current = s.current; W.last = s.last; ORDER.forEach(applyMods); show(); SS.hud.weapons(); }
  /** Takılı eklentilere ve alınan kartlara göre silahın değerlerini ve görünümünü yeniler. Şarjör küçülürse fazla mermi yedeğe döner. */
  function applyMods(id) {
    const D = DEF[id] = SS.cards.tune(SS.mods.apply(id, BASE[id])), w = W.inv[id], M = W.models[id]; for (const q in M.mods) M.mods[q].visible = SS.mods.has(id, q);
    if (w) { if (w.mag > D.mag) { if (w.res !== Infinity) w.res = Math.min(D.max, w.res + w.mag - D.mag); w.mag = D.mag; } if (id === W.current) { reloadT = 0; reloadStage = 0; SS.hud.weapons(); } }
  }
  /** Lazer noktası: silahın baktığı ilk yüzeyde küçük, sönük bir nokta. */
  function updateLaser(D, p) {
    if (!laserDot) return; laserDot.on = !!D.laser && p.alive && !pending && reloadT <= 0 && !p.sprint && melee <= 0 && throwT <= 0 && p.healing <= 0; if (!laserDot.on) return; org.copy(G.camera.position); p.dir(fwd); const h = P.raycast(org.x, org.y, org.z, fwd.x, fwd.y, fwd.z, 32); let t = h ? h.t : 32; const z = SS.zombies.raycast(org, fwd, t); if (z.length) t = z[0].t; laserDot.on = t < 32; t = Math.max(0.3, t - 0.03); laserDot.x = org.x + fwd.x * t; laserDot.y = org.y + fwd.y * t; laserDot.z = org.z + fwd.z * t; laserDot.size = 0.012 + t * 0.0045;
  }
  /** Silah verir; zaten varsa mermi ekler. @returns {boolean} yeni silah mı */
  function give(id) { const D = DEF[id]; if (W.inv[id]) { addAmmo(id, D.mag * 2); return false; } W.inv[id] = { mag: D.mag, res: D.max === Infinity ? Infinity : D.mag * 4 }; return true; }
  function addAmmo(id, n) { const w = W.inv[id]; if (w) w.res = Math.min(DEF[id].max, w.res + n); }
  /** Cephane kutusu: tüm silahlara mermi. @returns {boolean} bir işe yaradı mı */
  function refill(k) { let used = false; for (const id of ORDER) { const w = W.inv[id]; if (w && w.res < DEF[id].max) { addAmmo(id, Math.ceil(DEF[id].mag * k)); used = true; } } return used; }
  /** Yedek mermisi eksik silah var mı? */
  const needsAmmo = () => ORDER.some((id) => W.inv[id] && W.inv[id].res < DEF[id].max);
  function show() { for (const id of ALL) W.models[id].grp.visible = id === W.current; }
  /** Silah değiştirme isteği. */
  function select(id) { if (W.current === 'mgun') { if (W.inv[id] && id !== 'mgun') SS.mgun.leave(id); return; } if (!W.inv[id] || id === W.current || pending === id) return; pending = id; reloadT = 0; reloadStage = 0; }

  /** Sabit makineli tüfeğin başına geçer / bırakır. @param {boolean} on @param {string} [id] bırakınca geçilecek silah */
  function station(on, id) {
    if (on) { if (W.current !== 'mgun') before = pending || W.current; W.inv.mgun = { mag: Infinity, res: Infinity }; W.current = 'mgun'; } else { delete W.inv.mgun; W.current = id && W.inv[id] ? id : W.inv[before] ? before : 'pistol'; if (W.last === W.current) W.last = ORDER.find((q) => W.inv[q] && q !== W.current) || W.current; }
    pending = null; reloadT = reloadStage = melee = throwT = 0; cool = 0.15; draw = 0; W.ads = 0; spreadAdd = 0; kick.z = kick.vz = kick.r = kick.vr = kick.y = kick.vy = 0; show(); SS.hud.weapons();
  }

  /** Şarjör değiştirmeyi başlatır. */
  function reload() { const D = DEF[W.current], w = W.inv[W.current]; if (reloadT > 0 || pending || w.mag >= D.mag || w.res <= 0 || SS.player.healing > 0 || melee > 0) return; reloadT = D.shell ? D.reload : D.reload; reloadStage = 0; if (!D.shell) SS.audio.play('magout', 0.6, 1); }

  /** Hedefe tek mermi (veya saçma) ışını gönderir ve sonuçlarını uygular. */
  function ray(D, dirv, results) {
    const wall = P.raycast(org.x, org.y, org.z, dirv.x, dirv.y, dirv.z, 120), wt = wall ? wall.t : 120, wn = wall && { nx: wall.nx, ny: wall.ny, nz: wall.nz, box: wall.box }, hits = SS.zombies.raycast(org, dirv, wt); let n = 0, end = wt, dmg = D.dmg;
    for (const h of hits) {
      if (n >= D.pierce) break; n++; const fall = D.pellets ? U.clamp(1.25 - h.t / (D.range || 16), 0.25, 1) : U.clamp(1.25 - h.t / 70, 0.6, 1), k = h.part === 'head' ? D.head : h.part === 'body' ? 1 : 0.7; tmp.copy(org).addScaledVector(dirv, h.t); const r = results.get(h.o) || { dmg: 0, part: h.part, bone: h.bone, x: tmp.x, y: tmp.y, z: tmp.z, n: 0 }; r.dmg += dmg * fall * k; r.n++; if (h.part === 'head') { r.part = 'head'; r.bone = h.bone; } results.set(h.o, r); if (r.n <= 3) SS.fx.blood(tmp.x, tmp.y, tmp.z, dirv.x, dirv.y, dirv.z, h.part === 'head' ? 1.6 : 0.9); dmg *= 0.65; if (n >= D.pierce) end = h.t;
    }
    if (n < D.pierce && wn) { tmp.copy(org).addScaledVector(dirv, wt); SS.fx.impact(tmp.x, tmp.y, tmp.z, wn.nx, wn.ny, wn.nz, wn.box ? wn.box.mat : 'stone'); if (wn.box && wn.box.barrel) hitBarrel(wn.box.barrel, D.dmg); if (Math.random() < 0.4) SS.audio.at(wn.box && wn.box.mat === 'metal' ? 'ricochet' : 'thud', tmp, 0.35, U.rand(0.85, 1.2)); } return end;
  }

  /** Bu mermi izli mi? Duvar savunmasında silahın sınıfına göre, diğer modlarda her iki atışta bir. i: saçma sırası, n: saçma sayısı. */
  function traced(D, i, n) { if (!W.tracers) return i % 3 === 0 && (n > 1 || shots % 2 === 0 || W.current === 'sniper'); if (n > 1) return i % 3 === 0; trace += D.trace; if (trace < 1) return false; trace -= 1; return true; }
  /** Tek atış yapar. */
  function fire() {
    const D = DEF[W.current], w = W.inv[W.current], p = SS.player; w.mag--; cool = D.rate; shots++; slideT = 1; org.copy(G.camera.position); p.dir(fwd); right.set(1, 0, 0).applyQuaternion(G.camera.quaternion); up.set(0, 1, 0).applyQuaternion(G.camera.quaternion); muzzleWorld(D);
    const sp = (D.spread * (1 - W.ads * (D.pellets ? 0.3 : W.current === 'sniper' ? 1 : 0.86)) + spreadAdd * (1 - W.ads * 0.6)) * (1 + p.moving * 0.7 * (1 - W.ads * 0.5) + (p.ground ? 0 : 1)) * (1 - p.crouch * 0.25), n = D.pellets || 1, res = new Map();
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp; d.copy(fwd).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize(); const end = ray(D, d, res); if (traced(D, i, n) && end > 4) SS.fx.tracer(tmp.copy(muzW), d.clone().multiplyScalar(end).add(org), W.tracers ? 170 : 0); }
    let head = false, kill = false; for (const [o, r] of res) { imp.copy(fwd).multiplyScalar(D.push * Math.min(1.6, 0.6 + r.n * 0.2)); const dead = SS.zombies.damage(o, r.dmg, r.part, imp); if (r.part === 'head') head = true; if (dead) { kill = true; if (r.part === 'head' && r.dmg > 60) SS.zombies.sever(o, SS.zombieModel.B.head); else if (r.part === 'arms' && r.dmg > 45) SS.zombies.sever(o, r.bone); } SS.audio.at('hit', r, 0.55, U.rand(0.85, 1.15)); } if (res.size) { SS.hud.hitmarker(head, kill); SS.events.emit('hit', head); }
    spreadAdd = Math.min(D.spread * 1.7, spreadAdd + D.spread * 0.28); const a = 1 - W.ads * 0.25; p.recoil(D.kick[0] * a * 0.5, U.rand(-1, 1) * D.kick[1] * a * 0.5); p.pitch += D.kick[0] * 0.0022 * a; kick.vz += D.vk * 1.35 * (1 - W.ads * 0.35); kick.vr += D.vk * 4.2 * (1 - W.ads * 0.72); kick.vy += U.rand(-1, 1) * D.vk * 0.6;
    if (D.quiet) SS.audio.play('muffled', 0.5, U.rand(0.96, 1.05) * D.qrate); else SS.audio.play(D.snd, 0.9, U.rand(0.96, 1.05)); SS.zombies.noise(p.x, p.z, D.noise); if (!D.quiet) SS.fx.light(0, muzW.x, muzW.y, muzW.z, D.pellets || W.current === 'sniper' ? [19, 11, 5] : [10, 6, 2.8], D.pellets ? 15 : 11, 0.06); if (!D.quiet && !(W.current === 'sniper' && W.ads > 0.8)) for (let i = 0; i < 2; i++) SS.fx.spawn({ type: 5, x: muzW.x + fwd.x * i * 0.07, y: muzW.y + fwd.y * i * 0.07, z: muzW.z + fwd.z * i * 0.07, size: (D.pellets ? 0.19 : 0.125) * (i ? 0.7 : 1) * (1 - W.ads * 0.3), grow: 0, life: 0.042, c: [5.6, 3.3, 1.4] });
    SS.fx.spawn({ type: 0, x: muzW.x, y: muzW.y, z: muzW.z, vx: fwd.x * 1.5, vy: 0.35, vz: fwd.z * 1.5, size: 0.05, grow: 0.4, life: 0.6, c: [0.5, 0.5, 0.52], a: 0.16, drag: 3 }); if (!D.pellets && W.current !== 'sniper') eject(); SS.events.emit('shot'); SS.hud.ammo();
  }
  /** Silah görüş açısındaki namlu ucunu dünya konumuna çevirir (iki görüş açısı farklıdır). */
  function muzzleWorld(D, lx, ly, lz) { const k = Math.tan(G.camera.fov * Math.PI / 360) / Math.tan(vmFov() * Math.PI / 360); tmp.set(lx === undefined ? D.muz[0] : lx, ly === undefined ? D.muz[1] : ly, lz === undefined ? D.muz[2] : lz).applyEuler(rot).add(off); muzW.set(tmp.x * k, tmp.y * k, tmp.z).applyQuaternion(G.camera.quaternion).add(G.camera.position); return muzW; }
  const vmFov = () => (W.current === 'mgun' ? G.camera.fov : 54 - W.ads * 8); /* sabit tüfek dünyadaki ayağıyla aynı görüş açısıyla çizilir, yoksa üst üste oturmaz */
  /** Boş kovan atar. */
  function eject() { const D = DEF[W.current]; muzzleWorld(D, 0.02, 0.01, 0); SS.fx.casing(muzW, tmp.copy(right).multiplyScalar(U.rand(1.6, 2.5)).addScaledVector(up, U.rand(1.2, 2)).addScaledVector(fwd, U.rand(-0.5, 0.3))); muzzleWorld(D); }

  /** Dipçik darbesi: önündeki zombileri iter ve hasar verir. */
  function doMelee() { const p = SS.player; p.dir(fwd); let any = false; for (const o of SS.zombies.list) { if (o.dead) continue; const dx = o.x - p.x, dz = o.z - p.z, l = Math.hypot(dx, dz); if (l > 2.0 + (o.scale - 1) || (dx * fwd.x + dz * fwd.z) / (l || 1) < 0.45) continue; any = true; imp.set(dx / l * 2.4, 0.6, dz / l * 2.4); SS.zombies.damage(o, 34, 'body', imp); if (o.type !== 'brute' && !o.dead) { o.stagger = 0.9; o.atk = 0; o.vx = dx / l * 5; o.vz = dz / l * 5; } SS.fx.blood(o.x - dx / l * 0.2, o.y + 1.35, o.z - dz / l * 0.2, fwd.x, 0.1, fwd.z, 0.6); } if (any) { SS.audio.play('hit', 0.9, 0.8); p.shake = Math.min(1, p.shake + 0.25); SS.hud.hitmarker(false, false); } }

  /** Molotof fırlatır. */
  function throwMolotov() { const p = SS.player; p.molotovs--; p.dir(fwd); const m = new THREE.Mesh(bottleGeo, worldMat); m.position.copy(G.camera.position).addScaledVector(fwd, 0.4); G.scene.add(m); bottles.push({ m, v: fwd.clone().multiplyScalar(13).add(tmp.set(p.vx * 0.5, 3.2, p.vz * 0.5)), life: 6 }); SS.audio.play('swing', 0.6, 0.9); SS.hud.items(); }
  /** Uçan şişeler ve yanan alanlar. */
  function updateThrown(dt) {
    for (let i = bottles.length - 1; i >= 0; i--) { const b = bottles[i], q = b.m.position; b.v.y -= 11 * dt; b.life -= dt; const sp = b.v.length() * dt, n = tmp.copy(b.v).normalize(), h = P.raycast(q.x, q.y, q.z, n.x, n.y, n.z, sp + 0.08), z = SS.zombies.raycast(q, n, sp + 0.1); if (h || z.length || b.life < 0) { if (h) q.addScaledVector(n, Math.max(0, h.t - 0.15)); G.scene.remove(b.m); bottles.splice(i, 1); const y = P.floorAt(q.x, q.z, 0.05, q.y + 0.1, 0.1); SS.fx.firePool(q.x, y, q.z, 3.1, 8); SS.audio.at('glass', q, 1); SS.audio.at('whoosh', q, 1); SS.zombies.noise(q.x, q.z, 25); continue; } q.addScaledVector(b.v, dt); b.m.rotation.x += dt * 11; SS.fx.spawn({ type: 3, x: q.x, y: q.y + 0.15, z: q.z, size: 0.1, grow: -0.1, life: 0.25, c: [2, 1.8, 1.5] }); }
    const p = SS.player; for (const f of SS.fx.pools) { const r = f.r * Math.min(1, f.t / 1.5) * 0.95; for (const o of SS.zombies.list) if (!o.dead && Math.hypot(o.x - f.x, o.z - f.z) < r) { o.burn = Math.max(o.burn, 2.2); SS.zombies.wake(o, false); } f.hurt = (f.hurt || 0) - dt; if (f.hurt <= 0 && Math.hypot(p.x - f.x, p.z - f.z) < r && p.y < f.y + 1) { f.hurt = 0.45; p.hurt(7); } }
    for (const b of barrels) if (b.fuse > 0) { b.fuse -= dt; if (Math.random() < 0.5) SS.fx.spawn({ type: 3, x: b.x, y: b.y + 0.95, z: b.z, vy: 1.6, size: 0.22, grow: 0, life: 0.35, c: [2, 1.8, 1.5] }); if (b.fuse <= 0) explodeBarrel(b); }
  }
  function hitBarrel(b, dmg) { if (b.dead) return; b.hp -= dmg; if (b.hp <= 0) explodeBarrel(b); else if (b.fuse < 0) b.fuse = 2.6; }
  function explodeBarrel(b) { if (b.dead) return; b.dead = true; b.fuse = -1; b.box.active = false; G.scene.remove(b.m); explode(b.x, b.y + 0.4, b.z, 6.2, 260); P.buildNav(); }
  /** Patlama: alan hasarı, itki, zincirleme variller. */
  function explode(x, y, z, r, dmg) {
    SS.fx.explosion(x, y, z); SS.audio.at('explosion', { x, y, z }, 1.6, U.rand(0.9, 1.05)); const p = SS.player, pd = Math.hypot(p.x - x, p.z - z); p.shake = Math.min(1.3, p.shake + U.clamp(1.4 - pd / 20, 0, 1.3)); if (pd < r * 0.8) p.hurt(58 * (1 - pd / r), x, z); let killed = 0;
    for (const o of SS.zombies.list) { const dx = o.x - x, dz = o.z - z, l = Math.hypot(dx, dz) || 0.1; if (l > r) continue; const k = 1 - l / r; imp.set(dx / l * 9 * k + dx * 0.1, 5.5 * k + 1.5, dz / l * 9 * k); if (o.dead) { if (o.rag && !o.sink) { o.rag.rest = 0; for (const v of o.rag.v) v.add(tmp.copy(imp).multiplyScalar(U.rand(0.5, 1))); } continue; } if (!SS.zombies.damage(o, dmg * (0.35 + k), 'body', imp)) continue; killed++; if (k > 0.45) { const B = SS.zombieModel.B; SS.zombies.sever(o, U.pick([B.armL, B.armR, B.head, B.foreL, B.shinR])); } }
    for (const b of barrels) if (!b.dead && Math.hypot(b.x - x, b.z - z) < r * 0.9 && b.fuse < 0) b.fuse = U.rand(0.12, 0.4); SS.zombies.noise(x, z, 60); G.post.bang = pd < 9 ? 0.25 : 0.08; SS.events.emit('blast', killed);
  }

  /** Atış, şarjör, nişan ve silah değiştirme girdilerini işler. */
  function update(dt, time) {
    const p = SS.player, D = DEF[W.current], w = W.inv[W.current], fixed = W.current === 'mgun'; G.post.bang = Math.max(0, G.post.bang - dt * 1.6); cool -= dt; spreadAdd = Math.max(0, spreadAdd - dt * D.spread * 3.2); const busy = pending || melee > 0 || p.healing > 0 || throwT > 0;
    if (p.alive) {
      for (const id of ORDER) if (I.hit('Digit' + DEF[id].key)) select(id); if (I.hit('KeyQ')) select(W.last); const wh = I.takeWheel(); if (wh) { const own = ORDER.filter((q) => W.inv[q]), i = own.indexOf(pending || W.current); select(own[(i + (wh > 0 ? 1 : -1) + own.length) % own.length]); }
      if (fixed && W.current !== 'mgun') { animate(dt, time, p); return; } /* bu karede tüfek bırakıldı */ if (I.hit('KeyR')) reload(); if (I.hit('KeyV') && !busy && !fixed) { melee = 0.55; meleeHit = false; reloadT = 0; SS.audio.play('swing', 0.7, 1); } if (I.hit('KeyG') && !busy && !fixed) { if (p.molotovs > 0) { throwT = 0.55; reloadT = 0; } else SS.hud.toast(SS.t('noMolotov')); }
      const wantAds = I.down.Mouse2 && !busy && reloadT <= 0 && !p.sprint; W.ads = U.damp(W.ads, wantAds ? 1 : 0, W.current === 'sniper' ? 9 : 14, dt); if (W.ads < 0.002) W.ads = 0;
      const t = !!I.down.Mouse0, click = t && !trigger; trigger = t; if (t && !busy && (D.auto || click) && cool <= 0) { if (p.sprint) { p.sprint = false; } if (D.shell && reloadT > 0 && w.mag > 0) { reloadT = 0; } if (reloadT <= 0) { if (fixed && SS.mgun.hot) { if (click) SS.audio.play('dry', 0.6, 0.8); } else if (w.mag > 0) fire(); else { cool = 0.25; SS.audio.play('dry', 0.6, 1); if (w.res > 0) reload(); else if (W.current !== 'pistol') { SS.hud.toast(SS.t('outOfAmmo')); select('pistol'); } } } }
      if (w.mag === 0 && w.res > 0 && reloadT <= 0 && cool < -0.12 && !busy) reload();
    } else W.ads = U.damp(W.ads, 0, 8, dt);
    if (melee > 0) { melee -= dt; if (!meleeHit && melee < 0.4) { meleeHit = true; doMelee(); } } if (throwT > 0) { const b = throwT; throwT -= dt; if (b > 0.28 && throwT <= 0.28) throwMolotov(); }
    if (reloadT > 0) stepReload(dt, D, w); if (D.pellets && cool < D.rate - 0.28 && cool + dt >= D.rate - 0.28) { SS.audio.play('pump', 0.7, 1); eject(); } if (W.current === 'sniper' && cool < D.rate - 0.4 && cool + dt >= D.rate - 0.4) { SS.audio.play('bolt', 0.7, 1); eject(); }
    if (pending) { draw -= dt * 5.5; if (draw <= 0) { draw = 0; W.last = W.current; W.current = pending; pending = null; cool = 0; W.ads = 0; show(); SS.audio.play('cloth', 0.45, 1.2); SS.hud.weapons(); } } else draw = Math.min(1, draw + dt * 3.4); updateThrown(dt); updateLaser(DEF[W.current], p); animate(dt, time, p);
  }
  /** Şarjör zaman çizelgesi. */
  function stepReload(dt, D, w) {
    reloadT -= dt; if (D.shell) { if (reloadT <= 0) { w.mag++; w.res--; SS.audio.play('shell', 0.6, U.rand(0.95, 1.08)); SS.hud.ammo(); if (w.mag < D.mag && w.res > 0) reloadT = D.reload; else { cool = 0.45; SS.audio.play('pump', 0.6, 1); slideT = 1; } } return; }
    const k = 1 - reloadT / D.reload; if (reloadStage === 0 && k > 0.55) { reloadStage = 1; SS.audio.play('magin', 0.7, 1); } if (reloadStage === 1 && k > 0.8) { reloadStage = 2; SS.audio.play('bolt', 0.55, 1.15); slideT = 1; } if (reloadT <= 0) { const n = Math.min(D.mag - w.mag, w.res); w.mag += n; if (w.res !== Infinity) w.res -= n; reloadT = 0; SS.hud.ammo(); }
  }

  /** Elde silahın konumu: nişan, salınım, tepme, koşu, şarjör ve darbe animasyonları. */
  function animate(dt, time, p) {
    const D = DEF[W.current], M = W.models[W.current], a = U.smooth(0, 1, W.ads); const sub = dt > 0.02 ? 2 : 1, h = dt / sub; for (let i = 0; i < sub; i++) { kick.vz -= (kick.z * 330 + kick.vz * 25) * h; kick.vr -= (kick.r * 260 + kick.vr * 22) * h; kick.vy -= (kick.y * 260 + kick.vy * 22) * h; kick.z += kick.vz * h; kick.r += kick.vr * h; kick.y += kick.vy * h; }
    sprintK = U.damp(sprintK, p.sprint && p.moving > 0.4 && reloadT <= 0 && melee <= 0 ? 1 : 0, 9, dt); const b = p.moving * (1 - a * 0.88), sB = Math.sin(p.bob), cB = Math.cos(p.bob), br = Math.sin(time * 1.5) * 0.0022 * (1 - a * 0.7);
    off.set(U.lerp(D.hip[0], D.ads[0], a), U.lerp(D.hip[1], D.ads[1], a), U.lerp(D.hip[2], D.ads[2], a)); off.x += cB * 0.011 * b - p.sway.x * 0.35 * (1 - a * 0.8); off.y += -Math.abs(sB) * 0.012 * b + br + p.sway.y * 0.3 * (1 - a * 0.8) - p.land * 0.05; off.z += kick.z;
    rot.set(kick.r * 0.32 + p.sway.y * 0.9 * (1 - a) - p.land * 0.08, kick.y * 0.12 - p.sway.x * 1.1 * (1 - a) + (1 - a) * 0.035, cB * 0.018 * b - p.sway.x * 0.9 * (1 - a) + p.roll * 2);
    off.x += -0.045 * sprintK + cB * 0.02 * sprintK; off.y += -0.045 * sprintK + Math.abs(sB) * 0.02 * sprintK; rot.y += 0.62 * sprintK; rot.x -= 0.30 * sprintK; rot.z += 0.16 * sprintK; const dr = 1 - U.smooth(0, 1, draw); off.y -= dr * 0.24; rot.x -= dr * 0.85;
    if (p.healing > 0) { const k = Math.min(1, (1.7 - p.healing) * 5, p.healing * 5); off.y -= 0.25 * k; rot.x -= 0.7 * k; } if (throwT > 0) { const k = Math.sin((1 - throwT / 0.55) * Math.PI); off.y -= 0.17 * k; off.x += 0.05 * k; rot.z -= 0.5 * k; rot.x += 0.35 * k; } if (!p.alive) { off.y -= Math.min(0.5, p.deadT * 0.6); rot.x -= p.deadT; }
    if (melee > 0) { const t = 1 - melee / 0.55, k = Math.sin(Math.min(1, t * 1.9) * Math.PI * 0.5) * (1 - U.smooth(0.5, 1, t)); off.x -= 0.16 * k; off.z -= 0.15 * k; off.y += 0.045 * k; rot.y += 1.05 * k; rot.z += 0.55 * k; }
    leftOff.set(0, 0, 0); magOff.set(0, 0, 0); let slide = 0; slideT = Math.max(0, slideT - dt * (W.current === 'pistol' ? 11 : 13));
    if (reloadT > 0) {
      if (D.shell) { const k = 1 - reloadT / D.reload, s = Math.sin(k * Math.PI); rot.z += 0.42; rot.x += 0.22 + s * 0.03; off.y += 0.012; off.x -= 0.03; leftOff.set(0.0, -0.05 * s - 0.03, 0.31 + 0.05 * s); M.mag.visible = k > 0.25 && k < 0.92; M.mag.position.set(0, -0.055 - 0.045 * (1 - U.smooth(0.3, 0.85, k)), -0.02 - 0.03 * k); }
      else { const k = 1 - reloadT / D.reload, inn = U.smooth(0, 0.16, k) * (1 - U.smooth(0.84, 1, k)), out = U.smooth(0.14, 0.32, k) * (1 - U.smooth(0.40, 0.56, k)); rot.z += (W.current === 'pistol' ? -0.35 : 0.36) * inn; rot.x += 0.24 * inn + Math.sin(k * 28) * 0.008 * inn; off.y += 0.02 * inn; off.x -= 0.025 * inn; magOff.set(-0.02 * out, -0.30 * out, 0.05 * out); const g = U.smooth(0.06, 0.18, k) * (1 - U.smooth(0.60, 0.72, k)), hl = W.current === 'pistol' ? [0, -0.055, 0.01] : W.current === 'sniper' ? [0, -0.055, 0.19] : [0.0, -0.12, 0.19]; leftOff.set(hl[0] * g + magOff.x, hl[1] * g + magOff.y, hl[2] * g + magOff.z); if (k > 0.72) { const r = Math.sin(U.clamp((k - 0.72) / 0.2, 0, 1) * Math.PI); slide = Math.max(slide, r); } }
    } else if (W.current === 'shotgun') M.mag.visible = false; if (!D.shell) M.mag.position.copy(magOff);
    // Hareketli parçalar: sürgü geri tepmesi, pompa, sürgülü mekanizma
    if (W.current === 'pistol') slide = Math.max(slide, Math.sin(Math.min(1, slideT) * Math.PI * 0.5), W.inv.pistol.mag === 0 && reloadT <= 0 ? 1 : 0); else if (W.current === 'shotgun') { const k = (D.rate - cool - 0.2) / 0.46; slide = k > 0 && k < 1 && shots > 0 ? Math.sin(k * Math.PI) : 0; leftOff.z += slide * 0.085; rot.x += slide * 0.035; } else if (W.current === 'sniper') { const k = (D.rate - cool - 0.3) / 0.6; if (k > 0 && k < 1 && shots > 0) { slide = Math.sin(k * Math.PI); rot.z += 0.12 * slide; off.y -= 0.012 * slide; } } else slide = Math.max(slide, slideT); if (W.current === 'mgun' && p.mount) { const q = p.mount; off.set(q.x, q.y + q.h, q.z).sub(G.camera.position).applyQuaternion(inv.copy(G.camera.quaternion).invert()); off.z += kick.z * 0.5; rot.set(kick.r * 0.1, kick.y * 0.05, 0); } /* tüfek hep yuvasında: yalnızca geri teper */
    M.slide.position.set(0, 0, slide * (W.current === 'pistol' ? 0.034 : W.current === 'shotgun' ? 0.085 : W.current === 'sniper' ? 0.06 : 0.026)); M.left.position.copy(leftOff); const scoped = W.current === 'sniper' && W.ads > 0.82; M.grp.visible = !scoped; SS.hud.scope(scoped);
    M.grp.position.copy(off); M.grp.rotation.copy(rot); root.position.copy(G.camera.position); root.quaternion.copy(G.camera.quaternion); G.setViewmodelFov(vmFov());
  }

  /** Etkin silahın namlu ucunun dünya konumu (paylaşılan vektör; saklanacaksa kopyalanmalı). */
  W.muzzle = () => muzzleWorld(DEF[W.current]);
  Object.assign(W, { init, reset, applyMods, give, addAmmo, refill, needsAmmo, restoreBarrels, snapshot, restore, select, station, reload, update, explode, barrels });
  // Canlı değerler: Object.assign getter'ı bir kez okuyup dondurduğu için ayrıca tanımlanır.
  Object.defineProperties(W, {
    reloading: { get() { return reloadT > 0; } },
    spread: { get() { const D = DEF[W.current], p = SS.player; return (D.spread + spreadAdd) * (1 + p.moving * 0.7 + (p.ground ? 0 : 1)) * (1 - p.crouch * 0.25); } }
  });
  SS.weapons = W;
})(window.SS);
