---
name: component-library
description: 修改 src/components/library 組件庫時使用：新增或修改 Chpt* 元件、D3 圖表、Excel 元件、檢視器，以及它們的文件頁、語系與測試。單純用現有元件做頁面時，只需要查 references/component-inventory.md。
---

# 組件庫開發

專案共用規則在根目錄的 `AGENTS.md`，這裡只寫修改組件庫時多出來的部分。

## 先決定要不要新增

1. 在 `references/component-inventory.md` 搜尋關鍵字。有相近的元件，就優先擴充它的 props 或 slot。
2. 符合以下兩點才放進組件庫：至少兩個地方會用到，而且不綁定特定公司的欄位或流程。
3. 只有一個專案會用的流程畫面，做成該專案的頁面。`src/examples/` 有可以複製修改的範例。

## 檔案位置

| 內容 | 位置 |
|---|---|
| 通用 UI、製造現場元件 | `src/components/library/ui/ChptXxx.vue` |
| 圖表 | `src/components/library/charts/XxxChart.vue`，先讀 `references/chart-patterns.md` |
| Excel、檢視器 | `src/components/library/excel/`、`viewer/` |
| 計算邏輯 | UI 放 `shared/xxx.ts`，圖表放 `charts/utils/xxx.ts` |
| 測試 | `tests/ui/`、`tests/charts/`、`tests/shared/` |
| UI 元件文件 | `src/views/docs/components/` 對應分類的 `*Docs.vue` |
| 圖表文件 | `src/views/docs/XxxDoc.vue` |

## 新增 UI 元件的步驟

可以先看一個近期的完整例子：`ui/ChptHeatStress.vue`、`shared/heatStress.ts`、`tests/ui/ChptHeatStress.spec.ts`。

1. **計算邏輯**：寫成 `shared/xxx.ts` 的純函式，不相依 Vue。
2. **元件**：從 `assets/ChptComponent.template.vue` 開始。檔頭註解第一行寫 `ChptXxx - 用途`，元件清單由它產生。
3. **語系**：介面文字在 `shared/locale.ts` 的 `ChptLocale` 型別和 `zhTW`、`shared/locales/enUS.ts` 共三處補上。搜尋相鄰元件的 key，插在它旁邊。
4. **匯出**：`ui/index.ts` 加元件；`library/index.ts` 加元件、公開的函式與型別。
5. **文件**：參考 `assets/DocSection.template.vue`，在對應的 `*Docs.vue` 加一個 `<section id="chpt-xxx">`。
6. **側欄**：`src/layouts/DocLayout.vue` 的 `navSections` 對應項目加 `{ label, code, id }`，`id` 與 section 相同。
7. **測試**：計算函式和元件互動各寫一份。
8. **CHANGELOG**：在「未發布」的對應段落補一筆。
9. **清單**：執行 `npm run inventory`。

圖表多兩處：在 `src/router/index.js` 的 `/docs` 底下加文件頁路由，並在 `navSections` 加該頁的項目。

## 修改既有元件

- 先搜尋使用處和測試，再改。
- 改到 props、事件、插槽、對外型別或可觀察的行為時，要同步更新文件 API 表和 CHANGELOG。
- 會讓使用端壞掉的改動，寫在「⚠️ 破壞性變更」，並先告訴使用者。
- 修 bug 時先寫一個會失敗的測試。

## 撰寫規則

- `<script setup lang="ts">`，props 用 `defineProps` 的型別加 `withDefaults`，每個 prop 寫繁中註解。
- 組件庫內部只用相對路徑，**不能用 `@/`**，也不能引用 store、router、api。需要應用邏輯時由 props 或事件交給使用端。
- 雙向綁定用 `modelValue` 與 `update:modelValue`；其他事件用 kebab-case。
- 介面文字不寫死，用 `useLocale()` 取得。
- 每個 `<button>` 都要寫 `type`。
- 高度用 `h-control-xs/sm/md/lg`，不要用 `py-*` 湊高度。
- 不能只寫 `focus:outline-none`，要同時有 `focus-visible:ring-2 focus-visible:ring-stroke-focus`。
- 只有圖示的按鈕要有 `aria-label`；狀態不能只靠顏色表示，要同時有圖示或文字。
- 不要寫 `console.log`。

## 檢查失敗時

| 指令 | 常見原因 |
|---|---|
| `check:boundary` | 組件庫內用了 `@/` |
| `check:docs` | 路由指到不存在的檔案，或文件頁沒有路由 |
| `check:doc-api` | 文件 API 表與元件的 props、事件不一致 |
| `check:buttons` | `<button>` 沒有寫 `type` |
| `check:theme` | 用了 `bg-white`、`text-gray-*` 等固定色 |
| `check:contrast` | 改了 `tokens.js`，對比度不足 |
| `check:i18n` | 組件庫內寫死中文 |
| `check:inventory` | 元件清單過期，執行 `npm run inventory` |
| `test:coverage` | 測試失敗，或新程式碼缺少測試 |

## 其他參考

| 檔案 | 什麼時候讀 |
|---|---|
| `references/component-inventory.md` | 找現有元件（用搜尋，不必整份讀） |
| `references/chart-patterns.md` | 新增或修改圖表 |
| `references/architecture.md` | 改到路由、登入、API、設計令牌或建置設定 |
| `docs/DESIGN_SYSTEM.md` | 選顏色、尺寸、深色模式寫法 |
