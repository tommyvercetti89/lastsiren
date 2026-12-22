/**
 * siege.js — "Duvar Savunması" modunun kuralları: dalgalar, kamptaki siviller, onarım ve kart molası.
 * director.js ortak işleri (skor, fırtına, gecikmeli olaylar) yürütür; mod siege iken her karede buraya sorar.
 * Oyun iki biçimde biter: oyuncu ölür ya da kampta kimse kalmaz.
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, Z = SS.zombies, BREAK = 18, FIRST = 24, VOLUNTEERS = 2, PEOPLE = { easy: 30, normal: 24, hard: 18 }, REPAIR = 0.5, REBUILD = 0.6, START = 6, GAIN = 4, MID = (SS.wall.N - 1) / 2, HOME = 7; // FIRST: ilk dalgadan önce ateş başındaki gönüllüleri çağıracak kadar zaman; VOLUNTEERS: başta bekleyen gönüllü; REPAIR/REBUILD: bir onarımın geri verdiği can oranı, START/GAIN: başlangıçtaki ve dalga başına malzeme, MID: ortadaki bölüm, HOME: içeridekilerin söylediği söz sayısı
  let on = false, queue = [], spawnT = 0, phase = 'break', t = 0, people = 0, mats = 0, flowT = 0, dirty = true, lostT = 0, stuckT = 0, bars = [], els = null, shownInfo = '', lastWord = HOME;
  const S = () => SS.director.state;

  /** Arayüz öğelerini bir kez hazırlar. */
  function ui() { if (els) return els; const $ = (id) => document.getElementById(id); els = { box: $('siege'), segs: $('segs'), info: $('siegeinfo') }; for (const k in els) if (!els[k]) throw new Error('Arayüz öğesi eksik: siege/' + k); for (const s of SS.wall.segs) { const i = document.createElement('i'), b = document.createElement('b'); i.append(b); els.segs.append(i); bars.push({ i, b, v: -1, seg: s }); } return els; }
  /** Yeni oyun başlarken her modda çağrılır; bu mod değilse duvarı ve tüfekleri kapatır. */
  function reset(active) { on = active; queue = []; phase = 'break'; t = FIRST; dirty = true; flowT = lostT = stuckT = 0; Z.tuning.siege = active; SS.weapons.tracers = active; SS.cards.reset(); SS.wall.reset(active); SS.mgun.reset(active ? 1 : 0); SS.fighters.reset(active ? VOLUNTEERS : 0); SS.orders.reset(); SS.touch.order(false); document.getElementById('siege').hidden = !active; }

  /** Modu başlatır (director.begin sonrasında). */
  function start() {
    people = PEOPLE[S().diffKey] || PEOPLE.normal; mats = START; ui(); shownInfo = ''; SS.map.setPower(true); SS.mgun.uses(); SS.orders.uses(); const W = SS.wall;
    for (const s of W.segs) SS.items.use({ x: s.x + 1.35, y: 2.75, z: W.Z + 0.1, /* ortadaki makineli tüfeğin E noktasıyla çakışmasın */ get time() { return s.dead ? 3 : 1.5; }, label: () => repairLabel(s), ready: () => canRepair(s), near: () => beside(s), done: () => repair(s) });
    for (const q of SS.map.spots.ammoBoxes) SS.items.use({ x: q.x, y: W.DECK + 0.45, z: q.z, time: 1.1, label: () => (SS.weapons.needsAmmo() ? SS.t('ammoTake') : null), done: () => { SS.weapons.refill(99); SS.hud.ammo(); SS.audio.play('pickup', 0.6, 1); SS.hud.toast(SS.t('gotAmmo')); } });
    flow(); SS.director.after(1, () => SS.hud.banner(SS.t('siegeB'), SS.t('siegeBSub'))); SS.director.after(6, () => SS.hud.subtitle(SS.t('siegeR'), 8)); info(); objective();
  }

  // --- Onarım ---
  const cost = (s) => (s.dead ? 2 : 1);
  function repairLabel(s) { if (!s.dead && s.hp > SS.wall.maxHp * 0.97) return null; return mats < cost(s) ? SS.t('noMats') : s.dead && SS.wall.occupied(s) ? SS.t('segBusy') : SS.t(s.dead ? 'segBuild' : 'segFix', { n: cost(s) }); }
  const canRepair = (s) => mats >= cost(s) && !(s.dead && SS.wall.occupied(s));
  const worn = (s) => s.dead || s.hp < SS.wall.maxHp * 0.8;
  /** Oyuncu onarılacak bölümün hemen arkasında mı (yukarıda veya yerde)? Bölüme bakması gerekmez. @returns {number} yandan uzaklık ya da Infinity */
  function beside(s) { const p = SS.player, dx = Math.abs(p.x - s.x), dz = p.z - SS.wall.Z; return worn(s) && mats >= cost(s) && dx < SS.wall.W / 2 + 0.3 && dz > -1.6 && dz < 3 ? dx : Infinity; }
  /** En çok onarım isteyen bölüm: önce yıkık, sonra canı en az olan. @returns {object|null} */
  function worst() { let b = null; for (const s of SS.wall.segs) if (worn(s) && (!b || s.hp < b.hp)) b = s; return b; }
  /** Bir bölüm yıkılmak üzereyken bir kez uyarır; onarılınca uyarı yeniden kurulur. */
  function warn() { for (const b of bars) { const low = !b.seg.dead && b.seg.hp < SS.wall.maxHp * 0.35; if (low && !b.warned) SS.hud.toast(SS.t(b.seg.i < MID ? 'segLowL' : b.seg.i > MID ? 'segLowR' : 'segLowM')); b.warned = low; } }
  function repair(s) { const c = cost(s); if (!canRepair(s) || !SS.wall.repair(s, s.dead ? REBUILD : REPAIR)) return; mats -= c; SS.audio.play('thud', 0.8, 1.1); SS.audio.play('bolt', 0.5, 0.8); info(); }

  // --- Dalgalar ---
  /** Yolun ormandan çıktığı dar ağızda, zombinin yürüyebileceği bir çıkış noktası seçer. */
  function spawnSpot() { for (let i = 0; i < 30; i++) { const x = U.rand(-6.8, 6.8), z = U.rand(-47.5, -38); if (!P.isBlocked(x, z) && P.flowDist(x, z) < Infinity) return { x, z }; } return null; }
  /** w. dalgadaki zombiler: sayı doğrusal, koşucu oranı ve can yavaşça artar; 4. dalgadan sonra devler gelir. */
  function plan(w) { const n = Math.round((7 + w * 4.5) * S().diff.count), run = Math.min(0.6, 0.06 * (w - 1)), q = []; for (let i = 0; i < n; i++) q.push(Math.random() < run ? 'runner' : 'walker'); for (let i = 0; i < (w >= 4 ? Math.floor((w - 1) / 3) : 0); i++) q.splice(Math.floor(q.length * U.rand(0.3, 1)), 0, 'brute'); return q; }
  /** Aynı anda sahnedeki en çok zombi: hepsi tek yönden geldiği için kasabadakinden biraz fazla. */
  const cap = () => Math.min(34, Math.round(SS.settings.profile.zombies * Math.min(1.15, S().diff.count) * 1.4));
  function pump(dt) {
    spawnT -= dt; if (spawnT > 0 || !queue.length || Z.alive() >= cap()) return; const w = S().wave; spawnT = Math.max(0.22, 1.1 - w * 0.06) * U.rand(0.6, 1.4); const p = spawnSpot(); if (!p) return; const type = queue.shift(), o = Z.spawn(type, p.x, p.z, false, S().diff.hp * Math.pow(1.045, w - 1)); if (!o) { queue.unshift(type); return; }
    if (type === 'walker') o.speed *= 1.3; if (type === 'brute') { SS.audio.at('roar', { x: p.x, y: 2, z: p.z + 12 }, 2.6, 0.7); SS.hud.toast(SS.t('bruteNear')); }
  }
  function startWave() { const s = S(); s.wave++; phase = 'wave'; queue = plan(s.wave); spawnT = 0; SS.director.siren(); SS.audio.play('sting', 0.45, 1); SS.hud.banner(SS.t('wave', { n: s.wave }), queue.includes('brute') ? SS.t('waveBrute') : ''); objective(); }
  /** Dalga atlatılınca içeridekilerden biri seslenir; aynı söz art arda gelmez. */
  function homeWord() { if (!on || phase === 'wave' || S().over || people <= 0) return; let i = Math.floor(Math.random() * (HOME - 1)); if (i >= lastWord) i++; lastWord = i; SS.hud.subtitle(SS.t('home' + (i + 1)), 6); }
  function endWave() {
    const s = S(); phase = 'reward'; t = 2.6; SS.director.add(250 * s.wave, SS.t('waveClear', { n: s.wave })); SS.events.emit('siegeclear', s.wave, s.diffKey); mats += GAIN; SS.items.restock(); SS.items.dropPart(); const c = SS.cards.level('crew'); if (c) for (const q of SS.wall.segs) if (!q.dead) SS.wall.repair(q, 0.25 * c); SS.hud.setMarker(null); SS.fighters.rest(); SS.director.after(5.5, homeWord); if (s.wave % 2 === 0) { const f = SS.fighters.volunteer(); if (f) SS.director.after(4, () => SS.hud.toast(SS.t('ftNew', { n: f.name }))); } info();
  }
  /** Etkin görev yazısı; dil değişince de çağrılır. */
  function objective() { const s = S(); if (phase === 'wave') SS.hud.objective(SS.t('left', { n: queue.length + Z.alive() }), SS.t('siegeGoal')); else SS.hud.objective(phase === 'reward' ? SS.t('waveClear', { n: s.wave }) : SS.t('nextWave', { n: Math.ceil(t) }), SS.t(worst() ? 'siegeFix' : SS.fighters.waiting ? 'siegeCall' : 'siegePrep')); }

  /** Zombilerin hedefi çadır hattıdır; yalnızca duvar değişince ve ara sıra yeniden hesaplanır. */
  function flow() { const a = SS.map.spots.shelters; P.computeFlow(a[0][0], a[0][1], a); dirty = false; flowT = 2; }
  /** Duvar durumunu ve kamp bilgisini ekrana yazar; yalnızca değişen öğeye dokunur. */
  function hud() { for (const b of bars) { const v = b.seg.dead ? 0 : Math.max(1, Math.ceil(b.seg.hp / SS.wall.maxHp * 20)); if (v === b.v) continue; if (b.v > v && v > 0) { b.i.classList.remove('hit'); void b.i.offsetWidth; b.i.classList.add('hit'); } b.v = v; b.b.style.transform = 'scaleY(' + v / 20 + ')'; b.i.classList.toggle('low', v > 0 && v <= 7); b.i.classList.toggle('dead', v === 0); } }
  function info() { const F = SS.fighters, s = SS.t('siegeInfo', { p: people, m: mats }) + (F.count ? ' · ' + SS.t(F.hold ? 'siegeHeld' : 'siegeTeam', { f: F.count }) : ''); if (s !== shownInfo && els) { shownInfo = s; els.info.textContent = s; } }

  /** Modu bir kare ilerletir. */
  function update(dt) {
    flowT -= dt; if (dirty || flowT <= 0) flow(); SS.wall.update(dt); SS.mgun.update(dt); hud(); warn(); info(); SS.orders.update(dt); lostT -= dt;
    if (phase === 'wave') { pump(dt); if (!queue.length && Z.alive() === 0) endWave(); else rescue(dt); } else { const s = mats > 0 ? worst() : null; SS.hud.setMarker(s ? { x: s.x, y: 2.9, z: s.z } : caller()); t -= dt; if (t <= 0) { if (phase === 'reward') { phase = 'break'; t = BREAK; if (SS.cards.draw().length) SS.events.emit('cards'); } else startWave(); } } objective();
  }
  /**
   * Bir yere takılan zombi dalgayı kilitlemesin: ormana geri alınır.
   * İşaretçi en acil şeyi gösterir: içeri giren zombi, yoksa yıkık bölüm, yoksa dalganın son birkaç zombisi.
   */
  function rescue(dt) { stuckT -= dt; if (stuckT > 0) return; stuckT = 1; let near = null, inside = null, n = 0; for (const o of Z.list) { if (o.dead) continue; n++; if (o.stuck > 9 && !o.climb && Math.abs(o.z - SS.wall.Z) > 4) { const p = spawnSpot(); if (p) { o.x = p.x; o.z = p.z; o.y = 0; o.stuck = 0; } } if (!near || o.z > near.z) near = o; if (o.z > SS.wall.Z + 0.6 && (!inside || o.z > inside.z)) inside = o; } if (inside) { SS.hud.setMarker(track(inside)); return; } const gap = SS.wall.segs.find((s) => s.dead); SS.hud.setMarker(gap ? { x: gap.x, y: 1.6, z: gap.z } : !queue.length && n <= 3 && near ? track(near) : null); }
  /** Onarılacak yer yoksa molada ateş başında bekleyen gönüllüyü gösterir. @returns {{x,y,z}|null} */
  function caller() { const f = SS.fighters.list.find((q) => q.state === 'camp'); return f && Math.hypot(f.x - SS.player.x, f.z - SS.player.z) > 3 ? { x: f.x, y: 2.3, z: f.z } : null; }
  /** Hareket eden zombinin başının üstünü izleyen işaret noktası. */
  const track = (o) => ({ get x() { return o.x; }, get y() { return o.y + 2 * o.scale; }, get z() { return o.z; } });

  // Kampa ulaşan zombi bir sivili öldürür.
  SS.events.on('devour', (o) => { if (!on || S().over || people <= 0) return; people--; SS.audio.at('hurt', { x: o.x, y: 1.4, z: o.z }, 1.2, U.rand(1.25, 1.6)); SS.audio.at('gore', { x: o.x, y: 1, z: o.z }, 0.7, 1); SS.fx.blood(o.x, 1.1, o.z + 0.5, 0, 0.2, 1, 1); info(); if (lostT <= 0) { lostT = 4; SS.hud.toast(SS.t('campHurt')); } if (people === 0) { S().over = true; SS.events.emit('campfell'); } });
  SS.events.on('breach', () => { dirty = true; SS.hud.banner(SS.t('breachB'), SS.t('breachBSub')); SS.audio.play('sting', 0.5, 1.2); }); SS.events.on('rebuilt', () => { dirty = true; });
  SS.events.on('climbed', () => { if (on) SS.hud.toast(SS.t('climbIn')); });
  SS.events.on('lang', () => { if (on) { shownInfo = ''; info(); } });

  SS.siege = { reset, start, update, objective, plan, spawnSpot, repair, repairLabel, addMats(n) { mats += n; info(); }, addPeople(n) { people += n; info(); }, get climbers() { return on && S().wave >= 3; }, get people() { return people; }, get mats() { return mats; }, get phase() { return phase; }, get left() { return queue.length; } };
})(window.SS);
