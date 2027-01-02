# 設計系統

本元件庫的顏色、間距、動效等所有設計值，統一由 `src/design/tokens.js` 定義。

> **品牌色（2026-09-06）**：`primary`＝藍（600 `#2563EB`）；語意 `success`＝綠
> （`#16A34A`）、`danger`＝紅、`warning`＝黃、`info`＝青；`neutral` 沿用 Tailwind 內建。
> 改品牌色只需調整 `tokens.js` 的 `colors.primary`，所有 `primary-*` 元件／CSS 變數自動同步。

## 架構

```
src/design/tokens.js        ← 唯一手動維護的檔案
        │
        ├─→ tokensPlugin.js ─→ 注入 :root { --color-* } → scoped CSS / D3 用
        └─→ tailwind.config.js theme  → bg-primary-600 等 utility class 用
```

改任何設計值 **只改 `tokens.js`**，CSS 變數與 Tailwind class 會自動同步。

## 檔案清單

| 檔案 | 用途 |
|---|---|
| `src/design/tokens.js` | 設計令牌定義（唯一真實來源） |
| `src/design/tokensPlugin.js` | 把 tokens 轉成 CSS 變數注入 `:root` |
| `src/design/index.js` | 對外入口 + D3 色階輔助函式 |
| `src/styles/index.css` | 樣式進入點（在 `main.js` 引入） |
| `src/styles/base.css` | 這個網站自己的 reset / 捲軸 / 連結 |
| `src/styles/components.css` | `.card` `.panel` 等全域 class（過渡期） |
| `src/styles/library.css` | 元件要用的全域樣式：焦點框、停用的樣子、浮層、iPhone 的輸入框字級、橫拿手機打字時的對話框、圖表（`charts.css`）。其他專案引用的是這一份 |
| `src/styles/icons.css` | 圖示字型（字型檔在 `fonts/`） |
| `tailwind.config.js` | Tailwind theme |
| `postcss.config.js` | 需含 `postcss-import` |

## 組件目錄與匯入

都在 `src/components/library/`，每一群有自己的 `index.ts`，正式入口是 `@/components/library`（其他專案用 `@ui`，見 `README.md`「給其他專案用」）：

```
src/components/library/
  ui/       通用 UI 與製造現場的元件（Chpt*）
  charts/   圖表；composables/ 是互動與版面，utils/ 是計算
  viewer/   領域檢視器（Gerber / PCB）
  excel/    Excel 編輯 / 匯出 / 匯入
  shared/   composable、指令、計算、型別、介面文字
  core.ts   只需要 vue、d3 的（ui/、charts/、shared/ 對外的部分）
  date-picker.ts、rich-text.ts、qrcode.ts、camera.ts  需要其他套件的元件
  index.ts  正式公開 API（上面全部）
```

- 一律由 `@/components/library` 匯入。舊的 `@/components/common` 與沒有 `Chpt` 開頭的元件已移除，對照表在 `README.md`「舊元件遷移對照表」。
- 新增元件從 `.agents/skills/component-library/assets/` 的模板開始（元件、圖表、文件頁各一份），步驟與寫法在同一個資料夾的 `SKILL.md`。模板跟正式元件跑同一套檢查。

## 安裝

```bash
npm i -D postcss-import
```

`src/main.js`：

```js
import '@/styles/index.css'
```

`index.html` 載入字型（搬到別的專案時要一起帶，不然 `Noto Sans TC` 與 `IBM Plex Mono` 會退回系統字型）：

```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap"
  rel="stylesheet"
/>
```

> 內網或離線環境改用 `npm i @fontsource/noto-sans-tc @fontsource/ibm-plex-mono`，在 `main.js` import 對應的 CSS。

## 三種用法

**1. Template — 用 Tailwind class**

```html
<div class="bg-surface-primary border border-stroke-light rounded-xl shadow-primary">
  <span class="text-content-secondary text-sm">良率</span>
</div>
```

**2. Scoped CSS / `:deep()` SVG — 用 CSS 變數**

```css
:deep(.x-axis) text {
  font-size: var(--font-size-xs);
  fill: var(--viz-axis-text);
}
:deep(.x-axis) path {
  stroke: var(--viz-axis-line);
}
```

**3. D3 — 從 `@/design` import 真實色碼**

> 這是**應用程式端**的寫法。組件庫（`src/components/library/`）內部不能用 `@/` 別名（`check:boundary` 會擋）：
> 圖表元件改用 `charts/chartTheme` 的 `chartPalette` / `chartTheme`（`rgb(var(--t-*))`，深淺主題自動切換），
> 需要實際色碼時用 `getComputedStyle(el).getPropertyValue('--t-…')`。

```js
import * as d3 from 'd3'
import { viz, duration, categoricalRange, sequentialRange } from '@/design'

// 類別色
const colorScale = d3.scaleOrdinal()
  .domain(categories)
  .range(categoricalRange(categories))

// 連續色階（heatmap）
const [from, to] = sequentialRange('primary')
const heatScale = d3.scaleSequential(d3.interpolateRgb(from, to)).domain(valueDomain)

// 動畫時長必須是 Number
selection.transition().duration(duration.chartUpdate)

// 缺失值
.attr('fill', d => d.value == null ? viz.missing : colorScale(d.value))
```

## 重要規則

- **不要**在元件裡硬寫色碼（`#6b7280`、`#d1d5db`）。軸線、格線、文字色一律走 `viz.axis.*`。
- **不要**在 Tailwind config 重複宣告與預設值相同的東西（`neutral`、`emerald`、`green`、`borderRadius`）。
- **不要**用 `@layer utilities` 定義與 Tailwind 內建同名的 class。
- SVG 的顏色寫在 `:style`（元件庫用 `charts/chartTheme.ts`）：`fill="…"` 屬性不認得 `var(--…)`，會變黑色。
  D3 `.append()` 出來的元素沒有 scoped 的標記，樣式寫在 `<style scoped>` 時要搭配 `:deep()`；新圖表的圖形寫在樣板裡，用不到。
