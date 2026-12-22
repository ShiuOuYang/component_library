<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-6xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2">EnterprisePareto 柏拉圖</h1>
        <p class="text-lg text-content-secondary">
          少數幾種原因佔了大部分的問題：長條由大到小、紅線是累積百分比，看幾項加起來到 80%，就知道先處理哪些。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library/charts</code> 匯入。
        </p>
      </div>

      <section id="basic" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">基本示範</h2>
        <p class="text-sm text-content-secondary mb-4">
          <code>data</code> 每列一個類別（同一個類別有好幾列時加總），自動由大到小排序。累積超過參考線（預設 80%）之後的小項目併成一筆「其他」，滑過去會列出裡面有哪些。
          滑過整欄或 X 軸上的名稱都會顯示數量、佔比與累積百分比，很矮的長條不用對準。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          點長條選取要一起處理的缺陷，右上角顯示合計與占比。鍵盤：Tab 進到圖裡，← → 逐欄、Home／End 到頭尾，Enter 或空白鍵選取；Esc 先收提示框，再清除選取。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3 text-sm text-content-secondary">
          <label class="flex items-center gap-2"><input v-model="aligned" type="checkbox" />左右軸對齊（<code>value-domain="total"</code>）</label>
          <label class="flex items-center gap-2"><input v-model="folded" type="checkbox" />小項目併成「其他」</label>
          <label class="flex items-center gap-2"><input v-model="showValues" type="checkbox" />在長條上寫數值</label>
        </div>
        <div class="bg-surface-secondary rounded-xl p-2 sm:p-4 border border-stroke-light">
          <div style="height: 440px">
            <EnterprisePareto
              v-model:selected="paretoSelected"
              :data="defectData"
              title="缺陷柏拉圖分析"
              x-axis-label="缺陷類型"
              :value-domain="aligned ? 'total' : null"
              :enable-threshold-filter="folded"
              :show-values-on-bars="showValues"
              :auto-resize="true"
            />
          </div>
        </div>
        <p class="text-sm text-content-secondary mt-2" aria-live="polite">目前選取：{{ paretoSelected.length ? paretoSelected.join('、') : '無' }}</p>
        <ChptCodeBlock class="mt-4" language="html" :code="basicSnippet" />
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">EnterprisePareto API</h2>
        <ApiTable of="EnterprisePareto" title="資料與尺寸 Props" :rows="dataProps" />
        <ApiTable of="EnterprisePareto" title="座標軸 Props" :rows="axisProps" />
        <ApiTable of="EnterprisePareto" title="長條、累積線與參考線 Props" :rows="seriesProps" />
        <ApiTable of="EnterprisePareto" title="其他 Props" :rows="otherProps" />
        <ApiTable of="EnterprisePareto" title="Events / Slots" :rows="eventRows" />
        <ApiTable of="EnterprisePareto" title="方法（ref）" :rows="enterpriseMethods" />
      </section>

      <section class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">ParetoChart（簡易版）</h2>
        <p class="text-sm text-content-secondary mb-4">
          較早期的柏拉圖，內建統計資訊卡與載入／空狀態，輸入格式是 <code>{ name, count }</code>。
          新程式建議用上面的 EnterprisePareto。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          滑過任一欄看數量、佔比與累積百分比（累積點會拉一條虛線到右側軸）；<strong>點一下</strong>選取（<code>v-model:selected</code>），
          其他長條變淡。Tab 進圖後 ← → 逐項、Enter 選取、Esc 取消。
        </p>
        <div class="mb-4">
          <ParetoChart v-model:selected="paretoSel" :pareto-input-data="simpleData" :cumulative-threshold="90" :chart-height="320" :show-statistics="false" />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ paretoSel ? `選取：${paretoSel}` : '（點一根長條）' }}</p>
        </div>
        <ApiTable of="ParetoChart" title="ParetoChart Props / Events" :rows="simpleParetoProps" />
        <ApiTable of="ParetoChart" title="Slots" :rows="simpleParetoSlots" />
        <ApiTable of="ParetoChart" title="方法（ref）" :rows="simpleParetoMethods" />
      </section>
    </div>
  </div>
</template>

<script setup>
import { EnterprisePareto, ParetoChart } from '@/components/library/charts'
import { ref } from 'vue'
import { ChptCodeBlock } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const basicSnippet = `<!-- 大小跟著容器 -->
<div style="height: 440px">
  <EnterprisePareto v-model:selected="picked" :data="rows" title="缺陷柏拉圖分析" value-domain="total" auto-resize />
</div>`

const defectData = [
  { category: '刮傷', value: 150 },
  { category: '異色', value: 96 },
  { category: '氣泡', value: 72 },
  { category: '偏移', value: 58 },
  { category: '污漬', value: 31 },
  { category: '缺件', value: 14 },
  { category: '翹曲', value: 9 },
  { category: '毛邊', value: 5 },
]
const aligned = ref(true)
const folded = ref(true)
const showValues = ref(true)

