// 謎擬Q：最終 BOSS。hits＝幾毫秒後打中；dash＝[開始衝, 到玩家面前, 開始退, 回到原位]
BattleCharacters.add({
  id: 'mimikyu', role: 'final', order: 1, char: 'finalboss',
  name: '謎擬Q', hpRate: 1, hitRate: 1, rageRate: 1,
  breath: { t: 2.6, up: 1, dn: 1 },
  awaken: '謎擬Q生氣了！攻擊力上升！',
  // 偽裝：擋下第一擊，快、中速才打得破，固定扣 dmg；答太慢打不破也不扣血
  veil: { dmg: 20, sheet: 'disguise', text: { slow: '⚠️ 太慢，打不破偽裝', blocked: '沒打破！', blockedSub: '答得太慢', broken: '偽裝被打破了！', brokenBoost: '破偽裝！傷害 +{n}%' } },
  style: 'timed', // 用毫秒對時的舊寫法。新 BOSS 請照達克萊伊，用第幾格對時
  picks: ['claw', 'rough', 'sneak'], onTimeout: 'swords', onFinish: 'finisher',
  moves: {
    claw: { name: '暗影爪', sheet: 'claw', vfx: 'shadow_slash', burn: 'shadow', hits: [330], dash: [60, 240, 620, 900], len: 1000 },
    rough: { name: '嬉鬧', sheet: 'rough', vfx: 'soft_impact', hits: [470, 830, 1180], dash: [210, 420, 1420, 1900], len: 2250, reach: 0.12 },
    sneak: { name: '影子偷襲', sheet: 'sneak', vfx: 'shadow_slash', burn: 'shadow', hits: [1340], dash: [650, 960, 1620, 1850], len: 1900 },
    swords: { name: '劍舞・暗影爪', sheet: 'swords', vfx: 'shadow_slash', burn: 'shadow', then: 'claw', wait: 1120, hits: [1450], dash: [1180, 1360, 1740, 2020], len: 2150 },
    // 斬殺技：打擊點跟著第 13、14 格走，不用計時器
    finisher: { name: '巨影裂爪', sheet: 'finisher', hits: [], dash: [620, 1190, 1720, 2250], len: 2300, reach: 0.36 },
  },
});