- **按鈕與輸入框的高度不要用 `py-*` 撐**，一律用 `h-control-*`（見下節）。
- **每個 `<button>` 都要明確寫 `type`**。HTML 的預設值是 `type="submit"`，
  使用端把元件放進 `<form>` 時點下去會誤觸表單送出、整頁重新載入。
  由 `npm run check:buttons` 在 CI 擋住（用 Vue 的 template compiler 檢查，不是正規式）。
- **純圖示按鈕要做成正方形**：`h-control-xs min-w-control-xs`。
  WCAG 2.5.8 的 24×24 是兩個方向都要算，只給高度的話 `h-control-xs px-1` 還是只有 24×18。
- **元件裡不要寫死顏色**：`bg-white`、`text-neutral-700`，也包括 Tailwind 自己的色名（`bg-blue-500`、`text-red-600`）與 `bg-[#3b82f6]`。
  一律用主題化角色，否則深色模式下那一塊不會跟著翻轉，改品牌色時也不會跟著變。由 `npm run check:theme` 在 CI 擋住。
- **不要用 `display: none`(`class="hidden"`) 藏可聚焦元素**（例如 file input）。
  `display: none` 的元素不在可聚焦序列裡，鍵盤使用者完全無法操作（WCAG 2.1.1）。
  要視覺上隱藏但保留可聚焦性請用 `sr-only`，外面那一層加 `sr-only-parent`（見「只給螢幕閱讀器的文字」）。

## 控制項高度（按鈕 / 輸入框 / 下拉）

所有可點擊控制項共用一組高度，定義在 `src/design/tokens.js` 的 `control`：

| 尺寸 | 高度 | 左右內距 | 字級 | 用途 |
|---|---|---|---|---|
| `xs` | 24px | 8px | `text-xs` | 密集表格內的行內操作 |
| `sm` | 32px | 12px | `text-sm` | 工具列預設 |
| `md` | 40px | 16px | `text-base` | 表單與對話框預設 |
| `lg` | 48px | 24px | `text-lg` | 主要行動鈕 |
| `xl` | 56px | 20px | `text-xl` | 僅輸入類控制項 |

每階差 8px，全部 ≥ 24px（WCAG 2.5.8 最小點擊目標）。

**寫法**：

```html
<!-- ✅ 高度用 h-control-*，文字靠 flex 置中 -->
<button class="inline-flex items-center h-control-sm px-3 text-sm rounded-md">
  匯出
</button>

<!-- ❌ 不要用 py-* 自己算高度：全庫曾因此長出 20 種不同組合，
     並排時高度差 2~8px，畫面看起來參差 -->
<button class="px-3 py-1.5 text-xs rounded-md">匯出</button>
```

手寫 CSS 時用對應的變數：`var(--control-height-sm)`、
`var(--control-padding-x-sm)`、`var(--control-font-size-sm)`。

純圖示按鈕（`×` / `‹` / `›`）要補 `min-w-control-*` 做成正方形：

```html
<!-- ✅ 24×24 -->
<button type="button" aria-label="清空" class="inline-flex items-center justify-center h-control-xs min-w-control-xs text-xs">×</button>

<!-- ❌ 24×18，寬度不足；也不要用 w-4 h-4（16×16） -->
<button type="button" aria-label="清空" class="h-control-xs px-1 text-[9px]">×</button>
```

過渡期的全域 class 也已對齊：`.btn`（= sm）、`.btn-xs` / `.btn-md` / `.btn-lg`、
`.input`（= sm）。

> 為什麼要有這組 token：原本沒有「一顆按鈕該多高」的基準，每個元件各自寫
> padding，`ChptButton` 的 `sm` 只有 24px（全庫 47 處在用），還有 8px / 10px
> 這種點不到的尺寸。沒有基準可對齊時，新寫的（含 AI 生成的）按鈕只能自己猜。

## 手機、平板與觸控螢幕

以下都由 `tokensPlugin` 與 `tailwind.config.js` 提供，`tests/shared/noMouseRules.spec.ts` 檢查全部元件與範例。

### 手指按得到：`touch-target`

欄位裡的清除鈕、標籤的 ×、排序箭頭不能做到 32px 高，會把版面撐開。加上 `touch-target`，
畫面上看起來一樣大，手指能按的範圍往外多一圈：

| class | 能按的範圍 | 用在 |
|---|---|---|
| `touch-target` | 24×24 | 旁邊就有別的按鈕的小圖示（標籤的 ×、圖例） |
| `touch-target-sm` / `-md` / `-lg` | 32 / 40 / 48 | 四周有空間的 |
| `touch-target-y` / `-y-sm` / `-y-md` / `-y-lg` | 高 24 / 32 / 40 / 48，寬至少 24 | 左右並排、貼得很近的（分段按鈕、頁籤） |
| `touch-target-[28px]` | 自己給 | |

- 只在主要用手指操作的裝置生效（`pointer: coarse`），滑鼠點得到的範圍不變。
- 往外多出來的不要超過跟旁邊控制項的距離：重疊的地方算後面那一個的。會換行的一排按鈕加 `pointer-coarse:gap-y-2`。
- 範圍是用 `::before` 畫的。`<input>`、`<select>` 沒有 `::before`；自己或外層有 `overflow-hidden`、`truncate` 的會被切掉。
  這兩種改用真的內距：`pointer-coarse:py-1.5`、`pointer-coarse:min-w-control-xs`。
- `w-control-*`、`h-control-*`、`min-w-control-*` 的控制項本來就夠大，不用加。

