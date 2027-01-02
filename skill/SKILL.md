---
name: component-library
description: 在 component-library 這個 Vue 3 + Vite + Tailwind + D3 企業級組件庫專案中進行開發。當使用者要在此專案新增或修改共用組件（Chpt* 系列）、新增組件文檔頁面、調整 D3 圖表組件、串接 API / Pinia store、或詢問「這個專案有哪些組件可以用」「某個組件的 props 是什麼」時，務必使用此技能。即使使用者只說「幫我加一個 XXX 元件」「改一下表格」「加個 Modal」，只要工作目錄是這個組件庫專案，都要套用此技能：從通過檢查的模板開始，並補齊匯出、文字、文件、側邊欄、測試、清單。
---

# 共用元件庫開發

<!-- 副本：由 npm run inventory 從 .agents/skills/component-library/ 產生，要改請改那裡 -->

Vue 3 `<script setup lang="ts">`、Vite 5、Tailwind CSS 3、D3 7。元件庫在 `src/components/library/`，文件站在 `src/views/docs/`，同一個 repo。

跟程式不一樣時以程式為準，並把這份改對。這裡提到的檔案、指令、元件，`tests/skill/docs.spec.ts` 會核對是不是真的存在。

## 開始前

1. **先找現成的。** 用關鍵字搜尋 `component-inventory.md`（元件與範例）和 `shared-inventory.md`（composable、指令、計算函式）。props、事件、插槽在 `src/views/docs/` 搜尋 `of="元件名"`，同一頁有範例。現有元件多一個 prop 或插槽就做得到的，改它，不要另外做一個很像的。
2. **決定放哪裡。** 至少兩個地方用得到、不綁特定公司的欄位與流程，才放進 `src/components/library/`；流程很專門的放 `src/examples/`，讓人複製去改；只有一頁用的寫在那一頁。
3. **複製模板，不要憑記憶寫。** 三份模板都是真的能用的元件與頁面，CI 用跟正式元件一樣的檢查與測試跑它們：

   | 要做 | 模板 |
   |---|---|
   | UI 元件 | `.agents/skills/component-library/assets/ChptComponent.template.vue` |
   | 圖表 | `.agents/skills/component-library/assets/Chart.template.vue` |
   | 文件的一段或一頁 | `.agents/skills/component-library/assets/DocPage.template.vue` |

4. **大檔案只搜尋、只讀要改的那一段**：`src/components/library/shared/locale.ts`、`src/components/library/shared/locales/enUS.ts`、`src/components/library/core.ts`、`src/components/library/ui/index.ts`、`src/components/library/charts/index.ts`、`src/components/library/ui/ChptTable.vue`、`src/components/library/excel/ChptExcelEditor.vue`、`src/layouts/DocLayout.vue`、`src/views/docs/components/` 的 `*Docs.vue`、`CHANGELOG.md`。

## 指令

```bash
npm ci                                        # 安裝（照 package-lock.json）
npm run dev                                   # 文件站 http://localhost:4000/docs
npx vitest run tests/ui/ChptInput.spec.ts     # 只跑一個測試檔，寫的時候用這個
npx vitest run Rules tests/design tests/build # 所有寫法規則（見下方「寫法」），約半分鐘
npm run typecheck
npm run lint
npm run inventory                             # 重新產生元件與函式清單
npm run verify                                # CI 會跑的全部，十幾分鐘
```

沒有實際跑過的檢查，不要說「已通過」。外觀、版面、觸控要在瀏覽器看：測試環境（jsdom）沒有版面，寬高都是 0。

## 目錄

```
src/components/library/     元件庫：其他專案用 Git submodule 引用，直接打包這裡的原始碼
  ui/                       通用 UI 與製造現場的元件（Chpt*）
  charts/                   圖表；composables/ 是互動與版面，utils/ 是計算
  viewer/  excel/           Gerber / PCB 檢視器；Excel 編輯、匯出、匯入
  shared/                   composable、指令、計算、型別、文字（locale.ts、locales/enUS.ts）
  core.ts                   只需要 vue、d3 的：ui/、charts/ 全部，加上 shared/ 對外的函式與型別
  date-picker.ts …          需要其他 npm 套件的元件，一種一個檔（rich-text、qrcode、camera）
  index.ts                  正式入口 @/components/library：上面全部
src/index.ts、excel.ts …    給其他專案用的入口（@ui、@ui/excel），需要的套件列在 src/entries.json
src/examples/               流程專門的範例，不對外匯出
src/views/docs/             文件頁；src/router/index.js 是路由，src/layouts/DocLayout.vue 是側邊欄
src/design/tokens.js        顏色、間距等設計值，只改這裡
tests/                      測試
.agents/skills/             這份說明、模板與清單；skill/ 是產生的副本，不要改
scripts/                    npm run check:* 的檢查
```

