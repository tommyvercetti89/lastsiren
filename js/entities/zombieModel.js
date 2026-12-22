/**
 * zombieModel.js — Zombi iskeleti ve gövde modelleri (4 görünüm × 3 ayrıntı düzeyi).
 * Model +z yönüne bakar, bağlama duruşunda kollar 45° açıktır.
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L, U = SS.U, S = SS.sdf;
  const A = Math.SQRT1_2;
  /** Kemikler: [ad, üst kemik, eklem konumu, uç noktası] */
  const BONES = [
    ['pelvis', -1, [0, 0.95, 0], [0, 1.08, 0]], ['spine', 0, [0, 1.10, 0], [0, 1.26, 0]], ['chest', 1, [0, 1.28, 0], [0, 1.46, 0]], ['neck', 2, [0, 1.49, -0.01], [0, 1.57, 0]], ['head', 3, [0, 1.575, 0], [0, 1.76, 0.01]], ['jaw', 4, [0, 1.61, 0.02], [0, 1.585, 0.09]],
    ['armL', 2, [0.18, 1.43, 0], [0.18 + 0.27 * A, 1.43 - 0.27 * A, 0]], ['foreL', 6, [0.18 + 0.27 * A, 1.43 - 0.27 * A, 0], [0.18 + 0.52 * A, 1.43 - 0.52 * A, 0]], ['handL', 7, [0.18 + 0.52 * A, 1.43 - 0.52 * A, 0], [0.18 + 0.69 * A, 1.43 - 0.69 * A, 0]],
    ['armR', 2, [-0.18, 1.43, 0], [-0.18 - 0.27 * A, 1.43 - 0.27 * A, 0]], ['foreR', 9, [-0.18 - 0.27 * A, 1.43 - 0.27 * A, 0], [-0.18 - 0.52 * A, 1.43 - 0.52 * A, 0]], ['handR', 10, [-0.18 - 0.52 * A, 1.43 - 0.52 * A, 0], [-0.18 - 0.69 * A, 1.43 - 0.69 * A, 0]],
    ['thighL', 0, [0.095, 0.92, 0], [0.105, 0.50, 0]], ['shinL', 12, [0.105, 0.50, 0], [0.11, 0.09, -0.01]], ['footL', 13, [0.11, 0.09, -0.01], [0.115, 0.03, 0.14]],
    ['thighR', 0, [-0.095, 0.92, 0], [-0.105, 0.50, 0]], ['shinR', 15, [-0.105, 0.50, 0], [-0.11, 0.09, -0.01]], ['footR', 16, [-0.11, 0.09, -0.01], [-0.115, 0.03, 0.14]]
  ].map((b) => ({ name: b[0], parent: b[1], j: b[2], e: b[3] }));
  const B = {}; BONES.forEach((b, i) => { B[b.name] = i; });

  /** Görünüm tanımları: renkler, beden, kıyafet. */
  const LOOKS = [
    { shirt: [0.62, 0.62, 0.60], pants: [0.24, 0.27, 0.34], skin: [0.56, 0.55, 0.45], hair: [0.10, 0.08, 0.06], sleeve: 0.55, hairY: 1.70, bulk: 1.0, belly: 0.03 },
    { shirt: [0.55, 0.55, 0.55], pants: [0.33, 0.29, 0.23], skin: [0.50, 0.54, 0.47], hair: [0.32, 0.30, 0.27], sleeve: 1.9, hairY: 1.755, bulk: 0.93, belly: 0, open: true },
    { shirt: [0.60, 0.58, 0.55], pants: [0.17, 0.17, 0.18], skin: [0.60, 0.52, 0.45], hair: [0.17, 0.09, 0.05], sleeve: 1.4, hairY: 1.69, bulk: 0.88, belly: 0, long: true },
    { shirt: [0.42, 0.38, 0.33], pants: [0.23, 0.22, 0.20], skin: [0.58, 0.46, 0.42], hair: [0.1, 0.08, 0.07], sleeve: 0.1, hairY: 1.80, bulk: 1.42, belly: 0.09, brute: true }
  ];

  /** Bir görünümün SDF ilkel listesini kurar. */
  function primitives(o) {
    const P = [], w = o.bulk, torso = [B.pelvis, B.spine, B.chest];
    const cap = (a, b, ra, rb, zone, bones, k, ex) => P.push(Object.assign({ a, b, ra, rb, zone, bones, k: k || 0.035 }, ex)), ell = (c, r, zone, bones, k, ex) => P.push(Object.assign({ c, r, zone, bones, k: k || 0.035 }, ex));
    // Gövde
    ell([0, 0.95, -0.005], [0.150 * w, 0.115, 0.108 * w], 'legs', [B.pelvis], 0.04); ell([0, 1.10, 0.012 + o.belly * 0.5], [0.132 * w + o.belly, 0.15, 0.10 * w + o.belly], 'torso', torso, 0.06); ell([0, 1.29, -0.006], [0.160 * w, 0.185, 0.112 * w], 'torso', torso, 0.06);
    for (const s of [1, -1]) {
      const L1 = s > 0, arm = L1 ? B.armL : B.armR, thigh = L1 ? B.thighL : B.thighR, j = (b) => BONES[b].j, e = (b) => BONES[b].e;
      cap([s * 0.05, 1.445, -0.012], [s * 0.165 * Math.sqrt(w), 1.432, -0.005], 0.052 * w, 0.056 * w, 'torso', [B.chest, arm], 0.05); ell([s * 0.075, 1.33, 0.055 * w], [0.07 * w, 0.06, 0.05 * w], 'torso', [B.chest], 0.05);
      cap(j(arm), e(arm), 0.054 * w, 0.042 * w, 'arm', [B.chest, arm, arm + 1], 0.03, { s }); cap(j(arm + 1), e(arm + 1), 0.044 * w, 0.028 * w, 'fore', [arm, arm + 1, arm + 2], 0.02, { s });
      // El: avuç + pençe gibi kıvrık parmaklar
      const h = j(arm + 2), d = [s * A, -A, 0], at = (t, z, f) => [h[0] + d[0] * t + (f || 0) * -s * A, h[1] + d[1] * t - (f || 0) * A, h[2] + z];
      const hw = o.brute ? 1.35 : 1; cap(at(0.02, -0.012), at(0.075 * hw, 0.016), 0.025 * hw, 0.028 * hw, 'hand', [arm + 2], 0.02);
      for (let i = 0; i < 4; i++) { const z = (-0.030 + i * 0.020) * hw, l = (i === 0 || i === 3 ? 0.058 : 0.07) * hw; cap(at(0.085 * hw, z), at(0.085 * hw + l * 0.6, z * 1.25, 0.012), 0.0105 * hw, 0.009 * hw, 'hand', [arm + 2], 0.008); cap(at(0.085 * hw + l * 0.6, z * 1.25, 0.012), at(0.085 * hw + l, z * 1.3, 0.042), 0.009 * hw, 0.006, 'nail', [arm + 2], 0.006); }
      cap(at(0.035, 0.03), at(0.085, 0.062, 0.02), 0.012 * hw, 0.008, 'hand', [arm + 2], 0.012);
      cap(j(thigh), [s * 0.105, 0.50, 0.004], 0.083 * w, 0.058 * w, 'legs', [B.pelvis, thigh, thigh + 1], 0.035, { s }); cap([s * 0.105, 0.50, 0.004], e(thigh + 1), 0.060 * w, 0.045 * w, 'shin', [thigh, thigh + 1, thigh + 2], 0.03, { s });
      cap([s * 0.11, 0.052, -0.04], [s * 0.118, 0.042, 0.125], 0.046 * w, 0.040 * w, 'shoe', [thigh + 2], 0.02);
      // Yüz
      ell([s * 0.044, 1.632, 0.066], [0.021, 0.017, 0.02], 'face', [B.head], 0.02); ell([s * 0.081, 1.645, -0.004], [0.010, 0.027, 0.017], 'face', [B.head], 0.008);
      ell([s * 0.030, 1.657, 0.106], [0.019, 0.015, 0.024], 'socket', [B.head], 0, { sub: true }); ell([s * 0.030, 1.655, 0.081], [0.0115, 0.0115, 0.0125], 'eye', [B.head], 0.001, { pri: 0.0035 });
    }
    cap([0, 1.47, -0.018], [0, 1.60, -0.002], 0.058 * Math.sqrt(w), 0.050 * Math.sqrt(w), 'face', [B.chest, B.neck, B.head], 0.03);
    ell([0, 1.690, -0.006], [0.079, 0.094, 0.098], 'head', [B.head], 0.02); ell([0, 1.635, 0.036], [0.061, 0.078, 0.066], 'face', [B.head], 0.03); cap([-0.036, 1.679, 0.088], [0.036, 1.679, 0.088], 0.013, 0.013, 'face', [B.head], 0.02);
    cap([0, 1.660, 0.100], [0, 1.630, 0.117], 0.008, 0.013, 'face', [B.head], 0.012); cap([-0.027, 1.578, 0.068], [0.027, 1.578, 0.068], 0.021, 0.021, 'jaw', [B.jaw], 0.012); cap([0.045, 1.60, 0.02], [0.028, 1.578, 0.066], 0.016, 0.018, 'jaw', [B.jaw, B.head], 0.02); cap([-0.045, 1.60, 0.02], [-0.028, 1.578, 0.066], 0.016, 0.018, 'jaw', [B.jaw, B.head], 0.02);
    ell([0, 1.604, 0.098], [0.029, 0.012, 0.032], 'mouth', [B.head], 0, { sub: true });
    if (o.long) { cap([0, 1.73, -0.06], [0, 1.50, -0.085], 0.062, 0.040, 'hair', [B.head], 0.03); for (const s of [1, -1]) cap([s * 0.068, 1.70, -0.02], [s * 0.078, 1.53, -0.01], 0.022, 0.012, 'hair', [B.head], 0.02); }
    if (o.open) for (const s of [1, -1]) cap([s * 0.06, 1.42, 0.09], [s * 0.115, 0.90, 0.09], 0.016, 0.02, 'torso', torso, 0.02); // açık gömlek kenarı
    return P;
  }

  /** Köşenin rengi, dokusu ve kumaş kabarıklığı. */
  function style(p, o, x, y, z, rnd) {
    const n = U.noise3(x * 11 + 3, y * 11, z * 11 + 7), n2 = U.noise3(x * 32, y * 32 + 5, z * 32), blood = U.noise3(x * 6 + 9, y * 5 + 2, z * 6);
    let c = o.skin.map((q) => q * (0.58 + n * 0.46)), lay = L.SKIN, kind = 0, puff = 0; const zone = p.zone;
    const cloth = (col, k, amt) => { c = col.map((q) => q * (0.7 + n * 0.45)); lay = L.CLOTH; kind = k; puff = 0.010 + (n - 0.5) * 0.030 * amt; };
    if (zone === 'torso') { const torn = blood > 0.74 && !o.brute; if (torn) { c = [0.34, 0.07, 0.05]; puff = -0.008; } else if (o.open && Math.abs(x) < 0.05 && z > 0 && y > 1.0) c = c.map((q) => q * 0.95); else { cloth(o.shirt, 1, 1); puff *= 1 - U.smooth(1.41, 1.47, y) * U.smooth(0.12, 0.07, Math.abs(x)); } }
    else if (zone === 'arm' || zone === 'fore') { const h = BONES[B.armL].j, t = Math.hypot(Math.abs(x) - h[0], y - h[1]) / 0.27 + (n - 0.5) * 0.25; if (t < o.sleeve) cloth(o.shirt, 1, 0.8); else if (blood > 0.70) c = [0.30, 0.06, 0.045]; }
    else if (zone === 'legs') { if (y > 0.985 + n * 0.02) cloth(o.shirt, 1, 1); else cloth(o.pants, 2, 0.9); }
    else if (zone === 'shin') { if (y < 0.36 && blood > 0.66) c = c.map((q) => q * 0.8); else if (y < 0.11) { c = [0.13, 0.11, 0.10]; lay = L.CLOTH; } else cloth(o.pants, 2, 1); }
    else if (zone === 'shoe') { c = [0.13, 0.11, 0.095]; lay = L.CLOTH; }
    else if (zone === 'hand') { c = c.map((q, i) => q * (0.75 - i * 0.05)); if (n > 0.45) c = [0.30, 0.09, 0.065]; } else if (zone === 'nail') c = [0.14, 0.09, 0.06];
    else if (zone === 'eye') { c = [0.66, 0.60, 0.48]; kind = 8; } else if (zone === 'socket') c = [0.20, 0.09, 0.08]; else if (zone === 'mouth') c = [0.17, 0.02, 0.018];
    else if (zone === 'hair' || (zone === 'head' && y > o.hairY - Math.max(0, -z) * 0.9 + (n2 - 0.5) * 0.03)) { c = o.hair.map((q) => q * (0.6 + n2 * 0.9)); lay = L.CLOTH; puff = (n2 - 0.35) * 0.022; }
    if ((zone === 'jaw' || zone === 'face') && z > 0.05 && y < 1.625 && n2 + n > 0.72) c = [0.27, 0.035, 0.025]; // ağız çevresi kan
    if (lay === L.CLOTH && zone !== 'hair' && zone !== 'head' && blood > 0.62) c = c.map((q, i) => U.lerp(q, [0.24, 0.035, 0.025][i], U.smooth(0.62, 0.70, blood)));
    if (lay === L.CLOTH && y < 0.6) c = c.map((q) => q * (0.65 + y * 0.55)); return { c, lay, kind, puff: zone === 'eye' ? 0 : puff };
  }

  /** Noktanın kemik parçasına uzaklığı (ağırlık hesabı için). */
  function boneDist(b, x, y, z) { return S.primDist({ a: BONES[b].j, b: BONES[b].e, ra: 0, rb: 0 }, x, y, z); }

  /**
   * Bir görünümün verilen ayrıntı düzeyindeki geometrisi.
   * @param {object} o LOOKS öğesi. Kurtulan savaşçılar kendi gövdesini verir: o.prims, o.style, o.head {zones, hi} (bkz. fighterModel.js).
   * @param {number[]} cells [gövde, baş, el] hücre boyu.
   */
  function geometry(o, cells) {
    const prims = (o.prims || primitives)(o), look = o.style || style, wide = 0.30 * o.bulk + 0.38, hx = BONES[B.handL].j[0], hy = BONES[B.handL].j[1], pos = [], idx = [], split = cells[0] !== cells[1];
    const add = (lo, hi, c, filter) => { const m = S.mesh(filter ? prims.filter(filter) : prims, lo, hi, c), b = pos.length / 3; for (const v of m.pos) pos.push(v); for (const i of m.idx) idx.push(i + b); };
    if (split) {
      const small = { hand: 1, nail: 1 }, headZ = Object.assign({ head: 1, face: 1, jaw: 1, socket: 1, eye: 1, mouth: 1, hair: 1 }, o.head && o.head.zones);
      add([-wide, -0.03, -0.30], [wide, 1.56, 0.34], cells[0], (p) => !small[p.zone] && !(headZ[p.zone] && !(p.a && p.zone === 'face' && p.a[1] < 1.5))); add([-0.14, 1.50, -0.18], o.head ? o.head.hi : [0.14, 1.83, 0.17], cells[1], (p) => headZ[p.zone]);
      for (const s of [1, -1]) add([Math.min(s * (hx - 0.05), s * (hx + 0.24)), hy - 0.25, -0.10], [Math.max(s * (hx - 0.05), s * (hx + 0.24)), hy + 0.06, 0.12], cells[2], (p) => small[p.zone]);
    } else add([-wide - 0.14, -0.05, -0.32], [wide + 0.14, 1.86, 0.36], cells[0]);
    const n = pos.length / 3, nr0 = S.normals(pos, idx), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), rnd = U.rng(5);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], p = S.nearest(prims, x, y, z), st = look(p, o, x, y, z, rnd);
      const ao = U.clamp(S.evalAll(prims, x + nr0[i * 3] * 0.07, y + nr0[i * 3 + 1] * 0.07, z + nr0[i * 3 + 2] * 0.07) / 0.062, 0.22, 1);
      for (let q = 0; q < 3; q++) { col[i * 4 + q] = U.clamp(st.c[q], 0, 1) * 255; pos[i * 3 + q] += nr0[i * 3 + q] * st.puff; } col[i * 4 + 3] = ao * 255;
      if (st.tint !== undefined) { uv[i * 2] = st.tint; uv[i * 2 + 1] = 1 + st.cloth; } /* yaşayanlar: malzeme sınırı köşelerde oranlı (bkz. fighterModel.js) */ mat[i * 4] = st.lay; mat[i * 4 + 1] = 0; mat[i * 4 + 2] = st.gl ? st.gl : p.zone === 'eye' ? 220 : p.zone === 'mouth' ? 200 : 128; mat[i * 4 + 3] = st.kind;
      const ws = p.bones.map((b) => ({ b, w: 1 / Math.pow(boneDist(b, x, y, z) + 0.012, 5) })).sort((q, r) => r.w - q.w).slice(0, 3), sum = ws.reduce((q, r) => q + r.w, 0); let left = 255;
      for (let q = 0; q < 3; q++) { const e = ws[q]; si[i * 4 + q] = e ? e.b : 0; const v = q === 2 ? left : e ? Math.round(e.w / sum * 255) : 0; sw[i * 4 + q] = Math.min(left, v); left -= sw[i * 4 + q]; }
    }
    const nr = S.normals(pos, idx), g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('mat', new THREE.BufferAttribute(mat, 4, false)); g.setAttribute('skinI', new THREE.BufferAttribute(si, 4, false)); g.setAttribute('skinW', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.instanceCount = 0; return g;
  }

  /** Bütün görünüm ve ayrıntı düzeylerini üretir. @returns {Promise<THREE.InstancedBufferGeometry[][]>} [görünüm][düzey] */
  async function build(progress) {
    const levels = [[0.030, 0.0125, 0.0125], [0.045, 0.026, 0.026], [0.062, 0.062, 0.062]], out = [];
    for (let i = 0; i < LOOKS.length; i++) { out.push(levels.map((c) => geometry(LOOKS[i], c))); await progress((i + 1) / LOOKS.length); } return out;
  }
  SS.zombieModel = { BONES, B, LOOKS, geometry, build };
})(window.SS);
