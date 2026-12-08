# Little Noel

用 three.js 做的 3D 聖誕小島 Little Noel，可以在裡面散步、逛街、進屋。目前以「逛」為主，之後才遊戲化。

- 完整規格：`docs/spec.md`
- 分階段清單：`docs/roadmap.md`（一次只做一個階段，做完就打勾）

## 技術棧

- Vite + Vue 3（Composition API、`<script setup>`）+ Pinia
- three.js（3D 世界）
- JavaScript（暫不使用 TypeScript）
- 部署：GitHub → Cloudflare Pages

## 架構規則

- **3D 和介面分開**：`src/world/` 是純 JS 的 three.js 程式，不能 import Vue；`src/ui/` 是 Vue 元件，不直接操作 three.js 物件。
- **兩邊透過 Pinia 溝通**：`src/stores/` 放共用狀態（玩家位置、目前區域、日夜、設定值）。world 寫入、UI 讀取；UI 的操作（例如「傳送到市中心」）透過 store 的 action 交給 world 處理。
- **參數不寫死**：所有可以調整的數字（速度、距離、顏色、數量、時間）一律放在 `src/config/` 的設定檔，依用途分檔，例如 `movement.js`、`camera.js`、`world.js`、`time.js`、`style.js`。程式碼裡不要出現沒有名字的數字。
- **開發用調整面板**：開發模式（`import.meta.env.DEV`）時，用 lil-gui 顯示調整面板，可即時調 config 的數值；正式版不載入。
- **內容資料另外放**：地點、店名等世界內容放在 `src/data/`（例如 `places.js`），程式一律用 `id` 指地點，不寫死顯示名稱；招牌、地圖標籤、傳送清單都讀同一份資料。
- **分區懶載入**：各區域與室內用動態 `import()`，靠近或傳送時才載入。
- **模型素材**：目前全部用程式生成（three.js 基本幾何組合），不用 Blender。角色、動物、特色建築的外觀要包成獨立的模組（例如 `createPlayerModel()`），移動、碰撞、鏡頭等邏輯不依賴外觀，之後才能整個換成 Blender 的 `.glb`。程式生成的外觀夠用就好，不要過度精修。

## 工作方式

- 程式註解與介面文字（按鈕、設定、提示）使用繁體中文。
- 場景裡的名稱一律用英文：小鎮名稱、店名、招牌、路牌。
- 手機和電腦都要能操作；效能目標：手機 30fps 以上、電腦 60fps。
- 大的結構調整（換資料夾結構、加新套件）先說明理由，確認後再做。
- 規格有不清楚或彼此矛盾的地方，先提出來，不要自己猜。
