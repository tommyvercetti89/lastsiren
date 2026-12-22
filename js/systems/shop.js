/**
 * shop.js — Sonsuz Gece'de dalga aralarında açılan dükkân.
 * Harcanan puan S.cash'tir; rekor skoru (S.score) alışverişle hiç azalmaz.
 * Yeni ürün eklemek için ITEMS'e bir satır, i18n.js'e 's.<id>' ve 's.<id>.d' metinleri yeterlidir.
 */
(function (SS) {
  'use strict';
  const MAX_CARRY = 3; let partsBought = 0;
  /** price: güncel fiyat, can: şu an işe yarar mı, no: yaramıyorsa düğmede yazan neden, give: ürünü verir (başarısızsa false). */
  const ITEMS = [
    { id: 'ammo', price: () => 500, can: () => SS.weapons.needsAmmo(), no: 'shopFull', give: () => SS.weapons.refill(99) },
    { id: 'med', price: () => 600, can: () => SS.player.medkits < MAX_CARRY, no: 'shopFull', give: () => { SS.player.medkits++; } },
    { id: 'molotov', price: () => 400, can: () => SS.player.molotovs < MAX_CARRY, no: 'shopFull', give: () => { SS.player.molotovs++; } },
    { id: 'part', price: () => 900 + partsBought * 300, can: () => true, no: 'shopFull', give: () => { SS.mods.addPart(1); partsBought++; } },
    { id: 'barricade', price: () => 600, can: () => SS.barricades.canPlace(), no: 'shopNoRoom', give: () => SS.barricades.place() },
    { id: 'barrels', price: () => 500, can: () => SS.weapons.barrels.some((b) => b.dead), no: 'shopNoBarrels', give: () => SS.weapons.restoreBarrels() }
  ];

  /**
   * Ürünü satın alır. Dükkân kapalıysa, puan yetmiyorsa veya ürün işe yaramayacaksa hiçbir şey değişmez.
   * @param {string} id @returns {boolean} alındı mı
   */
  function buy(id) {
    const it = ITEMS.find((q) => q.id === id), S = SS.director.state; if (!it || !SS.director.shopOpen || !it.can()) return false;
    const cost = it.price(); if (S.cash < cost || it.give() === false) return false; S.cash -= cost; SS.hud.items(); SS.hud.ammo(); return true;
  }

  /** Ürün listesini çizer. focus: satın alma sonrası klavye odağının kalacağı düğme. */
  function render(focus) {
    const $ = (id) => document.getElementById(id), S = SS.director.state, el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }; $('shopcash').textContent = SS.t('shopCash', { n: SS.i18n.num(S.cash) });
    $('shoplist').replaceChildren(...ITEMS.map((it) => { const row = document.createElement('div'), can = it.can(), b = el('button', can ? SS.t('shopPrice', { n: SS.i18n.num(it.price()) }) : SS.t(it.no)); b.id = 'buy-' + it.id; b.disabled = !can || S.cash < it.price(); b.setAttribute('aria-label', SS.t('s.' + it.id) + ' — ' + b.textContent); b.onclick = () => { if (buy(it.id)) render(b.id); }; row.append(el('b', SS.t('s.' + it.id)), el('p', SS.t('s.' + it.id + '.d')), b); return row; }));
    if (focus && $(focus)) $(focus).focus();
  }

  SS.shop = { ITEMS, buy, render, /** Yeni oyun: artan fiyatları başa alır. */ reset() { partsBought = 0; } };
})(window.SS);
