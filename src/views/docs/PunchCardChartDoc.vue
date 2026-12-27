<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">PunchCardChart 打卡圖</h1>
        <p class="text-lg text-content-secondary">
          兩個類別交叉，用圓點大小表示數量：星期 × 時段的停機次數、產線 × 不良類別的件數、班別 × 工站的異常數。
          右側與下方附上每列、每欄的合計，一眼看出集中在哪一天、哪個時段。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="downtime" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">星期 × 時段的停機次數</h2>
        <p class="text-sm text-content-secondary mb-4">
          資料是 <code>{ row, col, value }</code>，同一格出現多筆會加總；欄是數字時自動由小到大排序。
          <code>rows</code> 指定列的順序（星期一到日）。滑過時整列、整欄加底色，最大的一格有外框。
          <strong>點格選取</strong>（<code>v-model:selected</code>），Tab 進圖後方向鍵在格子間移動（第一下從最大的一格開始）、
          Home / End 到列首列尾、Enter 選取、Esc 關閉。
          <strong>拖曳圈選一塊格子</strong>（<code>range-selectable</code>，鍵盤用 Shift 加方向鍵），例如平日 8～14 時，看合計、佔比，以及平均每格是整體的幾倍。
          右上角可把圓點大小的基準改成<strong>各列</strong>：週末停機少、圓點都很小，改用各列後仍看得出週末自己集中在哪個時段。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <PunchCardChart
            v-model:selected="picked"
            v-model:size-by="sizeBy"
            v-model:range="range"
            show-size-by
            range-selectable
            :data="downtime"
            :rows="days"
            title="停機次數"
            row-label="星期"
            col-label="時段"
            unit="次"
            :col-format="(c) => `${c}時`"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          已選：<strong class="text-content-primary">{{ picked ? `${picked.row} ${picked.col} 時` : '（無）' }}</strong>
          <ChptButton v-if="picked" class="ml-2" size="sm" is-outline @click="picked = null">清除</ChptButton>
        </p>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">產線 × 不良類別</h2>
          <p class="text-sm text-content-secondary mb-4">
            文字類別依第一次出現的順序排列（或用 <code>cols</code> 指定）。點一格時 <code>cell-click</code> 帶回數量、
            該列合計與占該列比例，可以接著開明細。<code>:show-totals="false"</code> 可隱藏合計。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <PunchCardChart
              :data="defects"
              title="不良件數"
              row-label="產線"
              col-label="不良類別"
              unit="件"
              :row-height="36"
              color="rgb(var(--t-danger-solid))"
              :auto-resize="true"
              @cell-click="(e) => (log = `${e.row} 的「${e.col}」：${e.value} 件，占該線 ${(e.rowShare * 100).toFixed(1)}%`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ log || '（點一格）' }}</p>
          <ChptCodeBlock class="mt-4" :code="fCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="PunchCardChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="PunchCardChart" title="Events" :rows="events" />
          <ApiTable of="PunchCardChart" title="Slots" :rows="slots" />
          <ApiTable of="PunchCardChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>兩個類別交叉、想看數量集中在哪裡時。格子很多（例如一年的每一天）請用 CalendarHeatmap；
            需要精準比較數值請用 HeatmapChart 搭配數字。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, PunchCardChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const days = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']
// 依星期、時段產生固定的示範資料（早上換線與夜班交接較多）
const downtime = []
days.forEach((d, i) => {
  for (let h = 0; h < 24; h += 2) {
    const base = (h === 8 || h === 20 ? 6 : h === 14 ? 4 : 1) + ((i * 7 + h * 3) % 5)
    const weekend = i >= 5 ? 0.4 : 1
    downtime.push({ row: d, col: h, value: Math.round(base * weekend) })
  }
})
const picked = ref(null)
const sizeBy = ref('all')
const range = ref({ rows: ['週一', '週五'], cols: ['8', '14'] })
const dCode = `<PunchCardChart
  v-model:selected="picked"          // { row, col } | null
  v-model:size-by="sizeBy" show-size-by      // 'all' | 'row' | 'col'
  v-model:range="range" range-selectable     // { rows: ['週一', '週五'], cols: ['8', '14'] } | null
  :data="[{ row: '週一', col: 8, value: 9 }, …]"
  :rows="['週一', '週二', …]"          // 指定列的順序
  row-label="星期" col-label="時段" unit="次"
  :col-format="(c) => \`\${c}時\`"
/>`

const defects = [
  { row: 'SMT-1', col: '空焊', value: 42 },
  { row: 'SMT-1', col: '短路', value: 18 },
  { row: 'SMT-1', col: '偏移', value: 25 },
  { row: 'SMT-1', col: '缺件', value: 6 },
  { row: 'SMT-2', col: '空焊', value: 21 },
  { row: 'SMT-2', col: '短路', value: 33 },
  { row: 'SMT-2', col: '偏移', value: 12 },
  { row: 'SMT-2', col: '缺件', value: 3 },
  { row: 'DIP-1', col: '空焊', value: 8 },
  { row: 'DIP-1', col: '短路', value: 4 },
  { row: 'DIP-1', col: '錫橋', value: 27 },
  { row: 'DIP-1', col: '缺件', value: 11 },
  { row: '組裝-1', col: '刮傷', value: 19 },
  { row: '組裝-1', col: '缺件', value: 9 },
]
const log = ref('')
const fCode = `<PunchCardChart :data="defects" row-label="產線" col-label="不良類別" unit="件"
  :row-height="36" color="rgb(var(--t-danger-solid))"
  @cell-click="({ row, col, value, rowShare }) => …" />`

