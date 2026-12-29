# 圖表：模板以外的部分

<!-- 副本：由 npm run inventory 從 .agents/skills/component-library/ 產生，要改請改那裡 -->

先複製 `.agents/skills/component-library/assets/Chart.template.vue`。它已經有滑過、點選、鍵盤、手機、窄畫面、資料定時更新、放進外框、給螢幕閱讀器的表格，這份只講模板沒有、需要時才加的。

檔案都在 `src/components/library/charts/`：互動與版面在 `composables/`，計算在 `utils/`。完整清單在 `shared-inventory.md`，參數與用法寫在各檔案開頭的註解。

## 畫法

- 圖形寫在樣板裡（`v-for`），`d3` 只拿來算：比例尺、面積、堆疊、極值。不要用 `d3.select`、`d3.axisBottom` 去改 Vue 畫的東西。
- `:key` 用名稱或編號，不用第幾個；名稱可能重複時先經過 `uniqueKeys()`。
- 滑過哪一個不要放進算位置的 `computed`，不然滑鼠每動一下，整張圖重算一次。
- 極值用 `utils/extent.ts` 的 `minOf`、`maxOf`、`extentOf`。`Math.max(...array)` 幾萬筆就會出錯，整張圖不見（ESLint 會擋）。
- 顏色用 `chartTheme`（文字、格線、底色）與 `chartPalette`（資料），寫在 `:style`。類別最多 8 色，再多併成「其他」；只有代表好壞時才用綠、黃、紅，而且要配文字或圖示。
- 漸層、裁切的 `id` 用 `useId()` 接上圖的名稱，同一頁放兩張才不會互相影響。
- 沒有資料是 `null`，不當成 0：線在那裡斷開，提示框寫「—」。

## 不要自己重寫的

| 要做的 | 用什麼 |
|---|---|
| 跟著容器的寬度 | `useAutoResize()` |
| 放在 `ChptChartFrame` 裡配合高度 | 高度由列數決定 `useFrameRows()`；有 `height` 的 `useFrameHeight()` |
| 滑過、鍵盤停著、手指點開的是哪一個 | `useItemCursor()`：記名稱，資料更新後還是同一個 |
| 選取的不在新的資料裡 | `usePresent()` |
| 記的是第幾筆（沒有名稱可以認） | `useFollowItem()`：資料多一筆時跟著同一筆走 |
| 提示框放哪裡 | `useTooltipFit()` 加 `tooltipPlacement()` |
| 手機上點一下看、點外面收起來 | `useTouchHover()` |
| 數字、刻度 | `numberText()`、`ticksFormat()`；件數的刻度 `countTicks()`；時間軸 `timeTickFormat()` |
| 名稱太長 | 左側 `nameClipper()`；長條下方 `bandNames()`；圖上的標籤彼此讓開 `placeLabels()` |
| 給螢幕閱讀器的表格 | `ChartHiddenTable.vue`；可能有幾千列的加 `useTableRows()` |

## 拖曳

滑鼠、手指、觸控筆同一套。圖面加 `touch-pan-y touch-pinch-zoom`（左右拖是操作、上下滑還是捲動頁面），參考線、把手加 `touch-none`。

沿著 X 軸拖出一段：

```ts
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.selectable,
  indexAt: (event) => indexAtX(event.clientX),
  onSelect: ([from, to]) => setRange(from, to),
})
function onClick(): void {
  // 拖曳後瀏覽器還會補送一次 click
  if (consumeClick()) return
  …
}
```

其他的拖曳（參考線、節點、框選）用 `usePointerDrag()`。一定要寫 `cancel`：手指往上滑變成捲動時，把畫面還原，不送出結果。範例：參考線 `GaugeChart.vue`，框選 `ScatterChart.vue`。

拖曳做得到的，鍵盤也要做得到：

- 參考線：方向鍵移動，加 Shift 一次多一點。
- 框選：Shift + 方向鍵，用 `utils/keyBox.ts` 的 `boxAround()`、`stretchBox()`。
- 有哪些鍵可以用，寫在圖的 `aria-label`（文字的 `keyHint`）或畫面上。

## 縮放

