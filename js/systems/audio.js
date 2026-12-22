/**
 * audio.js — Bütün sesler matematikle üretilir (hiç ses dosyası yoktur).
 * Silahlar, hırıltılar, yağmur, gök gürültüsü, siren ve gerilime göre değişen müzik.
 */
(function (SS) {
  'use strict';
  const U = SS.U, RATE = 32000, MAX_VOICES = 30, bufs = {}; let ctx = null, master, wet, sfx, rainG, rainF, windG, voices = 0, ready = false, data = null;
  let music = null, intensity = 0, nextBeat = 0, beatNo = 0, roofT = 0;

  // --- Sentez yardımcıları ---
  const noise = () => Math.random() * 2 - 1;
  /** Süre ve örnek fonksiyonundan ses dizisi üretir. */
  function make(dur, fn) { const n = Math.floor(dur * RATE), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = fn(i / RATE, i); return a; }
  /** İkinci derece süzgeç (biquad). type: lp|hp|bp */
  function filt(type, f, q) { const w = 2 * Math.PI * Math.min(f, RATE * 0.45) / RATE, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; let b0, b1, b2; if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else { b0 = al; b1 = 0; b2 = -al; } const a1 = -2 * c, a2 = 1 - al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (x) => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; }
  /** Tepe değerini eşitler, sonunu yumuşakça söndürür. */
  function norm(a, peak) { let m = 1e-6; for (const v of a) m = Math.max(m, Math.abs(v)); const k = peak / m, n = a.length, f = Math.min(n, 400); for (let i = 0; i < n; i++) a[i] *= k * (i > n - f ? (n - i) / f : 1); return a; }

  /** Silah sesi: çatırtı + gövde + göğüste hissedilen vuruş + uzayan kuyruk. */
  function gun(o) { const hp = filt('hp', o.crack, 0.7), lp = filt('lp', o.body, 0.8), tl = filt('lp', o.tail, 0.6), mech = filt('bp', 3400, 4); let ph = 0; return norm(make(o.dur, (t) => { ph += (o.f1 + (o.f0 - o.f1) * Math.exp(-t * 34)) / RATE * 6.283; const n = noise(), v = hp(n) * Math.exp(-t * o.cd) * 1.5 + lp(n) * Math.exp(-t * o.bd) * 2.4 + Math.sin(ph) * Math.exp(-t * o.td) * o.thump + tl(noise()) * Math.exp(-t * o.tail2) * o.tg + mech(noise()) * Math.exp(-Math.abs(t - 0.055) * 160) * 0.5; return Math.tanh(v * o.drive); }), 0.95); }
  /** Zombi gırtlağı: pürüzlü ses teli darbeleri + formantlar + nefes. */
  function throat(o) { const f1 = filt('bp', o.f[0], 4), f2 = filt('bp', o.f[1], 6), f3 = filt('bp', o.f[2], 7), br = filt('bp', 1500, 0.7), seed = Math.random() * 100; let ph = 0; return norm(make(o.dur, (t) => { const k = t / o.dur, p = o.p0 + (o.p1 - o.p0) * k + (U.noise3(t * 9, seed, 0) - 0.5) * o.p0 * 0.5, env = Math.sin(Math.PI * Math.pow(k, o.att || 0.6)) * (0.65 + 0.5 * U.noise3(t * 14, 3, seed)); ph += p / RATE; const s = (ph % 1) * 2 - 1, rough = 1 - o.rough * (0.5 + 0.5 * Math.sin(t * 6.283 * o.rf + Math.sin(t * 40))), src = s * rough + noise() * o.noise; return Math.tanh((f1(src) * 3 + f2(src) * 2.2 + f3(src) * 1.4 + br(noise()) * o.noise * 0.6) * 2.4) * env; }), 0.85); }
  /**
   * Uzaktan gelen sohbet: heceler hâlinde konuşan ama sözleri seçilmeyen birkaç kişi.
   * @param {number} dur süre (sn) @param {number[][]} who her kişi için [ses perdesi Hz, gırtlak ölçeği]
   */
  function talk(dur, who) {
    const n = Math.floor(dur * RATE), out = new Float32Array(n), VOWEL = [[730, 1150], [530, 1750], [310, 2100], [560, 900], [340, 820], [480, 1400]];
    who.forEach(([f0, size], w) => {
      let t = w * 1.3 + Math.random(), ph = 0; while (t < dur) { // cümle: 4-11 hece, sonra dinleme arası
        const count = U.rand(4, 11.9) | 0, lilt = U.rand(1.02, 1.16), loud = U.rand(0.6, 1), ask = Math.random() < 0.3; for (let k = 0; k < count && t < dur; k++) {
          const len = U.rand(0.13, 0.25), v = VOWEL[(Math.random() * VOWEL.length) | 0], a = filt('bp', v[0] * size, 5), b = filt('bp', v[1] * size, 7), breath = filt('bp', 2600, 0.8), at = Math.floor(t * RATE), m = Math.floor(len * RATE), q = k / count, p = f0 * lilt * (1.06 - 0.2 * q + (ask && k === count - 1 ? 0.3 : 0)) * U.rand(0.95, 1.06), cons = Math.random() < 0.55 ? 0.35 : 0.08;
          for (let i = 0; i < m && at + i < n; i++) { const x = i / m; ph += p * (1 + 0.03 * Math.sin(x * 3)) / RATE; const s = Math.pow(1 - (ph % 1), 2) * 2 - 0.66, e = Math.pow(Math.sin(Math.PI * Math.min(1, x * 0.94 + 0.03)), 0.7); out[at + i] += ((a(s) * 2.4 + b(s) * 1.1) * e + breath(noise()) * cons * Math.exp(-x * 14)) * loud; }
          t += len * U.rand(0.9, 1.12); } t += U.rand(0.7, 2.6); }
    }); return norm(out, 0.7);
  }
  /** Kısa vurma/tıkırtı sesi. */
  function knock(f, q, d, dur, extra) { const b = filt('bp', f, q), b2 = filt('bp', f * 2.7, q); return norm(make(dur, (t) => (b(noise()) + b2(noise()) * 0.5) * Math.exp(-t * d) + (extra ? extra(t) : 0)), 0.8); }
  /** İki mekanik tıkın birleşimi (şarjör, sürgü). */
  function clicks(times, f, d) { const fs = times.map((_, i) => filt('bp', f * (1 + i * 0.35), 5)), dur = times[times.length - 1] + 0.12; return norm(make(dur, (t) => { let v = 0; times.forEach((q, i) => { const n = fs[i](noise()); if (t > q) v += n * Math.exp(-(t - q) * d); }); return v; }), 0.7); }

  /** Tüm sesleri yükleme sırasında üretir (AudioContext gerekmez). */
  async function build(progress) {
    const d = {};
    d.pistol = [gun({ dur: 0.7, crack: 1900, cd: 85, body: 1500, bd: 30, tail: 600, tail2: 7, tg: 0.9, f0: 190, f1: 55, td: 24, thump: 0.9, drive: 1.5 })]; d.smg = [gun({ dur: 0.5, crack: 2300, cd: 100, body: 1700, bd: 38, tail: 700, tail2: 9, tg: 0.7, f0: 170, f1: 60, td: 32, thump: 0.8, drive: 1.5 })];
    d.rifle = [gun({ dur: 0.85, crack: 1500, cd: 70, body: 1250, bd: 24, tail: 480, tail2: 5.5, tg: 1.3, f0: 160, f1: 46, td: 19, thump: 1.2, drive: 1.9 })]; d.shotgun = [gun({ dur: 1.1, crack: 900, cd: 45, body: 850, bd: 15, tail: 380, tail2: 4.4, tg: 1.7, f0: 125, f1: 36, td: 12, thump: 1.7, drive: 2.1 })]; d.sniper = [gun({ dur: 1.7, crack: 1300, cd: 48, body: 1000, bd: 13, tail: 420, tail2: 2.6, tg: 1.7, f0: 140, f1: 34, td: 10, thump: 1.6, drive: 2.3 })]; d.mgun = [0, 1].map(() => gun({ dur: 0.75, crack: 1300, cd: 62, body: 980, bd: 21, tail: 430, tail2: 6.5, tg: 1.2, f0: 135, f1: 40, td: 17, thump: 1.5, drive: 2.2 })); d.hiss = [(() => { const a = filt('hp', 3200, 0.7), b = filt('bp', 5200, 0.8); return norm(make(1.9, (t) => (a(noise()) * 0.6 + b(noise())) * Math.min(1, t * 14) * Math.exp(-t * 1.9) * (0.75 + 0.25 * U.noise3(t * 30, 3, 8))), 0.55); })()]; await progress(0.25);
    d.growl = [0, 1, 2, 3].map((i) => throat({ dur: 1.1 + i * 0.25, p0: 68 + i * 9, p1: 52 + i * 5, f: [420 + i * 60, 980 + i * 70, 2300], rough: 0.75, rf: 24 + i * 3, noise: 0.35 })); d.attack = [0, 1].map((i) => throat({ dur: 0.62, p0: 120 + i * 30, p1: 85, f: [620, 1250, 2600], rough: 0.7, rf: 38, noise: 0.5, att: 0.35 })); d.scream = [0, 1].map((i) => throat({ dur: 1.35, p0: 330 + i * 60, p1: 240, f: [880, 1650, 3100], rough: 0.55, rf: 52, noise: 0.75, att: 0.4 })); await progress(0.5);
    d.death = [0, 1].map((i) => throat({ dur: 0.95, p0: 125 - i * 25, p1: 42, f: [520, 1050, 2300], rough: 0.7, rf: 22, noise: 0.5, att: 0.3 })); d.roar = [throat({ dur: 2.1, p0: 92, p1: 58, f: [380, 860, 1900], rough: 0.6, rf: 19, noise: 0.6, att: 0.45 })]; d.hurt = [throat({ dur: 0.32, p0: 150, p1: 105, f: [560, 1150, 2500], rough: 0.2, rf: 30, noise: 0.35, att: 0.3 })];
    d.muffled = [0, 1].map(() => gun({ dur: 0.38, crack: 2700, cd: 120, body: 850, bd: 52, tail: 460, tail2: 17, tg: 0.4, f0: 150, f1: 62, td: 46, thump: 0.6, drive: 1.0 })); d.wail = [0, 1].map((i) => throat({ dur: 1.9 + i * 0.5, p0: 500 + i * 90, p1: 290, f: [930, 1650, 3000], rough: 0.25, rf: 29, noise: 0.42, att: 0.32 }));
    const thump = (f, dd) => (t) => Math.sin(t * 6.283 * f * (1 + Math.exp(-t * 40))) * Math.exp(-t * dd) * 1.2; d.hit = [0, 1].map(() => knock(700, 1, 45, 0.18, thump(95, 32))); d.gore = [knock(500, 0.8, 14, 0.45, (t) => (Math.random() < 0.02 ? noise() : 0) * Math.exp(-t * 8) + thump(70, 16)(t))]; d.step = [0, 1, 2].map(() => knock(420, 0.9, 42, 0.16, thump(75, 45))); d.stepwet = [0, 1, 2].map(() => { const s = filt('bp', 2600, 0.8); return norm(make(0.24, (t) => s(noise()) * (Math.exp(-t * 26) * 0.8 + Math.exp(-Math.abs(t - 0.07) * 50) * 0.5) + thump(70, 45)(t) * 0.7), 0.7); });
    d.zstep = [knock(330, 0.8, 34, 0.18)]; d.stomp = [knock(170, 0.8, 16, 0.4, thump(48, 12))]; d.dry = [clicks([0], 3600, 130)]; d.click = [clicks([0, 0.03], 2600, 160)]; d.magout = [clicks([0, 0.09], 1500, 60)]; d.magin = [clicks([0, 0.05], 1100, 48)]; d.bolt = [clicks([0, 0.12], 2100, 55)]; d.pump = [clicks([0, 0.17], 1250, 38)]; d.shell = [clicks([0, 0.045], 1700, 65)]; d.casing = [norm(make(0.4, (t) => (Math.sin(t * 6.283 * 4300) + Math.sin(t * 6.283 * 6150) * 0.6) * (Math.exp(-t * 32) + (t > 0.13 ? Math.exp(-(t - 0.13) * 42) * 0.5 : 0))), 0.5)];
    d.ricochet = [norm(make(0.5, (t) => Math.sin(6.283 * (2900 * t - 2100 * t * t)) * Math.exp(-t * 9) * 0.5 + noise() * Math.exp(-t * 80)), 0.6)]; d.thud = [knock(900, 0.8, 50, 0.14)]; d.swing = [(() => { const b = filt('bp', 900, 1.2); return norm(make(0.35, (t) => b(noise()) * Math.sin(Math.min(1, t / 0.3) * Math.PI)), 0.6); })()]; d.cloth = [(() => { const b = filt('bp', 2200, 0.7); return norm(make(0.3, (t) => b(noise()) * Math.sin(Math.min(1, t / 0.28) * Math.PI) * U.noise3(t * 40, 1, 1)), 0.4); })()]; d.pickup = [norm(make(0.28, (t) => (Math.sin(6.283 * 520 * t) + Math.sin(6.283 * 784 * t) * (t > 0.07 ? 1 : 0)) * Math.exp(-t * 13)), 0.4)]; d.heart = [norm(make(0.5, (t) => thump(52, 20)(t) + (t > 0.19 ? thump(46, 24)(t - 0.19) * 0.7 : 0)), 0.8)]; await progress(0.7);
    d.explosion = [(() => { const a = filt('lp', 420, 0.7), b = filt('lp', 1600, 0.7); return norm(make(2.6, (t) => Math.tanh((a(noise()) * Math.exp(-t * 2.2) * 5 + b(noise()) * Math.exp(-t * 11) * 2.5 + thump(34, 3.4)(t) * 1.4) * 1.6)), 1); })()]; d.glass = [norm(make(0.7, (t) => { let v = 0; for (const [f, q] of [[3100, 0], [4400, 0.05], [5700, 0.11], [3800, 0.19]]) if (t > q) v += Math.sin(6.283 * f * t) * Math.exp(-(t - q) * 26); return v + noise() * Math.exp(-t * 45); }), 0.7)]; d.whoosh = [(() => { const a = filt('lp', 700, 0.8); return norm(make(1.2, (t) => a(noise()) * Math.min(1, t * 9) * Math.exp(-t * 3)), 0.8); })()];
    d.thunder = [0, 1].map((k) => { const a = filt('lp', 150 + k * 60, 0.6), b = filt('lp', 700, 0.6), s = Math.random() * 50; return norm(make(5.2, (t) => (a(noise()) * 4 * (0.3 + U.noise3(t * 3.2, s, 1)) + b(noise()) * Math.exp(-t * 5) * 1.2) * Math.min(1, t * 5) * Math.exp(-t * 0.75)), 0.95); });
    d.siren = [(() => { let ph = 0; const l = filt('lp', 1500, 0.8); return norm(make(9, (t) => { const f = 190 + 300 * Math.pow(0.5 - 0.5 * Math.cos(t / 9 * 6.283 * 1), 0.6); ph += f / RATE; const s = (ph % 1) < 0.5 ? 1 : -1; return l(s * 0.6 + Math.sin(ph * 6.283) * 0.6) * Math.min(1, t) * Math.min(1, 9 - t); }), 0.8); })()]; d.power = [norm(make(2.4, (t) => (Math.sin(6.283 * 50 * t) + Math.sin(6.283 * 100 * t) * 0.8 + Math.sin(6.283 * 150 * t) * 0.4) * Math.min(1, t * 1.4) * Math.exp(-t * 0.7) + (Math.random() < 0.004 ? noise() * 2 : 0)), 0.8)]; d.radio = [(() => { const b = filt('bp', 1700, 1.5); return norm(make(2.2, (t) => b(noise()) * (0.4 + 0.6 * (U.noise3(t * 11, 2, 2) > 0.45 ? 1 : 0.2)) + (t < 0.18 || t > 2.02 ? Math.sin(6.283 * 1250 * t) * 0.35 : 0)), 0.6); })()]; d.drum = [norm(make(0.9, (t) => thump(44, 6)(t) + noise() * Math.exp(-t * 60) * 0.3), 0.9)]; d.sting = [(() => { const b = filt('lp', 1900, 0.8); return norm(make(2.6, (t) => { let v = 0; for (const f of [98, 103.8, 146.8, 155.6]) v += ((t * f) % 1) * 2 - 1; return b(v) * Math.min(1, t * 25) * Math.exp(-t * 1.4); }), 0.8); })()]; await progress(0.88);
    const babble = [talk(13, [[118, 1], [205, 1.14], [104, 0.97]]), talk(11, [[196, 1.12], [268, 1.32], [128, 1]])]; await progress(0.94);
    // Kesintisiz döngüler (baş-son çapraz geçişli)
    const loop = (dur, fn) => { const a = make(dur + 0.5, fn), n = Math.floor(dur * RATE), f = a.length - n, o = a.slice(0, n); for (let i = 0; i < f; i++) { const k = i / f; o[i] = a[i] * k + a[n + i] * (1 - k); } return norm(o, 0.7); };
    { const h = filt('hp', 900, 0.6), l = filt('lp', 7000, 0.6), dr = filt('bp', 2600, 1.6); d.rain = [loop(4, () => l(h(noise())) * 0.35 + dr(Math.random() < 0.004 ? noise() * 9 : 0))]; const w1 = filt('bp', 330, 1.6), w2 = filt('bp', 620, 2.4); d.wind = [loop(7, (t) => w1(noise()) * (0.4 + U.noise3(t * 0.9, 7, 1)) + w2(noise()) * U.noise3(t * 0.7, 4, 9) * 0.7)];
      // Ocak: alçak uğultu + düzensiz çıtırtılar
      const roar = filt('lp', 260, 0.7), hiss = filt('bp', 1500, 0.6), snap = filt('bp', 2300, 1.1); let pop = 0; d.crackle = [loop(9, (t) => { if (Math.random() < 0.00022) pop = 0.35 + Math.random() * Math.random() * 1.6; pop *= 0.9965; return roar(noise()) * (0.8 + U.noise3(t * 2.3, 6, 2) * 0.9) + hiss(noise()) * 0.05 + snap(noise()) * pop * 1.5; })]; d.murmur = [loop(12.5, (t, i) => babble[0][i])]; d.murmur2 = [loop(10.5, (t, i) => babble[1][i])]; } data = d; await progress(1);
  }

  /** Ses motorunu başlatır (tarayıcı kuralı gereği kullanıcı tıklamasıyla çağrılmalı). */
  function start() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); /* iPhone'da telefon görüşmesi sonrası durum 'interrupted' olur */ return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !data) return;
    try {
      ctx = new AC(); master = ctx.createGain(); setVolume(SS.settings.values.volume); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18; master.connect(comp); comp.connect(ctx.destination); sfx = ctx.createGain(); sfx.connect(master);
      for (const k in data) bufs[k] = data[k].map((a) => { const b = ctx.createBuffer(1, a.length, RATE); b.copyToChannel(a, 0); return b; }); data = null;
      // Yankı: sokakların boşluğunu hissettiren üretilmiş uzam
      const n = Math.floor(ctx.sampleRate * 2.1), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += (noise() - lp) * (0.55 - t * 0.45); a[i] = lp * Math.pow(1 - t, 2.6) * (i < 900 ? i / 900 : 1); } } const conv = ctx.createConvolver(); conv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.42; wet.connect(conv); conv.connect(master);
      const loop = (name, g, f) => { const s = ctx.createBufferSource(), gn = ctx.createGain(), fl = ctx.createBiquadFilter(); s.buffer = bufs[name][0]; s.loop = true; gn.gain.value = g; fl.type = 'lowpass'; fl.frequency.value = f; s.connect(fl); fl.connect(gn); gn.connect(master); s.start(); return { gn, fl }; }; const r = loop('rain', 0.20, 9000), w = loop('wind', 0.16, 1200); rainG = r.gn; rainF = r.fl; windG = w.gn;
      // Müzik: birbirine sürtünen alçak tonlar; süzgeç gerilimle açılır
      const mg = ctx.createGain(), mf = ctx.createBiquadFilter(); mg.gain.value = 0; mf.type = 'lowpass'; mf.frequency.value = 160; mf.Q.value = 2; mf.connect(mg); mg.connect(master); mg.connect(wet); for (const [f, g] of [[36.7, 0.5], [36.95, 0.5], [55, 0.28], [58.3, 0.16], [73.6, 0.14]]) { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; q.gain.value = g; o.connect(q); q.connect(mf); o.start(); } music = { mg, mf }; ready = true;
    } catch (e) { console.error('[ses] başlatılamadı, oyun sessiz devam edecek', e); ready = false; }
  }

  /** Bir sesi çalar. pan: -1..1, cut: alçak geçiren süzgeç (Hz). */
  function fireVoice(name, vol, rate, pan, cut, send) {
    if (!ready || voices >= MAX_VOICES || vol < 0.004) return; const list = bufs[name]; if (!list) { console.warn('[ses] bilinmeyen ses:', name); return; }
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = U.pick(list); s.playbackRate.value = rate || 1; g.gain.value = vol; let n = s; if (cut && cut < 9000) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; n.connect(f); n = f; } n.connect(g); let o = g; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; } o.connect(sfx); if (send) { const q = ctx.createGain(); q.gain.value = send; o.connect(q); q.connect(wet); } voices++; s.onended = () => { voices--; o.disconnect(); }; s.start();
  }
  const SEND = { pistol: 0.35, smg: 0.3, rifle: 0.45, shotgun: 0.5, sniper: 0.7, mgun: 0.4, explosion: 0.7, scream: 0.6, roar: 0.6, growl: 0.35, siren: 0.7, thunder: 0.4, death: 0.3 };
  /** Oyuncunun kendi sesi (konumsuz). */
  const play = (name, vol, rate) => fireVoice(name, vol, rate, 0, 0, SEND[name] || 0.06);
  /** Dünyadaki bir noktadan gelen ses: uzaklık, yön ve boğukluk hesaplanır. */
  function at(name, pos, vol, rate) { if (!ready) return; const c = SS.gfx.camera.position, dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz); if (d > 60) return; const y = SS.player.yaw, side = (dx * Math.cos(y) - dz * Math.sin(y)) / (d || 1), g = (vol || 1) / (1 + Math.pow(d / 5, 1.5)); fireVoice(name, g, rate, U.clamp(side * Math.min(1, d / 2) * 0.8, -1, 1), 11000 / (1 + d * 0.09), (SEND[name] || 0.12) * Math.min(1.5, 0.6 + d / 20)); }

  /** Kasabanın ötesinden gelen boğuk, yankılı ses (uzak çığlıklar): kaynak çok uzakta olduğu için yalnızca yön taşır. */
  const far = (name, vol, rate) => fireVoice(name, vol, rate, U.rand(-0.85, 0.85), U.rand(750, 1300), 2.2);

  // --- Yerinden duyulan döngüler (ateş, konuşma): alan.sounds listesindeki her kaynak için bir ses zinciri ---
  const places = new Map(); let placeT = 0;
  /** Etkin alanın kaynaklarını uzaklık ve yöne göre ayarlar; ilk duyulduğunda kurar. */
  function placed(now) {
    const c = SS.gfx.camera.position, yaw = SS.player.yaw; for (const s of SS.map.sounds) {
      let n = places.get(s); if (!n) { if (!bufs[s.name]) continue; const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, r = ctx.createGain(); src.buffer = bufs[s.name][0]; src.loop = true; f.type = 'lowpass'; g.gain.value = 0; r.gain.value = 0.5; src.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(sfx); p.connect(r); } else { g.connect(sfx); g.connect(r); } r.connect(wet); src.start(0, Math.random() * 5); n = { src, f, g, p, r }; places.set(s, n); }
      const dx = s.x - c.x, dy = s.y - c.y, dz = s.z - c.z, d = Math.hypot(dx, dy, dz), side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / (d || 1); n.g.gain.setTargetAtTime(s.gain() / (1 + Math.pow(d / s.ref, 1.6)), now, 0.25); n.f.frequency.setTargetAtTime(9000 / (1 + d * 0.22), now, 0.25); if (n.p) n.p.pan.setTargetAtTime(U.clamp(side * Math.min(1, d / 3) * 0.7, -1, 1), now, 0.12);
    }
  }
  /** Alan değişince eskisinin sesleri susar ve düğümleri bırakılır. */
  SS.events.on('area', () => { for (const [s, n] of places) { if (SS.map.sounds.includes(s)) continue; try { n.src.stop(); } catch (e) { console.warn('[ses] döngü durdurulamadı:', e.message); } n.src.disconnect(); n.g.disconnect(); if (n.p) n.p.disconnect(); n.r.disconnect(); places.delete(s); } });

  /** Ortam sesi ve müziği günceller. level: 0..1 gerilim. */
  function update(dt, level) {
    if (!ready) return; intensity = U.damp(intensity, level, level > intensity ? 1.2 : 0.25, dt); const now = ctx.currentTime; roofT -= dt; placeT -= dt; if (placeT <= 0) { placeT = 0.1; placed(now); }
    if (roofT <= 0) { roofT = 0.3; const p = SS.gfx.camera.position, in2 = SS.map.shelter ? SS.map.shelter(p) : SS.physics.raycast(p.x, p.y + 0.3, p.z, 0, 1, 0, 25) ? 1 : 0 /* 0 açık hava, 1 tamamen kapalı; sığınağın kapısında arada kalır */; rainF.frequency.setTargetAtTime(9000 * Math.pow(650 / 9000, in2), now, 0.25); rainG.gain.setTargetAtTime(U.lerp(0.20, SS.map.shelter ? 0.15 : 0.26, in2), now, 0.25); windG.gain.setTargetAtTime(U.lerp(0.16, 0.05, in2), now, 0.4); music.mg.gain.setTargetAtTime(0.05 + intensity * 0.11, now, 0.5); music.mf.frequency.setTargetAtTime(110 + intensity * intensity * 620, now, 0.5); }
    if (intensity > 0.35 && now > nextBeat) { const st = 60 / (84 + intensity * 50) / 2; nextBeat = Math.max(now, nextBeat) + st; const pat = [1, 0, 0, 0.6, 0, 0.5, 0.9, 0][beatNo++ % 8]; if (pat) fireVoice('drum', pat * (intensity - 0.2) * 0.5, 1 + (beatNo % 3) * 0.05, 0, 0, 0.3); }
  }
  /** Ana ses düzeyi (0..1). */
  function setVolume(v) { if (master) master.gain.value = v * v * 1.1; }

  SS.audio = { build, start, play, at, far, update, setVolume, suspend() { if (ctx) ctx.suspend(); }, resume() { if (ctx) ctx.resume(); } };
})(window.SS);