### 沒有滑鼠也看得到：`no-hover:`

```html
<!-- ✅ 滑過才出現；沒有滑鼠時一直看得到，用鍵盤移到時也看得到 -->
<button class="touch-target-sm opacity-0 group-hover:opacity-100 focus-visible:opacity-100 no-hover:opacity-100">

<!-- ❌ 手機上永遠看不到 -->
<button class="opacity-0 group-hover:opacity-100">
```

- `hover:`、`group-hover:` 只在有滑鼠時生效（`future: { hoverOnlyWhenSupported: true }`）。
  手指點一下之後，瀏覽器會一直當作「滑過」，直到點別的地方：按鈕看起來像還按著。
- `<style>` 裡的 `:hover` 也一樣，放進 `@media (hover: hover) and (pointer: fine) { … }`。

### 只給螢幕閱讀器的文字：`sr-only-parent`

`sr-only` 是絕對定位。外面都沒有定位的元素時，它的位置是相對整份文件算的，不會跟著內容區捲動：
內容區自己捲的版面會多出一大段空白；藏起來的 checkbox、檔案選擇框一得到焦點，瀏覽器就把整頁捲到那裡，
點一下開關，畫面變成一片空白。

- 裡面有 `sr-only` 的那一層加 `sr-only-parent`。跟 `relative` 的差別是使用端給元件的 `absolute`、`fixed`、`sticky` 還是有效。
- 元件最外層就是 `sr-only`（報讀區）、外面是誰不知道的，寫成 `sr-only fixed`。

### 不撐寬、不跑出畫面

- `grid` 除了 `md:grid-cols-2` 也要寫 `grid-cols-1`。沒寫的話手機上是一欄 `auto`，會被裡面最寬的東西撐開。
- `<fieldset>` 加 `min-w-0`：瀏覽器預設它不會比內容窄。
- 跟著按鈕浮出來的面板加 `v-stay-in-view`，靠近畫面邊緣時會移回來，見下方「浮出的面板」。
- 點選之後上方會多出一行的（工具列、已選筆數），用 `useSteadyPlace`（`shared/useSteadyPlace.ts`）讓手指底下的內容留在原位；
  整天按同一顆按鈕的（碼錶、計數、秤重），直接把那一行的位置留著。

### 螢幕鍵盤

以下由 `tests/shared/keyboardRules.spec.ts` 檢查。

| 情況 | 手機預設會怎樣 | 寫法 |
|---|---|---|
| 編號、代碼、搜尋字 | iPhone 第一個字母改成大寫、不認得的字換成字典裡的 | `v-bind="AS_TYPED"`；`ChptInput` 加 `code` |
| 按 Enter 要查詢、新增 | 後面還有輸入框時，Android 的 Enter 變成「下一個」，收不到 `keydown` | `enterkeyhint="search"`（`send`、`done`、`enter`） |
| 可能是負的數字 | iPhone 的 `numeric`、`decimal` 鍵盤沒有負號 | `:inputmode="keyboard"`，`keyboard = useNumberKeyboard(…)`；`ChptInputNumber` 加 `signed` |
| 蓋滿畫面的對話框 | `position: fixed`、`100vh` 不會變矮，「確定」在鍵盤後面 | 最外層 `v-above-keyboard`，遮罩 `fixed`，面板 `max-h-full` |

```html
<!-- ✅ -->
<div v-above-keyboard class="fixed inset-0 flex items-center justify-center p-4">
  <div class="fixed inset-0 bg-black/50" />
  <form class="relative max-h-full overflow-y-auto">…</form>
</div>
```

**輸入框的字級寫成 class。** iPhone 上點進字小於 16px 的輸入框，整頁會放大到字剛好 16px，左右超出畫面，打完也不縮回來。
`library.css` 在 iPhone 上把輸入框放大到 16px，只認得到 `text-sm`、`text-xs` 與沒寫字級（跟著外面）的：

```html
<input class="text-sm …" />                      <!-- ✅ -->
<input class="search-box" />                     <!-- ❌ .search-box { font-size: 13px } 比 library.css 優先 -->
```

- 疊在輸入框上、要跟打的字對齊的那一層（遮罩的格式、提及的底色）加 `typed-text`，字級才會一起變。
- 下拉選單、日期、時間不會被放大，維持原本的字級。

### 連點兩下

按了之後同一個位置會換成別的東西（刪除後往上補、「上鎖」換成「解鎖」、跳出來的「確定」），0.3 秒內在同一個地方的第二下不算。
`tests/shared/tapRules.spec.ts` 檢查。

- 呼叫 `useKeepFocus()` 的元件、`ChptButton` 已經有了。傳送到別處的浮層（`<Teleport>`）、沒有呼叫的，在最外層加 `v-tap-guard`。
- 同一顆按鈕換字的（開始 → 停止）用 `v-tap-guard.text`；本來就會一個接一個按的（標籤的 ×）用 `v-tap-guard="false"`。

## 鍵盤與焦點

用鍵盤的人只靠焦點框知道自己停在哪裡：看不到，就等於不能用。以下由 `tests/shared/keyOnlyRules.spec.ts` 檢查。

### 焦點框畫在哪裡

| 情況 | 會怎樣 | 寫法 |
|---|---|---|
| 一般的按鈕、輸入框 | `outline-none` 拿掉了瀏覽器的框 | `focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus` |
| 外層會切掉超出去的（`overflow-hidden`、可捲動） | 畫在外面的框少一邊 | 加 `focus-visible:ring-inset` |
| 會捲的框、滿版的圖片 | 畫在裡面的框被內容、固定的表頭蓋住 | `.focus-cover` |
| 實心底色的選中按鈕（分段、頁籤） | 藍底上的藍框看不到 | `SOLID_SELECTED`（`shared/toggleClasses.ts`），框改成白色、畫在裡面 |
| 整張卡片、整列都能點 | `<div @click>` 停不到 | 裡面放一顆 `sr-only` 的按鈕，後面接 `.focus-cover` |

