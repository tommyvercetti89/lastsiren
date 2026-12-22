/**
 * markers.js — Yerdeki eşyaların üstünde duran küçük ok ve ad.
 * Göz yormaması için: yalnızca en yakın birkaç eşya, duvar arkası gösterilmez, uzakta sadece
 * soluk ok görünür, ad yaklaşınca belirir; nişan alırken ve çatışma kızışınca solar.
 */
(function (SS) {
  'use strict';
  const U = SS.U, MAX = 5, FAR = 15, NAMED = 6.5, pool = [], v = new THREE.Vector3(); let scanT = 0, near = [];
  /** Ok renkleri: eşya türünü yazıyı okumadan da ayırt ettirir. */
  const COLOR = { ammo: '#d9b36a', med: '#dd8478', molotov: '#dd9a62', weapon: '#9fbfda', fuse: '#f0c860', part: '#8fc7b8' };

  /** Ok öğelerini bir kez oluşturur (oyun sırasında DOM'a öğe eklenmez). */
  function init() { const root = document.getElementById('items'); if (!root) throw new Error('Arayüz öğesi eksik: items'); for (let i = 0; i < MAX; i++) { const el = document.createElement('div'), b = document.createElement('b'), a = document.createElement('i'); el.append(b, a); el.style.opacity = '0'; root.appendChild(el); pool.push({ el, b, a, it: null, o: 0, text: '', shown: 0 }); } }
  /** Eşyanın etkin dildeki adı. */
  const label = (it) => SS.t(it.kind === 'weapon' ? 'w.' + it.id : 'i.' + it.kind);

  /** Saniyede ~7 kez: görünür en yakın eşyaları seçer ve ok öğelerine kararlı biçimde dağıtır. */
  function scan() {
    const p = SS.player, c = SS.gfx.camera.position; near = SS.items.list.map((it) => ({ it, d: Math.hypot(it.x - p.x, it.z - p.z) })).filter((q) => q.d < FAR && Math.abs(q.it.y - p.y) < 3).sort((a, b) => a.d - b.d).filter((q) => SS.physics.sight(c.x, c.y, c.z, q.it.x, q.it.y + 0.35, q.it.z)).slice(0, MAX).map((q) => q.it);
    for (const m of pool) if (m.it && !near.includes(m.it)) m.gone = true; else m.gone = false;
    for (const it of near) if (!pool.some((m) => m.it === it)) { const m = pool.find((q) => !q.it); if (m) { m.it = it; m.o = 0; m.gone = false; m.el.style.color = COLOR[it.kind] || '#e9e4d8'; m.text = ''; } }
  }

  /** Okların ekrandaki yerini ve saydamlığını günceller. */
  function update(dt) {
    scanT -= dt; if (scanT <= 0) { scanT = 0.14; scan(); } const p = SS.player, cam = SS.gfx.camera; cam.updateMatrixWorld(); const calm = (1 - SS.weapons.ads) * (1 - 0.55 * U.smooth(0.45, 0.9, SS.director.state.level)) * (p.alive ? 1 : 0);
    for (const m of pool) {
      if (!m.it) continue; const it = m.it, d = Math.hypot(it.x - p.x, it.z - p.z), taken = !SS.items.list.includes(it); v.set(it.x, it.y + 0.42, it.z).project(cam); const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      const want = taken || m.gone || !vis ? 0 : (0.38 + 0.42 * U.smooth(NAMED + 2, 2.5, d)) * U.smooth(FAR, FAR - 4, d) * calm; m.o = U.damp(m.o, want, taken ? 14 : 7, dt);
      if ((taken || m.gone) && m.o < 0.02) { m.it = null; m.o = 0; } const o = m.o < 0.015 ? '0' : m.o.toFixed(2); if (m.shown !== o) { m.shown = o; m.el.style.opacity = o; } if (o === '0') continue;
      const s = label(it); if (m.text !== s) { m.text = s; m.b.textContent = s; } m.b.style.opacity = U.smooth(NAMED + 0.8, NAMED - 0.8, d).toFixed(2); m.el.style.transform = 'translate(' + ((v.x * 0.5 + 0.5) * innerWidth).toFixed(1) + 'px,' + ((0.5 - v.y * 0.5) * innerHeight).toFixed(1) + 'px)';
    }
  }
  SS.markers = { init, update };
})(window.SS);
