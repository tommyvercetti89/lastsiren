/**
 * input.js — Klavye/fare girdisi ve fare kilidi (pointer lock).
 * Diğer modüller olay dinlemek yerine `down` ve `pressed` durumlarını okur.
 */
(function (SS) {
  'use strict';
  const down = {}, pressed = {}; let mx = 0, my = 0, wheel = 0, canvas = null, enabled = false, touch = false; const axis = { x: 0, y: 0 }; // axis: dokunmatik çubuk (-1..1)
  /** Oyunda kullanılan ve tarayıcı davranışı engellenecek tuşlar. */
  const OWN = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyE', 'KeyF', 'KeyT', 'KeyB', 'KeyG', 'KeyH', 'KeyQ', 'KeyV', 'KeyC', 'KeyX', 'KeyZ', 'Space', 'ShiftLeft', 'ControlLeft', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']);

  function press(code) { if (!down[code]) pressed[code] = true; down[code] = true; }
  function release(code) { down[code] = false; }
  /** Takılı kalan tuşları temizler (odak kaybında). */
  function clear() { for (const k in down) down[k] = false; for (const k in pressed) pressed[k] = false; mx = my = wheel = axis.x = axis.y = 0; SS.events.emit('inputclear'); }

  function init(el) {
    canvas = el;
    addEventListener('keydown', (e) => { if (!enabled) return; if (OWN.has(e.code)) e.preventDefault(); if (!e.repeat) press(e.code); }); addEventListener('keyup', (e) => { down[e.code] = false; });
    addEventListener('mousedown', (e) => { if (enabled && mouseLocked()) press('Mouse' + e.button); }); addEventListener('mouseup', (e) => { down['Mouse' + e.button] = false; });
    addEventListener('mousemove', (e) => { if (!enabled || !mouseLocked()) return; // Bazı tarayıcılar kilit anında dev sıçramalar üretir; bunları yok say.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; mx += e.movementX; my += e.movementY; });
    addEventListener('wheel', (e) => { if (enabled && mouseLocked()) wheel += Math.sign(e.deltaY); }, { passive: true }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', clear);
    document.addEventListener('pointerlockchange', () => { if (!mouseLocked()) { clear(); SS.events.emit('unlock'); } else SS.events.emit('lock'); });
    document.addEventListener('pointerlockerror', () => { console.warn('[girdi] fare kilitlenemedi'); SS.events.emit('lockerror'); });
  }
  const mouseLocked = () => !!canvas && document.pointerLockElement === canvas;
  /** Oyun girdiyi alıyor mu: fare kilitli ya da parmakla oynanıyor (telefonda fare kilidi yoktur). */
  const locked = () => touch || mouseLocked();
  /** Fareyi oyuna kilitler. */
  function lock() {
    if (touch) return;
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch((e) => { console.warn('[girdi] fare kilidi reddedildi:', e.message); }); } catch (e) { console.warn('[girdi] fare kilidi desteklenmiyor', e); }
  }

  SS.input = {
    init, lock, locked, clear, down, press, release, axis, get touch() { return touch; }, set touch(v) { touch = !!v; },
    /** Parmak hareketini fare hareketi gibi ekler. */
    look(dx, dy) { if (enabled) { mx += dx; my += dy; } }, scroll(n) { if (enabled) wheel += n; },
    unlock() { if (mouseLocked()) document.exitPointerLock(); }, set enabled(v) { enabled = v; if (!v) clear(); }, get enabled() { return enabled; },
    /** Bu karede basıldıysa true; bir kez okunur. */
    hit(code) { if (pressed[code]) { pressed[code] = false; return true; } return false; },
    /** Biriken fare hareketini alır ve sıfırlar. */
    mouse(out) { out.x = mx; out.y = my; mx = my = 0; return out; }, takeWheel() { const w = wheel; wheel = 0; return w; },
    /** Kare sonunda okunmamış basışları temizler. */
    endFrame() { for (const k in pressed) pressed[k] = false; }
  };
})(window.SS);
