# 學測英文單字對戰模式 — 交接文件（給下一位 AI）

> 最後更新：2026-12-28 19:45（UTC+8）
> 目標儲存庫：`https://github.com/ray970222-commits/gsat-vocab`（「學測單字本」純靜態繁體中文 PWA）
> 圖片與精靈表路徑（本次已上傳至本儲存庫）：`battle_assets/v6_sheets/`（共 27 組 384×384 高畫質連續動作精靈表 + `manifest.json`）與 `battle_assets/battle_vfx.js`

---

## 一、學測英文單字對戰模式完整設計規格

使用者希望在「學測單字本（`gsat-vocab`）」原有的**測驗／挑戰背誦單字區**中加入「動漫級寶可夢對戰」視覺與計時機制（同時所有角色與動畫素材保留模組化，未來要複用到使用者的日語學習網站）：

1. **出戰角色與對手**：
   - **玩家可自由選擇出戰角色**：**皮卡丘（Pikachu）** 或 **噴火龍（Charizard）**
   - **固定對手（學測 BOSS）**：**超夢（Mewtwo）**（`HP 130`，玩家 `HP 100`）
2. **超級進化機制（噴火龍專屬）**：
   - 選擇噴火龍出戰時，**連續答對 3 題（3-Combo）**會自動觸發 **36 幀超級進化動畫**，進化為 **超級噴火龍 X（Mega Charizard X）**：
     - 回復 `+20 HP`
     - 全套招式切換為蒼藍烈焰系：`蒼炎龍爪`（輕）、`龍之波動`（中）、`蒼藍閃焰衝鋒`（強）、`終結技・蒼藍爆炸烈焰`（K.O.）
3. **各題型倒數計時與答題速度分級**：
   - **選擇題（看句子選意思 `mean`）**：倒數 **10 秒**
   - **打字拼字／填空／詞形題（`spell`、`fill`、`form`）**：倒數 **30 秒**
   - **越快答對、招式越強越痛**（頂部進度條隨時間遞減並標示三段分界）：
     - 剩餘時間 `> 66%`：**強招／會心一擊**（皮卡丘：`十萬伏特`；噴火龍：`大字爆炎`；超級噴火龍 X：`蒼藍閃焰衝鋒`）
     - 剩餘時間 `33%–66%`：**中招**（皮卡丘：`電球`；噴火龍：`噴射火焰`；超級噴火龍 X：`龍之波動`）
     - 剩餘時間 `< 33%`：**輕招**（皮卡丘：`電光一閃`；噴火龍：`龍爪`；超級噴火龍 X：`蒼炎龍爪`）
     - **答錯或時間到**：由**超夢反擊**（`精神強念／波導彈`，血量歸零時發動終結技 `精神擊破`）
4. **最後一擊（Finisher）與 K.O. 動畫**：
   - 只要該擊使任一方血量歸零，自動觸發**終結技特寫 + 微慢動作（不拖慢節奏）+ 專屬倒地 K.O. 動畫**（4 隻角色皆已做好獨立 35 幀 K.O. 動畫）。
5. **5 座動態物理戰鬥場地（由 Claude 製作，已整合於本機預覽版）**：
   - `volcano`（火山熔岩）、`stadium`（雷雨競技場）、`cosmic`（宇宙遺跡）、`forest`（水晶森林）、`canal`（水都廣場）
   - 支援鏡頭跟隨 `setCameraFocus()`、大招場景爆發 `burst()`、地面視差 `--bg-floor-x/y`（水都廣場角色站位需抬高至 `bottom: 22%` 避免踩到台階）。

---

## 二、目前已完成的全部項目（100% 完工）

### 1. 全 4 隻角色 384×384 高畫質連續動作精靈表（已上傳至 `battle_assets/v6_sheets/`）
全部皆由 **3×3（每張 9 格高畫質）** 來源製作（單招最高 **4×3×3 = 36 格純手繪**），經過**自適應去背 + 清除封閉白洞 + 核心軀幹高斯錨點穩定（消除了火焰延伸時身體左右亂跳）+ 4 通道雙向光流補間**，以 `384×384` 單格打包為 6×6／6×4 精靈表，規格全寫在 `battle_assets/v6_sheets/manifest.json`：