- 鍵盤一律 `＋`、`−` 縮放，`0` 看全部，方向鍵走到外面時畫面跟著移：`utils/keyZoom.ts` 的 `zoomFactor()`、`zoomSpan()`（連續的軸）、`zoomItems()`（第幾筆到第幾筆）、`zoomNames()`（類別）、`slideTo()`。
- 滾輪縮放預設要按著 Ctrl，不然頁面捲到圖上就卡住：`wheelModifierPressed()`。
- 放大之後畫面上要有「重設」。右上角放不放得下用 `cornerTaken()` 看，才不會蓋到標題、圖例。
- 範圍開放給外面控制（`v-model:range` 這類），多張圖才能連動。

範例：時間軸 `TimeSeriesChart.vue`，第幾筆 `ControlChart.vue`，時間區段 `StateTimeline.vue`。

## 比容器寬、要左右捲

期數多、每一期不能再窄的圖，在自己的框裡捲，不撐開頁面：

- 捲動的框加 `v-scroll-region.hint`，看得出右邊還有。
- `useChartScroll()`：一開始看哪裡（時間軸用 `latest`，看最新的）；鍵盤移動時 `reveal()` 把目前的捲進畫面。
- `ChartAxisPin.vue`：捲過去之後，座標軸的數字與名稱留在左邊。
- 每一點都是元素、可能有上千期的，用 `useDrawnRange()` 只畫看得到的那一段。

範例：`MultiVariChart.vue`、`EwmaCusumChart.vue`。

## 大量資料

| 資料 | 作法 |
|---|---|
| 折線、面積超過畫面的像素 | `lineRows()`：每一欄像素只留頭、尾、最高、最低，尖峰不會不見 |
| 超過 `MANY_DOTS`（1500）個點 | `dotPath()` 把同色的點合成一條路徑；有很多顏色的用 `dotLayers()` |
| 點沒有各自的元素之後，滑過要找是哪一點 | `nearestPointIndex()` |
| 幾萬個點以上 | 畫在 `<canvas>`；顏色先經過 `resolveCanvasColor()`，它看不懂 CSS 變數 |

重的計算不要放在滑過會觸發的地方。做完用一萬筆在瀏覽器實際滑過、拖曳一次。範例：`ScatterChart.vue`、`TimeSeriesChart.vue`。

## 匯出成圖片

`ChptChartFrame` 會把畫面上的圖轉成 PNG、SVG。只給操作用的東西（按鈕、提示框、鍵盤說明）加 `data-export-ignore`，不會印在圖片上。圖例、標題、結論要在圖片裡，不要加。

## 對外的介面

- 欄位對應：資料長什麼樣子由使用端決定，用 `labelField`、`valueField` 這類 prop 指定，不要求先轉換。
- 事件用 kebab-case：`xxx-click`、`xxx-hover`（離開時給 `null`）、`chart-resize`；事件的內容帶上原本那一筆資料（`datum`）。
- 選取、範圍、隱藏的圖例用 `v-model:名稱`，不寫也能用（`useOwnValue()`）。
- 提示框開放 `tooltip` 插槽，並給 `enableTooltip` 可以關掉。
- 尺寸用 `width`、`height`（或 `rowHeight`）、`autoResize`、`debounceDelay`，名稱跟其他圖一樣。

## 測試

- `tests/charts/samples.ts` 加一筆之後，跨圖表的測試就會跑到。寫的時候先跑這幾個（二十幾秒；整個 `tests/charts` 要幾分鐘）：

  ```bash
  npx vitest run tests/charts/samples.spec.ts tests/charts/ownValue.spec.ts tests/charts/frameHeight.spec.ts tests/charts/narrowLayout.spec.ts tests/charts/touchHover.spec.ts tests/charts/shortcuts.spec.ts tests/charts/escapeKey.spec.ts -t 你的名稱Chart
  ```

- 計算另外測：`tests/charts/名稱.utils.spec.ts`，數字用手算得出來的例子，統計方法註明出處。
- 測試環境沒有版面，寬度用 `width` 這個 prop 給；要量位置的用 `tests/shared/fakeLayout.ts`。
