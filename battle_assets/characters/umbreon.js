// 伊布的另一種進化：月亮伊布。每一場隨機進化成仙子伊布或月亮伊布，要先看完 eevee.js
BattleCharacters.addEvolution('eevee', {
  form: {
    evolved: true, power: 1,
    name: '月亮伊布', sub: '進化', icon: '🌙',
    blend: { all: 0.035 },
    // 月光守護：BOSS 的攻擊少 cut；每隻 BOSS 第一次被打到 below 以下時，回復最大血量的 rate；at＝動畫第幾格把血加上去
    shelter: { cut: 0.2, below: 0.5, rate: 0.15, name: '月光守護', icon: '🌙', sheet: 'trait', at: 4, on: '月光守護：受到的傷害減少 20%，血量低於一半時會回復一次', off: '月光守護：受到的傷害減少 20%，這場的回復已用完' },
    moves: {
      light: { name: '大聲咆哮', sheet: 'light', aura: ['moon_rise', 1400], vfx: 'roar_pop', cast: [4, 700], hit: 4, stop: 0.045, burn: false, pop: 'moon', hint: '🌑 大聲咆哮' },
      med:   { name: '惡之波動', sheet: 'med', aura: ['moon_rise', 1600], vfx: 'shadow_pop', cast: [6, 800], hit: 6, shock: 6, stop: 0.05, shot: ['shot_pulse', 4, 6], land: [212, 226], boom: 'boom_pulse', burn: 'shadow', pop: 'moon', hint: '🟣 惡之波動！' },
      crit:  { name: '欺詐', sheet: 'crit', aura: ['moon_full', 1700], vfx: 'moon_pop', cast: [4, 620], hit: 4, stop: 0.06, dash: [250, 440, 800, 1060], len: 1300, reach: 0.5, burn: 'shadow', pop: 'moon', hint: '🌙 欺詐！' },
      fin:   { name: '月蝕終結・欺詐', sheet: 'crit', aura: ['moon_eclipse', 2300], vfx: 'moon_pop', cast: [4, 800], hit: 4, stop: 0.07, dash: [250, 440, 810, 1070], len: 1310, reach: 0.5, burn: 'shadow', pop: 'moon fin' },
    },
  },
  evolve: { to: 'umbreon', sheet: 'evolve', from: 'umbreon', tag: '月亮伊布', stamp: 'mega sun moon', gain: '進化！', popAt: [22, 12], brief: 1, skill: 'moon_bloom', flash: 4, at: 1500, line: '🌙 月光共鳴！伊布 進化 → 月亮伊布！！', bar: 'fin-moon', pop: 'moon' },
  ja: {
    form: {
      name: 'ブラッキー', sub: 'しんか',
      shelter: { name: 'つきのひかり', on: 'つきのひかり：うける ダメージ -20%、HPが はんぶん いかで いちど かいふく', off: 'つきのひかり：うける ダメージ -20%、かいふくは つかいきった' },
      moves: {
        light: { name: 'バークアウト', hint: '🌑 バークアウト' },
        med:   { name: 'あくのはどう', hint: '🟣 あくのはどう！' },
        crit:  { name: 'イカサマ', hint: '🌙 イカサマ！' },
        fin:   { name: 'イカサマ' },
      },
    },
    evolve: { tag: 'ブラッキー', gain: 'しんか！', line: '🌙 イーブイは ブラッキーに しんかした！！' },
  },
});
