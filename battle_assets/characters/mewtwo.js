// 超夢：每場固定的第一隻 BOSS
BattleCharacters.add({
  id: 'mewtwo', role: 'opener', order: 1, char: 'mewtwo',
  name: '超夢', hp: 130, hit: { wrong: 22, timeout: 26 },
  breath: { t: 2.6, up: 0.2, dn: 0.8, deep: 4, dt: 3.4 }, // 平常手不舉起來，第 4 次才握拳深呼吸
  blend: { to: { barrier: 0.05, break: 0.05 }, from: { break: 0.08 } },
  strikes: {
    wrong: { name: '波導彈', sheet: 'psychic', vfx: 'shadow_orb' },
    timeout: { name: '精神強念', sheet: 'psychic', vfx: 'psychic_telekinesis' },
    finisher: { name: '精神擊破', sheet: 'finisher', vfx: 'mind_crush' },
  },
  icons: { fin: '🔮 ', timeout: '⏰ ' },
  // 念力屏障：整場一次。at 剩幾成血開盾、hits 中慢速要打幾下、weak 中慢速傷害倍率、backlash 快速破盾的額外傷害
  barrier: {
    at: 0.5, hits: 2, weak: 0.5, backlash: 10,
    pose: { intact: 'guard', cracked: 'crack' }, shield: 'shield', ownShield: ['guard', 'crack', 'barrier', 'break', 'ko'], // ownShield：圖裡已經畫了盾的動作
    text: {
      open: '超夢展開了念力屏障！快速答題可直接貫穿破盾！', intact: '屏障 2/2', cracked: '裂紋 1/2', weak: '屏障！傷害減半',
      crack: '念力屏障出現裂痕！再 1 擊破盾，快速答題可直接貫穿！', broken: '念力屏障碎裂了！', backlash: '念力屏障擊碎！反噬傷害 -{n} HP！', backlashTag: '反噬',
    },
  },
});
