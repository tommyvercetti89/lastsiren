/**
 * builder.js — Basit şekilleri (kutu, boru, profil) birleştirip az sayıda büyük mesh üretir.
 * Bütün harita ve silahlar bununla kurulur. Geometri 26 metrelik parçalara bölünür; ekran
 * dışındaki parçalar hiç çizilmez (frustum culling).
 *
 * Ortak seçenekler (o): m = doku katmanı, c = [r,g,b] renk (0..1), s = metre başına doku tekrarı,
 * e = ışıma gücü, g = parlaklık çarpanı, k = özel tür (shaders.js UBER_FS açıklamasına bakın),
 * ground = yansıma geçişinde gizlenecek zemin mi.
 */
(function (SS) {
  'use strict';
  const CELL = 26, white = [1, 1, 1];
  const va = new THREE.Vector3(), vn = new THREE.Vector3();

  class Builder {
    /** @param {boolean} chunked true ise geometri konuma göre parçalara ayrılır (harita). */
    constructor(chunked) { this.chunked = !!chunked; this.groups = new Map(); this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); this.stack = []; /** Boş değilse eklenenler ayrı parçalarda toplanır ve su yansımasında çizilmez (kapalı mekân). */ this.zone = ''; }

    /** Yerel dönüşüm ekler: konum + yaw (y), pitch (x), roll (z). pop() ile geri alınır. */
    push(x, y, z, yaw, pitch, roll) {
      this.stack.push(this.M.clone());
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch || 0, yaw || 0, roll || 0, 'YXZ')); m.setPosition(x, y, z);
      this.M.multiply(m); this.N.setFromMatrix4(this.M); return this;
    }
    pop() { this.M.copy(this.stack.pop()); this.N.setFromMatrix4(this.M); return this; }

    /** Verilen dünya noktasının ait olduğu parça tamponunu döndürür. */
    _group(p, o) {
      const key = this.zone + (o.ground ? 'g' : 'm') + (this.chunked ? Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL) : '');
      let g = this.groups.get(key);
      if (!g) { g = { ground: !!o.ground, zone: this.zone, p: [], n: [], u: [], c: [], m: [], i: [] }; this.groups.set(key, g); }
      return g;
    }

    /**
     * Çokgen (3+ köşe, saat yönünün tersine) ekler.
     * @param {number[][]} pts Yerel köşeler. @param {number[][]} nrm Köşe normalleri. @param {number[][]} uvs @param {object} o
     */
    poly(pts, nrm, uvs, o) {
      va.set(pts[0][0], pts[0][1], pts[0][2]).applyMatrix4(this.M);
      const g = this._group(va, o), base = g.p.length / 3, c = o.c || white;
      const e = Math.min(255, Math.round((o.e || 0) * 16)), gl = Math.min(255, Math.round((o.g === undefined ? 1 : o.g) * 128));
      for (let i = 0; i < pts.length; i++) {
        va.set(pts[i][0], pts[i][1], pts[i][2]).applyMatrix4(this.M); vn.set(nrm[i][0], nrm[i][1], nrm[i][2]).applyMatrix3(this.N).normalize();
        g.p.push(va.x, va.y, va.z); g.n.push(vn.x * 127, vn.y * 127, vn.z * 127, 0); g.u.push(uvs[i][0], uvs[i][1]);
        g.c.push(Math.min(255, c[0] * 255), Math.min(255, c[1] * 255), Math.min(255, c[2] * 255), 255); g.m.push(o.m, e, gl, o.k || 0);
      }
      for (let i = 2; i < pts.length; i++) g.i.push(base, base + i - 1, base + i);
    }

    /** Düz normalli dörtgen. uv verilmezse kenar uzunluklarından metrik UV üretir. o.uv = [u0,v0,u1,v1]. */
    quad(a, b, c, d, o) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const n = [nx, ny, nz], s = o.s || 0.5; let uv;
      if (o.uv) { const q = o.uv; uv = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]]; }
      else { const w = Math.hypot(ux, uy, uz) * s, h = Math.hypot(wx, wy, wz) * s, ou = (a[0] + a[2]) * s, ov = a[1] * s; uv = [[ou, ov], [ou + w, ov], [ou + w, ov + h], [ou, ov + h]]; }
      this.poly([a, b, c, d], [n, n, n, n], uv, o);
    }

    /** Eksen hizalı kutu. o.skip içindeki yüzler çizilmez (x-,x+ → 'xX' vb.). o.top = üst yüze ayrı seçenek. */
    box(x0, y0, z0, x1, y1, z1, o) {
      const k = o.skip || '', t = o.top || o;
      if (k.indexOf('Z') < 0) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], o);
      if (k.indexOf('z') < 0) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], o);
      if (k.indexOf('X') < 0) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], o);
      if (k.indexOf('x') < 0) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], o);
      if (k.indexOf('Y') < 0) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], t);
      if (k.indexOf('y') < 0) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], o);
      return this;
    }

    /** Kenarları pahlı kutu (merkez + boyut). o.ec: aşınmış kenar rengi — silahlara gerçekçi metal hissi verir. */
    bbox(cx, cy, cz, w, h, d, b, o) {
      const X = w / 2, Y = h / 2, Z = d / 2; b = Math.min(b, X * 0.9, Y * 0.9, Z * 0.9); const x = X - b, y = Y - b, z = Z - b;
      const oe = o.ec ? Object.assign({}, o, { c: o.ec }) : o, P = (a, e, f) => [cx + a, cy + e, cz + f];
      this.quad(P(-x, -y, Z), P(x, -y, Z), P(x, y, Z), P(-x, y, Z), o); this.quad(P(x, -y, -Z), P(-x, -y, -Z), P(-x, y, -Z), P(x, y, -Z), o);
      this.quad(P(X, -y, z), P(X, -y, -z), P(X, y, -z), P(X, y, z), o); this.quad(P(-X, -y, -z), P(-X, -y, z), P(-X, y, z), P(-X, y, -z), o);
      this.quad(P(-x, Y, z), P(x, Y, z), P(x, Y, -z), P(-x, Y, -z), o); this.quad(P(-x, -Y, -z), P(x, -Y, -z), P(x, -Y, z), P(-x, -Y, z), o);
      for (const s of [1, -1]) for (const t of [1, -1]) {
        // Kenar pahları: köşe sırası işarete göre çevrilir ki yüz dışa baksın.
        const q = (a, e, f, g) => (s * t > 0 ? this.quad(a, e, f, g, oe) : this.quad(g, f, e, a, oe));
        q(P(s * x, t * Y, z), P(s * X, t * y, z), P(s * X, t * y, -z), P(s * x, t * Y, -z));
        q(P(-x, s * y, t * Z), P(x, s * y, t * Z), P(x, s * Y, t * z), P(-x, s * Y, t * z));
        q(P(s * X, y, t * z), P(s * x, y, t * Z), P(s * x, -y, t * Z), P(s * X, -y, t * z));
      }
      return this;
    }

    /** İki nokta arasında koni/boru. seg: kenar sayısı. o.cap: uçları kapat. */
    tube(a, b, r0, r1, seg, o) {
      const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length() || 1e-4; d.divideScalar(len);
      const t = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(t, d).normalize(), v = new THREE.Vector3().crossVectors(d, u), s = o.s || 0.5;
      const ring = (p, r, i) => { const A = i / seg * Math.PI * 2, c = Math.cos(A), q = Math.sin(A), n = [u.x * c + v.x * q, u.y * c + v.y * q, u.z * c + v.z * q]; return { n, p: [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r] }; };
      for (let i = 0; i < seg; i++) {
        const p0 = ring(a, r0, i), p1 = ring(a, r0, i + 1), q1 = ring(b, r1, i + 1), q0 = ring(b, r1, i), U0 = i / seg * Math.max(1, Math.round(r0 * 6.3 * s)), U1 = (i + 1) / seg * Math.max(1, Math.round(r0 * 6.3 * s));
        this.poly([p0.p, p1.p, q1.p, q0.p], [p0.n, p1.n, q1.n, q0.n], [[U0, 0], [U1, 0], [U1, len * s], [U0, len * s]], o);
      }
      if (o.cap) {
        const n1 = [d.x, d.y, d.z], n0 = [-d.x, -d.y, -d.z], A = [], B = [], ua = [];
        for (let i = 0; i < seg; i++) { A.push(ring(a, r0, seg - i).p); B.push(ring(b, r1, i).p); ua.push([Math.cos(i / seg * 6.283) * r0 * s, Math.sin(i / seg * 6.283) * r0 * s]); }
        this.poly(A, A.map(() => n0), ua, o); this.poly(B, B.map(() => n1), ua, o);
      }
      return this;
    }

    /**
     * (z,y) düzlemindeki profili x ekseni boyunca kalınlaştırır; araba gövdesi, kabza, dipçik için.
     * @param {number[][]} pts [z,y] noktaları. @param {number|function} hw Yarı genişlik veya (y,z)=>yarı genişlik.
     * @param {number} bev Kenar pahı. @param {object} o seçenekler (o.capO: yan yüzlere ayrı seçenek)
     */
    extrude(pts, hw, bev, o) {
      const V = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(V)) V.reverse();
      const n = V.length, W = typeof hw === 'function' ? hw : () => hw, s = o.s || 0.5, capO = o.capO || o, edgeO = o.ec ? Object.assign({}, o, { c: o.ec }) : o;
      const inset = V.map((p, i) => { // köşe açıortayı boyunca içe çekilmiş yan yüz noktası
        const a = V[(i + n - 1) % n], b = V[(i + 1) % n], n1 = new THREE.Vector2(p.y - a.y, a.x - p.x).normalize(), n2 = new THREE.Vector2(b.y - p.y, p.x - b.x).normalize();
        const m = n1.add(n2).normalize(); return new THREE.Vector2(p.x - m.x * bev, p.y - m.y * bev);
      });
      const tris = THREE.ShapeUtils.triangulateShape(inset, []);
      for (const sg of [1, -1]) for (const t of tris) {
        const q = (sg > 0 ? [t[2], t[1], t[0]] : [t[0], t[1], t[2]]).map((i) => inset[i]);
        const P = q.map((p) => [sg * W(p.y, p.x), p.y, p.x]);
        const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        const N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        this.poly(P, [N, N, N], q.map((p) => [p.x * s, p.y * s]), capO);
      }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = V[i], b = V[j], ia = inset[i], ib = inset[j], wa = W(a.y, a.x) - bev, wb = W(b.y, b.x) - bev;
        this.quad([wa, a.y, a.x], [wb, b.y, b.x], [-wb, b.y, b.x], [-wa, a.y, a.x], o);
        if (bev > 0) {
          this.quad([wb, b.y, b.x], [wa, a.y, a.x], [W(ia.y, ia.x), ia.y, ia.x], [W(ib.y, ib.x), ib.y, ib.x], edgeO);
          this.quad([-wa, a.y, a.x], [-wb, b.y, b.x], [-W(ib.y, ib.x), ib.y, ib.x], [-W(ia.y, ia.x), ia.y, ia.x], edgeO);
        }
      }
      return this;
    }

    /** Biriken verilerden BufferGeometry listesi üretir. @returns {{geo:THREE.BufferGeometry, ground:boolean, zone:string}[]} */
    finish() {
      const out = [];
      for (const g of this.groups.values()) {
        const b = new THREE.BufferGeometry(), nv = g.p.length / 3;
        b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g.p), 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(g.n), 4, true));
        b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.u), 2)); b.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(g.c), 4, true));
        b.setAttribute('mat', new THREE.BufferAttribute(new Uint8Array(g.m), 4, false));
        b.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i), 1)); b.computeBoundingSphere(); b.computeBoundingBox();
        out.push({ geo: b, ground: g.ground, zone: g.zone });
      }
      this.groups.clear(); return out;
    }
  }
  SS.Builder = Builder;
})(window.SS);
