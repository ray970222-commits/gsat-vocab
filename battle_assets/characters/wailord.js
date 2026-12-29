// 吼吼鯨：第一關小 BOSS（跟超夢輪替）
BattleCharacters.add({
  id: 'wailord', role: 'mid', order: 2, girth: 0.42, char: 'wailord', name: '吼吼鯨',
  hpRate: 1.12, hitRate: [1.14, 1.15], // 跟超夢比（130、22／26）：血量約 146，答錯約 25、超時約 30
  canvas: [744, 740, 180, 220], // 龐大身形，待機就會超出一般畫布
  tag: ['滿血噴水', '洩壓換氣'],
  // type 是 vent：半血後觸發 awaken（洩壓換氣），反擊變弱（答錯約 17、超時約 22）
  vent: { hitRate: [0.77, 0.85] },
  awaken: '吼吼鯨洩掉水壓！反擊變弱了！', burst: 3,
  style: 'frames', big: 'spout',
  moves: {
    slam: { name: '重磅衝撞', sheet: 'slam', odds: [3, 2], hit: 5, stop: 0.06, dash: [250, 480, 860, 1120], reach: 0.8, slash: 'soft_impact' },
    spout: { name: '噴水', sheet: 'spout', odds: [1, 3], hit: 5, shot: ['spout_orb', 4, 5], boom: 'spout_boom', stop: 0.06 },
  },
  ja: {
    name: 'ホエルオー',
    tag: ['しおふき全開', '水圧ダウン'],
    awaken: 'ホエルオーが水圧を逃がした！反撃が弱まった！',
    moves: {
      slam: { name: 'ヘビーボンバー' },
      spout: { name: 'しおふき' },
    },
  },
});