## 新增一個元件

1. 複製 `.agents/skills/component-library/assets/ChptComponent.template.vue` 到 `src/components/library/ui/`，檔名就是元件名稱，`Chpt` 開頭。
2. 判斷、計算寫成純函式放 `src/components/library/shared/`，元件只管畫面。例如 `ui/ChptLineClearance.vue` 配 `shared/lineClearance.ts`：測試不用掛元件，後端也能用同一套規則。
3. 介面文字加在 `shared/locale.ts`（型別 `ChptLocale` 與中文）和 `shared/locales/enUS.ts`（英文）。
4. 匯出：元件和它的型別在 `ui/index.ts`，共用函式和型別在 `src/components/library/core.ts`。用到 `vue`、`d3` 以外的套件時不放這裡，放到自己的入口檔（照 `src/components/library/date-picker.ts`），不然每個引用組件庫的專案都要多裝一個。
5. 測試放 `tests/ui/`，另外：
   - 有 `v-model` 的，在 `tests/ui/ownValueSamples.ts` 加一筆參數
   - 吃陣列的，在 `tests/ui/liveSamples.ts` 加一筆假資料
6. 寫文件（見「文件」）。
7. `npm run inventory`，產生的清單一起提交。
8. `CHANGELOG.md` 的「未發布」→「新增」加一筆：做什麼用、怎麼用。
9. `npm run verify`。

漏了哪一步，由誰擋下：

| 漏了 | 擋下的檢查 |
|---|---|
| 清單沒更新 | `npm run check:inventory` |
| 匯出元件、型別 | `tests/build/public-api.spec.js`、`tests/build/public-types.spec.js` |
| 主入口多用到一個 npm 套件 | `npm run check:entries` |
| 文字寫死中文；中英文對不上 | `npm run check:i18n`；`tests/shared/locale.spec.ts` |
| 測試樣本 | `tests/ui/ownValue.spec.ts`、`tests/ui/liveData.spec.ts`；圖表 `tests/charts/samples.spec.ts` |
| API 表，或表裡少一個 prop、事件 | `npm run check:doc-api` |
| 路由、側邊欄 | `npm run check:docs` |
| 元件自己的測試、`CHANGELOG.md` | **沒有檢查**，自己記得 |

## 新增一個圖表

步驟同上，不一樣的地方：

1. 複製 `.agents/skills/component-library/assets/Chart.template.vue` 到 `src/components/library/charts/`，名稱 `Chart` 結尾，不加 `Chpt`。
2. 計算放 `charts/utils/`，測試檔 `tests/charts/名稱.utils.spec.ts`。
3. 匯出：`charts/index.ts`。已經對外匯出的名稱不要移除、不要改名，別的專案在用。
4. 在 `tests/charts/samples.ts` 加一筆最小但完整的資料。鍵盤、手機、窄畫面、資料定時更新、放進外框、匯出圖片這些跨圖表的測試會自動跑到它；自己的行為另外寫 `tests/charts/` 的測試。
5. 文件獨立一頁，照 `src/views/docs/DotPlotChartDoc.vue`。

拖曳、縮放、框選、左右捲動、大量資料、多張圖連動：`chart-patterns.md`。

## 文件

