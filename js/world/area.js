/**
 * area.js — Oyun alanları (kasaba, kamp) arasında geçiş.
 * Bir alan; çizilen mesh'lerin, çarpışma kutularının, pişmiş ışığın ve eşya noktalarının bütünüdür.
 * Aynı anda tek alan etkindir: ötekinin mesh'leri gizlenir, kutuları fizikten çıkarılır. Böylece ikinci
 * harita ne kare süresine ne de diğer modların davranışına dokunur.
 * Kurulum sırası: open() → props/builder ile yerleşim → close(). Geçiş: use(ad).
 */
(function (SS) {
  'use strict';
  const P = SS.physics, R = SS.props, G = SS.gfx, areas = Object.create(null); let cur = null, mats = null;

  /** Boş bir alan açar; bundan sonra eklenen kutu, ışık ve ateşler bu alana yazılır. @returns {object} alan */
  function open(name) {
    const a = { name, root: new THREE.Group(), shade: new THREE.Group(), boxes: null, volumes: null, roof: null, spots: null, view: null, fires: [], beacons: [], sounds: [], shelter: null, rooms: [] };
    for (const g of [a.root, a.shade]) { g.matrixAutoUpdate = false; g.visible = false; } G.scene.add(a.root); G.shadowScene.add(a.shade);
    P.boxes.length = 0; R.out.lights = []; R.out.fires = a.fires; R.out.beacons = a.beacons; R.out.sounds = a.sounds; return a;
  }

  /** Hareketli bir parçayı (kapı, duvar bölümü) alana ve gölge geçişine ekler. dry: su yansımasında çizilmesin. @returns {{mesh, sh}} sh: gölge kopyası (kapalıysa null) */
  function piece(a, geo, mat, depthMat, dry) {
    const mesh = new THREE.Mesh(geo, mat); mesh.matrixAutoUpdate = false; if (dry) mesh.layers.set(1); a.root.add(mesh); let sh = null;
    if (depthMat) { sh = new THREE.Mesh(geo, depthMat); sh.matrixAutoUpdate = false; a.shade.add(sh); } return { mesh, sh };
  }

  /**
   * Biriken geometriyi mesh'e çevirir, ışığı pişirir ve alanı kaydeder.
   * @param {object} a open() ile açılan alan. @param {SS.Builder} B @param {{mat,depthMat,spots,view,shelter}} o shelter: (isteğe bağlı) noktanın dışarıdan yalıtımı 0..1, yağmur sesi için @param {function(number):Promise} progress
   */
  async function close(a, B, o, progress) {
    let tris = 0; mats = { mat: o.mat, depthMat: o.depthMat };
    for (const { geo, ground, zone } of B.finish()) { const m = new THREE.Mesh(geo, o.mat); m.matrixAutoUpdate = false; if (ground || zone) m.layers.set(1); a.root.add(m); tris += geo.index.count / 3; let s = null; if (o.depthMat && !ground) { s = new THREE.Mesh(geo, o.depthMat); s.matrixAutoUpdate = false; a.shade.add(s); } if (zone) a.rooms.push({ m, s, box: geo.boundingBox }); }
    await progress(0.3); const boxes = P.boxes.filter((b) => b.active);
    a.volumes = await SS.lightVolume.bake(R.out.lights, boxes, (k) => progress(0.3 + k * 0.65)); a.roof = SS.lightVolume.roofMap(boxes); a.spots = o.spots; a.view = o.view; a.shelter = o.shelter || null; a.boxes = P.boxes.slice(); areas[a.name] = a; await progress(1);
    console.info('[harita] ' + a.name + ': ' + tris + ' üçgen, ' + a.boxes.length + ' çarpışma kutusu, ' + R.out.lights.length + ' ışık');
  }

  /** Alanı etkinleştirir (yol ızgarasını çağıran yeniler). Oyunda eklenen geçici kutular böylece düşer. @returns {boolean} alan hazır mıydı */
  function use(name) {
    const a = areas[name]; if (!a) return false; for (const k in areas) areas[k].root.visible = areas[k].shade.visible = k === name; cur = a;
    P.boxes.length = 0; for (const b of a.boxes) P.boxes.push(b); Object.assign(SS.map, { spots: a.spots, fires: a.fires, beacons: a.beacons, sounds: a.sounds, shelter: a.shelter, view: a.view }); SS.events.emit('area', name); G.shared.uRoof.value = a.roof; return true;
  }

  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), SHADE = 24; /* bu uzaklıktan sonra fenerin düşürdüğü gölge seçilmez */
  /**
   * Kapalı mekân parçalarını kesin kutu testiyle eler; her kare çizimden önce çağrılır. three.js'in küre testi kaba
   * kalır: oyuncu duvardan dışarı bakarken hemen arkasındaki koca salon da "görünür" sayılıp boşuna çizilirdi.
   */
  function cull() {
    if (!cur || !cur.rooms.length) return; const c = G.camera; c.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const r of cur.rooms) { const seen = frustum.intersectsBox(r.box); r.m.visible = seen; if (r.s) r.s.visible = seen && r.box.distanceToPoint(c.position) < SHADE; }
  }

  SS.area = { open, piece, close, use, cull, ready: (name) => !!areas[name], get current() { return cur; }, /** Son kurulan alanın materyalleri: ikinci alan aynılarını paylaşır (yeniden derleme olmaz). */ get mats() { return mats; } };
})(window.SS);