const dataProps = [
  { name: 'data', type: 'ChartDatum[]', def: '—', desc: '每列一個類別（必填），例如 [{ category, value }, …]；同一個類別有好幾列時加總，負數當 0' },
  { name: 'categoryField / valueField', type: 'string', def: "'category' / 'value'", desc: '欄位名稱映射' },
  { name: 'autoSort / sortOrder', type: "boolean / 'desc' | 'asc' | 'none'", def: "true / 'desc'", desc: '依數值排序；關閉時照傳入順序' },
  { name: 'enableThresholdFilter / otherLabel', type: 'boolean / string', def: "true / '其他'（依語系）", desc: '累積超過參考線百分比之後的項目併成一筆「其他」，提示框列出裡面有哪些；只剩一項時不併。資料裡本來就叫這個名稱的也併進去' },
  { name: 'width / height', type: 'number', def: '800 / 600', desc: '圖表尺寸（px）；autoResize 時改由容器決定' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 150', desc: '跟著容器大小重畫（容器沒有固定高度時用 height）與重畫延遲（ms）' },
  { name: 'margin', type: 'Partial<ChartMargin>', def: '自動', desc: '四周留白，可以只給其中幾邊；沒給的依標題、刻度文字的長度決定' },
  { name: 'title', type: 'string', def: "''", desc: '圖表標題；右上角有選取合計時會讓開，圖窄時排成兩行' },
  { name: 'emptyText', type: 'string', def: '依語系', desc: '沒有資料時的文字；給空字串就不顯示' },
]
const axisProps = [
  { name: 'xAxisLabel / xAxisFormat / xAxisAngle', type: 'string / (v) => string / number', def: "'' / null / 自動", desc: 'X 軸標題、類別顯示的文字與角度；沒給角度時放得下就放平，放不下轉 -45 度' },
  { name: 'yAxisLeftLabel / yAxisLeftFormat', type: 'string / (v) => string', def: "'數量' / null", desc: '左軸（數量）標題與格式；標題給空字串就不顯示' },
  { name: 'valueDomain', type: "[min, max] | 'total' | null", def: 'null', desc: "左軸範圍；null 依資料並多留 10%。'total' 用全部的合計當最大值：左右兩軸對齊，累積線從第一根長條的頂端開始" },
  { name: 'yAxisRightLabel / yAxisRightFormat', type: 'string / (v) => string', def: "'累積百分比 (%)' / v => `${v}%`", desc: '右軸（累積百分比）標題與格式；累積線、參考線都關掉時不畫右軸' },
]
const seriesProps = [
  { name: 'barColor / barHoverColor', type: 'string', def: "'#3b82f6' / '#2563eb'", desc: '長條與滑過時的顏色' },
  { name: 'barPadding', type: 'number', def: '0.2', desc: '長條間距（band 的比例）' },
  { name: 'barBorderRadius / barCornerRadius', type: 'number', def: '2 / null', desc: '長條圓角；barCornerRadius 是別名，有值時優先' },
  { name: 'showValuesOnBars / valueFormat', type: 'boolean / (v) => string', def: 'false / 千分位、最多 2 位小數', desc: '在長條上方顯示數值（放不下時隔幾個標一個）；格式也用在提示框、選取合計與朗讀' },
  { name: 'showCumulativeLine / lineColor / lineWidth', type: 'boolean / string / number', def: "true / '#ef4444' / 2", desc: '累積百分比曲線' },
  { name: 'showLinePoints / showCumulativePoints', type: 'boolean', def: 'true / null', desc: '曲線上的圓點；showCumulativePoints 是別名，有值時優先' },
  { name: 'pointRadius / pointFillColor', type: 'number / string', def: "4 / '#ef4444'", desc: '圓點大小與顏色' },
  { name: 'showReferenceLine / referenceLinePercent', type: 'boolean / number', def: 'true / 80', desc: '參考線（80/20 法則）與它的百分比' },
  { name: 'referenceLineColor / referenceLineWidth / referenceLineDash', type: 'string / number / number[]', def: "'#10b981' / 2 / [5, 5]", desc: '參考線樣式' },
]
const otherProps = [
  { name: 'enableTooltip', type: 'boolean', def: '自動', desc: '內建提示框。沒給時：用了 #tooltip 或監聽 tooltip-show 就不顯示，其他情況顯示；true 一定顯示；false 不顯示，也不發 tooltip-show' },
  { name: 'animationDuration', type: 'number', def: '500', desc: '轉場動畫時間（ms）；改大小時不做動畫' },
  { name: 'selected', type: 'string[]', def: '[]', desc: '選取的類別（v-model:selected）；選到的長條加外框，其他淡化，並顯示合計與占比' },
  { name: 'selectable', type: 'boolean', def: 'true', desc: '可點整欄、X 軸上的名稱，或用鍵盤（Enter／空白鍵選取、Esc 清除）選取' },
]
const eventRows = [
  { name: '@bar-click', type: '{ event, data }', def: '—', desc: '點一欄，或在長條上按 Enter、空白鍵。data 是那個類別的資料，加上 cumulative、cumulativePercent；「其他」另有 isOther、originalItems' },
  { name: '@bar-hover', type: '{ event, data, clientX, clientY }', def: '—', desc: '滑到一欄' },
  { name: '@tooltip-show / @tooltip-hide', type: '{ data, position } / —', def: '—', desc: '滑到一欄或用鍵盤移到長條上／離開。position 有視窗座標 pageX、pageY 與容器座標 containerX、containerY' },
  { name: '@update:selected', type: 'string[]', def: '—', desc: '選取變更（v-model:selected）' },
  { name: '@chart-ready', type: '—', def: '—', desc: '第一次畫完（只發一次）' },
  { name: '@chart-resize', type: '{ width, height }', def: '—', desc: 'autoResize 量到新尺寸' },
  { name: '#tooltip', type: 'slot { tooltipData, tooltipVisible, position }', def: '—', desc: '換成自己的提示框（內建的就不顯示）。離開後 tooltipData 保留最後一筆，可以淡出；position 同 tooltip-show' },
]
const enterpriseMethods = [
  { name: 'select(categories)', type: '(string[]) => void', def: '—', desc: '用程式選取類別' },
  { name: 'clearSelection()', type: '() => void', def: '—', desc: '清除選取' },
  { name: 'selection()', type: '() => ParetoSelectionSummary | null', def: '—', desc: '選取項目的數量、合計、占比與類別' },
  { name: 'render() / forceRerender()', type: '() => void', def: '—', desc: '重畫圖表' },
]
const paretoSelected = ref(['刮傷', '異色'])

const simpleParetoProps = [
  { name: 'paretoInputData', type: '{ name, count }[]', def: '[]', desc: '輸入資料' },
  { name: 'cumulativeThreshold', type: 'number', def: '80', desc: '累積百分比門檻（%）；從最多的開始累積，達到門檻之後的項目併成一根「其他」' },
  { name: 'otherLabel', type: 'string', def: "'其他'（依語系）", desc: '併起來的那一根的名稱；資料裡本來就叫這個名稱的也併進去，固定排最後' },
  { name: 'chartWidth / chartHeight', type: 'number', def: '0 / 400', desc: '圖表尺寸；寬度 0 表示跟著容器，容器改變時跟著重畫' },
  { name: 'colorScheme', type: 'string[]', def: '紅、橙、黃、綠、藍…', desc: '長條顏色' },
  { name: 'showStatistics / statisticsTitle', type: 'boolean / string', def: "true / '統計資訊'", desc: '圖表下方的統計資訊卡；用併起來之前的項目計算' },
  { name: 'countLabel / typeLabel / maxLabel', type: 'string', def: "'總數量' / '類型數' / '最大項'", desc: '統計資訊的欄位名稱' },
  { name: 'yAxisLeftLabel / yAxisRightLabel / thresholdLabel', type: 'string', def: "'數量' / '累積百分比' / '閾值'", desc: '座標軸與門檻線標籤' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '資料載入中：顯示 loadingText，不畫圖' },
  { name: 'loadingText / emptyText', type: 'string', def: "'載入 Pareto 數據...' / '暫無數據'", desc: '載入中與沒有資料時的文字' },
  { name: '@update:paretoData', type: 'event (data)', def: '—', desc: '處理後（排序、累積、併成「其他」）的資料；掛載時與內容改變時各送一次' },
  { name: '@chart-rendered', type: 'event (data)', def: '—', desc: '畫完：第一次、以及資料、大小、文字、顏色改變之後' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的項目（v-model:selected）；選取的長條加框、其他變淡' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: '@error', type: 'event (error)', def: '—', desc: '計算或繪製失敗' },
  { name: '@bar-click', type: 'event (bar: ParetoBarEvent)', def: '—', desc: '點一欄或鍵盤 Enter（同時切換選取）；bar = { name, count, percentage, cumulative, index }' },
  { name: '@bar-hover', type: 'event (bar | null)', def: '—', desc: '滑過或鍵盤移到的項目；離開時為 null' },
  { name: '@update:selected', type: 'event (name | null)', def: '—', desc: '選取改變（v-model）' },
]
const simpleParetoSlots = [
  { name: 'tooltip', params: '{ tooltipData: ParetoBarEvent | null, tooltipVisible: boolean }', desc: '自訂提示' },
]
const simpleParetoMethods = [
  { name: 'forceRerender()', type: '() => Promise<void>', desc: '重畫；資料、大小、參數改變時會自己重畫，通常用不到' },
  { name: 'updateParetoData()', type: '() => Promise<void>', desc: '重新計算資料並重畫，再送一次 update:paretoData；直接改陣列內容（沒有換新陣列）時用' },
  { name: 'paretoData', type: 'ComputedRef<ParetoChartDatum[]>', desc: '處理後的資料' },
  { name: 'selected()', type: '() => string | null', desc: '目前選取的項目' },
]
const paretoSel = ref(null)
const simpleData = [
  { name: '空焊', count: 128 },
  { name: '短路', count: 74 },
  { name: '偏移', count: 51 },
  { name: '少件', count: 33 },
  { name: '異物', count: 19 },
  { name: '極性反', count: 11 },
  { name: '其他', count: 6 },
]
</script>
