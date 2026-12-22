/**
 * weaponModels.js — Özgün (kurgusal) silah modelleri ve eldivenli eller.
 * Silah uzayı: namlu -z yönünde, namlu ekseni y=0, +x sağ. Her silah hareketli parçalara
 * ayrılır: body (gövde), slide (sürgü/mekanizma/kundak), mag (şarjör).
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L;
  const GUN = { m: L.METAL, c: [0.20, 0.205, 0.22], ec: [0.36, 0.36, 0.38], k: 7, s: 5 }, STEEL = { m: L.METAL, c: [0.36, 0.36, 0.38], ec: [0.68, 0.68, 0.70], k: 7, s: 5 }, POLY = { m: L.PAINT, c: [0.135, 0.135, 0.14], ec: [0.22, 0.22, 0.225], g: 0.5, s: 6 };
  const TAN = { m: L.PAINT, c: [0.42, 0.36, 0.27], ec: [0.54, 0.47, 0.37], g: 0.45, s: 6 }, WOOD = { m: L.WOOD, c: [1, 0.72, 0.50], ec: [1, 0.86, 0.66], g: 1.7, s: 3 }, HOLE = { m: L.PAINT, c: [0.02, 0.02, 0.02], g: 0.1 }, dot = (c) => ({ m: L.PAINT, c, e: 4 });

  /** Üç hareketli parça için yapıcı seti. */
  function parts(fn) { const p = { body: new SS.Builder(), slide: new SS.Builder(), mag: new SS.Builder() }; fn(p.body, p.slide, p.mag); const out = {}; for (const k in p) { const g = p[k].finish()[0]; out[k] = g ? g.geo : null; } return out; }
  /** Ortak parçalar */
  const guard = (b, z, y) => { b.tube([0, y, z], [0, y - 0.03, z + 0.004], 0.0032, 0.0032, 5, POLY); b.tube([0, y - 0.03, z + 0.004], [0, y - 0.03, z + 0.045], 0.0032, 0.0032, 5, POLY); b.tube([0, y - 0.004, z + 0.024], [0, y - 0.022, z + 0.018], 0.003, 0.002, 4, STEEL); };
  const grip = (b, z, y, o) => { b.extrude([[z, y], [z + 0.046, y], [z + 0.074, y - 0.105], [z + 0.026, y - 0.112]], 0.0145, 0.005, o); for (let i = 0; i < 5; i++) b.box(-0.0152, y - 0.03 - i * 0.015, z + 0.014 + i * 0.0042, 0.0152, y - 0.034 - i * 0.015, z + 0.048 + i * 0.0042, POLY); };
  const rail = (b, y, z0, z1) => { b.bbox(0, y, (z0 + z1) / 2, 0.020, 0.005, z1 - z0, 0.0012, GUN); for (let z = z0 + 0.006; z < z1 - 0.004; z += 0.0115) b.bbox(0, y + 0.0042, z, 0.022, 0.0042, 0.0062, 0.0012, GUN); };
  const muzzle = (b, z, r, o) => { b.tube([0, 0, z + 0.045], [0, 0, z], r, r, 10, Object.assign({ cap: 1 }, o)); for (let i = 0; i < 3; i++) for (const s of [1, -1]) b.box(s > 0 ? r * 0.86 : -r * 1.02, -0.0025, z + 0.008 + i * 0.011, s > 0 ? r * 1.02 : -r * 0.86, 0.0025, z + 0.014 + i * 0.011, HOLE); b.tube([0, 0, z - 0.0004], [0, 0, z - 0.0008], r * 0.55, r * 0.55, 10, Object.assign({ cap: 1 }, HOLE)); };

  const BUILD = {
    pistol: () => parts((b, s, m) => {
      s.bbox(0, 0.002, -0.022, 0.0265, 0.031, 0.188, 0.0045, GUN); for (let i = 0; i < 6; i++) for (const q of [1, -1]) s.box(q > 0 ? 0.0128 : -0.0139, -0.009, 0.042 + i * 0.0052, q > 0 ? 0.0139 : -0.0128, 0.013, 0.0442 + i * 0.0052, HOLE);
      s.box(0.004, 0.0120, -0.030, 0.0140, 0.0180, 0.006, HOLE); s.bbox(0, 0.0215, -0.103, 0.0035, 0.008, 0.008, 0.001, GUN); s.quad([-0.0013, 0.0195, -0.0988], [0.0013, 0.0195, -0.0988], [0.0013, 0.0248, -0.0988], [-0.0013, 0.0248, -0.0988], dot([0.3, 1, 0.35]));
      for (const q of [1, -1]) { s.bbox(q * 0.0065, 0.0215, 0.062, 0.0065, 0.008, 0.009, 0.001, GUN); s.quad([q * 0.0065 - 0.0011, 0.0205, 0.0667], [q * 0.0065 + 0.0011, 0.0205, 0.0667], [q * 0.0065 + 0.0011, 0.0232, 0.0667], [q * 0.0065 - 0.0011, 0.0232, 0.0667], dot([0.3, 1, 0.35])); }
      b.tube([0, 0.002, -0.05], [0, 0.002, -0.121], 0.0078, 0.0078, 10, Object.assign({ cap: 1 }, STEEL)); b.tube([0, 0.002, -0.1212], [0, 0.002, -0.1215], 0.005, 0.005, 10, Object.assign({ cap: 1 }, HOLE)); b.bbox(0, -0.0215, -0.032, 0.0245, 0.017, 0.165, 0.004, POLY); b.bbox(0, -0.032, -0.085, 0.018, 0.012, 0.04, 0.003, POLY);
      guard(b, -0.028, -0.026); grip(b, 0.018, -0.022, POLY); m.bbox(0, -0.139, 0.073, 0.027, 0.012, 0.052, 0.003, POLY); m.box(-0.010, -0.135, 0.050, 0.010, -0.04, 0.076, STEEL);
    }),
    smg: () => parts((b, s, m) => {
      b.bbox(0, 0.004, -0.02, 0.038, 0.052, 0.27, 0.007, GUN); b.bbox(0, -0.030, 0.01, 0.032, 0.022, 0.19, 0.004, POLY); b.bbox(0, 0.0, -0.215, 0.040, 0.044, 0.14, 0.008, POLY); for (let i = 0; i < 5; i++) for (const q of [1, -1]) b.box(q > 0 ? 0.0185 : -0.0208, -0.006, -0.272 + i * 0.024, q > 0 ? 0.0208 : -0.0185, 0.006, -0.257 + i * 0.024, HOLE);
      b.tube([0, 0, -0.28], [0, 0, -0.335], 0.0095, 0.0095, 10, STEEL); muzzle(b, -0.375, 0.0125, GUN); rail(b, 0.033, -0.14, 0.095); grip(b, 0.045, -0.035, POLY); guard(b, -0.002, -0.040);
      b.bbox(0, -0.056, -0.057, 0.030, 0.045, 0.05, 0.004, POLY); m.extrude([[-0.078, -0.06], [-0.038, -0.06], [-0.048, -0.235], [-0.086, -0.228]], 0.0115, 0.003, GUN); m.bbox(0, -0.235, -0.067, 0.027, 0.010, 0.045, 0.002, POLY);
      for (const q of [1, -1]) b.tube([q * 0.013, 0.012, 0.11], [q * 0.013, 0.008, 0.29], 0.0045, 0.0045, 6, STEEL); b.bbox(0, -0.022, 0.296, 0.034, 0.105, 0.016, 0.005, POLY); s.bbox(0.0225, 0.012, -0.055, 0.010, 0.010, 0.022, 0.002, STEEL); s.box(0.0186, 0.000, -0.045, 0.0194, 0.020, 0.012, STEEL);
      b.bbox(0, 0.047, 0.070, 0.018, 0.016, 0.014, 0.002, GUN); for (const q of [1, -1]) b.bbox(q * 0.0062, 0.0615, 0.070, 0.0045, 0.014, 0.008, 0.001, GUN); b.bbox(0, 0.047, -0.125, 0.012, 0.016, 0.012, 0.002, GUN); b.bbox(0, 0.0615, -0.125, 0.0028, 0.014, 0.004, 0.0008, GUN); b.quad([-0.0012, 0.0645, -0.1227], [0.0012, 0.0645, -0.1227], [0.0012, 0.068, -0.1227], [-0.0012, 0.068, -0.1227], dot([1, 0.35, 0.1]));
    }),
    shotgun: () => parts((b, s, m) => {
      b.bbox(0, -0.006, 0.02, 0.040, 0.062, 0.215, 0.008, GUN); b.tube([0, 0.008, -0.07], [0, 0.008, -0.60], 0.0125, 0.0115, 12, GUN); b.tube([0, 0.008, -0.6002], [0, 0.008, -0.6008], 0.0088, 0.0088, 12, Object.assign({ cap: 1 }, HOLE)); b.tube([0, -0.024, -0.07], [0, -0.024, -0.545], 0.0118, 0.0118, 10, Object.assign({ cap: 1 }, GUN)); b.bbox(0, -0.008, -0.535, 0.020, 0.050, 0.016, 0.004, GUN);
      b.box(0.0195, -0.004, -0.045, 0.0206, 0.018, 0.045, HOLE); b.bbox(0, 0.026, -0.592, 0.004, 0.010, 0.010, 0.001, STEEL); b.tube([0, 0.0305, -0.590], [0, 0.0305, -0.5855], 0.0024, 0.0024, 6, Object.assign({ cap: 1 }, dot([1, 0.6, 0.15]))); b.bbox(0, 0.027, -0.30, 0.0075, 0.0035, 0.56, 0.0008, GUN);
      b.extrude([[0.125, 0.012], [0.19, -0.004], [0.40, -0.018], [0.405, -0.135], [0.385, -0.140], [0.215, -0.066], [0.180, -0.082], [0.125, -0.040]], 0.0185, 0.007, WOOD); b.bbox(0, -0.078, 0.409, 0.036, 0.125, 0.012, 0.004, POLY); guard(b, 0.055, -0.036);
      s.tube([0, -0.024, -0.24], [0, -0.024, -0.42], 0.0235, 0.0235, 10, Object.assign({ cap: 1 }, WOOD)); for (let i = 0; i < 8; i++) s.tube([0, -0.024, -0.255 - i * 0.02], [0, -0.024, -0.262 - i * 0.02], 0.0248, 0.0248, 10, WOOD); m.tube([0, 0, 0.028], [0, 0, -0.028], 0.0098, 0.0098, 9, { m: L.PAINT, c: [0.7, 0.08, 0.05], cap: 1, g: 0.7 }); m.tube([0, 0, 0.028], [0, 0, 0.018], 0.0103, 0.0103, 9, { m: L.METAL, c: [0.9, 0.7, 0.3], k: 7, cap: 1 });
      for (let i = 0; i < 4; i++) { b.tube([-0.0265, -0.018, -0.02 + i * 0.026], [-0.0265, 0.026, -0.02 + i * 0.026], 0.0095, 0.0095, 8, { m: L.PAINT, c: [0.62, 0.07, 0.05], cap: 1 }); b.tube([-0.0265, -0.026, -0.02 + i * 0.026], [-0.0265, -0.018, -0.02 + i * 0.026], 0.0099, 0.0099, 8, { m: L.METAL, c: [0.9, 0.7, 0.3], k: 7, cap: 1 }); }
    }),
    rifle: () => parts((b, s, m) => {
      b.bbox(0, 0.004, 0.005, 0.038, 0.048, 0.235, 0.006, GUN); b.extrude([[-0.105, -0.018], [0.115, -0.018], [0.112, -0.048], [0.02, -0.052], [-0.018, -0.070], [-0.088, -0.070], [-0.105, -0.05]], 0.0165, 0.004, GUN);
      b.bbox(0, 0.002, -0.235, 0.044, 0.050, 0.24, 0.010, TAN); for (let i = 0; i < 6; i++) for (const q of [1, -1]) b.box(q > 0 ? 0.0205 : -0.0228, -0.008, -0.342 + i * 0.036, q > 0 ? 0.0228 : -0.0205, 0.008, -0.318 + i * 0.036, HOLE);
      b.tube([0, 0, -0.35], [0, 0, -0.475], 0.0088, 0.0082, 10, GUN); muzzle(b, -0.53, 0.0128, GUN); rail(b, 0.031, -0.34, 0.112); grip(b, 0.052, -0.046, TAN); guard(b, 0.005, -0.050);
      b.tube([0, -0.006, 0.12], [0, -0.006, 0.255], 0.0145, 0.0145, 9, GUN); b.extrude([[0.175, 0.020], [0.315, 0.022], [0.325, -0.092], [0.302, -0.096], [0.235, -0.036], [0.175, -0.030]], 0.0165, 0.006, TAN); b.bbox(0, -0.035, 0.327, 0.034, 0.120, 0.012, 0.004, POLY);
      m.extrude([[-0.082, -0.060], [-0.026, -0.060], [-0.034, -0.135], [-0.056, -0.205], [-0.108, -0.190], [-0.090, -0.130]], 0.0118, 0.003, TAN); for (let i = 0; i < 3; i++) m.bbox(0, -0.105 - i * 0.026, -0.060 - i * 0.0065, 0.0265, 0.006, 0.046, 0.001, TAN);
      s.bbox(0, 0.020, 0.128, 0.030, 0.009, 0.020, 0.002, STEEL); s.box(0.0188, -0.004, -0.045, 0.0196, 0.014, 0.020, STEEL);
      // Kırmızı nokta nişangâh: ince çerçeve + ışıyan nokta
      b.bbox(0, 0.043, 0.005, 0.030, 0.012, 0.055, 0.003, GUN); for (const q of [1, -1]) b.bbox(q * 0.0175, 0.066, -0.008, 0.0036, 0.040, 0.022, 0.001, GUN); b.bbox(0, 0.0868, -0.008, 0.0386, 0.0036, 0.022, 0.001, GUN); b.quad([-0.00055, 0.06545, -0.010], [0.00055, 0.06545, -0.010], [0.00055, 0.06655, -0.010], [-0.00055, 0.06655, -0.010], { m: L.PAINT, c: [1, 0.06, 0.04], e: 14 });
    }),
    sniper: () => parts((b, s, m) => {
      b.extrude([[-0.36, 0.004], [0.10, 0.004], [0.13, -0.022], [0.37, -0.012], [0.38, -0.125], [0.35, -0.130], [0.22, -0.066], [0.165, -0.130], [0.120, -0.128], [0.098, -0.052], [-0.10, -0.048], [-0.35, -0.032]], 0.0205, 0.007, WOOD); b.bbox(0, 0.012, 0.005, 0.034, 0.030, 0.20, 0.006, GUN); b.tube([0, 0.012, -0.09], [0, 0.012, -0.66], 0.0125, 0.0092, 10, GUN); b.push(0, 0.012, 0); muzzle(b, -0.71, 0.0135, GUN); b.pop(); b.bbox(0, -0.075, 0.384, 0.040, 0.118, 0.012, 0.004, POLY); guard(b, 0.045, -0.046);
      for (const z of [-0.045, 0.06]) { b.bbox(0, 0.036, z, 0.018, 0.020, 0.016, 0.003, GUN); b.tube([0, 0.062, z - 0.008], [0, 0.062, z + 0.008], 0.0205, 0.0205, 12, Object.assign({ cap: 1 }, GUN)); } b.tube([0, 0.062, -0.11], [0, 0.062, 0.11], 0.0165, 0.0165, 14, GUN); b.tube([0, 0.062, -0.11], [0, 0.062, -0.135], 0.0165, 0.0265, 14, GUN); b.tube([0, 0.062, -0.135], [0, 0.062, -0.205], 0.0265, 0.0265, 14, GUN); b.tube([0, 0.062, -0.2045], [0, 0.062, -0.205], 0.024, 0.024, 14, { m: L.GLASS, c: [0.5, 0.35, 0.8], cap: 1, g: 1.2 }); b.tube([0, 0.062, 0.11], [0, 0.062, 0.165], 0.0165, 0.0225, 14, GUN); b.tube([0, 0.062, 0.165], [0, 0.062, 0.1655], 0.0195, 0.0195, 14, { m: L.GLASS, c: [0.2, 0.25, 0.3], cap: 1, g: 1.2 }); b.tube([0, 0.075, 0.0], [0, 0.090, 0.0], 0.010, 0.010, 10, Object.assign({ cap: 1 }, GUN));
      s.tube([0, 0.014, 0.10], [0, 0.014, 0.16], 0.0098, 0.0098, 9, Object.assign({ cap: 1 }, STEEL)); s.tube([0.004, 0.012, 0.115], [0.048, -0.008, 0.125], 0.0046, 0.0046, 6, STEEL); s.tube([0.044, -0.006, 0.125], [0.062, -0.016, 0.128], 0.0095, 0.0095, 8, Object.assign({ cap: 1 }, STEEL)); m.bbox(0, -0.062, -0.030, 0.028, 0.036, 0.075, 0.003, GUN);
    }),
    // Duvara kurulan ağır makineli: z=0 ayağın mafsalı, kabzalar arkada (+z)
    mgun: () => parts((b, s, m) => {
      b.bbox(0, 0.0, 0.03, 0.074, 0.098, 0.40, 0.007, GUN); b.bbox(0, 0.056, 0.02, 0.066, 0.020, 0.34, 0.006, POLY); for (let i = 0; i < 6; i++) for (const q of [1, -1]) b.tube([q * 0.036, i % 2 ? 0.03 : -0.032, -0.13 + i * 0.062], [q * 0.0395, i % 2 ? 0.03 : -0.032, -0.13 + i * 0.062], 0.0055, 0.0055, 7, Object.assign({ cap: 1 }, STEEL));
      b.tube([0, 0, -0.17], [0, 0, -0.88], 0.0155, 0.0135, 12, STEEL); b.tube([0, 0, -0.17], [0, 0, -0.62], 0.0295, 0.0285, 14, Object.assign({ cap: 1 }, GUN)); for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) { const a = k * 1.0472 + (i % 2) * 0.52; b.push(Math.cos(a) * 0.0286, Math.sin(a) * 0.0286, -0.205 - i * 0.046, 0, 0, a); b.bbox(0, 0, 0, 0.0035, 0.013, 0.026, 0.001, HOLE); b.pop(); }
      muzzle(b, -0.91, 0.021, GUN); b.bbox(0, 0.036, -0.60, 0.010, 0.022, 0.016, 0.002, GUN); b.bbox(0, 0.079, -0.60, 0.0035, 0.066, 0.006, 0.001, GUN); b.quad([-0.0016, 0.1085, -0.5965], [0.0016, 0.1085, -0.5965], [0.0016, 0.1118, -0.5965], [-0.0016, 0.1118, -0.5965], dot([1, 0.42, 0.12]));
      b.bbox(0, 0.074, 0.17, 0.040, 0.018, 0.022, 0.003, GUN); for (const q of [1, -1]) b.bbox(q * 0.0125, 0.099, 0.17, 0.007, 0.034, 0.010, 0.0015, GUN); b.bbox(0, -0.066, 0.0, 0.05, 0.036, 0.09, 0.005, STEEL);
      b.bbox(0, -0.030, 0.245, 0.17, 0.018, 0.024, 0.004, GUN); b.bbox(0, 0.066, 0.245, 0.17, 0.016, 0.022, 0.004, GUN); for (const q of [1, -1]) { b.tube([q * 0.076, -0.075, 0.262], [q * 0.076, 0.070, 0.262], 0.0155, 0.0155, 10, Object.assign({ cap: 1 }, WOOD)); b.tube([q * 0.030, 0.02, 0.236], [q * 0.030, 0.02, 0.262], 0.008, 0.006, 8, Object.assign({ cap: 1 }, STEEL)); }
      s.tube([0.038, 0.012, -0.02], [0.066, 0.012, -0.02], 0.0075, 0.0075, 8, Object.assign({ cap: 1 }, STEEL)); s.bbox(0.038, 0.012, 0.02, 0.004, 0.014, 0.10, 0.001, STEEL);
      const box = { m: L.PAINT, c: [0.24, 0.27, 0.17], ec: [0.36, 0.4, 0.27], g: 0.5, s: 5 }, brass = { m: L.METAL, c: [0.85, 0.62, 0.28], k: 7, cap: 1 }; m.bbox(-0.125, -0.075, 0.0, 0.085, 0.150, 0.215, 0.006, box); m.bbox(-0.125, 0.004, 0.0, 0.092, 0.012, 0.222, 0.004, box); m.bbox(-0.06, -0.05, 0.0, 0.05, 0.02, 0.06, 0.003, GUN); for (let i = 0; i < 5; i++) { const x = -0.112 + i * 0.0165, y = 0.014 + Math.sin(i / 4 * 2.6) * 0.022; m.tube([x, y, 0.034], [x, y, -0.026], 0.0062, 0.0062, 7, brass); m.tube([x, y, -0.026], [x, y, -0.046], 0.0052, 0.0016, 7, Object.assign({}, brass, { c: [0.8, 0.42, 0.22] })); }
    })
  };

  /**
   * Eldivenli kavrayan el üretir.
   * @param {function(number[]):number[]} map El uzayından silah uzayına nokta dönüşümü. @param {number[]} elbow Dirsek yönü (silah uzayı). @param {boolean} trigger İşaret parmağı tetikte mi. @param {number} k Kavrama yarıçapı çarpanı.
   */
  function hand(map, elbow, trigger, k) {
    const P = [], F = (pts, r, z) => { for (let i = 0; i < pts.length - 1; i++) P.push({ a: map(pts[i]), b: map(pts[i + 1]), ra: r, rb: r * 0.94, k: 0.006, zone: z || 'glove' }); };
    P.push({ a: map([0.020 * k, 0.030, 0.026 * k]), b: map([0.020 * k, -0.030, 0.030 * k]), ra: 0.019, rb: 0.018, k: 0.02, zone: 'glove' }, { a: map([0.029 * k, 0.026, 0.010 * k]), b: map([0.029 * k, -0.032, 0.012 * k]), ra: 0.013, rb: 0.012, k: 0.016, zone: 'pad' });
    for (let i = trigger ? 1 : 0; i < 4; i++) { const y = 0.027 - i * 0.0205; F([[0.031 * k, y, 0.002], [0.020 * k, y - 0.001, -0.031 * k], [-0.010 * k, y - 0.002, -0.036 * k], [-0.027 * k, y - 0.002, -0.014 * k]], 0.0104 - (i === 3 ? 0.0012 : 0)); }
    if (trigger) F([[0.031 * k, 0.029, 0.0], [0.026 * k, 0.034, -0.034 * k], [0.008 * k, 0.032, -0.052 * k]], 0.0098);
    F([[0.004, 0.040, 0.036 * k], [-0.022 * k, 0.046, 0.018 * k], [-0.026 * k, 0.043, -0.018 * k]], 0.0118); const w = map([0.018 * k, -0.018, 0.046 * k]), e = [w[0] + elbow[0], w[1] + elbow[1], w[2] + elbow[2]], at = (t) => [0, 1, 2].map((i) => w[i] + (e[i] - w[i]) * t);
    P.push({ a: map([0.020 * k, 0.0, 0.030 * k]), b: at(0.16), ra: 0.024, rb: 0.027, k: 0.02, zone: 'glove' }, { a: at(0.17), b: at(0.23), ra: 0.032, rb: 0.032, k: 0.004, zone: 'cuff' }, { a: at(0.24), b: e, ra: 0.036, rb: 0.050, k: 0.012, zone: 'sleeve' });
    const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of P) for (const q of [[p.a, p.ra], [p.b, p.rb]]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[0][i] - q[1] - 0.012); hi[i] = Math.max(hi[i], q[0][i] + q[1] + 0.012); }
    const m = SS.sdf.mesh(P, lo, hi, 0.0072), n = m.pos.length / 3, nr = SS.sdf.normals(m.pos, m.idx), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), mt = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2], p = SS.sdf.nearest(P, x, y, z), f = SS.U.noise3(x * 60, y * 60, z * 60), sl = p.zone === 'sleeve', c = sl ? [0.19, 0.20, 0.17] : p.zone === 'cuff' ? [0.10, 0.10, 0.10] : p.zone === 'pad' ? [0.23, 0.20, 0.16] : [0.17, 0.15, 0.125];
      const ao = SS.U.clamp(SS.sdf.evalAll(P, x + nr[i * 3] * 0.012, y + nr[i * 3 + 1] * 0.012, z + nr[i * 3 + 2] * 0.012) / 0.011, 0.3, 1); for (let q = 0; q < 3; q++) { col[i * 4 + q] = c[q] * (0.75 + f * 0.5) * ao * 255; m.pos[i * 3 + q] += nr[i * 3 + q] * (sl ? (SS.U.noise3(x * 26, y * 26, z * 26) - 0.5) * 0.013 : 0); } col[i * 4 + 3] = 255;
      const ax = Math.abs(nr[i * 3]) > 0.6; uv[i * 2] = (ax ? z : x) * 5; uv[i * 2 + 1] = y * 5 + (ax ? 0 : z * 2); mt[i * 4] = L.CLOTH; mt[i * 4 + 2] = sl ? 90 : 220;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(SS.sdf.normals(m.pos, m.idx), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('mat', new THREE.BufferAttribute(mt, 4, false)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(m.idx), 1)); return g;
  }

  /** Silaha göre el yerleşimleri: grip = sağ el kavrama merkezi, left = sol el merkezi ve kavrama kalınlığı. */
  const HANDS = {
    pistol: { grip: [0, -0.062, 0.052], tilt: 0.26, left: 'cup' }, smg: { grip: [0, -0.077, 0.080], tilt: 0.26, left: [0, -0.006, -0.205], k: 1.0 }, shotgun: { grip: [0, -0.052, 0.170], tilt: 1.05, left: [0, -0.026, -0.33], k: 1.05 }, rifle: { grip: [0, -0.088, 0.087], tilt: 0.26, left: [0, -0.004, -0.250], k: 1.05 }, sniper: { grip: [0, -0.070, 0.135], tilt: 0.5, left: [0, -0.020, -0.200], k: 1.0 }, mgun: { grip: [0.076, -0.002, 0.262], tilt: 0.06, left: 'mirror' }
  };
  /** Bir silahın sağ ve sol el geometrileri. */
  function handsFor(id) {
    const h = HANDS[id], c = Math.cos(h.tilt), s = Math.sin(h.tilt), g = h.grip; const tilt = (p) => [g[0] + p[0], g[1] + p[1] * c - p[2] * 0.0 * s + p[2] * s * 0.35, g[2] + p[2] - p[1] * s]; const right = hand(tilt, [0.085, -0.13, 0.26], true, 0.88);
    if (h.left === 'mirror') return { right, left: hand((p) => { const q = tilt(p); return [-q[0], q[1], q[2]]; }, [-0.085, -0.13, 0.26], true, 0.88) }; // iki kabzalı sabit silah
    if (h.left === 'cup') return { right, left: hand((p) => { const q = tilt([-p[0] * 1.32, p[1] * 0.96 - 0.012, p[2] * 1.30 - 0.004]); return q; }, [-0.16, -0.12, 0.24], false, 0.98) };
    // Sol el: avuç yukarı, el kundağını alttan kavrar
    const l = h.left; return { right, left: hand((p) => [l[0] + p[0], l[1] - p[2], l[2] - p[1]], [-0.16, -0.17, 0.19], false, h.k) };
  }

  /** Lazer kutusunun yeri: [x, y, z]. */
  const LASER = { pistol: [0, -0.046, -0.085], smg: [0.029, 0.004, -0.225], shotgun: [0.023, 0.008, -0.480], rifle: [0.032, 0.006, -0.275] };
  /** Namlu ağzı: [y, z, susturucu yarıçapı]. */
  const MUZ = { pistol: [0.002, -0.119, 0.0145], smg: [0, -0.350, 0.0170], rifle: [0, -0.505, 0.0180], sniper: [0.012, -0.685, 0.0195] };
  /** Eklenti parçaları; her biri silah uzayında tek geometri üretir. */
  const MODS = {
    suppressor(b, id) { const [y, z, r] = MUZ[id], e = SS.weapons.DEF[id].muz[2] - SS.mods.SUP_LEN[id]; b.tube([0, y, z], [0, y, z - 0.012], r * 0.8, r, 14, Object.assign({ cap: 1 }, GUN)); b.tube([0, y, z - 0.012], [0, y, e + 0.004], r, r, 14, POLY); b.tube([0, y, e + 0.004], [0, y, e], r, r * 0.86, 14, Object.assign({ cap: 1 }, GUN)); for (let i = 0; i < 3; i++) b.tube([0, y, z - 0.030 - i * 0.008], [0, y, z - 0.034 - i * 0.008], r * 1.03, r * 1.03, 14, GUN); b.tube([0, y, e - 0.0002], [0, y, e - 0.0006], r * 0.36, r * 0.36, 10, Object.assign({ cap: 1 }, HOLE)); },
    choke(b) { b.tube([0, 0.008, -0.585], [0, 0.008, -0.640], 0.0150, 0.0158, 14, Object.assign({ cap: 1 }, STEEL)); for (let i = 0; i < 5; i++) { const a = i * 1.2566; b.bbox(Math.cos(a) * 0.0152, 0.008 + Math.sin(a) * 0.0152, -0.618, 0.004, 0.004, 0.026, 0.0008, HOLE); } b.tube([0, 0.008, -0.6402], [0, 0.008, -0.6406], 0.0088, 0.0088, 12, Object.assign({ cap: 1 }, HOLE)); },
    laser(b, id) { const [x, y, z] = LASER[id]; b.bbox(x, y, z, 0.017, 0.018, 0.056, 0.003, POLY); b.tube([x, y, z - 0.028], [x, y, z - 0.031], 0.0055, 0.0055, 10, Object.assign({ cap: 1 }, GUN)); b.tube([x, y, z - 0.0312], [x, y, z - 0.0316], 0.0034, 0.0034, 8, { m: L.PAINT, c: [1, 0.05, 0.04], e: 5, cap: 1 }); b.bbox(x, y + 0.0102, z + 0.012, 0.006, 0.003, 0.010, 0.001, STEEL); },
    grip(b, id) { const [y, z] = id === 'rifle' ? [-0.022, -0.325] : [-0.021, -0.268]; b.bbox(0, y - 0.004, z + 0.008, 0.024, 0.008, 0.052, 0.002, GUN); b.extrude([[z - 0.012, y - 0.006], [z + 0.022, y - 0.006], [z + 0.014, y - 0.082], [z - 0.014, y - 0.082]], 0.0125, 0.005, POLY); for (let i = 0; i < 4; i++) b.bbox(0, y - 0.024 - i * 0.014, z + 0.003 - i * 0.001, 0.0275, 0.004, 0.028, 0.001, GUN); },
    extmag(b, id) {
      if (id === 'pistol') { b.bbox(0, -0.164, 0.079, 0.025, 0.040, 0.047, 0.003, POLY); b.bbox(0, -0.187, 0.082, 0.029, 0.010, 0.053, 0.003, GUN); } else if (id === 'smg') { b.extrude([[-0.086, -0.234], [-0.048, -0.238], [-0.057, -0.312], [-0.095, -0.305]], 0.0115, 0.003, GUN); b.bbox(0, -0.312, -0.076, 0.027, 0.010, 0.045, 0.002, POLY); } else if (id === 'rifle') { b.extrude([[-0.107, -0.186], [-0.055, -0.201], [-0.084, -0.268], [-0.136, -0.248]], 0.0118, 0.003, TAN); b.extrude([[-0.139, -0.246], [-0.081, -0.268], [-0.085, -0.278], [-0.143, -0.256]], 0.0140, 0.002, POLY); }
      else if (id === 'sniper') { b.bbox(0, -0.098, -0.030, 0.0275, 0.040, 0.072, 0.003, GUN); b.bbox(0, -0.120, -0.030, 0.031, 0.008, 0.078, 0.002, POLY); } else { b.tube([0, -0.024, -0.540], [0, -0.024, -0.590], 0.0128, 0.0128, 12, Object.assign({ cap: 1 }, STEEL)); b.tube([0, -0.024, -0.553], [0, -0.024, -0.558], 0.0138, 0.0138, 12, GUN); }
    }
  };
  /** Bir silahın eklenti geometrisini üretir. @param {string} id silah @param {string} mod eklenti */
  function modGeo(id, mod) { const b = new SS.Builder(); MODS[mod](b, id); return b.finish()[0].geo; }

  SS.weaponModels = { BUILD, handsFor, modGeo };
})(window.SS);
