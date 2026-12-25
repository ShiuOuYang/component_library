<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2">EnterpriseHeatmap 熱力圖</h1>
        <p class="text-lg text-content-secondary">
          兩個類別交叉看一個數值：哪一站、哪一週特別好或特別差，一眼就看得出來。可以框選放大、整欄整列比較、選取格子看合計，同一格有好幾筆時自動合併。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library/charts</code> 匯入。
        </p>
      </div>

      <section id="basic" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">基本示範</h2>
        <p class="text-sm text-content-secondary mb-4">
          <code>data</code> 每列一格，欄位名稱用 <code>x-field</code>、<code>y-field</code>、<code>value-field</code> 指定。滑過格子看數值，圖例上的三角形標出它在色階的哪裡；
          <strong>滑過座標軸上的名稱</strong>，整欄或整列會留亮，並列出合計、平均、最大與最小在哪裡。拖曳框選放大，只往一個方向拖就只縮那個方向；
          用手指時左右拖是框選，上下滑照樣捲動頁面。
          <code>auto-resize</code> 會跟著容器大小重畫：圖窄的時候圖例改放下面，X 標籤放不下才轉斜。
        </p>
        <div class="bg-surface-secondary rounded-xl p-2 sm:p-4 border border-stroke-light">
          <div style="height: 440px">
            <EnterpriseHeatmap
              :data="matrixData"
              title="各站每週良率（%）"
              x-axis-label="週次"
              y-axis-label="工作站"
              color-legend-title="良率"
              :auto-resize="true"
            />
          </div>
        </div>
        <ChptCodeBlock class="mt-4" language="html" :code="basicSnippet" />
      </section>

      <section id="color" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">自訂色階與強調方式</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>color-range</code> 給兩個以上的顏色就是自訂色階；沒給時用 <code>color-scheme</code>（D3 的 <code>interpolate*</code> 名稱）。
            <code>value-domain</code> 固定範圍，換一批資料時顏色才能前後比較。<code>highlight-mode</code> 決定滑過時留亮的範圍，其他地方變淡。
          </p>
          <div class="flex flex-wrap items-center gap-3 mb-3 text-sm text-content-secondary">
            <label class="flex items-center gap-2">強調
              <select v-model="highlight" class="rounded border border-stroke-default bg-surface-primary px-2 py-1 text-content-primary">
                <option value="both">十字</option>
                <option value="row">整列</option>
                <option value="column">整欄</option>
                <option value="cell">只有那一格</option>
              </select>
            </label>
            <label class="flex items-center gap-2">顏色
              <select v-model="palette" class="rounded border border-stroke-default bg-surface-primary px-2 py-1 text-content-primary">
                <option value="custom">自訂（紅 → 黃 → 綠）</option>
                <option value="interpolateBlues">interpolateBlues</option>
                <option value="interpolateViridis">interpolateViridis</option>
              </select>
            </label>
            <label class="flex items-center gap-2"><input v-model="showValues" type="checkbox" />在格子裡寫數值</label>
          </div>
          <div class="bg-surface-secondary rounded-xl p-2 sm:p-4 border border-stroke-light">
            <div style="height: 420px">
              <EnterpriseHeatmap
                :data="matrixData"
                title="各站每週良率（%）"
                :color-range="palette === 'custom' ? ['#dc2626', '#eab308', '#16a34a'] : null"
                :color-scheme="palette === 'custom' ? undefined : palette"
                :highlight-mode="highlight"
                :show-cell-values="showValues"
                :value-domain="[80, 100]"
                :color-legend-format="(v) => `${v}%`"
                :auto-resize="true"
              />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" language="html" :code="colorSnippet" />
        </DocLazy>
      </section>

      <section id="aggregate" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">同一格有好幾筆：先合併再上色</h2>
          <p class="text-sm text-content-secondary mb-4">
            原始紀錄不用先自己統計：<code>aggregate</code> 決定同一格的好幾筆怎麼合併成一個數值，提示框會寫清楚是幾筆算出來的；點格子時 <code>rows</code> 帶回那幾筆原始資料。
            這裡每一筆是一批的不良數，{{ lots.length }} 批落在 5 個機台、7 天。
          </p>
          <div class="flex flex-wrap items-center gap-3 mb-3 text-sm text-content-secondary">
            <label class="flex items-center gap-2">合併方式
              <select v-model="aggregate" class="rounded border border-stroke-default bg-surface-primary px-2 py-1 text-content-primary">
                <option value="sum">sum 合計</option>
                <option value="mean">mean 平均</option>
                <option value="max">max 最大</option>
                <option value="min">min 最小</option>
                <option value="count">count 筆數</option>
                <option value="last">last 最後一筆（預設）</option>
              </select>
            </label>
          </div>
          <div class="bg-surface-secondary rounded-xl p-2 sm:p-4 border border-stroke-light">
            <div style="height: 360px">
              <EnterpriseHeatmap
                :data="lots"
                x-field="day"
                y-field="machine"
                value-field="ng"
                :x-domain="days"
                :aggregate="aggregate"
                title="各機台每天的不良數"
                :color-legend-title="aggregate === 'count' ? '批數' : '不良數'"
                color-scheme="interpolateOrRd"
                :show-cell-values="true"
                :auto-resize="true"
                @cell-click="(e) => (clicked = e)"
              />
            </div>
          </div>
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">
            cell-click：{{ clicked ? `${clicked.y} ${clicked.x}，${clicked.rows.length} 批：${clicked.rows.map((r) => `${r.lot}（${r.ng}）`).join('、') || '沒有生產'}` : '（點一格）' }}
          </p>
          <ChptCodeBlock class="mt-4" language="html" :code="aggregateSnippet" />
        </DocLazy>
      </section>

      <section id="select" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">選取格子與鍵盤操作</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>selectable</code> 後點格子選取／取消，可複選；<strong>點座標軸上的名稱選整欄或整列</strong>。右上角即時顯示選取格子的合計、平均、最小、最大，
            <code>v-model:selected</code> 綁定選了哪些格子（框選放大後看不到的格子仍算在內）。開著框選時，點一下沒拖就是點那一格。
          </p>
          <p class="text-sm text-content-secondary mb-4">
            鍵盤：Tab 進到圖裡，方向鍵移動、Home／End 到列頭列尾，停在哪一格就顯示它的數值；Enter 或空白鍵選取，C 選整欄、R 選整列；+ − 以這一格為中心縮放、0 重設，放大後走到邊緣再往外，看的範圍跟著移；Esc 依序收提示框、清除選取、重設縮放。
          </p>
          <div class="flex flex-wrap items-center gap-3 mb-3 text-xs text-content-secondary">
            <button type="button" class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus" @click="picked = ['W3', 'W4', 'W5'].map((x) => ({ x, y: '曝光站' }))">選曝光站 W3–W5</button>
          </div>
          <div class="bg-surface-secondary rounded-xl p-2 sm:p-4 border border-stroke-light">
            <div style="height: 420px">
              <EnterpriseHeatmap
                v-model:selected="picked"
                :data="matrixData"
                title="選取格子看統計"
                :selectable="true"
                :show-cell-values="true"
                :value-domain="[80, 100]"
                :auto-resize="true"
              />
            </div>
          </div>
          <p class="mt-2 min-w-0 break-all text-xs text-content-secondary">selected：<code>{{ JSON.stringify(picked) }}</code></p>
          <ChptCodeBlock class="mt-4" language="html" :code="selectSnippet" />
        </DocLazy>
      </section>

      <section id="custom" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">自訂格子的畫法</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>custom-renderers</code> 的 <code>cell</code> 自己決定畫什麼，第四個參數是每一格的位置與大小。這裡改成圓點：顏色看不良數、大小看投入量，投入少的格子不會搶眼。
            圖形的 class 用 <code>heatmap-cell</code>，滑過、點擊、選取、鍵盤操作與朗讀都照樣可以用。
          </p>
          <div class="bg-surface-secondary rounded-xl p-2 sm:p-4 border border-stroke-light">
            <div style="height: 360px">
              <EnterpriseHeatmap
                :data="rates"
                x-field="day"
                y-field="machine"
                value-field="rate"
                :x-domain="days"
                title="不良率（顏色）與投入量（大小）"
                color-legend-title="不良率"
                color-scheme="interpolateOrRd"
                :cell-value-format="(v) => `${v.toFixed(1)}%`"
                :custom-renderers="dotRenderer"
                :auto-resize="true"
              />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="customSnippet" />
        </DocLazy>
      </section>

      <!-- Props -->
      <section id="props" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">Props</h2>
        <ApiTable of="EnterpriseHeatmap" title="資料與尺寸 Props" :rows="dataProps" />
        <ApiTable of="EnterpriseHeatmap" title="座標軸 Props" :rows="axisProps" />
        <ApiTable of="EnterpriseHeatmap" title="色階與格子 Props" :rows="colorProps" />
        <ApiTable of="EnterpriseHeatmap" title="外觀與互動 Props" :rows="interactionProps" />
      </section>

      <!-- Events -->
      <section id="events" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">事件、插槽與方法</h2>
        <ApiTable of="EnterpriseHeatmap" title="Events" :rows="eventsList" />
        <ApiTable of="EnterpriseHeatmap" title="Slots" :rows="slotRows" />
        <ApiTable of="EnterpriseHeatmap" title="方法（ref）" :rows="methods" />
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { EnterpriseHeatmap } from '@/components/library/charts'
import { ChptCodeBlock } from '@/components/library'
import DocLazy from './components/_DocLazy.vue'
import ApiTable from './components/_ApiTable.vue'

