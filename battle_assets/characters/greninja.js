// 甲賀忍蛙 → 小智版甲賀忍蛙（羈絆變身）
BattleCharacters.add({
  id: 'greninja', role: 'player', order: 4,
  card: { icon: '🥷', tag: '3 連擊羈絆變身', moves: '水之波動・飛水手裡劍・電光一閃水刀雙斬｜3 連擊羈絆變身成小智版甲賀忍蛙！', trait: '特性（變身後）：水分身，第一次攻擊時召喚 1 隻一起出招，還能擋下 1 次攻擊' },
  bigCanvas: true,
  forms: {
    greninja: {
      name: '甲賀忍蛙', sub: 'Lv.50', icon: '🥷', power: 1, burn: 'blue',
      moves: {
        light: { name: '水之波動', sheet: 'light', vfx: 'blue_pop', cast: [6, 650], hit: 6, stop: 0.05, shot: ['pulse_orb', 5, 6], burn: 'blue', pop: 'blue', hint: '💧 水之波動' },
        med:   { name: '飛水手裡劍', sheet: 'med', vfx: 'blue_pop', cast: [8, 650], hit: 8, stop: 0.05, shot: ['shot', 7, 8], burn: 'blue', pop: 'blue', hint: '🌀 飛水手裡劍！' },
        crit:  { name: '電光一閃・水刀雙斬', sheet: 'crit', vfx: 'azure_slash', cast: [3, 650], hit: 7, stop: 0.06, dash: [10, 130, 640, 900], len: 960, burn: 'blue', pop: 'blue', hint: '⚡ 電光一閃・水刀雙斬！' },
        fin:   { name: '羈絆終結・水刃亂舞', sheet: 'crit', vfx: 'azure_slash', cast: [3, 720], hit: 7, stop: 0.07, dash: [10, 130, 640, 900], len: 970, burn: 'blue', pop: 'blue fin' },
      },
    },
    // 連對 3 題羈絆變身
    ashgreninja: {
      evolved: true, power: 1,
      name: '小智版甲賀忍蛙', short: '小智版忍蛙', sub: '羈絆進化', icon: '🌊', burn: 'blue',
      // 水分身：變身後第一次答對時召喚，整場一次。在場時跟本體各打 1 倍；答錯時替本體擋下，然後碎掉
      // hits／shot／breakAt 是第幾格（從 0 算，補過中間格，順序看 asset-pipeline/poses/waterclone.json），stop 是打中時停幾秒，delay 是比本體晚幾毫秒出招
      clone: {
        char: 'waterclone', delay: 120, hits: { light: [11], med: [11], crit: [10, 15] }, stop: { light: 0.06, med: 0.06, crit: 0.07 }, shot: { med: 11 }, breakAt: 0,
        name: '水分身', icon: '💧', line: '水分身！一起出招，還能擋下 1 次攻擊！', guard: '水分身擋下！', guardLine: '水分身替本體擋下攻擊！',
        ready: '水分身：下次攻擊時召喚', on: '水分身：在場', off: '水分身：已消失',
      },
      moves: {
        light: { name: '水之波動', sheet: 'light', vfx: 'blue_pop', cast: [6, 650], hit: 6, stop: 0.05, shot: ['pulse_orb', 5, 6], burn: 'blue', pop: 'blue', hint: '💧 水之波動' },
        med:   { name: '飛水手裡劍', sheet: 'med', vfx: 'blue_pop', cast: [8, 650], hit: 8, stop: 0.05, shot: ['shot', 7, 8], burn: 'blue', pop: 'blue', hint: '🌀 飛水手裡劍！' },
        crit:  { name: '電光一閃・水刀雙斬', sheet: 'crit', vfx: 'azure_slash', cast: [3, 650], hit: 7, stop: 0.06, dash: [10, 130, 640, 900], len: 960, burn: 'blue', pop: 'blue', hint: '⚡ 電光一閃・水刀雙斬！' },
        fin:   { name: '羈絆終結・水刃亂舞', sheet: 'crit', vfx: 'azure_slash', cast: [3, 720], hit: 7, stop: 0.07, dash: [10, 130, 640, 900], len: 970, burn: 'blue', pop: 'blue fin' },
      },
    },
  },
  evolve: { to: 'ashgreninja', from: 'greninja', sheet: 'evolve', tag: '小智版甲賀忍蛙', gain: '羈絆變身！', brief: 1, flash: 5, at: 900, line: '💧 水流共鳴！甲賀忍蛙 羈絆變身 → 小智版甲賀忍蛙！！', bar: 'fin-blue', pop: 'blue' },
  ja: {
    card: { tag: '3れんぞく きずなへんげ', moves: 'みずのはどう・みずしゅりけん・でんこうせっか みずのやいば｜3れんぞくで さとしゲッコウガに きずなへんげ！', trait: 'とくせい（へんしんご）：みずぶんしんを 1かい よびだす。いっしょに こうげきし、あいての こうげきを 1かい ふせぐ' },
    forms: {
      greninja: {
        name: 'ゲッコウガ',
        moves: {
          light: { name: 'みずのはどう', hint: '💧 みずのはどう' },
          med:   { name: 'みずしゅりけん', hint: '🌀 みずしゅりけん！' },
          crit:  { name: 'でんこうせっか・みずのやいば', hint: '⚡ でんこうせっか・みずのやいば！' },
          fin:   { name: 'きずなへんげ' },
        },
      },
      ashgreninja: {
        name: 'サトシゲッコウガ', short: 'サトシゲッコウガ', sub: 'きずな進化',
        clone: { name: 'みずぶんしん', line: 'みずぶんしんが あらわれた！', guard: 'みずぶんしん！', guardLine: 'みずぶんしんが こうげきを ふせいだ！', ready: 'みずぶんしん：つぎの こうげきで よびだす', on: 'みずぶんしん：いる', off: 'みずぶんしん：きえた' },
        moves: {
          light: { name: 'みずのはどう', hint: '💧 みずのはどう' },
          med:   { name: 'みずしゅりけん', hint: '🌀 みずしゅりけん！' },
          crit:  { name: 'でんこうせっか・みずのやいば', hint: '⚡ でんこうせっか・みずのやいば！' },
          fin:   { name: 'きずなへんげ' },
        },
      },
    },
    evolve: { tag: 'サトシゲッコウガ', gain: 'きずなへんげ！', line: '💧 サトシゲッコウガに きずなへんげ！' },
  },
});
