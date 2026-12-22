/**
 * textures.js — Oyundaki bütün yüzey dokularını kodla üretir (hiç resim dosyası yoktur).
 * Dokular tek bir "doku dizisi"nde (texture array) tutulur: böylece tüm şehir tek
 * materyalle, çok az çizim çağrısıyla çizilir. Bu, performansın temel taşıdır.
 *
 * Renk dizisi:  RGB = yüzey rengi, A = parlaklık (gloss)
 * Normal dizisi: RG = yüzey eğimi, B = yükseklik, A = geniş ölçekli leke gürültüsü
 */
(function (SS) {
  'use strict';
  const U = SS.U;

  /** Katman numaraları — geometri oluşturucu bu adları kullanır. */
  const L = {
    ASPHALT: 0, PAVE: 1, BRICK: 2, PLASTER: 3, CONCRETE: 4, WOOD: 5, PAINT: 6, RUST: 7, SHUTTER: 8, TILE: 9,
    GRAVEL: 10, MUD: 11, GLASS: 12, SIGN: 13, POSTER: 14, CLOTH: 15, BARK: 16, SKIN: 17, WINDOW: 18, METAL: 19, GOODS: 20
  };
  const COUNT = 21;

  /** Tabela atlasındaki satırlar (her biri 1/8 yükseklik). */
  const SIGNS = [
    { t: 'KÖŞE MARKET', bg: '#7c1510', fg: '#ffe9c4' }, { t: 'POLİS  •  POLICE', bg: '#0c2c6e', fg: '#e6f0ff' },
    { t: 'ECZANE + PHARMACY', bg: '#04502c', fg: '#c9ffe0' }, { t: 'OTO TAMİR  •  GARAGE', bg: '#26221c', fg: '#ffb13d' },
    { t: 'YILDIZ PETROL', bg: '#0b1c2b', fg: '#ffd94a' }, { t: 'KARANTİNA  •  QUARANTINE', bg: '#c9a40c', fg: '#17130a' },
    { t: 'HOTEL PALAS', bg: '#1a0610', fg: '#ff4f6e' }, { t: '↑ KUZEY  •  NORTH ↑', bg: '#0d5130', fg: '#ffffff' }
  ];

  /** Kanvasa yağmur lekeli tabela/afiş/ürün katmanlarını çizer; piksel verisini döndürür. */
  function paintCanvas(S, kind, rnd) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    const k = S / 512; g.scale(k, k);
    if (kind === 'sign') {
      SIGNS.forEach((s, i) => {
        const y = i * 64;
        g.fillStyle = s.bg; g.fillRect(0, y, 512, 64);
        g.strokeStyle = s.fg; g.globalAlpha = 0.5; g.lineWidth = 2; g.strokeRect(5, y + 5, 502, 54); g.globalAlpha = 1;
        g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '900 40px "Arial Narrow", Impact, Arial, sans-serif'; g.fillText(s.t, 256, y + 34, 470);
      });
    } else if (kind === 'poster') {
      // 4x2 afiş ızgarası: kayıp ilanları, karantina uyarıları, duvar yazıları.
      const cap = ['KAYIP', 'SOKAĞA\nÇIKMAYIN', 'GÖRDÜNÜZ\nMÜ?', 'TAHLİYE\n06:00', 'ISIRILANLARI\nBİLDİRİN', 'KAYIP', 'SU\nKİRLİ', 'SİRENİ\nDUYUNCA\nKAÇ'];
      cap.forEach((t, i) => {
        const x = (i % 4) * 128, y = ((i / 4) | 0) * 256;
        const warn = i === 1 || i === 4 || i === 6;
        g.fillStyle = warn ? '#b89112' : i === 7 ? '#7d1a14' : '#b9b19c'; g.fillRect(x, y, 128, 256);
        g.fillStyle = i === 7 ? '#eadfc8' : '#1b1813'; g.textAlign = 'center'; g.font = '900 23px Impact, Arial, sans-serif';
        t.split('\n').forEach((line, j) => g.fillText(line, x + 64, y + 38 + j * 29, 116));
        if (t === 'KAYIP' || i === 2) { // Basit portre silüeti
          g.fillStyle = '#6f6a5d'; g.fillRect(x + 22, y + 100, 84, 96);
          g.fillStyle = '#2a2722'; g.beginPath(); g.arc(x + 64, y + 138, 20, 0, 7); g.fill();
          g.beginPath(); g.ellipse(x + 64, y + 192, 34, 26, 0, Math.PI, 0); g.fill();
        }
        g.globalAlpha = 0.6; g.fillStyle = '#1b1813';
        for (let j = 0; j < 4; j++) g.fillRect(x + 20, y + 206 + j * 10, 50 + rnd() * 38, 3);
        g.globalAlpha = 1;
      });
    } else if (kind === 'goods') {
      g.fillStyle = '#0d0c0b'; g.fillRect(0, 0, 512, 512);
      const hue = ['#5e2a22', '#2c4450', '#776333', '#3a4c33', '#65625a', '#4b3246', '#704430', '#2e3850'];
      for (let row = 0; row < 4; row++) {
        let x = 4;
        while (x < 500) {
          const w = 16 + rnd() * 34, h = 50 + rnd() * 52, base = row * 128 + 120;
          if (rnd() > 0.22) { // Bazı ürünler yağmalanmış (boşluk)
            g.fillStyle = hue[(rnd() * hue.length) | 0]; g.fillRect(x, base - h, w - 3, h);
            g.fillStyle = 'rgba(190,180,158,.55)'; g.fillRect(x + 3, base - h * 0.7, w - 9, h * 0.28);
          }
          x += w;
        }
        g.fillStyle = '#4b4a47'; g.fillRect(0, row * 128 + 120, 512, 8);
      }
    } else { // window: arkadan aydınlanan perdeli pencere
      const gr = g.createLinearGradient(0, 0, 0, 512);
      gr.addColorStop(0, '#ffd08a'); gr.addColorStop(1, '#9a5a22'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 14) { g.fillStyle = 'rgba(60,24,6,' + (0.12 + rnd() * 0.3) + ')'; if (x < 170 || x > 350) g.fillRect(x, 0, 8, 512); }
      g.fillStyle = '#120c08'; [[0, 0, 512, 22], [0, 490, 512, 22], [0, 0, 22, 512], [490, 0, 22, 512], [246, 0, 20, 512], [0, 180, 512, 16]].forEach((r) => g.fillRect(...r));
    }
    return g.getImageData(0, 0, S, S).data;
  }

  /**
   * Tüm katmanları üretir.
   * @param {number} S Doku kenarı (256/512). @param {number} aniso Anizotropik süzme düzeyi.
   * @param {function(number):Promise} progress 0..1 ilerleme bildirimi.
   * @returns {Promise<{albedo:THREE.DataArrayTexture, normal:THREE.DataArrayTexture}>}
   */
  async function build(S, aniso, progress) {
    const N = S * S, alb = new Uint8Array(N * 4 * COUNT), nrm = new Uint8Array(N * 4 * COUNT);
    const big = U.tileFbm(S, 4, 6, 1), mid = U.tileFbm(S, 16, 5, 2), fine = U.tileFbm(S, 64, 3, 3);
    const blot = U.tileFbm(S, 3, 4, 4), streakV = U.tileFbm(S, 48, 4, 5, 0.06), streakH = U.tileFbm(S, 4, 5, 6, 20);
    const crack = U.tileWorley(S, 6, 7), pebble = U.tileWorley(S, 48, 8), grit = U.tileWorley(S, 120, 9);
    await progress(0.3);
    const H = new Float32Array(N), rnd = U.rng(99);
    const { clamp, lerp, smooth } = U;
    const mod = (a, n) => ((a % n) + n) % n;

    /**
     * Bir katmanı doldurur. fn(o, u, v, out): out = [r,g,b (0..1), parlaklık, yükseklik].
     * bump: normal haritası kuvveti.
     */
    function layer(idx, bump, fn) {
      const out = [0, 0, 0, 0, 0], base = idx * N * 4;
      for (let y = 0, o = 0; y < S; y++) for (let x = 0; x < S; x++, o++) {
        fn(o, x / S, y / S, out);
        const p = base + o * 4;
        alb[p] = clamp(out[0], 0, 1) * 255; alb[p + 1] = clamp(out[1], 0, 1) * 255; alb[p + 2] = clamp(out[2], 0, 1) * 255;
        alb[p + 3] = clamp(out[3], 0, 1) * 255; H[o] = out[4];
      }
      const k = bump * S / 512;
      for (let y = 0, o = 0; y < S; y++) {
        const yu = mod(y - 1, S) * S, yd = ((y + 1) % S) * S;
        for (let x = 0; x < S; x++, o++) {
          const dx = (H[y * S + ((x + S - 1) % S)] - H[y * S + ((x + 1) % S)]) * k, dy = (H[yu + x] - H[yd + x]) * k;
          const il = 1 / Math.sqrt(dx * dx + dy * dy + 1), p = base + o * 4;
          nrm[p] = (dx * il * 0.5 + 0.5) * 255; nrm[p + 1] = (dy * il * 0.5 + 0.5) * 255;
          nrm[p + 2] = clamp(H[o], 0, 1) * 255; nrm[p + 3] = big[o] * 255;
        }
      }
    }
    const gray = (out, g, warm) => { out[0] = g * (1 + warm); out[1] = g; out[2] = g * (1 - warm); };

    layer(L.ASPHALT, 2.6, (o, u, v, c) => { // Çatlaklar yalnızca yıpranmış bölgelerde görünür
      const worn = smooth(0.52, 0.68, blot[o]), cr = 1 - worn * (1 - smooth(0.0, 0.028, crack.edge[o] + (mid[o] - 0.42) * 0.14)), p = grit.f1[o];
      gray(c, (0.27 + grit.id[o] * 0.10 + (blot[o] - 0.5) * 0.14 + (mid[o] - 0.5) * 0.08) * (0.45 + 0.55 * cr), 0.01);
      c[3] = 0.35 + (1 - p) * 0.12; c[4] = (1 - p) * 0.35 + mid[o] * 0.2 + cr * 0.45;
    });
    layer(L.PAVE, 7, (o, u, v, c) => { // 4x4 kaldırım taşı
      const gx = mod(u * 4, 1), gy = mod(v * 4, 1), e = Math.min(gx, 1 - gx, gy, 1 - gy), j = smooth(0.012, 0.04, e);
      const id = U.noise3(Math.floor(u * 4) * 7.3 + 0.5, Math.floor(v * 4) * 5.1 + 0.5, 1.5);
      gray(c, (0.36 + id * 0.12 + (mid[o] - 0.5) * 0.2 - (1 - blot[o]) * 0.06) * (0.35 + 0.65 * j), 0.03);
      c[3] = 0.3; c[4] = j * 0.7 + fine[o] * 0.12 + id * 0.12;
    });
    layer(L.BRICK, 7, (o, u, v, c) => {
      const row = Math.floor(v * 16), bx = u * 6 + (row & 1) * 0.5, gx = mod(bx, 1), gy = mod(v * 16, 1);
      const e = Math.min(Math.min(gx, 1 - gx) * 2.7, Math.min(gy, 1 - gy)), j = smooth(0.06, 0.17, e + (mid[o] - 0.5) * 0.1);
      const id = U.noise3((mod(Math.floor(bx), 6)) * 3.7 + 0.5, row * 9.1 + 0.5, 4.5), d = 0.65 + 0.35 * blot[o];
      const f = (0.75 + (mid[o] - 0.5) * 0.7) * d;
      c[0] = lerp(0.33 * d, (0.40 + id * 0.17) * f, j); c[1] = lerp(0.31 * d, (0.19 + id * 0.08) * f, j); c[2] = lerp(0.28 * d, (0.14 + id * 0.05) * f, j);
      c[3] = 0.18 + j * 0.1; c[4] = j * 0.7 + mid[o] * 0.25;
    });
    layer(L.PLASTER, 5, (o, u, v, c) => { // Dökülmüş sıva, altından tuğla görünür
      const peel = smooth(0.62, 0.66, blot[o] * 0.75 + mid[o] * 0.3), dirt = 0.68 + 0.32 * smooth(0.2, 0.75, streakV[o]);
      const row = Math.floor(v * 16), gx = mod(u * 6 + (row & 1) * 0.5, 1), gy = mod(v * 16, 1);
      const j = smooth(0.06, 0.16, Math.min(Math.min(gx, 1 - gx) * 2.7, Math.min(gy, 1 - gy)));
      const g = (0.6 + (mid[o] - 0.5) * 0.16) * dirt;
      c[0] = lerp(g * 1.02, 0.18 + 0.2 * j, peel); c[1] = lerp(g * 0.97, 0.17 + 0.06 * j, peel); c[2] = lerp(g * 0.88, 0.15 + 0.03 * j, peel);
      c[3] = 0.2; c[4] = lerp(0.75 + fine[o] * 0.1, j * 0.3 + mid[o] * 0.1, peel);
    });
    await progress(0.5);
    layer(L.CONCRETE, 4, (o, u, v, c) => {
      const seam = smooth(0.0, 0.012, Math.min(mod(u * 2, 1), mod(v * 2, 1)));
      const cr = smooth(0, 0.018, crack.edge[o] + (mid[o] - 0.35) * 0.12);
      gray(c, (0.42 + (big[o] - 0.5) * 0.18 + (fine[o] - 0.5) * 0.08) * (0.72 + 0.28 * streakV[o]) * (0.55 + 0.45 * seam) * (0.6 + 0.4 * cr), 0.025);
      c[3] = 0.25; c[4] = 0.5 * seam + cr * 0.25 + mid[o] * 0.25;
    });
    layer(L.WOOD, 6, (o, u, v, c) => {
      const p = u * 5, id = Math.floor(p), g = mod(p, 1), j = smooth(0.0, 0.04, Math.min(g, 1 - g));
      const grain = streakV[(o + id * 37 * S) % N], t = U.noise3(id * 5.3 + 0.5, 2.5, 0.5);
      const f = (0.55 + 0.6 * grain) * (0.75 + 0.35 * t) * (0.25 + 0.75 * j);
      c[0] = 0.40 * f; c[1] = 0.285 * f; c[2] = 0.19 * f; c[3] = 0.22; c[4] = j * 0.6 + grain * 0.35;
    });
    layer(L.PAINT, 1.2, (o, u, v, c) => {
      const s = smooth(0.80, 0.9, fine[o] * 0.5 + mid[o] * 0.55), d = 0.82 + 0.18 * blot[o];
      gray(c, lerp(0.92 * d, 0.42, s), 0); c[3] = lerp(0.82, 0.3, s) - (1 - blot[o]) * 0.12; c[4] = 0.5 - s * 0.2 + fine[o] * 0.03;
    });
    layer(L.RUST, 5, (o, u, v, c) => {
      const r = smooth(0.35, 0.65, big[o] * 0.7 + mid[o] * 0.35), f = 0.6 + 0.7 * mid[o];
      c[0] = lerp(0.30, 0.42 * f, r); c[1] = lerp(0.31, 0.21 * f, r); c[2] = lerp(0.31, 0.11 * f, r);
      c[3] = lerp(0.6, 0.14, r); c[4] = 0.5 + r * 0.25 * fine[o];
    });
    layer(L.SHUTTER, 8, (o, u, v, c) => { // Kepenk: yatay oluklar
      const w = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 12), r = smooth(0.6, 0.8, big[o] * 0.6 + streakV[o] * 0.5);
      const f = (0.55 + 0.45 * w) * (0.75 + 0.25 * mid[o]);
      c[0] = lerp(0.42, 0.36, r) * f; c[1] = lerp(0.43, 0.2, r) * f; c[2] = lerp(0.44, 0.12, r) * f; c[3] = lerp(0.55, 0.15, r); c[4] = w * 0.9;
    });
    layer(L.TILE, 4, (o, u, v, c) => {
      const cx = Math.floor(u * 4), cy = Math.floor(v * 4), gx = mod(u * 4, 1), gy = mod(v * 4, 1);
      const j = smooth(0.008, 0.025, Math.min(gx, 1 - gx, gy, 1 - gy)), dark = (cx + cy) & 1;
      const g = (dark ? 0.24 : 0.52) * (0.62 + 0.38 * smooth(0.25, 0.7, blot[o])) * (0.4 + 0.6 * j) + (mid[o] - 0.5) * 0.06;
      gray(c, g, 0.04); c[3] = 0.62 * (0.5 + 0.5 * blot[o]); c[4] = j * 0.8 + fine[o] * 0.04;
    });
    layer(L.GRAVEL, 7, (o, u, v, c) => {
      const p = 1 - pebble.f1[o]; gray(c, (0.16 + pebble.id[o] * 0.16) * (0.4 + 0.6 * p) * (0.7 + 0.5 * blot[o]), 0.03); c[3] = 0.25; c[4] = p * 0.9;
    });
    layer(L.MUD, 8, (o, u, v, c) => { // Çamur ve seyrek ölü çim
      const g = smooth(0.45, 0.7, mid[o] * 0.6 + fine[o] * 0.45), w = 1 - smooth(0.25, 0.45, blot[o]);
      c[0] = lerp(0.19, 0.24, g) * (1 - w * 0.4); c[1] = lerp(0.145, 0.235, g) * (1 - w * 0.4); c[2] = lerp(0.10, 0.12, g) * (1 - w * 0.4);
      c[3] = lerp(0.2, 0.85, w); c[4] = lerp(0.2 + mid[o] * 0.4 + g * fine[o] * 0.7, 0.1, w);
    });
    await progress(0.7);
    layer(L.GLASS, 1, (o, u, v, c) => {
      const d = smooth(0.45, 0.9, mid[o] * 0.5 + streakV[o] * 0.6); gray(c, 0.08 + d * 0.16, -0.05); c[3] = 0.95 - d * 0.5; c[4] = 0.5;
    });
    layer(L.CLOTH, 6, (o, u, v, c) => {
      const w = 0.5 + 0.25 * (Math.sin(u * Math.PI * 256) + Math.sin(v * Math.PI * 256)), f = 0.72 + 0.4 * mid[o];
      gray(c, (0.95 + 0.05 * w) * f * (0.75 + 0.25 * blot[o]), 0); c[3] = 0.12; c[4] = w * 0.03 + big[o] * 0.9;
    });
    layer(L.BARK, 9, (o, u, v, c) => { const g = streakV[o]; c[0] = 0.2 + g * 0.16; c[1] = 0.17 + g * 0.13; c[2] = 0.14 + g * 0.1; c[3] = 0.2; c[4] = g + mid[o] * 0.3; });
    layer(L.SKIN, 5, (o, u, v, c) => { // Damarlı, çürük deri; asıl renk köşe renklerinden gelir
      const vein = 1 - smooth(0, 0.06, crack.edge[o] + (mid[o] - 0.4) * 0.2), b = smooth(0.55, 0.8, blot[o]);
      c[0] = 0.86 - vein * 0.32 - b * 0.18 + (fine[o] - 0.5) * 0.15; c[1] = 0.82 - vein * 0.34 - b * 0.32 + (fine[o] - 0.5) * 0.15; c[2] = 0.8 - vein * 0.2 - b * 0.25;
      c[3] = 0.42 + b * 0.25; c[4] = 0.5 + vein * 0.2 + mid[o] * 0.45;
    });
    layer(L.METAL, 1.2, (o, u, v, c) => {
      const s = streakH[o]; gray(c, 0.66 + (s - 0.5) * 0.14 + (fine[o] - 0.5) * 0.08, -0.01); c[3] = 0.72 + (s - 0.5) * 0.25; c[4] = 0.5 + fine[o] * 0.05;
    });
    for (const [idx, kind] of [[L.SIGN, 'sign'], [L.POSTER, 'poster'], [L.GOODS, 'goods'], [L.WINDOW, 'window']]) {
      const d = paintCanvas(S, kind, rnd);
      layer(idx, 1, (o, u, v, c) => { // v ters çevrilir: kanvasın üstü dokunun v=1 tarafına gelir
        const q = ((S - 1 - Math.floor(v * S)) * S + (o % S)) * 4, dirt = 0.7 + 0.3 * smooth(0.2, 0.6, streakV[o]);
        c[0] = d[q] / 255 * dirt; c[1] = d[q + 1] / 255 * dirt; c[2] = d[q + 2] / 255 * dirt; c[3] = 0.4; c[4] = 0.5;
      });
    }
    await progress(0.95);

    const make = (data) => {
      const t = new THREE.DataArrayTexture(data, S, S, COUNT);
      t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
      return t;
    };
    return { albedo: make(alb), normal: make(nrm) };
  }

  /** Tabela atlasında i. satırın UV dikdörtgeni [u0,v0,u1,v1]. */
  const signUV = (i) => [0.004, 1 - (i + 1) / 8 + 0.004, 0.996, 1 - i / 8 - 0.004];
  /** Afiş atlasında i. afişin UV dikdörtgeni. */
  const posterUV = (i) => { const x = i % 4, y = (i / 4) | 0; return [x / 4 + 0.004, 1 - (y + 1) / 2 + 0.004, (x + 1) / 4 - 0.004, 1 - y / 2 - 0.004]; };

  SS.textures = { L, build, signUV, posterUV };
})(window.SS);
