/**
 * fighterPose.js — Kurtulan savaşçıların prosedürel animasyonu.
 * Sıra: bacaklar ve gövde → silahın omuza oturduğu yer → iki kolun silaha uzanması (ters kinematik) → baş.
 * Eller önceden çizilmiş bir harekete değil silahın o anki yerine göre hesaplanır; tepme, nefes, dönüş ve
 * şarjör değiştirme sırasında bu yüzden silahtan kopmaz.
 * Açılar: yaw 0 = +z'ye bakış; pitch yukarı doğru artı. Silah uzayında namlu -z'dedir (bkz. weaponModels.js).
 */
(function (SS) {
  'use strict';
  const M = SS.zombieModel, B = M.B, BONES = M.BONES, NB = BONES.length, U = SS.U, V3 = THREE.Vector3, Q = THREE.Quaternion, A = Math.SQRT1_2, REL = SS.zombies.rig.REL;
  const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), UPPER = 0.27, FORE = 0.25;

  /**
   * Silahı tutuş noktaları (silah uzayı). butt: dipçiğin omuza değen ucu, grip: kabza, left: sol elin yeri, mag: şarjör.
   * Değerler weaponModels.js'teki HANDS ile aynı parçalara denk gelir.
   */
  const HOLD = {
    smg: { butt: [0, -0.020, 0.300], grip: [0, -0.077, 0.080], left: [0, -0.030, -0.180], mag: [0, -0.150, -0.060] },
    rifle: { butt: [0, -0.030, 0.330], grip: [0, -0.088, 0.087], left: [0, -0.030, -0.200], mag: [0, -0.130, -0.065] },
    sniper: { butt: [0, -0.060, 0.388], grip: [0, -0.070, 0.135], left: [0, -0.040, -0.150], mag: [0, -0.070, -0.030] },
    mgun: { grip: [0.076, -0.002, 0.262], left: [-0.076, -0.002, 0.262] }
  };
  /** Bağlama duruşundaki kol eksenleri: d parmak yönü, n avuç yönü, h dirsek ekseni (sol: 1, sağ: -1). */
  const HAND = { 1: { d: new V3(A, -A, 0), n: new V3(-A, -A, 0), h: new V3(-A, -A, 0) }, '-1': { d: new V3(-A, -A, 0), n: new V3(A, -A, 0), h: new V3(-A, A, 0) } };
  const DOWN = { 1: new Q().setFromAxisAngle(Z, -Math.PI / 4), '-1': new Q().setFromAxisAngle(Z, Math.PI / 4) };

  const m1 = new THREE.Matrix4(), c3 = new V3(), y3 = new V3(), q1 = new Q(), q2 = new Q(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), v1 = new V3(), v2 = new V3(), v3 = new V3(), dir = new V3(), perp = new V3(), elbow = new V3(), hinge = new V3(), palm = new V3(), fing = new V3(), wrist = new V3(), pole = new V3(), tgt = new V3(), belt = new V3();
  /** İki yönden (birincil x, yaklaşık y) dönüş kurar. */
  function basis(x, y, out) { c3.crossVectors(x, y).normalize(); y3.crossVectors(c3, x); m1.makeBasis(x, y3, c3); return out.setFromRotationMatrix(m1); }
  const INV = {}; for (const s of [1, -1]) INV[s] = { arm: basis(HAND[s].d, HAND[s].h, new Q()).clone().invert(), hand: basis(HAND[s].d, HAND[s].n, new Q()).clone().invert() };

  /** Animasyonda kullanılan alanları hazırlar. */
  function prepare(f) { f.ql = BONES.map(() => new Q()); f.qw = BONES.map(() => new Q()); f.pw = BONES.map(() => new V3()); f.gun = { p: new V3(), q: new Q() }; f.mag = { off: new V3(), on: true }; f.neck = new Q(); f.headQ = new Q(); return f; }
  const setX = (f, b, a) => f.ql[b].setFromAxisAngle(X, a);

  /** Alt kemiklerin dünya konumunu üstünden türetir. */
  function chain(f, from, to) { for (let i = from; i <= to; i++) { const p = BONES[i].parent; if (i === B.neck) f.qw[i].copy(f.neck); else if (i === B.head) f.qw[i].copy(f.headQ); else f.qw[i].copy(f.qw[p]).multiply(f.ql[i]); f.pw[i].copy(REL[i]).multiplyScalar(f.scale).applyQuaternion(f.qw[p]).add(f.pw[p]); } }

  /**
   * Kolu hedefe uzatır (kosinüs teoremi). side: 1 sol, -1 sağ. wristP: bilek, d: parmak yönü, n: avuç yönü, poleV: dirseğin bakacağı yön.
   */
  function reach(f, side, wristP, d, n, poleV) {
    const a = side > 0 ? B.armL : B.armR, S = f.pw[a], l1 = UPPER * f.scale, l2 = FORE * f.scale; dir.subVectors(wristP, S); const len = U.clamp(dir.length(), 0.09, l1 + l2 - 0.004); dir.normalize();
    perp.copy(poleV).addScaledVector(dir, -poleV.dot(dir)).normalize(); const c = U.clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1), s = Math.sqrt(1 - c * c); elbow.copy(S).addScaledVector(dir, l1 * c).addScaledVector(perp, l1 * s); hinge.crossVectors(perp, dir).normalize();
    v1.subVectors(elbow, S).normalize(); basis(v1, hinge, q1); f.qw[a].copy(q1).multiply(INV[side].arm); v2.copy(S).addScaledVector(dir, len); v1.subVectors(v2, elbow).normalize(); basis(v1, hinge, q1); f.qw[a + 1].copy(q1).multiply(INV[side].arm); f.pw[a + 1].copy(elbow); f.pw[a + 2].copy(v2); basis(d, n, q1); f.qw[a + 2].copy(q1).multiply(INV[side].hand);
  }
  /** Silah uzayındaki noktayı dünyaya çevirir. */
  const gunPoint = (f, p, out) => out.set(p[0], p[1], p[2]).applyQuaternion(f.gun.q).add(f.gun.p), gunDir = (f, x, y, z, out) => out.set(x, y, z).normalize().applyQuaternion(f.gun.q);

  /** Bacakların duruşu: yürüyüş, nişan duruşu, makineli tüfekte hafif çökük duruş, yerde yatış. */
  function legs(f, idle) {
    const run = U.smooth(2.0, 4.0, f.cur), mv = U.clamp(f.cur / 1.1, 0, 1), sn = Math.sin(f.phase), cs = Math.cos(f.phase), amp = U.lerp(0.40, 0.78, run) * mv, st = (1 - mv) * (1 - f.fall), gun = f.manning * st, dip = f.kick * 0.02;
    for (const side of [1, -1]) {
      const l = side > 0, s = l ? sn : -sn, c = l ? cs : -cs, t = l ? B.thighL : B.thighR, fwd = l ? -0.36 : 0.20, bend = l ? 0.34 : 0.24; q1.setFromAxisAngle(X, -s * amp - run * 0.22 + st * (fwd * (0.45 + 0.55 * f.ready) - gun * 0.30 - dip) + (l ? -0.55 : -0.12) * f.fall); q2.setFromAxisAngle(Z, side * (0.055 + 0.075 * f.ready * st + 0.08 * gun + 0.10 * f.fall)); f.ql[t].copy(q1).multiply(q2);
      setX(f, t + 1, 0.06 + Math.max(0, c) * U.lerp(0.70, 1.45, run) * mv + run * 0.12 + st * (bend * (0.4 + 0.6 * f.ready) + gun * 0.52 + dip * 2) + (l ? 1.05 : 0.18) * f.fall); q1.setFromAxisAngle(X, -0.04 + s * 0.2 * mv - st * (l ? 0.02 : 0.30) * (0.4 + 0.6 * f.ready) - gun * 0.22 + 0.35 * f.fall); q2.setFromAxisAngle(Y, side * 0.16 * st); f.ql[t + 2].copy(q2).multiply(q1);
    }
    q1.setFromAxisAngle(Z, cs * 0.04 * mv + idle * 0.012 * st); f.ql[B.pelvis].copy(q1); return { run, mv, sn };
  }

  /** En alçak noktayı zemine oturtur: ayakta tabanlar, yatarken sırt ve baş. */
  function ground(f) {
    const s = f.scale; let low = 1e9; for (const b of [B.footL, B.footR]) { low = Math.min(low, f.pw[b].y - 0.085 * s); v1.set(0, -0.05, 0.13).multiplyScalar(s).applyQuaternion(f.qw[b]).add(f.pw[b]); low = Math.min(low, v1.y - 0.012); }
    if (f.fall > 0.02) for (const [b, r] of [[B.pelvis, 0.115], [B.chest, 0.135], [B.head, 0.10], [B.shinL, 0.06]]) low = Math.min(low, f.pw[b].y - r * s); for (let i = 0; i < NB; i++) { const p = f.pw[i]; p.x += f.x; p.y += f.y - low; p.z += f.z; }
  }

  /** Şarjör değiştirirken sol elin yolu: kundak → şarjör → kemer → şarjör → kundak. k: 0..1 */
  function reload(f, h, k) {
    gunPoint(f, h.left, tgt); gunPoint(f, h.mag, v1); belt.set(0.15, 0.10, 0.13).multiplyScalar(f.scale).applyQuaternion(f.qw[B.pelvis]).add(f.pw[B.pelvis]); const a = U.smooth(0.04, 0.16, k), out = U.smooth(0.20, 0.38, k) * (1 - U.smooth(0.46, 0.66, k)), back = U.smooth(0.72, 0.92, k); v3.copy(v1); tgt.lerp(v1, a).lerp(belt, out); f.mag.off.copy(tgt).sub(v3); f.mag.on = !(k > 0.36 && k < 0.47); if (k < 0.18 || k > 0.68) f.mag.off.set(0, 0, 0); if (back > 0) { gunPoint(f, h.left, v2); tgt.lerp(v2, back); } return tgt;
  }

  /**
   * Bütün iskeleti hesaplar.
   * f: savaşçı (bkz. fighters.js). f.ready 0..1 silah omuzda mı, f.manning 0..1 makineli tüfeğin başında mı, f.fall 0..1 yere yığılma, f.slot: tüfek yuvası.
   */
  function pose(f, time) {
    const idle = Math.sin(time * 1.25 + f.seed * 9), breath = Math.sin(time * 1.9 + f.seed * 20), up = 1 - f.fall, rd = f.ready * up, mg = f.manning, W = legs(f, idle), twist = U.clamp(U.wrapAngle(f.aimYaw - f.yaw), -1.3, 1.3), blade = 0.52 * rd * (1 - mg), pitch = f.aimPitch * rd, lean = 0.03 + W.run * 0.20 + 0.13 * rd * (1 - mg) + 0.20 * mg + f.flinch * 0.25;
    // Gövde: dönüşü bel ve göğüs paylaşır; nişanda sol omuz öne gelir
    q1.setFromAxisAngle(Y, (twist - blade) * 0.4 - W.sn * 0.08 * W.mv); q2.setFromAxisAngle(X, (lean - pitch * 0.30) * up - 0.10 * f.fall); f.ql[B.spine].copy(q1).multiply(q2); q1.setFromAxisAngle(Y, (twist - blade) * 0.6 + W.sn * 0.05 * W.mv); q2.setFromAxisAngle(X, (lean * 0.6 - pitch * 0.32 + breath * 0.010 - f.kick * 0.035) * up); f.ql[B.chest].copy(q1).multiply(q2); setX(f, B.jaw, 0);
    // Yere yığılan kişi sırtüstü yatar
    q1.setFromAxisAngle(Y, f.yaw); q2.setFromAxisAngle(X, -1.46 * U.smooth(0, 1, f.fall)); f.qw[0].copy(q1).multiply(q2).multiply(f.ql[0]); f.pw[0].set(0, 0, 0);
    // Baş: bakış yönünde; nişanda dipçiğe yaslanır
    const ly = f.aimYaw + f.look * (1 - rd), lp = f.aimPitch * (0.35 + 0.65 * rd) + (1 - rd) * (-0.04 + idle * 0.02); if (f.fall < 0.5) { e1.set(-lp + 0.06 * rd, ly, 0.20 * rd * (1 - mg)); f.headQ.setFromEuler(e1); chain(f, 1, 2); f.neck.copy(f.qw[B.chest]).slerp(f.headQ, 0.5); if (rd > 0.01) { e1.set(0.55 * rd * (1 - mg), ly, 0.30 * rd * (1 - mg)); f.neck.slerp(q1.setFromEuler(e1), 0.8 * rd); } /* yanak dipçiğe iner */ } else { chain(f, 1, 2); q1.setFromAxisAngle(Y, 0.4 + 0.12 * idle); f.headQ.copy(f.qw[B.chest]).multiply(q1); f.neck.copy(f.qw[B.chest]); }
    for (const side of [1, -1]) { const a = side > 0 ? B.armL : B.armR; q1.setFromAxisAngle(X, 0.25); q2.setFromAxisAngle(Z, side * (0.10 + 0.55 * f.fall)); f.ql[a].copy(q1).multiply(q2).multiply(DOWN[side]); f.ql[a + 1].setFromAxisAngle(HAND[side].h, 0.35 + 0.5 * f.fall); f.ql[a + 2].setFromAxisAngle(HAND[side].h, 0.2); } chain(f, 3, NB - 1); ground(f);
    f.mag.on = true; f.mag.off.set(0, 0, 0); if (f.fall > 0.25) { dropped(f); if (f.state === 'down') clutch(f); return; }
    if (f.slot && mg > 0.5) { station(f); return; }
    const h = HOLD[f.gunId], k = f.reloadT > 0 ? 1 - f.reloadT / f.reloadD : 0, rl = k > 0 ? U.smooth(0, 0.12, k) * (1 - U.smooth(0.86, 1, k)) : 0;
    // Silah: dipçik sağ omuz çukurunda. Beklerken namlu aşağı ve sola iner (kimseye doğrultulmaz)
    const low = 1 - rd, gp = U.lerp(-0.78 + W.run * 0.30 + breath * 0.012, f.aimPitch, rd) + f.kick * 0.030 + rl * 0.24, gy = f.aimYaw + low * (0.62 + W.sn * 0.05 * W.mv); e1.set(gp, gy + Math.PI, rl * -0.42 + low * 0.12); f.gun.q.setFromEuler(e1); v1.set(0.074, 0.040 - low * 0.143, 0.100 + low * 0.038).multiplyScalar(f.scale).applyQuaternion(f.qw[B.chest]).add(f.pw[B.armR]); v2.set(h.butt[0], h.butt[1], h.butt[2] - f.kick * 0.022).applyQuaternion(f.gun.q); f.gun.p.subVectors(v1, v2);
    arms(f, h, rl > 0 || k > 0 ? reload(f, h, k) : gunPoint(f, h.left, tgt));
  }

  /** Omuzdaki silahta iki kol: sağ el kabzada, sol el verilen noktada (kundağın altında). */
  function arms(f, h, left) {
    const s = f.scale; gunDir(f, 0, -0.30, -0.95, fing); gunDir(f, -1, 0, 0, palm); v3.copy(fing); wrist.copy(gunPoint(f, h.grip, v1)).addScaledVector(fing, -0.066 * s).addScaledVector(palm, -0.030 * s); pole.set(0, -1, 0).addScaledVector(gunDir(f, 1, 0, 0, v2), 0.55); reach(f, -1, wrist, v3, palm, pole);
    gunDir(f, 0.62, 0.10, -0.78, fing); gunDir(f, 0, 1, 0, palm); v3.copy(fing); wrist.copy(left).addScaledVector(fing, -0.062 * s).addScaledVector(palm, -0.026 * s); pole.set(0, -1, 0).addScaledVector(gunDir(f, -1, 0, 0, v2), 0.35); reach(f, 1, wrist, v3, palm, pole);
  }
  /** Sabit makineli tüfek: silah yuvasındadır, iki el arka kabzalara gider. */
  function station(f) {
    const s = f.slot, h = HOLD.mgun; e1.set(s.pitch, s.yaw, 0); f.gun.q.setFromEuler(e1); f.gun.p.set(s.x, SS.wall.DECK + SS.mgun.PIVOT, s.z);
    for (const side of [-1, 1]) { gunDir(f, 0, 0.05, -1, fing); gunDir(f, side, 0, 0, palm); v3.copy(fing); wrist.copy(gunPoint(f, side > 0 ? h.left : h.grip, v1)).addScaledVector(fing, -0.066 * f.scale).addScaledVector(palm, -0.030 * f.scale); pole.set(0, -1, 0).addScaledVector(gunDir(f, -side, 0, 0, v2), 0.7); reach(f, side, wrist, v3, palm, pole); }
  }
  /** Yaralı: sağ eli karnındaki yaraya bastırır. */
  function clutch(f) { const c = f.qw[B.spine]; wrist.set(-0.07, 0.03, 0.165).multiplyScalar(f.scale).applyQuaternion(c).add(f.pw[B.spine]); v3.set(0.86, -0.3, 0).normalize().applyQuaternion(c); palm.set(0, 0, -1).applyQuaternion(c); pole.set(-1, -0.4, 0.2).applyQuaternion(c); reach(f, -1, wrist, v3, palm, pole); }
  /** Elden düşen silah yanında yerde yatar. */
  function dropped(f) { const a = f.yaw + 2.2; f.gun.p.set(f.x - Math.cos(f.yaw) * 0.62, f.y + 0.035, f.z + Math.sin(f.yaw) * 0.62); e1.set(0, a, Math.PI / 2 * 0.97); f.gun.q.setFromEuler(e1); }

  SS.fighterPose = { HOLD, prepare, pose, gunPoint };
})(window.SS);
