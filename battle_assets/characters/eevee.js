// 伊布 → 仙子伊布
// shot＝[圖, 第幾格射出, 第幾格飛到]；shock＝打中那一格（震動、卡幀）；hit＝扣血那一格；burn:false＝敵人身上不要有燒灼效果
BattleCharacters.add({
  id: 'eevee', role: 'player', order: 3,
  card: { icon: '🦊', tag: '3 連擊進化：未知', moves: '撞擊・影子球・高速星星｜3 連擊會進化，進化成誰？未知！', trait: '特性（進化後）：未知' },
  bigCanvas: true,
  forms: {
    eevee: {
      name: '伊布', sub: 'Lv.50', icon: '🦊', power: 1,
      blend: { all: 0.035 },
      moves: {
        light: { name: '撞擊', sheet: 'tackle', vfx: 'tackle_puff', cast: [6, 650], hit: 6, dash: [130, 345, 430, 760], len: 1130, reach: 0.5, burn: false, pop: 'light', hint: '💨 撞擊' },
        med:   { name: '影子球', sheet: 'ball', vfx: 'shadow_pop', cast: [10, 800], hit: 11, shock: 10, stop: 0.05, shot: ['orb', 7, 10], boom: 'ball_boom', burn: 'shadow', pop: 'boss', hint: '🟣 影子球！' },
        crit:  { name: '高速星星', sheet: 'swift', vfx: 'star_pop', cast: [10, 800], hit: 10, shock: 10, stop: 0.055, shot: ['stars', 7, 10], boom: 'star_boom', burn: false, pop: 'crit', hint: '⭐ 高速星星！' },
        fin:   { name: '流星雨・高速星星', sheet: 'swift', vfx: 'star_pop', cast: [10, 1100], hit: 10, shock: 10, stop: 0.06, shot: ['stars', 7, 10], boom: 'star_boom', burn: false, pop: 'crit fin' },
      },
    },
    sylveon: {
      evolved: true, power: 1,
      name: '仙子伊布', sub: '進化', icon: '🎀',
      blend: { all: 0.035 },
      // 落花回血：快、中、慢答對時回復最大血量的比例；at＝動畫第幾格把血加上去
      heal: { crit: 0.08, med: 0.05, light: 0.03, name: '落花回血', sheet: 'heal', at: 9 },
      moves: {
        light: { name: '優雅緞帶輕拂', sheet: 'swipe', aura: ['petal_drift', 1700], vfx: 'ribbon_pop', cast: [5, 700], hit: 6, dash: [120, 330, 505, 850], len: 1265, reach: 0.42, burn: false, pop: 'fairy', hint: '🎀 優雅緞帶輕拂' },
        med:   { name: '月亮之力・月華星落', sheet: 'moon', aura: ['petal_drift', 1900], vfx: 'moon_pop', cast: [10, 850], hit: 11, shock: 10, stop: 0.05, shot: ['orb', 7, 10], boom: 'moon_boom', burn: false, pop: 'fairy', hint: '🌙 月亮之力！' },
        crit:  { name: '妖精落花風暴・華麗緞帶舞', sheet: 'petal', aura: ['petal_storm', 2300], vfx: 'petal_pop', cast: [10, 900], hit: 11, shock: 10, stop: 0.055, shot: ['flow', 8, 10], boom: 'petal_boom', burn: false, pop: 'fairy', hint: '🌸 妖精落花風暴！' },
        fin:   { name: '極光花海・妖精落花風暴', sheet: 'petal', aura: ['petal_sea', 2700], vfx: 'petal_pop', cast: [10, 1200], hit: 11, shock: 10, stop: 0.06, shot: ['flow', 8, 10], boom: 'petal_boom', burn: false, pop: 'fairy fin' },
      },
    },
  },
  evolve: { to: 'sylveon', sheet: 'evolve', from: 'sylveon', tag: '仙子伊布', stamp: 'mega sun fairy', gain: '進化！', popAt: [22, 12], brief: 1, skill: 'fairy_bloom', flash: 4, at: 1500, line: '🎀 進化石共鳴！伊布 進化 → 仙子伊布！！', bar: 'fin-fairy', pop: 'fairy' },
});