- **加在現有頁面**：從 `.agents/skills/component-library/assets/DocPage.template.vue` 複製 `<section>` 那一段，放進 `src/views/docs/components/` 主題最接近的那一頁（欄位 `FormAtoms.vue`、`PickerDocs.vue`；表單 `FormDocs.vue`；表格與篩選 `DataFilterDocs.vue`；展示 `DataDisplayDocs.vue`；回饋 `FeedbackDocs.vue`；按鈕與互動 `InteractiveDocs.vue`；浮層 `OverlayDocs.vue`；導覽 `NavigationDocs.vue`；版面與流程 `LayoutNavDocs.vue`；掃描與現場作業 `ScanInputDocs.vue`；其他 `UtilityDocs.vue`）。段落的 `id` 用 `chpt-元件名`，外面包 `DocLazy`，捲到才載入。
- **新的一頁**：複製整個模板，在 `src/router/index.js` 的 `/docs` 底下加一條路由（`component: () => import(...)`、`meta.title`）。
- **側邊欄**：`src/layouts/DocLayout.vue` 的 `navSections`。新的一頁加一項 `{ to, icon, label }`；段落加在那一頁的 `anchors`，`{ label, code, id }`。搜尋（Ctrl / ⌘ + K）也是用這份。
- **API 表**：每個 prop、事件、插槽、對外的方法各一列。`<ApiTable of="元件名" title="Props" :rows="…" />`，`title` 是 `Props`、`Events`、`Slots`、`方法（ref）`；`rows` 寫成頁面裡的常數 `const X_PROPS = [ … ]`，檢查才讀得到；不是元件 API 的表寫 `of="-"`。
- 範例要能操作，並把目前的值、事件顯示出來。範例程式放在字串裡時，結尾標籤寫成 `<\/script>`。

## 依情境找範本

先照模板，再看最接近的正式元件怎麼做：

| 要做的東西 | 看這個 |
|---|---|
| 打字的欄位；掃描、代碼 | `ui/ChptInput.vue`；`ui/ChptScanInput.vue` |
| 幾個選一個的按鈕；勾選框、單選 | `ui/ChptSegmented.vue`；`ui/ChptCheckbox.vue`、`ui/ChptRadio.vue` |
| 按鈕打開選單；可以搜尋的下拉 | `ui/ChptDropdown.vue`；`ui/ChptAutocomplete.vue` |
| 自己的內容放在浮出的面板 | 直接用 `ui/ChptPopover.vue` |
| 對話框、抽屜 | 直接用 `ui/ChptModal.vue`、`ui/ChptDrawer.vue` |
| 拖曳排序；卡片在欄之間移動 | `ui/ChptSortableList.vue`；`ui/ChptKanban.vue` |
| 每一列有按鈕、插槽的清單 | `ui/ChptList.vue` |
| 工具列、分頁這種一組按鈕（方向鍵移動） | `ui/ChptToolbar.vue` |
| 現場作業：掃描、確認、紀錄、放行 | `ui/ChptLineClearance.vue` |
| 倒數、節拍 | `ui/ChptTaktTimer.vue` |
| 一列一個項目的圖 | `charts/BulletChart.vue`、`charts/DotPlotChart.vue` |
| 類別在 X 軸的圖 | `charts/StackedBarChart.vue`、`charts/VariwideChart.vue` |
| 時間在 X 軸、可以縮放 | `charts/TimeSeriesChart.vue` |
| 散佈圖、框選、幾萬個點 | `charts/ScatterChart.vue` |
| 圓形的圖；階層 | `charts/RadialBarChart.vue`；`charts/TreemapChart.vue` |

`charts/GanttChart.vue`、`charts/DualAxisComboChart.vue`、`charts/EnterprisePareto.vue`、`charts/EnterpriseHeatmap.vue`、`charts/StatusScatterMap.vue` 是較早用 `d3.select` 畫的，新圖表不照它們寫。

## 寫法

每一條都是實際發生過的問題。右邊是會擋下來的檢查：`check:*` 前面加 `npm run`，只寫檔名的在 `tests/shared/`。原因與完整用法在 `README.md`「無障礙」底下各節和 `docs/DESIGN_SYSTEM.md`。

