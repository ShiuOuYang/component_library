<template>
  <div class="w-full px-8 py-12">
    <div class="mb-10">
      <h1 class="text-4xl font-bold text-content-primary mb-3">分面圖</h1>
      <p class="text-lg text-content-secondary">
        把同一組資料依某個維度切成多張小圖並排比較：FacetedChart（上下堆疊、共用 X 軸）與 GridFacetChart（二維網格）。
      </p>
    </div>

    <!-- ============ FacetedChart ============ -->
    <section id="faceted-chart" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">FacetedChart 垂直分面</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>同一段時間的多個指標上下對照（產量、良率、停機時間）。所有分面共用 X 軸，
        框選縮放會同步；滑鼠移動時每個分面在同一個時間點畫一條十字線，一眼看出「良率掉下來的那天，停機是不是也變多」。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <code>readout</code> 直接在每個分面寫出那一天的數字；<code>pinnable</code> 點一下釘選，再滑過別天就顯示差多少。
        <code>events</code> 的標籤可以點：比較事件前後各幾天的平均，遇到下一個事件就停。
        沒有滑過時寫的是目前範圍的 <code>stat</code>（這裡是平均），框選縮放後跟著重算。
        <code>expandable</code> 點左側標題放大那一格。鍵盤：Tab 到圖上，← → 逐天、+ − 以那一天為中心縮放、0 還原、Enter 釘選、n / p 切換事件、Esc 取消。
      </p>

      <div class="mb-3 flex flex-wrap items-center gap-4">
        <ChptSwitch v-model="facetOpts.sharedLegend" label="共用圖例" />
        <ChptSwitch v-model="facetOpts.readout" label="同步讀數" />
        <ChptSwitch v-model="facetOpts.events" label="事件" />
        <ChptSegmented v-model="facetOpts.labelPosition" :options="[{ label: '標題在左', value: 'left' }, { label: '標題在上', value: 'top' }]" aria-label="分面標題位置" size="xs" />
      </div>
      <div class="overflow-x-auto rounded-lg border border-stroke-light">
        <div class="h-[560px] min-w-[640px]">
        <FacetedChart
          :facets="lineFacets"
          auto-resize
          :margin="{ top: 40, right: 56, bottom: 32, left: 80 }"
          title="SMT-01 近 30 天"
          x-scale-type="time"
          :x-axis-format="formatDay"
          :x-axis-label-rotate="0"
          :shared-legend="facetOpts.sharedLegend"
          :facet-label-position="facetOpts.labelPosition"
          :readout="facetOpts.readout"
          :pinnable="facetOpts.readout"
          :stat="facetOpts.readout ? 'mean' : null"
          :events="facetOpts.events ? facetEvents : []"
          expandable
        />
        </div>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="facetedSample" />
      </div>
      <ApiTable of="FacetedChart" title="Props（新增）" :rows="facetedProps" />
      <ApiTable of="FacetedChart" title="其他 Props" :rows="facetedBaseProps" />
      <ApiTable of="FacetedChart" title="Events" :rows="facetedEvents" />
      <ApiTable of="FacetedChart" title="方法（ref）" :rows="facetedMethods" />
      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>共用圖例點一下會在<em>每個分面</em>同時隱藏該系列（色塊變空心並加刪除線，不只靠顏色表示）；
        各分面自己的圖例會自動關掉。預設 tooltip 會顯示「被滑到的那個圖層」的值，並依左右軸各自的格式化函式顯示。
      </p>
    </section>

    <!-- ============ GridFacetChart ============ -->
    <section id="grid-facet-chart" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">GridFacetChart 網格分面</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>兩個維度交叉比較（廠區 × 產線、機台 × 班別）。每一格是一張小圖，表頭在上方與左側。
        <code>stat</code> 在每格右上角寫合計或平均，<code>sortable</code> 依它排列欄與列；
        <code>expandable</code> 可以把一格放大到整張圖，用 ‹ › 換到隔壁、Esc 回到全部。
        鍵盤：整張圖按一次 Tab 就到，← → 看這一格的每個 X；<strong>Shift + 方向鍵</strong>換到隔壁那一格，停在同一個 X、同一條線，直接比較兩格同一週的數字；+ − 縮放、0 還原。
      </p>

      <div class="mb-3 flex flex-wrap items-center gap-4">
        <span class="text-sm text-content-secondary">座標範圍</span>
        <ChptSegmented v-model="gridOpts.scales" :options="scaleOptions" aria-label="座標範圍" size="xs" />
        <ChptSwitch v-model="gridOpts.sharedLegend" label="共用圖例" />
        <span class="text-sm text-content-secondary">每格摘要</span>
        <ChptSegmented v-model="gridOpts.stat" :options="statOptions" aria-label="每格摘要" size="xs" />
      </div>
      <p class="mb-3 text-xs text-content-tertiary">
        切到 free 看看：每格各自縮放，六張圖看起來差不多高，看不出 FAB-B 的產量比較高；用 fixed 或右上角的數字才比得出來。
        點圖例只留 ng，數字、排列與 Y 軸都改成比不良數。
      </p>
      <div class="overflow-x-auto rounded-lg border border-stroke-light">
        <div class="h-[560px] min-w-[720px]">
          <GridFacetChart
            :data="gridData"
            x-facet-var="site"
            y-facet-var="line"
            x-facet-label="廠區"
            y-facet-label="產線"
            title="各廠各線週產量"
            x-scale-type="band"
            :x-axis-label-rotate="0"
            :scales="gridOpts.scales"
            :shared-legend="gridOpts.sharedLegend"
            :enable-brush="false"
            :stat="gridOpts.stat"
            sortable
            expandable
          />
        </div>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="gridSample" />
      </div>
      <ApiTable of="GridFacetChart" title="Props（新增 / 變更）" :rows="gridProps" />
      <ApiTable of="GridFacetChart" title="其他 Props" :rows="gridBaseProps" />
      <ApiTable of="GridFacetChart" title="Events" :rows="gridEvents" />
      <ApiTable of="GridFacetChart" title="方法（ref）" :rows="gridMethods" />
      <ApiTable of="-" title="計算函式" :rows="gridFns" />
      <p class="text-sm text-content-secondary mt-4">
        <strong>修正：</strong>title 原本不會顯示（模板被註解掉）；有負值的長條原本會被左軸裁掉、全負值時軸會倒過來；
        框選同步模式下原本忽略每格自己的 domain；預設 tooltip 原本用 absolute 定位視窗座標，圖表不在頁面左上角時會離游標很遠。
      </p>
    </section>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { FacetedChart, GridFacetChart, ChptSwitch, ChptSegmented, ChptCodeBlock } from '@/components/library'