| 角色 | 檔案與幀數（全部 `fw: 384, fh: 384`） |
| :--- | :--- |
| **皮卡丘 (`pikachu`)** | `pikachu_idle.png` (24f), `pikachu_quick_attack.png` (36f 純手繪), `pikachu_electro_ball.png` (36f 純手繪), `pikachu_thunderbolt.png` (36f), `pikachu_finisher.png` (36f), `pikachu_ko.png` (35f) |
| **超夢 (`mewtwo`)** | `mewtwo_idle.png` (24f), `mewtwo_psychic.png` (35f 波導彈), `mewtwo_finisher.png` (35f 精神擊破), `mewtwo_ko.png` (35f) |
| **噴火龍 (`charizard`)** | `charizard_idle.png` (24f), `charizard_dragon_claw.png` (36f 純手繪), `charizard_flamethrower.png` (36f 純手繪), `charizard_fire_blast.png` (36f 純手繪), `charizard_finisher.png` (36f 純手繪), `charizard_mega_evolve.png` (36f 純手繪超級進化), `charizard_ko.png` (35f) |
| **超級噴火龍 X (`megax`)** | `megax_idle.png` (24f), `megax_blue_claw.png` (36f 純手繪), `megax_flare_blitz.png` (35f), `megax_dragon_pulse.png` (36f 純手繪), `megax_finisher.png` (36f 純手繪), `megax_ko.png` (35f) |

### 2. WebGL 技能特效引擎（已上傳至 `battle_assets/battle_vfx.js`）
- 支援 `electric`（9 層錐形動畫閃電 + 淡青白電芯）、`fire`（WebGL 4 層賽璐璐橘金烈焰）、`dragon`（翠綠龍氣）、`bluefire`（12 色階蒼藍烈焰）、`psychic`（紫羅蘭念力火幕 + 3D 二十面體浮空碎石 + 地面能量環）。
- 舊版會跟 WebGL 打架的 2D 螺旋光環與方形爆炸 PNG 皆已移除，終結技命中時間點已對齊 `460ms`。

### 3. 本機完整三合一預覽版與素材備份（使用者電腦本機路徑）
- **本機共用素材庫（供未來日語網站複用）**：`C:\Users\User\.gemini\antigravity\scratch\pokemon-battle-assets\`
  - `hd_3x3_sheets/`（全套原始 3×3 高畫質圖）
  - `v6_sheets/`（全套 384×384 精靈表 + `manifest.json`）
  - `v6_frames/`（全部分割好的單張透明 PNG 影格）
  - `stage_bg/`（Claude 製作的 5 座動態物理場景 `BattleStageBG` v9）
  - `battle_vfx.js`、`index.html`（已三合一整合並通過 0 錯誤實機驗證的預覽版）
- **桌面捷徑資料夾**：`C:\寶可夢圖片\影片使用素材_v7\`（已同步所有原始大圖、384×384 精靈表、`stage_bg/`、`battle_vfx.js`、`index.html`）
- **Claude 場景原始專案**：`C:\Claude_AI作品\我的網頁_最終版\對戰場景背景_GitHub版\battle-stage-bg\`

---

## 三、接下來還需要下一位 AI 處理的待辦事項

1. **將對戰模組正式合併進 `gsat-vocab` 根目錄的 `index.html`（正式版 PWA）**：
   - 目前三合一完整版在預覽檔（本機 `index.html`）已驗證 0 錯誤，但**尚未直接覆蓋改寫 `gsat-vocab` 正式首頁 `index.html`**（因為原版正式首頁包含完整 7000 學測單字本 `index.json`、發音音檔、片語、收藏、離線快取 Service Worker）。
   - 請把預覽版的對戰區塊（`SpritePlayer`、`BattleVFXEngine`、`BattleStageBG` v9、血條／連擊／超級進化／10s & 30s 倒數計時 UI）乾淨地整合進正式版 `index.html` 的「測驗」分頁，保留原本所有單字學習、收藏、發音與 PWA 離線功能。
2. **補上傳 Claude 的動態場景 `stage_bg/` 到 GitHub（若正式版要直接部署於 GitHub Pages）**：
   - 來源在本機 `C:\Claude_AI作品\我的網頁_最終版\對戰場景背景_GitHub版\battle-stage-bg\`（或 `pokemon-battle-assets\stage_bg\`），共 31 份輕量 `.webp/.jpg/.json` 資產。
3. **接上 Claude 新版技能特效（若使用者之後提供）**：
   - 使用者正請 Claude 擴充 `electric_orb`（電球投射）、`speed_dash`（白金衝撞）、`emerald_slash`（翠綠十字龍爪）、`transform_burst`（超級進化螺旋爆發）；拿到新版 `battle_vfx.js` 後直接替換並微調對位即可。
4. **手機版 RWD 與效能實測**：
   - 確認 384×384 精靈表 + WebGL 火焰 + 5 座動態場地在手機瀏覽器上能維持流暢（必要時於行動裝置啟用按需載入，只預載當前出戰角色與超夢的精靈表以加快首屏速度）。
