/**
 * camp.js — "Duvar Savunması" modunun haritası: iki yanı toprak yamaç olan dar bir yol ve sonundaki sığınak.
 *
 *            ORMAN: zombiler buradan gelir (z ≈ -46)
 *        yamaç \\   yol + dar arazi   // yamaç        (dipte ~15 m, duvarın önünde ~25 m)
 *   ░░░░░░░░░░░[ duvar + yürüme yolu ]░░░░░░░░░░░   (z = 14: binanın kapısı)
 *   ░   dev depo binası: ocak, mutfak, çadırlar,  ░
 *   ░   ranzalar, ışığı yanan odalar (hall.js)    ░   (z = 46)
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L, P = SS.physics, R = SS.props, U = SS.U, rnd = U.rng(1907), DARK = [0.16, 0.16, 0.17];
  /** Eşya noktaları; biçimi map.js'teki kasaba noktalarıyla aynıdır. shelters: zombilerin içeride ulaşmaya çalıştığı hat. */
  const spots = {
    start: { x: 1.7, y: 2.4, z: 15.6, yaw: 0 }, counts: { ammo: 0, med: 3, molotov: 3, parts: 3 }, fuses: [], loot: [], weapons: [], ammo: [],
    med: [[-13.2, 28.6, 0], [-9.4, 28.4, 0], [9.2, 28.6, 0], [-16.6, 27.0, 0]], molotov: [[12.4, 18.6, 0], [-12.6, 18.4, 0], [11.2, 24.2, 0], [3.8, 19.2, 0]], parts: [[18.8, 18.8, 0], [-19.8, 18.6, 0], [12.4, 28.4, 0], [-4.6, 21.2, 0], [-10.6, 22.8, 0]],
    barrels: [[-6.6, 3.2, 0], [7.4, -1.6, 0], [-8.4, -6.5, 0], [9.0, 5.0, 0], [5.4, -13, 0], [-6.4, -17.5, 0]], ammoBoxes: [{ x: -11.1, z: 16.15 }, { x: 11.1, z: 16.15 }], shelters: []
  };
  for (let x = -20; x <= 20; x += 2.5) spots.shelters.push([x, 29.4]);

  /** Yolun iki yanındaki yamacın eteği (x): uzakta dar, duvarın önünde duvar kadar geniş. */
  const edge = (z) => U.lerp(7.6, 12.7, U.smooth(-42, 4, z));
  /** Yamacın yüksekliği. d: etekten dışarı uzaklık (m). */
  function rise(x, z) { const d = Math.abs(x) - edge(z); if (d <= 0) return 0; const h = d < 2.4 ? d * 0.9 : d < 7 ? 2.16 + (d - 2.4) * 0.5 : 4.46 + (d - 7) * 0.12; return h + (U.noise3(x * 0.33, z * 0.33, 3) - 0.5) * Math.min(1.5, h * 0.8); }

  /** Zemin: ıslak yol, çamurlu arazi, binanın kuru beton tabanı. */
  function ground(B) {
    const plane = (x0, z0, x1, z1, o) => { for (let x = x0; x < x1 - 0.01; x += 13) for (let z = z0; z < z1 - 0.01; z += 13) { const a = Math.min(x + 13, x1), b = Math.min(z + 13, z1); B.quad([x, 0, b], [a, 0, b], [a, 0, z], [x, 0, z], Object.assign({ uv: [x * o.s, -b * o.s, a * o.s, -z * o.s], ground: true }, o)); } };
    plane(-4.5, -75, 4.5, 13.6, { m: L.ASPHALT, s: 0.25, k: 1, c: [0.72, 0.72, 0.74] }); for (const s of [1, -1]) plane(s > 0 ? 4.5 : -70, -75, s > 0 ? 70 : -4.5, 13.6, { m: L.MUD, s: 0.22, k: 1, c: [0.8, 0.78, 0.66] }); plane(-23, 13.6, 23, 46, { m: L.CONCRETE, s: 0.25, c: [0.50, 0.45, 0.39], g: 0.7 });
    for (let z = -60; z < 11; z += 4.4) B.quad([-0.08, 0.006, z + 2.2], [0.08, 0.006, z + 2.2], [0.08, 0.006, z], [-0.08, 0.006, z], { m: L.ASPHALT, s: 0.25, k: 2, ground: true, g: 1.2 });
  }

  /** Yolu iki yandan kapatan toprak yamaçlar: zombiler yalnızca aradaki dar alandan gelebilir. */
  function banks(B) {
    const D = [0, 0.8, 1.7, 2.8, 4.4, 7, 11, 18, 40], dz = 3.2, o = { m: L.MUD, s: 0.3, c: [0.66, 0.62, 0.50], g: 0.7, ground: true };
    const at = (s, d, z) => { const x = s * (edge(z) + d); return [x, rise(x, z) - (d ? 0 : 0.05), z]; }, normal = (p) => { const e = 0.6; return [(rise(p[0] - e, p[2]) - rise(p[0] + e, p[2])) / (2 * e), 1, (rise(p[0], p[2] - e) - rise(p[0], p[2] + e)) / (2 * e)]; };
    for (const s of [1, -1]) for (let z = -60; z < 13.6; z += dz) {
      const z1 = Math.min(13.7, z + dz); for (let i = 0; i < D.length - 1; i++) { const q = [at(s, D[i], z1), at(s, D[i + 1], z1), at(s, D[i + 1], z), at(s, D[i], z)]; if (s < 0) q.reverse(); B.poly(q, q.map(normal), q.map((p) => [p[0] * o.s, p[2] * o.s + p[1] * 0.2]), o); }
      if (z < -51) continue; const c = (z + z1) / 2, e = edge(c); for (const [d, h] of [[0.75, 1.2], [2.6, 2.7]]) P.add(s * (e + d + 14), c, 14, (z1 - z) / 2 + 0.05, 0, h, 0, { mat: 'stone', noShadow: true, noRoof: true });
    }
  }

  /** Çam ağacı: gövde + aşağı sarkan sivri dal katları. y: kökünün yüksekliği. */
  function pine(B, x, z, h, y) {
    B.push(x, y || 0, z, rnd() * 6.28); const t = 0.75 + rnd() * 0.5, g = [0.30 * t, 0.42 * t, 0.29 * t], n = 7; B.tube([0, -0.1, 0], [0, h * 0.94, 0], 0.09 + h * 0.012, 0.02, 5, { m: L.BARK, c: [0.42, 0.36, 0.31], s: 0.6 });
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1), y = h * (0.2 + 0.74 * f), r = h * 0.23 * (1 - f * 0.86) * (0.85 + rnd() * 0.3), c = 7 - (k > 4 ? 2 : 0), a0 = rnd() * 6.28;
      for (let i = 0; i < c; i++) { const a = a0 + i / c * 6.283 + rnd() * 0.3, q = r * (0.8 + rnd() * 0.4), ca = Math.cos(a), sa = Math.sin(a), w = q * 0.34, dy = -h * 0.05 - q * 0.22, m = q * 0.55, p0 = [0, y + h * 0.05, 0], p2 = [ca * q, y + dy, sa * q], p1 = [ca * m - sa * w, y + dy * 0.7, sa * m + ca * w], p3 = [ca * m + sa * w, y + dy * 0.7, sa * m - ca * w], o = { m: L.MUD, c: g, s: 0.9, g: 0.5 }, up = [ca * 0.35, 0.9, sa * 0.35], uv = [[0, 0], [0.4, 0.5], [0, 1], [-0.4, 0.5]]; B.poly([p0, p1, p2, p3], [up, up, up, up], uv, o); const dn = [ca * 0.5, -0.3, sa * 0.5]; B.poly([p0, p3, p2, p1], [dn, dn, dn, dn], uv, o); }
    }
    B.pop();
  }

  /** Orman ve uzaktaki tepeler. Yakındaki çamlar yamaçların üstündedir; binanın arkasında kalanlar görünmediği için hiç eklenmez. */
  function forest(B) {
    const put = []; const free = (x, z, d) => put.every((q) => Math.hypot(q[0] - x, q[1] - z) > d);
    for (let i = 0; i < 700 && put.length < 64; i++) { const s = rnd() < 0.5 ? -1 : 1, z = -50 + rnd() * 60, x = s * (edge(z) + 2.6 + Math.pow(rnd(), 1.5) * 24); if (!free(x, z, 2.9)) continue; put.push([x, z]); pine(B, x, z, 6.5 + rnd() * 5.5, rise(x, z) - 0.15); }
    for (let i = 0; i < 74; i++) { const a = i / 74 * 6.283 + rnd() * 0.05, d = 53 + rnd() * 9, x = Math.sin(a) * d * 1.05, z = Math.cos(a) * d; if (z > 4 || (Math.abs(x) < 7 && z < 0)) continue; pine(B, x, z, 10 + rnd() * 7, rise(x, z) * 0.6); }
    let p = null; for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, k = (i % 40) * 0.7, h = 11 + 13 * U.noise3(k, 2, 5), q = [Math.sin(a) * 96, h, Math.cos(a) * 96]; if (p) B.quad([q[0], -2, q[2]], [p[0], -2, p[2]], p, q, { m: L.MUD, c: [0.10, 0.12, 0.12], s: 0.06, g: 0.2 }); p = q; }
    for (const [x, z, h] of [[-10.7, -3.4, 7], [9.2, -20.5, 8]]) R.tree(B, x, z, h); // kurumuş ağaçlar
    for (const [x, z] of [[-9, 6.4], [10.2, 0.6], [7.6, 8.2], [-7.2, -8.6]]) { B.tube([x, 0, z], [x, 0.34, z], 0.26, 0.23, 9, { m: L.BARK, c: [0.6, 0.52, 0.44], s: 0.7 }); B.tube([x, 0.335, z], [x, 0.34, z], 0.23, 0.01, 9, { m: L.WOOD, c: [0.8, 0.68, 0.5] }); } // kesilmiş kütükler: duvarın önü açılmış
  }

  /** Duvarın önündeki arazi: terk edilmiş araçlar, bariyerler, elektrik hattı. */
  function field(B) {
    R.car(B, 6.9, -9.6, 0.8, { burnt: 1 }); R.car(B, -3.1, -20.5, 0.25, { c: [0.5, 0.52, 0.55] }); R.car(B, 4.2, -28, 2.8, { c: [0.42, 0.14, 0.11] }); R.car(B, -8.3, -13.6, 2.9, { c: [0.26, 0.32, 0.3] }); R.car(B, -2.6, -37, 0.1, { burnt: 1 });
    for (const [x, z, y] of [[-2.9, -4.4, 0.25], [2.7, -5, -0.2], [-6.4, -4.2, -0.1], [2.2, -15.6, 1.2]]) R.barrier(B, x, z, y); R.bag(B, 5.8, 1.4); R.bag(B, -5.7, -7.4); R.crate(B, 9.8, -4.6, 0.9, 0.5);
    const pz = [-58, -38, -18, 2]; for (const z of pz) if (z > -50) R.pole(B, -5.9, z, 0); for (let i = 0; i < 3; i++) R.wires(B, [-5.9, 7.5, pz[i]], [-5.9, 7.5, pz[i + 1]], 0.7);
  }

  /** Duvarın arkasındaki yürüme yolu, merdivenler ve projektörler. */
  function deck(B) {
    const S = SS.wall.SPAN, Z = SS.wall.Z, D = SS.wall.DECK, z1 = Z + 2.6, wood = { m: L.WOOD, c: [0.62, 0.54, 0.45], s: 0.7 }, steel = { m: L.RUST, c: [0.5, 0.5, 0.5], s: 0.7 }, stairs = [-7.2, 7.2], N = Math.round(2 * S / SS.wall.W);
    for (let i = 0; i < N; i++) { const x = -S + i * 4.8; for (let k = 0; k < 6; k++) B.box(x + 0.01, D - 0.07, Z + 0.2 + k * 0.4, x + 4.79, D - (k % 3) * 0.006, Z + 0.585 + k * 0.4, Object.assign({}, wood, { c: wood.c.map((q) => q * (0.82 + rnd() * 0.3)) })); }
    P.add(0, Z + 1.4, S, 1.2, D - 0.12, D, 0, { mat: 'wood' }); for (const z of [Z + 0.3, Z + 1.4, z1 - 0.12]) B.box(-S, D - 0.2, z, S, D - 0.07, z + 0.1, steel);
    for (let i = 0; i <= N; i++) { const x = -S + i * 4.8; for (const z of [Z + 0.35, z1 - 0.1]) B.box(x - 0.05, 0, z - 0.05, x + 0.05, D - 0.1, z + 0.05, steel); P.add(x, z1 - 0.1, 0.07, 0.07, 0, D - 0.1, 0, { mat: 'metal', noShadow: true, noRoof: true }); if (i < N && i % 2 === 0) B.tube([x, 0.2, z1 - 0.1], [x + 4.8, D - 0.2, z1 - 0.1], 0.02, 0.02, 4, steel); }
    // Arka korkuluk (merdiven boşlukları hariç) ve duvarın üstünden atlanmasını önleyen görünmez engel
    let a = -S; for (const s of [...stairs, S + 0.8]) { const b = s - 0.8; if (b > a) { const n = Math.ceil((b - a) / 2.4); for (let i = 0; i <= n; i++) B.tube([a + (b - a) * i / n, D - 0.1, z1], [a + (b - a) * i / n, D + 0.95, z1], 0.024, 0.024, 5, steel); for (const y of [0.5, 0.95]) B.tube([a, D + y, z1], [b, D + y, z1], 0.02, 0.02, 5, steel); P.add((a + b) / 2, z1, (b - a) / 2, 0.04, D, D + 0.95, 0, { mat: 'metal', noShadow: true, noBullet: true, noRoof: true }); } a = s + 0.8; }
    P.add(0, Z, S, 0.15, SS.wall.TOP, SS.hall.LINTEL, 0, { noShadow: true, noBullet: true, noRoof: true, noNav: true }); for (const s of [1, -1]) for (const y of [0.5, 0.95]) B.tube([s * S, D + y, Z + 0.2], [s * S, D + y, z1], 0.02, 0.02, 5, steel); for (const s of [1, -1]) P.add(s * (S + 0.05), Z + 1.4, 0.05, 1.3, D, D + 1.2, 0, { noShadow: true, noBullet: true, noRoof: true, noNav: true });
    for (const x of stairs) { for (let i = 1; i < 12; i++) { const y = D - i * 0.2, z = z1 + (i - 1) * 0.32; B.box(x - 0.72, y - 0.05, z, x + 0.72, y, z + 0.34, wood); P.add(x, z + 0.17, 0.72, 0.17, 0, y, 0, { mat: 'wood', noShadow: true, noRoof: true }); } for (const s of [1, -1]) { B.push(x + s * 0.74, 0, z1); B.extrude([[0, D - 0.42], [0, D - 0.02], [3.62, 0.16], [3.62, 0]], 0.03, 0.004, steel); B.tube([0, D + 0.95, 0], [0, 1.05, 3.5], 0.02, 0.02, 5, steel); B.tube([0, 0, 3.5], [0, 1.05, 3.5], 0.022, 0.022, 5, steel); B.pop(); } }
    // Projektörler binanın dış cephesindedir: ışık araziye düşer, oyuncunun gözüne ve elindeki silaha değil
    for (const x of [-8.4, 0, 8.4]) { const F = SS.hall.FRONT; B.box(x - 0.75, 7.05, F - 0.5, x + 0.75, 7.15, F, steel); for (const s of [-0.5, 0, 0.5]) { B.push(x + s, 7.34, F - 0.4, 0, -0.42); B.bbox(0, 0, 0, 0.36, 0.28, 0.2, 0.02, { m: L.PAINT, c: DARK }); B.quad([0.15, -0.11, -0.105], [-0.15, -0.11, -0.105], [-0.15, 0.11, -0.105], [0.15, 0.11, -0.105], { m: L.PAINT, c: [0.95, 0.97, 1], e: 5 }); B.pop(); } R.light(B, x, 7.2, F - 0.9, [12.5, 12, 10.6], 38, { cone: 0.76, d: [0, -0.44, -1] }); }
    // Cephane sandıkları (yürüme yolunun iki ucunda)
    for (const q of spots.ammoBoxes) { B.push(q.x, D, q.z); const c = { m: L.PAINT, c: [0.26, 0.30, 0.19], ec: [0.38, 0.42, 0.28], g: 0.6 }; B.bbox(0, 0.2, 0, 1.1, 0.4, 0.5, 0.02, c); B.push(0, 0.42, 0.24, 0, 0.9); B.bbox(0, 0, 0.24, 1.12, 0.05, 0.5, 0.015, c); B.pop(); for (let i = 0; i < 5; i++) B.bbox(-0.4 + i * 0.2, 0.42, -0.02, 0.15, 0.12, 0.34, 0.01, { m: L.METAL, c: [0.8, 0.6, 0.28], k: 7 }); B.box(-0.3, 0.12, -0.256, 0.3, 0.27, -0.25, { m: L.PAINT, c: [0.9, 0.76, 0.24] }); P.add(q.x, q.z, 0.55, 0.26, D, D + 0.45, 0, { mat: 'wood', noShadow: true, noRoof: true }); B.pop(); }
  }

  /** Kızıl haç (arti) işareti; yerel +z'ye bakar. */
  function cross(B, x, y, z, s) { const o = { m: L.PAINT, c: [0.72, 0.05, 0.04], g: 0.5 }; B.box(x - s, y - s / 3, z, x + s, y + s / 3, z + 0.012, o); B.box(x - s / 3, y - s, z, x + s / 3, y + s, z + 0.012, o); }
  /** Büyük kamp çadırı. Önü yerel +z'ye bakar; içindeki lamba ön perdeden sızar. med: sağlık çadırı mı. */
  function tent(B, x, z, yaw, w, d, c, med) {
    B.push(x, 0, z, yaw); const h = 1.75, t = 3.0, o = { m: L.CLOTH, c, s: 0.6 }, hw = w / 2, hd = d / 2, e = 0.25; B.quad([hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [hw, h, hd], o); B.quad([-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd], o);
    B.quad([hw + e, h - 0.12, hd + e], [hw + e, h - 0.12, -hd - e], [0, t, -hd - e], [0, t, hd + e], o); B.quad([-hw - e, h - 0.12, -hd - e], [-hw - e, h - 0.12, hd + e], [0, t, hd + e], [0, t, -hd - e], o);
    for (const s of [1, -1]) { const n = [0, 0, s], pts = [[-hw, 0, s * hd], [hw, 0, s * hd], [hw, h, s * hd], [0, t, s * hd], [-hw, h, s * hd]], uv = pts.map((q) => [q[0] * 0.6, q[1] * 0.6]); if (s < 0) { pts.reverse(); uv.reverse(); } B.poly(pts, pts.map(() => n), uv, o); }
    B.quad([-0.55, 0.05, hd + 0.02], [0.55, 0.05, hd + 0.02], [0.42, 1.9, hd + 0.02], [-0.42, 1.9, hd + 0.02], { m: L.PLASTER, c: [1, 0.72, 0.42], e: 0.55, s: 0.5 }); R.light(B, 0, 1.3, hd + 0.9, [1.3, 0.78, 0.34], 6); for (const s of [1, -1]) { B.box(s * 0.62 - 0.12, 0, hd + 0.02, s * 0.62 + 0.12, 2.0, hd + 0.1, o); B.tube([s * (hw + e), h - 0.1, hd + e], [s * (hw + 1.1), 0, hd + 1.0], 0.012, 0.012, 3, { m: L.PAINT, c: DARK }); }
    if (med) { cross(B, -hw * 0.62, 1.15, hd + 0.01, 0.34); for (const s of [1, -1]) { B.push(s * (hw + e) / 2, (h - 0.12 + t) / 2 + 0.03, 0, s * Math.PI / 2, -Math.atan2(hw + e, t - h + 0.12)); cross(B, 0, 0, 0, 0.7); B.pop(); } }
    R.solid(B, -hw, 0, -hd, hw, 2.4, hd, { mat: 'wood' }); B.pop();
  }

  /** Ambulans (minibüs gövdeli). */
  function ambulance(B, x, z, yaw) {
    B.push(x, 0, z, yaw); const w = { m: L.PAINT, c: [0.82, 0.83, 0.82], s: 0.4 }, g = { m: L.GLASS, c: [0.6, 0.66, 0.7] }, red = { m: L.PAINT, c: [0.68, 0.07, 0.05] }; B.extrude([[-2.6, 0.38], [-2.62, 2.35], [-2.5, 2.48], [1.0, 2.48], [1.95, 1.4], [2.7, 1.12], [2.76, 0.42]], 1.0, 0.06, w);
    B.quad([-0.86, 1.46, 1.93], [0.86, 1.46, 1.93], [0.78, 2.3, 1.2], [-0.78, 2.3, 1.2], g); for (const s of [1, -1]) { B.box(s > 0 ? 1.0 : -1.012, 1.0, -2.5, s > 0 ? 1.012 : -1.0, 1.22, 1.9, red); B.box(s > 0 ? 1.0 : -1.012, 1.42, 0.35, s > 0 ? 1.012 : -1.0, 2.1, 1.2, g); for (const q of [-1.6, 1.75]) B.tube([s * 0.74, 0.36, q], [s * 1.02, 0.36, q], 0.36, 0.36, 12, { m: L.PAINT, c: [0.09, 0.09, 0.09], g: 0.35, cap: 1 }); B.push(s * 1.0, 1.75, -1.0, s * Math.PI / 2); cross(B, 0, 0, 0.012, 0.3); B.pop(); B.box(s > 0 ? 0.55 : -0.85, 0.7, 2.72, s > 0 ? 0.85 : -0.55, 0.92, 2.775, { m: L.PAINT, c: [0.7, 0.72, 0.74] }); }
    B.box(-0.6, 2.48, 0.4, 0.6, 2.62, 0.7, { m: L.PAINT, c: [0.35, 0.05, 0.05] }); for (const s of [1, -1]) B.box(s > 0 ? 0.02 : -0.95, 0.45, -2.64, s > 0 ? 0.95 : -0.02, 2.3, -2.61, { m: L.PAINT, c: [0.74, 0.75, 0.75] }); R.solid(B, -1.05, 0, -2.65, 1.05, 2.5, 2.75, { mat: 'metal' }); B.pop();
  }

  // --- Siviller: battaniyeye sarınmış, ateş başında bekleyen insanlar (duran modeller) ---------
  const figures = {};
  /** Sivil modelini (üçgen listesi) bir kez üretir. pose: sit|stand */
  function figure(pose) {
    if (figures[pose]) return figures[pose]; const Q = [], S = SS.sdf, cap = (a, b, ra, rb, zone, k) => Q.push({ a, b, ra, rb, zone, k: k || 0.05 }), ell = (c, r, zone, k) => Q.push({ c, r, zone, k: k || 0.03 }), sit = pose === 'sit', y = sit ? 0 : 0.42;
    if (sit) { cap([0, 0.42, -0.06], [0, 0.76, 0], 0.235, 0.17, 'wrap'); for (const s of [1, -1]) { cap([s * 0.1, 0.42, 0], [s * 0.13, 0.5, 0.34], 0.12, 0.085, 'wrap'); cap([s * 0.13, 0.48, 0.36], [s * 0.13, 0.1, 0.36], 0.062, 0.05, 'legs'); cap([s * 0.13, 0.05, 0.33], [s * 0.14, 0.045, 0.47], 0.05, 0.042, 'shoe', 0.02); cap([s * 0.19, 0.78, 0], [s * 0.21, 0.58, 0.14], 0.075, 0.062, 'wrap'); cap([s * 0.21, 0.58, 0.14], [s * 0.05, 0.6, 0.3], 0.06, 0.042, 'wrap'); } ell([0, 0.6, 0.33], [0.06, 0.045, 0.045], 'skin'); }
    else { for (const s of [1, -1]) { cap([s * 0.09, 0.85, 0], [s * 0.11, 0.1, 0], 0.085, 0.055, 'legs'); cap([s * 0.11, 0.05, -0.03], [s * 0.13, 0.045, 0.12], 0.05, 0.042, 'shoe', 0.02); cap([s * 0.2, 1.2, 0], [s * 0.23, 0.98, 0.08], 0.075, 0.062, 'wrap'); cap([s * 0.23, 0.98, 0.08], [s * 0.05, 1.04, 0.22], 0.06, 0.042, 'wrap'); } cap([0, 0.8, 0], [0, 1.2, 0], 0.17, 0.165, 'wrap'); ell([0, 1.04, 0.24], [0.06, 0.045, 0.045], 'skin'); }
    cap([-0.13, 0.82 + y, -0.01], [0.13, 0.82 + y, -0.01], 0.085, 0.085, 'wrap'); cap([0, 0.86 + y, 0], [0, 0.98 + y, 0.02], 0.062, 0.058, 'wrap'); ell([0, 1.06 + y, 0.045], [0.078, 0.108, 0.092], 'skin'); ell([0, 1.09 + y, 0.005], [0.1, 0.115, 0.104], 'hood', 0.012); ell([0, 1.04 + y, 0.135], [0.014, 0.022, 0.018], 'skin', 0.02);
    const m = S.mesh(Q, [-0.42, -0.06, -0.42], [0.42, 1.3 + y, 0.62], 0.043), nr = S.normals(m.pos, m.idx), tris = []; for (let i = 0; i < m.idx.length; i += 3) { const v = [0, 1, 2].map((k) => m.idx[i + k] * 3), pts = v.map((q) => [m.pos[q], m.pos[q + 1], m.pos[q + 2]]), c = [0, 1, 2].map((k) => (pts[0][k] + pts[1][k] + pts[2][k]) / 3); tris.push({ pts, n: v.map((q) => [nr[q], nr[q + 1], nr[q + 2]]), zone: S.nearest(Q, c[0], c[1], c[2]).zone }); } return (figures[pose] = tris);
  }
  /** Sivili yerleştirir. wrap: battaniye/mont rengi, k: boy (çocuk ≈ 0.7). */
  function civilian(B, x, z, yaw, pose, wrap, k) {
    wrap = wrap.map((q) => 0.05 + q * 0.55); const tone = 0.42 + rnd() * 0.3, C = { wrap, hood: wrap.map((q) => q * 0.8), skin: [0.86 * tone + 0.1, 0.66 * tone + 0.06, 0.54 * tone + 0.04], legs: [0.2, 0.21, 0.26], shoe: [0.12, 0.1, 0.09] }; B.push(x, 0, z, yaw); const s = k || 1;
    for (const t of figure(pose)) { const uv = t.pts.map((p) => [(p[0] + p[2]) * 2, p[1] * 2]); B.poly(t.pts.map((p) => [p[0] * s, p[1] * s, p[2] * s]), t.n, uv, { m: t.zone === 'skin' ? L.SKIN : L.CLOTH, c: C[t.zone], g: 0.6 }); } if (pose === 'sit') B.tube([-0.42 * s, 0.17 * s, -0.08], [0.42 * s, 0.17 * s, -0.08], 0.17 * s, 0.16 * s, 8, { m: L.BARK, c: [0.6, 0.5, 0.42], s: 0.7, cap: 1 });
    R.solid(B, -0.25, 0, -0.2, 0.25, 1.0, 0.25, { mat: 'flesh', noShadow: true, noRoof: true, noNav: true, noBullet: true }); B.pop();
  }

  /** Binadaki insanlar, çadırlar ve araçlar (binanın kendisi hall.js'tedir). */
  function camp(B) {
    const white = [0.62, 0.62, 0.58], olive = [0.36, 0.40, 0.27], tan = [0.56, 0.48, 0.35]; tent(B, -15, 34.6, Math.PI, 6, 7.6, white, true); tent(B, -5.2, 35, Math.PI, 5.6, 7.6, olive); tent(B, 5.2, 35, Math.PI, 5.6, 7.6, tan); tent(B, 15, 34.6, Math.PI, 6, 7.6, olive); ambulance(B, -19.4, 23.6, 0.2);
    const W = [[0.44, 0.18, 0.15], [0.24, 0.30, 0.38], [0.44, 0.40, 0.32], [0.27, 0.32, 0.23], [0.38, 0.32, 0.40], [0.50, 0.42, 0.25]], F = 24.4; [0.75, 1.5, 2.45, 3.3, 4.3, 5.1, 5.75].forEach((a, i) => { const x = Math.sin(a) * 2.1, z = F + Math.cos(a) * 2.1; civilian(B, x, z, Math.atan2(-x, F - z), 'sit', W[i % 6], i === 2 || i === 5 ? 0.72 : 0.95 + rnd() * 0.08); });
    // Yemek masasındakiler
    [[14.2, 23.25, Math.PI, 0.96], [15.7, 23.25, Math.PI, 0.72], [16.4, 21.15, 0, 0.98], [14.6, 24.95, 0, 0.95]].forEach((q, i) => civilian(B, q[0], q[1], q[2], 'sit', W[(i + 2) % 6], q[3]));
    // Ayaktakiler; merdivenin dibindeki anne ile çocuk ve yaşlı adam başını kaldırıp duvardakilere bakar
    [[-3.9, 19.6, Math.PI + 0.25, 0.97], [-3.35, 19.5, Math.PI + 0.1, 0.62], [4.7, 19.9, Math.PI - 0.3, 1], [-12.6, 30, 0.4, 0.98], [-6.6, 30.4, 2.9, 1], [6.9, 30.3, 3.4, 0.95], [19.9, 24.1, 1.6, 0.97], [-16.4, 24.8, -1.4, 1]].forEach((q, i) => civilian(B, q[0], q[1], q[2], 'stand', W[(i + 3) % 6], q[3]));
    // Malzemeler
    R.crate(B, 13.6, 17.4, 1.1, 0.2); R.crate(B, 14.8, 17.2, 0.9, 0.7); R.crate(B, 13.9, 17.3, 0.8, 0.5, 1.1); R.crate(B, -14.6, 17.4, 1.0, 0.4); R.crate(B, -15.7, 17.8, 1.1, 0.1); R.bench(B, 9.2, 26.4, -1.9); R.desk(B, -13.4, 26.6, 0.2, 2.0); for (let i = 0; i < 4; i++) R.bag(B, -21.4 + rnd() * 1.6, 28 + rnd());
    B.push(20.9, 0, 17); B.tube([0, 1.2, 0], [0, 2.9, 0], 0.85, 0.85, 14, { m: L.PAINT, c: [0.22, 0.32, 0.4], cap: 1, s: 0.4 }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) B.tube([a * 0.6, 0, b * 0.6], [a * 0.55, 1.25, b * 0.55], 0.05, 0.05, 5, { m: L.RUST, c: [0.5, 0.5, 0.5] }); B.pop(); P.add(20.9, 17, 0.8, 0.8, 0, 2.9, 0, { mat: 'metal' });
    B.push(-20.8, 0, 16.4, 0.1); B.bbox(0, 0.55, 0, 1.7, 0.9, 0.9, 0.04, { m: L.RUST, c: [0.55, 0.5, 0.26], s: 0.6 }); B.tube([0.5, 1, 0], [0.5, 1.5, 0], 0.05, 0.05, 6, { m: L.RUST, c: [0.4, 0.4, 0.4] }); R.solid(B, -0.85, 0, -0.45, 0.85, 1.05, 0.45, { mat: 'metal' }); B.pop();
    // İçeriden gelen sesler (audio.js uzaklığa göre çalar). Dalga sürerken insanlar fısıldaşır, molada rahatça konuşur.
    const talk = (g) => () => g * (SS.siege.phase === 'wave' ? 0.45 : 1); R.out.sounds.push({ name: 'crackle', x: 0, y: 0.5, z: F, gain: () => 0.6, ref: 7 }, { name: 'murmur', x: 0.6, y: 1.2, z: F + 1, gain: talk(0.5), ref: 7 }, { name: 'murmur2', x: 15, y: 1.2, z: 23.5, gain: talk(0.42), ref: 7 });
  }

  /** Kampı bir kez kurar; sonraki çağrılar hiçbir şey yapmaz. Kasabayı etkilemez, etkin alanı çağıran seçer. */
  async function build(progress) {
    if (SS.area.ready('camp')) return; const { mat, depthMat } = SS.area.mats, area = SS.area.open('camp'), B = new SS.Builder(true); await progress(0.03); ground(B); banks(B); forest(B); await progress(0.15); field(B); B.zone = 'deck'; deck(B); SS.hall.build(B); B.zone = 'in'; camp(B); B.zone = ''; await progress(0.25);
    for (const s of [1, -1]) { P.add(s * 50, 0, 0.6, 52, 0, 30, 0, { noShadow: true, noRoof: true }); P.add(0, s * 50, 52, 0.6, 0, 30, 0, { noShadow: true, noRoof: true }); }
    SS.wall.build(area, mat, depthMat); SS.mgun.build(area, mat, depthMat); await SS.fighters.build(mat, (k) => progress(0.25 + k * 0.3)); await SS.area.close(area, B, { mat, depthMat, spots, shelter: SS.hall.shelter, view: { y: 2.1, z: 30, dz: 0.8, ly: 3.1, lz: 14 } }, (k) => progress(0.55 + k * 0.45));
  }

  SS.camp = { build, spots };
})(window.SS);
