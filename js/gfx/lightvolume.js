/**
 * lightvolume.js — Haritadaki bütün sabit ışıkları 3B dokulara "pişirir".
 *
 * Neden: Klasik yöntemde 40+ lambanın gölgeli hesabı zayıf bir ekran kartını diz çöktürür.
 * Burada her ışığın gölgesi yüklemede BİR KEZ hesaplanır; oyun sırasında maliyeti yalnızca
 * iki doku okumasıdır. Elektrik gelmeden önceki ve sonraki hâl ayrı ayrı pişirilir, trafo
 * çalışınca dokular değiştirilir.
 */
(function (SS) {
  'use strict';
  const VOX = 0.8, NX = 130, NY = 18, NZ = 130, ORG = { x: -52, y: 0, z: -52 }, RANGE = 8;
  const COUNT = NX * NY * NZ;

  /**
   * Bir ışından kutulara isabet testi (yalnızca var/yok). Kutular yatay dönmüş olabilir.
   * @returns {boolean} A noktasından B noktasına yol kapalıysa true.
   */
  function blocked(list, ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    for (let i = 0; i < list.length; i++) {
      const b = list[i], px = ax - b.cx, pz = az - b.cz;
      const ox = px * b.c - pz * b.s, oz = px * b.s + pz * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c;
      let t0 = 0.001, t1 = 0.985;
      let inv = 1 / (vx || 1e-9), a = (-b.hx - ox) * inv, c = (b.hx - ox) * inv; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      inv = 1 / (vz || 1e-9); a = (-b.hz - oz) * inv; c = (b.hz - oz) * inv; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      inv = 1 / (dy || 1e-9); a = (b.y0 - ay) * inv; c = (b.y1 - ay) * inv; if (a > c) { const t = a; a = c; c = t; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
      return true;
    }
    return false;
  }

  /** Bir ışık kümesinin katkısını rgb ve yön dizilerine ekler. */
  function accumulate(lights, boxes, rgb, dir) {
    for (const L of lights) {
      const r = L.r, near = boxes.filter((b) => Math.hypot(b.cx - L.x, b.cz - L.z) < r + Math.hypot(b.hx, b.hz));
      const x0 = Math.max(0, Math.floor((L.x - r - ORG.x) / VOX)), x1 = Math.min(NX - 1, Math.ceil((L.x + r - ORG.x) / VOX));
      const y0 = Math.max(0, Math.floor((L.y - r - ORG.y) / VOX)), y1 = Math.min(NY - 1, Math.ceil((L.y + r - ORG.y) / VOX));
      const z0 = Math.max(0, Math.floor((L.z - r - ORG.z) / VOX)), z1 = Math.min(NZ - 1, Math.ceil((L.z + r - ORG.z) / VOX));
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = ORG.x + (x + 0.5) * VOX, py = ORG.y + (y + 0.5) * VOX, pz = ORG.z + (z + 0.5) * VOX;
        const dx = L.x - px, dy = L.y - py, dz = L.z - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r * r) continue;
        const d = Math.sqrt(d2) || 1e-3; let w = 1 - d2 / (r * r); w = w * w / (0.7 + d2 * 0.07);
        if (L.cone) { // Aşağı/ileri bakan lamba konisi
          const c = -(dx * L.dx + dy * L.dy + dz * L.dz) / d; w *= 0.06 + 0.94 * SS.U.smooth(L.cone - 0.28, L.cone + 0.12, c);
        }
        if (w < 0.004 || blocked(near, px, py, pz, L.x, L.y, L.z)) continue;
        const o = (z * NY + y) * NX + x, k = o * 3, lum = w * (L.cr + L.cg + L.cb) / 3;
        rgb[k] += L.cr * w; rgb[k + 1] += L.cg * w; rgb[k + 2] += L.cb * w;
        dir[k] += dx / d * lum; dir[k + 1] += dy / d * lum; dir[k + 2] += dz / d * lum;
      }
    }
  }

  /** Katı hücreleri işaretler; ışık sıçraması duvarların içinden geçmesin diye. */
  function solidGrid(boxes) {
    const solid = new Uint8Array(COUNT);
    for (const b of boxes) {
      const R = Math.hypot(b.hx, b.hz);
      const x0 = Math.max(0, Math.floor((b.cx - R - ORG.x) / VOX)), x1 = Math.min(NX - 1, Math.floor((b.cx + R - ORG.x) / VOX));
      const z0 = Math.max(0, Math.floor((b.cz - R - ORG.z) / VOX)), z1 = Math.min(NZ - 1, Math.floor((b.cz + R - ORG.z) / VOX));
      const y0 = Math.max(0, Math.floor(b.y0 / VOX)), y1 = Math.min(NY - 1, Math.floor((b.y1 - 0.01) / VOX));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const px = ORG.x + (x + 0.5) * VOX - b.cx, pz = ORG.z + (z + 0.5) * VOX - b.cz;
        if (Math.abs(px * b.c - pz * b.s) > b.hx + 0.15 || Math.abs(px * b.s + pz * b.c) > b.hz + 0.15) continue;
        for (let y = y0; y <= y1; y++) solid[(z * NY + y) * NX + x] = 1;
      }
    }
    return solid;
  }

  /** Açık hücreler arasında ışığı yayarak yumuşak bir sıçrama (dolaylı ışık) ekler. */
  function bounce(rgb, solid) {
    let cur = rgb.slice(), nxt = new Float32Array(cur.length);
    const off = [1, -1, NX, -NX, NX * NY, -NX * NY];
    for (let it = 0; it < 5; it++) {
      for (let z = 1; z < NZ - 1; z++) for (let y = 0; y < NY; y++) for (let x = 1; x < NX - 1; x++) {
        const o = (z * NY + y) * NX + x; let r = 0, g = 0, b = 0, n = 0;
        for (let q = 0; q < 6; q++) {
          if ((q === 2 && y === NY - 1) || (q === 3 && y === 0)) continue;
          const j = o + off[q]; if (solid[j]) continue; r += cur[j * 3]; g += cur[j * 3 + 1]; b += cur[j * 3 + 2]; n++;
        }
        const k = o * 3; if (n) { nxt[k] = r / n; nxt[k + 1] = g / n; nxt[k + 2] = b / n; }
      }
      const t = cur; cur = nxt; nxt = t;
    }
    return cur;
  }

  /** Gökyüzü görünürlüğü: yukarı bakan 5 ışınla ne kadar açık olduğu (iç mekân ≈ 0). */
  function skyVisibility(solid) {
    const sky = new Float32Array(COUNT), dirs = [[0, 0], [0.7, 0.2], [-0.7, -0.2], [0.2, -0.7], [-0.2, 0.7]];
    for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) for (let y = 0; y < NY; y++) {
      let v = 0;
      for (let q = 0; q < 5; q++) {
        let ok = 1;
        for (let s = 1; y + s < NY; s++) {
          const xx = Math.round(x + dirs[q][0] * s), zz = Math.round(z + dirs[q][1] * s);
          if (xx < 0 || zz < 0 || xx >= NX || zz >= NZ) break;
          if (solid[(zz * NY + y + s) * NX + xx]) { ok = 0; break; }
        }
        v += ok;
      }
      sky[(z * NY + y) * NX + x] = v / 5;
    }
    return sky;
  }

  /** Işık değerlerini 8 bit dokulara sıkıştırır ve THREE nesnelerine çevirir. */
  function encode(rgb, dir, sky, solid) {
    const ind = bounce(rgb, solid), A = new Uint8Array(COUNT * 4), D = new Uint8Array(COUNT * 4);
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3, q = i * 4;
      for (let c = 0; c < 3; c++) A[q + c] = Math.min(255, Math.sqrt((rgb[k + c] + ind[k + c] * 0.45) / RANGE) * 255);
      A[q + 3] = sky[i] * 255;
      const x = dir[k], y = dir[k + 1], z = dir[k + 2], l = Math.hypot(x, y, z), lum = (rgb[k] + rgb[k + 1] + rgb[k + 2]) / 3, il = 1 / (l || 1);
      D[q] = (x * il * 0.5 + 0.5) * 255; D[q + 1] = (y * il * 0.5 + 0.5) * 255; D[q + 2] = (z * il * 0.5 + 0.5) * 255;
      D[q + 3] = lum > 1e-4 ? SS.U.clamp(l / (lum + 0.02), 0, 1) * 230 : 0;
    }
    const mk = (data) => {
      const t = new THREE.Data3DTexture(data, NX, NY, NZ);
      t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
    };
    return { light: mk(A), dir: mk(D) };
  }

  /**
   * İki elektrik durumu için ışık hacimlerini üretir.
   * @param {object[]} lights Harita ışıkları ({powered:true} olanlar trafo çalışınca yanar).
   * @param {object[]} boxes Işığı kesen çarpışma kutuları.
   * @returns {Promise<{off:object, on:object}>}
   */
  async function bake(lights, boxes, progress) {
    const occ = boxes.filter((b) => !b.noShadow), solid = solidGrid(occ), sky = skyVisibility(solid);
    await progress(0.3);
    const rgb = new Float32Array(COUNT * 3), dir = new Float32Array(COUNT * 3);
    accumulate(lights.filter((l) => !l.powered), occ, rgb, dir);
    const off = encode(rgb, dir, sky, solid); await progress(0.6);
    const powered = lights.filter((l) => l.powered); if (!powered.length) { await progress(1); return { off, on: off }; } // elektriğe bağlı ışık yoksa ikinci pişirmeye gerek yok
    accumulate(powered, occ, rgb, dir);
    const on = encode(rgb, dir, sky, solid); await progress(1);
    return { off, on };
  }

  /** Yağmurun çatı altına girmemesi için kuşbakışı yükseklik haritası (değer = metre/32). */
  function roofMap(boxes) {
    const S = 260, d = new Uint8Array(S * S), cell = 104 / S;
    for (const b of boxes) {
      if (b.noRoof) continue;
      const R = Math.hypot(b.hx, b.hz), x0 = Math.max(0, Math.floor((b.cx - R + 52) / cell)), x1 = Math.min(S - 1, Math.floor((b.cx + R + 52) / cell));
      const z0 = Math.max(0, Math.floor((b.cz - R + 52) / cell)), z1 = Math.min(S - 1, Math.floor((b.cz + R + 52) / cell));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const px = -52 + (x + 0.5) * cell - b.cx, pz = -52 + (z + 0.5) * cell - b.cz;
        if (Math.abs(px * b.c - pz * b.s) <= b.hx && Math.abs(px * b.s + pz * b.c) <= b.hz) d[z * S + x] = Math.max(d[z * S + x], Math.min(255, b.y1 * 8));
      }
    }
    const t = new THREE.DataTexture(d, S, S, THREE.RedFormat, THREE.UnsignedByteType);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
  }

  SS.lightVolume = { bake, roofMap, min: new THREE.Vector3(ORG.x, ORG.y, ORG.z), inv: new THREE.Vector3(1 / (NX * VOX), 1 / (NY * VOX), 1 / (NZ * VOX)) };
})(window.SS);