import ApiTable from './_ApiTable.vue'

// 固定亂數：每次開文檔看到的圖一樣
function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

// ---- FacetedChart ----
const facetOpts = reactive({ sharedLegend: true, readout: true, events: true, labelPosition: 'left' })
const rand = rng(42)
const start = new Date(2026, 7, 30)
const days = Array.from({ length: 30 }, (_, i) => {
  const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
  const dip = i === 17 || i === 18
  return {
    date,
    output: Math.round(4200 + rand() * 900 - (dip ? 1500 : 0)),
    yield: +(97.2 + rand() * 1.6 - (dip ? 3.4 : 0)).toFixed(2),
    defects: Math.round(20 + rand() * 25 + (dip ? 90 : 0)),
    downtime: Math.round(rand() * 25 + (dip ? 140 : 0)),
  }
})
const formatDay = (d) => `${d.getMonth() + 1}/${d.getDate()}`
const facetEvents = [
  { x: days[8].date, label: '換新錫膏' },
  { x: days[17].date, label: '鋼板破損', color: '#dc2626' },
  { x: days[19].date, label: '更換鋼板', color: '#16a34a' },
]

const lineFacets = [
  {
    id: 'output',
    title: '產量與良率',
    height: 2,
    yLeftAxisFormat: (v) => v.toLocaleString(),
    yRightAxisFormat: (v) => `${v}%`,
    yRightDomain: [92, 100],
    layers: [
      { type: 'bar', name: '產量', color: '#3b82f6', data: days, yAxis: 'left', xValue: (d) => d.date, yValue: (d) => d.output },
      { type: 'line', legend: { label: '良率' }, lineColor: '#16a34a', strokeWidth: 2, showDots: true, data: days, yAxis: 'right', xValue: (d) => d.date, yValue: (d) => d.yield },
    ],
    triggerLines: [{ value: 96, yAxis: 'right', label: '良率目標 96%', color: '#dc2626', strokeDasharray: '4,4' }],
  },
  {
    id: 'defects',
    title: '不良數',
    height: 1,
    layers: [{ type: 'line', legend: { label: '不良數' }, lineColor: '#f97316', strokeWidth: 2, data: days, yAxis: 'left', xValue: (d) => d.date, yValue: (d) => d.defects }],
  },
  {
    id: 'downtime',
    title: '停機時間（分）',
    height: 1,
    layers: [{ type: 'bar', name: '停機時間', color: '#a855f7', data: days, yAxis: 'left', xValue: (d) => d.date, yValue: (d) => d.downtime }],
  },
]

