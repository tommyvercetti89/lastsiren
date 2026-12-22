/**
 * fighterModel.js — Duvarı oyuncuyla birlikte savunan kurtulanların gövde modelleri (3 görünüm × 3 ayrıntı düzeyi).
 * İskelet zombilerle aynıdır (zombieModel.BONES); farklı olan yalnızca gövde ilkelleri ve renklerdir.
 * Eller silahı kavrayacak biçimde yarı kapalıdır; parmakların yönü fighterPose.js'teki HAND eksenleriyle uyumludur.
 */
(function (SS) {
  'use strict';
  const M = SS.zombieModel, B = M.B, BONES = M.BONES, L = SS.textures.L, U = SS.U, A = Math.SQRT1_2;

  /**
   * Görünümler. hat: beanie|cap|helmet, beard: sakal, pack: sırt çantası, tail: toplu saç.
   * shirt açık gridir; asıl renk kişiye göre gölgelendiricide çarpılır (bkz. fighters.js TINTS).
   */
  const LOOKS = [
    { shirt: [0.60, 0.60, 0.58], pants: [0.27, 0.28, 0.23], vest: [0.25, 0.26, 0.20], skin: [0.72, 0.57, 0.48], hair: [0.15, 0.10, 0.07], hatC: [0.20, 0.21, 0.23], hat: 'beanie', beard: true, bulk: 1.02 },
    { shirt: [0.62, 0.60, 0.57], pants: [0.24, 0.26, 0.32], vest: [0.28, 0.25, 0.20], skin: [0.76, 0.61, 0.52], hair: [0.20, 0.14, 0.09], hatC: [0.29, 0.25, 0.19], hat: 'cap', tail: true, bulk: 0.88 },
    { shirt: [0.58, 0.58, 0.57], pants: [0.30, 0.26, 0.21], vest: [0.20, 0.22, 0.20], skin: [0.52, 0.37, 0.28], hair: [0.07, 0.06, 0.05], hatC: [0.27, 0.30, 0.22], hat: 'helmet', pack: true, scarf: true, bulk: 0.98 }
  ];
  /** Baş kutusunda ayrıntılı örülecek bölgeler ve kutunun üst köşesi (şapka siperi sığsın). */
  const HEAD = { zones: { hat: 1, brim: 1, brow: 1, lip: 1, ear: 1 }, hi: [0.14, 1.87, 0.24] };

  /** Bir görünümün SDF ilkel listesi. */
  function prims(o) {
    const P = [], w = o.bulk, sw = Math.sqrt(w), torso = [B.pelvis, B.spine, B.chest], hd = [B.head];
    const cap = (a, b, ra, rb, zone, bones, k, ex) => P.push(Object.assign({ a, b, ra, rb, zone, bones, k: k || 0.03 }, ex)), ell = (c, r, zone, bones, k, ex) => P.push(Object.assign({ c, r, zone, bones, k: k || 0.03 }, ex));
    // Gövde: kalça, belden aşağı inen mont, göğüs
    ell([0, 0.94, -0.004], [0.150 * w, 0.115, 0.112 * w], 'legs', [B.pelvis], 0.04); ell([0, 1.00, 0], [0.163 * w, 0.090, 0.126 * w], 'torso', [B.pelvis, B.spine], 0.04); ell([0, 1.12, 0.006], [0.146 * w, 0.15, 0.114 * w], 'torso', torso, 0.06); ell([0, 1.30, -0.004], [0.170 * w, 0.180, 0.120 * w], 'torso', torso, 0.06);
    // Taktik yelek, ön cepler, omuz askıları, kemer
    ell([0, 1.265, 0.004], [0.166 * w, 0.150, 0.146 * w], 'vest', torso, 0.012); for (const x of [-0.078, -0.026, 0.026, 0.078]) cap([x * w, 1.185, 0.142 * w - Math.abs(x) * 0.28], [x * w, 1.265, 0.148 * w - Math.abs(x) * 0.28], 0.0245, 0.0235, 'pouch', [B.chest, B.spine], 0.006);
    cap([-0.125 * w, 1.035, 0.03], [0.125 * w, 1.035, 0.03], 0.017, 0.017, 'belt', [B.pelvis, B.spine], 0.01);
    if (o.pack) { ell([0, 1.27, -0.190], [0.125, 0.175, 0.080], 'pack', [B.chest, B.spine], 0.012); cap([-0.09, 1.10, -0.20], [0.09, 1.10, -0.20], 0.046, 0.046, 'roll', [B.spine], 0.008); }
    if (o.scarf) { cap([-0.052, 1.488, 0.030], [0.052, 1.478, 0.034], 0.046, 0.046, 'scarf', [B.neck, B.chest], 0.03); cap([-0.05, 1.492, -0.045], [0.05, 1.492, -0.045], 0.044, 0.044, 'scarf', [B.neck, B.chest], 0.03); } else { cap([-0.056, 1.468, 0.020], [0.056, 1.468, 0.020], 0.034, 0.034, 'torso', [B.chest, B.neck], 0.03); cap([-0.05, 1.485, -0.045], [0.05, 1.485, -0.045], 0.036, 0.036, 'torso', [B.chest, B.neck], 0.03); }
    for (const s of [1, -1]) {
      const l = s > 0, arm = l ? B.armL : B.armR, thigh = l ? B.thighL : B.thighR, j = (b) => BONES[b].j, e = (b) => BONES[b].e;
      cap([s * 0.05, 1.445, -0.012], [s * 0.165 * sw, 1.432, -0.005], 0.054 * w, 0.053 * w, 'torso', [B.chest, arm], 0.05); cap([s * 0.082 * w, 1.40, 0.092 * w], [s * 0.076 * w, 1.462, -0.02], 0.021, 0.021, 'strap', [B.chest], 0.008); cap([s * 0.076 * w, 1.462, -0.02], [s * 0.082 * w, 1.38, -0.115 * w], 0.021, 0.021, 'strap', [B.chest], 0.008);
      cap(j(arm), e(arm), 0.056 * w, 0.049 * w, 'arm', [B.chest, arm, arm + 1], 0.03); cap(j(arm + 1), e(arm + 1), 0.050 * w, 0.036, 'arm', [arm, arm + 1, arm + 2], 0.02);
      // Eldivenli el: d parmak yönü, n avuç içinin baktığı yön; parmaklar avuca doğru yarı kapalı
      const h = j(arm + 2), at = (t, z, n) => [h[0] + s * A * t - s * A * n, h[1] - A * t - A * n, h[2] + z]; cap(at(-0.035, 0, 0), at(0.012, 0, 0), 0.036, 0.031, 'cuff', [arm + 1, arm + 2], 0.006); cap(at(0.022, -0.012, 0), at(0.076, -0.006, 0.002), 0.026, 0.028, 'hand', [arm + 2], 0.02); cap(at(0.030, 0.014, 0), at(0.074, 0.012, 0.002), 0.022, 0.024, 'hand', [arm + 2], 0.02);
      for (let i = 0; i < 4; i++) { const z = 0.031 - i * 0.0205, k = i === 3 ? 0.88 : 1; cap(at(0.084, z, 0.004), at(0.084 + 0.026 * k, z, 0.030), 0.0118 * k, 0.0112 * k, 'hand', [arm + 2], 0.006); cap(at(0.084 + 0.026 * k, z, 0.030), at(0.084 + 0.004 * k, z, 0.060), 0.0112 * k, 0.0100 * k, 'hand', [arm + 2], 0.006); }
      cap(at(0.030, 0.032, 0.012), at(0.066, 0.046, 0.034), 0.0145, 0.0115, 'hand', [arm + 2], 0.012);
      // Bacak: kargo pantolon, dizlik, bot
      cap(j(thigh), [s * 0.105, 0.50, 0.004], 0.090 * w, 0.064 * w, 'legs', [B.pelvis, thigh, thigh + 1], 0.035); cap([s * 0.105, 0.50, 0.004], [s * 0.109, 0.20, -0.006], 0.065 * w, 0.056 * w, 'legs', [thigh, thigh + 1], 0.03); ell([s * 0.168 * w, 0.72, 0.006], [0.026, 0.070, 0.052], 'pocket', [thigh], 0.012); ell([s * 0.106, 0.505, 0.050 * w], [0.046, 0.062, 0.028], 'pad', [thigh, thigh + 1], 0.006);
      cap([s * 0.109, 0.235, -0.006], [s * 0.11, 0.075, -0.008], 0.058, 0.052, 'shoe', [thigh + 1, thigh + 2], 0.02); cap([s * 0.11, 0.054, -0.044], [s * 0.118, 0.046, 0.128], 0.050, 0.045, 'shoe', [thigh + 2], 0.02); cap([s * 0.11, 0.016, -0.05], [s * 0.118, 0.016, 0.132], 0.047, 0.046, 'sole', [thigh + 2], 0.006);
      // Yüz: elmacık, kulak, göz
      ell([s * 0.042, 1.630, 0.068], [0.023, 0.020, 0.021], 'face', hd, 0.02); ell([s * 0.081, 1.645, -0.004], [0.010, 0.027, 0.017], 'ear', hd, 0.008); ell([s * 0.030, 1.656, 0.108], [0.018, 0.0105, 0.019], 'socket', hd, 0, { sub: true }); ell([s * 0.030, 1.655, 0.0825], [0.0125, 0.0115, 0.0125], 'eye', hd, 0.002, { pri: 0.0035 }); cap([s * 0.014, 1.677, 0.098], [s * 0.046, 1.678, 0.084], 0.0085, 0.0070, 'brow', hd, 0.010);
    }
    // Boyun, baş, burun, kapalı ağız, çene
    cap([0, 1.47, -0.018], [0, 1.60, -0.002], 0.058 * sw, 0.052 * sw, 'face', [B.chest, B.neck, B.head], 0.03); ell([0, 1.690, -0.006], [0.079, 0.094, 0.098], 'head', hd, 0.02); ell([0, 1.632, 0.036], [0.062, 0.080, 0.067], 'face', hd, 0.03); cap([0, 1.664, 0.098], [0, 1.633, 0.116], 0.0085, 0.0125, 'face', hd, 0.012);
    cap([-0.022, 1.576, 0.072], [0.022, 1.576, 0.072], 0.024, 0.024, 'jaw', hd, 0.016); for (const s of [1, -1]) cap([s * 0.048, 1.605, 0.02], [s * 0.028, 1.578, 0.066], 0.018, 0.020, 'jaw', hd, 0.02); cap([-0.017, 1.6045, 0.099], [0.017, 1.6045, 0.099], 0.0072, 0.0072, 'lip', hd, 0.006);
    if (o.beard) { ell([0, 1.572, 0.074], [0.046, 0.030, 0.036], 'beard', hd, 0.012); for (const s of [1, -1]) cap([s * 0.066, 1.635, 0.016], [s * 0.036, 1.582, 0.066], 0.014, 0.020, 'beard', hd, 0.012); }
    if (o.tail) { cap([0, 1.70, -0.095], [0, 1.60, -0.125], 0.030, 0.026, 'hair', hd, 0.02); cap([0, 1.60, -0.125], [0, 1.47, -0.118], 0.026, 0.012, 'hair', hd, 0.01); for (const s of [1, -1]) cap([s * 0.072, 1.69, 0.006], [s * 0.074, 1.655, 0.004], 0.017, 0.010, 'hair', hd, 0.01); }
    // Şapkalar
    if (o.hat === 'beanie') { ell([0, 1.715, -0.010], [0.091, 0.092, 0.108], 'hat', hd, 0.004); cap([-0.05, 1.694, 0.066], [0.05, 1.694, 0.066], 0.024, 0.024, 'hat', hd, 0.03); cap([-0.05, 1.680, -0.080], [0.05, 1.680, -0.080], 0.026, 0.026, 'hat', hd, 0.03); } else if (o.hat === 'cap') { ell([0, 1.716, -0.008], [0.088, 0.084, 0.106], 'hat', hd, 0.004); for (const x of [-0.045, -0.015, 0.015, 0.045]) cap([x, 1.703, 0.075], [x * 0.9, 1.690 - Math.abs(x) * 0.12, 0.165 - Math.abs(x) * 0.5], 0.0095, 0.0070, 'brim', hd, 0.016); } else { ell([0, 1.712, -0.010], [0.105, 0.102, 0.124], 'hat', hd, 0.004); cap([-0.070, 1.700, 0.082], [0.070, 1.700, 0.082], 0.012, 0.012, 'hat', hd, 0.02); for (const s of [1, -1]) { cap([s * 0.092, 1.67, 0.0], [s * 0.030, 1.562, 0.058], 0.0065, 0.0065, 'strap', hd, 0.004); cap([s * 0.090, 1.668, -0.055], [s * 0.092, 1.664, 0.020], 0.013, 0.012, 'hat', hd, 0.03); } }
    return P;
  }

  /** Bölgelerin malzeme grupları. İki grubun sınırında renkler oranlı karışır; böylece kenarlar üçgen basamaklarını izlemez. */
  const GROUP = { torso: 'shirt', arm: 'shirt', legs: 'pants', pocket: 'pants', vest: 'gear', pouch: 'gear', strap: 'gear', belt: 'gear', pack: 'pack', roll: 'pack', scarf: 'scarf', pad: 'pad', shoe: 'shoe', sole: 'shoe', hand: 'glove', cuff: 'glove', hat: 'hat', brim: 'hat', hair: 'hair', beard: 'hair', brow: 'hair' }, group = (z) => GROUP[z] || 'skin';
  /** Bir malzemenin noktadaki görünümü. c: renk, tint: kişinin mont rengiyle çarpılsın mı, cloth: kumaş dokusu mu, puff: kabarıklık (m), gl: parlaklık. */
  function material(g, zone, o, x, y, z, n, n2) {
    const m = { c: [0, 0, 0], tint: 0, cloth: 1, puff: 0, gl: 110 }, set = (c, lo, k) => { m.c = c.map((q) => q * (lo + n * k)); }, fold = (a) => { m.puff = 0.005 + (n - 0.5) * 0.026 * a; };
    if (g === 'shirt') { set(o.shirt, 0.78, 0.34); m.tint = 1; fold(0.9); } else if (g === 'pants') { set(o.pants, 0.78, 0.34); fold(zone === 'legs' ? 0.9 : 0.4); } else if (g === 'gear') { set(o.vest, zone === 'pouch' ? 1.0 : zone === 'vest' ? 0.86 : 0.66, 0.28); m.puff = (n - 0.5) * 0.004; } else if (g === 'pack') { set(zone === 'roll' ? [0.36, 0.33, 0.27] : [0.27, 0.25, 0.18], 0.8, 0.34); fold(0.4); } else if (g === 'scarf') { set([0.25, 0.27, 0.24], 0.75, 0.5); fold(1.2); }
    else if (g === 'pad') { set([0.13, 0.13, 0.125], 0.9, 0.2); m.gl = 170; } else if (g === 'shoe') { set(zone === 'sole' ? [0.07, 0.065, 0.06] : [0.17, 0.135, 0.10], 0.8, 0.4); m.gl = 160; } else if (g === 'glove') { set(zone === 'cuff' ? [0.12, 0.12, 0.12] : [0.17, 0.155, 0.13], 0.8, 0.4); m.gl = 150; } else if (g === 'hat') { set(o.hatC, 0.85, 0.3); m.gl = o.hat === 'helmet' ? 150 : 90; if (o.hat === 'beanie') m.puff = (n2 - 0.5) * 0.005; } else if (g === 'hair') { m.c = o.hair.map((q) => q * (0.7 + n2 * 0.7)); m.puff = zone === 'brow' ? 0 : (n2 - 0.4) * 0.010; }
    else { // ten: yanaklarda hafif kızarıklık, çenede gölge
      m.cloth = 0; m.gl = 105; set(o.skin, 0.86, 0.12); const red = U.smooth(0.045, 0.010, Math.hypot(Math.abs(x) - 0.042, y - 1.626)) * 0.05 + (zone === 'ear' ? 0.04 : 0); m.c = [m.c[0], m.c[1] * (1 - red), m.c[2] * (1 - red)]; if (zone === 'lip') m.c = [m.c[0] * 0.86, m.c[1] * 0.72, m.c[2] * 0.73]; else if (zone === 'socket') m.c = m.c.map((q) => q * 0.9); else if (zone === 'jaw' && !o.tail) m.c = m.c.map((q) => q * 0.93);
    } return m;
  }

  /**
   * Köşenin rengi, dokusu, parlaklığı ve kumaş kabarıklığı. zombieModel.style'dan farkı: en yakın iki malzeme
   * hücre boyuna göre oranlanır (tint ve cloth 0..1 arasında değişir).
   */
  function style(p, o, x, y, z) {
    const n = U.noise3(x * 11 + 3, y * 11, z * 11 + 7), n2 = U.noise3(x * 32, y * 32 + 5, z * 32), dirt = U.noise3(x * 5 + 4, y * 5 + 8, z * 5), cell = y > 1.5 && Math.abs(x) < 0.15 ? o.cell[1] : o.cell[0], near = {}; if (p.zone === 'eye') return { c: [0.8, 0.78, 0.74], lay: L.SKIN, kind: 8, puff: 0, gl: 220, tint: 0, cloth: 0 };
    for (const q of o.list) { if (q.sub) continue; const g = group(q.zone), d = SS.sdf.primDist(q, x, y, z) - (q.pri || 0); if (!near[g] || d < near[g].d) near[g] = { g, d, zone: q.zone }; } const crown = y - (1.70 - Math.max(0, -z) * 1.1); if (near.skin && near.skin.zone === 'head') { near.hair = { g: 'hair', d: near.skin.d - crown * 0.8, zone: 'hair' }; } // şapkanın altından görünen saç
    const by = Object.values(near).sort((a, b) => a.d - b.d), a = material(by[0].g, by[0].zone, o, x, y, z, n, n2), k = by[1] ? 0.5 + 0.5 * U.clamp((by[1].d - by[0].d) / (cell * 1.5), 0, 1) : 1; let c = a.c, tint = a.tint, cloth = a.cloth;
    if (k < 1) { const b = material(by[1].g, by[1].zone, o, x, y, z, n, n2); c = c.map((q, i) => U.lerp(b.c[i], q, k)); tint = U.lerp(b.tint, tint, k); cloth = U.lerp(b.cloth, cloth, k); }
    if (cloth > 0.5 && dirt > 0.62 && by[0].g !== 'hair') { const q = U.smooth(0.62, 0.8, dirt) * 0.4; c = c.map((e, i) => U.lerp(e, [0.20, 0.17, 0.13][i], q)); } if (y < 0.55) { const q = 0.35 * U.smooth(0.55, 0.05, y) * (0.5 + n); c = c.map((e, i) => U.lerp(e, [0.17, 0.145, 0.11][i], q)); } // çamur
    return { c, lay: cloth > 0.5 ? L.CLOTH : L.SKIN, kind: 0, puff: a.puff * (2 * k - 1), gl: a.gl, tint, cloth };
  }

  /**
   * Bütün görünümleri üretir.
   * @param {function(number):Promise} progress @returns {Promise<THREE.InstancedBufferGeometry[][]>} [görünüm][ayrıntı düzeyi]
   */
  async function build(progress) {
    const levels = [[0.026, 0.0105, 0.0105], [0.042, 0.022, 0.024], [0.062, 0.062, 0.062]], out = []; let n = 0;
    for (const o of LOOKS) { const lods = [], full = Object.assign({ prims, style, head: HEAD }, o); full.list = prims(o); for (const c of levels) { full.cell = c; lods.push(M.geometry(full, c)); await progress(++n / (LOOKS.length * levels.length)); } out.push(lods); } return out;
  }
  SS.fighterModel = { LOOKS, build };
})(window.SS);
