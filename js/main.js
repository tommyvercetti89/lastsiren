/**
 * main.js — Uygulamanın giriş noktası: yükleme, menüler, oyun döngüsü ve durum geçişleri.
 * Durumlar: loading → menu → playing ⇄ paused → over
 */
(function (SS) {
  'use strict';
  const $ = (id) => document.getElementById(id), U = SS.U, G = SS.gfx, V = SS.settings.values;
  let state = 'loading', last = 0, time = 0, mode = 'campaign', diff = 'normal', menuA = 0, overT = 0;
  const canvas = $('game'), screen_ = window.screen; // aşağıdaki screen() işleviyle karışmasın

  /** Yalnızca istenen ekranı gösterir. */
  function screen(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; }
  /** Yükleme çubuğu + tarayıcıya çizim fırsatı. */
  function progress(from, to, label) { return async (k) => { $('loadfill').style.transform = 'scaleX(' + (from + (to - from) * U.clamp(k, 0, 1)) + ')'; if (label) $('loadtext').textContent = label; await U.nextFrame(); }; }

  /** Onarılamaz hatayı kullanıcıya anlaşılır biçimde gösterir; teknik ayrıntı yalnızca konsolda kalır. */
  function fatal(e) { console.error('[oyun]', e); state = 'error'; SS.input.enabled = false; SS.input.unlock(); const webgl = e && e.message === 'WEBGL2_YOK'; $('errtext').textContent = SS.t(webgl ? 'errGl' : 'errAny'); screen('error'); }

  /** Bütün kaynakları üretir. */
  async function boot() {
    screen('loading'); await progress(0, 0.02, SS.t('load0'))(1); const gl = G.init(canvas), key = V.quality === 'auto' ? SS.settings.detectQuality(gl) : V.quality; SS.settings.profileKey = key; const prof = SS.settings.profile = SS.settings.QUALITY[key]; G.configure(prof);
    const t = await SS.textures.build(prof.tex, prof.aniso, progress(0.02, 0.30, SS.t('load1'))); G.shared.uAlb.value = t.albedo; G.shared.uNrm.value = t.normal; const mat = await SS.map.build(prof, progress(0.30, 0.52, SS.t('load2')));
    await SS.zombies.init(prof, progress(0.52, 0.74, SS.t('load3'))); await SS.weapons.init(mat, progress(0.74, 0.84, SS.t('load4'))); SS.fx.init(); SS.items.init(mat); SS.barricades.init(mat); await SS.audio.build(progress(0.84, 0.96, SS.t('load5'))); SS.hud.init(); SS.markers.init(); SS.touch.init(); SS.orders.init(); SS.input.init(canvas); G.shared.uGlow.value = V.glow;
    fit(); await warmup(); await progress(0.96, 1, SS.t('load6'))(1); bindUi(); menu(); requestAnimationFrame(loop);
  }

  /**
   * Görüntüyü pencereye uydurur. Telefonlarda CSS pikseli gerçek pikselden 2-3 kat büyüktür; olduğu gibi
   * bırakılırsa görüntü bulanık olur, tam piksel ise çok ağırdır: bu yüzden en fazla 2 kat alınır.
   */
  function fit() { const k = SS.settings.mobile ? U.clamp(devicePixelRatio || 1, 1, 2) : 1; G.resize(innerWidth * k, innerHeight * k); }

  /** Tüm gölgelendiricileri önceden derletir: oyun içinde ilk atışta takılma olmasın. */
  async function warmup() {
    SS.director.start('endless', 'normal'); for (let i = 0; i < 4; i++) { const z = SS.zombies.spawn(i === 3 ? 'brute' : 'walker', 1 + i, 30, true); if (z) z.look = i; } SS.fx.explosion(0, 1, 30); SS.fx.impact(0, 1, 30, 0, 0, 1, 'stone'); for (const id of SS.weapons.ALL) SS.weapons.models[id].grp.visible = true; G.shared.uFlashCol.value.setRGB(6, 6, 5); SS.player.update(0.016, 0); SS.zombies.update(0.016, 0, SS.player, true); SS.fx.update(0.016, 0); G.scene.traverse((o) => { o.frustumCulled0 = o.frustumCulled; o.frustumCulled = false; }); G.render(); G.scene.traverse((o) => { o.frustumCulled = o.frustumCulled0; delete o.frustumCulled0; }); await U.nextFrame();
  }

  /** Ana menü: arkada kasabada yavaşça süzülen kamera. */
  function menu() { state = 'menu'; SS.input.enabled = false; SS.director.start('campaign', diff); SS.map.setPower(true); SS.hud.visible(false); SS.hud.setMarker(null); for (const id of SS.weapons.ALL) SS.weapons.models[id].grp.visible = false; G.post.hurt = G.post.low = 0; showBest(); screen('menu'); }
  /** Seçili zorluğun üç moddaki rekorunu yazar; hiçbiri yoksa satır gizlenir. */
  function showBest() { const a = SS.progress.best('campaign', diff), b = SS.progress.best('endless', diff), c = SS.progress.best('siege', diff), f = (n) => (n > 0 ? SS.i18n.num(n) : '–'); $('best').textContent = a || b || c ? SS.t('best', { d: SS.t(diff), a: f(a), b: f(b), c: f(c) }) : ''; }

  /** Kampı ilk seçildiğinde kurar; açılış süresi uzamasın diye oyun yüklenirken yapılmaz. @returns {Promise<boolean>} başarılı mı */
  async function loadCamp() {
    if (SS.area.ready('camp')) return true; SS.audio.start(); state = 'loading'; screen('loading'); try { await SS.camp.build(progress(0, 1, SS.t('loadCamp'))); } catch (e) { fatal(e); return false; }
    // Tarayıcı fareyi yalnızca yeni bir tıklamanın ardından kilitler; yükleme uzun sürdüyse bir düğme bekler.
    const u = navigator.userActivation; if (u && u.isActive) return true; $('loadtext').textContent = SS.t('load6'); const b = $('b-go'); b.hidden = false; b.focus(); await new Promise((done) => { b.onclick = done; }); b.hidden = true; return true;
  }

  /** Oyunu başlatır. @param {string} m campaign|endless|siege @param {boolean} [fromCheckpoint] son kayıt noktasından mı */
  async function play(m, fromCheckpoint) { if (m === 'siege' && !(await loadCamp())) return; mode = m; SS.audio.start(); SS.audio.resume(); if (!fromCheckpoint || !SS.director.loadCheckpoint()) SS.director.start(mode, diff); SS.hud.visible(true); screen(null); state = 'playing'; SS.input.enabled = true; SS.input.lock(); goMobile(); }
  function pause() { if (state !== 'playing') return; state = 'paused'; SS.input.enabled = false; SS.audio.suspend(); SS.progress.save(); SS.hud.visible(false); $('b-shop').hidden = !SS.director.shopOpen; screen('pause'); }
  function resume() { if (state !== 'paused') return; SS.audio.resume(); SS.hud.visible(true); screen(null); state = 'playing'; SS.input.enabled = true; SS.input.lock(); goMobile(); }

  // --- Tam ekran ---
  let fullT = -1e9, wantFull = true; const isFull = () => !!document.fullscreenElement;
  /** Tam ekranı açar/kapatır. Tarayıcı reddederse (ör. izin verilmeyen çerçeve) oyun pencerede devam eder. */
  async function toggleFull() {
    fullT = performance.now(); wantFull = !isFull(); try { if (isFull()) await document.exitFullscreen(); else { const el = document.documentElement; if (!el.requestFullscreen) throw new Error('desteklenmiyor'); await el.requestFullscreen({ navigationUI: 'hide' }); } } catch (e) { console.warn('[tam ekran] değiştirilemedi:', e.message); SS.hud.toast(SS.t('fullFail')); } $('s-full').checked = isFull();
  }
  /** Parmakla oynarken: tam ekrana geçer ve ekranı yatay tutar. iPhone gibi izin vermeyenlerde oyun pencerede sürer. */
  async function goMobile() { if (!SS.input.touch || !wantFull) return; try { const el = document.documentElement; if (!isFull() && !SS.pwa.installed() && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); if (screen_.orientation && screen_.orientation.lock) await screen_.orientation.lock('landscape'); } catch (e) { console.info('[mobil] tam ekran/yatay kilit yok:', e.message); } }
  /** Telefon dik tutuluyorsa oyun bekler; ekranda çevirme uyarısı görünür. */
  const upright = () => SS.input.touch && innerHeight > innerWidth;
  /** Fare kilidi kalkınca duraklatır. Tam ekran geçişi kilidi düşürdüyse önce yeniden kilitlemeyi dener. */
  function onUnlock() { if (state === 'playing' && performance.now() - fullT < 900) { SS.input.lock(); setTimeout(() => { if (state === 'playing' && !SS.input.locked()) pause(); }, 500); } else pause(); }

  // --- Oyunu durduran ekranlar: silah eklentileri ve dükkân ---
  /** Oyunu durdurup verilen ekranı açar. draw: ekranın içeriğini kuran işlev. */
  function openPanel(id, draw) { if (state === 'playing') { state = 'paused'; SS.input.enabled = false; SS.audio.suspend(); SS.hud.visible(false); SS.input.unlock(); } if (state !== 'paused') return; draw(); screen(id); }
  const openMods = () => openPanel('mods', renderMods);
  /** Dükkânı açar; kapalıysa (dalga sürüyorsa) nedenini söyler. */
  function openShop() { if (SS.director.shopOpen) openPanel('shop', SS.shop.render); else if (state === 'playing' && SS.director.state.mode === 'endless') SS.hud.toast(SS.t('shopClosed')); }
  /** Eldeki silahların eklenti listesini kurar; focus: basılan düğmenin kimliği (klavye odağı korunsun). */
  function renderMods(focus) {
    const M = SS.mods, W = SS.weapons, out = [], el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }; $('modparts').textContent = SS.t('partsLeft', { n: M.parts });
    for (const id of W.ORDER) { if (!W.inv[id]) continue; const box = document.createElement('section'); box.append(el('h2', SS.t('w.' + id))); out.push(box); for (const m of M.FOR[id]) { const row = document.createElement('div'), own = M.owns(id, m), on = M.has(id, m), b = el('button', SS.t(on ? 'on' : own ? 'off' : M.parts > 0 ? 'fit' : 'noParts')); b.id = 'mod-' + id + '-' + m; b.disabled = !own && M.parts < 1; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', SS.t('m.' + m) + ' — ' + b.textContent); b.onclick = () => { if (M.toggle(id, m)) renderMods(b.id); }; row.append(el('b', SS.t('m.' + m)), el('p', SS.t('m.' + m + '.d')), b); box.append(row); } }
    $('modlist').replaceChildren(...out); if (focus && $(focus)) $(focus).focus();
  }

  /** Dalga sonu kartları: biri seçilmeden kapanmaz. İlk yarım saniyedeki basışlar yok sayılır (ateş ederken yanlışlıkla seçilmesin). */
  let cardT = 0; const pickCard = (i) => { if ($('cards').hidden || performance.now() - cardT < 500 || !SS.cards.pick(i)) return; resume(); };
  function openCards() { if (!SS.player.alive) return; cardT = performance.now(); openPanel('cards', () => SS.cards.render($('cardlist'), pickCard)); }

  /** Oyun sonu ekranı. */
  function finish(win) {
    if (state !== 'playing') return; state = 'over'; SS.input.enabled = false; SS.input.unlock(); const S = SS.director.state, rec = SS.progress.submit(S.mode, S.diffKey, S.score), won = SS.progress.fresh; $('b-checkpoint').hidden = win || S.mode !== 'campaign' || !SS.director.checkpoint;
    const fell = S.mode === 'siege' && SS.siege.people === 0; $('overtitle').textContent = SS.t(win ? 'winTitle' : fell ? 'campTitle' : 'loseTitle'); $('over').classList.toggle('win', win); $('oversub').textContent = win ? SS.t('winSub') : fell ? SS.t('loseCamp', { n: Math.max(1, S.wave) }) : S.mode !== 'campaign' ? SS.t('loseWave', { n: Math.max(1, S.wave) }) : SS.t('loseSub');
    const acc = S.shots ? Math.min(100, Math.round(S.hits / S.shots * 100)) : 0, rows = [[SS.t('stScore'), SS.i18n.num(S.score) + (rec ? '  ★ ' + SS.t('record') : '')], [SS.t('stKills'), S.kills], [SS.t('stHeads'), S.heads], [SS.t('stAcc'), SS.t('pct', { n: acc })], [SS.t('stTime'), Math.floor(S.time / 60) + ':' + String(Math.floor(S.time % 60)).padStart(2, '0')]]; if (won.length) rows.push([SS.t('awards'), won.map((id) => SS.t('a.' + id)).join(', ')]); $('stats').replaceChildren(...rows.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b]; })); SS.hud.visible(false); SS.hud.scope(false); screen('over');
  }

  /** Menü düğmeleri ve ayarlar. */
  function bindUi() {
    $('b-campaign').onclick = () => play('campaign'); $('b-endless').onclick = () => play('endless'); $('b-siege').onclick = () => play('siege'); $('b-resume').onclick = resume; $('b-quit').onclick = $('b-menu').onclick = menu; $('b-retry').onclick = () => play(mode); $('b-checkpoint').onclick = () => play('campaign', true); $('b-restart').onclick = () => { state = 'menu'; play(mode); };
    for (const b of document.querySelectorAll('[data-diff]')) b.onclick = () => { diff = SS.director.DIFF[b.dataset.diff] ? b.dataset.diff : 'normal'; for (const q of document.querySelectorAll('[data-diff]')) q.setAttribute('aria-pressed', String(q === b)); showBest(); };
    let back = 'menu'; const open = (from) => () => { back = from; screen('settings'); }; $('b-settings').onclick = open('menu'); $('b-settings2').onclick = open('pause'); for (const [id, from] of [['b-controls', 'menu'], ['b-controls2', 'pause']]) $(id).onclick = () => { back = from; screen('controls'); }; $('b-mods').onclick = openMods; $('b-shop').onclick = openShop; $('b-modclose').onclick = $('b-shopclose').onclick = resume; $('b-awards').onclick = () => { back = 'menu'; SS.progress.render($('awardlist'), $('records')); screen('awards'); }; for (const b of document.querySelectorAll('[data-back]')) b.onclick = () => { SS.settings.save(); screen(back); };
    const texts = [], pct = (v) => SS.t('pct', { n: Math.round(v * 100) }), range = (id, key, fmt, fn) => { const e = $(id), o = $(id + '-v'); e.value = V[key]; const show = () => { o.textContent = fmt(V[key]); }; show(); texts.push(show); e.oninput = () => { const n = SS.settings.sanitize(Object.assign({}, V, { [key]: e.value })); V[key] = n[key]; show(); if (fn) fn(); }; }; range('s-sens', 'sensitivity', (v) => v.toFixed(2)); range('s-vol', 'volume', pct, () => SS.audio.setVolume(V.volume)); range('s-glow', 'glow', pct, () => { G.shared.uGlow.value = V.glow; }); range('s-fov', 'fov', (v) => Math.round(v) + '°');
    const q = $('s-quality'); q.value = V.quality; let pending = false; const gpu = () => { $('gpu').textContent = pending ? SS.t('pendingQ') : SS.t('activeQ', { q: SS.t(SS.settings.profileKey) }); }; gpu(); texts.push(gpu); q.onchange = () => { V.quality = SS.settings.sanitize({ quality: q.value }).quality; SS.settings.save(); pending = true; gpu(); $('b-reload').hidden = false; }; $('b-reload').onclick = () => location.reload();
    const lg = $('s-lang'); lg.value = SS.i18n.lang; lg.onchange = () => SS.i18n.set(lg.value); SS.events.on('lang', () => { texts.forEach((f) => f()); showBest(); }); SS.events.on('mods', () => SS.hud.items());
    const full = $('s-full'); full.onchange = toggleFull; document.addEventListener('fullscreenchange', () => { full.checked = isFull(); if (!isFull() && SS.input.touch) pause(); }); SS.events.on('ui', (name) => { if (name === 'pause') pause(); else if (name === 'mods' && SS.player.alive) openMods(); else if (name === 'shop') openShop(); });
    const chk = (id, key) => { const e = $(id); e.checked = V[key]; e.onchange = () => { V[key] = e.checked; }; }; chk('s-auto', 'autoScale'); chk('s-fps', 'showFps'); chk('s-saver', 'saver');
    canvas.addEventListener('click', () => { if (state === 'playing' && !SS.input.locked()) SS.input.lock(); }); SS.events.on('unlock', onUnlock); SS.events.on('lockerror', () => { if (state === 'playing') SS.hud.toast(SS.t('lockFail')); }); SS.events.on('playerdead', () => { overT = 3.2; SS.audio.play('sting', 0.7, 0.7); }); SS.events.on('win', () => finish(true)); SS.events.on('campfell', () => { SS.audio.play('sting', 0.7, 0.7); finish(false); }); SS.events.on('cards', openCards); SS.events.on('contextlost', () => fatal(new Error('Grafik bağlamı kayboldu')));
    let fitT = 0; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fit, 120); }); /* telefonda adres çubuğu art arda boyut değiştirir */ document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('keydown', (e) => {
      if (e.repeat || state === 'loading' || state === 'error' || e.target instanceof HTMLSelectElement || (state !== 'playing' && (e.ctrlKey || e.metaKey || e.altKey))) return; // menüde Ctrl+F gibi tarayıcı kısayollarına karışma
      if (!$('cards').hidden) { const i = ['1', '2', '3'].indexOf(e.key); if (i >= 0) { pickCard(i); return; } }
      if (e.code === 'KeyF') toggleFull(); else if (e.code === 'KeyB') { if (!$('mods').hidden) resume(); else if (state === 'playing' && SS.player.alive) openMods(); } else if (e.code === 'KeyX') { if (!$('shop').hidden) resume(); else if (state === 'playing') openShop(); } else if (e.code === 'KeyP' && state === 'playing') { pause(); SS.input.unlock(); }
    });
  }

  /** Bir simülasyon adımı (testler de bunu çağırır). */
  function step(dt) {
    time += dt; G.shared.uTime.value = time % 3600; const p = SS.player;
    if (state === 'playing') { SS.touch.update(dt); p.update(dt, time); SS.weapons.update(dt, time); SS.zombies.update(dt, time, p, true); SS.fighters.update(dt, time, true); SS.items.update(dt); SS.director.update(dt); SS.fx.update(dt, time); SS.hud.update(dt, time); SS.markers.update(dt); SS.audio.update(dt, SS.director.state.level); if (!p.alive && overT > 0) { overT -= dt; if (overT <= 0) finish(false); } SS.input.endFrame(); }
    else if (state === 'menu' || state === 'over') { menuA += dt; const a = menuA * 0.045, w = SS.map.view; G.camera.position.set(Math.sin(a * 1.3) * 2.6, w.y + Math.sin(a * 0.7) * 0.5, w.z - Math.sin(a * 0.5) * w.dz); G.camera.up.set(0, 1, 0); G.camera.lookAt(Math.sin(a) * 4, w.ly, w.lz); if (Math.abs(G.camera.fov - 62) > 0.1) { G.camera.fov = 62; G.camera.updateProjectionMatrix(); } G.shared.uFlashCol.value.setRGB(0, 0, 0); G.post.hurt = U.damp(G.post.hurt, 0, 2, dt); G.post.low = U.damp(G.post.low, 0, 2, dt); SS.zombies.update(dt, time, { x: 999, y: 0, z: 999, alive: false }, true); SS.fighters.update(dt, time, false); SS.director.storm(dt); SS.fx.update(dt, time); }
  }
  let errors = 0;
  /** Ana döngü. Duraklatmada saniyede ~10, pil modunda 30 kare çizer: ekran kartı ve pil boşuna çalışmaz. */
  function loop(now) {
    if (state === 'error') return; requestAnimationFrame(loop); const gap = state === 'paused' ? 100 : V.saver ? 1000 / 30 : 0; if (gap && now - last < gap - 4) return; const wait = state === 'playing' && upright(), ms = now - last; last = now; try { if (state !== 'paused' && !wait) step(Math.min(0.05, Math.max(0.001, ms / 1000))); SS.area.cull(); G.render(); if (state === 'playing' && !wait) G.adapt(ms, gap); errors = 0; } catch (e) { console.error('[döngü]', e); if (++errors > 20) fatal(e); }
  }

  SS.game = { step, play, menu, pause, resume, get state() { return state; } };
  boot().catch(fatal);
})(window.SS);
