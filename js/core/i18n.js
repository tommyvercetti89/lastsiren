/**
 * i18n.js — Dil desteği. Varsayılan dil İngilizcedir; Ayarlar'dan Türkçe seçilebilir.
 * Kullanım: SS.t('anahtar', { ad: değer }) → metin. HTML'de data-i18n="anahtar" yazmak yeterlidir.
 * Yeni dil eklemek için DICT içine aynı anahtarlarla yeni bir sözlük koy ve LANGS'e adını ekle.
 */
(function (SS) {
  'use strict';
  const LANGS = { en: 'English', tr: 'Türkçe' };
  const DICT = {
    en: {
      title: 'LAST SIREN', tag: 'Karaköprü, nine days after the evacuation. The power is out, the gate is shut, and the rain won’t stop.',
      campaign: 'Campaign', campaignSub: 'Restore the power, open the gate, get out', endless: 'Endless Night', endlessSub: 'Hold out against wave after wave',
      settings: 'Settings', controls: 'Controls', difficulty: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard', best: 'Best score: {n}', hint: 'Headphones recommended. Contains blood, violence and flickering lights.',
      paused: 'Paused', resume: 'Resume', restart: 'Restart', quit: 'Main menu', back: 'Back', again: 'Play again', gameView: 'Game view', fullscreen: 'Full screen',
      sLang: 'Language', sQuality: 'Graphics quality', auto: 'Automatic', low: 'Low', medium: 'Medium', high: 'High', sSens: 'Look sensitivity', sFov: 'Field of view', sVol: 'Volume', sGlow: 'Light glow', sAuto: 'Adjust resolution automatically (keeps it smooth)', sFps: 'Show FPS', reloadNow: 'Reload now', activeQ: 'Active quality: {q}', pendingQ: 'The new quality applies after a reload.',
      sSaver: 'Battery saver (30 FPS)', install: 'Install the game', iosInstall: 'To install on iPhone or iPad: Share → Add to Home Screen.', rotate: 'Turn your phone sideways', tLeft: 'Left thumb', tLeftD: 'Move. Push past the ring to sprint.', tRight: 'Right thumb', tRightD: 'Look around. You can also drag while holding fire.',
      kMove: 'Move', kRun: 'Sprint', kCrouch: 'Crouch', kJump: 'Jump', kFire: 'Fire', kAim: 'Aim', kReload: 'Reload', kMelee: 'Melee shove', kWeapon: 'Select weapon', kLast: 'Previous weapon', kUse: 'Pick up / use', kTorch: 'Flashlight', kMolotov: 'Throw molotov', kHeal: 'Use first aid', kMods: 'Weapon attachments', kFull: 'Full screen on / off', kPause: 'Pause', kLeft: 'Left click', kRight: 'Right click', kSpace: 'Space', kDigits: '1–5, wheel',
      firstAid: 'First aid', molotov: 'Molotov', parts: 'Parts',
      errTitle: 'The game could not start', errGl: 'Your browser does not support WebGL 2, or hardware acceleration is turned off. Use an up-to-date Chrome, Edge or Firefox and turn hardware acceleration on in the browser settings.', errAny: 'Something unexpected went wrong. Reload the page and try again. If it keeps happening, lower the graphics quality in the settings.',
      load0: 'Getting ready', load1: 'Soaking the streets', load2: 'Building Karaköprü', load3: 'Waking the dead', load4: 'Oiling the guns', load5: 'Tuning the sirens', load6: 'Ready', fullFail: 'Full screen is not available here', lockFail: 'Could not capture the mouse — click the game once',
      winTitle: 'YOU MADE IT', loseTitle: 'YOU DIED', winSub: 'The north gate closed behind you. The siren is still wailing.', loseWave: 'You held out until wave {n}.', loseSub: 'Karaköprü took one more.',
      stScore: 'Score', stKills: 'Kills', stHeads: 'Headshots', stAcc: 'Accuracy', stTime: 'Time', record: 'new record', pct: '{n}%',
      'w.pistol': 'Owl 9', 'w.smg': 'Hornet', 'w.shotgun': 'Nightmare 12', 'w.rifle': 'Norther-5', 'w.sniper': 'Falcon', 'k.pistol': 'Pistol', 'k.smg': 'SMG', 'k.shotgun': 'Pump shotgun', 'k.rifle': 'Assault rifle', 'k.sniper': 'Sniper rifle',
      noMolotov: 'No molotovs left', outOfAmmo: 'Out of ammo', healCut: 'Healing interrupted', healed: 'You patched yourself up', noMeds: 'No first aid kits left', fullHp: 'Your health is already full',
      'i.ammo': 'Ammo', 'i.med': 'First aid', 'i.molotov': 'Molotov', 'i.fuse': 'Fuse', 'i.part': 'Attachment part', gotAmmo: 'Ammo picked up', gotMed: 'First aid kit  [H] to use', gotMolotov: 'Molotov  [G] to throw', modHint: 'You have an attachment part  [B] to fit it', gotPart: 'Attachment part  [B] to fit it', gotWeapon: '{w} picked up', gotWeaponAmmo: '{w} ammo picked up', takeWeapon: '[E] Take {w}', takeFuse: '[E] Take the fuse',
      endlessGoal: 'Hold out as long as you can', endlessB: 'ENDLESS NIGHT', endlessBSub: 'Weapons are scattered around town', townSub: 'Nine days after the evacuation',
      oFuses: 'Find the fuses  {n}/3', oFusesSub: 'Market storeroom · Police station · Garage', oPower: 'Power up the substation', oPowerSub: 'Take the fuses to the substation in the north-west', oRadio: 'Open the north gate', oRadioSub: 'Reach gate control on the police station radio', oHold: 'Survive  {t}', oHoldSub: 'The gate is opening', oRun: 'RUN!', oRunSub: 'Leave through the north gate', useFuses: '[E] Hold to fit the fuses', useRadio: '[E] Hold to use the radio',
      bHold: 'HOLD ON', bHoldSub: 'Survive until the gate opens', bGate: 'THE GATE IS OPEN', bGateSub: 'Run!', bSiren: 'THE SIREN IS WAILING', bSirenSub: 'They heard you',
      r0: 'Radio: “…if anyone is still alive, listen. The north gate is shut and the town has no power. Get the substation running first…”', r1: 'Radio: “We can see the lights! Go to the police station and use the radio to open the gate. Hurry, that siren woke them all!”', r2: 'Radio: “The gate motors are running. It will take 95 seconds. They’re coming for you — hold on!”',
      powerBack: 'The power is back', gateLinked: 'Gate control connected', fuseN: 'Fuse {n}/3', bruteDown: 'Brute down  +600', bruteNear: 'Heavy footsteps are getting closer…', waveClear: 'Wave {n} cleared', nextWave: 'Next wave: {n}', nextWaveSub: 'Ammo and first aid restocked', wave: 'WAVE {n}', waveBrute: 'A brute is coming', left: 'Remaining: {n}', waveSub: 'Wave {n}',
      'z.sub': 'Substation', 'z.police': 'Police station', 'z.north': 'North street', 'z.market': 'Corner market', 'z.lot': 'Car park', 'z.garage': 'Garage', 'z.park': 'City park', 'z.south': 'South street', 'z.gas': 'Yıldız petrol station', 'z.cross': 'Crossroads',
      mods: 'Weapon attachments', modsSub: 'Each attachment uses one part. You can take a fitted one off and put it back for free.', partsLeft: 'Parts: {n}', fit: 'Fit (1 part)', on: 'On', off: 'Off', noParts: 'Needs a part', close: 'Back to the game',
      'm.suppressor': 'Suppressor', 'm.suppressor.d': 'Far quieter, no muzzle flash. Slightly less damage.', 'm.choke': 'Choke', 'm.choke.d': 'Tighter pellet spread, hits harder at range.', 'm.extmag': 'Extended magazine', 'm.extmag.d': 'Half as many rounds again. Reloads a little slower.', 'm.laser': 'Laser sight', 'm.laser.d': 'Much more accurate when firing from the hip.', 'm.grip': 'Foregrip', 'm.grip.d': 'Much less recoil.'
    },
    tr: {
      title: 'SON SİREN', tag: 'Karaköprü, tahliyeden 9 gün sonra. Elektrik yok, kapı kapalı, yağmur dinmiyor.',
      campaign: 'Senaryo', campaignSub: 'Trafoyu çalıştır, kapıyı aç, kaç', endless: 'Sonsuz Gece', endlessSub: 'Dalga dalga gelen zombilere dayan',
      settings: 'Ayarlar', controls: 'Kontroller', difficulty: 'Zorluk', easy: 'Kolay', normal: 'Normal', hard: 'Zor', best: 'En iyi skor: {n}', hint: 'Kulaklık önerilir. Kan, şiddet ve titreyen ışıklar içerir.',
      paused: 'Duraklatıldı', resume: 'Devam et', restart: 'Baştan başla', quit: 'Ana menü', back: 'Geri', again: 'Tekrar oyna', gameView: 'Oyun görüntüsü', fullscreen: 'Tam ekran',
      sLang: 'Dil', sQuality: 'Grafik kalitesi', auto: 'Otomatik', low: 'Düşük', medium: 'Orta', high: 'Yüksek', sSens: 'Bakış hassasiyeti', sFov: 'Görüş açısı', sVol: 'Ses düzeyi', sGlow: 'Işık parlaması', sAuto: 'Çözünürlüğü otomatik ayarla (akıcılık için)', sFps: 'FPS göster', reloadNow: 'Şimdi yenile', activeQ: 'Etkin kalite: {q}', pendingQ: 'Yeni kalite, sayfa yenilenince uygulanır.',
      sSaver: 'Pil tasarrufu (30 FPS)', install: 'Oyunu kur', iosInstall: 'iPhone veya iPad’e kurmak için: Paylaş → Ana Ekrana Ekle.', rotate: 'Telefonunu yan çevir', tLeft: 'Sol başparmak', tLeftD: 'Hareket. Halkanın dışına itince koşarsın.', tRight: 'Sağ başparmak', tRightD: 'Etrafa bak. Ateşe basılıyken de kaydırabilirsin.',
      kMove: 'Hareket', kRun: 'Koş', kCrouch: 'Eğil', kJump: 'Zıpla', kFire: 'Ateş et', kAim: 'Nişan al', kReload: 'Şarjör değiştir', kMelee: 'Dipçikle it', kWeapon: 'Silah seç', kLast: 'Önceki silah', kUse: 'Al / kullan', kTorch: 'El feneri', kMolotov: 'Molotof fırlat', kHeal: 'İlk yardım kullan', kMods: 'Silah eklentileri', kFull: 'Tam ekran aç / kapat', kPause: 'Duraklat', kLeft: 'Sol tık', kRight: 'Sağ tık', kSpace: 'Boşluk', kDigits: '1–5, tekerlek',
      firstAid: 'İlk yardım', molotov: 'Molotof', parts: 'Parça',
      errTitle: 'Oyun açılamadı', errGl: 'Tarayıcın WebGL 2 desteklemiyor veya donanım hızlandırma kapalı. Güncel Chrome, Edge ya da Firefox kullan ve tarayıcı ayarlarından donanım hızlandırmayı aç.', errAny: 'Beklenmeyen bir sorun oluştu. Sayfayı yenileyip tekrar dene. Sorun sürerse ayarlardan grafik kalitesini düşür.',
      load0: 'Hazırlanıyor', load1: 'Sokaklar ıslanıyor', load2: 'Karaköprü kuruluyor', load3: 'Ölüler uyanıyor', load4: 'Silahlar yağlanıyor', load5: 'Sirenler ayarlanıyor', load6: 'Hazır', fullFail: 'Burada tam ekran açılamıyor', lockFail: 'Fare kilitlenemedi — oyuna bir kez tıkla',
      winTitle: 'KURTULDUN', loseTitle: 'ÖLDÜN', winSub: 'Kuzey kapısı arkandan kapandı. Siren hâlâ çalıyor.', loseWave: '{n}. dalgaya kadar dayandın.', loseSub: 'Karaköprü bir kişiyi daha aldı.',
      stScore: 'Skor', stKills: 'Öldürülen', stHeads: 'Kafadan vuruş', stAcc: 'İsabet', stTime: 'Süre', record: 'yeni rekor', pct: '%{n}',
      'w.pistol': 'Baykuş 9', 'w.smg': 'Eşekarısı', 'w.shotgun': 'Karabasan 12', 'w.rifle': 'Poyraz-5', 'w.sniper': 'Şahin', 'k.pistol': 'Tabanca', 'k.smg': 'Hafif makineli', 'k.shotgun': 'Pompalı', 'k.rifle': 'Piyade tüfeği', 'k.sniper': 'Keskin nişancı',
      noMolotov: 'Molotof kokteylin yok', outOfAmmo: 'Mermi bitti', healCut: 'Tedavi yarıda kesildi', healed: 'Kendini tedavi ettin', noMeds: 'İlk yardım çantan yok', fullHp: 'Canın zaten dolu',
      'i.ammo': 'Cephane', 'i.med': 'İlk yardım', 'i.molotov': 'Molotof', 'i.fuse': 'Sigorta', 'i.part': 'Eklenti parçası', gotAmmo: 'Cephane alındı', gotMed: 'İlk yardım çantası  [H] kullan', gotMolotov: 'Molotof  [G] fırlat', modHint: 'Bir eklenti parçan var  [B] silahına tak', gotPart: 'Eklenti parçası  [B] silahına tak', gotWeapon: '{w} alındı', gotWeaponAmmo: '{w} mermisi alındı', takeWeapon: '[E] {w} al', takeFuse: '[E] Sigortayı al',
      endlessGoal: 'Dayanabildiğin kadar dayan', endlessB: 'SONSUZ GECE', endlessBSub: 'Silahlar kasabaya dağılmış durumda', townSub: 'Tahliyeden 9 gün sonra',
      oFuses: 'Sigortaları bul  {n}/3', oFusesSub: 'Market deposu · Karakol · Oto tamirhane', oPower: 'Trafoyu çalıştır', oPowerSub: 'Sigortaları kuzeybatıdaki trafo sahasına götür', oRadio: 'Kuzey kapısını aç', oRadioSub: 'Karakoldaki telsizden kapı kontrolüne ulaş', oHold: 'Hayatta kal  {t}', oHoldSub: 'Kapı açılıyor', oRun: 'KAÇ!', oRunSub: 'Kuzey kapısından çık', useFuses: '[E] basılı tut — Sigortaları tak', useRadio: '[E] basılı tut — Telsizi kullan',
      bHold: 'DAYAN', bHoldSub: 'Kapı açılana kadar hayatta kal', bGate: 'KAPI AÇIK', bGateSub: 'Koş!', bSiren: 'SİREN ÇALIYOR', bSirenSub: 'Seni duydular',
      r0: 'Telsiz: “…hayatta kalan varsa dinlesin. Kuzey kapısı kapalı, kasabada elektrik yok. Önce trafoyu çalıştır…”', r1: 'Telsiz: “Işıkları görüyoruz! Karakola git, telsizden kapıyı açtır. Çabuk ol, siren hepsini uyandırdı!”', r2: 'Telsiz: “Kapı motorları çalışıyor, 95 saniye sürecek. Üzerine geliyorlar — dayan!”',
      powerBack: 'Elektrik geri geldi', gateLinked: 'Kapı kontrolü bağlandı', fuseN: 'Sigorta {n}/3', bruteDown: 'Dev devrildi  +600', bruteNear: 'Ağır adımlar yaklaşıyor…', waveClear: '{n}. dalga temizlendi', nextWave: 'Sonraki dalga: {n}', nextWaveSub: 'Cephane ve sağlık yenilendi', wave: 'DALGA {n}', waveBrute: 'Bir dev yaklaşıyor', left: 'Kalan: {n}', waveSub: 'Dalga {n}',
      'z.sub': 'Trafo sahası', 'z.police': 'Karakol', 'z.north': 'Kuzey caddesi', 'z.market': 'Köşe Market', 'z.lot': 'Otopark', 'z.garage': 'Oto tamirhane', 'z.park': 'Şehir parkı', 'z.south': 'Güney caddesi', 'z.gas': 'Yıldız Petrol', 'z.cross': 'Kavşak',
      mods: 'Silah eklentileri', modsSub: 'Her eklenti bir parça harcar. Taktığını ücretsiz söküp yeniden takabilirsin.', partsLeft: 'Parça: {n}', fit: 'Tak (1 parça)', on: 'Takılı', off: 'Sökülü', noParts: 'Parça gerekli', close: 'Oyuna dön',
      'm.suppressor': 'Susturucu', 'm.suppressor.d': 'Çok daha sessiz, namlu alevi yok. Hasarı biraz düşürür.', 'm.choke': 'Şok (namlu daraltıcı)', 'm.choke.d': 'Saçmalar daha az dağılır, uzakta daha etkili.', 'm.extmag': 'Uzun şarjör', 'm.extmag.d': 'Yarısı kadar fazla mermi. Doldurması biraz yavaşlar.', 'm.laser': 'Lazer işaretleyici', 'm.laser.d': 'Nişan almadan ateş ederken çok daha isabetli.', 'm.grip': 'Ön kabza', 'm.grip.d': 'Geri tepmeyi belirgin azaltır.'
    }
  };
  const V = SS.settings.values;
  const lang = () => (Object.prototype.hasOwnProperty.call(DICT, V.lang) ? V.lang : 'en');

  /**
   * Anahtarın etkin dildeki metnini döndürür; eksikse İngilizcesine, o da yoksa anahtara düşer.
   * @param {string} key @param {object} [p] {ad} yer tutucularının değerleri. @returns {string}
   */
  function t(key, p) {
    let s = DICT[lang()][key]; if (s === undefined) s = DICT.en[key]; if (s === undefined) { console.warn('[dil] eksik anahtar:', key); return key; }
    return p ? s.replace(/\{(\w+)\}/g, (m, k) => (p[k] === undefined ? m : String(p[k]))) : s;
  }
  /** Sayıyı etkin dilin biçimiyle yazar (1.250 / 1,250). */
  const num = (n) => Number(n).toLocaleString(lang() === 'tr' ? 'tr-TR' : 'en-US');

  /** Sayfadaki data-i18n öğelerini etkin dile çevirir (yalnızca textContent; HTML basılmaz). */
  function apply() {
    document.documentElement.lang = lang(); document.title = t('title');
    for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
    for (const e of document.querySelectorAll('[data-i18n-label]')) e.setAttribute('aria-label', t(e.dataset.i18nLabel));
  }
  /** Dili değiştirir, kaydeder ve 'lang' olayını yayar. Bilinmeyen dil yok sayılır. */
  function set(l) { if (!Object.prototype.hasOwnProperty.call(DICT, l)) return; V.lang = l; SS.settings.save(); apply(); SS.events.emit('lang'); }

  SS.t = t; SS.i18n = { LANGS, DICT, t, num, set, apply, get lang() { return lang(); } }; apply();
})(window.SS);
