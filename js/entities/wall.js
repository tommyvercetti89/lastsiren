/**
 * wall.js — Kampın kuzeyini kapatan, zombilerin parça parça yıkabildiği savunma duvarı.
 * Duvar 5 bölümdür (sığınağın kapısı kadar); her birinin kendi canı vardır. Bölüm yıkılınca oradan geçit açılır, onarılınca kapanır.
 * Yol bulma sağlam bölümün içinden de geçebilir (soft kutu, bkz. physics.js): zombi duvarın önünde durup ona
 * vurur; yakınında yıkılmış bir bölüm varsa kendiliğinden oraya yönelir. Yalnızca kamp alanında etkindir.
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, L = SS.textures.L, N = 5, W = 4.8, HX = W / 2, Z = 14, DECK = 2.4, TOP = 2.9, FOOT = 0.95, HP = 5200 /* zombiler dar alanda aynı bölüme yığılır */, SPAN = N * HX;
  /** Zombi türüne göre bir vuruşun duvara hasarı. */
  const HIT = { walker: 11, runner: 9, brute: 150 };
  const segs = [], none = new THREE.Vector3(); let on = false, spikes = null, thorns = 0, maxHp = HP;

  const CONC = { m: L.CONCRETE, c: [0.74, 0.73, 0.69], s: 0.45 }, RUST = { m: L.RUST, c: [0.5, 0.5, 0.5], s: 0.6 }, SHEET = [[0.46, 0.40, 0.34], [0.34, 0.38, 0.40], [0.44, 0.31, 0.24]];
  /** Kum torbası sırası: x boyunca n torba. */
  function bags(b, y, z, shift, n) {
    for (let i = 0; i < n; i++) { const o = { m: L.CLOTH, c: [[0.31, 0.27, 0.20], [0.27, 0.25, 0.19], [0.34, 0.29, 0.21]][(i * 2 + ((y * 5) | 0)) % 3], ec: [0.36, 0.32, 0.24], s: 2.2 }, w = W / n; b.push(-HX + (i + 0.5 + shift * 0.5) * w, y, z + (i % 2) * 0.025, ((i * 7) % 5 - 2) * 0.025, 0, ((i * 3) % 5 - 2) * 0.012); b.bbox(0, 0, 0, w * 0.86, 0.205, 0.40, 0.095, o); b.bbox(0, -0.01, 0, w + 0.02, 0.13, 0.30, 0.06, o); b.pop(); } // ortası şişkin, uçları büzgülü torba
  }
  /** Bir bölümün modeli. kind: 0 beton panel, 1 kaynaklı sac, 2 çelik kapı. Dış yüz -z yönündedir. */
  function panel(kind) {
    const b = new SS.Builder(false);
    if (kind === 0) for (let i = -1; i <= 1; i++) { b.push(i * 1.6, 0, 0); b.extrude([[-0.45, 0], [-0.45, 0.24], [-0.15, 0.5], [-0.12, 2.5], [0.12, 2.5], [0.14, 0.5], [0.14, 0]], 0.785, 0.02, CONC); b.tube([0, 2.05, -0.13], [0, 2.05, -0.17], 0.05, 0.05, 6, Object.assign({ cap: 1 }, RUST)); b.pop(); }
    else if (kind === 1) { for (let i = 0; i < 4; i++) { const x = -HX + i * 1.2; b.box(x + 0.01, 0.05, -0.09, x + 1.19, 2.38 + (i % 2) * 0.12, -0.03, { m: L.SHUTTER, c: SHEET[i % 3], s: 0.8 }); } for (const y of [0.5, 1.5, 2.25]) b.box(-HX, y, -0.03, HX, y + 0.12, 0.07, RUST); for (const x of [-2.3, -0.8, 0.8, 2.3]) b.box(x - 0.06, 0, -0.03, x + 0.06, 2.5, 0.11, RUST); b.push(0.5, 1.1, -0.1, 0, 0, 0.5); b.box(-1.5, -0.09, -0.05, 1.5, 0.09, 0, { m: L.WOOD, c: [0.62, 0.52, 0.42], s: 0.9 }); b.pop(); }
    else { for (const s of [1, -1]) { b.box(s > 0 ? 0.02 : -2.2, 0.08, -0.1, s > 0 ? 2.2 : -0.02, 2.44, 0, { m: L.RUST, c: [0.42, 0.47, 0.46], s: 0.4 }); b.box(s > 0 ? 2.2 : -HX, 0, -0.16, s > 0 ? HX : -2.2, 2.5, 0.12, RUST); b.push(s * 1.1, 1.24, -0.12, 0, 0, s * 0.8); b.box(-1.35, -0.07, -0.03, 1.35, 0.07, 0.02, RUST); b.pop(); } for (const y of [0.3, 1.2, 2.15]) b.box(-2.2, y, -0.13, 2.2, y + 0.13, -0.08, RUST); b.box(-1.5, 1.2, 0, 1.5, 1.4, 0.13, { m: L.WOOD, c: [0.6, 0.5, 0.4], s: 0.8 }); }
    // Ortak takviye: iki uçta çelik dikme, boydan boya kiriş ve arkada yere saplanan payandalar
    for (const x of [-2.28, 2.28]) b.box(x - 0.09, 0, -0.3, x + 0.09, 2.56, -0.12, RUST); for (const y of [1.28, 2.2]) b.box(-HX, y, -0.26, HX, y + 0.16, -0.14, RUST); for (const x of [-1.75, 0, 1.75]) b.box(x - 0.32, 1.2, -0.285, x + 0.32, 1.52, -0.255, { m: L.METAL, c: [0.34, 0.34, 0.35], k: 7, s: 0.8 }); for (const x of [-1.55, 1.55]) { b.tube([x, 1.95, 0.12], [x, 0.02, 1.55], 0.055, 0.055, 6, RUST); b.box(x - 0.16, 0, 1.44, x + 0.16, 0.1, 1.72, CONC); }
    bags(b, 0.10, -0.68, 0, 9); bags(b, 0.29, -0.66, 0.4, 8); bags(b, 0.48, -0.7, 0, 9); bags(b, 0.67, -0.64, 0.4, 8); bags(b, 0.86, -0.66, 0, 9); bags(b, 2.6, 0, 0, 9); bags(b, 2.79, 0, 0.4, 8); return b.finish()[0].geo;
  }
  /** Yıkılmış bölümden kalan moloz (yalnızca görsel; üstünden yürünür). */
  function rubble() {
    const b = new SS.Builder(false), r = U.rng(31); for (const s of [1, -1]) { b.push(s * 2.2, 0, 0, 0, 0, s * 0.12); b.box(-0.24, 0, -0.14, 0.24, 0.9 + r() * 0.5, 0.12, CONC); b.pop(); }
    for (let i = 0; i < 24; i++) { const k = 0.1 + r() * 0.24; b.push(-2.1 + r() * 4.2, k * 0.25, -1.2 + r() * 2.4, r() * 6, r() * 0.9, r() * 0.9); b.box(-k, -k * 0.5, -k * 0.7, k, k * 0.5, k * 0.7, i % 4 ? CONC : RUST); b.pop(); } for (let i = 0; i < 5; i++) b.bbox(-1.9 + i * 0.95, 0.09, -0.9 + r() * 1.4, 0.5, 0.17, 0.4, 0.06, { m: L.CLOTH, c: [0.4, 0.36, 0.26], s: 1.4 }); return b.finish()[0].geo;
  }

  /** Duvarı alana kurar (alan başına bir kez). */
  function build(area, mat, dm) {
    segs.length = 0; const geos = [0, 1, 2].map(panel), debris = rubble();
    for (let i = 0; i < N; i++) {
      const x = -SPAN + (i + 0.5) * W, kind = i === (N - 1) / 2 ? 2 : i % 2, p = SS.area.piece(area, geos[kind], mat, dm, true), r = SS.area.piece(area, debris, mat, null, true), m = kind ? 'metal' : 'stone'; r.mesh.position.set(x, 0, Z); r.mesh.updateMatrix();
      segs.push({ seg: true, i, x, z: Z, hp: HP, dead: false, tilt: -1, shake: 0, mesh: p.mesh, sh: p.sh, rubble: r.mesh, boxes: [P.add(x, Z, HX, 0.15, 0, TOP, 0, { soft: true, noRoof: true, mat: m }), P.add(x, Z - FOOT / 2 - 0.05, HX, FOOT / 2 - 0.05, 0, 0.98, 0, { soft: true, noRoof: true, mat: 'wood' })] });
    }
    const b = new SS.Builder(false), r = U.rng(8); for (let x = -SPAN + 0.3; x < SPAN; x += 0.62) { const k = 0.9 + r() * 0.35, dx = (r() - 0.5) * 0.3; b.tube([x, 0, Z - 1.15], [x + dx, k * 0.75, Z - 1.15 - k], 0.055, 0.045, 5, { m: L.BARK, c: [0.72, 0.6, 0.46], s: 0.8 }); b.tube([x + dx, k * 0.75, Z - 1.15 - k], [x + dx * 1.2, k * 0.9, Z - 1.33 - k], 0.045, 0.004, 5, { m: L.WOOD, c: [0.85, 0.72, 0.52] }); } b.box(-SPAN, 0.2, Z - 1.42, SPAN, 0.3, Z - 1.32, { m: L.BARK, c: [0.6, 0.5, 0.4], s: 0.6 });
    spikes = SS.area.piece(area, b.finish()[0].geo, mat, dm, true);
  }

  /** Bölümün eğimini ve görünürlüğünü çizime yansıtır. */
  function place(s) { const t = (1 - s.hp / maxHp) * 0.05 + s.shake * 0.02; if (Math.abs(t - s.tilt) < 1e-4) return; s.tilt = t; s.mesh.position.set(s.x, 0, Z); s.mesh.rotation.x = t; s.mesh.updateMatrix(); if (s.sh) { s.sh.matrix.copy(s.mesh.matrix); s.sh.matrixWorldNeedsUpdate = true; } }
  /** Bölümü sağlam/yıkık duruma getirir (yol ızgarasını çağıran yeniler). */
  function setDead(s, dead) { s.dead = dead; s.mesh.visible = !dead; if (s.sh) s.sh.visible = !dead; s.rubble.visible = dead; for (const b of s.boxes) b.active = !dead; }

  /** Yeni oyun. active: duvar bu modda var mı. */
  function reset(active) { on = !!active && segs.length > 0; maxHp = HP; setThorns(0); for (const s of segs) { s.hp = maxHp; s.shake = 0; s.tilt = -1; setDead(s, false); place(s); } }
  /** Sivri kazıkların düzeyi: 0 yok; arttıkça duvara vuran zombi daha çok yaralanır. */
  function setThorns(n) { thorns = n; if (spikes) { spikes.mesh.visible = n > 0; if (spikes.sh) spikes.sh.visible = n > 0; } }
  /** Bütün bölümlerin en yüksek canını artırır; mevcut can da aynı oranda büyür. */
  function strengthen(k) { maxHp *= k; for (const s of segs) if (!s.dead) s.hp *= k; }

  /** (x,z) dairesi sağlam bir bölüme değiyor mu? y: ayak yüksekliği (yürüme yolundaki zombi duvara takılmaz). @returns {object|null} bölüm */
  function at(x, z, r, y) { if (!on || y > 1.5 || z < Z - 1 - r || z > Z + 0.15 + r) return null; for (const q of [x - r, x + r]) { const s = segs[Math.floor((q + SPAN) / W)]; if (s && !s.dead) return s; } return null; }
  /** İki nokta duvarın farklı yanlarında ve arada sağlam bölüm var mı? (duvarın içinden vurulmasın) */
  function between(a, b) { if (!on || (a.z < Z) === (b.z < Z)) return false; const s = segs[Math.floor((a.x + SPAN) / W)]; return !s || !s.dead; }

  function dust(s, n) { for (let i = 0; i < n; i++) SS.fx.spawn({ type: 0, x: s.x + U.rand(-HX, HX), y: U.rand(0.2, 2.8), z: Z + U.rand(-0.8, 0.8), vx: U.rand(-0.8, 0.8), vy: U.rand(0, 1.2), vz: U.rand(-1.4, 1.4), size: U.rand(0.5, 0.9), grow: 0.9, life: U.rand(1.2, 2.6), c: [0.34, 0.32, 0.29], a: 0.6, drag: 1.4 }); }
  /** Zombi darbesi. @param {object} s bölüm @param {string} type zombi türü @param {object} [o] vuran zombi (kazık hasarı için) */
  function damage(s, type, o) {
    if (s.dead) return; s.hp -= HIT[type] || HIT.walker; s.shake = Math.min(1, s.shake + (type === 'brute' ? 1 : 0.3)); const x = o ? U.clamp(o.x + U.rand(-0.3, 0.3), s.x - HX, s.x + HX) : s.x; SS.fx.impact(x, U.rand(0.9, 1.7), Z - 0.17, 0, 0, -1, s.boxes[0].mat); SS.audio.at(type === 'brute' ? 'stomp' : 'thud', { x, y: 1.2, z: Z }, type === 'brute' ? 1.3 : 0.8, U.rand(0.6, 0.85));
    if (o && thorns > 0) { SS.fx.blood(o.x, o.y + 0.9, o.z, 0, 0.2, -1, 0.4); SS.zombies.damage(o, 11 * thorns, 'legs', none, true); }
    if (s.hp > 0) return; s.hp = 0; setDead(s, true); P.buildNav(); dust(s, 26); SS.audio.at('explosion', { x: s.x, y: 1, z: Z }, 0.8, 0.62); SS.audio.at('stomp', { x: s.x, y: 1, z: Z }, 1.4, 0.8); const p = SS.player; p.shake = Math.min(1, p.shake + U.clamp(1.1 - Math.hypot(p.x - s.x, p.z - Z) / 16, 0, 0.9)); SS.events.emit('breach', s);
  }
  /** Bölümü onarır; yıkıksa yeniden kurar. @param {number} k en yüksek canın oranı @returns {boolean} bir işe yaradı mı */
  function repair(s, k) { if (!s.dead && s.hp >= maxHp) return false; s.hp = Math.min(maxHp, s.hp + maxHp * k); if (s.dead) { setDead(s, false); s.tilt = -1; P.buildNav(); SS.events.emit('rebuilt', s); } place(s); return true; }
  /** Yıkık bölümün yerinde zombi veya oyuncu var mı? (varsa kurulamaz) */
  function occupied(s) { const hit = (q, r) => Math.abs(q.x - s.x) < HX + r && q.z > Z - 1 - r && q.z < Z + 0.15 + r && q.y < DECK - 0.3; return hit(SS.player, 0.35) || SS.zombies.list.some((o) => !o.dead && hit(o, 0.3)); }

  // --- Tırmanma: koşucular bazen duvarı kırmak yerine aşar ---------------------------------
  /** Duvara değen koşucu tırmanmaya başlasın mı? @returns {boolean} başladı mı */
  function tryClimb(o, s) { if (o.type !== 'runner' || !SS.siege.climbers || Math.random() > 0.16) return false; o.climb = 0.001; o.seg = s; o.atk = 0; o.climbZ = o.z; return true; }
  /** Tırmanan zombiyi ilerletir (o.climb: 0..1). Ağır bir darbe veya yıkılan bölüm onu duvardan düşürür (o.climb = -1). */
  function climb(o, dt) {
    if (o.climb < 0) { o.z = U.damp(o.z, o.climbZ, 10, dt); o.y -= 7 * dt; if (o.y <= 0) { o.y = 0; o.z = o.climbZ; o.climb = 0; o.vx = o.vz = 0; o.rest = 0.8; } return; } if (o.stagger > 0 || o.seg.dead) { o.climb = -1; return; } const before = o.climb, k = o.climb = Math.min(1, o.climb + dt / 2.1); o.vx = o.vz = 0; o.cur = 2.6; o.phase += dt * 9; o.yaw += U.wrapAngle(-o.yaw) * Math.min(1, dt * 8);
    o.y = k < 0.75 ? (TOP + 0.05) * U.smooth(0, 0.75, k) : U.lerp(TOP + 0.05, DECK, U.smooth(0.82, 1, k)); o.z = k < 0.75 ? U.lerp(o.climbZ, Z - 0.42, U.smooth(0.2, 0.45, k)) : U.lerp(Z - 0.42, Z + 0.9, U.smooth(0.75, 1, k)); if (((before * 5) | 0) !== ((k * 5) | 0)) SS.audio.at('zstep', { x: o.x, y: o.y, z: o.z }, 0.7, U.rand(0.7, 0.9)); if (k >= 1) { o.climb = 0; o.y = DECK; o.rest = 0.5; SS.events.emit('climbed', o); }
  }

  function update(dt) { if (on) for (const s of segs) { s.shake = Math.max(0, s.shake - dt * 4); if (!s.dead) place(s); } }

  SS.wall = { segs, N, Z, DECK, TOP, SPAN, W, build, reset, at, between, damage, repair, occupied, strengthen, setThorns, tryClimb, climb, update, get maxHp() { return maxHp; }, get thorns() { return thorns; } };
})(window.SS);
