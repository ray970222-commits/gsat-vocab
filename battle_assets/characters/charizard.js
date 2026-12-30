// 噴火龍 → 超級噴火龍 X
BattleCharacters.add({
  id: 'charizard', role: 'player', order: 2, default: true, // 一開始預設選牠
  card: { icon: '🔥', tag: '3 連擊超級進化 X', moves: '龍爪・噴射火焰・烈焰旋渦｜3 連擊變身蒼藍超級噴火龍 X！', trait: '特性（進化後）：傷害比其他角色高 35%' },
  forms: {
    charizard: {
      name: '噴火龍', sub: 'Lv.55', icon: '🔥', power: 1, burn: 'fire',
      breath: { t: 2.6, up: 1, dn: 1 },
      moves: {
        light: { name: '龍爪', sheet: 'dragon_claw', vfx: 'emerald_slash', dash: [60, 320, 690, 1000], len: 1286, pop: 'fire', hint: '🐉 龍爪' },
        med:   { name: '噴射火焰', sheet: 'flamethrower', vfx: 'fire_torrent', lunge: false, pop: 'fire', hint: '🔥 噴射火焰！' },
        crit:  { name: '大字爆炎', sheet: 'fire_blast', vfx: 'fire_spin', lunge: false, pop: 'fire', hint: '🔥 大字爆炎！' },
        fin:   { name: '烈焰俯衝・爆炸烈焰', sheet: 'finisher', vfx: 'flame_dive', lunge: false, pop: 'fire fin' },
      },
    },
    megax: {
      evolved: true, power: 1.35, // 特性：傷害是其他進化角色的 1.35 倍
      name: '超級噴火龍 X', sub: 'MEGA X', icon: '💎', burn: 'blue', finBar: 'fin-blue', comboClass: 'megax',
      breath: { t: 2.6, up: 1, dn: 1 },
      moves: {
        light: { name: '蒼炎龍爪', sheet: 'blue_claw', vfx: 'azure_slash', dash: [60, 330, 890, 1200], len: 1286, pop: 'blue', hint: '💎 蒼炎龍爪' },
        med:   { name: '龍之波動', sheet: 'dragon_pulse', vfx: 'blue_plasma_fire', lunge: false, pop: 'blue', hint: '🔵 龍之波動！' },
        crit:  { name: '蒼藍閃焰衝鋒', sheet: 'flare_blitz', vfx: 'blue_tackle', cast: [17, 900], hit: 17, burn: 'blue', dash: [430, 610, 1010, 1240], len: 1250, pop: 'blue', hint: '💎 蒼藍閃焰衝鋒！' },
        fin:   { name: '終結技・蒼藍爆炸烈焰', sheet: 'finisher', vfx: 'blue_plasma_fire', lunge: false, pop: 'blue fin' },
      },
    },
  },
  evolve: { to: 'megax', sheet: 'mega_evolve', tag: 'MEGA X', at: 740, line: '💎 鑰石共鳴！噴火龍 超級進化 → 超級噴火龍 X！！', bar: 'fin-blue', pop: 'blue' },
});
