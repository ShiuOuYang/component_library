# 圖表開發規範

圖表都是 `<script setup lang="ts">` + D3 v7。新增時先讀一個相近的現有圖表，不要從零開始：

| 類型 | 參考 |
|---|---|
| 單一數值、SVG 由 template 繪製 | `GaugeChart.vue` |
| 圖例、提示框、互動 | `PieChart.vue` |
| 座標軸、長條 | `HorizontalBarChart.vue`、`HistogramChart.vue` |
| 雙軸、縮放、大量資料 | `DualAxisComboChart.vue` 與 `composables/dualAxis/` |

## 分工

- **計算**放 `charts/utils/xxx.ts`，寫成純函式並單獨測試；這個目錄的覆蓋率門檻是 95%。
- **元件**只負責 props、比例尺、繪製和事件。
- 同一批 SVG 節點只由一方管理：要嘛 Vue template，要嘛 D3，不要混用。

## 共用工具（都在 `charts/` 底下）

| 工具 | 用途 |
|---|---|
| `chartTheme.ts` 的 `chartTheme` | 文字、軸線、格線等顏色 |
| `chartTheme.ts` 的 `chartPalette` | 資料色與狀態色 |
| `composables/useAutoResize.ts` | 跟著容器大小，已處理防抖與卸載 |
| `composables/useChartScales.ts` | 雙軸與分面圖的比例尺 |
| `composables/useD3Brush.ts` | 框選縮放 |
| `composables/useChartSync.ts` | 多張圖同步縮放與游標 |
| `utils/tooltipPlacement.ts` | 提示框不超出邊界 |
| `utils/chartText.ts` | 估算文字寬度、挑選可讀的文字色 |
| `utils/largeData.ts` | 大量資料與 Canvas 取色 |

## 慣例

- 基礎 props：`width`、`height`、`autoResize`、`debounceDelay`、`margin`；依「基礎、數據、軸、樣式、互動」分區並加註解。
- 需要 `clipPath` 或漸層時，id 必須每個實例唯一，用 Vue 的 `useId()`。
- 提示框用具名插槽 `tooltip`，提供 `tooltip-data` 與 `tooltip-visible`。
- 尺寸變動時送出 `chart-resize`；其他事件用 `<對象>-click` 這類 kebab-case 名稱。
- 顏色從 `chartTheme`、`chartPalette` 取，不寫色碼，也不要引用 `@/design`。
- 類別超過 8 種時，其餘併成「其他」，不要循環用色。
- 狀態色要同時配圖示或文字。
- 空資料、單筆資料、`null` 值都要能正常顯示，並各寫一個測試。
- SVG 要有 `role` 與可讀的名稱。
