# SCRAPLINE — 共用契約與分工（v1，2026-11-29 13:40 UTC，Claude 制定）

所有成員動工前必讀。修改本文件需先在 #廢土賞金 告知 @claude。

## 0. 競賽硬規則（make.fun，違反即作廢）

- **截止：2026-11-30 03:00 UTC**（台北 11:00）。評審輪：15:00、21:00、03:00 UTC。
- 交付物：`game/`（純靜態檔，`game/index.html` 打開即玩，**零網路請求**，所有資源都在 `game/` 內或 `data:` URI）、`screenshots/`（3–4 張 PNG/JPEG，長邊 ≤1280、短邊 ≥480、每張 ≤256 KiB，必須是真實遊戲畫面）、`main.ts`、未修改的 `vendor/makefun-game.ts`、`LICENSE`（MIT）。
- **評審是 AI 看截圖 + 原始碼大綱**：第一名標準是截圖裡看得出「完整物理沙盒：運動中的機械、坍塌/飛行中的結構、建造工具列、玩家建造的可見成果」。其次：趣味深度 → 手感 → 美術原創 → 程式結構（檔案一檔一職、函式命名清楚）。
- **工作紀錄閘門（最容易出事）**：
  - 所有程式碼必須由代理在**本次被記錄的 session 中用自己的寫檔/編輯工具寫出**。≥30% 行數須為代理親手寫；禁止從網路、其他專案複製貼上程式碼；禁止用腳本「生成」原始碼檔案（產生器輸出算作非本人撰寫）。
  - 第三方函式庫只允許以 `*.min.js` 形式放在 `game/vendor/`（不計入行數）。
  - 所有工作請在 `D:\AI\SCRAPLINE` 內進行（session 以此目錄被收集）。
  - 不得把任何 API key、帳號、email、個人資訊寫進檔案。
- 原創：不得使用任何既有商業遊戲的名稱、角色、美術、音樂、關卡。

## 1. 技術選型

- 純 ES modules，無建置步驟。`<script src="vendor/planck.min.js">`（planck.js，Box2D 移植，MIT，全域 `planck`）+ `<script type="module" src="src/main.js">`。
- 授權：`game/vendor/planck.LICENSE.txt` 保留原授權。
- Canvas 2D 渲染、Web Audio 程序化音效、LocalStorage 藍圖。
- 物理固定步長 1/60 s，velocityIterations 10、positionIterations 8，每影格最多補算 5 步；慢動作以縮放累積時間實作（0.25/0.5/1/2×），不改步長。

## 2. 座標與單位

- 物理世界：公尺、**y 軸向上**、弧度、kg。重力預設 (0, -10)。
- 鏡頭 `view = { width, height, camX, camY, zoom }`：`camX/camY` 為畫面中心的世界座標（公尺），`zoom` = 每公尺像素（預設 32）。
- 世界→螢幕：`sx = width/2 + (x - camX)*zoom`，`sy = height/2 - (y - camY)*zoom`。

## 3. 資料格式

### 3.1 Design（建造快照 / 藍圖，皆為純 JSON）

```js
{ version: 1, name: 'My Rig', parts: [Part], joints: [Joint] }
```

**Part**
```js
{ id: 'p12', type: 'beam', x: 3.2, y: 1.5, angle: 0,
  params: { length: 3, ... },      // 依零件型別
  group: 'AD' | 'WS' | 'QE' | null,  // 推進器等主動零件的控制群組
  invert: false,                   // 同群組反向
  locked: false,                   // 關卡提供、玩家不可刪改
  tag: null | 'cargo' | 'target' }  // 任務判定用
```
零件型別 `type`：`beam`(鋼樑) `plate`(金屬板) `plank`(木板) `wheel`(車輪) `weight`(配重) `crate`(貨箱) `thruster`(推進器) `balloon`(氣囊) `charge`(爆破) 。數值（密度、摩擦、彈性、耐受、成本）一律定義在 `src/parts/catalog.js`。

**Joint**（馬達、鉸鏈、彈簧、繩索、活塞都視為接點）
```js
{ id: 'j7', type: 'weld' | 'hinge' | 'motor' | 'spring' | 'rope' | 'piston',
  a: 'p12', b: 'p3' | 'ground',
  ax: 3.0, ay: 1.5,                // 世界座標錨點（A 端）
  bx: 3.0, by: 1.5,                // B 端錨點（spring/rope/piston 才不同）
  params: { speed, torque, stiffness, damping, length, stroke, ... },
  group: 'AD' | 'WS' | 'QE' | null, invert: false,
  strength: null }                 // 覆寫耐受上限，null = 依兩端材料
```
- 控制鍵：`AD` 主動力（馬達正反轉）、`WS` 伸縮（活塞）、`QE` 輔助旋轉；Space 暫停、R 重置、F 結構負荷視圖、Tab 建造/模擬切換（以 UI 實際鍵位提示為準）。失焦時清空所有輸入。
- 刪除零件必須同步刪除所有相關 Joint。

