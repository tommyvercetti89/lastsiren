/**
 * physics.js — Çarpışma kutuları, karakter hareketi, mermi ışınları ve zombi yol bulma ızgarası.
 */
(function (SS) {
  'use strict';
  const boxes = [];

  /**
   * Çarpışma kutusu ekler (yatayda dönebilir).
   * @param {number} cx,cz Merkez. @param {number} hx,hz Yarı boyutlar. @param {number} y0,y1 Alt/üst. @param {number} [yaw]
   * @param {object} [o] mat: 'metal'|'stone'|'wood'|'glass'|'flesh', noShadow, noRoof, noNav, noBullet,
   *   soft: kırılabilir engel — yol bulma içinden geçer ama mümkünse çevresini yeğler (bkz. barricades.js)
   * @returns {object} Kutu (sonradan active=false yapılarak kaldırılabilir).
   */
  function add(cx, cz, hx, hz, y0, y1, yaw, o) {
    const b = Object.assign({ cx, cz, hx, hz, y0, y1, c: Math.cos(yaw || 0), s: Math.sin(yaw || 0), rad: Math.hypot(hx, hz), active: true, mat: 'stone' }, o);
    boxes.push(b); return b;
  }

  const hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null };
  /**
   * Işının çarptığı ilk kutuyu bulur. Yön birim uzunlukta olmalıdır.
   * @returns {{t,nx,ny,nz,box}|null} Paylaşılan sonuç nesnesi (saklanacaksa kopyalanmalı).
   */
  function raycast(ox, oy, oz, dx, dy, dz, max, forSight) {
    let best = max, found = false;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]; if (!b.active || (forSight ? b.noShadow : b.noBullet)) continue;
      const rx = ox - b.cx, rz = oz - b.cz, along = -(rx * dx + rz * dz); // kaba eleme: ışının geçemeyeceği kutular
      if (along < -b.rad || along - b.rad > best) continue;
      const lx = rx * b.c - rz * b.s, lz = rx * b.s + rz * b.c, vx = dx * b.c - dz * b.s, vz = dx * b.s + dz * b.c;
      let t0 = 0, t1 = best, ax = -1, sg = 0, inv, a, c;
      if (Math.abs(vx) < 1e-8) { if (Math.abs(lx) > b.hx) continue; } else { inv = 1 / vx; a = (-b.hx - lx) * inv; c = (b.hx - lx) * inv; const f = a > c; if (f) { const t = a; a = c; c = t; } if (a > t0) { t0 = a; ax = 0; sg = f ? 1 : -1; } if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(vz) < 1e-8) { if (Math.abs(lz) > b.hz) continue; } else { inv = 1 / vz; a = (-b.hz - lz) * inv; c = (b.hz - lz) * inv; const f = a > c; if (f) { const t = a; a = c; c = t; } if (a > t0) { t0 = a; ax = 2; sg = f ? 1 : -1; } if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (Math.abs(dy) < 1e-8) { if (oy < b.y0 || oy > b.y1) continue; } else { inv = 1 / dy; a = (b.y0 - oy) * inv; c = (b.y1 - oy) * inv; const f = a > c; if (f) { const t = a; a = c; c = t; } if (a > t0) { t0 = a; ax = 1; sg = f ? 1 : -1; } if (c < t1) t1 = c; if (t0 > t1) continue; }
      if (ax < 0 || t0 >= best) continue;
      best = t0; found = true; hit.box = b;
      if (ax === 1) { hit.nx = 0; hit.ny = sg; hit.nz = 0; } else if (ax === 0) { hit.nx = sg * b.c; hit.ny = 0; hit.nz = -sg * b.s; } else { hit.nx = sg * b.s; hit.ny = 0; hit.nz = sg * b.c; }
    }
    if (dy < -1e-6) { const t = -oy / dy; if (t < best && t > 0) { best = t; found = true; hit.box = null; hit.nx = 0; hit.ny = 1; hit.nz = 0; } }
    if (!found) return null; hit.t = best; return hit;
  }

  /** İki nokta arasında görüş açık mı? */
  function sight(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1; const h = raycast(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05, true); return !h;
  }

  /** (x,z) dairesinin altındaki en yüksek basılabilir yüzey (ayak + adım yüksekliğine kadar). */
  function floorAt(x, z, r, feet, step) {
    let y = 0;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]; if (!b.active || b.y1 <= y || b.y1 > feet + step) continue;
      const rx = x - b.cx, rz = z - b.cz; if (Math.abs(rx) > b.rad + r || Math.abs(rz) > b.rad + r) continue;
      if (Math.abs(rx * b.c - rz * b.s) < b.hx + r && Math.abs(rx * b.s + rz * b.c) < b.hz + r) y = b.y1;
    }
    return y;
  }

  /**
   * Dik silindiri kutulardan dışarı iter (kayarak hareket).
   * @param {{x,y,z}} p Ayak konumu — yerinde değiştirilir. @param {number} r Yarıçap. @param {number} h Boy. @param {number} step Çıkılabilen basamak.
   */
  function pushOut(p, r, h, step) {
    for (let it = 0; it < 3; it++) {
      let moved = false;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i]; if (!b.active || b.y1 <= p.y + step || b.y0 >= p.y + h) continue;
        const rx = p.x - b.cx, rz = p.z - b.cz; if (Math.abs(rx) > b.rad + r || Math.abs(rz) > b.rad + r) continue;
        let lx = rx * b.c - rz * b.s, lz = rx * b.s + rz * b.c; const qx = SS.U.clamp(lx, -b.hx, b.hx), qz = SS.U.clamp(lz, -b.hz, b.hz); let dx = lx - qx, dz = lz - qz; const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; lx += dx * k; lz += dz * k; }
        else { const ex = b.hx - Math.abs(lx), ez = b.hz - Math.abs(lz); if (ex < ez) lx = (lx < 0 ? -1 : 1) * (b.hx + r); else lz = (lz < 0 ? -1 : 1) * (b.hz + r); }
        p.x = b.cx + lx * b.c + lz * b.s; p.z = b.cz - lx * b.s + lz * b.c; moved = true;
      }
      if (!moved) break;
    }
  }

  // --- Yol bulma: oyuncudan dışa yayılan "akış alanı" -------------------------------------
  // Her zombi için ayrı yol aramak yerine tek alan hesaplanır; 30 zombi aynı alanı okur.
  const CS = 0.5, N = 208, HALF = 52, blockedCell = new Uint8Array(N * N), cost = new Uint8Array(N * N), dist = new Uint16Array(N * N), INF = 65535, SOFT = 16;
  const idx = (x, z) => { const i = Math.floor((x + HALF) / CS), j = Math.floor((z + HALF) / CS); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };

  /** Çarpışma kutularından yürünebilir ızgarayı çıkarır (kapı açılınca yeniden çağrılır). */
  function buildNav() {
    blockedCell.fill(0); cost.fill(0); const R = 0.3;
    for (const b of boxes) {
      if (!b.active || b.noNav || b.y0 > 1.5 || b.y1 < 0.5) continue;
      const i0 = Math.max(0, Math.floor((b.cx - b.rad - R + HALF) / CS)), i1 = Math.min(N - 1, Math.floor((b.cx + b.rad + R + HALF) / CS)), j0 = Math.max(0, Math.floor((b.cz - b.rad - R + HALF) / CS)), j1 = Math.min(N - 1, Math.floor((b.cz + b.rad + R + HALF) / CS));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const rx = (i + 0.5) * CS - HALF - b.cx, rz = (j + 0.5) * CS - HALF - b.cz;
        if (Math.abs(rx * b.c - rz * b.s) < b.hx + R && Math.abs(rx * b.s + rz * b.c) < b.hz + R) { if (b.soft) cost[j * N + i] = SOFT; else blockedCell[j * N + i] = 1; }
      }
    }
    for (let i = 0; i < N; i++) blockedCell[i] = blockedCell[(N - 1) * N + i] = blockedCell[i * N] = blockedCell[i * N + N - 1] = 1;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const o = j * N + i; if (!blockedCell[o] && (blockedCell[o - 1] || blockedCell[o + 1] || blockedCell[o - N] || blockedCell[o + N])) cost[o] = Math.max(cost[o], 6); }
  }

  // Not: hücre maliyeti + 14, BUCKETS'tan küçük kalmalıdır; yoksa Dial algoritması yanlış sıralar.
  const BUCKETS = 32, queue = Array.from({ length: BUCKETS }, () => []);
  const NB = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];
  /** (x,z) hedefinden tüm haritaya uzaklık alanını hesaplar (Dial algoritması, ~3 ms). more: aynı anda geçerli başka hedefler [[x,z],...]. */
  function computeFlow(x, z, more) {
    dist.fill(INF); for (const q of queue) q.length = 0; let count = 0;
    const seed = (s) => { let own = 0;
    // Oyuncu bir aracın üstündeyse en yakın boş hücreler tohum olur.
    for (let r = 0; r < 7 && !own; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const o = s + j * N + i; if (o >= 0 && o < N * N && !blockedCell[o] && dist[o] === INF) { dist[o] = 0; queue[0].push(o); count++; own++; } } };
    for (const q of more || [[x, z]]) { const s = idx(q[0], q[1]); if (s >= 0) seed(s); }
    for (let d = 0; count > 0 && d < 60000; d++) {
      const q = queue[d % BUCKETS];
      for (let k = 0; k < q.length; k++) {
        const o = q[k]; count--; if (dist[o] !== d) continue;
        for (let n = 0; n < 8; n++) {
          const dx = NB[n][0], dz = NB[n][1], p = o + dz * N + dx; if (blockedCell[p]) continue;
          if (n > 3 && (blockedCell[o + dx] || blockedCell[o + dz * N])) continue; // köşe kesme yok
          const nd = d + NB[n][2] + cost[p]; if (nd < dist[p]) { dist[p] = nd; queue[nd % BUCKETS].push(p); count++; }
        }
      }
      q.length = 0;
    }
  }

  /** Konumdan hedefe doğru birim yön yazar. @returns {boolean} yol var mı */
  function flowDir(x, z, out) {
    const o = idx(x, z); if (o < 0) return false; let best = dist[o], bx = 0, bz = 0; if (blockedCell[o]) best = INF;
    for (let n = 0; n < 8; n++) {
      const dx = NB[n][0], dz = NB[n][1], p = o + dz * N + dx; if (p < 0 || p >= N * N || blockedCell[p]) continue;
      if (n > 3 && !blockedCell[o] && (blockedCell[o + dx] || blockedCell[o + dz * N])) continue; if (dist[p] < best) { best = dist[p]; bx = dx; bz = dz; }
    }
    if (!bx && !bz) return false;
    // Komşu hücrenin merkezine yönel: dar kapılarda takılmayı önler.
    const tx = (Math.floor((x + HALF) / CS) + bx + 0.5) * CS - HALF - x, tz = (Math.floor((z + HALF) / CS) + bz + 0.5) * CS - HALF - z, l = Math.hypot(tx, tz) || 1; out.x = tx / l; out.z = tz / l; return true;
  }
  /** Hedefe yürüme uzaklığı (metre); ulaşılamıyorsa Infinity. */
  const flowDist = (x, z) => { const o = idx(x, z); return o < 0 || dist[o] === INF ? Infinity : dist[o] * CS / 10; };
  const isBlocked = (x, z) => { const o = idx(x, z); return o < 0 || !!blockedCell[o]; };
  /** İki nokta arasında zombi düz yürüyebilir mi? */
  function navLine(ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.4); for (let i = 1; i < n; i++) if (isBlocked(ax + (bx - ax) * i / n, az + (bz - az) * i / n)) return false; return true; }

  SS.physics = { boxes, add, raycast, sight, floorAt, pushOut, buildNav, computeFlow, flowDir, flowDist, isBlocked, navLine };
})(window.SS);
