// 甲賀忍蛙 → 小智版甲賀忍蛙（羈絆變身）
BattleCharacters.add({
  id: 'greninja', role: 'player', order: 4,
  card: { icon: '🥷', tag: '3 連擊羈絆變身', moves: '水之波動・飛水手裡劍・電光一閃水刀雙斬｜3 連擊羈絆變身成小智版甲賀忍蛙！', trait: '特性：每場 BOSS 戰可撐住 1 次致命傷；羈絆變身後傷害 +25%，每次答對回復少量血量' },
  bigCanvas: true,
  forms: {
    greninja: {
      name: '甲賀忍蛙', sub: 'Lv.50', icon: '🥷', power: 1, burn: 'blue',
      // 忍法撐住：每隻 BOSS 戰鬥第一次致命傷保留 1 HP（變身前後都有）
      endure: { times: 1, lastStand: 1, name: '忍法撐住', icon: '🥷', marks: {}, line: '忍法撐住發動！甲賀忍蛙撐住了，剩下 1 HP！' },
      moves: {
        light: { name: '水之波動', sheet: 'light', vfx: 'blue_plasma_fire', cast: [3, 650], hit: 4, shot: ['pulse_orb', 4, 5], pop: 'blue', hint: '💧 水之波動' },
        med:   { name: '飛水手裡劍', sheet: 'med', vfx: 'azure_slash', cast: [3, 650], hit: 4, shot: ['shot', 4, 5], pop: 'blue', hint: '🌀 飛水手裡劍！' },
        crit:  { name: '電光一閃・水刀雙斬', sheet: 'crit', vfx: 'azure_slash', hit: 4, lunge: true, pop: 'blue', hint: '⚡ 電光一閃・水刀雙斬！' },
        fin:   { name: '羈絆終結・水刃亂舞', sheet: 'crit', vfx: 'blue_plasma_fire', hit: 5, lunge: true, pop: 'blue fin' },
      },
    },
    // 連對 3 題羈絆變身。激流回氣：答對回復最大血量的比例（快／中／慢）
    ashgreninja: {
      evolved: true, power: 1.25,
      name: '小智版甲賀忍蛙', short: '小智版忍蛙', sub: '羈絆進化', icon: '🌊', burn: 'blue',
      endure: { times: 1, lastStand: 1, name: '忍法撐住', icon: '🥷', marks: {}, line: '忍法撐住發動！小智版甲賀忍蛙撐住了，剩下 1 HP！' },
      heal: { crit: 0.06, med: 0.04, light: 0.02, name: '激流回氣' },
      moves: {
        light: { name: '水之波動', sheet: 'light', vfx: 'blue_plasma_fire', cast: [3, 650], hit: 4, shot: ['pulse_orb', 4, 5], pop: 'blue', hint: '💧 水之波動' },
        med:   { name: '飛水手裡劍', sheet: 'med', vfx: 'azure_slash', cast: [3, 650], hit: 4, shot: ['shot', 4, 5], pop: 'blue', hint: '🌀 飛水手裡劍！' },
        crit:  { name: '電光一閃・水刀雙斬', sheet: 'crit', vfx: 'azure_slash', hit: 4, lunge: true, pop: 'blue', hint: '⚡ 電光一閃・水刀雙斬！' },
        fin:   { name: '羈絆終結・水刃亂舞', sheet: 'crit', vfx: 'blue_plasma_fire', hit: 5, lunge: true, pop: 'blue fin' },
      },
    },
  },
  evolve: { to: 'ashgreninja', from: 'greninja', sheet: 'evolve', tag: '小智版甲賀忍蛙', gain: '羈絆變身！', flash: 5, at: 900, line: '💧 水流共鳴！甲賀忍蛙 羈絆變身 → 小智版甲賀忍蛙！！', bar: 'fin-blue', pop: 'blue' },
  ja: {
    card: { tag: '3れんぞく きずなへんげ', moves: 'みずのはどう・みずしゅりけん・でんこうせっか みずのやいば｜3れんぞくで さとしゲッコウガに きずなへんげ！', trait: 'とくせい：ボスせんで 1かい たえられる。へんしんごは こうげき +25%、せいかいで たいりょく かいふく' },
    forms: {
      greninja: {
        name: 'ゲッコウガ',
        endure: { name: 'こらえる', line: 'こらえる はつどう！ゲッコウガは たえた！HPは のこり 1！' },
        moves: {
          light: { name: 'みずのはどう', hint: '💧 みずのはどう' },
          med:   { name: 'みずしゅりけん', hint: '🌀 みずしゅりけん！' },
          crit:  { name: 'でんこうせっか・みずのやいば', hint: '⚡ でんこうせっか・みずのやいば！' },
          fin:   { name: 'きずなへんげ' },
        },
      },
      ashgreninja: {
        name: 'サトシゲッコウガ', short: 'サトシゲッコウガ', sub: 'きずな進化',
        endure: { name: 'こらえる', line: 'こらえる はつどう！サトシゲッコウガは たえた！HPは のこり 1！' },
        heal: { name: 'げきりゅう' },
        moves: {
          light: { name: 'みずのはどう', hint: '💧 みずのはどう' },
          med:   { name: 'みずしゅりけん', hint: '🌀 みずしゅりけん！' },
          crit:  { name: 'でんこうせっか・みずのやいば', hint: '⚡ でんこうせっか・みずのやいば！' },
          fin:   { name: 'きずなへんげ' },
        },
      },
    },
    evolve: { tag: 'サトシゲッコウガ', gain: 'きずなへんげ！', line: '💧 みずの きょうめい！ ゲッコウガが きずなへんげ → サトシゲッコウガに！！' },
  },
});