// === 範例片段（放在 script：HTML 屬性裡的單引號不能跳脫） ===

const basicSnippet = `<!-- 大小跟著容器 -->
<div style="height: 440px">
  <EnterpriseHeatmap :data="rows" title="各站每週良率（%）" x-axis-label="週次" y-axis-label="工作站" color-legend-title="良率" auto-resize />
</div>`

const colorSnippet = `<EnterpriseHeatmap
  :data="rows"
  :color-range="['#dc2626', '#eab308', '#16a34a']"
  :value-domain="[80, 100]"
  :color-legend-format="(v) => v + '%'"
  highlight-mode="both"
  show-cell-values
  auto-resize
/>`

const aggregateSnippet = `<!-- lots：[{ lot: 'L001', day: '一', machine: 'A01', ng: 3 }, …] 一列一批 -->
<EnterpriseHeatmap
  :data="lots" x-field="day" y-field="machine" value-field="ng"
  aggregate="sum"
  @cell-click="({ x, y, value, rows }) => openLots(rows)"
/>`

const selectSnippet = `<EnterpriseHeatmap v-model:selected="picked" :data="rows" selectable show-cell-values auto-resize />
<!-- picked：[{ x: 'W3', y: '曝光站' }, …] -->`

const customSnippet = `import * as d3 from 'd3'

const size = d3.scaleSqrt([0, 1200], [0, 1])
const renderers = {
  cell(selection, cells, color, at) {
    selection
      .join('circle')
      .attr('class', 'heatmap-cell')
      .attr('cx', (c) => at.x(c) + at.width / 2)
      .attr('cy', (c) => at.y(c) + at.height / 2)
      .attr('r', (c) => (Math.min(at.width, at.height) / 2) * size(c.rawData?.input ?? 0))
      .style('fill', (c) => (c.value === null ? 'none' : color(c.value)))
  },
}
// <EnterpriseHeatmap :data="rates" :custom-renderers="renderers" … />`

