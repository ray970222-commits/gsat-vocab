// 路卡利歐 → 超級路卡利歐
BattleCharacters.add({
  id: 'lucario', role: 'player', order: 5, bigCanvas: true,
  card: { icon: '🥋', tag: '3 連擊超級進化', moves: '波導彈・骨棒亂打・近身戰｜3 連擊進化成超級路卡利歐！', trait: '特性：適應力（進化後傷害 +30%）、波導之心（進化後每次答對回血）' },
  forms: {
    lucario: {
      name: '路卡利歐', sub: 'Lv.50', icon: '🥋', power: 1, burn: 'blue', finBar: 'fin-blue',
      moves: {
        light: { name: '波導彈', sheet: 'light', vfx: 'blue_pop', cast: [6, 650], hit: 6, stop: 0.05, shot: ['aura_sphere', 5, 6], land: [172, 224], burn: 'blue', pop: 'blue', hint: '🔵 波導彈' },
        med:   { name: '骨棒亂打', sheet: 'med', vfx: 'blue_pop', cast: [4, 700], hit: 4, stop: 0.055, dash: [90, 270, 520, 800], len: 870, burn: 'blue', pop: 'blue', hint: '🦴 骨棒亂打！' },
        crit:  { name: '近身戰', sheet: 'crit', vfx: 'blue_pop', cast: [5, 700], hit: 5, stop: 0.07, dash: [60, 270, 600, 880], len: 940, burn: 'blue', pop: 'blue', hint: '👊 近身戰！' },
        fin:   { name: '波導終結・超級連擊', sheet: 'fin', vfx: 'heavy_hit', cast: [5, 1100], hit: 5, stop: 0.08, dash: [60, 270, 600, 880], len: 950, burn: 'blue', pop: 'blue fin' },
      },
    },
    megalucario: {
      evolved: true, power: 1.3, // 特性：適應力，傷害為基礎的 1.3 倍
      name: '超級路卡利歐', sub: 'MEGA', icon: '💠', burn: 'blue', finBar: 'fin-blue',
      // 波導之心：進化後每次答對回復少量最大血量
      heal: { crit: 0.05, med: 0.03, light: 0.02, name: '波導之心', mote: 'aura' },
      moves: {
        light: { name: '波導彈', sheet: 'light', vfx: 'blue_pop', cast: [6, 650], hit: 6, stop: 0.05, shot: ['aura_sphere', 5, 6], land: [172, 224], burn: 'blue', pop: 'blue', hint: '🔵 波導彈' },
        med:   { name: '骨棒亂打', sheet: 'med', vfx: 'blue_pop', cast: [4, 700], hit: 4, stop: 0.055, dash: [90, 270, 520, 800], len: 870, burn: 'blue', pop: 'blue', hint: '🦴 骨棒亂打！' },
        crit:  { name: '近身戰', sheet: 'crit', vfx: 'blue_pop', cast: [5, 700], hit: 5, stop: 0.07, dash: [60, 270, 600, 880], len: 940, burn: 'blue', pop: 'blue', hint: '👊 近身戰！' },
        fin:   { name: '波導終結・超級連擊', sheet: 'fin', vfx: 'heavy_hit', cast: [5, 1100], hit: 5, stop: 0.08, dash: [60, 270, 600, 880], len: 950, burn: 'blue', pop: 'blue fin' },
      },
    },
  },
  evolve: { to: 'megalucario', sheet: 'evolve', tag: '超級路卡利歐', stamp: 'mega sun aura', popAt: [22, 12], brief: 1, at: 460, line: '💠 鑰石共鳴！路卡利歐 超級進化 → 超級路卡利歐！！', bar: 'fin-blue', pop: 'blue' },
  ja: {
    card: { tag: '3連続正解でメガシンカ', moves: 'はどうだん・ボーンラッシュ・インファイト｜3連続正解でメガルカリオにメガシンカ！', trait: 'とくせい：てきおうりょく（進化後ダメージ+30%）／せいしんりょく（進化後は正解のたびにHP回復）' },
    forms: {
      lucario: {
        name: 'ルカリオ',
        moves: {
          light: { name: 'はどうだん', hint: '🔵 はどうだん' },
          med:   { name: 'ボーンラッシュ', hint: '🦴 ボーンラッシュ！' },
          crit:  { name: 'インファイト', hint: '👊 インファイト！' },
          fin:   { name: 'インファイト' },
        },
      },
      megalucario: {
        name: 'メガルカリオ',
        heal: { name: 'せいしんりょく' },
        moves: {
          light: { name: 'はどうだん', hint: '🔵 はどうだん' },
          med:   { name: 'ボーンラッシュ', hint: '🦴 ボーンラッシュ！' },
          crit:  { name: 'インファイト', hint: '👊 インファイト！' },
          fin:   { name: 'インファイト' },
        },
      },
    },
    evolve: { tag: 'メガルカリオ', line: '💠 メガルカリオに メガシンカ！' },
  },
});
