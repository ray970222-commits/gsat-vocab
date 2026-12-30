/**
 * 對戰角色註冊表。每個角色一個檔案，用 BattleCharacters.add({...}) 登記。
 * 改完任何角色檔要執行 npm run build:characters，合成網站實際載入的 battle_assets/characters.js。
 *
 * role：player 玩家角色／opener 超夢（固定一隻）／mid 第一關小 BOSS（跟超夢平均輪替）／final 最終 BOSS（登記幾隻就平均輪替）
 * 文字預設是繁體中文；加上 ja: {...} 就會在日文網站蓋過同名欄位，沒寫 ja 的角色在日文網站維持中文。
 */
(function () {
  'use strict';
  // 全遊戲共用的基準數值。角色檔只寫倍率，改這裡全部角色一起變
  const RULES = {
    hp: 100, hpEvolved: 120, evolveHeal: 20, evolveCombo: 3, // 進化前、後血量上限；進化回血；連對幾題進化
    damage: { base: { light: 12, med: 20, crit: 28, fin: 45 }, evolved: { light: 20, med: 30, crit: 40, fin: 56 } },
    first: { hp: 130, hit: { wrong: 22, timeout: 26 } }, // 第一關小 BOSS 的基準，跟超夢一樣
    final: { hp: 200, heal: 30, hit: { wrong: 22, timeout: 28 }, rage: 1.5 }, // 最終 BOSS：血量、登場時玩家回血、答錯／時間到扣血、半血後倍率
  };
  const LANG = window.BATTLE_LANG === 'ja' ? 'ja' : 'zh';
  const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => { const o = { ...a }; for (const k of Object.keys(b)) o[k] = plain(o[k]) && plain(b[k]) ? merge(o[k], b[k]) : b[k]; return o; };
  const list = [];

  const ready = (f, lang) => {
    f.lang = lang;
    const base = RULES.damage[f.evolved ? 'evolved' : 'base'];
    for (const [tier, mv] of Object.entries(f.moves)) mv.dmg = Math.round(base[tier] * (f.power || 1));
  };

  function add({ ja, ...raw }) {
    const lang = LANG === 'ja' && ja ? 'ja' : 'zh', c = lang === 'ja' ? merge(raw, ja) : raw;
    c.lang = lang;
    if (c.role === 'player') {
      for (const f of Object.values(c.forms)) ready(f, lang);
    }
    if (c.role === 'final') {
      const R = RULES.final, k = c.hitRate || 1;
      c.hp = Math.round(R.hp * (c.hpRate || 1)); c.heal = R.heal; c.power = R.rage * (c.rageRate || 1);
      c.hit = { wrong: Math.round(R.hit.wrong * k), timeout: Math.round(R.hit.timeout * k) };
    }
    if (c.role === 'mid') { // hitRate 可以寫一個數字，或 [答錯, 時間到]
      const R = RULES.first, by = (k = 1) => { const [a, b] = Array.isArray(k) ? k : [k, k]; return { wrong: Math.round(R.hit.wrong * a), timeout: Math.round(R.hit.timeout * b) }; };
      c.hp = Math.round(R.hp * (c.hpRate || 1)); c.hit = by(c.hitRate);
      if (c.vent) c.calm = by(c.vent.hitRate); // 洩壓後的扣血
    }
    list.push(c); list.sort((a, b) => a.order - b.order);
  }
  // 同一隻角色的另一種進化，例如伊布 → 月亮伊布。每一場開打時從全部進化裡隨機選一種（alts），機率相同
  function addEvolution(id, { ja, ...raw }) {
    const c = list.find((x) => x.id === id), lang = LANG === 'ja' && ja ? 'ja' : 'zh', { form, evolve } = lang === 'ja' ? merge(raw, ja) : raw;
    ready(form, lang);
    c.forms[evolve.to] = form; (c.alts ||= [c.evolve]).push(evolve);
  }
  window.BattleCharacters = { RULES, LANG, list, add, addEvolution };
})();
