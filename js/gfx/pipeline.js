/**
 * pipeline.js — Görüntü üretim hattı.
 * Sıra: fener gölgesi → su yansıması → sahne → hacimsel sis → parlama → son birleştirme.
 * Ayrıca kare süresini izleyip çözünürlüğü otomatik ayarlar (zayıf bilgisayarda akıcılık).
 */
(function (SS) {
  'use strict';
  const S = SS.shaders;
  const v3 = () => new THREE.Vector3();

  /** Tüm materyallerin AYNI nesneyi paylaştığı uniform'lar: bir kez yaz, her yerde geçerli. */
  const shared = {
    uVolL: { value: null }, uVolD: { value: null }, uVolMin: { value: SS.lightVolume.min }, uVolInv: { value: SS.lightVolume.inv },
    uAmbient: { value: new THREE.Color(0.020, 0.028, 0.042) }, uTime: { value: 0 }, uPower: { value: 0 },
    uFlashPos: { value: v3() }, uFlashDir: { value: new THREE.Vector3(0, 0, -1) }, uFlashCol: { value: new THREE.Color(0, 0, 0) },
    uFlashMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowMap: { value: null },
    uPL: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uPLC: { value: [new THREE.Color(0), new THREE.Color(0), new THREE.Color(0)] },
    uAlb: { value: null }, uNrm: { value: null }, uSimple: { value: 0 }, uFogC: { value: new THREE.Vector4(0, 0, 0, 0) },
    uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uSkyRefl: { value: new THREE.Color(0.012, 0.017, 0.024) },
    uVMProj: { value: new THREE.Matrix4() }, uBones: { value: null }, uRoof: { value: null }, uBolt: { value: 0 }, uGlow: { value: 1 },
    uMoonDir: { value: new THREE.Vector3(-0.35, 0.42, -0.84).normalize() }, uFogSky: { value: new THREE.Color(0.007, 0.010, 0.015) }
  };
  const FOG = { density: 0.022, amb: new THREE.Color(0.011, 0.016, 0.024) };

  let renderer, profile, defines = {}, rt, shadowRT, reflRT, volRT, volRT2, bloom = [], passes = {}, fsScene, fsCam, fsMesh;
  let scale = 1, frameAvg = 16.7, slowT = 0, fastT = 0, cw = 1, ch = 1, contextLost = false;
  const scene = new THREE.Scene(), shadowScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 220), flashCam = new THREE.PerspectiveCamera(64, 1, 0.25, 40), reflCam = new THREE.PerspectiveCamera();
  scene.matrixAutoUpdate = shadowScene.matrixAutoUpdate = false;
  const post = { hurt: 0, low: 0, bang: 0 };

  /**
   * Paylaşılan uniform'larla sahne materyali üretir.
   * @param {string} vs @param {string} fs @param {object} [opt] defines / uniforms / THREE materyal seçenekleri.
   */
  function material(vs, fs, opt) {
    const o = Object.assign({}, opt), uniforms = Object.assign({}, shared, o.uniforms || {}), def = Object.assign({}, defines, o.defines || {});
    delete o.uniforms; delete o.defines;
    return new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, defines: def }, o));
  }
  /** Şehir/silah/zombi yüzey materyali (tür: '', 'VIEWMODEL', 'SKINNED', 'INSTANCED'). */
  const uber = (kind) => material(S.UBER_VS, S.UBER_FS, { defines: kind ? { [kind]: 1 } : {} });
  /** Aynı geometriyi yalnızca gölge haritasına çizen materyal. */
  const depthOnly = (kind) => material(S.UBER_VS, S.DEPTH_FS, { defines: kind ? { [kind]: 1 } : {}, side: THREE.DoubleSide, colorWrite: false });

  /** WebGL 2 çiziciyi kurar. WebGL 2 yoksa anlaşılır bir hata fırlatır. */
  function init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WEBGL2_YOK');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('WEBGL2_YOK');
    THREE.ColorManagement.enabled = false;
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false, depth: false, stencil: false });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; renderer.setPixelRatio(1);
    renderer.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); contextLost = true; console.error('[grafik] WebGL bağlamı kayboldu'); SS.events.emit('contextlost'); });
    return gl;
  }

  /** Kalite profiline göre gölgelendirici sabitlerini ve sabit boyutlu hedefleri hazırlar. */
  function configure(p) {
    profile = p; scale = p.scale; defines = {};
    if (p.shadow) { defines.SHADOWS = 1; defines.SHADOW_SIZE = p.shadow.toFixed(1); }
    if (p.ripples) defines.RIPPLES = 1;
    if (p.shadow) {
      const d = new THREE.DepthTexture(p.shadow, p.shadow, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
      shadowRT = new THREE.WebGLRenderTarget(p.shadow, p.shadow, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      shared.uShadowMap.value = d;
    }
    fsScene = new THREE.Scene(); fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    fsMesh = new THREE.Mesh(g); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
    const inv = { value: new THREE.Matrix4() }, cam = { value: v3() }, dens = { value: FOG.density };
    const pass = (fs, uniforms, def, extra) => material(S.FS_VS, fs, Object.assign({ uniforms, defines: def || {}, depthTest: false, depthWrite: false }, extra));
    passes = {
      vol: pass(S.VOLUME_FS, { uDepth: { value: null }, uInvVP: inv, uCam: cam, uDensity: dens, uFogAmb: { value: FOG.amb } }, { STEPS: p.volSteps }),
      blur: pass(S.BLUR4_FS, { uTex: { value: null }, uPx: { value: new THREE.Vector2() } }),
      down: pass(S.DOWN_FS, { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uThr: { value: 0 } }),
      up: pass(S.UP_FS, { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uGain: { value: 1 } }, {}, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true }),
      final: pass(S.FINAL_FS, { uScene: { value: null }, uDepth: { value: null }, uVol: { value: null }, uBloom: { value: null }, uInvVP: inv, uCam: cam, uDensity: dens, uHurt: { value: 0 }, uLow: { value: 0 }, uFlashBang: { value: 0 }, uSharp: { value: 0.35 }, uRes: { value: new THREE.Vector2() } })
    };
  }

  const mkRT = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, o));

  /** Pencere boyutu veya çözünürlük oranı değişince ara hedefleri yeniden kurar. */
  function resize(w, h) {
    cw = Math.max(2, w | 0); ch = Math.max(2, h | 0);
    // Çok yüksek çözünürlüklü ekranlarda son geçişin maliyetini 1080 satırla sınırla.
    const cap = Math.min(1, 1080 / ch); renderer.setSize(Math.round(cw * cap), Math.round(ch * cap), false);
    [rt, reflRT, volRT, volRT2].concat(bloom).forEach((r) => { if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } });
    const W = Math.max(64, Math.round(cw * cap * scale)), H = Math.max(64, Math.round(ch * cap * scale));
    const d = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
    rt = mkRT(W, H, { depthBuffer: true, depthTexture: d });
    volRT = mkRT(W / 4, H / 4); volRT2 = mkRT(W / 4, H / 4); bloom = [4, 8, 16, 32].map((k) => mkRT(W / k, H / k));
    reflRT = profile.refl ? mkRT(W / profile.refl, H / profile.refl, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
    reflStale = true; shared.uRefl.value = reflRT ? reflRT.texture : null; shared.uReflOn.value = reflRT ? 1 : 0;
    camera.aspect = cw / ch; camera.updateProjectionMatrix(); setViewmodelFov(vmFov);
  }

  let vmFov = 55;
  /** Silah modelinin görüş açısı (dikey derece). */
  function setViewmodelFov(f) {
    vmFov = f; const n = 0.02, t = Math.tan(f * Math.PI / 360) * n, r = t * camera.aspect;
    shared.uVMProj.value.makePerspective(-r, r, t, -t, n, 10, THREE.WebGLCoordinateSystem);
  }

  /** Tek bir tam ekran geçişini verilen hedefe çizer. */
  function blit(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target || null); renderer.render(fsScene, fsCam); }

  const tmpM = new THREE.Matrix4(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), look = v3(), dirV = v3();

  /** Yol düzlemine (y=0) göre aynalanmış kameradan küçük çözünürlüklü yansıma çizer. */
  function renderReflection() {
    camera.getWorldDirection(dirV);
    reflCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    look.set(reflCam.position.x + dirV.x, reflCam.position.y - dirV.y, reflCam.position.z + dirV.z);
    reflCam.up.set(0, 1, 0); reflCam.lookAt(look); reflCam.projectionMatrix.copy(camera.projectionMatrix); reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    reflCam.updateMatrixWorld(); reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
    // Aynalı görüntü yatayda ters çıkmaz: aynı dünya noktası yansıma kamerasında nereye düşüyorsa oradan okunur.
    shared.uReflMat.value.copy(bias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
    reflCam.layers.set(0); reflCam.layers.enable(3); // 3: zombilerin sade yansıma modelleri
    const s = shared.uShadowOn.value; shared.uSimple.value = 1; shared.uShadowOn.value = 0; shared.uReflOn.value = 0; shared.uFogC.value.set(0.014, 0.019, 0.027, FOG.density * 0.9);
    const keep = shared.uRefl.value; shared.uRefl.value = null; // hedefi aynı anda okuyup yazmayı önle
    renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, reflCam);
    shared.uRefl.value = keep; shared.uSimple.value = 0; shared.uShadowOn.value = s; shared.uReflOn.value = 1; shared.uFogC.value.w = 0;
  }

  let frameNo = 0, flashWas = false, reflStale = true;
  /** Bir kareyi baştan sona çizer. */
  function render() {
    if (contextLost) return;
    renderer.info.reset(); frameNo++;
    camera.updateMatrixWorld();
    const flashOn = shared.uFlashCol.value.r > 0.001;
    // Orta kalitede gölge ve yansıma dönüşümlü yenilenir (biri tek, biri çift karede). İkisi de kendi
    // matrisiyle okunduğundan bir kare eski olmaları görüntüyü kaydırmaz; kare başına yük belirgin düşer.
    const alt = profile.alternate, doShadow = !alt || !(frameNo & 1) || !flashWas, doRefl = !alt || (frameNo & 1) || reflStale; flashWas = flashOn;
    if (shadowRT) {
      shared.uShadowOn.value = flashOn ? 1 : 0;
      if (flashOn && doShadow) {
        flashCam.position.copy(shared.uFlashPos.value); look.copy(flashCam.position).add(shared.uFlashDir.value); flashCam.lookAt(look); flashCam.updateMatrixWorld();
        shared.uFlashMat.value.multiplyMatrices(flashCam.projectionMatrix, flashCam.matrixWorldInverse);
        shared.uShadowMap.value = null; renderer.setRenderTarget(shadowRT); renderer.clear(); renderer.render(shadowScene, flashCam); shared.uShadowMap.value = shadowRT.depthTexture;
      }
    }
    if (reflRT && doRefl) { renderReflection(); reflStale = false; }
    camera.layers.enable(1); camera.layers.enable(2);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);

    const u = passes.final.uniforms; tmpM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.uInvVP.value.copy(tmpM).invert(); u.uCam.value.copy(camera.position);
    passes.vol.uniforms.uDepth.value = rt.depthTexture; blit(passes.vol, volRT);
    passes.blur.uniforms.uTex.value = volRT.texture; passes.blur.uniforms.uPx.value.set(1 / volRT.width, 1 / volRT.height); blit(passes.blur, volRT2);
    let src = rt; const dn = passes.down.uniforms, up = passes.up.uniforms;
    bloom.forEach((b, i) => { dn.uTex.value = src.texture; dn.uPx.value.set((i ? 1 : 1.5) / src.width, (i ? 1 : 1.5) / src.height); dn.uThr.value = i ? 0 : 0.8; blit(passes.down, b); src = b; });
    for (let i = bloom.length - 1; i > 0; i--) { up.uTex.value = bloom[i].texture; up.uPx.value.set(0.75 / bloom[i].width, 0.75 / bloom[i].height); up.uGain.value = 0.85; blit(passes.up, bloom[i - 1]); }
    u.uScene.value = rt.texture; u.uDepth.value = rt.depthTexture; u.uVol.value = volRT2.texture; u.uBloom.value = bloom[0].texture; u.uRes.value.set(rt.width, rt.height);
    u.uHurt.value = post.hurt; u.uLow.value = post.low; u.uFlashBang.value = post.bang; blit(passes.final, null);
  }

  /**
   * Kare süresine göre çözünürlüğü ayarlar. Sürekli zıplamasın diye düşürme ~1 sn, yükseltme ~6 sn kararlılık ister.
   * @param {number} ms Son karenin süresi (milisaniye). @param {number} [target] Hedef kare süresi (30 FPS pil modunda 33,3).
   */
  function adapt(ms, target) {
    if (ms > 250) return; // sekme değişimi gibi duraklamaları yok say
    frameAvg += (ms - frameAvg) * 0.06;
    if (!SS.settings.values.autoScale) return;
    const k = (target || 16.7) / 16.7; if (frameAvg > 20.5 * k) { slowT += ms; fastT = 0; } else if (frameAvg < 17.4 * k) { fastT += ms; slowT = 0; } else { slowT = Math.max(0, slowT - ms); fastT = 0; }
    let next = scale;
    if (slowT > 1100) next = Math.max(profile.minScale, scale - (frameAvg > 30 * k ? 0.15 : 0.07)); else if (fastT > upWait) next = Math.min(profile.maxScale, scale + 0.05);
    if (slowT > 1100 || fastT > upWait) {
      // Yükselttikten hemen sonra yavaşladıysa bir sonraki denemeyi geciktir (salınımı önler).
      if (next < scale) upWait = Math.min(60000, upWait * 1.6);
      slowT = fastT = 0; if (Math.abs(next - scale) > 0.001) { scale = next; resize(cw, ch); }
    }
  }
  let upWait = 6000;

  SS.gfx = {
    init, configure, resize, render, adapt, material, uber, depthOnly, setViewmodelFov, shared, scene, shadowScene, camera, post, FOG,
    /** Ölçüm bilgisi (FPS göstergesi ve testler için). */
    stats: () => ({ fps: 1000 / frameAvg, scale, w: rt && rt.width, h: rt && rt.height, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    get renderer() { return renderer; },
    setScale(s) { scale = s; resize(cw, ch); }
  };
})(window.SS);
