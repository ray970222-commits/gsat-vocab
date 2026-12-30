# 角色交件格式（給畫圖的 Antigravity 看）

## 放哪裡、什麼順序

1. 建立資料夾 `asset-pipeline/incoming/<角色英文代號>/`。代號只能用小寫英文和數字，例如 `gengar`。
2. 放進所有圖片（可以再放一層 `sheets/`）。
3. 放 `INSTRUCTIONS.md`（繁體中文）。
4. 放 `spec.json`（UTF-8）。
5. **確定前面全部存完，最後才建立空白檔案 `READY`**（沒有副檔名）。監聽程式看到 `READY` 就會開始搬檔案，太早建會抓到不完整的圖。

建了 `READY` 之後不要再動這個資料夾。匯入成功會搬到 `done/`；失敗會搬到 `failed/`，原因在裡面的 `error.log`。

不可以用的代號（現有角色）：`pikachu` `pikay` `charizard` `megax` `eevee` `sylveon` `mewtwo` `finalboss` `mimikyu` `darkrai`

## 圖片

- 畫風照 `asset-pipeline/style_board.png`。
- 一張圖一個動作，排成等大的格子，順序是由左到右、由上到下。**招式、受傷、倒地、進化都要 3×3（9 格）**，待機、飛行物、爆炸可以用 2×2。只有 4 格的招式看起來會一頓一頓的。想更順可以分成兩張（共 18 格），寫在 `images` 裡依序接起來。
- 9 格要平均分配：預備 2～3 格、出手和打中 2～3 格、收招 3～4 格。相鄰兩格的姿勢不要差太多，第一格和最後一格要接近待機姿勢。
- 格子之間不要畫線、不要留字、不要編號。角色和特效都不能碰到格子邊界，四周至少留一成空白。
- **同一個角色在每張圖裡的大小要一樣，腳要踩在同一個高度。** 跳起來的格子就畫在比較高的地方，並在 `air` 註明是第幾格。
- 背景用純色：身上沒有綠色就用綠幕 `#00FF00`；身上有綠色改用洋紅 `#FF00FF`。身上兩種都有才用純白底。不要漸層、不要陰影、不要地板。
- 煙霧、光暈、半透明特效只能用綠幕、洋紅幕或透明背景的 PNG，不可以用白底。
- **玩家角色面向右邊，BOSS 面向左邊。**
- 飛行物（光球、光束）和爆炸要另外一張圖，不要畫在角色的格子裡。
- 每格建議 512×512 以上。

## 需要的動作

**玩家角色**，每個型態都要：`idle` 待機（4 格，手腳位置幾乎不變，只有呼吸和飄動）、`hurt` 受傷、`ko` 倒地（最後一格躺平），以及四個招式 `light`（答得慢）、`med`（中等）、`crit`（快）、`fin`（終結技，可以跟 `crit` 用同一張圖）。會進化的話還要一張 `evolve` 進化動畫，加上進化後型態的整套動作。

**最終 BOSS**：`idle`、`enter` 登場、`awaken` 半血覺醒、`rage` 覺醒後的待機、`hurt`、`hurt_big` 重傷、`ko`，加上至少兩招攻擊，其中一招當大招。`hurt_big` 可以跟 `hurt` 共用、`rage` 可以跟 `idle` 共用（用 `alias`）。

**第一關小 BOSS**（`"role": "mid"`，每場跟超夢平均輪替）：`idle`、`enter` 登場、`hurt`、`ko`，加上至少兩招攻擊，其中一招當大招。不用畫 `rage` 和 `hurt_big`。用到下面的機制時再加：

- 打瞌睡：`sleep` 從站著到睡著，`nap` 睡著時重複播的 2 格。兩個可以用同一張圖，用 `order` 分別挑格子（見下面的範例），不用另外畫。
- 滿血噴水：`awaken` 洩壓換氣，最後一格接回 `idle`。

`opener` 是超夢專用，不能用；要做第一關的 BOSS 一律寫 `mid`。

## spec.json

`//` 後面是說明，實際檔案裡不能有註解。

```jsonc
{
  "id": "gengar",                               // 跟資料夾名稱一樣
  "role": "final",                              // player 玩家角色，mid 第一關小 BOSS，final 最終 BOSS
  "name": { "zh": "耿鬼", "ja": "ゲンガー" },     // 日文要用寶可夢官方名稱；不確定就只寫 zh
  "forms": [                                     // 玩家角色會進化就寫兩個；BOSS 只有一個
    {
      "id": "gengar",                            // 第一個型態跟角色代號一樣，進化型態取新代號
      "facing": "left",                          // 玩家 right，BOSS left
      "height": 255,                             // 待機時的身高。現有角色約 250～310
      "sheets": [
        { "name": "idle", "image": "sheets/idle.png", "grid": [2, 2], "dur": [420, 260, 420, 260] },
        { "name": "hurt", "image": "sheets/hurt.png", "grid": [2, 2], "dur": [70, 90, 140, 120] },
        { "name": "hurt_big", "alias": "hurt" },
        { "name": "ko", "image": "sheets/ko.png", "grid": [3, 3], "fps": 9, "emptyFinalFrame": true },
        { "name": "ball", "image": "sheets/ball.png", "grid": [3, 3], "fps": 12, "air": [2, 3] },
        { "name": "orb", "image": "sheets/orb.png", "grid": [1, 1], "type": "shot", "scale": 0.4 },
        { "name": "boom", "image": "sheets/boom.png", "grid": [2, 2], "type": "boom" }
      ]
    }
  ],
  "moves": [                                     // 招式。hit 是第幾格打中（從 0 算）
    { "name": { "zh": "暗影球", "ja": "シャドーボール" }, "sheet": "ball", "hit": 6, "shot": ["orb", 4, 6], "boom": "boom", "use": "大招" }
  ],
  "traits": [ { "name": { "zh": "" }, "effect": "" } ],   // 特性，效果用百分比或倍率描述
  "balance": "傷害、血量跟現有最終 BOSS 一樣"               // 用跟現有角色比較的方式描述，不要寫固定數字
}
```

