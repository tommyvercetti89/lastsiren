/**
 * zombies.js — Zombi davranışı, prosedürel animasyon, isabet testi ve ragdoll (fiziksel düşme).
 * Bütün zombiler örneklenmiş (instanced) çizilir; kemik matrisleri tek bir dokuda GPU'ya gider.
 */
(function (SS) {
  'use strict';
  const M = SS.zombieModel, B = M.B, BONES = M.BONES, NB = BONES.length, MAX = 48, GUESTS = 8 /* kemik dokusunun sonunda kurtulan savaşçılara ayrılan satırlar (bkz. fighters.js) */, U = SS.U, P = SS.physics, G = SS.gfx;
  const V3 = THREE.Vector3, Q = THREE.Quaternion;
  /** Tür özellikleri: can, hız aralığı, hasar, ölçek, puan. */
  const TYPES = {
    walker: { hp: 70, sp: [1.0, 1.8], dmg: 9, scale: 1.0, score: 50, reach: 1.35 }, runner: { hp: 55, sp: [4.3, 5.4], dmg: 8, scale: 0.98, score: 80, reach: 1.35 }, brute: { hp: 1150, sp: [3.1, 3.4], dmg: 30, scale: 1.32, score: 600, reach: 2.0 }
  };
  const TINTS = [[0.46, 0.27, 0.24], [0.29, 0.34, 0.42], [0.47, 0.46, 0.43], [0.34, 0.38, 0.30], [0.47, 0.41, 0.30], [0.31, 0.29, 0.34], [0.53, 0.50, 0.44], [0.23, 0.24, 0.26]];
  /** attackers: aynı anda vurabilen en çok zombi. Etrafı sarılan oyuncu bir saniyede ölmesin, kaçış şansı olsun. */
  const tuning = { attackers: 3, siege: false }; /* siege: hedef oyuncu değil kamp; yolu kesen duvardır (bkz. siege.js) */ let attacking = 0;
  const list = [], seen = []; let geos, mains = [], shadows = [], mirrors = [], boneData, boneTex;
  const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), q1 = new Q(), q2 = new Q(), v1 = new V3(), v2 = new V3(), v3 = new V3();
  // Kolların bağlama duruşundan (45°) aşağı sarkık duruşa dönüşü ve dirsek eksenleri
  const DOWN = { 1: new Q().setFromAxisAngle(Z, -Math.PI / 4), '-1': new Q().setFromAxisAngle(Z, Math.PI / 4) }, ELBOW = { 1: new V3(-1, -1, 0).normalize(), '-1': new V3(-1, 1, 0).normalize() };
  const REL = BONES.map((b) => (b.parent < 0 ? new V3(...b.j) : new V3(...b.j).sub(new V3(...BONES[b.parent].j))));

  /** GPU kaynaklarını kurar. */
  async function init(profile, progress) {
    // Aynı kökten (nitelik + indeks) ama kendi örnek listesi olan kopya: gölge ve yansıma ayrı çizilir.
    const share = (src) => { const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(src.attributes)) if (k !== 'iA' && k !== 'iB') g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); return g; };
    geos = await M.build(progress); boneData = new Float32Array(NB * 3 * (MAX + GUESTS) * 4); boneTex = new THREE.DataTexture(boneData, NB * 3, MAX + GUESTS, THREE.RGBAFormat, THREE.FloatType); boneTex.minFilter = boneTex.magFilter = THREE.NearestFilter; boneTex.needsUpdate = true; G.shared.uBones.value = boneTex;
    const mat = G.uber('SKINNED'), dm = profile.shadow ? G.depthOnly('SKINNED') : null; const inst = (g) => { for (const n of ['iA', 'iB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } g.instanceCount = 0; return g; };
    geos.forEach((lods, li) => {
      mains.push(lods.map((g) => { const m = new THREE.Mesh(inst(g), mat); m.frustumCulled = false; m.layers.set(1); G.scene.add(m); return g; }));
      if (profile.refl) { const g = inst(share(lods[2])), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.set(3); G.scene.add(m); mirrors[li] = g; }
      if (dm) { const g = inst(share(lods[2])), m = new THREE.Mesh(g, dm); m.frustumCulled = false; G.shadowScene.add(m); shadows[li] = g; }
    });
  }

  const freeRow = () => { const used = new Set(list.map((z) => z.row)); for (let i = 0; i < MAX; i++) if (!used.has(i)) return i; return -1; };

  /**
   * Zombi oluşturur.
   * @param {string} type walker|runner|brute @param {number} x @param {number} z @param {boolean} asleep Oyuncuyu fark edene kadar beklesin mi
   * @returns {object|null}
   */
  function spawn(type, x, z, asleep, hpMul) {
    if (list.length >= MAX - 2) removeOldest(); const row = freeRow(); if (row < 0) return null; const t = TYPES[type], tint = U.pick(TINTS), k = U.rand(0.8, 1.2);
    const o = {
      type, t, row, look: type === 'brute' ? 3 : (Math.random() * 3) | 0, scale: t.scale * U.rand(0.95, 1.05), x, z, y: P.floorAt(x, z, 0.1, 0.4, 0.1), yaw: Math.random() * 6.28, hp: t.hp * (hpMul || 1), maxHp: t.hp * (hpMul || 1), speed: U.rand(t.sp[0], t.sp[1]), cur: 0, phase: Math.random() * 6.28,
      state: asleep ? 'idle' : 'chase', tint: tint.map((c) => c * k), gore: 0, seed: Math.random(), hide: 0, atk: 0, atkDone: false, stagger: 0, lean: new V3(), leanV: new V3(), growl: U.rand(0.5, 5), think: Math.random() * 0.3, direct: false, vx: 0, vz: 0, burn: 0, flash: 0, dead: false, deadT: 0, stuck: 0, wall: null,
      sty: { arm: U.rand(-0.2, 1), limp: Math.random() < 0.5 ? U.rand(0.2, 0.6) : 0, tilt: U.rand(-0.35, 0.35), hunch: U.rand(0.05, 0.4), out: U.rand(0.05, 0.3) },
      ql: BONES.map(() => new Q()), qw: BONES.map(() => new Q()), pw: BONES.map(() => new V3()), rag: null, charge: 0
    }; list.push(o); pose(o, 0); return o;
  }

  const setX = (o, b, a) => o.ql[b].setFromAxisAngle(X, a);
  /** Yürüme/koşma/saldırı duruşunu hesaplar. */
  function pose(o, time) {
    const s = o.sty, run = U.smooth(2.2, 4.2, o.cur), mv = U.clamp(o.cur / 1.0, 0, 1), ph = o.phase, sn = Math.sin(ph), cs = Math.cos(ph), idle = Math.sin(time * 1.3 + o.seed * 9);
    const at = o.atk > 0 ? 1 - o.atk / 0.75 : 0, wind = o.atk > 0 ? U.smooth(0, 0.35, at) * (1 - U.smooth(0.45, 0.6, at)) : 0, hit = o.atk > 0 ? U.smooth(0.38, 0.52, at) * (1 - U.smooth(0.65, 1, at)) : 0, br = o.type === 'brute';
    // Bacaklar: ayaklar zıt fazda, topallayan zombide bir bacak kısa adım atar
    const amp = U.lerp(0.42, 0.85, run) * mv;
    for (const side of [1, -1]) { const f = side > 0 ? sn : -sn, c = side > 0 ? cs : -cs, lim = side > 0 ? 1 - s.limp : 1, t = side > 0 ? B.thighL : B.thighR; setX(o, t, -f * amp * lim - 0.06 - run * 0.25 - s.hunch * 0.15); setX(o, t + 1, (0.12 + Math.max(0, c) * U.lerp(0.75, 1.55, run) * mv * lim) + s.hunch * 0.3 + run * 0.15); setX(o, t + 2, -0.05 + f * 0.2 * mv - s.hunch * 0.12); }
    // Gövde: öne eğilme, yalpalama ve darbe tepkisi (lean yayı)
    q1.setFromAxisAngle(X, s.hunch * 0.45 + run * 0.32 - wind * 0.25 + hit * 0.45 + o.lean.x * 0.5); q2.setFromAxisAngle(Z, sn * 0.07 * mv + idle * 0.03 + o.lean.z * 0.5); o.ql[B.spine].copy(q1).multiply(q2);
    q1.setFromAxisAngle(Y, -sn * U.lerp(0.12, 0.3, run) * mv + o.lean.y); q2.setFromAxisAngle(X, s.hunch * 0.35 + o.lean.x * 0.5); o.ql[B.chest].copy(q1).multiply(q2); o.ql[B.pelvis].setFromAxisAngle(Z, cs * 0.05 * mv);
    o.ql[B.neck].setFromAxisAngle(X, -s.hunch * 0.4 - run * 0.3 - o.lean.x * 0.6); q1.setFromAxisAngle(Z, s.tilt + idle * 0.06); q2.setFromAxisAngle(X, -s.hunch * 0.2 + Math.sin(time * 2.1 + o.seed * 20) * 0.05 - hit * 0.3); o.ql[B.head].copy(q1).multiply(q2); setX(o, B.jaw, 0.12 + 0.1 * idle + (o.state === 'chase' ? 0.2 : 0) + wind * 0.45);
    // Kollar: uzanmış, sarkık veya koşarken savrulan
    for (const side of [1, -1]) {
      const a = side > 0 ? B.armL : B.armR, f = side > 0 ? -sn : sn, chase = o.state === 'idle' ? 0 : 1; let raise = chase * U.lerp(0.25 + s.arm * (side > 0 ? 0.95 : 0.6), 0.9 + f * 0.75, run) + f * 0.25 * mv, bend = U.lerp(0.35 + s.arm * 0.25, 1.05, run) + 0.1 * idle, out = s.out + run * 0.18;
      raise += wind * (side > 0 ? 1.7 : 1.35) - hit * 0.35 + (br ? wind * 0.6 : 0); bend += wind * 0.7 - hit * 0.7; raise = Math.max(-0.7, raise);
      q1.setFromAxisAngle(X, -raise); q2.setFromAxisAngle(Z, side * (out - hit * 0.3)); o.ql[a].copy(q1).multiply(q2).multiply(DOWN[side]); o.ql[a + 1].setFromAxisAngle(ELBOW[side], U.clamp(bend, 0.05, 2.2)); o.ql[a + 2].setFromAxisAngle(ELBOW[side], 0.25 - wind * 0.6);
    }
    // İleri kinematik
    q1.setFromAxisAngle(Y, o.yaw); o.pw[0].set(0, 0, 0); o.qw[0].copy(q1).multiply(o.ql[0]);
    for (let i = 1; i < NB; i++) { const p = BONES[i].parent; o.qw[i].copy(o.qw[p]).multiply(o.ql[i]); o.pw[i].copy(REL[i]).multiplyScalar(o.scale).applyQuaternion(o.qw[p]).add(o.pw[p]); }
    // En alçak ayak yere basacak biçimde kalça yüksekliğini ayarla (ayak kayması/havada yürüme olmaz)
    let low = 1e9; for (const f of [B.footL, B.footR]) { low = Math.min(low, o.pw[f].y - 0.085 * o.scale); v1.set(0, -0.05, 0.13).multiplyScalar(o.scale).applyQuaternion(o.qw[f]).add(o.pw[f]); low = Math.min(low, v1.y - 0.012); } const oy = o.y - low + run * Math.abs(cs) * 0.05 * mv; for (let i = 0; i < NB; i++) { const p = o.pw[i]; p.x += o.x; p.y += oy; p.z += o.z; }
  }

  // --- Ragdoll: 14 noktalı Verlet simülasyonu -------------------------------------------------
  const RP = [B.thighL, B.thighR, B.armL, B.armR, B.neck, -1, B.foreL, B.foreR, B.handL, B.handR, B.shinL, B.shinR, B.footL, B.footR];
  const STICKS = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [2, 4], [3, 4], [0, 4], [1, 4], [4, 5], [2, 6], [3, 7], [6, 8], [7, 9], [0, 10], [1, 11], [10, 12], [11, 13]];
  const MINS = [[5, 2, 0.75], [5, 3, 0.75], [12, 0, 0.5], [13, 1, 0.5], [8, 2, 0.5], [9, 3, 0.5], [10, 11, 0.5], [12, 13, 0.3], [6, 1, 0.5], [7, 0, 0.5], [10, 4, 0.55], [11, 4, 0.55]];
  /** Ölüm anındaki duruştan fiziksel düşmeyi başlatır. imp: mermi itkisi, part: vurulan bölge. */
  function startRagdoll(o, imp, part) {
    const s = o.scale, r = { p: [], v: [], len: [], mins: [], rest: 0, near: [], dirs: {} };
    for (let i = 0; i < 14; i++) { const p = new V3(); if (RP[i] < 0) p.set(0, 0.2, 0.01).multiplyScalar(s).applyQuaternion(o.qw[B.head]).add(o.pw[B.head]); else p.copy(o.pw[RP[i]]); r.p.push(p); const up = i === 5 || i === 4 ? 1.5 : i === 2 || i === 3 ? 1.1 : i > 9 ? 0.35 : 0.8, k = part === 'head' && i === 5 ? 2.6 : part === 'legs' && i > 9 ? 2.2 : 1; r.v.push(new V3(o.vx * 0.9 + imp.x * up * k + U.rand(-0.25, 0.25), imp.y * up + U.rand(0, 0.35), o.vz * 0.9 + imp.z * up * k + U.rand(-0.25, 0.25))); }
    r.len = STICKS.map((q) => r.p[q[0]].distanceTo(r.p[q[1]])); r.mins = MINS.map((q) => bindDist(q[0], q[1]) * s * q[2]); r.near = P.boxes.filter((b) => b.active && b.y1 - b.y0 > 0.02 && Math.hypot(b.cx - o.x, b.cz - o.z) < b.rad + 4); o.rag = r;
    // Gövde kemikleri ragdoll'da tek parça döner; başlangıç farkları saklanır ki geçişte sıçrama olmasın.
    const f = torsoQ(r, new Q()).clone(); r.rel = [0, 1, 2, 3].map((i) => f.clone().invert().multiply(o.qw[i])); r.relP = [0, 1, 2, 3].map((i) => o.pw[i].clone().sub(v1.copy(r.p[0]).add(r.p[1]).multiplyScalar(0.5)).applyQuaternion(f.clone().invert())); r.jaw = o.ql[B.jaw].clone(); r.hands = [B.handL, B.handR, B.footL, B.footR].map((b) => o.ql[b].clone());
    r.last = {}; for (const [b, a, c] of LIMBS) r.last[b] = r.p[c].clone().sub(r.p[a]).normalize();
  }
  const bindP = (i) => (RP[i] < 0 ? new V3(0, 1.775, 0.01) : new V3(...BONES[RP[i]].j)), bindDist = (a, b) => bindP(a).distanceTo(bindP(b));
  const LIMBS = [[B.head, 4, 5], [B.armL, 2, 6], [B.foreL, 6, 8], [B.armR, 3, 7], [B.foreR, 7, 9], [B.thighL, 0, 10], [B.shinL, 10, 12], [B.thighR, 1, 11], [B.shinR, 11, 13]];
  const m4 = new THREE.Matrix4(), bx = new V3(), by = new V3(), bz = new V3();
  function torsoQ(r, out) { const p = r.p; bx.subVectors(p[0], p[1]).add(p[2]).sub(p[3]).normalize(); by.addVectors(p[2], p[3]).sub(p[0]).sub(p[1]).normalize(); bz.crossVectors(bx, by).normalize(); bx.crossVectors(by, bz); m4.makeBasis(bx, by, bz); return out.setFromRotationMatrix(m4); }

  /** Noktayı kutulardan dışarı iter. */
  function collide(p, v, boxes, rad) {
    for (const b of boxes) {
      if (p.y > b.y1 + rad || p.y < b.y0 - rad) continue; const rx = p.x - b.cx, rz = p.z - b.cz, lx = rx * b.c - rz * b.s, lz = rx * b.s + rz * b.c, ex = b.hx + rad - Math.abs(lx), ez = b.hz + rad - Math.abs(lz); if (ex <= 0 || ez <= 0) continue; const ey = b.y1 + rad - p.y;
      if (ey < ex && ey < ez && ey < 0.35) { p.y += ey; if (v.y < 0) v.y *= -0.1; v.x *= 0.75; v.z *= 0.75; } else if (ex < ez) { const s = lx < 0 ? -ex : ex; p.x += s * b.c; p.z -= s * b.s; v.x *= 0.4; v.z *= 0.4; } else { const s = lz < 0 ? -ez : ez; p.x += s * b.s; p.z += s * b.c; v.x *= 0.4; v.z *= 0.4; }
    }
    if (p.y < rad) { p.y = rad; if (v.y < 0) v.y *= -0.12; v.x *= 0.72; v.z *= 0.72; }
  }
  const old = Array.from({ length: 14 }, () => new V3());
  /** Ragdoll'u bir adım ilerletir ve kemik dönüşlerini çıkarır. */
  function stepRagdoll(o, dt) {
    const r = o.rag; if (r.rest > 0.7) return; const n = dt > 0.02 ? 2 : 1, h = Math.min(dt, 0.04) / n;
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 14; i++) { const p = r.p[i], v = r.v[i]; old[i].copy(p); v.y -= 11 * h; v.multiplyScalar(1 - 0.35 * h); p.addScaledVector(v, h); }
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < STICKS.length; i++) { const a = r.p[STICKS[i][0]], b = r.p[STICKS[i][1]]; v1.subVectors(b, a); const d = v1.length() || 1e-4; v1.multiplyScalar((d - r.len[i]) / d * 0.5); a.add(v1); b.sub(v1); }
        for (let i = 0; i < MINS.length; i++) { const a = r.p[MINS[i][0]], b = r.p[MINS[i][1]]; v1.subVectors(b, a); const d = v1.length() || 1e-4; if (d < r.mins[i]) { v1.multiplyScalar((d - r.mins[i]) / d * 0.5); a.add(v1); b.sub(v1); } }
      }
      let e = 0; for (let i = 0; i < 14; i++) { const p = r.p[i], v = r.v[i]; v.subVectors(p, old[i]).divideScalar(h); if (v.lengthSq() > 400) v.setLength(20); collide(p, v, r.near, (i === 5 ? 0.10 : i < 5 ? 0.09 : 0.05) * o.scale); e += v.lengthSq(); } if (e < 0.5) r.rest += h; else r.rest = 0;
    }
    const f = torsoQ(r, q1), hip = v2.copy(r.p[0]).add(r.p[1]).multiplyScalar(0.5);
    for (let i = 0; i < 4; i++) { o.qw[i].copy(f).multiply(r.rel[i]); o.pw[i].copy(r.relP[i]).applyQuaternion(f).add(hip); }
    for (const [b, a, c] of LIMBS) { v1.subVectors(r.p[c], r.p[a]).normalize(); q2.setFromUnitVectors(r.last[b], v1); o.qw[b].premultiply(q2).normalize(); r.last[b].copy(v1); o.pw[b].copy(r.p[a]); }
    o.pw[B.head].copy(REL[B.head]).multiplyScalar(o.scale).applyQuaternion(o.qw[B.neck]).add(o.pw[B.neck]);
    const child = (b, q) => { const p = BONES[b].parent; o.qw[b].copy(o.qw[p]).multiply(q); o.pw[b].copy(REL[b]).multiplyScalar(o.scale).applyQuaternion(o.qw[p]).add(o.pw[p]); }; child(B.jaw, r.jaw); child(B.handL, r.hands[0]); child(B.handR, r.hands[1]); child(B.footL, r.hands[2]); child(B.footR, r.hands[3]); o.x = hip.x; o.z = hip.z;
  }

  /** Kemik matrislerini dokuya yazar. */
  function pack(o) {
    let k = o.row * NB * 12; const sink = o.sink || 0;
    for (let i = 0; i < NB; i++) { const q = o.qw[i], p = o.pw[i], j = BONES[i].j, s = (o.hide >> i) & 1 ? 0.0001 : o.scale, x = q.x, y = q.y, z = q.z, w = q.w; const a = (1 - 2 * (y * y + z * z)) * s, b = 2 * (x * y - w * z) * s, c = 2 * (x * z + w * y) * s, d = 2 * (x * y + w * z) * s, e = (1 - 2 * (x * x + z * z)) * s, f = 2 * (y * z - w * x) * s, g = 2 * (x * z - w * y) * s, h = 2 * (y * z + w * x) * s, l = (1 - 2 * (x * x + y * y)) * s;
      boneData[k++] = a; boneData[k++] = b; boneData[k++] = c; boneData[k++] = p.x - (a * j[0] + b * j[1] + c * j[2]); boneData[k++] = d; boneData[k++] = e; boneData[k++] = f; boneData[k++] = p.y - sink - (d * j[0] + e * j[1] + f * j[2]); boneData[k++] = g; boneData[k++] = h; boneData[k++] = l; boneData[k++] = p.z - (g * j[0] + h * j[1] + l * j[2]); }
  }

  const flow = { x: 0, z: 0 };
  /**
   * Bir zombinin karar ve hareketi. pl: oyuncu {x,y,z,alive}.
   * Duvar savunmasında oyuncu yukarıdayken (h sonsuz sayılır) zombi onu değil akış alanını, yani kampı izler.
   */
  function think(o, dt, pl, time) {
    const dx = pl.x - o.x, dz = pl.z - o.z, d = Math.hypot(dx, dz) || 1e-3; o.lean.addScaledVector(o.leanV, dt); o.leanV.addScaledVector(o.lean, -130 * dt).multiplyScalar(Math.exp(-11 * dt)); o.flash = Math.max(0, o.flash - dt * 5);
    if (o.burn > 0) { o.burn -= dt; o.gore = Math.min(1, o.gore + dt * 0.25); if (Math.random() < dt * 16) SS.fx.spawn({ type: 3, x: o.x + U.rand(-0.2, 0.2), y: o.y + U.rand(0.5, 1.5) * o.scale, z: o.z + U.rand(-0.2, 0.2), vy: 1.4, size: 0.24, grow: -0.1, life: 0.4, c: [2, 1.8, 1.6] }); damage(o, 38 * dt, 'body', v3.set(0, 0, 0), true); if (o.dead) return; }
    if (o.state === 'idle') { o.cur = U.damp(o.cur, 0, 4, dt); o.think -= dt; if (o.think <= 0) { o.think = 0.35; const see = pl.flashlight ? 15 : 9, fx = Math.sin(o.yaw), fz = Math.cos(o.yaw); if (pl.alive && (d < 3.2 || (d < see && (dx * fx + dz * fz) / d > -0.1 && P.sight(o.x, o.y + 1.5, o.z, pl.x, pl.y + 1.4, pl.z)))) wake(o, true); } growl(o, dt, 0.5); return; }
    if (o.climb) { SS.wall.climb(o, dt); growl(o, dt, 1.5); return; }
    growl(o, dt, 1); let tx = 0, tz = 0, want = o.speed; const reach = o.t.reach + 0.25, dy = Math.abs(pl.y - o.y), siege = tuning.siege, block = siege ? SS.wall : SS.barricades, h = siege && dy > 1.5 ? 1e3 : d;
    if (o.stagger > 0) { o.stagger -= dt; want = 0; }
    o.rest = Math.max(0, (o.rest || 0) - dt); if (o.atk <= 0) o.foe = null; const foe = siege ? SS.fighters.near(o, reach) : null; if (foe) want = Math.min(want, 0.3);
    if (o.atk > 0) {
      const at = 1 - o.atk / 0.75; o.atk -= dt; want = o.type === 'runner' ? 1.8 : o.type === 'brute' ? 1.6 : 0.4; if (!o.atkDone && at > 0.45) { o.atkDone = true; if (o.foe) { SS.fighters.hurt(o.foe, o, reach + 0.45); o.foe = null; } else if (o.prey) { o.prey = false; SS.events.emit('devour', o); } else if (o.wall) block.damage(o.wall, o.type, o); else if (d < reach + 0.45 && dy < 1.9 && pl.alive && !(siege && SS.wall.between(o, pl))) { SS.player.hurt(o.t.dmg, o.x, o.z); if (o.type === 'brute') SS.player.knock(dx / d * 8, dz / d * 8); } }
    } else if (d < reach && dy < 1.9 && pl.alive && o.stagger <= 0 && o.rest <= 0 && (attacking < tuning.attackers || o.type === 'brute') && !(siege && SS.wall.between(o, pl))) { attacking++; o.wall = null; o.prey = false; o.rest = U.rand(1.0, 1.5); o.atk = 0.75; o.atkDone = false; SS.audio.at('attack', { x: o.x, y: o.y + 1.5, z: o.z }, 0.7, o.type === 'brute' ? 0.6 : U.rand(0.85, 1.2)); }
    else if (foe && o.stagger <= 0 && o.rest <= 0) { o.foe = foe; o.wall = null; o.prey = false; o.rest = U.rand(1.0, 1.6); o.atk = 0.75; o.atkDone = false; SS.audio.at('attack', { x: o.x, y: o.y + 1.5, z: o.z }, 0.7, U.rand(0.8, 1.15)); }
    if (o.type === 'brute') { o.charge -= dt; if (o.charge < -7 && d > 5 && d < 18 && o.direct) { o.charge = 2.4; SS.audio.at('roar', { x: o.x, y: 1.8, z: o.z }, 1.1, 0.7); } if (o.charge > 0) want = 6.6; }
    o.think -= dt; if (o.think <= 0) { o.think = U.rand(0.2, 0.35); o.direct = h < 14 && P.navLine(o.x, o.z, pl.x, pl.z); const q = siege && o.z > SS.wall.Z + 0.3 ? SS.fighters.near(o, Math.min(7, h)) : null; o.hunt = q && P.navLine(o.x, o.z, q.x, q.z) ? q : null; /* içeri giren zombi yakınındaki savaşçıya yönelir */ }
    if (siege && !o.direct && o.stagger <= 0 && P.flowDist(o.x, o.z) < 1) { want = 0; if (!o.camp) { o.camp = true; o.rest = 3; } /* ilk saldırıdan önce oyuncuya yetişecek zaman */ if (o.atk <= 0 && o.rest <= 0) { o.prey = true; o.wall = null; o.atk = 0.75; o.atkDone = false; o.rest = U.rand(5, 8); } }
    if (h < 1.0 * o.scale) want = 0; if (o.hunt && !foe) { const ex = o.hunt.x - o.x, ez = o.hunt.z - o.z, e = Math.hypot(ex, ez) || 1; tx = ex / e; tz = ez / e; } else if (o.direct || h < 1.6) { tx = dx / d; tz = dz / d; } else if (P.flowDir(o.x, o.z, flow)) { tx = flow.x; tz = flow.z; } else want = 0;
    if (!pl.alive && h < 1.6) want = 0;
    for (const q of list) { if (q === o || q.dead) continue; const ex = o.x - q.x, ez = o.z - q.z, e2 = ex * ex + ez * ez, rr = 0.42 * (o.scale + q.scale); if (e2 < rr * rr && e2 > 1e-5) { const e = Math.sqrt(e2), f = (rr - e) / rr * 2.2; tx += ex / e * f; tz += ez / e * f; } }
    const tl = Math.hypot(tx, tz) || 1, k = o.type === 'runner' ? 7 : 4; o.vx = U.damp(o.vx, tx / tl * want, k, dt); o.vz = U.damp(o.vz, tz / tl * want, k, dt);
    const nx = o.x + o.vx * dt, nz = o.z + o.vz * dt, inB = P.isBlocked(o.x, o.z), wr = 0.3 * o.scale, inW = block.at(o.x, o.z, wr, o.y), wall = inW ? null : block.at(nx, nz, wr, o.y), stop = (x, z) => !inW && block.at(x, z, wr, o.y); let moved = 0; if ((inB || !P.isBlocked(nx, nz)) && !wall) { o.x = nx; o.z = nz; moved = 1; } else if (!P.isBlocked(nx, o.z) && !stop(nx, o.z)) { o.x = nx; moved = 1; } else if (!P.isBlocked(o.x, nz) && !stop(o.x, nz)) { o.z = nz; moved = 1; } else { o.vx *= 0.5; o.vz *= 0.5; }
    if (wall && o.atk <= 0 && o.rest <= 0 && o.stagger <= 0 && !(siege && SS.wall.tryClimb(o, wall))) { o.wall = wall; o.prey = false; o.rest = U.rand(1.0, 1.5); o.atk = 0.75; o.atkDone = false; SS.audio.at('attack', { x: o.x, y: o.y + 1.5, z: o.z }, 0.5, U.rand(0.8, 1.1)); } // yolunu kesen barikata vurur
    o.cur = moved ? Math.hypot(o.vx, o.vz) : 0; o.stuck = want > 0.5 && o.cur < 0.15 && h > 3 ? o.stuck + dt : 0; const face = foe && h > 1.5 ? Math.atan2(foe.x - o.x, foe.z - o.z) : h < 2.5 ? Math.atan2(dx, dz) : wall ? Math.atan2(0, 1) : Math.atan2(o.vx, o.vz); if (o.cur > 0.2 || foe || h < 2.5 || (siege && wall)) o.yaw += U.wrapAngle(face - o.yaw) * Math.min(1, dt * (o.type === 'runner' ? 9 : 5));
    o.y = U.damp(o.y, P.floorAt(o.x, o.z, 0.1, o.y + 0.1, 0.3), 14, dt); const before = o.phase; o.phase += dt * o.cur / o.scale * U.lerp(3.3, 2.0, U.smooth(1.5, 4.5, o.cur)); if (d < 14 && Math.floor(before / Math.PI) !== Math.floor(o.phase / Math.PI)) SS.audio.at(o.type === 'brute' ? 'stomp' : 'zstep', { x: o.x, y: 0.1, z: o.z }, o.type === 'brute' ? 0.9 : 0.28, U.rand(0.85, 1.15));
  }
  /** Ara sıra hırlama. */
  function growl(o, dt, k) { o.growl -= dt * k; if (o.growl <= 0) { o.growl = U.rand(3, 9); SS.audio.at(o.type === 'runner' && Math.random() < 0.6 ? 'scream' : 'growl', { x: o.x, y: o.y + 1.5, z: o.z }, o.type === 'brute' ? 1 : 0.62, o.type === 'brute' ? 0.55 : U.rand(0.8, 1.25)); } }

  /** Zombiyi uyandırır; spread ise yakındakileri de. */
  function wake(o, spread) { if (o.dead || o.state !== 'idle') return; o.state = 'chase'; o.growl = Math.min(o.growl, 0.15); if (spread) for (const q of list) if (q !== o && !q.dead && q.state === 'idle' && Math.hypot(q.x - o.x, q.z - o.z) < 7) wake(q, false); }
  /** Gürültü duyan uyuyan zombiler uyanır. */
  function noise(x, z, r) { for (const o of list) if (o.state === 'idle' && !o.dead && Math.hypot(o.x - x, o.z - z) < r) wake(o, false); }

  /**
   * Hasar uygular. @param {string} part head|body|arms|legs @param {THREE.Vector3} imp itki
   * @returns {boolean} bu vuruşla öldü mü
   */
  function damage(o, dmg, part, imp, quiet) {
    if (o.dead) return false; o.hp -= dmg; if (!quiet) { o.gore = Math.min(1, o.gore + 0.10 + dmg / o.maxHp * 0.3); wake(o, true); const f = o.type === 'brute' ? 0.15 : 1, l = Math.min(1.4, dmg / 55) * f, c = Math.cos(o.yaw), s = Math.sin(o.yaw); o.leanV.x += (imp.x * s + imp.z * c) * 4.2 * l; o.leanV.z -= (imp.x * c - imp.z * s) * 4 * l; o.leanV.y += U.rand(-3, 3) * l; if (dmg > 32 && o.type !== 'brute') { o.stagger = Math.max(o.stagger, 0.32); o.atk = 0; o.vx += imp.x * 0.35; o.vz += imp.z * 0.35; } }
    if (o.hp > 0) return false; o.dead = true; o.state = 'dead'; o.deadT = 0; startRagdoll(o, imp, part); SS.audio.at('death', { x: o.x, y: o.y + 1.2, z: o.z }, 0.7, o.type === 'brute' ? 0.6 : U.rand(0.85, 1.2)); SS.events.emit('kill', o, part); return true;
  }
  /** Kopan uzuv: kemik ve altındakiler gizlenir. */
  function sever(o, bone) { for (let i = 0; i < NB; i++) { let b = i; while (b >= 0) { if (b === bone) { o.hide |= 1 << i; break; } b = BONES[b].parent; } } const p = o.pw[bone]; SS.fx.blood(p.x, p.y, p.z, 0, 0.6, 0, 3); SS.audio.at('gore', p, 0.8); }

  /** Işın–kapsül kesişimi (yaklaşık, en yakın nokta yöntemi). @returns {number} t veya -1 */
  function rayCap(o, d, a, b, r) {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = o.x - a.x, wy = o.y - a.y, wz = o.z - a.z, A = ux * ux + uy * uy + uz * uz, b1 = ux * d.x + uy * d.y + uz * d.z, D = ux * wx + uy * wy + uz * wz, E = d.x * wx + d.y * wy + d.z * wz, den = A - b1 * b1; let s = den > 1e-7 ? (D - b1 * E) / den : 0; s = U.clamp(s, 0, 1); const t = s * b1 - E; if (t < 0) return -1;
    const px = wx + d.x * t - ux * s, py = wy + d.y * t - uy * s, pz = wz + d.z * t - uz * s, q = px * px + py * py + pz * pz; return q > r * r ? -1 : t - Math.sqrt(r * r - q);
  }
  const hv = new V3(), CAPS = [[B.pelvis, B.neck, 0.19, 'body'], [B.thighL, B.shinL, 0.095, 'legs'], [B.shinL, B.footL, 0.075, 'legs'], [B.thighR, B.shinR, 0.095, 'legs'], [B.shinR, B.footR, 0.075, 'legs'], [B.armL, B.foreL, 0.07, 'arms'], [B.foreL, B.handL, 0.065, 'arms'], [B.armR, B.foreR, 0.07, 'arms'], [B.foreR, B.handR, 0.065, 'arms']];
  /** Merminin vurduğu canlı zombileri uzaklığa göre sıralı döndürür. @returns {{o,t,part,bone}[]} */
  function raycast(org, dir, max) {
    const res = [];
    for (const o of list) {
      if (o.dead) continue; const c = o.pw[B.spine], wx = c.x - org.x, wy = c.y - org.y, wz = c.z - org.z, tc = wx * dir.x + wy * dir.y + wz * dir.z; if (tc < -1.5 || tc > max + 1.5) continue; if (wx * wx + wy * wy + wz * wz - tc * tc > 1.7 * o.scale * o.scale) continue;
      let best = max, part = null, bone = 0; hv.set(0, 0.09, 0.015).multiplyScalar(o.scale).applyQuaternion(o.qw[B.head]).add(o.pw[B.head]); const th = rayCap(org, dir, hv, v1.copy(hv).addScaledVector(Y, 0.01), 0.128 * o.scale); if (th >= 0 && th < best) { best = th; part = 'head'; bone = B.head; }
      for (const q of CAPS) { const t = rayCap(org, dir, o.pw[q[0]], o.pw[q[1]], q[2] * o.scale); if (t >= 0 && t < best - (part === 'head' ? 0.12 : 0)) { best = t; part = q[3]; bone = q[0]; } } if (part) res.push({ o, t: best, part, bone });
    }
    return res.sort((a, b) => a.t - b.t);
  }

  function removeOldest() { let i = -1, t = -1; list.forEach((z, k) => { if (z.dead && z.deadT > t) { t = z.deadT; i = k; } }); if (i >= 0) list.splice(i, 1); }

  /** Tüm zombileri ilerletir ve çizim tamponlarını doldurur. */
  function update(dt, time, pl, simulate) {
    const cam = G.camera.position, cd = v2.set(0, 0, -1).applyQuaternion(G.camera.quaternion), cdx = cd.x, cdz = cd.z; let corpses = 0; attacking = 0; for (const o of list) if (!o.dead && o.atk > 0 && !o.wall && !o.prey && !o.foe) attacking++;
    if (simulate) for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i]; if (!o.dead) { think(o, dt, pl, time); if (!o.dead) { const far = Math.hypot(o.x - cam.x, o.z - cam.z); if (far < 34 || ((i + ((time * 60) | 0)) & 1)) pose(o, time); } }
      else { o.deadT += dt; corpses++; o.flash = 0; o.vis = o.rag.rest; stepRagdoll(o, dt); if (o.deadT > 45 || o.sink > 0 || (corpses > 13 && o.deadT > 4)) { o.sink = (o.sink || 0) + dt * 0.25; if (o.sink > 0.6) { list.splice(i, 1); continue; } } }
    }
    for (const l of mains) for (const g of l) g.instanceCount = 0; for (const g of shadows) if (g) g.instanceCount = 0; for (const g of mirrors) if (g) g.instanceCount = 0;
    const put = (g, o) => { const n = g.instanceCount++; g.attributes.iA.setXYZW(n, o.row, o.tint[0], o.tint[1], o.tint[2]); g.attributes.iB.setXYZW(n, o.gore, o.seed, o.dead ? 0 : 1, o.burn > 0 ? 0.35 : 0); g.attributes.iA.needsUpdate = g.attributes.iB.needsUpdate = true; };
    // Görünenleri yakından uzağa sırala; ayrıntılı modeller kotalıdır, böylece kalabalıkta üçgen sayısı patlamaz.
    seen.length = 0;
    for (const o of list) { pack(o); const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz); if (d > 4 && (dx * cdx + dz * cdz) / d < 0.15) continue; o.camD = d; seen.push(o); }
    seen.sort((a, b) => a.camD - b.camD);
    for (let i = 0; i < seen.length; i++) { const o = seen[i], d = o.camD; put(mains[o.look][d < 4.5 && i < 3 ? 0 : d < 13 && i < 11 ? 1 : 2], o); if (shadows[o.look] && d < 20) put(shadows[o.look], o); if (mirrors[o.look] && d < 30) put(mirrors[o.look], o); } boneTex.needsUpdate = true;
  }

  const alive = () => { let n = 0; for (const o of list) if (!o.dead) n++; return n; };
  SS.zombies = { TYPES, tuning, list, init, spawn, update, damage, raycast, noise, wake, sever, alive, clear() { list.length = 0; }, /** Aynı iskeleti kullanan savaşçılar için: kemik matrisini dokuya yazma, eklem farkları, ilk boş satır. */ rig: { pack, REL, ROW: MAX, ROWS: GUESTS } };
})(window.SS);
