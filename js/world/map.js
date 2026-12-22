/**
 * map.js — "Karaköprü" kasabasının yerleşimi ve atmosfer nesneleri (gökyüzü, yağmur).
 *
 *            KUZEY KAPISI (z = -46)
 *   Trafo sahası | Apartman  ║ Otel      | Otopark
 *                | Karakol   ║ Market    |
 *   ═════════════ Doğu-Batı caddesi ════════════════
 *   Park, havuz              ║ Benzinlik + dükkân
 *   Apartman     | Oto Tamir ║ Apartman
 *            BAŞLANGIÇ (z = 36)
 */
(function (SS) {
  'use strict';
  const L = SS.textures.L, P = SS.physics, R = SS.props, G = SS.gfx, rnd = SS.U.rng(77);
  /**
   * Görev ve eşya noktaları (diğer modüller buradan okur). Sigorta, silah ve sarf malzemeleri için burada
   * gerekenden FAZLA yer vardır; items.js her oyunda bunlardan rastgele seçer (kaç tane: counts).
   * Yeni yer eklerken oyuncunun oraya yürüyüp uzanabildiğinden emin ol. place: bölge adının i18n anahtarı.
   */
  const spots = {
    start: { x: 0.5, z: 37, yaw: 0 },
    counts: { ammo: 8, med: 7, molotov: 5, parts: 6 },
    fuses: [
      { x: 24.6, y: 1.0, z: -21.8, place: 'z.market' }, { x: 10.95, y: 1.13, z: -9.3, place: 'z.market' }, { x: -22.4, y: 0.79, z: -10, place: 'z.police' }, { x: -14.1, y: 1.18, z: -14, place: 'z.police' }, { x: -25.2, y: 1.05, z: 45.6, place: 'z.garage' }, { x: -22.4, y: 1.0, z: 45.2, place: 'z.garage' },
      { x: 44.0, y: 1.05, z: 14.2, place: 'z.gas' }, { x: 36, y: 0.15, z: 18.5, place: 'z.gas' }, { x: -28, y: 0.47, z: 27, place: 'z.park' }, { x: -33.4, y: 0.47, z: 23, place: 'z.park' }
    ],
    substation: { x: -38, y: 1.3, z: -29.6 }, radio: { x: -12.2, y: 1.1, z: -19.9 }, exit: { x: 0, z: -48 },
    loot: ['shotgun', 'rifle', 'sniper'], weapons: [{ x: -17, y: 0.97, z: -21.25 }, { x: 42.6, y: 1.05, z: 14.2 }, { x: -44.4, y: 1.15, z: -13.6 }, { x: -14.1, y: 1.18, z: -16.5 }, { x: 25.6, y: 1.05, z: -20.2 }, { x: 45.4, y: 1.03, z: 30.6 }, { x: -23.8, y: 1.01, z: 45.2 }],
    ammo: [[-11, 40, 0.12], [13, -20.5, 0.12], [-20, -10, 0.12], [36, 23.5, 0.12], [-30, -34, 0], [38, -30, 0], [-28, 16.4, 0], [3, -34, 0], [23.5, -20.5, 0.12], [22, -12, 0.12], [45, 18, 0.12], [-19, 22.5, 0], [7.5, -30, 0.13], [-42, -30, 0]],
    med: [[2.2, 33.4, 0], [25.4, -9.8, 0.12], [-10.6, -9.6, 0.12], [44.6, 24.5, 0.12], [-24, 36, 0.12], [-46, -43, 0], [31, -43, 0], [-14, 36, 0.12], [-22.5, -15, 0.12], [35, 13, 0.12], [-41, 23.5, 0], [24, 30, 0]],
    molotov: [[16.6, 21.8, 0.15], [-22, 46.6, 0.12], [30, -12, 0], [-34, 27, 0], [-29, -44, 0], [-7.5, -20, 0.13], [14, 27, 0], [35, -18, 0], [-46, 20, 0]],
    parts: [[12.0, -20.5, 0.12], [-20, -9.0, 0.12], [-24.9, 35.2, 0.12], [36.9, 23.5, 0.12], [-31, -32, 0], [37, -30, 0], [13.5, -14, 0.12], [-34, -29, 0], [18, -26, 0], [2, -41, 0], [-39.5, 18, 0], [44, -26, 0]],
    barrels: [[12.6, 11, 0], [29.6, 17.6, 0], [-10.4, 45.5, 0.12], [-31, -24.6, 0], [34, -22, 0], [4.6, -20.4, 0], [-22, -2.8, 0], [21, 3.4, 0], [-4.6, 16.8, 0]]
  };
  let gate = null, substationLamp = null;

  /** Yollar, kaldırımlar, zeminler. */
  function ground(B) {
    const road = { m: L.ASPHALT, s: 0.25, k: 1, ground: true }, line = (x0, z0, x1, z1) => B.quad([x0, 0.006, z1], [x1, 0.006, z1], [x1, 0.006, z0], [x0, 0.006, z0], { m: L.ASPHALT, s: 0.25, k: 2, ground: true, g: 1.2 });
    const plane = (x0, z0, x1, z1, y, o) => { for (let x = x0; x < x1 - 0.01; x += 13) for (let z = z0; z < z1 - 0.01; z += 13) { const a = Math.min(x + 13, x1), b = Math.min(z + 13, z1); B.quad([x, y, b], [a, y, b], [a, y, z], [x, y, z], Object.assign({ uv: [x * o.s, -b * o.s, a * o.s, -z * o.s] }, o)); } };
    plane(-6, -62, 6, 52, 0, road); plane(-52, -5, -6, 5, 0, road); plane(6, -5, 52, 5, 0, road);
    for (let z = -44; z < 46; z += 4.4) if (Math.abs(z + 1) > 8) line(-0.08, z, 0.08, z + 2.2);
    for (let x = -46; x < 46; x += 4.4) if (Math.abs(x + 1) > 9) line(x, -0.08, x + 2.2, 0.08);
    for (let i = 0; i < 9; i++) { line(-5.4 + i * 1.25, 6, -4.7 + i * 1.25, 8.6); line(-5.4 + i * 1.25, -8.6, -4.7 + i * 1.25, -6); }
    // Kaldırımlar (kenar taşı dahil)
    const side = (x0, z0, x1, z1) => { B.box(x0, 0, z0, x1, 0.13, z1, { m: L.CONCRETE, c: [0.85, 0.85, 0.82], s: 0.6, top: { m: L.PAVE, s: 0.4 }, skip: 'y' }); P.add((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, 0.13, 0, { noShadow: true, noNav: true, noRoof: true }); };
    for (const s of [1, -1]) for (const t of [1, -1]) { side(s > 0 ? 6 : -9, t > 0 ? 5 : -46, s > 0 ? 9 : -6, t > 0 ? 50 : -5); side(s > 0 ? 9 : -50, t > 0 ? 5 : -8, s > 0 ? 50 : -9, t > 0 ? 8 : -5); }
    plane(-50, -50, -9, -8, 0.02, { m: L.GRAVEL, s: 0.35 }); plane(9, -50, 27, -8, 0.02, { m: L.CONCRETE, s: 0.3 }); plane(27, -50, 50, -8, 0.0, { m: L.ASPHALT, s: 0.25, k: 1, ground: true });
    plane(9, 8, 50, 50, 0.02, { m: L.CONCRETE, s: 0.3, c: [0.8, 0.8, 0.8] }); plane(-50, 8, -9, 50, 0.02, { m: L.MUD, s: 0.3 });
    for (let i = 0; i < 5; i++) line(30.5 + i * 3, -30, 30.62 + i * 3, -24.5);
  }

  /** Kuzeybatı: karakol, apartman, trafo sahası. */
  function northWest(B) {
    R.room(B, -25, -22, -9, -8, 4.2, [[{ p: 3, w: 1.6, y0: 1.2, y1: 2.6, bars: 1, sill: 1 }, { p: 10.5, w: 1.6, y0: 1.2, y1: 2.6, bars: 1, sill: 1 }], [{ p: 5.8, w: 2.0, y0: 0, y1: 2.6 }, { p: 1.6, w: 1.8, y0: 1.2, y1: 2.6, bars: 1, sill: 1 }, { p: 10.4, w: 1.8, y0: 1.2, y1: 2.6, bars: 1, sill: 1 }], [], [{ p: 9.4, w: 1.7, y0: 0, y1: 2.4 }]], { m: L.CONCRETE, c: [0.82, 0.86, 0.95], up: 1, ic: [0.62, 0.7, 0.72] });
    B.push(-9, 0, -15, Math.PI / 2); R.sign(B, 0, 3.05, 0.14, 5.4, 0.68, 1, { light: [0.7, 1.3, 3.4] }); R.poster(B, 3.9, 1.0, 0.02, 1); R.poster(B, -4.2, 1.1, 0.02, 4); B.pop();
    // Karakol içi: banko, masalar, nezarethane, telsiz
    R.block(B, -14.4, 0.12, -17.6, -13.8, 1.15, -12.6, { m: L.WOOD, c: [0.55, 0.45, 0.38], s: 0.7 }, { mat: 'wood', noShadow: true }); R.desk(B, -12.2, -20.4, 0, 2.2); R.desk(B, -18, -10, 0.2, 1.9); R.desk(B, -21.8, -10, -0.1, 1.9);
    B.box(-12.75, 0.89, -20.55, -11.95, 1.22, -20.15, { m: L.PAINT, c: [0.2, 0.24, 0.2] }); B.box(-12.7, 1.0, -20.15, -12.3, 1.15, -20.13, { m: L.PAINT, c: [0.2, 1, 0.4], e: 3 }); B.tube([-12.1, 1.22, -20.4], [-12.1, 2.1, -20.4], 0.008, 0.005, 4, { m: L.METAL, c: [0.6, 0.6, 0.6] });
    for (let z = -21.7; z < -17.2; z += 0.17) B.tube([-20, 0.12, z], [-20, 3.1, z], 0.02, 0.02, 5, { m: L.RUST, c: [0.6, 0.6, 0.62] }); P.add(-20, -19.5, 0.06, 2.3, 0, 3.1, 0, { noShadow: true, noBullet: true, mat: 'metal', noRoof: true });
    R.block(B, -18.2, 0.12, -21.6, -15.8, 0.95, -21.0, { m: L.PAINT, c: [0.25, 0.3, 0.34] }, { mat: 'metal', noShadow: true });
    R.ceilingLight(B, -12.5, 3.9, -15); R.ceilingLight(B, -19, 3.9, -13, { flicker: 1 }); R.ceilingLight(B, -16.5, 3.9, -19.6, { emergency: 1, c: [1, 0.12, 0.06] });
    R.building(B, -25, -46, -9, -26, 4, { m: L.BRICK, c: [1, 0.95, 0.92], lit: 0.2, shops: 1 });
    // Trafo sahası
    R.fence(B, -44, -38, -32, -38, 2.4); R.fence(B, -44, -38, -44, -26, 2.4); R.fence(B, -32, -38, -32, -26, 2.4); R.fence(B, -44, -26, -39.6, -26, 2.4); R.fence(B, -36.4, -26, -32, -26, 2.4);
    for (const x of [-41.6, -34.4]) { R.block(B, x - 0.9, 0, -35.4, x + 0.9, 2.2, -33.2, { m: L.RUST, c: [0.62, 0.68, 0.66], s: 0.5 }, { mat: 'metal' }); for (let i = 0; i < 6; i++) { B.box(x - 1.15, 0.4, -35.2 + i * 0.34, x + 1.15, 1.9, -35.1 + i * 0.34, { m: L.RUST, c: [0.5, 0.55, 0.54] }); } for (let i = -1; i <= 1; i++) { for (let k = 0; k < 4; k++) B.tube([x + i * 0.5, 2.2 + k * 0.16, -34.3], [x + i * 0.5, 2.34 + k * 0.16, -34.3], 0.11, 0.06, 7, { m: L.PAINT, c: [0.45, 0.22, 0.14] }); } }
    R.block(B, -39.2, 0, -30.6, -36.8, 2.15, -29.75, { m: L.RUST, c: [0.7, 0.72, 0.66], s: 0.5 }, { mat: 'metal' }); B.box(-38.6, 0.8, -29.75, -37.4, 1.8, -29.7, { m: L.PAINT, c: [0.2, 0.2, 0.2] }); for (let i = 0; i < 3; i++) B.box(-38.4 + i * 0.32, 1.0, -29.7, -38.2 + i * 0.32, 1.3, -29.68, { m: L.PAINT, c: [0.9, 0.55, 0.1], e: 1 });
    B.tube([-38, 2.15, -30.2], [-38, 6.6, -30.2], 0.09, 0.07, 6, { m: L.RUST, c: [0.6, 0.6, 0.6] }); B.box(-38.2, 6.5, -30.1, -37.8, 6.8, -29.8, { m: L.PAINT, c: [1, 0.08, 0.04], e: 7, k: 4 }); R.light(B, -38, 3.0, -28.6, [2.6, 0.5, 0.2], 8);
    R.wires(B, [-41.6, 2.9, -34.3], [-38, 6.5, -30.2], 0.4); R.wires(B, [-34.4, 2.9, -34.3], [-38, 6.5, -30.2], 0.4);
    R.container(B, -29, -30.5, 0, [0.62, 0.3, 0.22]); R.container(B, -45.6, -20, 0.05, [0.3, 0.42, 0.55]); R.container(B, -45.5, -20.2, 0.02, [0.55, 0.5, 0.3], 2.65); R.crate(B, -44.4, -13.6, 1.1, 0.1); R.crate(B, -45.7, -13.2, 1.2, 0.4); R.crate(B, -30, -41, 1.2, 0.5); R.crate(B, -30.4, -42.5, 1.0, 0.2);
    R.barrel(B, -33.5, -18, true); R.car(B, -41.2, -14, 0.5, { c: [0.6, 0.6, 0.56] }); R.fence(B, -50, -8, -41, -8, 2.2); R.fence(B, -35, -8, -25, -8, 2.2); R.lamp(B, -47, -29, Math.PI / 2);
  }

  /** Kuzeydoğu: market, otel, otopark. */
  function northEast(B) {
    R.room(B, 9, -24, 27, -8, 4.0, [[{ p: 2, w: 3.2, y0: 0.7, y1: 2.8, sill: 1 }, { p: 13.4, w: 1.8, y0: 0, y1: 2.5 }], [], [{ p: 2.2, w: 1.7, y0: 0, y1: 2.4 }], [{ p: 9.2, w: 2.2, y0: 0, y1: 2.6 }, { p: 1.6, w: 5.6, y0: 0.6, y1: 2.8, sill: 1 }, { p: 12.2, w: 2.8, y0: 0.6, y1: 2.8, sill: 1 }]], { m: L.PLASTER, c: [0.98, 0.88, 0.74], up: 2 });
    B.push(9, 0, -14, -Math.PI / 2); R.sign(B, 0, 3.02, 0.16, 6.2, 0.78, 0, { light: [3.6, 0.9, 0.45] }); B.pop(); B.push(20, 0, -8, 0); R.sign(B, 0, 3.0, 0.14, 4.4, 0.55, 2, { light: [0.5, 2.8, 1.1] }); B.pop();
    for (let i = 0; i < 3; i++) { R.shelf(B, 14.2 + i * 3.5, -15.6, Math.PI / 2, 5.4); } R.shelf(B, 13, -23.2, 0, 5.2);
    R.block(B, 10.6, 0.12, -11.2, 11.3, 1.1, -8.9, { m: L.WOOD, c: [0.5, 0.5, 0.5], s: 0.7 }, { mat: 'wood', noShadow: true }); B.box(10.7, 1.1, -10.4, 11.15, 1.4, -9.9, { m: L.PAINT, c: [0.15, 0.15, 0.16] });
    B.box(26.0, 0.12, -14, 26.7, 2.1, -9.0, { m: L.PAINT, c: [0.75, 0.78, 0.8] }); P.add(26.35, -11.5, 0.35, 2.5, 0, 2.1, 0, { mat: 'metal' }); B.quad([25.99, 0.4, -14], [25.99, 0.4, -9], [25.99, 2.0, -9], [25.99, 2.0, -14], { m: L.GOODS, uv: [0, 0, 1.6, 0.5], e: 0.9, k: 6 });
    R.wall(B, 21.2, -19.2, 26.8, -19.2, 4.0, [{ p: 0.4, w: 1.5, y0: 0, y1: 2.4 }], { m: L.PLASTER, c: [0.7, 0.7, 0.66], s: 0.33 }, { m: L.PLASTER, c: [0.6, 0.62, 0.6], s: 0.33 });
    R.block(B, 24, 0.12, -22.6, 26, 0.92, -21.2, { m: L.WOOD, c: [0.7, 0.62, 0.5], s: 0.7 }, { mat: 'wood', noShadow: true }); R.crate(B, 25.6, -20.2, 0.9, 0.1, 0.12);
    R.ceilingLight(B, 13, 3.7, -12); R.ceilingLight(B, 18, 3.7, -17, { flicker: 1 }); R.ceilingLight(B, 23, 3.7, -12); R.ceilingLight(B, 23.5, 3.7, -21.5, { emergency: 1, c: [0.2, 1, 0.45] });
    R.building(B, 9, -46, 27, -28, 5, { m: L.PLASTER, c: [0.75, 0.72, 0.78], lit: 0.22 }); B.push(9, 0, -36, -Math.PI / 2); R.sign(B, 0, 4.1, 0.35, 7, 0.88, 6, { e: 6, k: 6, light: [4.4, 0.6, 1.1] }); B.box(-2, 3.0, 0, 2, 3.12, 1.6, { m: L.PAINT, c: [0.3, 0.08, 0.1] }); B.box(-1, 0, 0, 1, 2.5, 0.08, { m: L.WOOD, c: [0.45, 0.3, 0.24], s: 0.5 }); B.pop();
    R.dumpster(B, 14, -25.2, 0); R.dumpster(B, 21.5, -26.6, Math.PI); R.barrel(B, 24.6, -25.4, true);
    // Otopark
    R.bus(B, 41, -36, 1.2, [0.75, 0.68, 0.42]); R.car(B, 32, -27, 0.06, { c: [0.5, 0.12, 0.1] }); R.car(B, 38.1, -27.2, Math.PI - 0.05, { c: [0.24, 0.3, 0.4] }); R.car(B, 36.4, -15.4, 1.9, { c: [0.62, 0.62, 0.62], hazard: 1 }); R.car(B, 45.8, -20, 0.1, { c: [0.16, 0.18, 0.17] }); R.car(B, 30.2, -38.4, 2.5, { burnt: 1 });
    R.container(B, 47, -12, 0, [0.35, 0.5, 0.36]); R.fence(B, 27, -8, 31, -8, 2.2); R.fence(B, 43, -8, 50, -8, 2.2); R.lamp(B, 48, -30, -Math.PI / 2); R.lamp(B, 28, -20, Math.PI / 2);
  }

  /** Güneydoğu: benzin istasyonu. */
  function southEast(B) {
    const col = { m: L.PAINT, c: [0.8, 0.8, 0.78], s: 0.5 }; B.box(13, 5.0, 12, 30, 5.7, 25, { m: L.PAINT, c: [0.85, 0.72, 0.2], s: 0.3 }); B.quad([13, 4.99, 12], [30, 4.99, 12], [30, 4.99, 25], [13, 4.99, 25], { m: L.PAINT, c: [0.7, 0.7, 0.7] }); P.add(21.5, 18.5, 8.5, 6.5, 5.0, 5.7, 0);
    for (const x of [17, 26]) for (const z of [14.6, 22.4]) R.block(B, x - 0.2, 0, z - 0.2, x + 0.2, 5, z + 0.2, col, { mat: 'metal', noRoof: true });
    for (const x of [17, 26]) { R.block(B, x - 0.6, 0, 16, x + 0.6, 0.15, 21, { m: L.CONCRETE, s: 0.6 }, { noShadow: true, noRoof: true, noNav: true }); for (const z of [17.2, 19.8]) { R.block(B, x - 0.35, 0.15, z - 0.45, x + 0.35, 1.75, z + 0.45, { m: L.PAINT, c: [0.72, 0.15, 0.1], s: 0.7 }, { mat: 'metal' }); for (const s of [1, -1]) B.box(s > 0 ? x + 0.35 : x - 0.37, 1.15, z - 0.3, s > 0 ? x + 0.37 : x - 0.35, 1.55, z + 0.3, { m: L.PAINT, c: [0.4, 1, 0.7], e: 1.4, k: 3 }); } }
    for (const x of [17.2, 25.8]) { B.box(x - 0.8, 4.93, 18, x + 0.8, 4.99, 19, { m: L.PAINT, c: [0.9, 0.97, 1], e: 8, k: 3 }); R.light(B, x, 4.6, 18.5, [4.6, 5.4, 6.0], 12, { powered: true }); }
    B.push(21.5, 0, 12, Math.PI); R.sign(B, 0, 5.05, 0.14, 7, 0.6, 4, { e: 4 }); B.pop(); B.tube([10.4, 0, 9.6], [10.4, 6.5, 9.6], 0.13, 0.13, 8, col); B.push(10.4, 0, 9.6, -Math.PI / 2); R.sign(B, 0, 6.2, 0.2, 3.6, 0.9, 4, { e: 4, light: [2.6, 2.1, 0.7] }); B.pop();
    R.room(B, 34, 12, 46, 26, 3.6, [[], [], [], [{ p: 5.6, w: 2.0, y0: 0, y1: 2.5 }, { p: 1, w: 3.6, y0: 0.7, y1: 2.6, sill: 1 }, { p: 9, w: 3.6, y0: 0.7, y1: 2.6, sill: 1 }]], { m: L.PLASTER, c: [0.9, 0.9, 0.86] });
    R.shelf(B, 39, 16, Math.PI / 2, 4); R.shelf(B, 42, 20.4, Math.PI / 2, 4.6); R.shelf(B, 38.6, 24.9, 0, 4); R.block(B, 41, 0.12, 13.8, 44.4, 1.02, 14.6, { m: L.WOOD, c: [0.5, 0.42, 0.36], s: 0.7 }, { mat: 'wood', noShadow: true }); R.ceilingLight(B, 40, 3.4, 18.5); R.ceilingLight(B, 43, 3.4, 13.2, { emergency: 1, c: [1, 0.5, 0.15] });
    R.car(B, 21.5, 18.4, 0.12, { c: [0.32, 0.36, 0.34] }); R.car(B, 30.4, 28.4, 1.3, { c: [0.7, 0.68, 0.62] }); R.barrel(B, 31.4, 31.6, true); R.dumpster(B, 32.4, 22.8, Math.PI / 2); R.crate(B, 46.8, 30, 1.2, 0.3); R.crate(B, 45.4, 30.6, 1.0, 0.8);
    R.building(B, 9, 36, 48, 50, 3, { m: L.BRICK, c: [0.86, 0.8, 0.76], lit: 0.14, shops: 1 }); R.lamp(B, 38, 33.6, Math.PI);
  }

  /** Güneybatı: park ve oto tamirhane. */
  function southWest(B) {
    // Havuz
    B.push(-28, 0, 21); const st = { m: L.CONCRETE, c: [0.8, 0.8, 0.76], s: 0.6 }; B.tube([0, 0, 0], [0, 0.6, 0], 3.2, 3.2, 20, st); B.tube([0, 0.6, 0], [0, 0.61, 0], 3.2, 2.8, 20, st); B.tube([0, 0.61, 0], [0, 0.35, 0], 2.8, 2.8, 20, st);
    B.quad([-2.3, 0.42, 2.3], [2.3, 0.42, 2.3], [2.3, 0.42, -2.3], [-2.3, 0.42, -2.3], { m: L.GLASS, c: [0.3, 0.4, 0.35], g: 1.1 }); B.tube([0, 0.4, 0], [0, 1.6, 0], 0.4, 0.28, 10, st); B.tube([0, 1.6, 0], [0, 1.85, 0], 0.3, 1.1, 12, st);
    B.tube([0, 1.85, 0], [0, 3.1, 0], 0.22, 0.12, 8, st); R.solid(B, -3, 0, -1.5, 3, 0.6, 1.5); R.solid(B, -1.5, 0, -3, 1.5, 0.6, 3); R.solid(B, -2.4, 0, -2.4, 2.4, 0.6, 2.4); R.solid(B, -0.4, 0, -0.4, 0.4, 3, 0.4, { noShadow: true }); B.pop();
    [[-14, 13], [-20, 12], [-13, 24], [-19, 29], [-36, 12], [-44, 15], [-37, 28], [-45, 27], [-24, 14.5], [-41, 21], [-15, 18.6], [-32, 31]].forEach((t) => R.tree(B, t[0], t[1], 6 + rnd() * 3.5));
    R.bench(B, -23, 18.5, -1.3); R.bench(B, -33.4, 23, 1.6); R.bench(B, -28, 27, Math.PI); R.barrel(B, -30, 28.6, true); R.fence(B, -9.3, 9, -9.3, 18, 1.1); R.fence(B, -9.3, 23, -9.3, 33, 1.1); R.fence(B, -48, 8.4, -32, 8.4, 1.1); R.fence(B, -26, 8.4, -9.4, 8.4, 1.1);
    for (let i = 0; i < 9; i++) { const x = -46 + rnd() * 34, z = 11 + rnd() * 20; if (Math.hypot(x + 28, z - 21) > 5) R.bag(B, x, z); }
    // Çadırlar: tahliye bekleyenlerin terk ettiği kamp
    for (const [x, z, y, c] of [[-39.5, 15.5, 0.4, [0.5, 0.32, 0.18]], [-43, 21.5, 1.3, [0.25, 0.36, 0.42]], [-20.4, 24.2, -0.5, [0.36, 0.4, 0.22]]]) { B.push(x, 0, z, y); B.extrude([[-1.2, 0], [0, 1.35], [1.2, 0]], 1.4, 0.02, { m: L.CLOTH, c, s: 0.7 }); R.solid(B, -1.4, 0, -0.75, 1.4, 1.1, 0.75, { mat: 'wood', noShadow: true }); B.pop(); }
    R.room(B, -27, 34, -9, 48, 4.4, [[], [{ p: 5, w: 4.4, y0: 0, y1: 3.4 }], [{ p: 12, w: 1.7, y0: 0, y1: 2.4 }], [{ p: 4, w: 1.6, y0: 1.3, y1: 2.6, bars: 1 }]], { m: L.BRICK, c: [0.9, 0.86, 0.84], floor: L.CONCRETE, fs: 0.35, ic: [0.66, 0.64, 0.58] });
    B.push(-9, 0, 40.8, Math.PI / 2); R.sign(B, 0, 3.55, 0.14, 5.2, 0.65, 3, { light: [3.0, 1.7, 0.5] }); B.pop();
    R.car(B, -18, 40, 1.62, { c: [0.4, 0.42, 0.2] }); R.block(B, -26.4, 0.12, 44.6, -21.4, 0.98, 45.9, { m: L.WOOD, c: [0.6, 0.5, 0.4], s: 0.7 }, { mat: 'wood', noShadow: true }); B.box(-26.6, 1.5, 36, -26.5, 2.8, 42, { m: L.WOOD, c: [0.4, 0.36, 0.32] });
    for (let i = 0; i < 4; i++) { B.tube([-12.2, 0.12 + i * 0.2, 46], [-12.2, 0.31 + i * 0.2, 46], 0.34, 0.34, 12, { m: L.PAINT, c: [0.1, 0.1, 0.1], g: 0.3, cap: 1 }); } P.add(-12.2, 46, 0.3, 0.3, 0, 0.95, 0, { noShadow: true });
    R.ceilingLight(B, -15, 4.1, 41); R.ceilingLight(B, -22, 4.1, 41, { flicker: 1 }); R.ceilingLight(B, -24, 4.1, 45, { emergency: 1, c: [1, 0.35, 0.08] }); R.building(B, -48, 36, -28, 50, 3, { m: L.CONCRETE, c: [0.8, 0.8, 0.82], lit: 0.15 }); R.lamp(B, -30, 33.4, Math.PI);
  }

  /** Cadde üzerindeki araçlar, lambalar, barikatlar ve sınır binaları. */
  function streets(B) {
    [[7.2, 28, -1], [-7.2, 14, 1], [7.2, -15, -1], [-7.2, -30, 1], [7.2, -41, -1], [-7.2, 42, 1]].forEach((l) => R.lamp(B, l[0], l[1], l[2] * Math.PI / 2));
    [[-20, 6.4, Math.PI], [-38, -6.4, 0], [22, -6.4, 0], [40, 6.4, Math.PI]].forEach((l, i) => R.lamp(B, l[0], l[1], l[2], i === 1));
    R.car(B, -2.4, 33.5, Math.PI + 0.12, { c: [0.55, 0.56, 0.6], lights: 1 }); R.car(B, 3.6, 21, 0.7, { burnt: 1 }); R.car(B, -3.6, 8.8, 0.2, { c: [0.18, 0.24, 0.36] }); R.car(B, 3.2, -10.2, -0.35, { c: [0.75, 0.75, 0.76], police: 1 }); R.car(B, -4.4, -24, 0.1, { c: [0.55, 0.16, 0.1] }); R.car(B, 3.4, -30, 2.7, { c: [0.7, 0.62, 0.3], hazard: 1 }); R.car(B, -4.2, -37.6, Math.PI, { c: [0.2, 0.2, 0.22] });
    R.car(B, -17, 1.8, 1.4, { c: [0.6, 0.6, 0.62] }); R.car(B, -31, -2.2, 1.9, { c: [0.34, 0.12, 0.12] }); R.car(B, 16, -2.2, 1.7, { c: [0.24, 0.34, 0.28] }); R.bus(B, 33, 1.4, 1.72, [0.55, 0.6, 0.66]);
    for (const [x, z, y] of [[-4, 27, 0.1], [-1.6, 27.3, -0.15], [4.6, -17, 1.4], [-3.2, -17.6, 0.2], [-0.9, -17.2, 0.05], [9.8, 1.6, 1.5], [-10, -1.4, 1.62]]) R.barrier(B, x, z, y);
    R.barrel(B, -5.2, 4, true); R.barrel(B, 5.2, -36.4, true);
    for (const z of [32, 8, -22, -44]) R.pole(B, 8.5, z, 0); const pz = [50, 32, 8, -22, -44]; for (let i = 0; i < 4; i++) R.wires(B, [8.5, 7.5, pz[i]], [8.5, 7.5, pz[i + 1]], 0.7);
    // Trafik ışığı: sarı yanıp söner
    for (const [x, z, y] of [[6.6, 6.2, 0], [-6.6, -6.2, Math.PI]]) { B.push(x, 0.13, z, y); B.tube([0, 0, 0], [0, 4.2, 0], 0.06, 0.05, 6, { m: L.PAINT, c: [0.2, 0.2, 0.2] }); B.box(-0.16, 3.4, 0.05, 0.16, 4.3, 0.3, { m: L.PAINT, c: [0.1, 0.1, 0.1] }); B.box(-0.1, 3.75, 0.3, 0.1, 3.95, 0.32, { m: L.PAINT, c: [1, 0.55, 0.05], e: 7, k: 4 }); R.solid(B, -0.08, 0, -0.08, 0.08, 4, 0.08, { noShadow: true, noRoof: true }); B.pop(); }
    // Güney barikatı
    R.container(B, -3.2, 46.5, Math.PI / 2, [0.55, 0.25, 0.2]); R.container(B, 3.3, 46.2, Math.PI / 2 + 0.06, [0.3, 0.4, 0.5]); R.container(B, 0.2, 46.6, Math.PI / 2 - 0.04, [0.45, 0.45, 0.4], 2.65); B.push(0, 0, 45, Math.PI); R.sign(B, 3.2, 1.2, 0.05, 3, 0.7, 5, { e: 0, k: 0 }); B.pop(); R.container(B, 8, 47, 0.1, [0.4, 0.4, 0.3]); R.container(B, -8, 47, 0, [0.35, 0.45, 0.35]);
    // Doğu/batı uçları
    for (const s of [1, -1]) { for (const z of [-3.6, 0.2, 3.8]) R.container(B, s * 47.4, z, z === 0.2 ? 0 : 0.03, z ? [0.42, 0.3, 0.22] : [0.3, 0.38, 0.4]); R.container(B, s * 47.4, -1.5, 0, [0.35, 0.42, 0.3], 2.65); for (const z of [-3, 0, 3]) R.barrier(B, s * 44.6, z, Math.PI / 2); B.box(s * 47 - 0.3, 5.3, 3, s * 47 + 0.3, 5.7, 3.6, { m: L.PAINT, c: [0.8, 0.9, 1], e: 8, k: 3 }); R.light(B, s * 45.6, 5.2, 2.6, [3.4, 4.2, 5.0], 13, { powered: true }); }
    // Sınır binaları ve görünmez sınırlar
    for (const s of [1, -1]) { R.building(B, s > 0 ? 50 : -58, -50, s > 0 ? 58 : -50, -8, 3, { m: L.BRICK, c: [0.7, 0.66, 0.64], blind: [0, s > 0 ? 1 : 3, 2] }); R.building(B, s > 0 ? 50 : -58, 8, s > 0 ? 58 : -50, 50, 3, { m: L.PLASTER, c: [0.66, 0.66, 0.68], blind: [0, s > 0 ? 1 : 3, 2] }); R.building(B, s > 0 ? 9 : -50, -56, s > 0 ? 50 : -9, -46.05, 3, { m: L.CONCRETE, c: [0.7, 0.7, 0.72], blind: [1, 2, 3] }); }
    for (const s of [1, -1]) { P.add(s * 50, 0, 0.6, 52, 0, 30, 0, { noShadow: true, noRoof: true }); P.add(0, s > 0 ? 49.6 : -51.4, 52, 0.6, 0, 30, 0, { noShadow: true, noRoof: true }); }
    // Uzak silüetler
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + rnd() * 0.12, d = 84 + rnd() * 30, w = 7 + rnd() * 9, h = 12 + rnd() * 26; B.push(Math.sin(a) * d, 0, Math.cos(a) * d, a); B.box(-w, 0, -w, w, h, w, { m: L.CONCRETE, c: [0.25, 0.27, 0.3], s: 0.1, skip: 'yZ' }); for (let k = 0; k < 3; k++) if (rnd() < 0.5) { const x = -w + rnd() * w * 1.8, y = 4 + rnd() * (h - 7); B.quad([x + 1, y, -w - 0.05], [x, y, -w - 0.05], [x, y + 1.3, -w - 0.05], [x + 1, y + 1.3, -w - 0.05], { m: L.WINDOW, uv: [0, 0, 1, 1], e: 1.6, k: 3 }); } B.pop(); }
  }

  /** Kuzey kapısı: kuleler + yukarı kalkan ağır çelik kapı. */
  function northGate(B, area, mat, depthMat) {
    for (const s of [1, -1]) { R.block(B, s > 0 ? 6.0 : -9, 0, -46.6, s > 0 ? 9 : -6.0, 7.4, -44.6, { m: L.CONCRETE, c: [0.8, 0.8, 0.78], s: 0.4 }); B.box(s > 0 ? 6.5 : -7.5, 6.6, -44.6, s > 0 ? 7.5 : -6.5, 7.0, -44.3, { m: L.PAINT, c: [0.9, 0.95, 1], e: 9, k: 3 }); R.light(B, s * 5.6, 6.4, -43.6, [4.0, 4.6, 5.4], 14, { powered: true, cone: 0.35, d: [0, -0.8, 0.6] }); }
    B.box(-6, 5.2, -46.5, 6, 7.0, -44.7, { m: L.CONCRETE, c: [0.8, 0.8, 0.78], s: 0.4 }); P.add(0, -45.6, 6, 0.9, 5.2, 7, 0); B.push(0, 0, -44.7); R.sign(B, 0, 5.6, 0.16, 7.2, 0.9, 7, { e: 3.5 }); B.pop(); R.barrier(B, -5, -42.4, 0.2); R.barrier(B, 5, -42.8, -0.3);
    const g = new SS.Builder(false); g.box(-6, 0, -0.18, 6, 5.2, 0.18, { m: L.RUST, c: [0.66, 0.68, 0.7], s: 0.35 }); for (let i = -5; i <= 5; i += 2) g.box(i - 0.12, 0, 0.18, i + 0.12, 5.2, 0.32, { m: L.RUST, c: [0.55, 0.56, 0.58], s: 0.5 }); for (const y of [0.3, 2.5, 4.7]) g.box(-6, y, 0.18, 6, y + 0.22, 0.36, { m: L.RUST, c: [0.8, 0.6, 0.15], s: 0.5 });
    const geo = g.finish()[0].geo, { mesh, sh } = SS.area.piece(area, geo, mat, depthMat); mesh.position.set(0, 0, -45.4); mesh.updateMatrix(); if (sh) sh.matrix.copy(mesh.matrix);
    gate = { mesh, sh, box: P.add(0, -45.4, 6, 0.3, 0, 5.2, 0, { mat: 'metal' }), open: 0 };
  }

  /** Kapı açıklığını ayarlar. k: 0 kapalı, 1 tamamen açık. */
  function setGate(k) { gate.open = k; gate.mesh.position.y = k * 5.0; gate.mesh.updateMatrix(); gate.mesh.matrixWorldNeedsUpdate = true; if (gate.sh) { gate.sh.matrix.copy(gate.mesh.matrix); gate.sh.matrixWorldNeedsUpdate = true; } const a = k < 0.45; if (a !== gate.box.active) { gate.box.active = a; P.buildNav(); } }

  /** Gökyüzü kubbesi, yağmur ve sıçrama mesh'leri. */
  function weather(profile) {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), G.material(SS.shaders.SKY_VS, SS.shaders.SKY_FS, { side: THREE.DoubleSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = 50; G.scene.add(sky);
    const inst = (n, vs, fs, order, quad) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(quad), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
      const m = new THREE.Mesh(g, G.material(vs, fs, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = order; m.layers.set(2); G.scene.add(m); return m;
    };
    inst(profile.rain, SS.shaders.RAIN_VS, SS.shaders.RAIN_FS, 90, [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]); inst(Math.round(profile.rain * 0.22), SS.shaders.SPLASH_VS, SS.shaders.SPLASH_FS, 80, [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);
  }

  /** Etkin alanın ışık hacmini elektrik durumuna göre değiştirir. */
  function setPower(on) { const vs = SS.area.current.volumes, v = on ? vs.on : vs.off; G.shared.uVolL.value = v.light; G.shared.uVolD.value = v.dir; G.shared.uPower.value = on ? 1 : 0; }

  /** Kasabayı kurar ve etkinleştirir. @returns {Promise<THREE.Material>} harita materyali (eşyalar da kullanır) */
  async function build(profile, progress) {
    const area = SS.area.open('town'), B = new SS.Builder(true), mat = G.uber(''), dm = profile.shadow ? G.depthOnly('') : null;
    ground(B); northWest(B); northEast(B); southEast(B); southWest(B); streets(B); northGate(B, area, mat, dm); await progress(0.35);
    await SS.area.close(area, B, { mat, depthMat: dm, spots, view: { y: 2.3, z: 22, dz: 9, ly: 2.6, lz: -30 } }, (k) => progress(0.35 + k * 0.6));
    SS.area.use('town'); P.buildNav(); weather(profile); setPower(false); await progress(1);
    return mat;
  }

  // spots, fires, beacons ve view, etkin alana göre SS.area.use() tarafından değiştirilir.
  SS.map = { spots, build, setPower, setGate, get gate() { return gate; }, fires: [], beacons: [], sounds: [], shelter: null, view: null };
})(window.SS);
