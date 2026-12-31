// 烈空坐：最終 BOSS。半血後變成超級烈空坐，換一整套圖（reform）
BattleCharacters.add({
  id: 'rayquaza', role: 'final', order: 4, char: 'rayquaza',
  name: '烈空坐', hpRate: 1.2, hitRate: 1.1, rageRate: 0.9334, // 血量 240；答錯 24、時間到 31；半血後 1.5 × 0.9334＝1.4 倍
  canvas: [800, 520, 240, 100, true],
  size: [1.24, 0.88], // 巨龍：牠放大、我方縮小，只在這一戰
  tag: ['氣閘', '德爾塔氣流'],
  awaken: '烈空坐超級進化！「德爾塔氣流」捲起！', burst: 9,
  glow: 'skyward', // 半血後身後的青金色光暈
  // 氣閘：半血前，快速答對的傷害跟中速一樣
  airlock: { text: { tag: '氣閘！快答沒有加成', slow: '氣閘：快答沒有加成' } },
  // 德爾塔氣流：半血後傷害少三成；已經連對 2 題，下一擊起才是全額
  delta: { cut: 0.3, combo: 2, text: { tag: '德爾塔氣流！傷害 -30%', line: '穿透氣流！', slow: '再連對 {n} 題穿透氣流', open: '氣流已穿透！快速答對！' } },
  reform: 'spear', // 半血後換成超級烈空坐：受傷用 hurt_big，大招用這一招
  blend: { all: 0.18, solid: true }, // 每格姿勢差很多，換格時身體保持不透明
  style: 'frames', big: 'ascent',
  moves: {
    rush: { name: '龍之俯衝', sheet: 'rush', odds: [3, 0], hit: 11, stop: 0.055, dash: [560, 800, 960, 1240], reach: 0.72 },
    ascent: { name: '畫龍點睛', sheet: 'ascent', odds: [2, 0], hit: 11, shot: ['ascent_orb', 9, 11], boom: 'ascent_boom', stop: 0.07 },
    dive: { name: '龍之俯衝', sheet: 'mega_rush', odds: [0, 2], hit: 11, stop: 0.055, dash: [560, 800, 960, 1240], reach: 0.72 },
    spear: { name: '畫龍點睛', sheet: 'mega_ascent', odds: [0, 3], hit: 10, shot: ['ascent_orb', 8, 10], boom: 'ascent_boom', stop: 0.07 },
  },
  ja: {
    name: 'レックウザ',
    tag: ['エアロック', 'デルタストリーム'],
    awaken: 'レックウザは メガシンカした！デルタストリーム はつどう！',
    airlock: { text: { tag: 'エアロック！はやさボーナスなし', slow: 'エアロック：はやさボーナスなし' } },
    delta: { text: { tag: 'デルタストリーム！ダメージ -30%', line: 'きりゅうを つらぬいた！', slow: 'あと {n}もん れんぞくで つらぬける', open: 'きりゅうを つらぬける！いそげ！' } },
    moves: { rush: { name: 'ドラゴンダイブ' }, ascent: { name: 'ガリョウテンセイ' }, dive: { name: 'ドラゴンダイブ' }, spear: { name: 'ガリョウテンセイ' } },
  },
});