const props = [
  { name: 'data', type: 'PunchCardDatum[]', def: '—', desc: '{ row, col, value }；同一格多筆會加總，負值當 0' },
  { name: 'rows / cols', type: 'string[]', def: '[] / []', desc: '列／欄的順序；不給時依出現順序（欄全是數字時由小到大）' },
  { name: 'colFormat', type: '(col: string) => string', def: 'null', desc: '欄標籤的顯示文字；欄太密時自動隔幾個才標' },
  { name: 'rowHeight', type: 'number', def: '30', desc: '每列高度（px），圖的高度依列數決定；沒給時在 ChptChartFrame 裡配合外框加高（最多兩倍）或縮一點' },
  { name: 'showTotals', type: 'boolean', def: 'true', desc: '右側每列合計、下方每欄合計的長條' },
  { name: 'color', type: 'string | null', def: 'null', desc: '圓點顏色；不給時用主色' },
  { name: 'selected', type: 'PunchCardSelection | null', def: 'null', desc: '選取的格子 { row, col }（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'sizeBy', type: "'all' | 'row' | 'col'", def: "'all'", desc: '圓點大小以全部、該列或該欄的最大值為準（v-model:size-by）；不是 all 時圖上方會註明不同列／欄不能互相比大小' },
  { name: 'showSizeBy', type: 'boolean', def: 'false', desc: '顯示「全部 / 各列 / 各欄」切換' },
  { name: 'rangeSelectable', type: 'boolean', def: 'false', desc: '可拖曳或用 Shift 加方向鍵圈選一塊格子' },
  { name: 'range', type: 'PunchCardRange | null', def: 'null', desc: '圈選的一塊：{ rows: [頭, 尾], cols: [頭, 尾] }（v-model:range）；找不到頭尾時不畫' },
  { name: 'width', type: 'number', def: '720', desc: '寬度' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'rowLabel / colLabel', type: 'string', def: "''", desc: '列、欄的名稱（用在表格與無障礙文字）' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'PunchCardDatum', type: '{ row, col, value }', def: '—', desc: 'row、col 可以是字串或數字' },
  { name: 'PunchCardCellEvent', type: '{ row, col, value, rowTotal, colTotal, rowShare, share }', def: '—', desc: 'rowShare 是占該列合計的比例，share 是占總數的比例' },
  { name: 'PunchCardGrid', type: '{ rows, cols, values, rowTotals, colTotals, total, max }', def: '—', desc: 'values[r][c] 是格子數值' },
]
const events = [
  { name: 'cell-click', params: '(cell: PunchCardCellEvent)', desc: '點格或鍵盤 Enter（同時切換選取）' },
  { name: 'cell-hover', params: '(cell: PunchCardCellEvent | null)', desc: '滑過或鍵盤移到的格子；離開時為 null' },
  { name: 'update:selected', params: '(cell: PunchCardSelection | null)', desc: '選取改變（v-model）' },
  { name: 'update:sizeBy', params: "(sizeBy: 'all' | 'row' | 'col')", desc: '圓點大小的基準改變（v-model）' },
  { name: 'update:range', params: '(range: PunchCardRange | null)', desc: '圈選範圍改變（v-model）；拖曳時放開才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: PunchCardCellEvent | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'grid()', type: '() => PunchCardGrid', desc: '格子與每列、每欄合計' },
  { name: 'peak()', type: '() => PunchCardCell | null', desc: '最大的一格' },
  { name: 'setRange(range)', type: '(range: PunchCardRange | null) => void', desc: '圈選一塊格子；null 清除' },
  { name: 'rangeSummary()', type: '() => PunchBlockSummary | null', desc: '圈選範圍的 { cells, total, share, cellShare, lift, peak }；lift 是平均每格為整體平均的幾倍' },
]
const fns = [
  { name: 'punchCardGrid(data, order?)', type: '→ PunchCardGrid', def: '—', desc: '整理成格子並加總（order：rows、cols）' },
  { name: 'punchRadius(value, max, maxR, minR?)', type: '→ number', def: '—', desc: '依面積比例換算半徑；0 為 0' },
  { name: 'punchPeak(grid) / punchStep(grid, r, c, move)', type: '→ PunchCardCell | null / { r, c }', def: '—', desc: '最大的一格／鍵盤移動' },
  { name: 'punchScaleMax(grid, sizeBy)', type: '→ (r, c) => number', def: '—', desc: '每格的比較基準（全部、該列或該欄的最大值）' },
  { name: 'punchBlockSummary(grid, { r0, r1, c0, c1 })', type: '→ PunchBlockSummary', def: '—', desc: '一塊格子的合計、佔比與集中倍數' },
  { name: 'labelEvery(count, cellWidth, labelWidth)', type: '→ number', def: '—', desc: '欄標籤每幾個標一個才不重疊' },
]
</script>
