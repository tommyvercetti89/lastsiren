/**
 * progress.js — Oyunlar arasında kalan ilerleme: ayrı rekorlar, başarımlar ve başlangıç ödülleri.
 * Yalnızca bu tarayıcıda (localStorage) saklanır. Okunan her değer denetlenir: bozuk veya elle
 * değiştirilmiş kayıt oyunu çökertemez. Oyunu olay hattından (SS.events) dinler, ona karışmaz.
 */
(function (SS) {
  'use strict';
  const KEY = 'son-siren-ilerleme-v1', OLD = 'son-siren-rekor-v1', MODES = ['campaign', 'endless', 'siege'], DIFFS = ['easy', 'normal', 'hard'], MAX = 1e9;
  /**
   * Başarımlar. bonus: her yeni oyunun başında verilen küçük ödül; goal/count: ilerlemesi sayılanlar.
   * Adı ve açıklaması i18n.js'te 'a.<id>' ve 'a.<id>.d' anahtarlarındadır.
   */
  const AWARDS = [
    { id: 'escape', bonus: { parts: 1 } }, { id: 'hard', bonus: { medkits: 1 } }, { id: 'wave5', bonus: { molotovs: 1 } }, { id: 'wave10', bonus: { parts: 1 } },
    { id: 'heads', bonus: { mags: 2 }, goal: 100, count: () => data.heads }, { id: 'brutes', bonus: { cash: 500 }, goal: 10, count: () => data.brutes }, { id: 'arsenal', bonus: { medkits: 1 } }, { id: 'blast', bonus: { molotovs: 1 } }
  ];

  /** Güvenli tam sayı: geçersiz, negatif veya aşırı büyük değerler 0..MAX aralığına çekilir. */
  const int = (v) => { const n = typeof v === 'number' ? Math.floor(v) : NaN; return Number.isFinite(n) ? SS.U.clamp(n, 0, MAX) : 0; };
  const obj = (v) => (v && typeof v === 'object' ? v : {});
  /** Ham kaydı güvenli ilerleme nesnesine dönüştürür. @param {*} raw @returns {object} */
  function sanitize(raw) {
    raw = obj(raw); const best = obj(raw.best), d = { best: {}, wave: {}, siege: {}, /* wave ve siege: iki dalga modunda temizlenen en yüksek dalga */ heads: int(raw.heads), brutes: int(raw.brutes), done: AWARDS.map((a) => a.id).filter((id) => Array.isArray(raw.done) && raw.done.includes(id)) };
    for (const m of MODES) { d.best[m] = {}; for (const k of DIFFS) d.best[m][k] = int(obj(best[m])[k]); } for (const k of DIFFS) { d.wave[k] = int(obj(raw.wave)[k]); d.siege[k] = int(obj(raw.siege)[k]); } return d;
  }
  function load() { try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { console.warn('[ilerleme] okunamadı, sıfırdan başlanıyor', e); return sanitize(null); } }
  /** İlerlemeyi kaydeder (gizli modda yazılamayabilir; oyun yine çalışır). */
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn('[ilerleme] kaydedilemedi', e); } }
  /** Bu sürümden önceki tek rekor: hangi moda ait olduğu bilinmediği için ayrı gösterilir, silinmez. */
  function oldBest() { try { return int(Number(localStorage.getItem(OLD))); } catch (e) { return 0; } }

  const data = load(); let fresh = [];
  const valid = (mode, diff) => MODES.includes(mode) && DIFFS.includes(diff);
  /** @returns {number} mod + zorluk rekoru (yoksa 0) */
  const best = (mode, diff) => (valid(mode, diff) ? data.best[mode][diff] : 0);
  /** Oyun sonu skorunu işler ve kaydeder. @returns {boolean} yeni rekor mu */
  function submit(mode, diff, score) { const n = int(score), rec = valid(mode, diff) && n > best(mode, diff); if (rec) data.best[mode][diff] = n; save(); return rec; }

  /** Başarımı bir kez verir, kaydeder ve kısa bir yazıyla duyurur. */
  function unlock(id) { if (data.done.includes(id)) return; data.done.push(id); fresh.push(id); save(); SS.hud.toast(SS.t('awardGot', { a: SS.t('a.' + id) })); SS.audio.play('pickup', 0.7, 0.7); }
  /** Kazanılmış başarımların toplam başlangıç ödülü. @returns {{parts,medkits,molotovs,mags,cash}} */
  function bonus() { const b = { parts: 0, medkits: 0, molotovs: 0, mags: 0, cash: 0 }; for (const a of AWARDS) if (data.done.includes(a.id)) for (const k in a.bonus) b[k] += a.bonus[k]; return b; }

  SS.events.on('kill', (z, part) => { if (z.ally) return; /* kurtulan savaşçının vuruşu başarım saymaz */ if (part === 'head' && ++data.heads >= 100) unlock('heads'); if (z.type === 'brute' && ++data.brutes >= 10) unlock('brutes'); });
  SS.events.on('waveclear', (n, diff) => { if (DIFFS.includes(diff)) data.wave[diff] = Math.max(data.wave[diff], int(n)); if (n >= 5) unlock('wave5'); if (n >= 10) unlock('wave10'); save(); });
  SS.events.on('siegeclear', (n, diff) => { if (DIFFS.includes(diff)) data.siege[diff] = Math.max(data.siege[diff], int(n)); save(); });
  SS.events.on('win', () => { unlock('escape'); if (SS.director.state.diffKey === 'hard') unlock('hard'); });
  SS.events.on('blast', (kills) => { if (kills >= 4) unlock('blast'); });
  SS.events.on('weapon', () => { if (SS.weapons.ORDER.every((id) => SS.weapons.inv[id])) unlock('arsenal'); });

  /** Başarım ve rekor ekranını doldurur. @param {HTMLElement} cards @param {HTMLElement} records */
  function render(cards, records) {
    const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }, score = (n) => (n > 0 ? SS.i18n.num(n) : '–');
    cards.replaceChildren(...AWARDS.map((a) => { const row = document.createElement('div'), done = data.done.includes(a.id), state = done ? SS.t('awardDone') : a.goal ? Math.min(a.goal, a.count()) + '/' + a.goal : '–'; row.append(el('b', SS.t('a.' + a.id)), el('p', SS.t('a.' + a.id + '.d') + ' ' + SS.t('awardGives', { r: SS.t('a.' + a.id + '.r') })), el('span', state, done ? 'done' : '')); return row; }));
    const rows = []; for (const m of MODES) for (const k of DIFFS) { const n = best(m, k), top = m === 'endless' ? data.wave[k] : m === 'siege' ? data.siege[k] : 0, w = top ? '  ·  ' + SS.t('waveSub', { n: top }) : ''; rows.push(el('dt', SS.t(m) + ' · ' + SS.t(k)), el('dd', score(n) + w)); }
    const o = oldBest(); if (o) rows.push(el('dt', SS.t('oldBest')), el('dd', score(o))); records.replaceChildren(...rows);
  }

  SS.progress = { AWARDS, sanitize, save, best, submit, bonus, render, /** Yeni oyun: "bu oyunda kazanılanlar" listesini boşaltır. */ begin() { fresh = []; }, get fresh() { return fresh.slice(); } };
})(window.SS);
