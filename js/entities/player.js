/**
 * player.js — Birinci şahıs oyuncu: hareket, kamera hissi, can, dayanıklılık, fener.
 */
(function (SS) {
  'use strict';
  const U = SS.U, P = SS.physics, G = SS.gfx, I = SS.input, R = 0.32, V3 = THREE.Vector3;
  const p = {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, alive: true, stamina: 1, crouch: 0, ground: true, sprint: false, moving: 0, flashlight: true, medkits: 1, molotovs: 1, healing: 0, bob: 0, deadT: 0,
    punchX: 0, punchY: 0, pvx: 0, pvy: 0, shake: 0, land: 0, sinceHurt: 99, hurtFx: 0, tired: false, roll: 0, sway: { x: 0, y: 0 }, invuln: 0,
    maxHp: 100, regen: 0, mount: null // regen: kendiliğinden iyileşme eşiğine eklenen can; mount: başında durulan sabit silah (bkz. mgun.js)
  };
  const m = { x: 0, y: 0 }, e = new THREE.Euler(0, 0, 0, 'YXZ'), fwd = new V3(), right = new V3(), up = new V3(), fp = new V3(); let stepAcc = 0, flick = 1, beat = 0;

  /** Yeni oyun için oyuncuyu başlangıca alır. */
  function reset() { mountK = 0; const s = SS.map.spots.start; Object.assign(p, { x: s.x, y: s.y || 0, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, pitch: 0, hp: 100, alive: true, stamina: 1, crouch: 0, flashlight: true, medkits: 1, molotovs: 1, healing: 0, deadT: 0, punchX: 0, punchY: 0, pvx: 0, pvy: 0, shake: 0, sinceHurt: 99, hurtFx: 0, roll: 0, tired: false, invuln: 0, maxHp: 100, regen: 0, mount: null }); }

  /** Bakış yönü (birim vektör). */
  function dir(out) { return out.set(0, 0, -1).applyQuaternion(G.camera.quaternion); }

  /** Oyuncuya hasar verir. (fx,fz): saldırganın konumu — yön göstergesi için. */
  function hurt(d, fx, fz) {
    if (!p.alive || p.invuln > 0) return; p.hp -= d; p.sinceHurt = 0; p.hurtFx = Math.min(1, p.hurtFx + 0.35 + d / 60); p.shake = Math.min(1, p.shake + d / 40); p.pvx += U.rand(-1.4, 1.4) * Math.min(2, d / 12); p.pvy += U.rand(-1.6, 1.6) * Math.min(2, d / 12); if (p.healing > 0 && d >= 12) { /* yalnızca ağır darbe tedaviyi keser */ p.healing = 0; SS.hud.toast(SS.t('healCut')); }
    SS.audio.play('hurt', 0.7, U.rand(0.92, 1.08)); if (fx !== undefined) SS.hud.damageFrom(Math.atan2(fx - p.x, fz - p.z)); if (p.hp <= 0) { p.hp = 0; p.alive = false; p.deadT = 0; SS.events.emit('playerdead'); }
  }
  /** Geriye savurma. */
  function knock(x, z) { p.vx += x; p.vz += z; p.vy = 2.5; p.ground = false; }
  /** Silah tepmesi: kamerayı yukarı/yanlara iter. */
  function recoil(up2, side) { p.pvx += up2; p.pvy += side; }

  let mountK = 0; const arm = new THREE.Vector3(), gunEye = new THREE.Vector3();
  /** Sabit silahın başında: ayaklar tüfeğin çevresinde döner, bakış tüfeğin açısıyla sınırlanır. */
  function station(dt) { const q = p.mount; p.yaw = U.clamp(p.yaw, -q.yaw, q.yaw); p.pitch = U.clamp(p.pitch, q.down, q.up); p.vx = p.vy = p.vz = 0; p.ground = true; p.sprint = false; p.moving = U.damp(p.moving, 0, 10, dt); p.crouch = U.damp(p.crouch, 0.5, 11, dt); p.x = U.damp(p.x, q.x + Math.sin(p.yaw) * q.r, 22, dt); p.z = U.damp(p.z, q.z + Math.cos(p.yaw) * q.r, 22, dt); p.y = q.y; }

  /** Oyuncuyu bir kare ilerletir. */
  function update(dt, time) {
    p.invuln = Math.max(0, p.invuln - dt); const W = SS.weapons, ads = W.ads; I.mouse(m);
    if (p.alive && p.mount) { const sens = 0.0021 * SS.settings.values.sensitivity * (1 - ads * 0.4) * 0.85; p.yaw -= m.x * sens; p.pitch -= m.y * sens; p.sway.x = U.damp(p.sway.x, 0, 12, dt); p.sway.y = U.damp(p.sway.y, 0, 12, dt); p.stamina = Math.min(1, p.stamina + dt / 4.5); p.roll = U.damp(p.roll, 0, 6, dt); if (I.hit('KeyT')) { p.flashlight = !p.flashlight; SS.audio.play('click', 0.5, 1.2); } if (I.hit('KeyH')) { startHeal(); if (p.healing > 0) SS.mgun.leave(); } if (p.mount) station(dt); }
    else if (p.alive) {
      const sens = 0.0021 * SS.settings.values.sensitivity * (1 - ads * (W.current === 'sniper' ? 0.78 : 0.38)); p.yaw -= m.x * sens; p.pitch = U.clamp(p.pitch - m.y * sens, -1.5, 1.5); p.sway.x = U.damp(p.sway.x, U.clamp(m.x * 0.0012, -0.05, 0.05), 12, dt); p.sway.y = U.damp(p.sway.y, U.clamp(m.y * 0.0012, -0.05, 0.05), 12, dt);
      let ix = (I.down.KeyD || I.down.ArrowRight ? 1 : 0) - (I.down.KeyA || I.down.ArrowLeft ? 1 : 0), iz = (I.down.KeyW || I.down.ArrowUp ? 1 : 0) - (I.down.KeyS || I.down.ArrowDown ? 1 : 0); ix += I.axis.x; iz += I.axis.y; const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
      const wantC = !!(I.down.KeyC || I.down.ControlLeft), roof = p.crouch > 0.3 && !wantC && blockedAbove(); p.crouch = U.damp(p.crouch, wantC || roof ? 1 : 0, 11, dt);
      p.sprint = !!I.down.ShiftLeft && iz > 0.3 && !p.tired && p.crouch < 0.3 && ads < 0.3 && p.healing <= 0; if (p.sprint && il > 0) { p.stamina -= dt / 7; if (p.stamina <= 0) { p.stamina = 0; p.tired = true; } } else { p.stamina = Math.min(1, p.stamina + dt / 4.5); if (p.stamina > 0.3) p.tired = false; }
      const sp = (p.sprint ? 5.9 : 3.7) * (1 - p.crouch * 0.5) * (1 - ads * 0.42) * (p.healing > 0 ? 0.45 : 1) * (iz < 0 ? 0.8 : 1), s = Math.sin(p.yaw), c = Math.cos(p.yaw), tx = (ix * c - iz * s) * sp, tz = (-ix * s - iz * c) * sp, k = p.ground ? 11 : 2.2;
      p.vx = U.damp(p.vx, tx, k, dt); p.vz = U.damp(p.vz, tz, k, dt); if (I.hit('Space') && p.ground && p.crouch < 0.5) { p.vy = 4.7; p.ground = false; p.land = -0.4; SS.audio.play('step', 0.4, 0.8); }
      if (I.hit('KeyT')) { p.flashlight = !p.flashlight; SS.audio.play('click', 0.5, 1.2); } if (I.hit('KeyH')) startHeal(); p.roll = U.damp(p.roll, -ix * 0.012 * (p.sprint ? 1.6 : 1), 6, dt);
      if (p.healing > 0) { p.healing -= dt; if (p.healing <= 0) { p.medkits--; p.hp = Math.min(p.maxHp, p.hp + 65); SS.hud.toast(SS.t('healed')); SS.audio.play('pickup', 0.6, 0.8); } }
    } else { p.vx = U.damp(p.vx, 0, 4, dt); p.vz = U.damp(p.vz, 0, 4, dt); p.deadT += dt; p.crouch = U.damp(p.crouch, 1.75, 3.2, dt); p.roll = U.damp(p.roll, 0.75, 2.6, dt); }
    // Hareket: küçük adımlara böl ki hızda duvardan geçilmesin
    if (!p.mount) {
    const ox = p.x, oz = p.z, n = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / 0.15)), h = 1.72 - 0.62 * Math.min(1, p.crouch), step = p.ground ? 0.42 : 0.12; for (let i = 0; i < n; i++) { p.x += p.vx * dt / n; p.z += p.vz * dt / n; P.pushOut(p, R, h, step); }
    const floor = P.floorAt(p.x, p.z, R * 0.7, p.y, step + 0.05); p.vy -= 13.5 * dt; p.y += p.vy * dt; if (p.y <= floor || (p.ground && p.vy <= 0 && p.y - floor < 0.3)) { if (!p.ground) { const v = -p.vy; p.land = Math.min(1, v / 7); SS.audio.play('step', 0.7, 0.75); if (v > 9.5) hurt((v - 9.5) * 9); } p.y = p.y < floor ? Math.min(floor, U.damp(p.y, floor, 22, dt) + 0.002) : floor; p.vy = 0; p.ground = true; } else p.ground = false;
    const mv = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-4); p.moving = U.damp(p.moving, p.ground ? Math.min(1, mv / 3.7) : 0, 10, dt); p.speed = mv;
    if (p.ground && mv > 0.6) { stepAcc += mv * dt; p.bob += mv * dt * 2.25; const len = p.sprint ? 2.1 : 1.55; if (stepAcc > len) { stepAcc = 0; const wet = G.shared.uPower.value >= 0 && p.y < 0.05; SS.audio.play(wet ? 'stepwet' : 'step', (p.crouch > 0.5 ? 0.16 : p.sprint ? 0.5 : 0.32), U.rand(0.9, 1.12)); if (p.sprint) SS.zombies.noise(p.x, p.z, 7); } }
    }
    // Can: kritik eşiğe kadar yavaşça toparlanır; nabız sesi
    p.sinceHurt += dt; if (p.alive && p.sinceHurt > 5 && p.hp < 40 + p.regen) p.hp = Math.min(40 + p.regen, p.hp + dt * 5); if (p.alive && p.hp < 35) { beat -= dt; if (beat <= 0) { beat = 0.55 + p.hp / 70; SS.audio.play('heart', 0.75, 1); } } p.hurtFx = Math.max(0, p.hurtFx - dt * 1.4); G.post.hurt = Math.min(1, p.hurtFx * 0.8 + (p.alive ? U.smooth(38, 5, p.hp) * 0.35 : 0.6)); G.post.low = p.alive ? U.smooth(35, 5, p.hp) * 0.7 : Math.min(1.2, p.deadT * 0.5);
    camera(dt, time); torch(dt, time);
  }

  /** Eğilirken başın üstü kapalı mı (doğrulmayı engeller)? */
  function blockedAbove() { for (const b of P.boxes) if (b.active && b.y0 > p.y + 0.9 && b.y0 < p.y + 1.72 && Math.hypot(b.cx - p.x, b.cz - p.z) < b.rad + R) { const rx = p.x - b.cx, rz = p.z - b.cz; if (Math.abs(rx * b.c - rz * b.s) < b.hx + R && Math.abs(rx * b.s + rz * b.c) < b.hz + R) return true; } return false; }

  /** İlk yardım çantası kullanmaya başlar. */
  function startHeal() { if (p.healing > 0) return; if (p.medkits <= 0) { SS.hud.toast(SS.t('noMeds')); return; } if (p.hp >= p.maxHp - 5) { SS.hud.toast(SS.t('fullHp')); return; } p.healing = 1.7; SS.audio.play('cloth', 0.7, 0.8); }

  /**
   * Sabit tüfekte göz, tüfeğin yuvası etrafında döner: namlu aşağı inince baş yükselir, yukarı kalkınca alçalır.
   * Böylece tüfek yuvasından kopmaz. Başına geçerken ve bırakırken kamera yumuşakça kayar (mountK: 0..1).
   */
  function mountEye(dt, ads, cam) {
    const q = p.mount; if (q) { const D = SS.weapons.DEF.mgun, a = U.smooth(0, 1, ads); arm.set(U.lerp(D.hip[0], D.ads[0], a), U.lerp(D.hip[1], D.ads[1], a), U.lerp(D.hip[2], D.ads[2], a)).applyQuaternion(cam.quaternion); gunEye.set(q.x, q.y + q.h, q.z).sub(arm); }
    mountK = U.damp(mountK, q ? 1 : 0, 16, dt); if (mountK > 0.002) cam.position.lerp(gunEye, mountK);
  }

  /** Kamera: tepme yayı, yürüme salınımı, sarsıntı, nişan yakınlaştırması. */
  function camera(dt, time) {
    p.pvx += -p.punchX * 190 * dt; p.pvy += -p.punchY * 190 * dt; const dk = Math.exp(-17 * dt); p.pvx *= dk; p.pvy *= dk; p.punchX += p.pvx * dt; p.punchY += p.pvy * dt; p.shake = Math.max(0, p.shake - dt * 2.4); p.land = U.damp(p.land, 0, 8, dt);
    const ads = SS.weapons.ads, b = p.moving * (1 - ads * 0.75), sh = p.shake * p.shake, eye = 1.64 - 0.6 * p.crouch + Math.sin(p.bob * 2) * 0.026 * b - p.land * 0.13, cam = G.camera;
    cam.position.set(p.x + Math.cos(p.yaw) * Math.cos(p.bob) * 0.018 * b, p.y + Math.max(0.2, eye), p.z - Math.sin(p.yaw) * Math.cos(p.bob) * 0.018 * b);
    e.set(U.clamp(p.pitch + p.punchX, -1.54, 1.54) + Math.sin(time * 41) * 0.012 * sh, p.yaw + p.punchY + Math.sin(time * 47 + 1) * 0.012 * sh, p.roll + Math.cos(p.bob) * 0.0028 * b + Math.sin(time * 37 + 2) * 0.02 * sh); cam.quaternion.setFromEuler(e); mountEye(dt, ads, cam);
    const base = SS.settings.values.fov, target = base + (p.sprint ? 5 : 0) - ads * (SS.weapons.current === 'sniper' ? base - 17 : 18), f = U.damp(cam.fov, target, 14, dt); if (Math.abs(f - cam.fov) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
  }

  /** El feneri: hafif gecikmeli takip, ara sıra titreme. */
  function torch(dt, time) {
    const s = G.shared, cam = G.camera; dir(fwd); right.set(1, 0, 0).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion); fp.copy(cam.position).addScaledVector(right, 0.24).addScaledVector(up, -0.2).addScaledVector(fwd, 0.05); s.uFlashPos.value.copy(fp);
    fwd.addScaledVector(right, p.sway.x * -1.2 + Math.sin(p.bob) * 0.01 * p.moving - 0.012).addScaledVector(up, p.sway.y * 1.2 + Math.sin(p.bob * 2) * 0.008 * p.moving + 0.012).normalize(); s.uFlashDir.value.lerp(fwd, 1 - Math.exp(-20 * dt)).normalize();
    if (Math.random() < dt * 0.12) flick = 0.25; flick = U.damp(flick, 1, 9, dt); const k = p.flashlight ? 6.9 * flick : 0; s.uFlashCol.value.setRGB(k, k * 0.93, k * 0.79);
  }

  p.reset = reset; p.dir = dir; p.hurt = hurt; p.knock = knock; p.recoil = recoil; p.update = update; SS.player = p;
})(window.SS);