// === 範例資料 ===

const stations = ['電鍍站', '蝕刻站', '曝光站', '壓合站', '鑽孔站', '印刷站']
const weeks = Array.from({ length: 12 }, (_, i) => `W${i + 1}`)
const matrixData = computed(() =>
  weeks.flatMap((x, wi) =>
    stations
      .map((y, si) => ({ x, y, value: 82 + ((wi * 7 + si * 3) % 16) + ((wi + si) % 4) * 0.8 }))
      // 鑽孔站 W7 停機保養，沒有資料
      .filter((d) => !(d.x === 'W7' && d.y === '鑽孔站'))
  )
)

const highlight = ref('both')
const palette = ref('custom')
const showValues = ref(true)
const picked = ref([])

const days = ['一', '二', '三', '四', '五', '六', '日']
const machines = ['A01', 'A02', 'A03', 'B01', 'B02']
/** 每台每天做 0～4 批；A03 週四開始變差，B02 週末不開 */
const lots = machines.flatMap((machine, m) =>
  days.flatMap((day, d) =>
    Array.from({ length: machine === 'B02' && d > 4 ? 0 : 2 + ((m * 5 + d * 3) % 3) }, (_, i) => ({
      lot: `${machine}-${d + 1}${i + 1}`,
      day,
      machine,
      input: 200 + ((m * 31 + d * 17 + i * 53) % 120),
      ng: ((m * 7 + d * 5 + i * 3) % 6) + (machine === 'A03' && d >= 3 ? 9 : 0),
    }))
  )
)
const aggregate = ref('sum')
const clicked = ref(null)

