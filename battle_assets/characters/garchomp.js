// 烈咬陸鯊：最終 BOSS。格式照 darkrai.js
BattleCharacters.add({
  id: 'garchomp', role: 'final', order: 3, char: 'garchomp',
  name: '烈咬陸鯊', hpRate: 1, hitRate: 1, rageRate: 0.8333, // 半血後傷害 1.5 × 0.8333 ≈ 1.25 倍，對應「沙隱怒火」描述
  tag: ['沙隱怒火', '沙暴覺醒・強化'],
  awaken: '烈咬陸鯊的「沙隱怒火」覺醒了！攻擊大幅強化！', burst: 4,
  // 龍之威嚇：只有大招流星群命中後，縮短下一題時間；下一題又答錯再追加扣血。比例跟達克萊伊的噩夢一樣
  dream: { only: 'meteor', slow: 0.8, slowRage: 0.75, bite: 0.05, text: { screen: '威嚇 -{n}% 時間', wake: '擺脫威嚇！', wakeSub: '作答時間恢復正常！', bite: '龍威侵蝕', biteLine: '龍之威嚇發動！額外扣除 {n} HP！' } },
  style: 'frames', big: 'meteor',
  moves: {
    claw: { name: '龍爪', sheet: 'claw', odds: [3, 2], hit: 4, stop: 0.055, dash: [100, 480, 650, 1250], reach: 0.75 },
    meteor: { name: '流星群', sheet: 'meteor', odds: [1, 3], hit: 4, shot: ['meteor_orb', 4, 5], boom: 'meteor_boom', stop: 0.07 },
  },
  ja: {
    name: 'ガブリアス',
    tag: ['すなかくれ', '砂塵覚醒・強化'],
    awaken: 'ガブリアスの「すなかくれ」が覚醒した！攻撃が大幅に強化！',
    dream: { text: { screen: 'いかく発動中 -{n}%', wake: '威嚇を振り切った！', wakeSub: '回答時間が元に戻った！', bite: '竜威侵食', biteLine: '『りゅうのいかく』発動！追加で{n}ダメージ！' } },
    moves: {
      claw: { name: 'ドラゴンクロー' },
      meteor: { name: 'りゅうせいぐん' },
    },
  },
});
