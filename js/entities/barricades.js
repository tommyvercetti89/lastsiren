/**
 * barricades.js — Oyuncunun kurduğu, zombilerin kırabildiği barikatlar (kum torbası + tahta).
 * Yol bulma barikatın içinden geçebilir (soft kutu): zombi önüne gelince durur ve ona vurur.
 * Böylece bir kapı tamamen kapatılsa bile zombiler yolsuz kalmaz ve dalga kilitlenmez.
 */
(function (SS) {
  'use strict';
  const P = SS.physics, U = SS.U, G = SS.gfx, L = SS.textures.L, MAX = 6, HP = 700, HX = 1.2, HZ = 0.28, H = 1.0, AHEAD = 1.7, list = []; let geo = null, mat = null;
  /** Zombi türüne göre bir vuruşun barikata hasarı (zorluktan bağımsız). */
  const HIT = { walker: 12, runner: 10, brute: 95 };

  /** Barikat modelini kurar. @param {THREE.Material} m Harita materyali. */
  function init(m) {
    mat = m; const b = new SS.Builder(), bag = (i) => ({ m: L.CLOTH, c: i % 2 ? [0.52, 0.45, 0.32] : [0.46, 0.41, 0.30], s: 1.4 }), wood = { m: L.WOOD, c: [0.66, 0.54, 0.42], s: 0.8 };
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5 - r; i++) b.bbox(-0.96 + r * 0.24 + i * 0.48, 0.11 + r * 0.2, (i % 2) * 0.03, 0.5, 0.21, 0.44, 0.07, bag(i + r));
    for (const x of [-1.0, 0, 1.0]) b.box(x - 0.045, 0, -0.27, x + 0.045, H, -0.19, wood); b.box(-1.2, 0.52, -0.19, 1.2, 0.68, -0.14, wood); b.box(-1.16, 0.8, -0.19, 1.18, 0.95, -0.14, wood); geo = b.finish()[0].geo;
  }

  /** Oyuncunun baktığı yöndeki kurulacak yer; uygun değilse null. */
  function spot() {
    const p = SS.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), x = p.x + fx * AHEAD, z = p.z + fz * AHEAD, y = P.floorAt(x, z, 0.1, p.y, 0.3); if (Math.abs(y - p.y) > 0.3) return null;
    for (const k of [-0.45, 0, 0.45]) if (P.isBlocked(x - fz * k, z + fx * k)) return null; if (P.raycast(p.x, p.y + 0.6, p.z, fx, 0, fz, AHEAD + 0.2)) return null;
    return list.some((o) => Math.hypot(o.x - x, o.z - z) < 1.2) ? null : { x, y, z, yaw: p.yaw };
  }
  const canPlace = () => list.length < MAX && !!spot();

  /** Oyuncunun önüne barikat kurar. @returns {boolean} kuruldu mu */
  function place() {
    const s = list.length < MAX ? spot() : null; if (!s) return false; const m = new THREE.Mesh(geo, mat); m.position.set(s.x, s.y, s.z); m.rotation.set(0, s.yaw, 0, 'YXZ'); m.updateMatrix(); m.matrixAutoUpdate = false; G.scene.add(m);
    const o = { m, x: s.x, y: s.y, z: s.z, hp: HP, dead: false }; o.box = P.add(s.x, s.z, HX, HZ, s.y, s.y + H, s.yaw, { mat: 'wood', noShadow: true, noRoof: true, soft: true }); list.push(o); P.buildNav(); SS.audio.play('thud', 0.9, 0.7); return true;
  }

  /** (x,z) dairesi bir barikata değiyor mu? @returns {object|null} barikat */
  function at(x, z, r) { for (const o of list) { const b = o.box, rx = x - b.cx, rz = z - b.cz; if (Math.abs(rx * b.c - rz * b.s) < b.hx + r && Math.abs(rx * b.s + rz * b.c) < b.hz + r) return o; } return null; }

  function remove(o) { o.dead = true; G.scene.remove(o.m); const i = P.boxes.indexOf(o.box); if (i >= 0) P.boxes.splice(i, 1); const k = list.indexOf(o); if (k >= 0) list.splice(k, 1); }
  /** Zombi darbesi: barikat hasar aldıkça geriye yatar, sonunda kırılır. */
  function damage(o, type) {
    if (o.dead) return; o.hp -= HIT[type] || HIT.walker; const b = o.box, chip = () => { const k = U.rand(-1, 1); SS.fx.impact(o.x + b.c * k, o.y + U.rand(0.4, 0.95), o.z - b.s * k, 0, 1, 0, 'wood'); }; chip(); SS.audio.at('thud', { x: o.x, y: o.y + 0.6, z: o.z }, 0.9, U.rand(0.6, 0.85));
    if (o.hp > 0) { o.m.rotation.x = (1 - o.hp / HP) * 0.22; o.m.updateMatrix(); o.m.matrixWorldNeedsUpdate = true; return; }
    for (let i = 0; i < 6; i++) chip(); SS.audio.at('stomp', { x: o.x, y: o.y + 0.5, z: o.z }, 1.2, 1.3); remove(o); P.buildNav(); SS.hud.toast(SS.t('barricadeDown'));
  }
  /** Yeni oyun: bütün barikatları kaldırır (yol ızgarasını çağıran yeniler). */
  function reset() { while (list.length) remove(list[0]); }

  SS.barricades = { list, MAX, init, canPlace, place, at, damage, reset };
})(window.SS);
