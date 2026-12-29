// 達克萊伊：最終 BOSS。新 BOSS 照這份的格式寫
BattleCharacters.add({
  id: 'darkrai', role: 'final', order: 2, char: 'darkrai',
  name: '達克萊伊', hpRate: 1, hitRate: 1, rageRate: 1, // 相對於 _registry.js 裡最終 BOSS 基準的倍率
  canvas: [624, 424, 200, 40], // 光束要伸到玩家面前才需要：畫布寬、高、左邊和上面多留的空間
  tag: ['暗黑夢魘', '噩夢領域・強化'], // 名字旁的狀態標籤：[平常, 半血後]
  awaken: '達克萊伊展開了『噩夢領域』！攻擊大幅強化！', burst: 4, // 覺醒動畫第幾格爆發
  koCool: 2, // 倒地第幾格起不要被火焰染成橘色（化成黑煙）
  // 噩夢：下一題剩幾成時間（半血後）、連錯追加扣最大血量的比例
  dream: { slow: 0.8, slowRage: 0.75, bite: 0.05, text: { screen: '噩夢 -{n}% 時間', wake: '突破噩夢！', wakeSub: '作答時間恢復正常！', bite: '夢魘侵蝕', biteLine: '暗黑夢魘發動！額外扣除 {n} HP！' } },
  style: 'frames', big: 'void', // big：時間到、半血後第一次反擊、終結時固定用的大招
  // 各招出現的比重 odds：[前半段, 半血後]。hit＝第幾格打中；shot＝[圖, 第幾格射出, 第幾格飛到]
  moves: {
    void: { name: '暗黑洞', sheet: 'void', odds: [1, 3], hit: 11, shot: ['orb', 8, 9], boom: 'boom', stop: 0.07 },
    pulse: { name: '惡之波動', sheet: 'pulse', odds: [3, 2], hit: 4, stop: 0.055, dash: [40, 270, 560, 780], reach: 0.99 },
    sneak: { name: '影子偷襲', sheet: 'sneak', odds: [3, 2], hit: 4, stop: 0.055, dash: [100, 330, 580, 800], reach: 0.5, slash: 'soft_impact' }, // slash：近身揮擊的特效和風聲
  },
});