```html
<!-- .focus-cover：緊接在能停的東西後面，外層要有定位（relative）。前面的那一個有焦點時才出現 -->
<div class="relative">
  <div v-scroll-region="'工單列表'" class="overflow-auto focus:outline-none">…</div>
  <span class="focus-cover" aria-hidden="true"></span>
</div>

<!-- 整張卡片都能點：按鈕的 click 會冒泡到外層，不要自己再呼叫一次 -->
<article class="relative" @click="open(row)">
  <button type="button" class="sr-only" :aria-label="row.name"></button>
  <span class="focus-cover" aria-hidden="true"></span>
  …
</article>
```

### 固定的東西不蓋住焦點

有 `sticky`、`fixed` 的表頭、首欄、頁首、底部按鈕列，加 `v-uncover-focus`（`shared/uncoverFocus.ts`）：加在會捲的那一層管裡面固定的，加在固定的那一列上管它自己。
不要用 CSS 的 `scroll-padding`：焦點走到固定表頭裡面的按鈕時，瀏覽器以為它也要讓開，每按一次 Tab，頁面就自己往回捲一大段。

### 拖曳、點圖形

- 一整排、一整張圖的東西只佔一個 Tab 停靠點，方向鍵逐一看，Enter 等同點擊；停在哪一個要看得出來，也要念得出來（`aria-label`、`aria-live`）。
- 拖曳做得到的，鍵盤也要做得到：方向鍵移動，加 Shift 一次多一點，Alt + 方向鍵改大小。
- 圖表能縮放的：＋－ 以目前的點為中心縮放、0 看全部，方向鍵走到看得到的範圍外時跟著平移（`charts/utils/keyZoom.ts`）。能框選的：Shift + 方向鍵，Enter 確定、Esc 取消（`charts/utils/keyBox.ts`）。
- 要按著 Shift 才有的功能，寫在畫面上或 `aria-label` 裡，沒寫就沒有人知道（`tests/charts/keyBox.spec.ts` 會檢查）。
- SVG 裡自己畫焦點框的，用 `isKeyboardFocus(event)` 判斷是不是鍵盤停過來的，`blur` 時清掉。

### 一排可以勾很多個的

按住 Shift 勾，從上一次勾的到這一個一起改；上一次是取消的就一起取消。滑鼠、鍵盤、點標籤的文字，都由 `useRangeCheck()` 接好：

```ts
const range = useRangeCheck(() => shownKeys.value) // 現在看得到、可以勾的，照畫面上的順序
// 清單外層：<ul v-bind="range.bind">
function toggle(key: string) {
  const { keys, on } = range.pick(key, (k) => picked.has(k)) // 這一次要改哪幾個，勾還是取消
  …
}
```

- 停用的、被搜尋濾掉的不要放進 `shownKeys`；最多、最少選幾個由元件自己擋。
- 一次送一個事件，不要一項一項送。
- 每一項都要自己確認的（雙人覆核、點檢）不接。
- 檔案總管、信箱都是這樣按，不用寫在畫面上。自己畫的清單、卡片牆要能點選時，用 `useSelection()`。

由 `tests/shared/rangeRules.spec.ts` 檢查。

### 瀏覽器的快捷鍵

按著 Ctrl、⌘ 或 Alt 的是瀏覽器的，不要攔：

| 按鍵 | 瀏覽器做什麼 | 只看 `event.key` 會變成 |
|---|---|---|
| Alt + ←／→（Mac 是 ⌘ + ←／→） | 上一頁、下一頁 | 換一筆、改數值、移動項目 |
| Ctrl + Home／End | 捲到頁首、頁尾 | 跳到第一筆、最後一筆，設成最小、最大 |
| Ctrl + ＋／－／0 | 放大、縮小網頁 | 縮放圖、調整大小 |
| Ctrl + A／C／P／S／1～9 | 全選、複製、列印、存檔、切換分頁 | 按字母、數字的快速操作 |

```ts
function onKeydown(event: KeyboardEvent) {
  if (isShortcut(event)) return // shared/typing.ts
  …
}
```

- 只按著 Shift 不算：＋ 在有些鍵盤上要按 Shift，Shift + 方向鍵是框選。
- 自己要用 Alt、Ctrl 的（Alt + 方向鍵改大小、Ctrl + C 複製選取的格子），先處理完那幾個，剩下的再放行。
- Alt + ↓ 打開下拉選單是系統的慣例，選單類的元件照收。

由 `tests/shared/shortcutRules.spec.ts` 檢查。

## 資料更新時

看板、清單的資料會定時更新，更新的那一刻可能有人正在看、正在選、正在填。三個原則：

- **內容一樣，什麼都不能變**：重新載入多半是換一份內容一樣的新資料。畫面、焦點、捲到哪裡、收合了哪些、打到一半的字都要跟沒更新一樣，也不能多送一次事件。
- **前面多一筆、順序變了，還是原本那一筆**：停著的、選著的、正在改的、拖到一半的跟著那一筆走，不是跟著「第幾筆」。
- **那一筆不見了，不要換成別筆**：停在原本的位置，按 Enter 什麼都不選；方向鍵從這裡接著走。

