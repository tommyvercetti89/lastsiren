/**
 * utils.js — Tüm modüllerin kullandığı ortak matematik, rastgelelik ve gürültü araçları.
 *
 * MİMARİ NOT: Oyun, index.html'e çift tıklanarak (file://) da açılabilsin diye ES modülü
 * yerine klasik script kullanır. Her dosya kendi IIFE'si içinde çalışır ve yalnızca `SS`
 * ad alanına ekleme yapar; global kapsamı kirletmez.
 */
window.SS = window.SS || {};
(function (SS) {
  'use strict';

  const U = {};

  /** v değerini [a,b] aralığına sıkıştırır. */
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** a ile b arasında t oranında doğrusal geçiş. */
  U.lerp = (a, b, t) => a + (b - a) * t;
  /** GLSL smoothstep karşılığı: a..b arasında yumuşak 0..1 geçişi. */
  U.smooth = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** Kare hızından bağımsız üstel yaklaşma (k: hız katsayısı, dt: saniye). */
  U.damp = (cur, target, k, dt) => target + (cur - target) * Math.exp(-k * dt);
  /** Açı farkını [-PI, PI] aralığına indirger. */
  U.wrapAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

  /**
   * Tohumlu (tekrarlanabilir) rastgele sayı üreteci — harita her açılışta aynı olsun diye.
   * @param {number} seed Tam sayı tohum. @returns {function():number} 0..1 üreten fonksiyon.
   */
  U.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  /** a..b arası oyun içi (tohumsuz) rastgele sayı. */
  U.rand = (a, b) => a + Math.random() * (b - a);
  /** Diziden rastgele eleman. */
  U.pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // --- Gürültü (noise) ------------------------------------------------------------------
  const PERM = new Uint8Array(512);
  (function () {
    const r = U.rng(1337), p = [];
    for (let i = 0; i < 256; i++) p.push(i);
    for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  })();

  /** 3B değer gürültüsü. @returns {number} 0..1 */
  U.noise3 = function (x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let fx = x - xi, fy = y - yi, fz = z - zi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
    const X = xi & 255, Y = yi & 255, Z = zi & 255;
    const h = (a, b, c) => PERM[PERM[PERM[a & 255] + (b & 255)] + (c & 255)] / 255;
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(h(X, Y, Z), h(X + 1, Y, Z), fx), l(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), fx), fy),
      l(l(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), fx), l(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), fx), fy), fz);
  };

  /**
   * Kenarları birbirine oturan (döşenebilir) fbm gürültü alanı üretir.
   * @param {number} S Kenar piksel sayısı. @param {number} period İlk oktavdaki hücre sayısı.
   * @param {number} oct Oktav sayısı. @param {number} seed Tohum. @param {number} [stretch] Y ekseni periyot çarpanı.
   * @returns {Float32Array} S*S adet 0..1 değer (kontrastı normalize edilmiş).
   */
  U.tileFbm = function (S, period, oct, seed, stretch) {
    const out = new Float32Array(S * S);
    const sy = stretch || 1;
    let amp = 1;
    for (let o = 0; o < oct; o++) {
      const px = Math.min(S, Math.max(1, Math.round(period * (1 << o))));
      const py = Math.min(S, Math.max(1, Math.round(period * sy * (1 << o))));
      const r = U.rng(seed * 101 + o * 17 + 3);
      const grid = new Float32Array(px * py);
      for (let i = 0; i < grid.length; i++) grid[i] = r();
      // X yönündeki indeks ve ağırlıklar satırdan bağımsız: bir kez hesaplanır (hız).
      const xi = new Int32Array(S), xj = new Int32Array(S), xf = new Float32Array(S);
      for (let x = 0; x < S; x++) {
        const f = x / S * px, i = Math.floor(f), t = f - i;
        xi[x] = i % px; xj[x] = (i + 1) % px; xf[x] = t * t * (3 - 2 * t);
      }
      for (let y = 0; y < S; y++) {
        const f = y / S * py, i = Math.floor(f); let t = f - i; t = t * t * (3 - 2 * t);
        const r0 = (i % py) * px, r1 = ((i + 1) % py) * px, row = y * S;
        for (let x = 0; x < S; x++) {
          const a = grid[r0 + xi[x]], b = grid[r0 + xj[x]], c = grid[r1 + xi[x]], d = grid[r1 + xj[x]], u = xf[x];
          const p = a + (b - a) * u, q = c + (d - c) * u;
          out[row + x] += (p + (q - p) * t) * amp;
        }
      }
      amp *= 0.5;
    }
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < out.length; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    const k = 1 / (hi - lo || 1);
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) * k;
    return out;
  };

  /**
   * Döşenebilir hücresel (Worley) gürültü; çatlak ve çakıl dokuları için.
   * @returns {{f1:Float32Array, edge:Float32Array, id:Float32Array}} en yakın uzaklık, hücre kenarına yakınlık, hücre kimliği.
   */
  U.tileWorley = function (S, cells, seed) {
    const r = U.rng(seed), px = new Float32Array(cells * cells), py = new Float32Array(cells * cells), pid = new Float32Array(cells * cells);
    for (let i = 0; i < px.length; i++) { px[i] = r(); py[i] = r(); pid[i] = r(); }
    const f1 = new Float32Array(S * S), edge = new Float32Array(S * S), id = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x / S * cells, fy = y / S * cells, cx = Math.floor(fx), cy = Math.floor(fy);
      let a = 9, b = 9, best = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const k = ((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells);
        const dx = cx + i + px[k] - fx, dy = cy + j + py[k] - fy, d = dx * dx + dy * dy;
        if (d < a) { b = a; a = d; best = pid[k]; } else if (d < b) b = d;
      }
      const o = y * S + x; a = Math.sqrt(a); b = Math.sqrt(b);
      f1[o] = a; edge[o] = b - a; id[o] = best;
    }
    return { f1, edge, id };
  };

  /** Yükleme ekranının çizilebilmesi için tarayıcıya nefes aldırır. */
  U.nextFrame = () => new Promise((res) => {
    if (!document.hidden) { setTimeout(res, 0); return; }
    // Arka plandaki sekmede setTimeout 1 saniyeye yavaşlatılır; mesaj kanalı bundan etkilenmez.
    const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(); }; c.port2.postMessage(0);
  });

  SS.U = U;

  /**
   * Modüller arası olay hattı: birbirini doğrudan çağırmaları gerekmeyen parçaları gevşek bağlar.
   * on(ad, fn) dinler, emit(ad, ...veri) yayınlar. Bir dinleyicideki hata diğerlerini durdurmaz.
   */
  const handlers = {};
  SS.events = {
    on(name, fn) { (handlers[name] = handlers[name] || []).push(fn); },
    emit(name, ...args) { for (const fn of handlers[name] || []) { try { fn(...args); } catch (e) { console.error('[olay:' + name + ']', e); } } }
  };
})(window.SS);
