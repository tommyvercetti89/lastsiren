/**
 * director.js — Oyunun "yönetmeni": zombi akınlarını, gerilimi, görevleri ve havayı yönetir.
 * Oyuncu zorlandığında nefes aldırır, rahatladığında baskıyı artırır.
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, Z = SS.zombies, G = SS.gfx;
  const DIFF = { easy: { hp: 0.8, dmg: 0.45, count: 0.7, mob: 2 }, normal: { hp: 0.95, dmg: 0.75, count: 0.9, mob: 3 }, hard: { hp: 1.3, dmg: 1.3, count: 1.25, mob: 5 } };
  const S = { mode: 'campaign', diff: DIFF.normal, diffKey: 'normal', score: 0, cash: 0, kills: 0, heads: 0, shots: 0, hits: 0, time: 0, stage: 0, fuses: 0, wave: 0, stress: 0, level: 0, over: false }; // cash: dükkânda harcanan puan; score hiç azalmaz
  let queue = [], spawnT = 0, hordeT = 0, calmT = 0, flowT = 0, boltT = 14, bolt = 0, thunderT = -1, gateT = 0, waveBreak = 0, zone = '', brutes = 0, sirenT = 0, farT = 20;
  const later = []; /** Oyun zamanıyla (duraklatmada duran) gecikmeli iş. */ const after = (t, fn) => later.push({ t, fn });
  /** Uç durum: aynı anda izin verilen en çok canlı zombi. */
  const cap = () => Math.round(SS.settings.profile.zombies * Math.min(1.15, S.diff.count));

  /** Oyuncunun görmediği, ulaşılabilir bir doğma noktası arar. */
  function hiddenSpot(min, max) {
    const p = SS.player, c = G.camera.position, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); let fb = null;
    for (let i = 0; i < 36; i++) { const a = Math.random() * 6.283, r = U.rand(min, max), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.abs(x) > 48.5 || z > 48 || z < -44 || P.isBlocked(x, z)) continue; const f = P.flowDist(x, z); if (f === Infinity || f > max * 2.2) continue; const ahead = ((x - p.x) * fx + (z - p.z) * fz) / r; if (ahead > 0.25 && P.sight(c.x, c.y, c.z, x, 1.5, z)) { if (r > 30) fb = { x, z }; continue; } if (ahead <= 0.25 && r < 13 && P.sight(c.x, c.y, c.z, x, 1.5, z)) continue; return { x, z }; } return fb;
  }
  /** Kuyruğa zombi ekler. */
  function enqueue(n, runner, brute) { n = Math.min(n, Math.max(0, 40 - queue.length)); /* hızlı ilerleyende akınlar sınırsız birikmesin */ for (let i = 0; i < n; i++) queue.push(Math.random() < runner ? 'runner' : 'walker'); for (let i = 0; i < (brute || 0); i++) queue.splice((Math.random() * queue.length) | 0, 0, 'brute'); }
  /** Büyük akın başlatır. */
  function horde(n, runner, brute) { enqueue(Math.round(n * S.diff.count), runner, brute); SS.audio.play('sting', 0.45, 1); after(0.6, () => { const s = hiddenSpot(16, 34); if (s) SS.audio.at('scream', { x: s.x, y: 1.6, z: s.z }, 2.2, 0.85); }); }

  /** Kuyruktan sırayla, görünmeyen yerlerde zombi doğurur. */
  function pump(dt) { spawnT -= dt; if (spawnT > 0 || !queue.length) return; spawnT = queue.length > 8 ? 0.32 : 0.6; if (Z.alive() >= cap()) return; const s = hiddenSpot(13, 38); if (!s) return; const t = queue.shift(); if (t === 'brute') { brutes++; after(0.2, () => SS.audio.at('roar', { x: s.x, y: 2, z: s.z }, 2.4, 0.7)); SS.hud.toast(SS.t('bruteNear')); } Z.spawn(t, s.x, s.z, false, S.diff.hp); }

  /** Senaryonun başındaki uyuşuk zombileri haritaya dağıtır. */
  function scatter(n) { let k = 0; for (let i = 0; i < 400 && k < n; i++) { const x = U.rand(-46, 46), z = U.rand(-43, 44); if (P.isBlocked(x, z) || P.flowDist(x, z) === Infinity || Math.hypot(x - SS.player.x, z - SS.player.z) < 15) continue; if (Z.spawn('walker', x, z, true, S.diff.hp)) k++; } }

  let checkpoint = null; /** Senaryoda ulaşılan son kayıt noktası (yalnızca bu oyun boyunca bellekte). */
  /** Her oyunun ortak sıfırlaması: sayaçlar, zombiler, harita, oyuncu, silahlar, eşyalar. */
  function begin(mode, diff) {
    if (!Object.prototype.hasOwnProperty.call(DIFF, diff)) diff = 'normal'; SS.barricades.reset(); SS.area.use(mode === 'siege' ? 'camp' : 'town'); SS.siege.reset(mode === 'siege'); SS.shop.reset(); SS.hud.setMarker(null); SS.hud.banner('', ''); /* önceki oyunun veya menünün duyurusu kalmasın */
    Object.assign(S, { mode, diff: DIFF[diff], diffKey: diff, score: 0, cash: 0, kills: 0, heads: 0, shots: 0, hits: 0, time: 0, stage: 0, fuses: 0, wave: 0, stress: 0, level: 0, over: false }); queue = []; later.length = 0; calmT = 16; hordeT = 50; gateT = 0; waveBreak = 6; brutes = 0; bolt = 0; sirenT = 0; farT = U.rand(14, 28); zone = ''; flowT = 0; Z.clear(); SS.fx.reset(); SS.map.setGate(0); SS.player.reset(); SS.weapons.reset(false); SS.items.reset(mode === 'campaign'); P.computeFlow(SS.player.x, SS.player.z); for (const k in Z.TYPES) { const b = { walker: 9, runner: 8, brute: 30 }[k]; Z.TYPES[k].dmg = b * S.diff.dmg; } Z.tuning.attackers = S.diff.mob; G.post.hurt = G.post.low = G.post.bang = 0;
  }
  /** Başarımlardan kazanılan başlangıç ödüllerini verir. */
  function applyBonus() { const b = SS.progress.bonus(), p = SS.player, W = SS.weapons; p.medkits = Math.min(3, p.medkits + b.medkits); p.molotovs = Math.min(3, p.molotovs + b.molotovs); SS.mods.addPart(b.parts); W.addAmmo('smg', W.DEF.smg.mag * b.mags); S.cash = b.cash; SS.hud.items(); SS.hud.ammo(); }

  /** Yeni oyunu başlatır. mode: campaign|endless|siege (siege için kamp önceden kurulmuş olmalıdır, bkz. camp.js) */
  function start(mode, diff) {
    begin(mode, diff); checkpoint = null; SS.progress.begin(); applyBonus();
    if (mode === 'campaign') { SS.map.setPower(false); scatter(15); setStage(0); after(1.2, () => SS.hud.subtitle(SS.t('r0'), 9)); } else if (mode === 'siege') SS.siege.start(); else { SS.map.setPower(true); showObjective(); SS.hud.setMarker(null); after(1, () => SS.hud.banner(SS.t('endlessB'), SS.t('endlessBSub'))); } after(12, () => { if (SS.mods.parts > 0) SS.hud.toast(SS.t('modHint')); }); SS.hud.status(0, '');
  }

  /** Senaryoda o anki durumu kayıt noktası yapar (elektrik gelince ve telsize basınca). */
  function saveCheckpoint() {
    const p = SS.player, { score, kills, heads, shots, hits, time, fuses } = S; checkpoint = { diff: S.diffKey, stats: { score, kills, heads, shots, hits, time, fuses }, player: { x: p.x, z: p.z, yaw: p.yaw, hp: Math.max(60, p.hp), medkits: p.medkits, molotovs: p.molotovs }, mods: SS.mods.snapshot(), weapons: SS.weapons.snapshot(), items: SS.items.snapshot() };
    after(4, () => SS.hud.toast(SS.t('cpSaved')));
  }
  /** Son kayıt noktasından sürdürür: elektrik açık, sıradaki görev telsiz. @returns {boolean} kayıt var mıydı */
  function loadCheckpoint() {
    const c = checkpoint, p = SS.player; if (!c) return false; begin('campaign', c.diff); Object.assign(S, c.stats); Object.assign(p, c.player); p.y = P.floorAt(p.x, p.z, 0.2, 0.3, 0.2); SS.mods.restore(c.mods); SS.weapons.restore(c.weapons); SS.items.restore(c.items); P.computeFlow(p.x, p.z);
    SS.map.setPower(true); setStage(2); calmT = 8; hordeT = 22; SS.hud.banner(SS.t('cpTitle'), SS.t('oRadio')); SS.hud.items(); SS.hud.status(S.score, ''); return true;
  }

  /** Senaryo aşamasını ayarlar. */
  function setStage(n) {
    S.stage = n; const sp = SS.map.spots; showObjective();
    if (n === 0) { SS.hud.banner('KARAKÖPRÜ', SS.t('townSub')); nearestFuse(); }
    if (n === 1) { SS.hud.setMarker(sp.substation); const u = SS.items.use({ x: -38, y: 1.3, z: -29.6, time: 2.4, label: () => SS.t('useFuses'), done() { SS.items.unuse(u); powerOn(); } }); }
    if (n === 2) { SS.hud.setMarker(sp.radio); const u = SS.items.use({ x: sp.radio.x, y: sp.radio.y, z: sp.radio.z - 0.4, time: 2.0, label: () => SS.t('useRadio'), done() { SS.items.unuse(u); radio(); } }); }
    if (n === 3) { gateT = 95; SS.hud.setMarker({ x: 0, y: 2.6, z: -44.6 }); SS.hud.banner(SS.t('bHold'), SS.t('bHoldSub')); }
    if (n === 4) { SS.hud.setMarker({ x: 0, y: 1.6, z: -47.5 }); SS.hud.banner(SS.t('bGate'), SS.t('bGateSub')); }
  }
  /** Etkin görevin yazısını basar; dil değişince de çağrılır. */
  function showObjective() {
    if (S.mode === 'siege') return SS.siege.objective(); const o = (a, b, p) => SS.hud.objective(SS.t(a, p), SS.t(b)); if (S.mode === 'endless') return o('endless', 'endlessGoal'); if (S.stage === 0) return SS.hud.objective(SS.t('oFuses', { n: S.fuses }), SS.items.list.filter((i) => i.kind === 'fuse' && !i.taken).map((i) => SS.t(i.place)).join(' · ')); if (S.stage === 3) { const t = Math.max(0, gateT); return o('oHold', 'oHoldSub', { t: Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') }); }
    return S.stage === 1 ? o('oPower', 'oPowerSub') : S.stage === 2 ? o('oRadio', 'oRadioSub') : o('oRun', 'oRunSub');
  }
  function nearestFuse() { let b = null, bd = 1e9; for (const i of SS.items.list) if (i.kind === 'fuse' && !i.taken) { const d = Math.hypot(i.x - SS.player.x, i.z - SS.player.z); if (d < bd) { bd = d; b = i; } } SS.hud.setMarker(b); }
  /** Trafo çalışır: tüm kasaba aydınlanır, siren zombileri uyandırır. */
  function powerOn() {
    SS.audio.play('power', 1, 1); G.post.bang = 0.12; let n = 0; const flick = () => { SS.map.setPower(n % 2 === 0); n++; if (n < 5) after(U.rand(0.07, 0.24), flick); else SS.map.setPower(true); }; after(0.5, flick); add(1000, SS.t('powerBack')); after(2.4, () => { siren(); SS.hud.banner(SS.t('bSiren'), SS.t('bSirenSub')); horde(17, 0.3, 0); }); after(9, () => SS.hud.subtitle(SS.t('r1'), 7)); setStage(2); hordeT = 48; for (const z of Z.list) Z.wake(z, false); saveCheckpoint();
  }
  function siren() { SS.audio.play('siren', 0.4, 1); sirenT = 12; }
  function radio() { saveCheckpoint(); SS.audio.play('radio', 0.8, 1); add(1000, SS.t('gateLinked')); SS.hud.subtitle(SS.t('r2'), 7); setStage(3); after(2, () => { siren(); horde(18, 0.45, 0); }); after(28, () => horde(12, 0.5, 1)); after(58, () => { siren(); horde(18, 0.6, 0); }); after(80, () => horde(10, 0.6, S.diff === DIFF.easy ? 0 : 1)); }
  function add(n, why) { S.score += n; S.cash += n; if (why) SS.hud.toast(why + '  +' + n); }

  SS.events.on('fuse', () => { S.fuses++; add(500); SS.hud.toast(SS.t('fuseN', { n: S.fuses })); if (S.fuses >= 3) { setStage(1); horde(10, 0.25, 0); } else { showObjective(); nearestFuse(); after(1.5, () => horde(4 + S.fuses * 3, 0.2, 0)); } });
  SS.events.on('shot', () => { S.shots++; }); SS.events.on('hit', () => { S.hits++; });
  SS.events.on('kill', (z, part) => { const h = part === 'head' && !z.ally; if (!z.ally) S.kills++; if (h) S.heads++; add(z.ally ? Math.round(z.t.score / 2) : z.t.score + (h ? 50 : 0)); /* savaşçının vurduğu yarım puan */ const p = SS.player, w = SS.weapons, low = Object.keys(w.inv).some((k) => k !== 'pistol' && w.inv[k].res < w.DEF[k].mag), r = Math.random(); const y = P.floorAt(z.x, z.z, 0.1, z.y + 0.2, 0.1); if (S.mode === 'siege' && z.z < SS.wall.Z) { if (z.type === 'brute') SS.hud.toast(SS.t('bruteDown')); return; } /* duvarın dışına düşen eşyaya ulaşılamaz */ if (z.type === 'brute') { SS.items.add('ammo', z.x + 0.5, y, z.z, null, true); SS.items.add('med', z.x - 0.5, y, z.z, null, true); SS.items.add('part', z.x, y, z.z + 0.6, null, true); SS.hud.toast(SS.t('bruteDown')); } else if (r < (low ? 0.17 : 0.06)) SS.items.add('ammo', z.x, y, z.z, null, true); else if (r > (p.hp < 40 && p.medkits === 0 ? 0.92 : 0.985)) SS.items.add('med', z.x, y, z.z, null, true); });

  /** Şimşek ve gecikmeli gök gürültüsü. */
  function storm(dt) {
    boltT -= dt; if (boltT <= 0) { boltT = U.rand(13, 34); bolt = U.rand(0.6, 1); thunderT = U.rand(0.5, 2.6); } bolt = Math.max(0, bolt - dt * 2.4); if (bolt > 0.25 && bolt < 0.5 && Math.random() < dt * 7) bolt = 0.85; if (thunderT > 0) { thunderT -= dt; if (thunderT <= 0) SS.audio.play('thunder', 0.75, U.rand(0.8, 1.1)); }
    const k = bolt * bolt; G.shared.uBolt.value = k; G.shared.uAmbient.value.setRGB(0.020 + k * 0.30, 0.028 + k * 0.35, 0.042 + k * 0.47); G.shared.uSkyRefl.value.setRGB(0.012 + k * 0.15, 0.017 + k * 0.18, 0.024 + k * 0.24);
  }

  /** Bölge adı gösterimi. */
  function zones() { const p = SS.player, z = p.z < -8 ? (p.x < -25 ? 'z.sub' : p.x < -9 ? 'z.police' : p.x < 9 ? 'z.north' : p.x < 27 ? 'z.market' : 'z.lot') : p.z > 8 ? (p.x < -9 ? (p.z > 34 ? 'z.garage' : 'z.park') : p.x < 9 ? 'z.south' : 'z.gas') : 'z.cross'; if (z !== zone) { zone = z; SS.hud.status(S.score, label()); } }
  const label = () => (S.mode === 'siege' ? (S.wave ? SS.t('waveSub', { n: S.wave }) : '') : S.mode === 'endless' ? SS.t('wave', { n: Math.max(1, S.wave) }) + ' · ' : '') + (zone ? SS.t(zone) : '');
  SS.events.on('lang', () => { if (SS.game && SS.game.state !== 'menu') { showObjective(); SS.hud.status(S.score, label()); SS.hud.weapons(); } });

  /** Arada bir kasabanın ötesinden çığlık gelir; çatışma sırasında susar ki yakındaki zombiyle karışmasın. */
  function distantScreams(dt) { farT -= dt; if (farT > 0) return; if (S.level > 0.5) { farT = 6; return; } farT = U.rand(24, 65); const v = U.rand(0.10, 0.20); SS.audio.far(Math.random() < 0.7 ? 'wail' : 'scream', v, U.rand(0.82, 1.08)); if (Math.random() < 0.25) after(U.rand(1.6, 3.5), () => SS.audio.far('wail', v * 0.7, U.rand(0.8, 1.1))); }

  /** Yönetmeni bir kare ilerletir. */
  function update(dt) {
    S.time += dt; const p = SS.player; storm(dt); distantScreams(dt); for (let i = later.length - 1; i >= 0; i--) { later[i].t -= dt; if (later[i].t <= 0) { const j = later.splice(i, 1)[0]; j.fn(); } } flowT -= dt; if (flowT <= 0 && S.mode !== 'siege') { flowT = 0.28; P.computeFlow(p.x, p.z); zones(); if (S.mode === 'campaign' && S.stage === 0) nearestFuse(); }
    SS.touch.shop(shopOpen()); if (S.over) return; let near = 0; for (const z of Z.list) if (!z.dead && z.state === 'chase') { const d = Math.hypot(z.x - p.x, z.z - p.z); if (d < 22) near += z.type === 'brute' ? 4 : d < 8 ? 1.4 : 0.7; } const want = U.clamp(near / 9 + (p.sinceHurt < 3 ? 0.25 : 0) + (queue.length > 6 ? 0.25 : 0), 0, 1); S.level = U.damp(S.level, want, 1.5, dt); S.stress = U.clamp(S.stress + dt * (want > 0.5 ? 0.05 : -0.07) + (p.sinceHurt < dt * 2 ? 0.08 : 0), 0, 1); if (sirenT > 0) sirenT -= dt; pump(dt);
    if (S.mode === 'siege') { SS.siege.update(dt); SS.hud.status(S.score, label()); return; }
    if (S.mode === 'endless') {
      if (queue.length === 0 && Z.alive() === 0) { if (waveBreak <= 0) { waveBreak = 13; if (S.wave > 0) { add(250 * S.wave, SS.t('waveClear', { n: S.wave })); SS.events.emit('waveclear', S.wave, S.diffKey); SS.items.restock(); SS.items.dropPart(); } } } if (waveBreak > 0) { waveBreak -= dt; if (S.wave > 0) SS.hud.objective(SS.t('nextWave', { n: Math.ceil(waveBreak) }), SS.t('nextWaveSub', { n: SS.i18n.num(S.cash) })); if (waveBreak <= 0) { S.wave++; const w = S.wave; siren(); SS.hud.banner(SS.t('wave', { n: w }), w % 4 === 0 ? SS.t('waveBrute') : ''); horde(6 + w * 4, Math.min(0.7, 0.06 * w), w % 4 === 0 ? Math.ceil(w / 4) : 0); S.diff = Object.assign({}, S.diff, { hp: S.diff.hp * 1.05 }); } } else SS.hud.objective(SS.t('left', { n: queue.length + Z.alive() }), SS.t('waveSub', { n: S.wave })); SS.hud.status(S.score, label()); return;
    }
    // Senaryo: sakin / akın döngüsü. Oyuncu bunalmışsa (stress) akın ertelenir.
    calmT -= dt; if (calmT <= 0 && queue.length === 0) { calmT = U.rand(7, 13) * (1 + S.stress); if (Z.alive() < cap() * 0.55) enqueue(U.rand(1, 3.4) | 0, S.stage >= 2 ? 0.35 : 0.12); } if (S.stage !== 3) { hordeT -= dt * (S.stress > 0.6 ? 0.3 : 1); if (hordeT <= 0) { hordeT = U.rand(55, 80); horde(8 + S.stage * 3, 0.2 + S.stage * 0.1, S.stage === 2 && brutes === 0 ? 1 : 0); } }
    if (S.stage === 3) { gateT -= dt; showObjective(); SS.map.setGate(U.clamp(1 - gateT / 95, 0, 1) * 0.35); if (gateT <= 0) { setStage(4); let k = 0.35; const lift = () => { k = Math.min(1, k + 0.02); SS.map.setGate(k); if (k < 1) after(0.05, lift); }; lift(); } }
    if (S.stage === 4) { if (queue.length < 4) enqueue(2, 0.7); if (p.z < -46.8 && Math.abs(p.x) < 6 && p.alive) { S.over = true; add(5000); SS.events.emit('win'); } } SS.hud.status(S.score, label());
  }
  /** Dükkân yalnızca Sonsuz Gece'de, dalga aralarında ve oyuncu hayattayken açıktır. */
  const shopOpen = () => S.mode === 'endless' && !S.over && waveBreak > 0 && SS.player.alive;
  SS.director = { get shopOpen() { return shopOpen(); }, get checkpoint() { return !!checkpoint; }, loadCheckpoint, DIFF, state: S, start, update, storm, after, siren, add, setStage, powerOn, radio, horde, scatter };
})(window.SS);