### 外觀

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 顏色 | 用主題角色：`text-content-primary`、`bg-surface-primary`、`border-stroke-default`、`bg-accent-solid`、`text-danger`、`bg-success-subtle`。不用 Tailwind 的色名（`gray-500`、`blue-500`）與色碼。角色自己會跟著深淺色換；沒有對應角色的才寫 `on-dark:`，不用 `dark:` | `check:theme`、`check:contrast` |
| 有自己底色的元素 | 同一個元素也寫字色，沒有特別的就用 `text-content-primary`；條件式的底色，每一種都要有。少寫時字色跟著網頁，放到深色底的頁面會變成白底白字 | `tests/design/surfaceText.spec.ts` |
| 自訂的 class | 寫完整的字串放在對照表；`` `text-${color}` ``、`` `top-[${n}px]` `` 這種拼的不會產生樣式，算出來的位置、大小寫成 `:style` | `tests/design/dynamicClasses.spec.ts` |
| 框線、自己寫的欄位 | 寫了 `border` 就寫框線顏色；`<input>`、`<select>` 要有底色 | `tests/design/borderColor.spec.ts`、`tests/design/nativeFields.spec.ts` |
| 高度 | `h-control-xs`～`h-control-xl`（24、32、40、48、56px），跟旁邊的按鈕、欄位一樣高；不用 `py-*` 撐 | |
| 圖示 | `<ChptIcon>check</ChptIcon>`，名稱放在裡面（Material Symbols）；`color` 只寫主題角色（`accent`、`content-tertiary`），跟著旁邊的字寫 `current` | `tests/build/icon-usage.spec.js`、`tests/design/dynamicClasses.spec.ts` |
| 兩個元件共用樣式 | 在 `<style scoped>` 最前面 `@import` 一般的 CSS 檔（照 `charts/FacetedChart.vue`），不用 `<style src>` | `tests/build/no-style-src.spec.js` |

### 打字與值

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 打字的欄位 | `v-value` 取代 `:value`；用 `v-model` 的加 `v-live`。注音打到一半才不會被改掉 | `typingRules.spec.ts` |
| 欄位上的 Enter、Esc、方向鍵 | 先問 `isImeKey(event)`；掛在外層的先問 `isInnerKey(event)`。不用 `@keyup.enter` | `typingRules.spec.ts` |
| 編號、代碼、搜尋字 | `v-bind="AS_TYPED"`（`ChptInput` 加 `code`）；自己處理 Enter 的寫 `enterkeyhint` | `keyboardRules.spec.ts` |
| 可以不寫的 `v-model` | `useOwnValue()`，畫面讀它，不直接讀 `props` | `tests/ui/ownValue.spec.ts` |
| 原生勾選框、單選、下拉、滑桿 | 綁 `:checked`、`:value` 時加 `v-controlled` | `controlledRules.spec.ts` |
| 一排可以勾很多個的勾選框 | `useRangeCheck()`：外層 `v-bind="range.bind"`，勾的時候改 `range.pick()` 給的那幾個。按住 Shift 才能一次勾一段 | `rangeRules.spec.ts` |

### 焦點與鍵盤

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 會停用的按鈕、欄位 | `v-disabled` 取代 `:disabled`；樣式 `disabled:` 與 `aria-disabled:` 都寫 | `focusRules.spec.ts` |
| 按了會不見的按鈕（`v-if`、`v-for`、`v-show`） | 呼叫 `useKeepFocus()`；整個視窗用 `useOverlay()` | `focusRules.spec.ts` |
| 拿掉外框（`outline-none`） | 自己畫：`focus-visible:ring-2 focus-visible:ring-stroke-focus`；會捲的框用 `focus-cover`，實心底色的選中按鈕用 `SOLID_SELECTED` | `keyOnlyRules.spec.ts` |
| 能點的東西 | 是 `<button type="button">`；整張卡片能點的，裡面放一顆 `sr-only` 的按鈕 | `keyOnlyRules.spec.ts`、`check:buttons` |
| 固定住的表頭、按鈕列（`sticky`） | 加 `v-uncover-focus` | `keyOnlyRules.spec.ts` |
| 用方向鍵、字母、數字操作 | 最前面先寫 `if (isShortcut(event)) return`；樣板裡的 `@keydown.left` 加 `.exact` | `shortcutRules.spec.ts` |

### 手機與觸控

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 矮的小按鈕 | 加 `touch-target` 或 `touch-target-sm`：看起來一樣大，手指按得到 | `noMouseRules.spec.ts` |
| 滑過才出現的 | 加 `no-hover:opacity-100` 與 `focus-visible:opacity-100` | `noMouseRules.spec.ts` |
| 裡面有 `sr-only` 的那一層；有 `md:grid-cols-2` 的 `grid` | 加 `sr-only-parent`；補上 `grid-cols-1` | `noMouseRules.spec.ts` |
| 拖曳 | 聽 pointer 事件、處理 `pointercancel`、設 `touch-none`；整張卡片能拖的用 `useTouchHold()`，邊緣自己捲用 `useEdgeScroll()`，平移縮放用 `useViewGestures()` | `touchRules.spec.ts` |
| 按了會換成別的按鈕 | `v-tap-guard`（呼叫了 `useKeepFocus()` 的已經有），連點兩下不會按到剛換上來的 | `tapRules.spec.ts` |

