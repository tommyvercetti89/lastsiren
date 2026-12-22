/**
 * settings.js — Kullanıcı ayarları ve grafik kalite profilleri.
 * Ayarlar localStorage'da saklanır; okunan her değer tip/aralık denetiminden geçirilir
 * (bozuk veya elle değiştirilmiş kayıt oyunu çökertemez).
 */
(function (SS) {
  'use strict';
  const KEY = 'son-siren-ayarlar-v1';

  /**
   * Kalite profilleri.
   * scale: başlangıç çözünürlük oranı, minScale/maxScale: otomatik ayarın gezebileceği sınırlar,
   * shadow: fener gölge haritası boyutu (0 = kapalı), volSteps: hacimsel sis örnek sayısı,
   * alternate: gölge ile yansımayı dönüşümlü karelerde yenile (kare başına yükü düşürür),
   * refl: su yansıması çözünürlük böleni (0 = kapalı), zombies: aynı anda en çok canlı zombi.
   */
  const QUALITY = {
    low:    { scale: 0.6,  minScale: 0.45, maxScale: 0.8, shadow: 0,    volSteps: 7,  refl: 0, rain: 900,  zombies: 16, tex: 256, ripples: false, aniso: 1 },
    medium: { scale: 0.75, minScale: 0.5,  maxScale: 1.0, shadow: 512,  volSteps: 10, refl: 4, rain: 1800, zombies: 20, tex: 512, ripples: true,  aniso: 2, alternate: true },
    high:   { scale: 1.0,  minScale: 0.6,  maxScale: 1.0, shadow: 1024, volSteps: 18, refl: 2, rain: 3500, zombies: 28, tex: 512, ripples: true,  aniso: 8 }
  };

  const DEFAULTS = { quality: 'auto', sensitivity: 1, volume: 0.8, fov: 75, autoScale: true, showFps: false, saver: false, glow: 0.8, lang: 'en' };

  /** Ham nesneyi güvenli ayarlara dönüştürür. @param {*} raw @returns {object} */
  function sanitize(raw) {
    const s = Object.assign({}, DEFAULTS);
    if (!raw || typeof raw !== 'object') return s;
    const num = (k, lo, hi) => { const v = raw[k] === null || raw[k] === '' ? NaN : Number(raw[k]); if (Number.isFinite(v)) s[k] = SS.U.clamp(v, lo, hi); };
    if (raw.quality === 'auto' || Object.prototype.hasOwnProperty.call(QUALITY, raw.quality)) s.quality = raw.quality;
    num('sensitivity', 0.1, 4); num('volume', 0, 1); num('fov', 60, 100); num('glow', 0, 1);
    if (typeof raw.autoScale === 'boolean') s.autoScale = raw.autoScale;
    if (raw.lang === 'en' || raw.lang === 'tr') s.lang = raw.lang;
    if (typeof raw.saver === 'boolean') s.saver = raw.saver;
    if (typeof raw.showFps === 'boolean') s.showFps = raw.showFps;
    return s;
  }

  /** Kayıtlı ayarları okur; okunamazsa varsayılanlara döner. */
  function load() {
    try { return sanitize(JSON.parse(localStorage.getItem(KEY))); }
    catch (e) { console.warn('[ayarlar] okunamadı, varsayılanlar kullanılıyor', e); return sanitize(null); }
  }

  /** Geçerli ayarları kaydeder (gizli modda localStorage kapalı olabilir; oyun yine çalışır). */
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(SS.settings.values)); }
    catch (e) { console.warn('[ayarlar] kaydedilemedi', e); }
  }

  /** Telefon veya tablet mi? (iPad kendini Mac olarak tanıtır, dokunma noktasından anlaşılır.) */
  const mobile = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  /**
   * Ekran kartı adına bakarak uygun kalite profilini seçer.
   * @param {WebGL2RenderingContext} gl @returns {string} QUALITY anahtarı
   */
  function detectQuality(gl) {
    let name = '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    SS.settings.gpuName = name;
    // Telefonlarda bilgisayar profilleri fazla ağır olabilir: güçlü çiplerde orta, diğerlerinde düşük başlar; çözünürlük zaten kendini ayarlar.
    if (mobile) return /apple|immortalis|xclipse|adreno \(tm\) (6[4-9]\d|[78]\d\d)|mali-g(7[7-9]|[67]1\d)/i.test(name) ? 'medium' : 'low';
    if (/swiftshader|llvmpipe|basic render/i.test(name)) return 'low';
    if (/(rtx|gtx (9|1\d)\d\d|rx \d{3,4}|radeon pro|apple m\d|arc)/i.test(name)) return 'high';
    return 'medium';
  }

  SS.settings = { values: load(), save, sanitize, QUALITY, detectQuality, mobile, gpuName: '', profile: QUALITY.medium, profileKey: 'medium' };
})(window.SS);