/** 每台每天的不良率與投入量 */
const rates = machines.flatMap((machine) =>
  days.map((day) => {
    const list = lots.filter((l) => l.machine === machine && l.day === day)
    const input = list.reduce((n, l) => n + l.input, 0)
    return { machine, day, input, rate: input ? (list.reduce((n, l) => n + l.ng, 0) / input) * 100 : null }
  })
)
const maxInput = Math.max(...rates.map((r) => r.input))
const dotRenderer = {
  cell(selection, _cells, color, at) {
    selection
      .join('circle')
      .attr('class', 'heatmap-cell')
      .attr('cx', (c) => at.x(c) + at.width / 2)
      .attr('cy', (c) => at.y(c) + at.height / 2)
      .attr('r', (c) => (Math.min(at.width, at.height) / 2) * Math.sqrt((c.rawData?.input ?? 0) / maxInput))
      .style('fill', (c) => (c.value === null ? 'none' : color(c.value)))
  },
}

// === API ===

const eventsList = [
  { name: 'cell-click', params: '{ event, data, x, y, value, rows }', desc: '點一格，或在格子上按 Enter、空白鍵。data 是那一列資料，沒有資料或由好幾列合併時是這一格（{ x, y, value, rows }）；rows 是落在這一格的每一列' },
  { name: 'cell-hover', params: '{ event, clientX, clientY, data, x, y, value, rows }', desc: '滑到一格' },
  { name: 'update:selected', params: '(cells: HeatmapCellRef[])', desc: 'selectable 時選取的格子改變' },
  { name: 'tooltip-show / tooltip-hide', params: '{ data, position } / —', desc: '滑到一格或用鍵盤移到格子上／離開。position 有視窗座標 pageX、pageY 與容器座標 containerX、containerY' },
  { name: 'chart-ready', params: '—', desc: '第一次畫完（只發一次）' },
  { name: 'chart-rendered', params: '—', desc: '每次畫完；資料、尺寸、範圍改變後的重畫都會發' },
  { name: 'chart-resize', params: '{ width, height }', desc: 'autoResize 量到新尺寸' },
  { name: 'selection-change', params: '{ xDomain, yDomain }', desc: '框選放大後看得到的類別' },
  { name: 'zoom-reset', params: '—', desc: '重設縮放（按鈕、Esc 或 resetZoom()）；本來就沒有放大時不發' },
]
const slotRows = [
  { name: 'tooltip', params: '{ tooltipData, tooltipVisible, position }', desc: '換成自己的提示框（內建的就不顯示）。離開後 tooltipData 保留最後一筆，可以淡出；position 同 tooltip-show' },
]