| 要記的 | 只記第幾筆時 | 寫法 |
|---|---|---|
| 每一列是誰（`:key`） | 前面多一筆，打到一半的字、焦點換到別列 | 有編號的用編號；不一定有的 `useRowKeys(() => rows, (row) => row.id)` |
| 方向鍵停在哪一項 | 按 Enter 選到別的 | `useActiveItem()`，圖表是 `useItemCursor()` |
| 展開、收合了哪些 | 每次更新都照預設重來，剛收起來的又打開 | `useOpenKeys()`：只記按過的 |
| 掃到之後，等著確認的那一筆 | 用的是掃到那一刻的資料 | `useHeldItem()`：同一筆的最新資料，不見了留著最後看到的 |
| 虛擬捲動的清單捲到哪裡 | 上面多一筆，正在看的往下跑 | `useRowAnchor()`；一般的清單瀏覽器自己會調（Safari 27 起） |
| 拖到一半的、要放到誰的旁邊 | 放錯位置，蓋掉別人剛改的 | 記編號，放下時從現在的資料裡找；找不到就取消並唸出來 |
| 焦點所在的那一個不見了 | 焦點掉到頁首，方向鍵沒有反應 | `useKeepFocus()`：停在外框，方向鍵、Tab 走到旁邊的 |

```ts
// 按鍵掛在外框上的：看是從哪一項來的，不要用自己記的那一個
function onKeydown(event: KeyboardEvent) {
  const id = (event.target as Element).closest('[data-node]')?.getAttribute('data-node')
  if (!id) return // 焦點停在外框：原本那一項不見了，useKeepFocus 會接著走
  …
}
```

- `v-for` 裡用 `:ref` 收集元素時，不要用第幾個當索引：位置換人時，舊的會把新的蓋掉。用到的時候再照畫面上的順序或 `data-*` 找。
- `watch(() => props.items, …)` 每次更新都會觸發，內容一樣也算。「換了就重來」的先用 `sameContent()` 比過。
- 物件、日期不要跟別的一起放進 `watch(() => [a, b])`：外層每次重畫都是新的，計時器會一直重來。寫成 `watch([() => a, () => b])`，每一個都取到數字或文字。
- 正在打的字不要因為更新而換掉；還沒打過的才跟著換。

由 `tests/shared/refreshRules.spec.ts` 檢查寫法，`tests/ui`、`tests/charts`、`tests/examples` 的 `live*.spec.ts` 檢查結果。新的元件只要吃清單（`Array` 的 prop），就要在 `tests/ui/liveSamples.ts`（範例是 `tests/examples/liveSamples.ts`）加一份假資料，沒加的話 `liveData.spec.ts` 會失敗。

## 資料很多時

上千筆是常態：料號、工單、警報。每一列只多花 0.1 毫秒，三千列就是 0.3 秒，按一下方向鍵也要等。

| 要做的 | 照平常寫會怎樣 | 寫法 |
|---|---|---|
| 清單、選單、樹、卡片 | 每一列都畫：打開要等，之後每一次更新都把全部的列比一遍 | `useRowWindow()`：超過 100 列時只畫看得到的附近 |
| 一列有很多格的表格 | 選一格、打一個字，畫出來的每一格都比一遍 | 一列一個元件，只給它數字、文字的 props，共用的用 `provide`；範本 `excel/editor/ExcelRow.vue` |
| 排序、數字、時間 | `localeCompare(b, undefined, { … })`、`toLocaleString(locale, { … })` 每呼叫一次就重新準備一份規則 | `shared/intl.ts`：`compareNatural`、`localeNumber()`、`localeDate()` |
| 這一列有沒有勾、選項叫什麼、這個人最後一次的紀錄 | `includes()`、`find()`、`filter()` 每一列都從頭找一次：名單四倍長，時間十六倍 | 先做成 `Set`、`Map`，放在 `computed` |
| 「全部…」的按鈕 | 一筆一筆改，每改一筆就把全部重算一次 | 算好新的一份再一次換掉，最後才送事件 |
| 每秒走動的時間 | 整份資料每秒重算 | 跟時間無關的另外放一個 `computed` |

```vue
<ul ref="list">
  <template v-for="{ key, gap, row, index } in shown.items" :key="key">
    <li v-if="gap" v-bind="gap"></li>
    <li v-else :data-window-row="shown.long ? index : undefined">{{ row.label }}</li>
  </template>
</ul>
```

```ts
const shown = useRowWindow({
  rows: () => props.items,
  keyOf: (row) => row.id,
  box: () => list.value,
  estimate: () => 32, // 大約多高；畫出來之後會量，不用準
  keep: () => [active.value], // 停著的那一個：捲到哪裡都要在，方向鍵、報讀器才指得到
})
```

- 每一列是 `box` 的直接子元素。一排好幾張的卡片（`grid`）也可以，一張佔一格；一排幾張照算出來的樣式，變寬變窄會跟著變。範本 `ui/ChptEnvMonitor.vue`。寬度不一、自己換行的（`flex-wrap` 的標籤）不行：算不出一排幾個，改用 `v-memo` 或限制個數。同一個元件有時直排、有時自己換行的，用 `when` 說現在行不行，範本 `ui/ChptCheckbox.vue`。
- 每一列的內容由外面的插槽決定：裡面可能有打到一半的字、展開的明細，捲走就拿掉會不見。加 `stay`，捲到附近才畫、畫過的就留著；畫過的會越來越多，所以一列要是一個元件，插槽用 `useRowSlots()` 交給它，沒變的列才不會跟著重畫。範本 `ui/ChptTimeline.vue` 與 `ui/timeline/TimelineRow.vue`。
- 不換行、左右捲的清單，和寬度照內容的選單：最寬的那一列要一直畫著，不然捲動時忽寬忽窄。`widestAt()` 挑出是第幾列，放進 `keep`，範本 `ui/ChptJsonViewer.vue`。
- 欄寬自動分配的 `<table>`：把每一欄最寬的字放在欄標題裡撐著（看不見、`aria-hidden`），不然一捲動欄寬就跟著畫出來的列變。最寬的用 `useTextMeter()` 照實際的字型、`pickWidest()` 從全部的資料裡挑，範本 `ui/ChptFixedTable.vue` 的 `widest`。
- 跨列合併的儲存格：`together` 說哪幾列要一起畫，不然只畫到一半時右邊的格子會位移。
- 「全部」要從資料算，不要從畫面上找：`querySelectorAll()` 只找得到畫出來的。
- 誰在捲、每列多高、篩選、上面多了幾筆、變寬變窄、`Ctrl + F`、列印，`useRowWindow()` 都處理好了。
- 測試的環境（jsdom）量不到高度，一律全部畫出來；要測只畫一部分的樣子，用 `tests/shared/fakeList.ts`。新的清單、選單加在 `tests/ui/longLists.spec.ts`，現場的清單與卡片加在 `tests/ui/longCards.spec.ts`，有插槽的加在 `tests/ui/longSlots.spec.ts`。
- 算統計、名單的函式：用 `tests/shared/countReads.ts` 數它讀了幾次，資料兩倍時次數也只能兩倍。

