/**
 * hall.js — Duvar savunmasındaki sığınak: geniş kapısı barikatla kapatılmış, üstü örtülü dev bir depo binası.
 *
 *   z = 14   ön cephe; 24 m'lik kapı açıklığını savunma duvarı kapatır (bkz. wall.js), üstünden ateş edilir
 *   z ≈ 24   ocak (bacası çatıdan çıkar) ve çevresinde oturanlar; sağda mutfak, solda ambulans
 *   z ≈ 35   çadırlar ve ranzalar
 *   z = 41   iki katlı odalar: ışığı yanan pencereler, balkon, çamaşırlar
 *
 * Burada yalnızca bina ve eşyası vardır; insan, çadır ve arazi camp.js'tedir. Işıklar yüklemede pişirilir (oyunda bedava).
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L, P = SS.physics, R = SS.props, U = SS.U;
  /** HW: iç yarı genişlik, FRONT/MOUTH: ön cephenin dış/iç yüzü, BACK: arka duvar, EAVE/RIDGE: çatının kenar/tepe yüksekliği, LINTEL: kapı açıklığının üstü. */
  const HW = 22.4, FRONT = 13.6, MOUTH = 14.15, BACK = 46, EAVE = 8.6, RIDGE = 11.4, LINTEL = 6.1, ROOMS = 41, T = 0.45;
  const CONC = { m: L.CONCRETE, c: [0.66, 0.62, 0.56], s: 0.22 }, PLAST = { m: L.PLASTER, c: [0.60, 0.55, 0.46], s: 0.25 }, STEEL = { m: L.RUST, c: [0.40, 0.40, 0.40], s: 0.6 }, WOOD = { m: L.WOOD, c: [0.62, 0.50, 0.38], s: 0.7 }, DARK = { m: L.PAINT, c: [0.14, 0.14, 0.15], g: 0.5 };
  /** Çatının iç yüzünün x'teki yüksekliği. */
  const roofY = (x) => U.lerp(RIDGE, EAVE, Math.min(1, Math.abs(x) / HW));

  /** Dış kabuk: ön cephe, yan ve arka duvarlar, çatı. Çarpışma kutuları yağmuru, ışığı ve sesi de keser. */
  function shell(B) {
    const S = SS.wall.SPAN, W = HW + T, block = (x0, y0, z0, x1, y1, z1, o) => R.block(B, x0, y0, z0, x1, y1, z1, o || CONC);
    for (const s of [1, -1]) { block(s > 0 ? S : -W, 0, FRONT, s > 0 ? W : -S, EAVE, MOUTH); block(s > 0 ? HW : -W, 0, MOUTH, s > 0 ? W : -HW, EAVE, BACK + T); }
    block(-S, LINTEL, FRONT, S, EAVE, MOUTH); block(-HW, 0, BACK, HW, EAVE, BACK + T);
    // Üçgen alınlıklar (ön ve arka)
    const tri = [[-W, EAVE], [W, EAVE], [0, RIDGE + 0.15]], uv = tri.map((q) => [q[0] * 0.22, q[1] * 0.22]);
    for (const [z, n] of [[FRONT, -1], [MOUTH, 1], [BACK, -1]]) { const p = tri.map((q) => [q[0], q[1], z]), t = uv.slice(); if (n < 0) { p.reverse(); t.reverse(); } B.poly(p, p.map(() => [0, 0, n]), t, CONC); }
    for (const z of [(FRONT + MOUTH) / 2, BACK + T / 2]) P.add(0, z, HW * 0.55, T / 2, EAVE, RIDGE, 0);
    // Çatı: görünen iki eğik yüz; ışık ve yağmur için üstünde basamaklı kutular (üst üste biner, aradan ışık sızmaz)
    const sheet = { m: L.SHUTTER, c: [0.36, 0.33, 0.30], s: 0.3 }; for (const s of [1, -1]) for (let z = FRONT; z < BACK; z += 8.2) { const z1 = Math.min(BACK + T, z + 8.2), a = [s * W, EAVE, z], b = [s * W, EAVE, z1], c = [0, RIDGE, z1], d = [0, RIDGE, z]; if (s > 0) B.quad(a, b, c, d, sheet); else B.quad(b, a, d, c, sheet); }
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const w = W / 3, y = roofY(w * i) + 0.05; P.add(s * w * (i + 0.5), (FRONT + BACK + T) / 2, w / 2, (BACK + T - FRONT) / 2, y, y + 1.4, 0, { mat: 'metal' }); }
  }

  /** Taşıyıcılar: kolonlar, çelik makaslar, kapının üstüne sarılı kalmış dev kepenk ve kapı dikmeleri. */
  function frame(B) {
    const S = SS.wall.SPAN; B.box(-0.1, RIDGE - 0.32, MOUTH, 0.1, RIDGE - 0.02, BACK, STEEL);
    for (let z = 18.2; z < BACK - 1; z += 5.6) {
      for (const s of [1, -1]) { B.box(s > 0 ? HW - 0.4 : -HW, 0, z - 0.3, s > 0 ? HW : -HW + 0.4, EAVE, z + 0.3, CONC); P.add(s * (HW - 0.2), z, 0.2, 0.3, 0, EAVE, 0, { noShadow: true, noRoof: true }); B.tube([s * HW, EAVE - 0.1, z], [0, RIDGE - 0.15, z], 0.09, 0.09, 4, STEEL); }
      B.tube([-HW, EAVE - 0.35, z], [HW, EAVE - 0.35, z], 0.09, 0.09, 4, STEEL); const n = 8; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const a = HW * i / n, b = HW * (i + 1) / n; B.tube([s * a, EAVE - 0.35, z], [s * b, roofY(b) - 0.12, z], 0.035, 0.035, 3, STEEL); if (i) B.tube([s * a, EAVE - 0.35, z], [s * a, roofY(a) - 0.12, z], 0.035, 0.035, 3, STEEL); }
    }
    // Kapı açıklığı: kiriş, sarılı kepenk, dikmeler
    B.box(-S - 0.3, LINTEL - 0.28, FRONT + 0.05, S + 0.3, LINTEL, MOUTH + 0.12, STEEL); B.tube([-S, LINTEL + 0.55, MOUTH + 0.42], [S, LINTEL + 0.55, MOUTH + 0.42], 0.4, 0.4, 12, { m: L.SHUTTER, c: [0.44, 0.42, 0.37], s: 0.5, cap: 1 }); for (const x of [-S, -S / 2, 0, S / 2, S]) B.box(x - 0.07, LINTEL, MOUTH, x + 0.07, LINTEL + 1.1, MOUTH + 0.9, STEEL);
    const n = Math.round(2 * S / SS.wall.W); for (const i of [0, 1, n - 1, n]) { const x = -S + i * SS.wall.W; B.box(x - 0.08, 0, MOUTH + 0.03, x + 0.08, LINTEL - 0.2, MOUTH + 0.2, STEEL); P.add(x, MOUTH + 0.12, 0.08, 0.1, 0, LINTEL, 0, { mat: 'metal', noShadow: true, noRoof: true, noNav: true, noBullet: true }); /* mermi geçer: ince dikme nişanı bozmasın */ }
    // Yan duvarların yüksek pencereleri: dışarının gecesi görünür, bazıları tahtalı
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) { B.push(s * HW, 0, 21 + i * 5.6, -s * Math.PI / 2); R.windowAt(B, -1.3, 5.3, 2.6, 1.7, i % 3 === 1 ? 'board' : ''); B.pop(); }
  }

  /** Tavandan sarkan sıcak lamba. y: ampulün yüksekliği, k: şiddet. Ampulün kendisi bilerek sönüktür. */
  function lamp(B, x, y, z, k, r) {
    B.tube([x, y + 0.2, z], [x, roofY(x) - 0.1, z], 0.012, 0.012, 3, DARK); B.tube([x, y, z], [x, y + 0.24, z], 0.3, 0.05, 10, { m: L.PAINT, c: [0.16, 0.22, 0.18], g: 0.6 }); B.tube([x, y - 0.05, z], [x, y + 0.04, z], 0.055, 0.05, 7, { m: L.PAINT, c: [1, 0.72, 0.4], e: 2.4, cap: 1 }); R.light(B, x, y - 0.25, z, [2.5 * k, 1.55 * k, 0.72 * k], r || 9);
  }
  function lamps(B) {
    for (const [x, z] of [[15.4, 22.2], [15.4, 26], [-15.6, 24.4]]) lamp(B, x, 3.0, z, 0.8, 8); // mutfak ve revir
    for (const x of [-15, -5, 5, 15]) lamp(B, x, 6.4, 29.4, 0.5, 13); for (const x of [-10, 10]) lamp(B, x, 6.6, 20.2, 0.45, 12); for (const x of [-20.4, 20.4]) lamp(B, x, 3.1, 34, 0.55, 7); lamp(B, 0, 6.4, 37.5, 0.6, 11);
  }

  /** Ocak: taş halka, odunlar, üstünde bacası çatıya çıkan sac davlumbaz. Kampın kalbi burasıdır. */
  function hearth(B, x, z) {
    B.push(x, 0, z); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; B.push(Math.cos(a) * 0.72, 0.08, Math.sin(a) * 0.72, -a); B.bbox(0, 0.05, 0, 0.24, 0.26, 0.36, 0.05, { m: L.CONCRETE, c: [0.4, 0.37, 0.34] }); B.pop(); } for (let i = 0; i < 5; i++) { const a = i * 0.628; B.tube([Math.cos(a) * -0.45, 0.08, Math.sin(a) * -0.45], [Math.cos(a) * 0.45, 0.26, Math.sin(a) * 0.45], 0.065, 0.055, 6, { m: L.BARK, c: [0.2, 0.14, 0.1], cap: 1 }); }
    B.tube([0, 3.0, 0], [0, 3.95, 0], 1.25, 0.3, 14, { m: L.RUST, c: [0.34, 0.31, 0.29], s: 0.6 }); B.tube([0, 2.92, 0], [0, 3.02, 0], 1.29, 1.27, 14, STEEL); B.tube([0, 3.9, 0], [0, RIDGE, 0], 0.24, 0.24, 10, { m: L.RUST, c: [0.36, 0.33, 0.31], s: 0.6 }); for (const y of [5.6, 7.8, 9.8]) B.tube([0, y, 0], [0, y + 0.08, 0], 0.27, 0.27, 10, STEEL); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; B.tube([Math.cos(a) * 1.2, 3.0, Math.sin(a) * 1.2], [Math.cos(a) * 1.6, roofY(1.6) - 0.1, Math.sin(a) * 1.6], 0.01, 0.01, 3, DARK); }
    B.pop(); R.out.fires.push({ x, y: 0.26, z, s: 0.95 }); R.light(B, x, 1.1, z, [4.4, 2.0, 0.68], 13); P.add(x, z, 0.72, 0.72, 0, 0.55, 0, { noShadow: true, noRoof: true });
  }

  /** Yere serili kilim: koyu zemin, açık kenar ve ortada şerit. */
  function rug(B, x, z, yaw, w, d, c) { B.push(x, 0, z, yaw); const q = (hw, hd, y, k) => B.quad([-hw, y, hd], [hw, y, hd], [hw, y, -hd], [-hw, y, -hd], { m: L.CLOTH, c: c.map((v) => Math.min(1, v * k)), s: 1.1, ground: true, g: 0.3 }); q(w / 2, d / 2, 0.008, 1.15); q(w / 2 - 0.12, d / 2 - 0.12, 0.012, 0.75); q(w / 2 - 0.4, 0.12, 0.016, 1.15); B.pop(); }
  /** Uzun yemek masası; üstünde tabaklar ve bardaklar. */
  function table(B, x, z, len) {
    B.push(x, 0, z); const h = len / 2; B.box(-h, 0.7, -0.42, h, 0.76, 0.42, WOOD); for (const a of [-h + 0.25, h - 0.25]) for (const b of [-0.32, 0.32]) B.box(a - 0.05, 0, b - 0.05, a + 0.05, 0.7, b + 0.05, WOOD); for (const s of [1, -1]) { B.box(-h, 0.4, s * 0.85 - 0.14, h, 0.45, s * 0.85 + 0.14, WOOD); for (const a of [-h + 0.3, h - 0.3]) B.box(a - 0.04, 0, s * 0.85 - 0.1, a + 0.04, 0.4, s * 0.85 + 0.1, WOOD); }
    for (let i = 0; i < len / 0.7 - 1; i++) { const px = -h + 0.5 + i * 0.7, s = i % 2 ? 0.2 : -0.2; B.tube([px, 0.76, s], [px, 0.785, s], 0.08, 0.12, 9, { m: L.PLASTER, c: [0.8, 0.78, 0.72], g: 1.4 }); B.tube([px + 0.22, 0.76, s * 0.7], [px + 0.22, 0.85, s * 0.7], 0.035, 0.04, 7, { m: L.PAINT, c: [[0.5, 0.2, 0.16], [0.2, 0.32, 0.42], [0.6, 0.55, 0.4]][i % 3] }); }
    R.solid(B, -h, 0, -1, h, 0.76, 1, { mat: 'wood', noShadow: true, noRoof: true }); B.pop();
  }
  /** Mutfak: tezgâh, üstünde tenceresi buğulanan soba, erzak rafları, yemek masaları. */
  function kitchen(B) {
    R.shelf(B, 21.6, 20.6, -Math.PI / 2, 2.6); R.shelf(B, 21.6, 27.4, -Math.PI / 2, 2.2); B.push(21.4, 0, 24, -Math.PI / 2); B.box(-1.7, 0, -0.4, 0.5, 0.86, 0.35, { m: L.WOOD, c: [0.46, 0.5, 0.44], s: 0.7 }); B.box(-1.75, 0.86, -0.42, 0.55, 0.92, 0.4, WOOD); B.bbox(1.15, 0.45, 0, 0.95, 0.9, 0.75, 0.03, { m: L.RUST, c: [0.2, 0.2, 0.2] }); B.box(0.9, 0.25, 0.375, 1.4, 0.55, 0.385, { m: L.PAINT, c: [1, 0.42, 0.12], e: 1.6 }); B.tube([1.15, 0.9, 0], [1.15, 1.22, 0], 0.24, 0.25, 12, { m: L.METAL, c: [0.55, 0.55, 0.56], k: 7 }); B.tube([1.15, 1.22, 0], [1.15, 1.27, 0], 0.26, 0.04, 12, { m: L.METAL, c: [0.5, 0.5, 0.5], k: 7 }); B.tube([1.5, 0.9, -0.2], [1.5, EAVE, -0.2], 0.08, 0.08, 7, STEEL);
    for (let i = 0; i < 5; i++) B.tube([-1.5 + i * 0.3, 0.92, -0.1 + (i % 2) * 0.2], [-1.5 + i * 0.3, 1.12 + (i % 3) * 0.05, -0.1 + (i % 2) * 0.2], 0.06, 0.055, 8, { m: i % 2 ? L.GLASS : L.PAINT, c: [[0.6, 0.3, 0.2], [0.7, 0.8, 0.6], [0.3, 0.4, 0.3]][i % 3], cap: 1 }); R.solid(B, -1.75, 0, -0.42, 1.65, 0.92, 0.42, { mat: 'wood', noShadow: true, noRoof: true }); R.light(B, 1.15, 0.7, 1.0, [1.6, 0.7, 0.24], 4.5); B.pop(); table(B, 15.4, 22.2, 4.2); table(B, 15.4, 26, 4.2);
  }

  /** Çelik ranza: iki kat yatak, battaniye ve yastık. Başucu duvara bakar. */
  function bunk(B, x, z, yaw, c) {
    B.push(x, 0, z, yaw); for (const a of [-0.45, 0.45]) for (const b of [-0.95, 0.95]) B.tube([a, 0, b], [a, 1.75, b], 0.025, 0.025, 5, STEEL); [0.42, 1.3].forEach((y, i) => { B.box(-0.45, y - 0.05, -0.95, 0.45, y, 0.95, STEEL); B.bbox(0, y + 0.08, 0, 0.86, 0.16, 1.86, 0.05, { m: L.CLOTH, c: [0.56, 0.54, 0.48], s: 1 }); B.bbox(0, y + 0.17, 0.28, 0.9, 0.09, 1.25, 0.04, { m: L.CLOTH, c: i ? c : c.map((q) => q * 0.7 + 0.08), s: 1.2 }); B.bbox(0, y + 0.2, -0.68, 0.55, 0.11, 0.32, 0.05, { m: L.CLOTH, c: [0.66, 0.64, 0.58] }); }); R.solid(B, -0.48, 0, -1, 0.48, 1.6, 1, { mat: 'metal', noShadow: true, noRoof: true }); B.pop();
  }

  /** Arka duvar boyunca iki katlı odalar: kapılar, ışıklı pencereler, balkon ve korkuluğa asılı çamaşırlar. */
  function rooms(B) {
    const n = 7, w = HW * 2 / n, h = 3.1, TOP = 6.5, col = [[0.56, 0.44, 0.33], [0.42, 0.46, 0.40], [0.58, 0.52, 0.40], [0.44, 0.38, 0.36], [0.40, 0.45, 0.48]], cloth = [[0.52, 0.20, 0.17], [0.56, 0.54, 0.48], [0.22, 0.30, 0.40], [0.50, 0.42, 0.24], [0.30, 0.38, 0.28]];
    B.push(0, 0, ROOMS, Math.PI); // yerel +z salona bakar
    for (let i = 0; i < n; i++) for (let f = 0; f < 2; f++) {
      const x = -HW + i * w, y = f * h, k = (i * 3 + f * 2) % 5, wall = { m: k % 2 ? L.WOOD : L.PLASTER, c: col[k], s: 0.4 }; B.box(x, y, -0.2, x + w, y + h + (f ? 0.3 : 0), 0, Object.assign({ skip: 'z' }, wall)); const d = i % 2 ? 0.7 : w - 1.7, v = i % 2 ? 2.6 : 0.9; B.box(x + d, y + 0.02, 0, x + d + 0.95, y + 2.05, 0.05, { m: L.WOOD, c: [[0.36, 0.22, 0.16], [0.22, 0.30, 0.28], [0.40, 0.33, 0.22]][(i + f) % 3], s: 0.8 }); B.tube([x + d + 0.82, y + 1, 0.05], [x + d + 0.82, y + 1, 0.11], 0.025, 0.025, 6, { m: L.METAL, c: [0.7, 0.6, 0.35], k: 7, cap: 1 });
      R.windowAt(B, x + v, y + 0.95, 1.7, 1.1, (i + f * 3) % 4 === 3 ? '' : 'lit'); if ((i + f * 3) % 4 !== 3) for (const s of [0, 1]) B.box(x + v + (s ? 1.32 : 0), y + 0.97, 0.03, x + v + (s ? 1.7 : 0.38), y + 2.03, 0.055, { m: L.CLOTH, c: cloth[(i + f) % 5], s: 1.4 }); // perdeler
      if ((i + f) % 2 === 0) { B.tube([x + w / 2, y + 2.55, 0], [x + w / 2, y + 2.55, 0.22], 0.02, 0.02, 4, DARK); B.tube([x + w / 2, y + 2.38, 0.22], [x + w / 2, y + 2.5, 0.22], 0.05, 0.045, 7, { m: L.PAINT, c: [1, 0.72, 0.4], e: 2.4, cap: 1 }); R.light(B, x + w / 2, y + 2.2, 0.75, [1.7, 1.0, 0.46], 7); }
    }
    B.box(-HW, h - 0.12, 0, HW, h, 1.15, WOOD); B.box(-HW, h - 0.24, 1.03, HW, h - 0.02, 1.17, STEEL); for (const y of [0.5, 0.95]) B.tube([-HW, h + y, 1.1], [HW, h + y, 1.1], 0.022, 0.022, 5, STEEL); for (let i = 0; i <= n * 2; i++) { const x = -HW + i * w / 2; B.tube([x, i % 2 ? h : 0, 1.1], [x, h + 0.95, 1.1], i % 2 ? 0.02 : 0.05, i % 2 ? 0.02 : 0.05, 5, STEEL); }
    for (let i = 0; i < 17; i++) { if (i % 5 === 3) continue; const x = -20 + i * 2.45, a = 0.5 + (i % 3) * 0.22, l = 0.55 + (i % 4) * 0.13; B.box(x, h + 0.97 - l, 1.12, x + a, h + 0.97, 1.145, { m: L.CLOTH, c: cloth[(i * 2) % 5], s: 1.2 }); } // korkulukta kuruyan çamaşırlar
    B.box(-HW, TOP - 0.02, -5, HW, TOP + 0.04, 0.12, WOOD); B.pop(); P.add(0, (ROOMS + BACK) / 2, HW, (BACK - ROOMS) / 2, 0, TOP, 0, { mat: 'wood' }); P.add(0, ROOMS - 0.6, HW, 0.55, h - 0.12, h, 0, { mat: 'wood' });
  }

  /** Bir uçtan öbürüne sarkan, renkli bayraklı ve sönük ampullü ip: "burada birileri yaşıyor" duygusu. */
  function bunting(B, a, b, sag) { const c = [[0.50, 0.16, 0.13], [0.56, 0.46, 0.20], [0.20, 0.34, 0.40], [0.52, 0.50, 0.44], [0.26, 0.38, 0.24]], n = 18; let p = null; for (let i = 0; i <= n; i++) { const t = i / n, q = [U.lerp(a[0], b[0], t), U.lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, U.lerp(a[2], b[2], t)]; if (p) { B.tube(p, q, 0.008, 0.008, 3, DARK); const m = [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 0.32, (p[2] + q[2]) / 2], v = [p, m, q], u = [[0, 0.3], [0.15, 0], [0.3, 0.3]]; for (const s of [1, -1]) B.poly(s > 0 ? v : v.slice().reverse(), v.map(() => [0, 0, s]), u, { m: L.CLOTH, c: c[i % 5] }); } if (i % 3 === 1) B.tube(q, [q[0], q[1] - 0.09, q[2]], 0.018, 0.032, 6, { m: L.PAINT, c: [1, 0.72, 0.4], e: 2.6, cap: 1 }); p = q; } }

  /** Rahat bir kanepe; yerel +z'ye bakar. */
  function sofa(B, x, z, yaw, c) { B.push(x, 0, z, yaw); const o = { m: L.CLOTH, c, s: 1 }; B.bbox(0, 0.24, 0, 2.0, 0.34, 0.85, 0.06, o); for (const s of [-0.48, 0.48]) B.bbox(s, 0.46, 0.06, 0.92, 0.16, 0.72, 0.06, o); B.bbox(0, 0.62, -0.36, 2.0, 0.62, 0.22, 0.08, o); for (const s of [1, -1]) B.bbox(s * 1.02, 0.4, 0, 0.2, 0.56, 0.86, 0.07, o); R.solid(B, -1.12, 0, -0.47, 1.12, 0.85, 0.45, { mat: 'wood', noShadow: true, noRoof: true }); B.pop(); }

  /** Binayı ve eşyasını yapıcıya ekler. */
  function build(B) {
    B.zone = 'shell'; /* uzun yüzeyler ayrı toplanır ki eşya parçaları küçük kalsın, arkada kalanlar çizilmesin */ shell(B); frame(B); B.zone = 'in'; lamps(B); hearth(B, 0, 24.4); kitchen(B); rooms(B); const blanket = [[0.42, 0.18, 0.15], [0.22, 0.30, 0.40], [0.30, 0.36, 0.24], [0.48, 0.40, 0.24]];
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) bunk(B, s * 21.3, 31.2 + i * 2.9, 0, blanket[(i + (s > 0 ? 0 : 2)) % 4]);
    rug(B, 0, 27.4, 0, 3.4, 2.0, [0.40, 0.15, 0.13]); rug(B, -3.6, 24.6, 1.5, 2.4, 1.5, [0.20, 0.26, 0.34]); rug(B, 3.7, 24.2, 1.7, 2.4, 1.5, [0.36, 0.29, 0.16]); rug(B, -5.4, 29.6, 0, 2.4, 1.3, [0.30, 0.20, 0.30]); rug(B, 5.2, 29.6, 0, 2.4, 1.3, [0.22, 0.32, 0.24]); sofa(B, -1.25, 27.7, Math.PI, [0.34, 0.24, 0.18]); sofa(B, 1.25, 27.7, Math.PI, [0.26, 0.30, 0.24]);
    bunting(B, [-21.8, 5.2, 28.6], [-7, 4.9, 28.6], 0.9); bunting(B, [-7, 4.9, 28.6], [7, 4.9, 28.6], 0.8); bunting(B, [7, 4.9, 28.6], [21.8, 5.2, 28.6], 0.9); for (const x of [-7, 7]) B.tube([x, 4.85, 28.6], [x, roofY(x) - 0.1, 28.6], 0.01, 0.01, 3, DARK);
  }

  /** Noktanın dışarıdan ne kadar yalıtıldığı: 0 açık hava, 1 binanın dibi. Yağmur ve rüzgâr sesini boğar. */
  const shelter = (p) => (p.z < FRONT || Math.abs(p.x) > HW ? 0 : U.lerp(0.35, 1, U.smooth(MOUTH, 25, p.z)));

  SS.hall = { build, shelter, HW, FRONT, BACK, LINTEL };
})(window.SS);
