/**
 * sdf.js — "İşaretli uzaklık alanı" ile organik gövde üretici.
 * Kapsül ve elipsoitler yumuşakça kaynaştırılır, sonra yüzeyi "surface nets" yöntemiyle
 * üçgenlere çevrilir. Zombi gövdeleri ve oyuncunun elleri böyle yapılır (hazır model yok).
 *
 * İlkel (prim) türleri:
 *   {a,b,ra,rb} iki uçlu kapsül · {c,r:[x,y,z]} elipsoit · sub:true çıkarma · k: kaynaşma yumuşaklığı
 */
(function (SS) {
  'use strict';

  /** Bir noktanın tek bir ilkele uzaklığı. */
  function primDist(p, x, y, z) {
    if (p.a) {
      const ax = p.a[0], ay = p.a[1], az = p.a[2], bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, px = x - ax, py = y - ay, pz = z - az;
      let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1e-9); h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.ra + (p.rb - p.ra) * h);
    }
    const r = p.r, dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2], k0 = Math.sqrt((dx * dx) / (r[0] * r[0]) + (dy * dy) / (r[1] * r[1]) + (dz * dz) / (r[2] * r[2]));
    const k1 = Math.sqrt((dx * dx) / (r[0] ** 4) + (dy * dy) / (r[1] ** 4) + (dz * dz) / (r[2] ** 4)); return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
  }
  /** İki uzaklığı k yarıçapıyla yumuşak birleştirir. */
  function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }

  /** Tüm ilkellerin birleşik uzaklığı. */
  function evalAll(prims, x, y, z) { let d = 1; for (const p of prims) if (!p.sub) d = smin(d, primDist(p, x, y, z), p.k || 0.03); for (const p of prims) if (p.sub) d = Math.max(d, -primDist(p, x, y, z)); return d; }

  /** Noktaya en yakın (rengi ve kemiği belirleyen) ilkel. */
  function nearest(prims, x, y, z) { let best = null, bd = 1e9; for (const p of prims) { const d = p.sub ? Math.abs(primDist(p, x, y, z)) + 0.004 : primDist(p, x, y, z) - (p.pri || 0); if (d < bd) { bd = d; best = p; } } return best; }

  /**
   * Verilen kutu içindeki yüzeyi üçgenlere çevirir.
   * @param {object[]} prims @param {number[]} lo Alt köşe @param {number[]} hi Üst köşe @param {number} cell Hücre boyu (m)
   * @returns {{pos:number[], idx:number[]}}
   */
  function mesh(prims, lo, hi, cell) {
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, F = new Float32Array(nx * ny * nz).fill(0.2);
    const at = (i, j, k) => (k * ny + j) * nx + i;
    // Her ilkel yalnızca çevresindeki hücreleri etkiler; tüm ızgarayı taramaktan çok daha hızlıdır.
    const splat = (p, fn) => {
      const m = 0.05 + cell * 1.8, b0 = [0, 1, 2].map((q) => (p.a ? Math.min(p.a[q] - p.ra, p.b[q] - p.rb) : p.c[q] - p.r[q]) - m), b1 = [0, 1, 2].map((q) => (p.a ? Math.max(p.a[q] + p.ra, p.b[q] + p.rb) : p.c[q] + p.r[q]) + m), n = [nx, ny, nz];
      const s = [0, 1, 2].map((q) => Math.max(0, Math.floor((b0[q] - lo[q]) / cell))), e = [0, 1, 2].map((q) => Math.min(n[q] - 1, Math.ceil((b1[q] - lo[q]) / cell)));
      for (let k = s[2]; k <= e[2]; k++) for (let j = s[1]; j <= e[1]; j++) for (let i = s[0]; i <= e[0]; i++) { const o = at(i, j, k); F[o] = fn(F[o], primDist(p, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell)); }
    };
    for (const p of prims) if (!p.sub) splat(p, (a, d) => smin(a, d, p.k || 0.03)); for (const p of prims) if (p.sub) splat(p, (a, d) => Math.max(a, -d));
    const pos = [], idx = [], vid = new Int32Array(nx * ny * nz).fill(-1);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0, cx = 0, cy = 0, cz = 0, cnt = 0; const v = [];
      for (let q = 0; q < 8; q++) { v[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (v[q] < 0) mask |= 1 << q; } if (mask === 0 || mask === 255) continue;
      for (let q = 0; q < 8; q++) for (let ax = 0; ax < 3; ax++) { const r = q | (1 << ax); if (r === q || (v[q] < 0) === (v[r] < 0)) continue; const t = v[q] / (v[q] - v[r]); cx += (q & 1) + (ax === 0 ? t : 0); cy += ((q >> 1) & 1) + (ax === 1 ? t : 0); cz += (q >> 2) + (ax === 2 ? t : 0); cnt++; }
      vid[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + cx / cnt) * cell, lo[1] + (j + cy / cnt) * cell, lo[2] + (k + cz / cnt) * cell);
    }
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = F[at(i, j, k)] < 0;
      if (s !== F[at(i + 1, j, k)] < 0) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s);
      if (s !== F[at(i, j + 1, k)] < 0) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s);
      if (s !== F[at(i, j, k + 1)] < 0) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s);
    }
    return { pos, idx };
  }

  /** Üçgenlerden yumuşak köşe normalleri hesaplar. */
  function normals(pos, idx) {
    const n = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n;
  }

  SS.sdf = { mesh, normals, evalAll, nearest, primDist };
})(window.SS);