由 `tests/shared/longListRules.spec.ts` 檢查寫法。圖表的見 `.agents/skills/component-library/references/chart-patterns.md`「大量資料」。

## 深色模式

`darkMode: 'class'` —— 由 `useDarkMode()` 在 `<html>` 掛 `.dark`。

### 命名規則：有數字 = 固定，無數字 = 跟主題

```html
<div class="bg-primary-600">   <!-- 永遠 #2563EB -->
<div class="text-accent">      <!-- 淺色 primary-700 / 深色 primary-400 -->
```

帶數字的色階是「我就是要這個顏色」的逃生門；主題化角色才會隨 `.dark` 翻轉。

### 角色對照

| 用途 | 角色 | 說明 |
|---|---|---|
| 文字 | `content-primary` / `-secondary` / `-tertiary` / `-disabled` | 主要到次要 |
| 實心底上的文字 | `content-on-solid` | **兩個主題都是白色**（見下方） |
| 背景 | `surface-primary` / `-secondary` / `-tertiary` / `-highlighted` | |
| 軌道 / 停用填色 | `surface-muted` | 開關軌道、步驟連接線、停用按鈕 |
| 邊框 | `stroke-light` / `-default` / `-medium` / `-focus` | `-focus` 是焦點框 |
| 品牌前景 | `accent` / `accent-strong` | 文字、邊框、icon |
| 品牌實心底 | `accent-solid` / `accent-solid-hover` | 配 `text-white` |
| 品牌淡底 | `accent-subtle` / `-subtle-hover` / `-subtle-border` / `-on-subtle` | |
| 語意色 | `success` / `warning` / `danger` / `info` + 同樣的 `-solid` / `-subtle` / `-on-subtle` | |

### 三種用途不能混用

深色模式最容易做錯的地方：

```html
<!-- ✅ 前景：深色底要往較亮的階移，所以用 accent -->
<span class="text-accent">連結</span>

<!-- ✅ 實心底：底色兩個主題都維持深色階，所以白字一直成立 -->
<button class="bg-accent-solid text-white">送出</button>

<!-- ❌ 錯：accent 在深色下是 primary-400（亮藍），白字對比只有 2.1:1 -->
<button class="bg-accent text-white">送出</button>

<!-- ✅ 淡底：配 on-subtle，不要配 -800 這種寫死的深色 -->
<div class="bg-danger-subtle text-danger-on-subtle border border-danger-subtle-border">

<!-- ❌ 錯：深色下 bg-danger-subtle 是 #7F1D1D，text-danger-800 是 #991B1B，看不見 -->
<div class="bg-danger-subtle text-danger-800">
```

### 常見對照

| 舊寫法 | 換成 |
|---|---|
| `bg-white` | `bg-surface-primary` |
| `bg-neutral-50` | `bg-surface-secondary` |
| `bg-neutral-100` | `bg-surface-tertiary` |
| `bg-neutral-300` | `bg-surface-muted` |
| `text-neutral-900` / `-800` / `-700` | `text-content-primary` |
| `text-neutral-600` | `text-content-secondary` |
| `text-neutral-500` | `text-content-tertiary` |
| `text-neutral-400` | `text-content-disabled` |
| `border-neutral-200` | `border-stroke-light` |
| `border-neutral-300` | `border-stroke-default` |
| `focus:border-primary-500` | `focus:border-stroke-focus` |
| `bg-primary-50` | `bg-accent-subtle` |
| `bg-primary-100`（hover） | `bg-accent-subtle-hover` |
| `text-primary-600` | `text-accent` |

### 可以保留原樣的

- `text-white` / `text-black` —— 實心底上的文字，實心底不隨主題變亮
- `bg-black/60` —— modal 遮罩、canvas 疊層，兩個主題都該是黑的
- 元件自己的皮膚變體 —— `<ChptTooltip theme="light">`、`<ChptTag color="dark">`
  是呼叫端指定的外觀，不是 app 主題。接上主題化角色反而會毀掉 prop 的意義

### 兩道 CI 關卡

- `npm run check:theme` —— 元件庫（包括圖表）、範例、所有頁面（`src/views`、`src/layouts`，`D3Learning` 除外）與 AI 用的模板（`.agents/skills/`）不得出現寫死的顏色：
  灰階與白底（`bg-white`、`text-gray-500`）、Tailwind 的色名（`bg-blue-500`）、方括號裡的色碼（`bg-[#3b82f6]`）、D3 `.attr('fill', '#374151')`。
  帶數字的品牌色階（`bg-success-500`）是刻意固定的，可以。
  元件與文檔的 `<style>` 裡也不得寫死色值（`#fafafa`、`rgb(55 65 81)`），
  要用 `rgb(var(--t-<角色>))`，例如 `color: rgb(var(--t-content-primary))`。
  黑色陰影 `rgba(0, 0, 0, …)` 允許；刻意固定的顏色在同一行註明 `theme-ok`。
  文檔頁只檢查 `<template>` 與 `<style>`（`<script>` 裡是程式碼範例字串）。