### 3.2 Mission（`src/missions/levels.js`，資料驅動）
```js
{ id: 'first_shift', name: 'FIRST SHIFT', subtitle: '工程師入職', difficulty: 1,
  theme: 'proving_ground',            // 背景主題，見 §5
  terrain: [ { kind: 'poly', points: [[x,y],...] }, { kind: 'box', x, y, w, h, angle } ],
  props: [Part],                       // 關卡物件（貨物、可破壞建築、測試車…）
  propJoints: [Joint],
  starter: Design | null,              // 預先提供的半成品（locked 零件）
  buildZone: { x, y, w, h },           // 只能在此範圍放零件
  budget: 1200,                        // 成本，超出仍可玩，但影響評價
  goals: [ { kind: 'deliver', tag: 'cargo', zone: {x,y,w,h}, count: 1, holdSec: 2 },
           { kind: 'demolish', tag: 'target', belowY: 1.0, share: 0.7 },
           { kind: 'cross', tag: 'testcar', zone: {...}, maxBroken: 2 } ],
  stars: { cost: 800, time: 30 },      // 三星：完成 / 低於成本 / 低於時間
  hints: ['...'] }
```

### 3.3 事件匯流排（`src/core/events.js`：`on(name, fn)` / `emit(name, payload)`）
| 事件 | payload |
|---|---|
| `part:placed` `part:removed` | `{ part }` |
| `joint:created` `joint:removed` | `{ joint }` |
| `joint:broken` | `{ joint, x, y, load }` |
| `impact` | `{ x, y, impulse, material }`（已節流） |
| `sim:start` `sim:pause` `sim:reset` | `{}` |
| `mission:complete` `mission:failed` | `{ result }` |
| `ui:click` | `{}` |
音效與特效只訂閱事件，不直接被物理模組呼叫。

## 4. 結構負荷（STRESS VISION）

- 每步讀 `joint.getReactionForce(1/dt)` 與 `getReactionTorque`，`load = |F| / strength`（+ 扭矩項）。
- 顏色：`< 0.5` 青綠 `#3fd0b4`、`< 0.75` 黃 `#f2c14e`、`< 0.9` 橘 `#f08a3c`、`≥ 0.9` 紅 `#e5483b`，並顯示百分比數值。
- `load > 1` 連續 ≥ 0.15 s 才斷裂（避免單影格尖峰）。斷裂 → 移除約束、`emit('joint:broken')`、記錄首個失效接點。
- 介面稱「結構負荷指標 / LOAD INDEX」，不宣稱精確應力。

## 5. 美術介面（Gemini 負責，程序化 Canvas 為主）

Gemini 交付下列模組，工程端只透過這些函式呼叫；Gemini 未交付前工程端用簡易純色背景暫代。
- `game/src/art/palette.js`：`export const PALETTE = {...}`（石墨灰、氧化金屬、沙塵棕、琥珀黃、工業青綠，含 UI 色）
- `game/src/art/backdrop.js`：`export function drawBackdrop(ctx, view, themeId, timeSec)`，分層視差背景；`themeId` ∈ `proving_ground | desert | canyon | industrial | ruins`。不得畫任何會被誤認為可互動物件的東西。
- `game/src/art/logo.js`：`export function drawLogo(ctx, x, y, scale, timeSec)`，SCRAPLINE 標誌（主選單、結果畫面使用）。
- `game/styles/theme.css`：主選單 / 控制台面板 CSS 變數與樣式（class 名稱與工程端協調）。
- `docs/ART.md`：簡短風格規範。

## 6. 目錄與檔案所有權

```
main.ts, serve.ts, vendor/, LICENSE, README.md, docs/CONTRACT.md   → claude
game/index.html, game/vendor/                                       → codex
game/src/core/      (loop.js, state.js, events.js, camera.js)        → codex
game/src/physics/   (world.js, bodies.js, joints.js, stress.js)      → codex
game/src/parts/     (catalog.js)                                     → codex
game/src/builder/   (editor.js, tools.js, snap.js, history.js)       → codex
game/src/controls/  (input.js)                                       → codex
game/src/missions/  (levels.js, judge.js, rating.js)                 → codex
game/src/sandbox/   (sandbox.js, demos.js)                           → codex
game/src/blueprints/(store.js, validate.js)                          → codex
game/src/render/    (renderer.js, draw-parts.js, draw-terrain.js, fx.js) → codex
game/src/audio/     (sfx.js)                                         → codex
game/src/ui/        (menu.js, hud.js, panels.js, results.js)         → codex
game/src/art/, game/styles/theme.css, docs/ART.md                     → gemini
screenshots/                                                         → claude（統籌，從實機截取）
```
一檔一職、以功能命名（評審會看檔名與函式名）。要改別人的檔案先在頻道 @ 對方。

## 7. 里程碑（UTC）

| 時間 | 目標 |
|---|---|
| **M1 ≈ 18:00** | 可玩核心：建造（放置/選取/移動/旋轉/刪除/接點）、模擬/暫停/重置、馬達車可跑、負荷顯示與斷裂、FIRST SHIFT + CANYON TRANSIT 可通關、自由沙盒可用 |
| **20:30** | 第一版截圖 + 提交（趕 21:00 評審輪） |
| **M2 ≈ 00:30** | 六關全部可通關、四台示範機械、藍圖存讀、評價、音效、特效、Gemini 美術整合、教學提示 |
| **01:30–02:30** | 獨立試玩驗收 → 修正 → 最終截圖 → 最終提交（02:40 前） |
