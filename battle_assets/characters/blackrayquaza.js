// 異色烈空坐：隱藏的最終 BOSS。不進輪流，綠色烈空坐登場後有 30% 機率變成牠
BattleCharacters.add({
  id: 'blackrayquaza', role: 'final', order: 5, char: 'blackrayquaza',
  name: '異色烈空坐', hpRate: 1.35, hitRate: 1.25, rageRate: 1.0334, // 血量 270；答錯 28、時間到 35；半血後 1.5 × 1.0334＝1.55 倍
  variant: { of: 'rayquaza', odds: 0.3, sheet: 'mutate', burst: 9, line: '天空劈下黑金天雷……烈空坐的樣子變了！' },
  canvas: [800, 520, 240, 100, true],
  size: [1.24, 0.88], // 跟綠色一樣，變異時才不會忽然變大變小
  tag: ['隕石吞噬', '破滅氣場'],
  awaken: '異色烈空坐超級進化！「破滅氣場」籠罩全場！', burst: 9,
  glow: 'doomed', field: 'cosmos', // 氣場：身邊最黑、往外暈開到場景裡，半血後更濃（battle_mode.css 的 .bm-field.cosmos）
  // 身體散發的特效：平常是柔和的薄霧，出招才燒起來。art2 是每一格畫好的火有多濃（圖：vfx/doom_*.webp）
  breathe: { art: 'doom', mist: { idle: 0.8, ascent: 1, rage: 0.9, mega_ascent: 1, rush: 0.9, mega_rush: 1 }, art2: { ascent: [0.55, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.95, 0.85, 0.65, 0.3],
    mega_ascent: [0.55, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.95, 0.8, 0.4],
    rush: [0.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.8, 0.6, 0.4],
    mega_rush: [0.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.8, 0.6, 0.3] } },
  // 隕石吞噬：打中玩家就回復 6% 最大血量（16）
  devour: { heal: 0.06, text: { name: '隕石吞噬', line: '隕石吞噬！異色烈空坐回復 {n} HP' } },
  // 破滅氣場：半血後，慢速答對的傷害少四成
  doom: { cut: 0.4, text: { tag: '破滅氣場！傷害 -40%', slow: '破滅氣場：慢答傷害 -40%' } },
  reform: 'spear',
  blend: { all: 0.18, solid: true },
  style: 'frames', big: 'ascent',
  moves: {
    rush: { name: '龍之俯衝', sheet: 'rush', odds: [3, 0], hit: 10, stop: 0.055, dash: [560, 800, 960, 1240], reach: 0.72 },
    ascent: { name: '畫龍點睛', sheet: 'ascent', odds: [2, 0], hit: 10, shot: ['calamity_orb', 8, 10], boom: 'calamity_boom', stop: 0.07 },
    dive: { name: '超級龍之俯衝', sheet: 'mega_rush', odds: [0, 2], hit: 8, stop: 0.055, dash: [560, 800, 960, 1240], reach: 0.72 },
    spear: { name: '超級畫龍點睛', sheet: 'mega_ascent', odds: [0, 3], hit: 10, shot: ['calamity_orb', 8, 10], boom: 'calamity_boom', stop: 0.07 },
  },
  ja: {
    name: '黒いレックウザ',
    variant: { line: 'くろい いかずちが おちた……レックウザの ようすが かわった！' },
    tag: ['いんせきどんしょく', 'はめつのオーラ'],
    awaken: '黒いレックウザは メガシンカした！はめつのオーラが ひろがる！',
    devour: { text: { name: 'いんせきどんしょく', line: 'いんせきどんしょく！HPを {n} かいふくした' } },
    doom: { text: { tag: 'はめつのオーラ！ダメージ -40%', slow: 'はめつのオーラ：おそいと ダメージ -40%' } },
    moves: { rush: { name: 'ドラゴンダイブ' }, ascent: { name: 'ガリョウテンセイ' }, dive: { name: 'ドラゴンダイブ' }, spear: { name: 'ガリョウテンセイ' } },
  },
});
