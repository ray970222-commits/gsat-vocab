// 卡比獸：第一關小 BOSS，跟超夢輪替。半血不加攻，改成打瞌睡回血
BattleCharacters.add({
  id: 'snorlax', role: 'mid', order: 1, char: 'snorlax', name: '卡比獸',
  hpRate: 1.15, hitRate: [0.82, 0.92], // 血量約 150；答錯約 18、超時約 24
  canvas: [624, 424, 200, 40], // 破壞光線要伸到玩家面前
  tag: ['貪睡', '熟睡中'],
  style: 'frames', big: 'beam',
  moves: {
    slam: { name: '泰山壓頂', sheet: 'slam', odds: [3, 3], hit: 5, stop: 0.06, dash: [150, 520, 900, 1220], reach: 0.6 },
    beam: { name: '破壞光線', sheet: 'beam', odds: [2, 2], hit: 5, shot: ['beam_orb', 4, 5], boom: 'beam_boom', stop: 0.07 },
  },
  // 打瞌睡：血量第一次降到 5 成以下，回血 15%、睡 1 題；快速答對直接打醒並造成 1.35 倍傷害
  nap: { at: 0.5, heal: 0.15, bonus: 1.35, healAt: 5, text: {
    name: '打瞌睡', sleep: '卡比獸睡著了！體力回復！', hint: '💤 快速答對：傷害 +35%', wakeTag: '破眠一擊！', wake: '趁牠睡著，狠狠打醒！', up: '卡比獸醒過來了！' } },
  ja: {
    name: 'カビゴン',
    tag: ['ねぼすけ', '爆睡中'],
    moves: {
      slam: { name: 'のしかかり' },
      beam: { name: 'はかいこうせん' },
    },
    nap: { text: {
      name: 'ねむる', sleep: 'カビゴンが 眠ってしまった！体力が回復した！', hint: '💤 素早く答えるとダメージ+35%', wakeTag: '眠りを破る一撃！', wake: '眠っている隙に、思いきり叩き起こせ！', up: 'カビゴンが 目を覚ました！' } },
  },
});
