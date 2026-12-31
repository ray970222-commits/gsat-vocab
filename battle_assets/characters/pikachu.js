// 皮卡丘 → 噴火龍 Y 披風
BattleCharacters.add({
  id: 'pikachu', role: 'player', order: 1,
  card: { icon: '⚡', tag: '3 連擊進化 Y', moves: '電光一閃・電球・十萬伏特｜3 連擊變身噴火龍 Y 披風！', trait: '特性（進化後）：主角光環，每隻 BOSS 可撐住 1 次致命傷，剩 1 HP 時攻擊 +50%' },
  bigCanvas: [576, 524, 64, 128], // 噴火龍虛影很大：畫布寬、高、左邊和上面多留的空間
  size: 0.9, // 體型嬌小：畫面上縮小一成（進化前後都是）；噴火龍虛影的圖已經放大補回來，看起來跟原本一樣大
  forms: {
    pikachu: {
      name: '皮卡丘', sub: 'Lv.50', icon: '⚡', power: 1,
      breath: { t: 2.2, up: 1, dn: 0.3, deep: 4 }, // 平常 1→2→4，第 4 次才瞇眼
      moves: {
        light: { name: '電光一閃', sheet: 'quick_attack', vfx: 'speed_dash', dash: [140, 415, 545, 960], len: 1286, pop: 'light', hint: '💨 電光一閃' },
        med:   { name: '電球', sheet: 'electro_ball', vfx: 'electric_orb', lunge: false, pop: 'crit', hint: '🟡 電球！' },
        crit:  { name: '十萬伏特', sheet: 'thunderbolt', vfx: 'electric_bolt', lunge: false, pop: 'crit', hint: '⚡ 十萬伏特！' },
        fin:   { name: '超載雷雲・十萬伏特', sheet: 'finisher', vfx: 'thunder_storm', lunge: false, pop: 'crit fin' },
      },
    },
    // 噴火龍 Y 披風型態。hit＝第幾格打中（從 0 算）；cast＝[第幾格放特效, 特效毫秒]
    pikay: {
      evolved: true, power: 1,
      name: '皮卡丘・噴火龍 Y', short: '皮卡丘 Y', sub: 'MEGA Y', icon: '🔥', burn: 'fire',
      breath: { t: 2, up: 1, dn: 1 },
      blend: { all: 0.03, to: { stand: 0.08, hurt: 0.01 } }, // 收招已經補過中間格
      // 主角光環：每隻 BOSS 可以撐住幾次；剩 1 HP 時的傷害倍率；marks＝第幾格著地、發光、喊台詞
      endure: { times: 1, lastStand: 1.5, name: '主角光環', icon: '⚡', sheet: 'aura', marks: { thud: 2, charge: 5, say: 7 }, line: '主角光環發動！皮卡丘撐住了，剩下 1 HP！' },
      // 第 4 格肚皮著地；超夢的念力會先把人舉起再摔下，從往前撲那格接，才不會像落地兩次
      ko: { thud: 3, lifted: 2 },
      moves: {
        light: { name: '強化衝撞', sheet: 'tackle', vfx: 'heat_tackle', cast: [9, 700], hit: 9, stop: 0.05, dash: [190, 560, 710, 950], len: 1255, pop: 'light', hint: '💨 強化衝撞' },
        med:   { name: '日輪烈焰電球', sheet: 'orb', vfx: 'solar_orb', cast: [8, 720], hit: 11, boom: 'boom', pop: 'fire', hint: '☀️ 日輪烈焰電球！' },
        crit:  { name: '噴火龍 Y 虛影・爆炸烈焰電擊', sheet: 'strong', tall: 1260, vfx: 'fire_beam', cast: [8, 1000], hit: 12, pop: 'fire', hint: '🔥 噴火龍 Y 虛影！' },
        fin:   { name: '極焰電神雷鳴', sheet: 'strong', tall: 1260, vfx: 'flame_dive', cast: [7, 1000], hit: 12, pop: 'fire fin' },
      },
    },
  },
  evolve: { to: 'pikay', pre: 'stand', sheet: 'evolve', from: 'pikay', tag: 'MEGA Y', flash: 4, at: 1500, line: '🔥 進化石共鳴！皮卡丘 進化 → 噴火龍 Y 披風型態！！', bar: 'fin', pop: 'fire' },
});
