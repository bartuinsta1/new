/* Reelkeep sesleri. Oyun bu dosyayi dort yerden cagirir:
   kur(ctx, cikis)  ses acilinca      olay(e, oyun)  her oyun olayinda
   cal(ad)          ses calinirken -> true: biz caldik, eski bip calmasin
   tick(hal, perde) her karede     -> true: muzik bizde, eski muzik sussun
   Dosyalar yuklenemezse false doner ve oyun kendi eski seslerini calar. */
(() => {
  const YOL = 'ses/', PAY = 0.2;
  // dongulerin saniyesi (mp3 bas/son payi haric)
  const DONGU = { cark_doner_dongu: 2, ev_yaniyor_dongu: 4, kalp_atisi_dongu: 1.1, ortam_gece_dongu: 24, ortam_gunduz_dongu: 24, yuruyus_dongu: 2.4, zar_sallanir_dongu: 1, muzik_baskan: 56.16, muzik_carkin_efendisi: 63, muzik_gece_1: 62, muzik_gece_2: 63.18, muzik_gece_3: 62.37, muzik_gunduz: 58.52, muzik_menu: 67.2, muzik_pazar: 40 };
  const ILK = ['arayuz_tikla', 'arayuz_olmaz', 'arayuz_panel_ac', 'cark_kol', 'cark_doner_dongu', 'cark_durur_1', 'cark_durur_2', 'cark_durur_3', 'cark_sembol_patlar', 'cark_zincir_1', 'cark_kil_payi', 'cark_durtme', 'asker_katildi', 'asker_yerlesti', 'altin_kazan', 'zar_atilir'];
  const SONRA = ['cark_zincir_2', 'cark_zincir_3', 'cark_zincir_4', 'cark_zincir_5', 'cark_kazanc_kucuk', 'cark_kazanc_buyuk', 'cark_lanet', 'cark_hazine', 'asker_birlesti', 'asker_emdirildi', 'asker_kaynasti', 'asker_satildi', 'altin_harca', 'altin_yagmuru', 'kumar_kazan', 'kumar_kaybet', 'zar_sallanir_dongu', 'gece_borusu', 'kilic_1', 'kilic_2', 'kilic_3', 'kalkan_1', 'kalkan_2', 'mizrak', 'yay_1', 'yay_2', 'ok_saplanir', 'mancinik_atar', 'mancinik_vurur', 'buyu', 'sifa', 'zehir', 'dusman_olur_1', 'dusman_olur_2', 'dusman_olur_3', 'asker_olur', 'kapi_darbe_1', 'kapi_darbe_2', 'kapi_kirildi', 'kral_yaralandi', 'kalp_atisi_dongu', 'yuruyus_dongu', 'kurt_ulumasi', 'ferman_okunur', 'ferman_kaynar_yag', 'ferman_seferberlik', 'safak', 'sandik_acilir', 'rolik_siradan', 'rolik_efsane', 'demirci', 'kor_kazan', 'bina_kuruldu', 'ev_yaniyor_dongu', 'ev_onarildi', 'vergi', 'pazar_acilir', 'tac_devri', 'efendi_fisildar', 'zincir_kirildi', 'baskan_yagmaci_baron', 'baskan_veba_anasi', 'baskan_kara_sovalye', 'baskan_carkin_efendisi', 'baskan_devrildi', 'muzik_zafer', 'muzik_yenilgi'];
  const BASKAN = { baron: 'baskan_yagmaci_baron', siege_master: 'baskan_yagmaci_baron', plague_mother: 'baskan_veba_anasi', rat_king: 'baskan_veba_anasi', black_knight: 'baskan_kara_sovalye', raven_queen: 'baskan_kara_sovalye', reel_lord: 'baskan_carkin_efendisi' };

  let ctx, efekt, muzik, G = null, son = {}, tampon = {}, yuk = {}, bozuk = {}, acik = {}, calan = null, istenen = '';
  let son_ = null, zincir = 0, zincirT = 0, durak = 0, baskan = '', bitti = 0, devir = false, uluduGece = -1, pazarGun = -1, sonCal = 0, kisik = 1;
  const simdi = () => ctx.currentTime, sec = a => a[Math.random() * a.length | 0];
  const dene = f => { try { return f(); } catch { return undefined; } };
  const hazir = ad => !!tampon[ad];

  function yukle(ad) {
    if (yuk[ad]) return yuk[ad];
    if (bozuk[ad] && performance.now() - bozuk[ad] < 15000) return Promise.resolve(); // olmayani her karede isteme
    return yuk[ad] = fetch(YOL + ad + '.mp3').then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); })
      .then(b => ctx.decodeAudioData(b)).then(b => { tampon[ad] = b; delete bozuk[ad]; })
      .catch(() => { bozuk[ad] = performance.now(); delete yuk[ad]; });
  }
  async function sirayla(l) { for (let i = 0; i < l.length; i += 6) await Promise.all(l.slice(i, i + 6).map(yukle)); }

  function kaynak(ad, ses, hedef, gec = 0, hiz = 1) {
    const k = ctx.createBufferSource(), g = ctx.createGain(), d = DONGU[ad];
    k.buffer = tampon[ad]; k.playbackRate.value = hiz; g.gain.value = ses; k.connect(g).connect(hedef);
    if (d) { k.loop = true; k.loopStart = PAY; k.loopEnd = PAY + d; k.start(simdi() + gec, PAY); } else k.start(simdi() + gec);
    return { k, g };
  }
  // bir efekt cal; ara: ayni sesin en az araligi (sn)
  function vur(ad, ses = 1, ara = 0.05, gec = 0, oynak = 0.04) {
    if (!hazir(ad)) { yukle(ad); return false; }
    const t = simdi();
    if (t - (son[ad] ?? -9) < ara) return true;
    son[ad] = t; sonCal = t;
    kaynak(ad, ses, efekt, gec, 1 + (Math.random() * 2 - 1) * oynak);
    return true;
  }
  // surekli sesler: ac/kapa, yumusak gecis
  function surekli(ad, ses, gecis = 0.4) {
    const a = acik[ad];
    if (ses > 0) {
      if (!hazir(ad)) { yukle(ad); return; }
      if (!a) { const n = acik[ad] = kaynak(ad, 0, efekt); n.ses = ses; n.g.gain.setTargetAtTime(ses, simdi(), gecis / 3); }
      else if (Math.abs(a.ses - ses) > 0.02) { a.ses = ses; a.g.gain.setTargetAtTime(ses, simdi(), gecis / 3); }
    } else if (a) { delete acik[ad]; a.g.gain.setTargetAtTime(0, simdi(), gecis / 3); a.k.stop(simdi() + gecis * 2); }
  }
  function sureli(ad, ses, sn) { surekli(ad, ses, 0.15); clearTimeout(son['z_' + ad]); son['z_' + ad] = setTimeout(() => surekli(ad, 0, 0.2), sn * 1000); }

  function muzikCal(ad) {
    istenen = ad;
    if (calan && calan.ad === ad) return;
    if (ad && !hazir(ad)) { yukle(ad); return; }
    const t = simdi();
    if (calan) { calan.g.gain.cancelScheduledValues(t); calan.g.gain.setTargetAtTime(0, t, 0.5); calan.k.stop(t + 3); const e = calan.ad; calan = null;
      // eski parcayi bellekten at (menu ve gunduz kalir)
      if (DONGU[e] && !/menu|gunduz/.test(e)) setTimeout(() => { if (!calan || calan.ad !== e) { delete tampon[e]; delete yuk[e]; } }, 4000); }
    if (!ad) return;
    calan = kaynak(ad, 0.0001, muzik); calan.ad = ad; calan.g.gain.setTargetAtTime(1, t, DONGU[ad] ? 0.6 : 0.02);
  }

  const rol = uid => dene(() => { const u = G.unit(uid); return { def: u.def, rol: G.reg.unit(u.def).role }; }) || {};
  const dusman = eid => dene(() => G.reg.enemy(G.state.enemies.find(x => x.eid === eid).def)) || {};
  const perde = () => dene(() => G.nightDef().act) || 1;
  const gece = () => dene(() => G.state.phase === 'night') || false;

  // oyunun kendi ses adlari -> bizimkiler
  const HARITA = {
    spin() { zincir = 0; durak = 0; vur('cark_kol', 0.8); sureli('cark_doner_dongu', 0.55, 2.2); return true; },
    reelStop() {
      if (son_ && son_.type === 'nudged') return vur('cark_durtme', 0.7);
      durak++; const ad = 'cark_durur_' + ((durak - 1) % 3 + 1);
      if (durak >= 6) surekli('cark_doner_dongu', 0, 0.1);
      return vur(ad, 0.6, 0.03);
    },
    tease() { sureli('zar_sallanir_dongu', 0.5, 0.6); return true; },
    nearMiss: () => vur('cark_kil_payi', 0.8),
    cluster() {
      surekli('cark_doner_dongu', 0, 0.1);
      const t = simdi(); zincir = t - zincirT < 4 ? Math.min(5, zincir + (t - zincirT > 0.25 ? 1 : 0)) : 1; zincirT = t; zincir = Math.max(1, zincir);
      const s = son_ && son_.type === 'symbolWon' && son_.symbol;
      if (s === 'crown') vur('cark_hazine', 0.7, 1, 0.1);
      vur('cark_sembol_patlar', 0.5, 0.08);
      return vur('cark_zincir_' + zincir, 0.75, 0.08, 0, 0);
    },
    line() { HARITA.cluster(); return vur(zincir > 2 ? 'cark_kazanc_buyuk' : 'cark_kazanc_kucuk', 0.6, 1.2, 0.08, 0); },
    jackpot: () => son_ && son_.type === 'lordSpun' ? vur('efendi_fisildar', 0.9, 3) : vur('cark_kazanc_buyuk', 0.85, 1.5, 0, 0),
    summon: () => vur('asker_katildi', 0.7, 0.2),
    merge() { const t = son_ && son_.type; return vur(t === 'unitAbsorbed' ? 'asker_emdirildi' : 'asker_birlesti', 0.75, 0.2); },
    place: () => vur('asker_yerlesti', 0.6),
    sell: () => vur('asker_satildi', 0.65),
    coin() {
      const e = son_ || {};
      if (e.type === 'korChanged') return vur('kor_kazan', 0.6, 0.2);
      if (/dawn|tax|house|village|interest/.test(e.reason || '')) return vur('vergi', 0.6, 0.3);
      return vur((e.delta || 0) >= 12 || e.type === 'reelCore' ? 'altin_yagmuru' : 'altin_kazan', 0.6, 0.08);
    },
    curse: () => vur('cark_lanet', 0.6, 1),
    seal: () => vur('cark_durtme', 0.35, 0.2),
    night() { return vur('gece_borusu', 0.8, 3, 0, 0); },
    day: () => true, // sabah sesini 'safak' ve ortam dongusu veriyor
    victory() { bitti = simdi() + 11; baskan = ''; surekliSus(); if (hazir('muzik_zafer')) muzikCal('muzik_zafer'); return hazir('muzik_zafer'); },
    defeat() { bitti = simdi() + 13.5; baskan = ''; devir = true; surekliSus(); if (hazir('muzik_yenilgi')) muzikCal('muzik_yenilgi'); return hazir('muzik_yenilgi'); },
    shoot() {
      const r = rol(son_ && son_.uid), d = r.def || '';
      if (r.rol === 'splash') return /pot|flask|leaky|alch|mage|witch/.test(d) ? vur('buyu', 0.4, 0.35) : vur('mancinik_atar', 0.45, 0.5);
      if (r.rol === 'melee') return vur(/spear|pike|lance|penitent/.test(d) ? 'mizrak' : sec(['kilic_1', 'kilic_2', 'kilic_3']), 0.32, 0.14);
      if (r.rol === 'healer') return vur('buyu', 0.3, 0.5);
      if (Math.random() < 0.5) vur('ok_saplanir', 0.25, 0.2, 0.18);
      return vur(sec(['yay_1', 'yay_2']), 0.4, 0.1);
    },
    hit() {
      const e = son_ || {}, d = rol(e.uid).def || '';
      if (dusman(e.eid).poison) vur('zehir', 0.4, 1.5);
      return vur(/shield|knight|guard/.test(d) ? sec(['kalkan_1', 'kalkan_2']) : sec(['kilic_1', 'kilic_2', 'kilic_3', 'kalkan_1']), 0.3, 0.16);
    },
    heal: () => vur('sifa', 0.35, 1.4),
    unitFell: () => vur('asker_olur', 0.65, 0.15),
    enemyDied: () => vur(sec(['dusman_olur_1', 'dusman_olur_2', 'dusman_olur_3']), 0.45, 0.09, 0, 0.1),
    bossDied() { baskan = ''; return vur('baskan_devrildi', 1, 2, 0, 0); },
    gateHit: () => vur(sec(['kapi_darbe_1', 'kapi_darbe_2']), 0.6, 0.18),
    gateBroken: () => son_ && son_.type === 'lordChainBroken' ? vur('zincir_kirildi', 1, 1) : vur('kapi_kirildi', 1, 2),
    kingHurt: () => vur('kral_yaralandi', 0.85, 0.3),
    nightWon() { baskan = ''; return vur('safak', 0.85, 4, 0, 0); },
    forge: () => vur('demirci', 0.65, 0.2),
    relic: () => son_ && son_.type === 'treasureRolled' ? vur('sandik_acilir', 0.8, 1) : vur('arayuz_panel_ac', 0.7, 0.3),
    relicPick() {
      const e = son_ || {};
      if (/^house(Built|Repaired)|buildingBuilt/.test(e.type)) return vur(e.type === 'houseRepaired' ? 'ev_onarildi' : 'bina_kuruldu', 0.7, 0.3);
      if (e.type === 'unitPromoted') return vur('asker_kaynasti', 0.75, 0.3);
      const id = e.relic || e.id, ef = dene(() => G.reg.relic(id).rarity === 'legendary');
      return vur(ef ? 'rolik_efsane' : 'rolik_siradan', 0.75, 0.4, 0, 0);
    },
    edict() {
      const f = dene(() => G.state.edict); vur('ferman_okunur', 0.75, 1, 0, 0);
      if (f === 'oil') vur('ferman_kaynar_yag', 0.8, 1, 0.7); else if (f === 'rally') vur('ferman_seferberlik', 0.8, 1, 0.7); else vur('ev_onarildi', 0.8, 1, 0.8);
      return true;
    },
    error: () => vur('arayuz_olmaz', 0.6, 0.2),
    bossHorn: () => son_ && son_.type === 'lordAwakes' ? vur('efendi_fisildar', 1, 3) : vur('gece_borusu', 0.45, 5),
    aura: () => vur('kapi_darbe_2', 0.18, 1),
    enrage: () => vur('baskan_yagmaci_baron', 0.6, 4),
    frenzy: () => vur('baskan_yagmaci_baron', 0.6, 4),
    boom() { if (son_ && son_.type === 'houseHit') sureli('ev_yaniyor_dongu', 0.5, 7); return vur('mancinik_vurur', 0.7, 0.2); },
    die: () => vur('zar_atilir', 0.9, 0.2, 0, 0),
    gambleWon: () => vur('kumar_kazan', 0.8, 0.2, 0, 0),
    gambleLost: () => vur('kumar_kaybet', 0.8, 0.2, 0, 0)
  };
  function surekliSus() { for (const a of Object.keys(acik)) surekli(a, 0, 0.5); }

  window.RKSes = {
    kur(c, cikis, cikisMuzik) {
      ctx = c; efekt = c.createGain(); muzik = c.createGain(); efekt.gain.value = 0.8; muzik.gain.value = 0.55;
      efekt.connect(cikis); muzik.connect(cikisMuzik || cikis);
      document.addEventListener('visibilitychange', () => { muzik.gain.setTargetAtTime(document.hidden ? 0 : 0.55 * kisik, simdi(), 0.2); efekt.gain.setTargetAtTime(document.hidden ? 0 : 0.8, simdi(), 0.2); });
      // bos tiklamaya hafif dokunus; oyun o an baska ses caldiysa susar
      window.addEventListener('pointerdown', () => { const t = simdi(); setTimeout(() => { if (sonCal < t) vur('arayuz_tikla', 0.3, 0.08); }, 70); });
      sirayla(['muzik_menu', ...ILK]).then(() => sirayla(SONRA)).then(() => yukle('ortam_gunduz_dongu')).then(() => yukle('ortam_gece_dongu'));
    },
    olay(e, oyun) {
      dene(() => {
        son_ = e;
        if (oyun !== G) { G = oyun; baskan = ''; bitti = 0; uluduGece = pazarGun = -1; if (devir && ctx) { devir = false; vur('tac_devri', 0.8, 3); } }
        if (!ctx || ctx.state !== 'running') return;
        switch (e.type) {
          case 'enemySpawned': {
            const d = e.def;
            if (BASKAN[d]) { baskan = d; vur(BASKAN[d], 1, 3, 0, 0); yukle(d === 'reel_lord' ? 'muzik_carkin_efendisi' : 'muzik_baskan'); }
            else if (d === 'wolf' && uluduGece !== G.state.night) { uluduGece = G.state.night; vur('kurt_ulumasi', 0.75, 3); }
            break;
          }
          case 'fortHit': vur(sec(['kapi_darbe_1', 'kapi_darbe_2']), 0.4, 0.25); break;
          case 'goldChanged': if (e.delta < 0 && !/spin|gamble/.test(e.reason || '')) vur('altin_harca', 0.5, 0.15); break;
          case 'itemsRolled': case 'offersRolled': if (pazarGun !== G.state.night && G.state.night > 1) { pazarGun = G.state.night; vur('pazar_acilir', 0.5, 3, 3); } break;
          case 'phaseChanged': if (e.phase !== 'night') baskan = ''; break;
        }
      });
    },
    cal(ad) { return ctx && HARITA[ad] ? !!dene(HARITA[ad]) : false; },
    tick(hal, p, eski) {
      if (!ctx) return false;
      const t = simdi(), g = hal === 'night' || hal === 'assault';
      let ad = istenen;
      if (hal === 'title') ad = 'muzik_menu';
      else if (t < bitti) ad = calan ? calan.ad : '';
      else if (g) ad = baskan ? (baskan === 'reel_lord' ? 'muzik_carkin_efendisi' : 'muzik_baskan') : 'muzik_gece_' + Math.min(3, Math.max(1, perde()));
      else if (hal === 'day') ad = (dene(() => G.state.night) || 1) % 2 ? 'muzik_gunduz' : 'muzik_pazar';
      else if (!ad || /gece|baskan|efendisi|zafer|yenilgi/.test(ad)) ad = 'muzik_gunduz';
      if (ad !== istenen || (calan ? calan.ad : '') !== ad) muzikCal(ad);
      const k = hal === 'quiet' && t > bitti ? 0.45 : 1;
      if (k !== kisik) { kisik = k; muzik.gain.setTargetAtTime(0.55 * k, t, 0.5); }
      if (t - (son.surekli ?? -9) > 0.3) {
        son.surekli = t;
        surekli('ortam_gunduz_dongu', hal === 'day' ? 0.35 : 0, 2);
        surekli('ortam_gece_dongu', g ? 0.4 : 0, 2);
        const n = gece() && g ? dene(() => G.state.enemies.length) || 0 : 0;
        surekli('yuruyus_dongu', n ? Math.min(0.4, 0.12 + n * 0.02) : 0, 1);
        const can = gece() && g ? dene(() => G.state.kingHp / G.kingMax()) ?? 1 : 1;
        surekli('kalp_atisi_dongu', can > 0 && can <= 0.3 ? 0.7 : 0, 0.5);
        if (hal === 'day') yukle('muzik_gece_' + Math.min(3, Math.max(1, perde())));
      }
      if (!calan) return false;
      // oyunun eski muzigini sustur; mood=null: geri donerse kendini yeniden kurar
      if (eski && eski.mood !== null) { eski.mood = null; for (const a of ['music', 'droneGain', 'windGain']) dene(() => eski[a].gain.setTargetAtTime(0, t, 0.4)); }
      return true;
    },
    durum: () => ({ muzik: calan && calan.ad, yuklu: Object.keys(tampon).length, bozuk: Object.keys(bozuk), surekli: Object.keys(acik), baskan })
  };
})();