- `npm run check:contrast` —— 每個「前景 × 背景」在兩個主題都要達 WCAG AA
  （目前 58 組，最緊的是淺色警告前景 4.92:1）

新增或修改主題化角色時，對比度檢查會直接告訴你哪一組不合格。

### 坑

**`@apply` 找不到 class 會讓 build 失敗，template 裡卻不會。** 所以寫錯的
主題化 class（例如色彩 key 用了 camelCase，產出 `text-accent-onSubtle`）
在模板中只會靜靜沒有顏色。改完務必確認 build 產物真的含
`.text-accent-on-subtle{...}`，不要只看原始碼有寫。

**Tailwind 預設的 opacity 階沒有 98。** `bg-surface-primary/98` 不會產出任何
規則。可用的階是 0/5/10/20/25/30/40/50/60/70/75/80/90/95/100。

## 浮出的面板

下拉選單、泡泡、右鍵選單、對話框。以下由 `tests/shared/floatingRules.spec.ts` 檢查。

| 種類 | 會怎樣 | 寫法 |
|---|---|---|
| 跟著按鈕、欄位的（`absolute top-full`） | 表格、對話框、`overflow-hidden` 的卡片把它切掉，或多出一條捲軸；在畫面底部時有一截在外面 | `v-stay-in-view`（`shared/stayInView.ts`），外面一層 `relative` |
| 放到 `<body>` 的（`<Teleport>` + `fixed`） | 打開它的選單畫在瀏覽器的最上層，`z-index` 再大也蓋不過 | 最外層 `v-top-layer`（`shared/topLayer.ts`） |
| 〃 | 看板全螢幕時，瀏覽器只畫看板裡面的東西，等於沒打開 | `:to` 用 `useOverlayTarget()`（`shared/overlayTarget.ts`），不寫死 `body` |

```html
<div class="relative">
  <button type="button">…</button>
  <!-- 跟欄位一樣寬的加 .full；v-show 寫在前面 -->
  <div v-show="open" v-stay-in-view.full class="absolute left-0 top-full z-dropdown mt-1 flex max-h-64 w-full flex-col …">
    <p class="shrink-0">最近使用</p>
    <ul class="min-h-0 overflow-y-auto">…</ul>
  </div>
</div>

<!-- const place = useOverlayTarget() -->
<Teleport :to="place">
  <div v-if="editing" v-top-layer class="fixed inset-0 z-modal">…</div>
</Teleport>
```

- 位置寫成 class，那是第一選擇：放得下就照寫的。放不下換到對面，還是放不下就縮矮。`:style` 不要寫位置與高度，會被蓋掉。
- 會被外面的框切掉、或被固定欄蓋住時才進最上層：元素不搬家，焦點、Tab 的順序、`contains()`、事件冒泡都不變。沒有最上層的瀏覽器（Chrome 114、Safari 17、Firefox 125 以前）改用 `position: fixed`。
- 面板裡還有自己捲的清單時，面板用 `flex flex-col`、清單加 `min-h-0`，畫面太矮時縮的才是清單，標題與按鈕留著。`ChptPopover` 的內容在最外面那一層加 `data-fill`。
- 一直留在頁面上的訊息區給 `v-top-layer` 一個值（最新一則的 id），來了新的就再看一次；沒有訊息時給 `false`。
- `useOverlayTarget()` 平常是 `'body'`。有元素全螢幕時是它裡面的一層（`[data-overlay-host]`，不佔位置，字級、對齊照 `<body>` 的）；打開之後才進出全螢幕的跟著搬，焦點、打到一半的字、捲動位置都留著。
- 用 `document.body.append()` 加上去的（報讀區、複製用的隱藏欄位）也一樣，寫成 `(overlayHost() ?? document.body).append()`。下載用的 `<a>` 不用，看不到也按得下去。
- 面板裡的文字不會跟著表格置中、不換行（`styles/library.css` 的 `[data-floating]`）；表格、工具列用 `:deep()` 改按鈕時，排除 `[data-floating]` 裡面的。

## z-index 層級（已修正衝突）

舊版 `tailwind.config.js` 與 `designTokens.js` 兩份 z-index 順序互相矛盾（前者 `dropdown(90) > tooltip(60)`，後者相反）。統一為：

| 語意 | 值 | 用在 |
|---|---|---|
| `sticky` | 100 | 頁面自己的固定表頭（`ChptTable`、`ChptFixedTable` 在自己的框裡面排，不用它） |
| `dropdown` | 200 | `ChptSelect`、`ChptDropdown`、`ChptPopover`、`ChptFilter` 等展開的面板 |
| `backdrop` | 300 | 頁面自己的遮罩 |
| `modal` | 400 | `ChptConfirmHost`、`ChptCommandPalette`、`ChptImageViewer` 等蓋住畫面的 |
| `popover` | 500 | `ChptPopconfirm` |
| `tooltip` | 600 | `ChptTooltip`、`ChptDataTooltip`（**必須高於 modal**） |
| `toast` | 700 | 頁面自己的通知（`ChptToast` 固定在 9999） |

`ChptModal` 可以同時開好幾個，誰在上面由 `shared/useModalManager.ts` 依點擊的先後排。

用法：`class="z-modal"`、`z-index: var(--z-tooltip)`。

這些只在一般的層裡比大小。瀏覽器的最上層（全螢幕的元素、`<dialog>`、`v-stay-in-view` 抬上去的面板）永遠在它們前面，後打開的蓋在先打開的上面，見「浮出的面板」。

## 從舊寫法遷移