### 浮出的面板

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 跟著按鈕、欄位的選單 | `v-stay-in-view`：不會被表格、對話框的框切掉 | `floatingRules.spec.ts` |
| `<Teleport>` 出去的 | `to` 用 `useOverlayTarget()`，加 `v-top-layer`：全螢幕、從選單打開時才看得到 | `floatingRules.spec.ts` |
| 蓋滿畫面、可以打字的 | `v-above-keyboard`；自己算位置的用 `visibleArea()` | `keyboardRules.spec.ts` |

### 資料更新

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 清單的 `:key` | 用編號，沒有編號的用 `useRowKeys()`；不用第幾個 | `refreshRules.spec.ts` |
| 記著停在哪一項、展開了哪些 | `useActiveItem()`、`useOpenKeys()`：記的是哪一筆，不是第幾筆 | `tests/ui/liveData.spec.ts` |
| 監看資料、換了就重來的 | 先用 `sameContent()` 比過：看板每幾秒換一份一樣的資料，不能重來 | `tests/ui/liveData.spec.ts` |
| `v-for` 的來源是寫死的常數，元素上有 `v-show` 或自訂指令 | 先用 `computed` 篩好，不然指令不會更新 | `deadDirectives.spec.ts` |

### 資料很多

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 可能上百列的清單、選單、樹、卡片 | `useRowWindow()`：只畫看得到的附近。列標 `:data-window-row`，沒畫出來的那一段綁 `gap`；範本 `ui/ChptFilter.vue`，一排好幾張的卡片（`grid`）看 `ui/ChptEnvMonitor.vue`。欄寬自動分配的表格另外用 `useTextMeter()` 撐住欄寬，範本 `ui/ChptFixedTable.vue` | `longListRules.spec.ts` |
| 上面這種清單，每一列的內容由外面的插槽決定 | 一列一個元件，插槽用 `useRowSlots()` 交給它，`useRowWindow()` 加 `stay`：畫過的留著，裡面打到一半的字才不會不見；範本 `ui/ChptTimeline.vue` | `tests/ui/longSlots.spec.ts` |
| 每一列都要做的排序、數字、時間 | `shared/intl.ts` 的 `compareNatural`、`localeNumber()`、`localeDate()`；不用帶選項的 `localeCompare`、`toLocaleString` | `longListRules.spec.ts` |
| 每一列都要問有沒有勾、叫什麼；每個人都要算統計 | 先做成 `Set`、`Map` 放在 `computed`，不用 `includes`、`find`、`filter` | 算統計的函式用 `tests/shared/countReads.ts` 測 |
| 「全部…」的按鈕 | 從資料算，不從畫面上找；算好一次換掉，再送事件 | |

### 其他

| 情況 | 寫法 | 檢查 |
|---|---|---|
| 介面文字 | `useLocale()`，不寫死中文；只給開發者看的 `console.warn` 可以 | `check:i18n` |
| 元件庫裡的 import | 只用相對路徑，不用 `@/` | `check:boundary` |
| 匯出的型別 | 跟元件、函式一起匯出；內部用的標 `@internal` | `tests/build/public-types.spec.js` |
| 用到別的 npm 套件 | 新套件先問使用者。元件放到自己的入口檔，主入口只能用 `vue`、`d3`；`<style>` 用一般的 CSS，不用 SCSS：引用的專案不一定裝了編譯器 | `check:entries` |
| 給螢幕閱讀器的表格 | `sr-only` 放外層 `<div>`；圖表用 `charts/ChartHiddenTable.vue` | `tests/build/sr-only-table.spec.js` |
| 選填的 prop | `withDefaults` 裡都要有，沒有預設值的寫 `undefined` | `npm run lint` |

註解用繁體中文，寫原因，不寫看程式就知道的事：`// 🔧` 是修過的問題，`// ✅` 是效能考量。

## 修改既有元件

- 先讀元件裡的註解。標 `🔧`、`✅` 的寫法有原因，不要改回去。
- 先寫一個會失敗的測試，再改到它通過。
- props、事件、插槽、預設行為有變：API 表、文件範例、`CHANGELOG.md` 一起改。
- 移除、改名、改預設值會讓使用端要跟著改：寫在 `CHANGELOG.md` 的「⚠️ 破壞性變更」，並寫怎麼改。
- 只改要求的部分。順手發現的其他問題另外說明，不混在一起。