const dataProps = [
  { name: 'data', type: 'HeatmapDatum[]', def: '—', desc: '資料（必填），例如 [{ x, y, value }, …]；一格可以有好幾列' },
  { name: 'aggregate', type: "'last' | 'mean' | 'sum' | 'min' | 'max' | 'count'", def: "'last'", desc: '同一格有好幾列時怎麼合併；預設用最後一列。count 是筆數，不看數值' },
  { name: 'xField / yField / valueField', type: 'string', def: "'x' / 'y' / 'value'", desc: '欄位名稱映射' },
  { name: 'width / height', type: 'number', def: '800 / 600', desc: '圖表尺寸（px）；autoResize 時改由容器決定' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 150', desc: '跟著容器大小重畫（容器沒有固定高度時用 height）與重畫延遲（ms）' },
  { name: 'margin', type: 'Partial<ChartMargin>', def: '自動', desc: '四周留白，可以只給其中幾邊；沒給的依標題、刻度文字、圖例的大小決定。下方的圖例不算在 bottom 裡' },
  { name: 'title', type: 'string', def: "''", desc: '圖表標題；右上角有選取統計或「重設縮放」時會讓開，圖窄時排成兩行' },
  { name: 'emptyText', type: 'string', def: '依語系', desc: '沒有資料時的文字；給空字串就不顯示' },
]
const axisProps = [
  { name: 'xDomain / yDomain', type: '(string | number)[] | null', def: 'null', desc: '自訂類別與順序；null 時由資料推算並排序，文字裡的數字照大小排（W1、W2、…、W10）' },
  { name: 'xAxisLabel / yAxisLabel', type: 'string', def: "''", desc: '座標軸標題' },
  { name: 'xAxisFormat / yAxisFormat', type: '(v: string) => string', def: 'null', desc: '類別顯示的文字（座標軸、提示框、朗讀）' },
  { name: 'xAxisAngle', type: 'number', def: '自動', desc: 'X 軸刻度文字的角度（度）；沒給時放得下就放平，放不下轉 -45 度' },
]
const colorProps = [
  { name: 'colorScheme', type: 'string', def: "'interpolateRdYlGn'", desc: 'D3 色階名稱，interpolate* 開頭；不認得時用預設的' },
  { name: 'colorRange', type: 'string[] | null', def: 'null', desc: '自訂色階顏色，至少兩個，由低到高；優先於 colorScheme' },
  { name: 'valueDomain', type: '[min, max] | null', def: 'null', desc: '數值範圍；null 依資料計算。超出範圍的用兩端的顏色' },
  { name: 'reverseColorScale', type: 'boolean', def: 'false', desc: '反轉色階（例如不良率：低的才是綠色）' },
  { name: 'cellPadding / cellBorderRadius', type: 'number', def: '2 / 2', desc: '格子間距與圓角（px）；格子很小時自動縮小' },
  { name: 'cellBorderWidth / cellBorderColor', type: 'number / string', def: '1 / 圖表底色', desc: '格子邊框；預設用圖表底色，深色模式下不會是一格格白框' },
  { name: 'showCellValues / cellValueFormat', type: 'boolean / (v: number) => string', def: 'false / 小數 1 位', desc: '在格子裡寫數值（字的大小依格子調整，太小就不寫）；格式也用在提示框、選取統計與朗讀' },
  { name: 'missingValueColor / showMissingValues', type: 'string / boolean', def: '圖表格線色 / true', desc: '沒有資料的格子顏色、是否畫出來' },
  { name: 'showColorLegend / colorLegendPosition', type: "boolean / 'right' | 'bottom'", def: 'true / 自動', desc: '色階圖例；沒給位置時放右邊，圖窄（不到 480px）又夠高時放下面' },
  { name: 'colorLegendTitle / colorLegendFormat', type: 'string / (v: number) => string', def: "'數值' / null", desc: '圖例標題（也是提示框裡數值的名稱，給空字串就不顯示標題）與刻度的寫法' },
]
const interactionProps = [
  { name: 'enableBrush', type: 'boolean', def: 'true', desc: '拖曳框選放大，或用鍵盤 + − 縮放、0 重設；放大後右上角出現「重設縮放」。用手指時左右拖是框選，上下滑是捲動頁面' },
  { name: 'enableTooltip', type: 'boolean', def: '自動', desc: '內建提示框。沒給時：用了 #tooltip 或監聽 tooltip-show 就不顯示，其他情況顯示；true 一定顯示；false 不顯示，也不發 tooltip-show' },
  { name: 'highlightMode', type: "'cell' | 'row' | 'column' | 'both'", def: "'cell'", desc: '滑過時只框出那一格，或留亮整列、整欄、十字，其他地方變淡' },
  { name: 'selectable', type: 'boolean', def: 'false', desc: '點格子（或 Enter）選取／取消，可複選；點座標軸上的名稱（或 C、R 鍵）選整欄、整列。右上角顯示合計、平均、最小、最大' },
  { name: 'selected', type: 'HeatmapCellRef[]', def: '[]', desc: '選取的格子 { x, y }（v-model:selected）' },
  { name: 'animationDuration', type: 'number', def: '500', desc: '轉場動畫時間（ms）；改大小、或格子超過 1500 個時不做動畫' },
  { name: 'customRenderers', type: '{ cell?(selection, data, colorScale, layout) }', def: '{}', desc: '自訂格子的畫法；layout 是每一格的 x(cell)、y(cell)、width、height。class 用 heatmap-cell 時鍵盤操作與朗讀照樣可以用' },
]
const methods = [
  { name: 'selectCells(cells)', type: '(cells: HeatmapCellRef[]) => void', desc: '選取格子（同 v-model:selected）' },
  { name: 'clearSelection()', type: '() => void', desc: '清除選取' },
  { name: 'selection()', type: '() => HeatmapCellRef[]', desc: '目前選取的格子' },
  { name: 'selectionStats()', type: '() => HeatmapSelectionStats', desc: '選取格子的 count、valued、sum、mean、min、max' },
  { name: 'resetZoom()', type: '() => void', desc: '重設縮放' },
  { name: 'containerRef / svgRef', type: 'Ref<HTMLElement | null>', desc: '容器與 svg 元素' },
]
</script>
