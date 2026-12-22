/**
 * props.js — Haritada tekrar kullanılan nesneler: araçlar, lambalar, ağaçlar, duvarlar, binalar...
 * Her fonksiyon hem görünen geometriyi hem çarpışma kutusunu hem de (varsa) ışığını ekler.
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L, P = SS.physics, U = SS.U;
  const rnd = U.rng(4242);
  /** Kurulan alanın topladığı veriler; area.js her alan için yeniler. */
  const out = { lights: [], fires: [], beacons: [], sounds: [], barrels: [], lampSpots: [] };
  const IRON = [0.32, 0.33, 0.35], DARK = [0.16, 0.16, 0.17], v = new THREE.Vector3();

  /** Yapıcının o anki yerel uzayında çarpışma kutusu ekler. */
  function solid(B, x0, y0, z0, x1, y1, z1, o) {
    v.set((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(B.M); const e = B.M.elements;
    return P.add(v.x, v.z, (x1 - x0) / 2, (z1 - z0) / 2, y0 + e[13], y1 + e[13], Math.atan2(e[8], e[10]), o);
  }
  /** Görünen + çarpışan kutu. */
  function block(B, x0, y0, z0, x1, y1, z1, o, co) { B.box(x0, y0, z0, x1, y1, z1, o); return solid(B, x0, y0, z0, x1, y1, z1, co); }
  /** Yerel uzayda ışık ekler. col: rgb şiddet, r: menzil, cone: koni kosinüsü, d: yerel yön. */
  function light(B, x, y, z, col, r, o) {
    v.set(x, y, z).applyMatrix4(B.M); const l = Object.assign({ x: v.x, y: v.y, z: v.z, cr: col[0], cg: col[1], cb: col[2], r }, o);
    if (o && o.d) { v.set(o.d[0], o.d[1], o.d[2]).transformDirection(B.M); l.dx = v.x; l.dy = v.y; l.dz = v.z; } out.lights.push(l);
  }
  function world(B, x, y, z) { v.set(x, y, z).applyMatrix4(B.M); return { x: v.x, y: v.y, z: v.z }; }

  /** Sokak lambası. powered=false ise baştan sönük/kırık. */
  function lamp(B, x, z, yaw, broken) {
    B.push(x, 0.1, z, yaw);
    const o = { m: L.PAINT, c: [0.2, 0.22, 0.22], g: 0.6 };
    B.box(-0.17, 0, -0.17, 0.17, 0.5, 0.17, o); B.tube([0, 0.5, 0], [0, 6.2, 0], 0.075, 0.05, 7, o); B.tube([0, 6.15, 0], [0, 6.55, 1.9], 0.045, 0.035, 6, o);
    B.box(-0.17, 6.45, 1.7, 0.17, 6.62, 2.55, o);
    B.quad([-0.13, 6.44, 1.8], [0.13, 6.44, 1.8], [0.13, 6.44, 2.45], [-0.13, 6.44, 2.45], { m: L.PAINT, c: [1, 0.78, 0.48], e: broken ? 0 : 9, k: 3 });
    solid(B, -0.12, 0, -0.12, 0.12, 6.2, 0.12, { mat: 'metal', noShadow: true, noRoof: true });
    if (!broken) { light(B, 0, 6.2, 2.1, [7.6, 4.5, 1.9], 14, { powered: true, cone: 0.5, d: [0, -1, 0] }); out.lampSpots.push(world(B, 0, 6.3, 2.1)); }
    B.pop();
  }

  /** Terk edilmiş otomobil. o: {c:renk, burnt, lights, hazard, police, open} */
  function car(B, x, z, yaw, o) {
    o = o || {}; B.push(x, 0, z, yaw);
    const c = o.burnt ? [0.2, 0.17, 0.15] : o.c || [0.45, 0.46, 0.48], body = { m: o.burnt ? L.RUST : L.PAINT, c, g: 1, s: 0.4, ec: c.map((q) => Math.min(1, q * 1.15)) };
    const glass = { m: L.GLASS, c: o.burnt ? [0.15, 0.15, 0.15] : [0.7, 0.75, 0.8], g: o.burnt ? 0.2 : 1.05 }, blk = { m: L.PAINT, c: [0.09, 0.09, 0.09], g: 0.35 };
    // Alt gövde: yandan görünüş profili (z ileri +)
    B.extrude([[-2.12, 0.34], [-2.18, 0.62], [-2.1, 0.88], [-1.35, 0.95], [1.0, 0.93], [1.85, 0.82], [2.14, 0.66], [2.16, 0.36], [1.75, 0.26], [-1.75, 0.26]], (y) => 0.88 - Math.max(0, y - 0.7) * 0.25, 0.06, body);
    // Kabin: üst kısmı daralan camlı bölüm + tavan
    const cab = (y) => 0.79 - (y - 0.9) * 0.36;
    B.extrude([[-1.68, 0.92], [-1.15, 1.36], [0.12, 1.38], [0.95, 0.92]], cab, 0.015, glass); B.extrude([[-1.2, 1.345], [-1.05, 1.43], [0.0, 1.45], [0.18, 1.355]], (y) => cab(y) + 0.02, 0.03, body);
    for (const s of [1, -1]) {
      const rod = (a, b) => B.tube([s * (cab(a[1]) + 0.008), a[1], a[0]], [s * (cab(b[1]) + 0.008), b[1], b[0]], 0.028, 0.028, 4, body);
      rod([-1.66, 0.92], [-1.15, 1.38]); rod([-0.42, 0.92], [-0.45, 1.4]); rod([0.93, 0.92], [0.14, 1.39]);
      B.box(s > 0 ? 0.82 : -1.0, 0.92, 0.62, s > 0 ? 1.0 : -0.82, 1.05, 0.72, body);
      for (const w of [-1.32, 1.32]) { // tekerlek + çamurluk boşluğu
        B.tube([s * 0.68, 0.33, w], [s * 0.905, 0.33, w], 0.33, 0.33, 12, Object.assign({ cap: 1 }, blk)); B.tube([s * 0.9, 0.33, w], [s * 0.915, 0.33, w], 0.19, 0.16, 8, { m: L.METAL, c: o.burnt ? [0.3, 0.2, 0.15] : [0.6, 0.6, 0.62], cap: 1, k: 7 });
      }
      const on = o.lights ? 9 : 0;
      B.box(s > 0 ? 0.48 : -0.8, 0.6, 2.1, s > 0 ? 0.8 : -0.48, 0.75, 2.155, { m: L.PAINT, c: o.lights ? [1, 0.96, 0.85] : [0.6, 0.62, 0.65], e: on });
      B.box(s > 0 ? 0.5 : -0.82, 0.66, -2.18, s > 0 ? 0.82 : -0.5, 0.8, -2.12, { m: L.PAINT, c: [0.75, 0.04, 0.03], e: o.lights ? 1.6 : o.hazard ? 4 : 0, k: o.hazard ? 4 : 0 });
    }
    B.box(-0.8, 0.36, 2.12, 0.8, 0.5, 2.2, blk); B.box(-0.8, 0.36, -2.24, 0.8, 0.5, -2.14, blk); B.box(-0.42, 0.6, 2.1, 0.42, 0.74, 2.15, blk);
    if (o.police) {
      B.box(-0.55, 1.45, -0.55, 0.55, 1.5, -0.3, blk); B.box(-0.52, 1.5, -0.53, -0.05, 1.61, -0.32, { m: L.PAINT, c: [1, 0.05, 0.03], e: 10, k: 4 }); B.box(0.05, 1.5, -0.53, 0.52, 1.61, -0.32, { m: L.PAINT, c: [0.05, 0.16, 1], e: 12, k: 5 });
      out.beacons.push(world(B, 0, 1.9, -0.4)); for (const s of [1, -1]) B.box(s > 0 ? 0.872 : -0.885, 0.55, -1.0, s > 0 ? 0.885 : -0.872, 0.78, 1.0, { m: L.PAINT, c: [0.1, 0.2, 0.55] });
    }
    if (o.lights) light(B, 0, 0.75, 2.5, [7, 6.4, 5.0], 17, { cone: 0.72, d: [0, -0.04, 1] });
    if (o.burnt) { out.fires.push(Object.assign(world(B, 0, 0.95, 1.2), { s: 1.0 }), Object.assign(world(B, 0.2, 0.9, -0.4), { s: 0.8 })); light(B, 0, 1.9, 0.6, [4.3, 1.6, 0.4], 11); }
    solid(B, -0.92, 0, -2.2, 0.92, 0.95, 2.2, { mat: 'metal' }); solid(B, -0.72, 0.95, -1.5, 0.72, 1.42, 0.7, { mat: 'metal' }); B.pop();
  }

  /** Devrilmiş/terk edilmiş otobüs. */
  function bus(B, x, z, yaw, c) {
    B.push(x, 0, z, yaw); const b = { m: L.PAINT, c, s: 0.3, ec: c }, g = { m: L.GLASS, c: [0.6, 0.65, 0.7] };
    B.extrude([[-5.2, 0.4], [-5.25, 2.9], [-5.0, 3.05], [5.0, 3.05], [5.3, 2.6], [5.3, 0.4]], 1.25, 0.08, b);
    for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const z0 = -4.8 + i * 1.6; B.box(s > 0 ? 1.24 : -1.27, 1.45, z0, s > 0 ? 1.27 : -1.24, 2.5, z0 + 1.4, g); } for (const w of [-3.3, 3.4]) B.tube([s * 0.95, 0.48, w], [s * 1.28, 0.48, w], 0.48, 0.48, 12, { m: L.PAINT, c: DARK, cap: 1, g: 0.3 }); }
    B.quad([-1.05, 1.3, 5.32], [1.05, 1.3, 5.32], [1.05, 2.55, 5.32], [-1.05, 2.55, 5.32], g); solid(B, -1.27, 0, -5.25, 1.27, 3.05, 5.3, { mat: 'metal' }); B.pop();
  }

  /** Nakliye konteyneri. */
  function container(B, x, z, yaw, c, y) {
    B.push(x, y || 0, z, yaw); const o = { m: L.SHUTTER, c, s: 0.35 };
    // Oluklar dikey görünsün diye UV'yi elle çeviriyoruz.
    const side = (a, b, h, w) => B.poly([a, b, [b[0], h, b[2]], [a[0], h, a[2]]], Array(4).fill(w), [[0, 0], [0, 3], [1, 3], [1, 0]], o);
    side([-1.2, 0.1, 3], [1.2, 0.1, 3], 2.6, [0, 0, 1]); side([1.2, 0.1, -3], [-1.2, 0.1, -3], 2.6, [0, 0, -1]); side([1.2, 0.1, 3], [1.2, 0.1, -3], 2.6, [1, 0, 0]); side([-1.2, 0.1, -3], [-1.2, 0.1, 3], 2.6, [-1, 0, 0]);
    const f = { m: L.RUST, c: c.map((q) => q * 0.9), s: 0.5 }; B.box(-1.22, 2.55, -3.02, 1.22, 2.65, 3.02, f); B.box(-1.22, 0, -3.02, 1.22, 0.14, 3.02, f);
    for (const sx of [-1.22, 1.12]) for (const sz of [-3.02, 2.92]) B.box(sx, 0, sz, sx + 0.1, 2.65, sz + 0.1, f);
    solid(B, -1.22, 0, -3.02, 1.22, 2.65, 3.02, { mat: 'metal' }); B.pop();
  }

  /** Beton bariyer. */
  function barrier(B, x, z, yaw) {
    B.push(x, 0, z, yaw); B.push(0, 0, 0, Math.PI / 2); B.extrude([[-0.32, 0], [-0.32, 0.12], [-0.13, 0.4], [-0.1, 0.85], [0.1, 0.85], [0.13, 0.4], [0.32, 0.12], [0.32, 0]], 1, 0.02, { m: L.CONCRETE, c: [0.95, 0.93, 0.88], s: 0.6 }); B.pop();
    solid(B, -1, 0, -0.26, 1, 0.85, 0.26); B.pop();
  }

  /** Patlayıcı/yakıt varili. explosive ise oyunda vurulunca patlar (map.js ayrı mesh yapar). */
  function barrel(B, x, z, fire) {
    B.push(x, 0, z, rnd() * 6); const o = { m: L.RUST, c: fire ? [0.5, 0.42, 0.36] : [0.95, 0.24, 0.18], s: 0.7, cap: !fire };
    B.tube([0, 0, 0], [0, 0.9, 0], 0.29, 0.29, 12, o); for (const y of [0.02, 0.3, 0.6, 0.88]) B.tube([0, y, 0], [0, y + 0.03, 0], 0.305, 0.305, 12, o);
    if (fire) { out.fires.push(Object.assign(world(B, 0, 0.9, 0), { s: 0.55 })); light(B, 0, 1.6, 0, [3.5, 1.4, 0.38], 9.5); B.tube([0, 0.8, 0], [0, 0.81, 0], 0.28, 0.01, 10, { m: L.RUST, c: [1, 0.35, 0.08], e: 5 }); }
    solid(B, -0.28, 0, -0.28, 0.28, 0.92, 0.28, { mat: 'metal', noShadow: true }); B.pop();
  }

  /** Yapraksız ağaç: dallar özyinelemeli olarak çatallanır. */
  function tree(B, x, z, h) {
    B.push(x, 0, z, rnd() * 6.28); const o = { m: L.BARK, c: [0.62, 0.56, 0.5], s: 0.6 };
    const grow = (p, d, len, r, lvl) => {
      const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len]; B.tube(p, q, r, r * 0.66, lvl > 2 ? 6 : lvl > 1 ? 4 : 3, o); if (lvl === 0) return;
      const n = lvl > 2 ? 3 : 2 + (rnd() > 0.55 ? 1 : 0);
      for (let i = 0; i < n; i++) { const a = rnd() * 6.28, sp = 0.45 + rnd() * 0.4; const nd = [d[0] + Math.cos(a) * sp, d[1] * 0.9 + 0.12, d[2] + Math.sin(a) * sp], l = Math.hypot(...nd); grow(q, nd.map((k) => k / l), len * (0.62 + rnd() * 0.2), r * 0.6, lvl - 1); }
    };
    grow([0, -0.1, 0], [0.06 - rnd() * 0.12, 1, 0.06 - rnd() * 0.12], h * 0.34, 0.17, 4); solid(B, -0.2, 0, -0.2, 0.2, h * 0.5, 0.2, { mat: 'wood', noShadow: true, noRoof: true }); B.pop();
  }

  /** Metal korkuluk/tel örgü çit (a→b). Mermi geçer, zombi geçemez. */
  function fence(B, ax, az, bx, bz, h) {
    const len = Math.hypot(bx - ax, bz - az); B.push(ax, 0, az, Math.atan2(-(bz - az), bx - ax)); const o = { m: L.RUST, c: [0.55, 0.56, 0.58], s: 0.8 };
    const n = Math.max(1, Math.round(len / 2.2)); for (let i = 0; i <= n; i++) B.tube([len * i / n, 0, 0], [len * i / n, h, 0], 0.035, 0.035, 5, o);
    B.tube([0, h - 0.05, 0], [len, h - 0.05, 0], 0.022, 0.022, 4, o); B.tube([0, 0.2, 0], [len, 0.2, 0], 0.022, 0.022, 4, o);
    for (let i = 0.16; i < len; i += 0.2) B.tube([i, 0.2, 0], [i, h + 0.05, 0], 0.011, 0.011, 3, o);
    solid(B, 0, 0, -0.06, len, h, 0.06, { mat: 'metal', noShadow: true, noRoof: true, noBullet: true }); B.pop();
  }

  /** Ahşap kasa. */
  function crate(B, x, z, s, yaw, y) {
    B.push(x, y || 0, z, yaw || 0); const h = s / 2, o = { m: L.WOOD, c: [0.9, 0.82, 0.7], s: 0.7 }; B.box(-h, 0, -h, h, s, h, o); const t = 0.04, f = { m: L.WOOD, c: [0.7, 0.62, 0.52], s: 0.7 };
    for (const k of [0, s - 0.1]) { B.box(-h - t, k, -h - t, h + t, k + 0.1, -h, f); B.box(-h - t, k, h, h + t, k + 0.1, h + t, f); B.box(-h - t, k, -h, -h, k + 0.1, h, f); B.box(h, k, -h, h + t, k + 0.1, h, f); }
    solid(B, -h - t, 0, -h - t, h + t, s, h + t, { mat: 'wood' }); B.pop();
  }

  /** Çöp konteyneri. */
  function dumpster(B, x, z, yaw) {
    B.push(x, 0, z, yaw); const o = { m: L.RUST, c: [0.4, 0.62, 0.45], s: 0.6 }; B.push(0, 0, 0, Math.PI / 2); B.extrude([[-0.5, 0.15], [-0.62, 1.1], [0.62, 1.25], [0.5, 0.15]], 0.95, 0.03, o); B.pop();
    B.box(-0.98, 1.16, -0.64, 0.98, 1.24, 0.64, { m: L.PAINT, c: DARK, g: 0.5 }); for (let i = 0; i < 3; i++) bag(B, -0.9 + i * 0.7, 0.95 + rnd() * 0.3); solid(B, -0.98, 0, -0.6, 0.98, 1.24, 0.6, { mat: 'metal' }); B.pop();
  }
  /** Çöp torbası (yalnızca görsel). */
  function bag(B, x, z) { const r = 0.24 + rnd() * 0.1, o = { m: L.PAINT, c: [0.07, 0.07, 0.08], g: 0.8, s: 2 }; B.tube([x, 0, z], [x, r * 0.8, z], r * 0.85, r, 7, o); B.tube([x, r * 0.8, z], [x + 0.03, r * 1.5, z], r, r * 0.25, 7, o); }

  /** Bank. */
  function bench(B, x, z, yaw) {
    B.push(x, 0, z, yaw); const w = { m: L.WOOD, c: [0.75, 0.6, 0.45], s: 0.9 }, m = { m: L.RUST, c: IRON };
    for (let i = 0; i < 3; i++) B.box(-0.85, 0.42, -0.2 + i * 0.15, 0.85, 0.46, -0.08 + i * 0.15, w); for (let i = 0; i < 2; i++) B.box(-0.85, 0.6 + i * 0.17, -0.27, 0.85, 0.72 + i * 0.17, -0.23, w);
    for (const s of [-0.7, 0.65]) { B.box(s, 0, -0.22, s + 0.05, 0.42, 0.24, m); B.box(s, 0.42, -0.24, s + 0.05, 0.9, -0.2, m); } solid(B, -0.85, 0, -0.27, 0.85, 0.5, 0.24, { mat: 'wood', noShadow: true }); B.pop();
  }

  /** Ürün rafı (market). */
  function shelf(B, x, z, yaw, len) {
    B.push(x, 0, z, yaw); const h = len / 2, m = { m: L.PAINT, c: [0.42, 0.43, 0.42], g: 0.5 }; B.box(-h, 0, -0.3, h, 1.85, 0.3, m);
    for (const s of [1, -1]) { const a = [-h * s, 0.1, 0.305 * s], b = [h * s, 0.1, 0.305 * s]; B.quad(a, b, [b[0], 1.8, b[2]], [a[0], 1.8, a[2]], { m: L.GOODS, uv: [rnd(), 0, rnd() + len / 2, 1] }); for (let i = 1; i < 4; i++) B.box(-h, 0.1 + i * 0.425 - 0.03, s > 0 ? 0.3 : -0.38, h, 0.1 + i * 0.425, s > 0 ? 0.38 : -0.3, m); }
    solid(B, -h, 0, -0.36, h, 1.85, 0.36, { mat: 'metal' }); B.pop();
  }

  /** Masa. */
  function desk(B, x, z, yaw, w) {
    B.push(x, 0, z, yaw); const o = { m: L.WOOD, c: [0.62, 0.5, 0.4], s: 0.8 }, h = w / 2; B.box(-h, 0.72, -0.38, h, 0.77, 0.38, o); B.box(-h, 0, -0.36, -h + 0.45, 0.72, 0.34, o); B.box(h - 0.06, 0, -0.36, h, 0.72, 0.34, o); B.box(-h, 0.3, -0.36, h, 0.72, -0.32, o);
    B.box(-0.1, 0.77, -0.12, 0.35, 1.1, -0.05, { m: L.PAINT, c: DARK }); B.box(-0.45, 0.77, 0, -0.15, 0.79, 0.25, { m: L.PLASTER, c: [1, 1, 0.95] }); solid(B, -h, 0, -0.38, h, 0.78, 0.38, { mat: 'wood', noShadow: true }); B.pop();
  }

  /** İki direk arasında sarkan elektrik telleri. */
  function wires(B, a, b, sag) { for (const off of [-0.35, 0, 0.35]) { let p = null; for (let i = 0; i <= 7; i++) { const t = i / 7, q = [a[0] + (b[0] - a[0]) * t + off, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t + off * 0.3]; if (p) B.tube(p, q, 0.016, 0.016, 3, { m: L.PAINT, c: [0.05, 0.05, 0.05], g: 0.3 }); p = q; } } }
  /** Ahşap elektrik direği. */
  function pole(B, x, z, yaw) { B.push(x, 0, z, yaw); const o = { m: L.BARK, c: [0.7, 0.6, 0.5], s: 0.6 }; B.tube([0, 0, 0], [0, 8, 0], 0.14, 0.1, 7, o); B.box(-0.8, 7.3, -0.06, 0.8, 7.42, 0.06, o); solid(B, -0.13, 0, -0.13, 0.13, 8, 0.13, { mat: 'wood', noShadow: true, noRoof: true }); B.pop(); }

  /** Duvarda aydınlık tabela. row: tabela numarası, k: ışıma türü. Yerel +z'ye bakar. */
  function sign(B, x, y, z, w, h, row, o) {
    o = o || {}; B.box(x - w / 2 - 0.06, y - 0.06, z - 0.12, x + w / 2 + 0.06, y + h + 0.06, z, { m: L.PAINT, c: DARK });
    B.quad([x - w / 2, y, z + 0.01], [x + w / 2, y, z + 0.01], [x + w / 2, y + h, z + 0.01], [x - w / 2, y + h, z + 0.01], { m: L.SIGN, uv: SS.textures.signUV(row), e: o.e === undefined ? 3 : o.e, k: o.k === undefined ? 3 : o.k });
    if (o.light) light(B, x, y - 0.1, z + 0.9, o.light, 8, { powered: true });
  }
  /** Duvar afişi. */
  function poster(B, x, y, z, i) { const w = 0.5, h = 1.0; B.quad([x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z], { m: L.POSTER, uv: SS.textures.posterUV(i) }); }

  /** Tek pencere (yerel duvar düzleminde, +z dışarı). lit: perdeli ışıklı pencere, boarded: tahtalı. */
  function windowAt(B, x, y, w, h, kind) {
    const f = { m: L.CONCRETE, c: [0.75, 0.73, 0.7], s: 0.7 };
    B.box(x - 0.1, y - 0.12, 0, x + w + 0.1, y, 0.16, Object.assign({ skip: 'z' }, f)); B.box(x - 0.08, y + h, 0, x + w + 0.08, y + h + 0.12, 0.1, Object.assign({ skip: 'z' }, f));
    B.box(x - 0.08, y, 0, x, y + h, 0.08, Object.assign({ skip: 'zyY' }, f)); B.box(x + w, y, 0, x + w + 0.08, y + h, 0.08, Object.assign({ skip: 'zyY' }, f));
    if (kind === 'lit') B.quad([x, y, 0.015], [x + w, y, 0.015], [x + w, y + h, 0.015], [x, y + h, 0.015], { m: L.WINDOW, uv: [0, 0, 1, 1], e: 1.5, k: rnd() < 0.2 ? 6 : 3 });
    else { B.quad([x, y, 0.015], [x + w, y, 0.015], [x + w, y + h, 0.015], [x, y + h, 0.015], { m: L.GLASS, c: [0.5, 0.55, 0.6] }); B.box(x + w / 2 - 0.025, y, 0.015, x + w / 2 + 0.025, y + h, 0.05, Object.assign({ skip: 'zyY' }, f)); }
    if (kind === 'board') for (let i = 0; i < 3; i++) { B.push(x + w / 2, y + 0.25 + i * h * 0.32, 0.07, 0, 0, (rnd() - 0.5) * 0.35); B.box(-w * 0.62, -0.09, 0, w * 0.62, 0.09, 0.03, { m: L.WOOD, c: [0.8, 0.7, 0.55], s: 0.9 }); B.pop(); }
  }

  /**
   * Girilemeyen bina. style: {m,c} duvar, floors, fh kat yüksekliği, shops: zemin katta kepenkli dükkânlar.
   */
  function building(B, x0, z0, x1, z1, floors, st) {
    const fh = st.fh || 3.3, H = floors * fh + 0.6, y0 = st.y0 || 0, w = { m: st.m, c: st.c, s: 0.33 }; B.box(x0, y0, z0, x1, y0 + H, z1, Object.assign({ skip: 'yY' }, w)); B.quad([x0, y0 + H, z1], [x1, y0 + H, z1], [x1, y0 + H, z0], [x0, y0 + H, z0], { m: L.GRAVEL, s: 0.4 });
    P.add((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, y0, y0 + H + 0.8, 0);
    const sides = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]];
    sides.forEach((s, si) => {
      const len = Math.hypot(s[2] - s[0], s[3] - s[1]); B.push(s[0], y0, s[1], Math.atan2(-(s[3] - s[1]), s[2] - s[0]));
      const trim = { m: L.CONCRETE, c: [0.7, 0.68, 0.64], s: 0.5, skip: 'z' }; B.box(-0.12, H - 0.15, 0, len + 0.12, H + 0.5, 0.18, { m: L.CONCRETE, c: [0.62, 0.6, 0.57], s: 0.5 }); if (!st.y0) { B.box(0, 0, 0, len, 0.55, 0.06, trim); B.box(0, fh - 0.12, 0, len, fh + 0.1, 0.12, trim); }
      if (!(st.blind && st.blind.includes(si))) {
        const n = Math.max(1, Math.floor(len / 2.9)), gap = len / n;
        for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
          const cx = gap * (i + 0.5), y = f * fh;
          if (f === 0 && !st.y0) {
            if (st.shops && i % 2 === 0 && gap > 2.4) { B.box(cx - 1.15, 0, 0, cx + 1.15, 2.6, 0.05, { m: L.SHUTTER, c: [0.8, 0.8, 0.82], s: 0.42, skip: 'z' }); B.box(cx - 1.25, 2.6, 0, cx + 1.25, 2.95, 0.2, { m: L.PAINT, c: DARK, skip: 'z' }); }
            else if (rnd() < 0.5) windowAt(B, cx - 0.6, 1.0, 1.2, 1.4, rnd() < 0.5 ? 'board' : ''); else if (rnd() < 0.5) poster(B, cx - 0.25, 1.1, 0.07, (rnd() * 8) | 0);
          } else {
            const r = rnd(); windowAt(B, cx - 0.55, y + 0.95, 1.1, 1.5, r < (st.lit || 0.16) ? 'lit' : r > 0.86 ? 'board' : '');
            if (rnd() < 0.14) { B.box(cx - 0.45, y + 0.25, 0, cx + 0.4, y + 0.8, 0.34, { m: L.PAINT, c: [0.62, 0.62, 0.6], g: 0.5 }); B.tube([cx, y + 0.52, 0.34], [cx, y + 0.52, 0.35], 0.2, 0.2, 8, { m: L.PAINT, c: DARK, cap: 1 }); }
          }
        }
      }
      B.tube([0.25, 0, 0.12], [0.25, H, 0.12], 0.055, 0.055, 6, { m: L.RUST, c: [0.6, 0.6, 0.6] }); B.pop();
    });
    // Çatı detayları: su deposu, havalandırma, anten
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; B.box(mx - 1.4, y0 + H, mz - 1, mx + 0.6, y0 + H + 1.6, mz + 1, w); B.tube([mx + 2, y0 + H, mz], [mx + 2, y0 + H + 3.4, mz], 0.03, 0.02, 4, { m: L.RUST, c: IRON });
  }

  /**
   * Boşluklu (kapı/pencere) kalın duvar; a→b yönünde ilerlerken dış yüz +z tarafındadır.
   * @param {{p:number,w:number,y0:number,y1:number}[]} holes p: başlangıç, w: genişlik.
   */
  function wall(B, ax, az, bx, bz, h, holes, ext, int) {
    const len = Math.hypot(bx - ax, bz - az), T = 0.28; B.push(ax, 0, az, Math.atan2(-(bz - az), bx - ax));
    const seg = (a, b, y0, y1) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; B.box(a, y0, -T / 2, b, y1, 0, ext); B.box(a, y0, -T, b, y1, -T / 2, int); solid(B, a, y0, -T, b, y1, 0); };
    let p = 0; holes.slice().sort((q, r) => q.p - r.p).forEach((o) => {
      seg(p, o.p, 0, h); seg(o.p, o.p + o.w, 0, o.y0); seg(o.p, o.p + o.w, o.y1, h); p = o.p + o.w;
      const f = { m: L.WOOD, c: [0.5, 0.42, 0.36], s: 0.8 }; B.box(o.p, o.y0, -T - 0.03, o.p + 0.07, o.y1, 0.03, f); B.box(o.p + o.w - 0.07, o.y0, -T - 0.03, o.p + o.w, o.y1, 0.03, f); B.box(o.p, o.y1 - 0.07, -T - 0.03, o.p + o.w, o.y1, 0.03, f);
      if (o.bars) { for (let i = 0.2; i < o.w - 0.1; i += 0.22) B.tube([o.p + i, o.y0, -0.1], [o.p + i, o.y1, -0.1], 0.014, 0.014, 4, { m: L.RUST, c: IRON }); solid(B, o.p, o.y0, -0.12, o.p + o.w, o.y1, -0.08, { noShadow: true, noBullet: true, noRoof: true }); }
      if (o.sill) B.box(o.p - 0.08, o.y0 - 0.06, -T - 0.05, o.p + o.w + 0.08, o.y0, 0.1, { m: L.CONCRETE, c: [0.7, 0.7, 0.66] });
    }); seg(p, len, 0, h); B.pop();
  }

  /**
   * Girilebilir oda kabuğu: dört duvar, zemin, tavan ve üstünde kat.
   * holes: [güney, doğu, kuzey, batı] duvar boşlukları (duvar köşesinden metre).
   */
  function room(B, x0, z0, x1, z1, h, holes, st) {
    const ext = { m: st.m, c: st.c, s: 0.33 }, int = { m: L.PLASTER, c: st.ic || [0.8, 0.8, 0.74], s: 0.33 };
    wall(B, x0, z1, x1, z1, h, holes[0], ext, int); wall(B, x1, z1, x1, z0, h, holes[1], ext, int); wall(B, x1, z0, x0, z0, h, holes[2], ext, int); wall(B, x0, z0, x0, z1, h, holes[3], ext, int);
    B.quad([x0, 0.12, z1], [x1, 0.12, z1], [x1, 0.12, z0], [x0, 0.12, z0], { m: st.floor || L.TILE, s: st.fs || 0.5 }); P.add((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0.12, 0, { noShadow: true, noNav: true, noRoof: true });
    B.quad([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1], { m: L.CONCRETE, c: [0.62, 0.62, 0.6], s: 0.4 }); P.add((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, h, h + 0.3, 0);
    for (let x = x0 + 3; x < x1 - 1; x += 4) B.box(x, h - 0.28, z0, x + 0.25, h, z1, { m: L.CONCRETE, c: [0.5, 0.5, 0.48] });
    if (st.up) building(B, x0, z0, x1, z1, st.up, { m: st.m, c: st.c, y0: h, lit: 0.12 }); else { B.box(x0 - 0.15, h, z0 - 0.15, x1 + 0.15, h + 0.55, z1 + 0.15, { m: L.CONCRETE, c: [0.6, 0.6, 0.58], s: 0.4, skip: 'y' }); }
  }

  /** Tavan floresanı. emergency: elektriksiz de yanan loş acil durum lambası. */
  function ceilingLight(B, x, y, z, o) {
    o = o || {}; const c = o.c || [0.85, 1, 0.92]; B.box(x - 0.65, y - 0.1, z - 0.14, x + 0.65, y, z + 0.14, { m: L.PAINT, c: [0.6, 0.6, 0.6] });
    B.quad([x - 0.6, y - 0.105, z - 0.1], [x + 0.6, y - 0.105, z - 0.1], [x + 0.6, y - 0.105, z + 0.1], [x - 0.6, y - 0.105, z + 0.1], { m: L.PAINT, c, e: o.off ? 0 : o.emergency ? 3 : 7, k: o.emergency ? 0 : o.flicker ? 6 : 3 });
    if (!o.off) light(B, x, y - 0.5, z, c.map((q) => q * (o.emergency ? 1.1 : 3.4)), o.emergency ? 7 : 9, { powered: !o.emergency });
  }

  SS.props = { out, solid, block, light, lamp, car, bus, container, barrier, barrel, tree, fence, crate, dumpster, bag, bench, shelf, desk, wires, pole, sign, poster, windowAt, building, wall, room, ceilingLight, rnd };
})(window.SS);