以下 class 已移除，請改用右欄：

| 舊 | 新 | 原因 |
|---|---|---|
| `.transition-all` | Tailwind 內建 `transition-all` | 舊版覆蓋內建，會全域改掉動畫時間 |
| `.transition-colors` | Tailwind 內建 `transition-colors` | 同上 |
| `.shadow-primary`（手寫） | `shadow-primary`（theme 產生） | 撞名重複定義 |
| `.spacing-xs / sm / md / lg` | `gap-2 / gap-4 / gap-6 / gap-8` | 純粹重造輪子 |
| `.truncate-2 / -3` | `line-clamp-2 / line-clamp-3` | Tailwind 3.3+ 已內建 |
| `.yield-low / normal / high` | 直接刪除 | 業務規則不屬於元件庫 |
| `#app { height: 100vh }` | 需要滿版時寫在應用專案自己的 CSS | 元件庫不該規定宿主版面 |

CSS 變數名稱**全數保持不變**，既有元件的 scoped CSS 不需修改。新增的變數：

- `--viz-axis-line` / `--viz-axis-text` / `--viz-axis-grid` / `--viz-axis-label` / `--viz-axis-tick`
- `--viz-cat-1` ~ `--viz-cat-10`
- `--viz-missing` / `--viz-reference` / `--viz-selection` / `--viz-highlight`
- `--color-success-hover` / `-danger-hover` / `-warning-hover` / `-info-hover`
- `--font-size-*` / `--font-weight-*` / `--line-height-*` / `--spacing-*`
- `--duration-*`（附 ms 單位，供 CSS 用；D3 請 import `duration`）

---

## 深色模式（Dark Mode）

採 **class 策略**，四個環節缺一不可：

| 環節 | 檔案 | 作用 |
|---|---|---|
| 1. Tailwind 設定 | `tailwind.config.js` → `darkMode: 'class'` | 深色模式聽 `<html>` 的 `.dark`，不是作業系統偏好 |
| 2. 狀態來源 | `library/shared/useDarkMode.ts` | 在 `<html>` 掛 / 卸 `.dark`，並存進 `localStorage` |
| 3. 令牌覆寫 | `src/design/tokens.js` → `darkColors` / `darkViz` | 提供深色的文字 / 背景 / 邊框 / 軸線值 |
| 4. 變數注入 | `src/design/tokensPlugin.js` | 把 3. 產出到 `.dark { … }`，變數名稱與亮色相同 |

> ⚠️ 少了第 1 步，Tailwind 會落回 `darkMode: 'media'`，切換鈕按了完全沒反應——
> 這正是先前的狀況（切換鈕只改 `<body class="dark-mode">`，而沒有元件在聽它）。

### 元件怎麼寫

**用主題化角色**，它們會自動翻轉，不需要另外寫深色的樣式：

```html
<span class="text-accent">連結</span>
<div class="border border-stroke-default bg-surface-secondary text-content-primary">卡片</div>
```

```css
/* scoped CSS：同樣的角色，加上 --t- */
.panel {
  color: rgb(var(--t-content-primary));
  background: rgb(var(--t-surface-secondary));
  border: 1px solid rgb(var(--t-stroke-default));
}
```

需要比角色深一階、淺一階時，先看「角色對照」裡有沒有（`accent-strong`、`-subtle-hover`…）。沒有對應角色的才寫 `on-dark:`，例如次要品牌色 `text-secondary-600 on-dark:text-secondary-200`。
元件裡不要用 Tailwind 的 `dark:`：它看的是專案自己的 `darkMode` 設定，別的專案沒設成 `class` 時會跟著電腦的深淺色走，跟畫面對不起來（`tests/design/preset.spec.ts` 會擋下來）。

元件裡有自己底色的元素，同一個元素也要寫字色，沒有特別的就用 `text-content-primary`；條件式的底色，每一種都要有。少寫時字色跟著網頁：文件站的網頁剛好是同一個顏色，看不出來，放到深色底、白字的頁面就變成白底白字（`tests/design/surfaceText.spec.ts` 會擋下來）。

自己寫的 `<input>`、`<textarea>`、`<select>` 要寫底色與框線顏色，不然底色是瀏覽器預設的灰、框線是亮白色，深色模式下跟旁邊的欄位不一樣。少寫底色會被 `tests/design/nativeFields.spec.ts` 擋下來：

```html
<select class="rounded-md border border-stroke-default bg-surface-primary text-content-primary">…</select>
```

會自動翻轉的變數：`--t-*`、`--color-text-*`、`--color-bg-*`、`--color-border-*`、
`--viz-axis-*`、`--viz-missing`、`--viz-selection`、`--viz-highlight`。
**不會**翻轉的：`--color-primary-*`、`--color-neutral-*`、語意色階、`--viz-cat-*`。

### API

```ts
import { useDarkMode } from '@/components/library'

const { isDark, mode, setMode, toggle } = useDarkMode()

toggle()             // light ⇄ dark
setMode('system')    // 跟隨作業系統，並持續監聽變化
mode.value           // 'light' | 'dark' | 'system'
```

狀態是 module-scoped 單例，頁面上放幾顆 `<ChptDarkModeToggle />` 都會同步。
應用程式進入點需呼叫一次 `initDarkMode()`（`src/main.js` 已接），
`index.html` 另有一段前置腳本在首次繪製前套用主題，避免畫面閃爍。

## 待辦

- [ ] 確認 `src/assets/animations.css` 的 keyframes 是否與 `tailwind.config.js` 的 `keyframes` 重複，重複的刪掉一邊
- [ ] `.btn` / `.input` / `.tag` 待頁面遷移到 ChptButton / ChptInput 後移除
- [ ] `primary` 色階 400→500→600 明度落差偏大，若要做平滑漸層需重新校準