不要做：

- 為了通過檢查而刪測試、跳過測試、降低覆蓋率門檻、把規則改鬆。真的是例外的，加在那個檢查的例外清單，並寫原因。
- 沒問過就新增 npm 套件，或升級 Vite、Vitest（Vite 是 5，Vitest 只能用 2）。
- 把密碼、內部網址、公司或個人資料寫進檔案、範例、測試：這個 repo 是公開的。
- 同一個問題改了兩次還沒過就繼續試。停下來，說明看到什麼、試過什麼。

## 檢查失敗時

| 失敗的 | 通常是 | 怎麼做 |
|---|---|---|
| `check:inventory` | 新元件、新函式、改了說明；元件忘了匯出 | `npm run inventory` 後提交；照訊息補匯出、補開頭那一行說明 |
| `check:theme` | 寫死的顏色 | 照訊息換成主題角色；對照表在 `docs/DESIGN_SYSTEM.md`「常見對照」 |
| `check:contrast` | 改了 `src/design/tokens.js`，字看不清楚 | 換深一階或淺一階 |
| `check:i18n` | 樣板或字串裡有中文 | 搬到 `shared/locale.ts` 與 `shared/locales/enUS.ts` |
| `check:doc-api` | API 表跟元件對不上，或 prop 宣告了沒有用到 | 照訊息補那一列，或拿掉沒用的 prop |
| `check:docs` | 路由指到沒有的檔案、頁面沒有人連、側邊欄找不到 | 補路由，或 `navSections` |
| `check:buttons` | `<button>` 沒有 `type` | 加 `type="button"` |
| `check:boundary` | 元件庫用了 `@/` 或應用程式的檔案 | 改相對路徑；要用到登入、路由的，由使用端傳進來 |
| `check:entries` | 主入口的元件用到別的套件；`src/entries.json` 跟實際用到的不一樣 | 元件搬到自己的入口檔；真的要多一個套件時才改 `src/entries.json`，並寫進 `CHANGELOG.md`「⚠️ 破壞性變更」 |
| `tests/shared/*Rules.spec.ts` | 沒照「寫法」 | 訊息有檔案與行號；測試檔最上面的註解寫了原因 |
| `tests/ui/ownValue.spec.ts` | 沒寫 `v-model` 時按了沒反應，或漏了樣本 | `useOwnValue()`；補樣本 |
| `tests/ui/liveData.spec.ts` | 資料換一份一樣的，畫面卻重來了 | `:key` 用編號、`sameContent()` |
| 覆蓋率不到門檻 | 新程式沒有測到 | 補測試，不調 `vitest.config.js` 的門檻 |

## 常見地雷

- 改了 `tailwind.config.js`、`src/design/` 畫面沒變時，重啟 `npm run dev`。
- SVG 的 `fill="…"` 屬性不認得 `var(--…)`，會變黑色：寫在 `:style`，D3 用 `.style()`。
- `focus()`、量寬高要等畫面更新完（`nextTick()`）；元件可能已經卸載，先確認 `ref` 還在。
- 全形標點後面換行，畫面上會多一個空白：文件裡的一句話寫在同一行。
- 測試的工具有現成的，不用自己做：浮出面板的版面 `tests/shared/fakeLayout.ts`、長清單的版面 `tests/shared/fakeList.ts`、全螢幕 `tests/shared/fakeFullscreen.ts`、手指 `tests/shared/finger.ts`、按鍵 `tests/shared/pressKey.ts`、注音 `tests/shared/ime.ts`。
- 測試不要固定等幾毫秒：電腦忙的時候會失敗。等畫面更新用 `nextTick()`、`flushPromises()`，計時的用假的時鐘。

## 需要更多細節時

| 要知道 | 讀 |
|---|---|
| 有哪些元件、範例 | `component-inventory.md`（搜尋） |
| 有哪些 composable、指令、計算函式 | `shared-inventory.md`（搜尋） |
| 圖表的拖曳、縮放、捲動、大量資料、匯出 | `chart-patterns.md` |
| 進入點、設計令牌、API、登入、路由、部署 | `architecture.md` |
| 每條規則的原因 | `README.md`「無障礙」底下各節 |
| 顏色、深色模式、尺寸、浮層、觸控 | `docs/DESIGN_SYSTEM.md` |
