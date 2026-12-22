/**
 * mgun.js — Duvara kurulan sabit makineli tüfekler: yerleri, başına geçme/bırakma ve namlu ısısı.
 * Mermisi bitmez ama ısınır: kesintisiz ateşte kilitlenir ve soğuyana dek ateş etmez. Atışın kendisi
 * weapons.js'te diğer silahlarla ortaktır ('mgun' tanımı); burada yalnızca tüfeğe özgü kurallar vardır.
 */
(function (SS) {
  'use strict';
  const U = SS.U, L = SS.textures.L, G = SS.gfx, W0 = SS.wall, PLACES = [0, -4.8, 4.8, -9.6, 9.6], PIVOT = 1.12, STAND = 0.62; // PIVOT: tüfeğin yürüme yolundan yüksekliği, STAND: nişancının tüfeğe uzaklığı
  /** heat: atış başına ısı, cool: sn'de soğuma, resume: kilitlendikten sonra ateşin yeniden açıldığı ısı. Dönüş sınırları radyandır. */
  const HEAT = { shot: 0.0105, cool: 0.2, resume: 0.3 }, ARC = { yaw: 1.2, down: -0.85, up: 0.45 };
  const slots = []; let count = 0, heat = 0, hot = false, idle = 0, used = null, latch = false, shown = -1, smokeT = 0, coolK = 1, since = 0;

  /** Ayakları, dönen çatalları ve tüfekleri alana kurar (alan başına bir kez); hepsi gizli başlar. */
  function build(area, mat, dm) {
    slots.length = 0; const o = { m: L.RUST, c: [0.34, 0.35, 0.34], s: 0.8 }; let b = new SS.Builder(false); b.tube([0, 0, 0], [0, PIVOT - 0.07, 0], 0.045, 0.035, 8, o); for (const a of [0.5, 2.6, 4.71]) b.tube([0, 0.5, 0], [Math.cos(a) * 0.42, 0.02, Math.sin(a) * 0.42], 0.022, 0.02, 6, o); const stand = b.finish()[0].geo; b = new SS.Builder(false); /* çatal ayrı parçadır: tüfekle birlikte sağa sola döner */ for (const s of [1, -1]) b.box(s > 0 ? 0.034 : -0.048, PIVOT - 0.12, -0.06, s > 0 ? 0.048 : -0.034, PIVOT + 0.01, 0.06, o); b.box(-0.05, PIVOT - 0.12, -0.05, 0.05, PIVOT - 0.09, 0.05, o);
    const fork = b.finish()[0].geo, g = SS.weapons.models.mgun.geos; for (const x of PLACES) { const parts = [stand, fork].map((geo) => SS.area.piece(area, geo, mat, dm, true)), z = W0.Z + 0.44, guns = ['body', 'slide', 'mag'].map((k) => SS.area.piece(area, g[k], mat, null, true)); for (const q of parts) { q.mesh.position.set(x, W0.DECK, z); q.mesh.updateMatrix(); if (q.sh) q.sh.matrix.copy(q.mesh.matrix); } slots.push({ x, z, parts, guns, yaw: 0, pitch: -0.08, kick: 0, by: null /* başındaki kurtulan savaşçı (bkz. fighters.js) */ }); aim(slots[slots.length - 1]); }
  }
  /** Çatalı verilen yöne çevirir (gölgesiyle birlikte). */
  function turn(s, yaw) { const q = s.parts[1]; q.mesh.rotation.y = yaw; q.mesh.updateMatrix(); q.mesh.matrixWorldNeedsUpdate = true; if (q.sh) { q.sh.matrix.copy(q.mesh.matrix); q.sh.matrixWorldNeedsUpdate = true; } }
  /** Boştaki tüfeğin duruşunu günceller. */
  function aim(s) { turn(s, s.yaw); for (const q of s.guns) { q.mesh.position.set(s.x + Math.sin(s.yaw) * s.kick, W0.DECK + PIVOT, s.z + Math.cos(s.yaw) * s.kick); q.mesh.rotation.set(s.pitch, s.yaw, 0, 'YXZ'); q.mesh.updateMatrix(); q.mesh.matrixWorldNeedsUpdate = true; } }
  function show() { slots.forEach((s, i) => { const on = i < count; for (const q of s.parts) { q.mesh.visible = on; if (q.sh) q.sh.visible = on; } for (const q of s.guns) q.mesh.visible = on && used !== s; }); }

  /** Yeni oyun. @param {number} n başlangıçta kurulu tüfek sayısı */
  function reset(n) { count = Math.min(n, slots.length); heat = 0; hot = false; idle = 0; used = null; latch = false; shown = -1; coolK = 1; SS.player.mount = null; for (const s of slots) { s.yaw = s.kick = 0; s.pitch = -0.08; s.by = null; aim(s); } show(); }
  /** Duvara bir tüfek daha kurar. @returns {boolean} yer var mıydı */
  function add() { if (count >= slots.length) return false; count++; show(); return true; }

  /** Savaşçının kullandığı tüfeği çevirir. kick: namlunun o anki geri tepmesi (m). */
  function point(s, yaw, pitch, kick) { s.yaw = yaw; s.pitch = pitch; s.kick = kick; aim(s); }

  /** Tüfeğin başına geçer; başında bir savaşçı varsa o kenara çekilir ve oyuncu bırakınca geri döner. */
  function enter(s) { const p = SS.player; if (used || !p.alive || p.healing > 0) return; used = s; s.kick = 0; p.mount = { x: s.x, y: W0.DECK, z: s.z, h: PIVOT, r: STAND, yaw: ARC.yaw, down: ARC.down, up: ARC.up }; p.yaw = s.yaw; p.pitch = s.pitch; latch = true; since = 0; show(); SS.weapons.station(true); SS.audio.play('bolt', 0.7, 0.75); }
  /** Tüfeği bırakır. @param {string} [id] geçilecek silah (verilmezse önceki silah) */
  function leave(id) { const p = SS.player; if (!used) return; used.yaw = U.clamp(p.yaw, -ARC.yaw, ARC.yaw); used.pitch = U.clamp(p.pitch, ARC.down, ARC.up); aim(used); used = null; p.mount = null; latch = true; show(); SS.weapons.station(false, id); }
  /** Tüfeğin başındayken ekrandaki ipucu: ilk saniyelerde, parmakla oynarken hep (düğme görünsün). @returns {string|null} */
  const hint = () => (used && (since < 3.5 || SS.input.touch) ? SS.t('mgLeave') : null);
  /** Tüfeklerin E noktalarını kaydeder (eşyalar sıfırlandıktan sonra çağrılır). */
  function uses() { slots.forEach((s, i) => SS.items.use({ x: s.x, y: W0.DECK + PIVOT, z: s.z, time: 0.12, label: () => (i < count && !used ? SS.t(s.by ? 'mgTake' : 'mgUse', s.by && { n: s.by.name }) : null), ready: () => !latch, done: () => enter(s) })); }

  SS.events.on('shot', () => { if (SS.weapons.current !== 'mgun') return; idle = 0; heat = Math.min(1, heat + HEAT.shot * coolK); if (heat >= 1 && !hot) { hot = true; SS.audio.play('hiss', 0.7, 1); SS.hud.toast(SS.t('mgOver')); } });

  /** Isı, duman ve bırakma tuşu. */
  function update(dt) {
    if (!count) return; idle += dt; if (idle > 0.22) heat = Math.max(0, heat - HEAT.cool * dt * (hot ? 1.15 : 1) / coolK); if (hot && heat < HEAT.resume) { hot = false; SS.audio.play('bolt', 0.5, 0.9); } if (!SS.input.down.KeyE) latch = false;
    if (!used) return; since += dt; if (!SS.player.alive || (SS.input.hit('KeyE') && !latch)) { leave(); return; } turn(used, SS.player.yaw + SS.player.punchY); if (SS.weapons.current !== 'mgun') return; const k = Math.round(heat * 100) + (hot ? 1000 : 0); if (k !== shown) { shown = k; SS.hud.ammo(); }
    smokeT -= dt; if (heat > 0.45 && smokeT <= 0) { smokeT = 0.09; const m = SS.weapons.muzzle(); SS.fx.spawn({ type: 0, x: m.x, y: m.y + 0.02, z: m.z, vx: U.rand(-0.1, 0.1), vy: 0.7, vz: U.rand(-0.1, 0.1), size: 0.035, grow: 0.22, life: 0.9, c: [0.5, 0.5, 0.52], a: 0.16 + heat * 0.25 }); }
  }

  SS.mgun = { PIVOT, STAND, ARC, HEAT, build, reset, point, add, enter, leave, hint, uses, update, slots, /** Namluların ısınmasını kalıcı olarak azaltır (kart). */ coolBy(k) { coolK *= k; }, get cooling() { return coolK; }, get count() { return count; }, get full() { return count >= slots.length; }, get heat() { return heat; }, get hot() { return hot; }, get used() { return used; } };
})(window.SS);