| 欄位 | 意思 |
| --- | --- |
| `image`／`images` | 一張圖／依序接起來的多張圖 |
| `grid` | `[幾欄, 幾列]` |
| `frames`、`order` | 只用前幾格；或指定播放順序，例如 `[0,1,2,1]`（從 0 算） |
| `dur`、`fps` | 每格幾毫秒；或每秒幾格（預設 12） |
| `background` | `auto`（預設，自己看圖的邊緣判斷）、`white`、`none`；要指定顏色就再加 `key: "00FF00"` |
| `glow` | 這張圖有半透明的光暈、煙霧時寫 `true`，去背會保留原本的顏色和透明度（要用綠幕或洋紅幕） |
| `glowOnly` | 只有這幾格用 `glow`，例如 `[7, 8, 9]`（從 0 算）；其他格子的身體邊緣才不會變虛線 |
| `holes` | 白底才要：被身體圍起來的白色背景，`[第幾格, x, y]`，x、y 是 0～1 的位置 |
| `feather` | 光芒或光柱頂到格線時慢慢變淡，不留直邊：`[[第幾格, 左, 上, 右, 下]]`（0～1 的寬度） |
| `despill` | 深色煙霧帶到幕布的顏色時寫 `true`，會整張清掉；角色身上有這個顏色就不能用 |
| `type` | `body` 角色（預設）、`shot` 飛行物、`boom` 爆炸 |
| `air` | 騰空的格子，不會被拉回地面 |
| `emptyFinalFrame` | 最後一格本來就是空的（例如消失） |
| `scale` | 這張圖比待機圖大或小時的修正倍率 |
| `zoom` | 只有某幾格大小不對時的修正倍率：`{"0": 1.3}`（從 0 算） |
| `outline` | 深色角色在暗場景看不清楚時，身體邊緣墊一圈淡光：`{"color":"#cdd6ff","size":3.5,"alpha":0.95}`。寫在型態上就是全部動作都加；寫在動作上可以加 `skip: [0]` 跳過某幾格 |
| `mirror` | 圖畫反了，要左右翻 |
| `alias` | 直接共用另一個動作的圖 |

### 第一關小 BOSS 的寫法

整份結構跟上面一樣，`role` 寫 `mid`，再加 `mechanic`。數值跟超夢比（超夢血量 130、答錯 22、時間到 26），寫倍率；`[答錯, 時間到]` 可以分開寫。

```jsonc
// 卡比獸：打瞌睡
"role": "mid",
"mechanic": { "type": "nap", "hpRate": 1.15, "hitRate": [0.82, 0.92], "at": 0.5, "heal": 0.15, "bonus": 1.35 },
// forms[0].sheets 裡，同一張 sleep 圖切成兩個動作
{ "name": "sleep", "image": "sheets/sleep.jpg", "grid": [3, 3], "order": [0, 1, 2, 3, 4, 5, 6] },
{ "name": "nap", "image": "sheets/sleep.jpg", "grid": [3, 3], "order": [5, 6], "dur": [900, 900] }

// 吼吼鯨：滿血噴水。hitRate 是血量一半以上，ventRate 是洩壓之後
"role": "mid",
"mechanic": { "type": "vent", "hpRate": 1.12, "hitRate": [1.14, 1.15], "ventRate": [0.77, 0.85] }
```

- `nap`：血量第一次降到 `at` 以下時睡著，回復最大血量的 `heal`，睡 1 題，整場只有一次。下一題快速答對，那一擊的傷害乘上 `bonus`；中速、慢速答對照平常傷害；答錯或時間到，BOSS 會醒來反擊。不管哪一種，答完就醒。
- `vent`：血量降到一半以下時播 `awaken`，之後反擊變弱。
- 兩個機制都在半血觸發，不能一起用。
- 建議 `.png`。`.jpg` 可以用，但綠幕邊緣會有雜色，去背較難乾淨。

- 沒寫 `mechanic` 也可以，把效果和倍率寫清楚在 `traits`，匯入時會照著填；打瞌睡的整張圖寫成 `awaken` 也收，匯入時會自己拆成 `sleep` 和 `nap`。

## INSTRUCTIONS.md

用繁體中文寫清楚：每個動作在演什麼、哪一格出手或打中、飛行物從身體哪裡射出、想要的節奏和重量感、特性怎麼運作、哪些東西一定要保留。看圖和 `spec.json` 看不出來的都寫在這裡，匯入的 Claude 看不到你們的對話。

引擎現在做得到的特性：答對回血、撐住致命傷、進化、傷害／血量倍率、BOSS 偽裝擋第一擊、BOSS 縮短下一題時間並追加扣血、半血後變強、第一關小 BOSS 的打瞌睡（`nap`）和滿血噴水（`vent`）。其他全新的機制，自動匯入會停下來並寫進 `error.log`，要由使用者另外請 Claude 改引擎。