const facetedSample = `<FacetedChart
  :facets="facets"
  x-scale-type="time"
  shared-legend
  readout                      // 每個分面寫出十字線那一天的值
  pinnable                     // 點一下釘選，再比較別天（v-model:pinned）
  stat="mean"                  // 沒有滑過時寫目前範圍的平均
  :events="events"             // 點標籤比較前後（v-model:selected-event）
  expandable                   // 點標題放大一格（v-model:expanded）
  v-model:zoom="zoom"          // 目前縮放的範圍，null 為全覽
/>

const events = [
  { x: '2026-09-16T00:00', label: '鋼板破損' },
  { x: '2026-09-18T00:00', label: '更換鋼板' },
]

const facets = [
  { id: 'output', title: '產量與良率', height: 2, layers: [
    { type: 'bar', name: '產量', data, xValue: d => d.date, yValue: d => d.output },
    { type: 'line', legend: { label: '良率' }, yAxis: 'right', data, xValue: d => d.date, yValue: d => d.yield },
  ] },
  // height 要「全部」指定才是權重；只給一部分會被當成固定像素
  { id: 'defects', title: '不良數', height: 1, layers: [...] },
]`
const facetedProps = [
  { name: 'readout', type: 'boolean', def: 'false', desc: '同步讀數：每個分面寫出十字線所在的 X 各系列的值；十字線對齊到有資料的 X。那一格在附近沒有資料時寫「—」' },
  { name: 'pinnable / pinned', type: 'boolean / number | string | Date | null', def: 'false / null', desc: '點一下（或 Enter）釘選某個 X（v-model:pinned），滑過別處時顯示與它的差' },
  { name: 'stat', type: "'sum' | 'mean' | 'max' | 'min' | 'last' | null", def: 'null', desc: '沒有游標時，每個系列在目前範圍內的摘要' },
  { name: 'events', type: 'FacetEvent[]', def: '[]', desc: '貫穿所有分面的事件：{ x, label, color?, key? }；標籤太擠時只留圓點，滑過看文字' },
  { name: 'selectedEvent / eventWindow', type: 'string | number | null / number', def: 'null / 5', desc: '選取的事件（v-model:selectedEvent；key，沒有時為順序）；前後各取幾點平均，遇到其他事件就停。事件當下那一點算在之後' },
  { name: 'expandable / expanded', type: 'boolean / string | number | null', def: 'false / null', desc: '點分面標題放大那一格，其他格縮成一小條（v-model:expanded，分面 id）' },
  { name: 'zoom', type: 'XDomain | null', def: 'null', desc: '目前縮放的 X 範圍（v-model:zoom）；null 為全覽' },
  { name: 'crosshair', type: 'boolean', def: 'true', desc: '同步十字線：所有分面在滑鼠所在的 X 位置畫一條線，並顯示 X 讀數' },
  { name: 'sharedLegend', type: 'boolean', def: 'false', desc: '所有分面共用一份圖例；點選在每個分面同時隱藏 / 顯示該系列' },
  { name: 'facetLabelPosition', type: "'left' | 'top'", def: "'left'", desc: '分面標題旋轉放左側，或放在圖表上方（長標題用）' },
  { name: 'facets[].height', type: 'number', def: '—', desc: '全部指定時當作權重（上例產量那格是其他格的兩倍高）' },
]

