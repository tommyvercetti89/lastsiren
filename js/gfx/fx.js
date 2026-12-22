/**
 * fx.js — Görsel efektler: parçacıklar, kan/mermi izleri, mermi çizgileri, kovanlar,
 * yangınlar ve anlık ışıklar. Hepsi önceden ayrılmış havuzlarda döner; oyun sırasında
 * bellek ayrılmaz (çöp toplayıcı takılmalarını önler).
 */
(function (SS) {
  'use strict';
  const G = SS.gfx, U = SS.U, P = SS.physics, MAXP = 700, MAXD = 220, MAXC = 40, MAXT = 28;
  const parts = []; let pGeo, aA, aB, aC, dGeo, dP, dN, dC, dHead = 0, cMesh, casings = [], cHead = 0, tGeo, tPos, tCol, tracers = [];
  const flashes = [{ t: 0, d: 1, r: 0, c: [0, 0, 0], p: new THREE.Vector3() }, { t: 0, d: 1, r: 0, c: [0, 0, 0], p: new THREE.Vector3() }];
  const pools = []; // yerde yanan molotof alanları
  const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const T = { SMOKE: 0, BLOOD: 1, SPARK: 2, FIRE: 3, GLOW: 4, MUZZLE: 5 };

  /** Efekt mesh'lerini kurar. */
  function init() {
    const quad = (g) => { g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }, dyn = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
    pGeo = quad(new THREE.InstancedBufferGeometry()); aA = dyn(MAXP); aB = dyn(MAXP); aC = dyn(MAXP); pGeo.setAttribute('pA', aA); pGeo.setAttribute('pB', aB); pGeo.setAttribute('pC', aC); pGeo.instanceCount = 0;
    const pm = new THREE.Mesh(pGeo, G.material(SS.shaders.PART_VS, SS.shaders.PART_FS, blend)); pm.frustumCulled = false; pm.renderOrder = 100; G.scene.add(pm);
    dGeo = quad(new THREE.InstancedBufferGeometry()); dP = dyn(MAXD); dN = dyn(MAXD); dC = dyn(MAXD); dGeo.setAttribute('dP', dP); dGeo.setAttribute('dN', dN); dGeo.setAttribute('dC', dC); dGeo.instanceCount = 0;
    const dm = new THREE.Mesh(dGeo, G.material(SS.shaders.DECAL_VS, SS.shaders.DECAL_FS, blend)); dm.frustumCulled = false; dm.renderOrder = 60; dm.layers.set(1); G.scene.add(dm);
    const b = new SS.Builder(false); b.tube([0, -0.011, 0], [0, 0.011, 0], 0.0042, 0.0042, 6, { m: SS.textures.L.METAL, c: [0.95, 0.72, 0.32], cap: 1, k: 7 }); cMesh = new THREE.InstancedMesh(b.finish()[0].geo, G.uber('INSTANCED'), MAXC); cMesh.frustumCulled = false; cMesh.layers.set(1); G.scene.add(cMesh);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < MAXC; i++) { cMesh.setMatrixAt(i, zero); casings.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), w: new THREE.Vector3() }); }
    tGeo = new THREE.BufferGeometry(); tPos = new Float32Array(MAXT * 12); const ta = new THREE.BufferAttribute(tPos, 3); ta.setUsage(THREE.DynamicDrawUsage); tGeo.setAttribute('position', ta); tCol = new Float32Array(MAXT * 12); const tc = new THREE.BufferAttribute(tCol, 3); tc.setUsage(THREE.DynamicDrawUsage); tGeo.setAttribute('tint', tc); const ti = []; for (let i = 0; i < MAXT; i++) { const o = i * 4; ti.push(o, o + 1, o + 2, o, o + 2, o + 3); tracers.push({ t: 0, d: 0, v: 0, a: new THREE.Vector3(), b: new THREE.Vector3() }); } tGeo.setIndex(ti);
    const tm = new THREE.Mesh(tGeo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'in vec3 position, tint; out vec3 t; uniform mat4 viewMatrix, projectionMatrix; void main(){ t=tint; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: 'precision mediump float; in vec3 t; out vec4 c; void main(){ c=vec4(t,0.55); }' })); tm.frustumCulled = false; tm.renderOrder = 95; G.scene.add(tm);
  }

  /**
   * Parçacık üretir. o: {type, x,y,z, vx,vy,vz, size, grow, life, c:[r,g,b], a, grav, drag}
   */
  function spawn(o) { if (parts.length >= MAXP - 60) return; o.max = o.life; o.rot = Math.random() * 6.28; o.spin = U.rand(-1.5, 1.5); o.seed = Math.random(); o.vx = o.vx || 0; o.vy = o.vy || 0; o.vz = o.vz || 0; o.a = o.a === undefined ? 1 : o.a; parts.push(o); }

  /** Kan sıçraması; duvara/yere leke de bırakır. dir: merminin yönü. */
  function blood(x, y, z, dx, dy, dz, amount) {
    for (let i = 0; i < 5 * amount; i++) spawn({ type: T.BLOOD, x, y, z, vx: dx * U.rand(0.5, 4) + U.rand(-1.2, 1.2), vy: dy * 2 + U.rand(-0.4, 2.6), vz: dz * U.rand(0.5, 4) + U.rand(-1.2, 1.2), size: U.rand(0.02, 0.07), grow: 0.05, life: U.rand(0.3, 0.7), c: [0.26, 0.012, 0.008], grav: 9 });
    for (let i = 0; i < 2 * amount; i++) spawn({ type: T.SMOKE, x, y, z, vx: dx * U.rand(0.3, 1.6), vy: U.rand(0, 0.6), vz: dz * U.rand(0.3, 1.6), size: 0.1, grow: 0.75, life: U.rand(0.25, 0.45), c: [0.30, 0.016, 0.012], a: 0.55, drag: 3 });
    const h = P.raycast(x, y, z, dx, dy, dz, 3.2); if (h && Math.random() < 0.55) decal(x + dx * h.t, y + dy * h.t, z + dz * h.t, h.nx, h.ny, h.nz, U.rand(0.18, 0.45) * Math.min(1.5, amount), 1);
    if (Math.random() < 0.5 * amount) { const gx = x + dx * 0.6 + U.rand(-0.4, 0.4), gz = z + dz * 0.6 + U.rand(-0.4, 0.4); decal(gx, P.floorAt(gx, gz, 0, y, 0), gz, 0, 1, 0, U.rand(0.15, 0.4), 1); }
  }

  /** Yüzeye iz yapıştırır. type: 0 mermi deliği, 1 kan. */
  function decal(x, y, z, nx, ny, nz, size, type) { const i = dHead; dHead = (dHead + 1) % MAXD; dP.setXYZW(i, x, y, z, size); dN.setXYZW(i, nx, ny, nz, Math.random() * 6.28); dC.setXYZW(i, type, Math.random(), type ? 0.95 : 1, 0); dP.needsUpdate = dN.needsUpdate = dC.needsUpdate = true; dGeo.instanceCount = Math.min(MAXD, dGeo.instanceCount + 1); }

  /** Merminin duvara çarpması: toz, kıvılcım, delik. */
  function impact(x, y, z, nx, ny, nz, mat) {
    decal(x, y, z, nx, ny, nz, mat === 'metal' ? 0.035 : 0.055, 0); const metal = mat === 'metal', col = mat === 'wood' ? [0.32, 0.22, 0.13] : [0.42, 0.40, 0.37];
    for (let i = 0; i < (metal ? 7 : 3); i++) spawn({ type: T.SPARK, x, y, z, vx: nx * U.rand(1, 5) + U.rand(-2, 2), vy: ny * U.rand(1, 5) + U.rand(-1, 3), vz: nz * U.rand(1, 5) + U.rand(-2, 2), size: 0.022, grow: -0.02, life: U.rand(0.12, 0.4), c: [6, 3.2, 1.1], grav: 9 });
    if (!metal) for (let i = 0; i < 3; i++) spawn({ type: T.SMOKE, x, y, z, vx: nx * U.rand(0.4, 1.6), vy: ny + U.rand(0, 0.6), vz: nz * U.rand(0.4, 1.6), size: 0.06, grow: 0.6, life: U.rand(0.35, 0.8), c: col, a: 0.55, drag: 2.5 });
  }

  /** Anlık ışık. slot 0: namlu, slot 1: patlama. */
  function light(slot, x, y, z, c, r, dur) { const f = flashes[slot]; f.p.set(x, y, z); f.c = c; f.r = r; f.t = f.d = dur; }
  /** Mermi izi çizgisi. speed verilirse (m/sn) iz, boylu boyunca parlamak yerine hedefe doğru uçan kısa bir ışık olur. */
  function tracer(a, b, speed) { const t = tracers.reduce((m, q) => (q.t < m.t ? q : m), tracers[0]); t.a.copy(a); t.b.copy(b); t.v = speed || 0; t.t = t.d = speed ? a.distanceTo(b) / speed + 0.012 : 0.05; }
  /** Boş kovan fırlatır. */
  function casing(p, v) { const c = casings[cHead]; cHead = (cHead + 1) % MAXC; c.p.copy(p); c.v.copy(v); c.w.set(U.rand(-20, 20), U.rand(-20, 20), U.rand(-20, 20)); c.life = 6; c.rang = false; }

  /** Patlama görselleri (hasar combat tarafında uygulanır). */
  function explosion(x, y, z) {
    light(1, x, y + 0.8, z, [46, 22, 7.5], 20, 0.55);
    for (let i = 0; i < 26; i++) spawn({ type: T.FIRE, x: x + U.rand(-0.5, 0.5), y: y + U.rand(0, 0.8), z: z + U.rand(-0.5, 0.5), vx: U.rand(-5, 5), vy: U.rand(0, 6), vz: U.rand(-5, 5), size: U.rand(0.4, 0.9), grow: 1.8, life: U.rand(0.25, 0.65), c: [3.4, 3.0, 2.6], drag: 4 });
    for (let i = 0; i < 18; i++) spawn({ type: T.SMOKE, x, y: y + 0.5, z, vx: U.rand(-2.5, 2.5), vy: U.rand(0.6, 3.4), vz: U.rand(-2.5, 2.5), size: U.rand(0.5, 0.9), grow: 1.2, life: U.rand(1.4, 3.2), c: [0.07, 0.065, 0.06], a: 0.7, drag: 1.6 });
    for (let i = 0; i < 34; i++) spawn({ type: T.SPARK, x, y: y + 0.4, z, vx: U.rand(-11, 11), vy: U.rand(1, 12), vz: U.rand(-11, 11), size: 0.04, grow: -0.02, life: U.rand(0.4, 1.2), c: [7, 3.2, 0.9], grav: 9 });
  }
  /** Yerde yanan alan oluşturur (molotof). */
  function firePool(x, y, z, r, dur) { pools.push({ x, y, z, r, t: dur, acc: 0 }); light(1, x, y + 1, z, [24, 10, 2.6], 14, 0.4); }

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), ta0 = new THREE.Vector3(), tb0 = new THREE.Vector3(); let fireAcc = 0;
  /** Yakındaki sabit yangınlardan alev/duman/kor üretir. */
  function ambientFires(dt, cam) {
    fireAcc += dt; if (fireAcc < 0.045) return; fireAcc = 0;
    for (const f of SS.map.fires) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d > 38) continue; if (d > 18 && Math.random() < 0.5) continue;
      spawn({ type: T.FIRE, x: f.x + U.rand(-0.25, 0.25) * f.s, y: f.y, z: f.z + U.rand(-0.25, 0.25) * f.s, vx: 0.15, vy: U.rand(0.9, 1.9) * f.s, vz: 0.06, size: U.rand(0.2, 0.38) * f.s, grow: -0.12, life: U.rand(0.35, 0.75), c: [2.1, 1.9, 1.7] });
      if (Math.random() < 0.3) spawn({ type: T.SMOKE, x: f.x, y: f.y + 0.8 * f.s, z: f.z, vx: U.rand(0.1, 0.5), vy: U.rand(0.9, 1.5), vz: U.rand(-0.1, 0.3), size: 0.3 * f.s, grow: 0.5, life: U.rand(1.6, 3), c: [0.09, 0.085, 0.08], a: 0.4 });
      if (Math.random() < 0.18) spawn({ type: T.SPARK, x: f.x, y: f.y + 0.3, z: f.z, vx: U.rand(-0.5, 0.7), vy: U.rand(1.4, 3), vz: U.rand(-0.5, 0.5), size: 0.016, grow: 0, life: U.rand(0.7, 1.8), c: [5, 1.9, 0.4], grav: -0.4 });
    }
  }

  /** En yakın alev/siren için ikinci ışık yuvasını ayarlar. */
  function ambientLight(cam, time) {
    let best = null, bd = 26, bc = false; for (const f of SS.map.fires) { const d = Math.hypot(f.x - cam.x, f.z - cam.z); if (d < bd) { bd = d; best = f; bc = false; } } for (const b of SS.map.beacons) { const d = Math.hypot(b.x - cam.x, b.z - cam.z) * 0.8; if (d < bd) { bd = d; best = b; bc = true; } }
    const pl = G.shared.uPL.value[1], c = G.shared.uPLC.value[1], fade = U.smooth(26, 20, bd); if (!best) { pl.w = 0; return; }
    if (bc) { // Kırmızı-mavi yumuşak nabız (gölgelendiricideki çakar ampulleriyle aynı faz); sert yanıp sönme yok.
      const s = Math.sin(G.shared.uTime.value * 4.4), k = Math.pow(Math.abs(s), 1.5) * fade; pl.set(best.x, best.y + 0.3, best.z, 13); if (s > 0) c.setRGB(1.9 * k, 0.08 * k, 0.06 * k); else c.setRGB(0.09 * k, 0.32 * k, 2.2 * k); }
    else { const fl = 0.78 + 0.22 * Math.sin(time * 11 + Math.sin(time * 23) * 2) * Math.sin(time * 5.3); pl.set(best.x + Math.sin(time * 9) * 0.08, best.y + 0.7, best.z + Math.cos(time * 7) * 0.08, 9.5); c.setRGB(5.0 * fl * fade, 1.85 * fl * fade, 0.45 * fl * fade); }
  }

  /** Bütün efektleri ilerletir ve GPU tamponlarına yazar. */
  function update(dt, time) {
    const cam = G.camera.position; ambientFires(dt, cam); ambientLight(cam, time);
    for (let i = pools.length - 1; i >= 0; i--) {
      const p = pools[i]; p.t -= dt; if (p.t <= 0) { pools.splice(i, 1); continue; } p.acc += dt; const k = Math.min(1, p.t / 1.5);
      while (p.acc > 0.03) { p.acc -= 0.03; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * p.r * (0.5 + 0.5 * k); spawn({ type: T.FIRE, x: p.x + Math.cos(a) * r, y: p.y + 0.12, z: p.z + Math.sin(a) * r, vy: U.rand(0.8, 2.2), size: U.rand(0.25, 0.5) * k, grow: -0.2, life: U.rand(0.3, 0.7), c: [2.0, 1.8, 1.6] }); }
      if (flashes[1].t <= 0.1) light(1, p.x, p.y + 0.9, p.z, [15 * k * U.rand(0.75, 1), 5.6 * k, 1.3 * k], 12, 0.12);
    }
    for (let s = 0; s < 2; s++) { const f = flashes[s], i = s * 2, pl = G.shared.uPL.value[i], c = G.shared.uPLC.value[i]; f.t -= dt; if (f.t > 0) { const k = f.t / f.d; pl.set(f.p.x, f.p.y, f.p.z, f.r); c.setRGB(f.c[0] * k, f.c[1] * k, f.c[2] * k); } else pl.w = 0; }
    // Parçacıklar: ölenler sondakiyle değiştirilir (sıralama/kaydırma maliyeti yok)
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      if (p.grav) p.vy -= p.grav * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size = Math.max(0.002, p.size + p.grow * dt); p.rot += p.spin * dt;
      if (p.y < 0.02 && p.grav > 0) { if (p.type === T.BLOOD && Math.random() < 0.12) decal(p.x, 0.0, p.z, 0, 1, 0, U.rand(0.05, 0.14), 1); p.life = 0; }
    }
    let n = 0;
    for (let i = 0; i < parts.length && n < MAXP; i++) { const p = parts[i]; if (p.life <= 0) continue; const k = p.life / p.max, fade = p.type === T.SMOKE ? Math.min(1, (1 - k) * 6) * k : p.type === T.FIRE ? Math.min(1, (1 - k) * 7) * Math.min(1, k * 2) : Math.min(1, k * 2.5); aA.setXYZW(n, p.x, p.y, p.z, p.size); aB.setXYZW(n, p.c[0], p.c[1], p.c[2], p.a * fade); aC.setXYZW(n, p.type, p.rot, p.seed, 0); n++; }
    for (const g of glows) { if (n >= MAXP || !g.on) continue; if (Math.abs(g.x - cam.x) + Math.abs(g.z - cam.z) > 34) continue; const s = g.size * (0.88 + 0.12 * Math.sin(time * 3 + g.x)); aA.setXYZW(n, g.x, g.y, g.z, s); aB.setXYZW(n, g.c[0], g.c[1], g.c[2], 1); aC.setXYZW(n, T.GLOW, 0, 0, 0); n++; }
    pGeo.instanceCount = n; for (const a of [aA, aB, aC]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, n * 4)); a.needsUpdate = true; }
    updateCasings(dt); updateTracers(dt, cam);
  }

  /** Kovan fiziği: düş, sek, dur. */
  function updateCasings(dt) {
    let any = false;
    for (let i = 0; i < MAXC; i++) { const c = casings[i]; if (c.life <= 0) continue; any = true; c.life -= dt; if (c.life <= 0) m4.makeScale(0, 0, 0); else { c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.e.x += c.w.x * dt; c.e.y += c.w.y * dt; c.e.z += c.w.z * dt; const fl = P.floorAt(c.p.x, c.p.z, 0, c.p.y + 0.05, 0.02) + 0.006; if (c.p.y < fl) { c.p.y = fl; if (!c.rang) { c.rang = true; SS.audio.at('casing', c.p, 0.35); } c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; c.w.multiplyScalar(0.4); if (Math.abs(c.v.y) < 0.4) { c.v.set(0, 0, 0); c.w.set(0, 0, 0); c.e.x = Math.PI / 2; c.e.z = 0; } } m4.compose(c.p, q4.setFromEuler(c.e), one); } cMesh.setMatrixAt(i, m4); }
    if (any) cMesh.instanceMatrix.needsUpdate = true;
  }
  /** Çizgi renkleri: eski sabit iz her yerde aynı; uçan iz yağmurdan ayrılsın diye kor kızılı, kuyruğu söner. */
  const LINE = [1, 0.72, 0.32], HEAD = [6.5, 2.1, 0.5], TAIL = [0.5, 0.1, 0.02];
  /** Mermi çizgilerini kameraya dönük ince şeritler olarak yazar. */
  function updateTracers(dt, cam) {
    for (let i = 0; i < MAXT; i++) { const t = tracers[i], o = i * 12; if (t.t <= 0) { if (tPos[o] !== 0 || tPos[o + 1] !== 0) tPos.fill(0, o, o + 12); continue; } t.t -= dt; va.subVectors(t.b, t.a); vb.subVectors(cam, t.a); vc.crossVectors(va, vb).normalize().multiplyScalar(0.007); let a = t.a, b = t.b, wa = 1, wb = 1; const ca = t.v ? TAIL : LINE, cb = t.v ? HEAD : LINE; tCol.set([...ca, ...ca, ...cb, ...cb], o); if (t.v) { const l = va.length() || 1, s = (t.d - t.t) * t.v; a = ta0.copy(t.a).addScaledVector(va, Math.min(1, Math.max(0, s - 7) / l)); b = tb0.copy(t.a).addScaledVector(va, Math.min(1, (s + 1.5) / l)); wa = 1 + a.distanceTo(cam) * 0.10; wb = 1 + b.distanceTo(cam) * 0.16; } /* uzakta en az bir piksel kalsın */ tPos.set([a.x - vc.x * wa, a.y - vc.y * wa, a.z - vc.z * wa, a.x + vc.x * wa, a.y + vc.y * wa, a.z + vc.z * wa, b.x + vc.x * wb, b.y + vc.y * wb, b.z + vc.z * wb, b.x - vc.x * wb, b.y - vc.y * wb, b.z - vc.z * wb], o); }
    tGeo.attributes.position.needsUpdate = tGeo.attributes.tint.needsUpdate = true;
  }

  const glows = [];
  /** Kalıcı hale ekler (toplanabilir eşyalar için). @returns {object} on=false ile kapatılır. */
  function glow(x, y, z, size, c) { const g = { x, y, z, size, c, on: true }; glows.push(g); return g; }
  /** Yeni oyunda geçici efektleri temizler. */
  function reset() { parts.length = 0; pools.length = 0; glows.length = 0; dGeo.instanceCount = 0; dHead = 0; flashes.forEach((f) => { f.t = 0; }); casings.forEach((c) => { if (c.life > 0) c.life = 0.0001; }); }

  SS.fx = { T, init, spawn, blood, decal, impact, light, tracer, casing, explosion, firePool, pools, update, glow, glows, reset };
})(window.SS);
