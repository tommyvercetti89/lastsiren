/**
 * touch.js — Dokunmatik kontroller: sol başparmakta gezen çubuk, sağda bakış ve düğmeler.
 * Oyunun geri kalanı dokunmayı bilmez: buradaki her şey input.js'in tuş/fare durumuna çevrilir.
 * Ekrana parmakla dokunulunca açılır, fareyle tıklanınca kapanır (dokunmatik dizüstüler için).
 */
(function (SS) {
  'use strict';
  const I = SS.input, U = SS.U, R = 52, DEAD = 0.14, LOOK = 3.1, CONE = 0.15;
  /** Basılı tutulan düğmeler, aç/kapa düğmeler ve menü düğmeleri → ne yaptıkları. */
  const HOLD = { fire: 'Mouse0', jump: 'Space', reload: 'KeyR', melee: 'KeyV', molotov: 'KeyG', heal: 'KeyH', use: 'KeyE', torch: 'KeyT', order: 'KeyZ' }, TOGGLE = { aim: 'Mouse2', crouch: 'KeyC' };
  const fingers = new Map(), btn = {}; let layer, stick, knob, useOn = false, shopOn = false, orderOn = false, stickId = null;

  /** Dokunmatik kipi açar/kapatır; arayüz düzeni body.touch sınıfıyla değişir. */
  function mode(on) { if (I.touch === on) return; I.touch = on; document.body.classList.toggle('touch', on); I.clear(); SS.events.emit('touchmode', on); }

  /** Çubuğu dinlenme konumuna alır ve hareketi sıfırlar. */
  function resetStick() { stickId = null; I.axis.x = I.axis.y = 0; I.release('ShiftLeft'); stick.style.left = stick.style.top = stick.style.bottom = ''; stick.classList.remove('on', 'run'); knob.style.transform = ''; }
  /** Bütün parmakları ve aç/kapa düğmelerini bırakır (duraklatma, odak kaybı). */
  function reset() { fingers.clear(); resetStick(); for (const k in btn) btn[k].classList.remove('on'); }
  /** Aç/kapa düğmesini istenen duruma getirir. */
  function setToggle(name, on) { btn[name].classList.toggle('on', on); if (on) I.press(TOGGLE[name]); else I.release(TOGGLE[name]); }

  function down(e) {
    if (e.pointerType === 'mouse' || !I.enabled || fingers.has(e.pointerId)) return; e.preventDefault(); const b = e.target.closest('[data-t]'), name = b && b.dataset.t, f = { x: e.clientX, y: e.clientY, look: false, code: null, name };
    try { layer.setPointerCapture(e.pointerId); } catch (err) { console.info('[dokunma] parmak yakalanamadı:', err.message); }
    if (name === 'pause' || name === 'mods' || name === 'shop') { SS.events.emit('ui', name); return; } if (name === 'swap') { I.scroll(1); f.flash = b; b.classList.add('on'); }
    else if (TOGGLE[name]) { setToggle(name, !b.classList.contains('on')); f.look = name === 'aim'; } else if (HOLD[name]) { f.code = HOLD[name]; f.flash = b; b.classList.add('on'); I.press(f.code); f.look = name === 'fire'; }
    else if (e.clientX < innerWidth * 0.42 && stickId === null) { stickId = e.pointerId; f.stick = true; stick.classList.add('on'); stick.style.left = (e.clientX - R) + 'px'; stick.style.top = (e.clientY - R) + 'px'; stick.style.bottom = 'auto'; } else f.look = true;
    fingers.set(e.pointerId, f);
  }

  function move(e) {
    const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (f.stick) { // Çubuk: merkezden uzaklık hızı, halkanın dışına ileri itmek koşmayı verir
      const l = Math.hypot(dx, dy), k = l > R ? R / l : 1, m = Math.min(1, l / R), v = m < DEAD ? 0 : (m - DEAD) / (1 - DEAD) / (l || 1); I.axis.x = dx * v; I.axis.y = -dy * v; knob.style.transform = 'translate(' + (dx * k).toFixed(1) + 'px,' + (dy * k).toFixed(1) + 'px)';
      const run = l > R * 1.25 && -dy > l * 0.75; stick.classList.toggle('run', run); if (run) { if (!I.down.ShiftLeft) { I.press('ShiftLeft'); for (const t in TOGGLE) setToggle(t, false); } } else I.release('ShiftLeft'); return;
    }
    f.x = e.clientX; f.y = e.clientY; if (f.look) I.look(dx * LOOK * slow, dy * LOOK * slow);
  }

  function up(e) { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (f.stick) resetStick(); if (f.code) I.release(f.code); if (f.flash) f.flash.classList.remove('on'); }

  let slow = 1;
  /**
   * Nişan yardımı: parmakla nişan fareden zor olduğu için nişangâh bir zombiye yaklaşınca bakış
   * yavaşlar; ateş ederken veya nişan alırken görüş hafifçe hedefe kayar. Fareyle oynarken çalışmaz.
   */
  function update(dt) {
    slow = 1; const p = SS.player; if (!I.touch || !p.alive) return; let best = null, be = CONE, by = 0, bp = 0;
    for (const z of SS.zombies.list) { if (z.dead) continue; const dx = z.x - p.x, dz = z.z - p.z, d = Math.hypot(dx, dz); if (d > 24 || d < 0.4) continue; const a = Math.atan2(-dx, -dz) - p.yaw, ey = Math.atan2(Math.sin(a), Math.cos(a)), ep = Math.atan2(z.y + 1.3 * (z.scale || 1) - (p.y + 1.64 - 0.6 * p.crouch), d) - p.pitch, er = Math.hypot(ey, ep * 0.7); if (er < be) { be = er; best = z; by = ey; bp = ep; } }
    if (!best || !SS.physics.sight(p.x, p.y + 1.6, p.z, best.x, best.y + 1.3, best.z)) return; const k = 1 - be / CONE; slow = 1 - 0.45 * k; if (I.down.Mouse0 || SS.weapons.ads > 0.5) { const q = Math.min(1, dt * 6 * k); p.yaw += by * q; p.pitch = U.clamp(p.pitch + bp * q * 0.6, -1.5, 1.5); }
  }

  /** Al/kullan düğmesini yalnızca yakında kullanılabilir bir şey varken gösterir. */
  function prompt(on) { if (on === useOn || !btn.use) return; useOn = on; btn.use.classList.toggle('show', on); if (!on) { I.release('KeyE'); btn.use.classList.remove('on'); } }

  /** Dükkân düğmesini yalnızca dükkân açıkken gösterir. */
  function shop(on) { if (on === shopOn || !btn.shop) return; shopOn = on; btn.shop.classList.toggle('show', on); }

  /** Emir düğmesini yalnızca duvarda savaşçı varken gösterir. */
  function order(on) { if (on === orderOn || !btn.order) return; orderOn = on; btn.order.classList.toggle('show', on); if (!on) { I.release('KeyZ'); btn.order.classList.remove('on'); } }

  /** Olayları bağlar ve kontroller ekranındaki simge listesini düğmelerin kendisinden üretir. */
  function init() {
    layer = document.getElementById('touch'); stick = document.getElementById('stick'); knob = stick.firstElementChild; for (const b of layer.querySelectorAll('[data-t]')) btn[b.dataset.t] = b;
    layer.addEventListener('pointerdown', down); layer.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) layer.addEventListener(t, up); SS.events.on('inputclear', reset);
    const list = document.getElementById('touchkeys'); for (const k in btn) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.append(btn[k].querySelector('svg').cloneNode(true)); dd.dataset.i18n = btn[k].dataset.i18nLabel; list.append(dt, dd); } SS.i18n.apply();
    addEventListener('pointerdown', (e) => mode(e.pointerType !== 'mouse'), true);
  }
  SS.touch = { init, update, prompt, shop, order, mode };
})(window.SS);
