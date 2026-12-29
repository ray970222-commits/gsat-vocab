// 烈咬陸鯊：最終 BOSS。血厚，答太慢會吃虧，但不會縮短作答時間
BattleCharacters.add({
  id: 'garchomp', role: 'final', order: 3, char: 'garchomp',
  name: '烈咬陸鯊', hpRate: 1.1, hitRate: 1.08, rageRate: 0.9, // 血量 220；答錯 24、時間到 30；半血後 1.5 × 0.9＝1.35 倍
  tag: ['粗糙皮膚', '粗糙皮膚・沙隱'],
  awaken: '「沙隱怒火」覺醒！攻擊變強，還會閃避中慢速攻擊！', burst: 4,
  glow: 'sandy', // 半血後身後的沙色光暈
  // 粗糙皮膚：慢速打中會被反震（進化前、進化後各扣多少）
  recoil: { base: 8, evolved: 10, text: { tag: '粗糙皮膚！', line: '粗糙皮膚反震！損失 {n} HP！', slow: '⚠ 太慢會被反震！' } },
  // 沙隱：半血後，中速和慢速有這個機率被閃掉；快速必中
  evade: { odds: 0.25, text: { tag: '被沙隱閃避！', line: '烈咬陸鯊藏進沙塵！連對照樣累計！', slow: '🌪 可能被沙隱閃避！' } },
  style: 'frames', big: 'meteor',
  moves: {
    claw: { name: '龍爪', sheet: 'claw', odds: [3, 2], hit: 4, stop: 0.055, dash: [100, 480, 650, 1250], reach: 0.75 },
    // drop：打中時扣幾層連對進度
    meteor: { name: '流星群', sheet: 'meteor', odds: [1, 3], hit: 4, shot: ['meteor_orb', 4, 5], boom: 'meteor_boom', stop: 0.07, drop: 1, dropLine: '流星群的衝擊震落了連對進度！' },
  },
  ja: {
    name: 'ガブリアス',
    tag: ['さめはだ', 'さめはだ・すながくれ'],
    awaken: 'すながくれ はつどう！こうげきも つよくなった！',
    recoil: { text: { tag: 'さめはだ！', line: 'さめはだで {n}ダメージを うけた！', slow: '⚠ おそいと さめはだで ダメージ！' } },
    evade: { text: { tag: 'すながくれ！', line: 'ガブリアスは こうげきを かわした！れんぞくは つづく！', slow: '🌪 すながくれで よけられるかも！' } },
    moves: {
      claw: { name: 'ドラゴンクロー' },
      meteor: { name: 'りゅうせいぐん', dropLine: 'りゅうせいぐんの しょうげきで れんぞくが とぎれた！' },
    },
  },
});