const facetedBaseProps = [
  { name: 'facets', type: 'VerticalFacet[]', def: '—', desc: '垂直堆疊的分面（必填），共用同一條 X 軸；每個分面有 id、title、layers，以及自己的 Y 軸設定與參考線' },
  { name: 'title', type: 'string', def: "''", desc: '整張圖的標題' },
  { name: 'width / totalHeight', type: 'number', def: '1200 / 800', desc: '寬度與所有分面加總的高度（px）；autoResize 時跟著容器，容器沒有固定高度時用 totalHeight' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器大小重畫' },
  { name: 'margin', type: 'ChartMargin', def: '{ top: 40, right: 80, bottom: 40, left: 80 }', desc: '外框四周留白' },
  { name: 'facetSpacing', type: 'number', def: '10', desc: '分面之間的間距（px）' },
  { name: 'lastFacetExtraHeight', type: 'number', def: '50', desc: '最後一個分面多留的高度（只有它畫 X 軸刻度）' },
  { name: 'xScaleType / xDomain', type: 'XScaleType / XDomain | null', def: "'time' / null", desc: '共用 X 軸的比例尺與全覽時的範圍；不給時取所有分面資料的聯集' },
  { name: 'xAxisFormat / xAxisLabelRotate', type: '(v) => string / number', def: 'null / -45', desc: 'X 軸刻度格式與旋轉角度' },
  { name: 'enableBrush / brushMode', type: "boolean / 'x' | 'xy' | 'none'", def: "true / 'x'", desc: '框選縮放' },
  { name: 'syncBrush', type: 'boolean', def: 'true', desc: '框選、拖曳、滾輪縮放 X 軸時同步到所有分面，各格的 Y 軸也依範圍內的資料重算；readout、pinnable、events、zoom 需要它。設為 false 時各格自己縮放，右上角各有自己的「重設縮放」' },
  { name: 'enableAxisDragging', type: 'boolean', def: 'false', desc: '拖曳座標軸平移' },
  { name: 'enableWheelZoom', type: 'boolean', def: 'false', desc: '滾輪縮放：X 同步到所有分面，Y 只縮放游標所在的那一格；預設關閉，分面圖通常很高，滾輪應該捲動頁面' },
  { name: 'showResetButton', type: 'boolean', def: 'true', desc: '縮放後顯示「重設縮放」' },
]
const facetedEvents = [
  { name: 'selection-change', params: 'ChartSelectionEvent & { facetId }', desc: '某個分面框選結束' },
  { name: 'axis-drag / wheel-zoom', params: 'ChartAxisDomainEvent & { facetId }', desc: '拖曳座標軸、滾輪縮放；wheel-zoom 的 domain 為 null 代表回到全覽' },
  { name: 'zoom-reset', params: '—', desc: '按「重設縮放」' },
  { name: 'update:zoom', params: '(domain: XDomain | null)', desc: '縮放範圍改變（v-model）' },
  { name: 'update:pinned', params: '(x: number | string | Date | null)', desc: '釘選的 X 改變（v-model；時間軸為 Date）' },
  { name: 'update:selectedEvent', params: '(key: string | number | null)', desc: '選取的事件改變（v-model）' },
  { name: 'update:expanded', params: '(id: string | number | null)', desc: '放大的分面改變（v-model）' },
  { name: 'chart-resize', params: '{ width, height }', desc: 'autoResize 量到新尺寸' },
]
const facetedMethods = [
  { name: 'setZoom(domain)', type: '(XDomain | null) => void', desc: '縮放到某個 X 範圍；null 回到全覽' },
  { name: 'setPinned(x) / selectEvent(key) / setExpanded(id)', type: '(value | null) => void', desc: '釘選、選取事件、放大某一格；null 取消' },
  { name: 'readoutAt(x)', type: '(x) => FacetReading[]', desc: '每個分面每個系列在某個 X 的值：{ facetId, label, value }' },
  { name: 'eventSummary(key)', type: '(key) => FacetEventStat[]', desc: '事件前後的平均：{ facetId, label, before, after, diff }' },
]

// ---- GridFacetChart ----
const gridOpts = reactive({ scales: 'fixed', sharedLegend: true, stat: 'sum' })
const statOptions = [
  { label: '合計', value: 'sum' },
  { label: '平均', value: 'mean' },
  { label: '最大', value: 'max' },
]
const scaleOptions = [
  { label: 'fixed', value: 'fixed' },
  { label: 'free', value: 'free' },
  { label: 'free_x', value: 'free_x' },
  { label: 'free_y', value: 'free_y' },
]
const weeks = ['W36', 'W37', 'W38', 'W39']
const r2 = rng(7)
function weekly(base) {
  return weeks.map((week) => ({ week, good: Math.round(base * (0.9 + r2() * 0.2)), ng: Math.round(base * 0.03 * (0.5 + r2())) }))
}
const colorScale = (key) => (key === 'good' ? '#3b82f6' : '#f97316')
function cell(site, line, base) {
  const data = weekly(base)
  return {
    site,
    line,
    layers: [
      { type: 'stacked-bar', stackKeys: ['good', 'ng'], colorScale, data, yAxis: 'left', xValue: (d) => d.week },
    ],
  }
}
const gridData = [
  cell('FAB-A', 'L1', 1800), cell('FAB-B', 'L1', 5200), cell('FAB-C', 'L1', 3100),
  cell('FAB-A', 'L2', 1500), cell('FAB-B', 'L2', 4700), cell('FAB-C', 'L2', 3600),
]

const gridSample = `<GridFacetChart
  :data="cells"
  x-facet-var="site"  x-facet-label="廠區"
  y-facet-var="line"  y-facet-label="產線"
  title="各廠各線週產量"
  scales="fixed"
  shared-legend
  stat="sum"                 // 每格右上角的數字
  sortable                   // 欄與列依摘要排列（v-model:sort）
  expandable                 // 放大單格（v-model:expanded）
/>

// 每一格一筆：用 site / line 決定位置
const cells = [
  { site: 'FAB-A', line: 'L1', layers: [{ type: 'stacked-bar', stackKeys: ['good', 'ng'], data, xValue: d => d.week }] },
  { site: 'FAB-B', line: 'L1', layers: [...] },
]`
const gridBaseProps = [
  { name: 'data', type: 'GridFacetDatum[]', def: '—', desc: '每筆一格（必填）：含 xFacetVar / yFacetVar 指定的欄位與該格的 layers' },
  { name: 'xFacetVar / yFacetVar', type: 'string', def: '—', desc: '決定欄、列的欄位名稱（必填），例如 region / product' },
  { name: 'width / height', type: 'number', def: '1200 / 800', desc: '圖表尺寸（px）；autoResize 時跟著容器，容器沒有固定高度時用 height' },
  { name: 'autoResize', type: 'boolean', def: 'true', desc: '跟著容器大小重畫；容器比每格 160px（最多 600px）還窄時，格子在框裡左右捲，列標題固定在左邊' },
  { name: 'headerHeight / headerWidth', type: 'number', def: '40 / 80', desc: '欄表頭高度、列表頭寬度（px）' },
  { name: 'xScaleType', type: 'XScaleType', def: "'time'", desc: 'X 軸比例尺' },
  { name: 'xAxisFormat / xAxisLabelRotate', type: '(v) => string / number', def: 'null / -45', desc: 'X 軸刻度格式與旋轉角度' },
  { name: 'showGrid', type: 'boolean', def: 'true', desc: '背景格線' },
  { name: 'stat', type: "'sum' | 'mean' | 'max' | 'min' | 'last' | null", def: 'null', desc: '每格右上角的摘要數字；只算圖例上沒有隱藏的系列' },
  { name: 'statSeries', type: 'string', def: "''", desc: '摘要用哪個系列（圖層名稱或堆疊的段名）；不給時用第一個圖層，堆疊長條為各段相加' },
  { name: 'statFormat', type: '((value: number) => string) | null', def: 'null', desc: '摘要的格式；不給時用該軸的刻度格式' },
  { name: 'sortable / sort', type: "boolean / 'none' | 'desc' | 'asc'", def: "false / 'none'", desc: '欄與列依摘要排列的選單（v-model:sort，需要 stat）；一欄有好幾格時取平均' },
  { name: 'expandable / expanded', type: 'boolean / string | null', def: 'false / null', desc: '每格可以放大到整張圖；expanded 是放大的那一格（v-model:expanded），格式為「欄值-列值」，例如 FAB-A-L1' },
  { name: 'enableBrush / brushMode', type: "boolean / 'x' | 'xy' | 'none'", def: "true / 'xy'", desc: '框選縮放' },
  { name: 'syncMode', type: "'all' | 'row' | 'col' | 'both' | 'none'", def: "'both'", desc: '框選後怎麼同步：全部、同列共用 Y、同欄共用 X、兩者、或各自獨立（各格有自己的「重設縮放」）' },
  { name: 'enableAxisDrag', type: 'boolean', def: 'false', desc: '拖曳座標軸平移' },
  { name: 'enableWheelZoom', type: 'boolean', def: 'false', desc: '滾輪縮放（各格獨立）；預設關閉，滾輪預設捲動頁面' },
  { name: 'showResetButton', type: 'boolean', def: 'true', desc: '縮放後顯示「重設縮放」' },
]
const gridEvents = [
  { name: 'selection-change', params: 'ChartSelectionEvent & GridFacetCell', desc: '某一格框選結束，帶出 facetId、row、col' },
  { name: 'axis-drag', params: 'ChartAxisDomainEvent & GridFacetCell', desc: '某一格拖曳座標軸' },
  { name: 'zoom-reset', params: '—', desc: '按「重設縮放」；或資料更新後，放大的那一段完全沒有資料了' },
  { name: 'update:sort', params: "'none' | 'desc' | 'asc'", desc: '改變排列（v-model）' },
  { name: 'update:expanded', params: 'string | null', desc: '放大一格、換到隔壁，或回到全部（v-model）' },
  { name: 'chart-resize', params: '{ width, height }', desc: 'autoResize 量到新尺寸' },
]
const gridMethods = [
  { name: 'setExpanded(id)', type: '(id: string | null) => void', desc: '放大一格（「欄值-列值」）；null 回到全部，找不到時不動' },
  { name: 'setSort(sort)', type: "(sort: 'none' | 'desc' | 'asc') => void", desc: '改變欄與列的排列' },
  { name: 'stats()', type: '() => { x, y, value }[]', desc: '每格的摘要數字；沒有數值時 value 為 null' },
]
const gridFns = [
  { name: 'facetStat(layers, stat, series?)', type: '→ { value, layer } | null', def: '—', desc: '一格的摘要：第一個有數值的圖層，或指定的系列' },
  { name: 'rankFacetValues(values, cells, dir)', type: '→ unknown[]', def: '—', desc: '依摘要排列欄（列）的值；cells 為 { key, stat }[]，沒有摘要的排最後' },
]

const gridProps = [
  { name: 'scales', type: "'free' | 'fixed' | 'free_x' | 'free_y'", def: "'free'", desc: '各格座標範圍：fixed 全部共用（互相比大小時用）；free 各自縮放（看形狀時用）' },
  { name: 'sharedLegend', type: 'boolean', def: 'false', desc: '圖例放在標題列右側，所有格共用；點選同時隱藏 / 顯示。格子裡放不下圖例，預設不畫；真的要畫時在圖層設 legend.show: true' },
  { name: 'title', type: 'string', def: "''", desc: '標題列（原本不會顯示，已修正）' },
  { name: 'xFacetLabel / yFacetLabel', type: 'string', def: "''（原本是 'X Facet'）", desc: '有給時表頭顯示「標籤：值」，否則只顯示值' },
]
</script>
