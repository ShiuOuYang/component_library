<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">ScatterMatrixChart 散佈圖矩陣</h1>
        <p class="text-lg text-content-secondary">
          多個製程參數兩兩比較：下三角是散佈圖、上三角是相關係數（藍色正相關、紅色負相關，越深越強）、對角線是各參數的分布。
          一次看出哪些參數彼此相關、哪幾批在每一張圖都偏離，找出要先做 DOE 的因子。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="process" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">射出成型參數與厚度</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>在任一張散佈圖上拖曳框選</strong>（例如厚度偏高的那幾批）：選到的批次在所有格子與對角線分布同時強調、其他變灰，
          立刻看出它們的溫度、壓力是不是也偏（<code>v-model:brush</code>）。<strong>滑過一點</strong>，同一批在所有格子一起放大。
          點上三角的格子送出 <code>pair-click</code>。Tab 進圖後方向鍵在格子之間移動、Enter 選這一對、Esc 清除框選；停在左下的散佈圖時，按 <strong>Shift + 方向鍵</strong>框選：從整格開始，按哪一邊就只留那一側的點。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <code>show-comparison</code>：框選後直接列出選到的與其他的在每個參數差幾個標準差，差最多的排前面；上三角另外寫框選範圍內的相關係數。
          <code>top-pairs</code> 列出最相關的幾對，點一下標出那兩格；<code>show-regression</code> 畫趨勢線；
          <code>method-switchable</code> 可改用等級相關，不怕離群值與彎曲的關係。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <ScatterMatrixChart
            v-model:brush="brush"
            :data="lots"
            :fields="fields"
            label-field="lot"
            title="射出參數"
            :top-pairs="3"
            show-regression
            show-comparison
            method-switchable
            :width="560"
            :auto-resize="true"
            @pair-click="(p) => (pairLog = `${fieldLabel(p.x)} × ${fieldLabel(p.y)}：r = ${p.r === null ? '—' : p.r.toFixed(2)}（n = ${p.n}）`)"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          框選：<strong class="text-content-primary">{{ brushed.length ? brushed.join('、') : '（無）' }}</strong>
          <span class="ml-2">pair-click：{{ pairLog || '（點上三角的格子）' }}</span>
        </p>
        <ChptCodeBlock class="mt-4" :code="pCode" />
      </section>

      <section id="groups" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">依機台上色</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>group-field</code> 依機台上色，看得出兩台機的參數範圍不同；不給 <code>fields</code> 時自動取數值欄位。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <ScatterMatrixChart :data="grouped" group-field="machine" label-field="lot" title="兩台機比較" :width="440" :auto-resize="true" />
          </div>
          <ChptCodeBlock class="mt-4" :code="gCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="ScatterMatrixChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="ScatterMatrixChart" title="Events" :rows="events" />
          <ApiTable of="ScatterMatrixChart" title="Slots" :rows="slots" />
          <ApiTable of="ScatterMatrixChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>3～6 個連續參數、想找出彼此的關係與共同的離群點時。只看兩個參數用 ScatterChart；只看相關係數用 CorrelationMatrix；參數更多用 ParallelCoordinatesChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { computed, ref } from 'vue'
import { brushIndices, ChptCodeBlock, matrixColumns, ScatterMatrixChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const lots = Array.from({ length: 40 }, (_, i) => {
  const temp = 215 + rand(i, 1) * 20
  const pressure = 80 + rand(i, 2) * 25
  const speed = 40 + rand(i, 3) * 30
  const thickness = 1.2 + (temp - 215) * 0.006 + (pressure - 80) * 0.004 + (rand(i, 4) - 0.5) * 0.05
  return { lot: `L${String(i + 1).padStart(2, '0')}`, temp: +temp.toFixed(1), pressure: +pressure.toFixed(1), speed: +speed.toFixed(1), thickness: +thickness.toFixed(3) }
})
const fields = [
  { key: 'temp', label: '料溫', unit: '°C' },
  { key: 'pressure', label: '保壓', unit: 'MPa' },
  { key: 'speed', label: '射速', unit: 'mm/s' },
  { key: 'thickness', label: '厚度', unit: 'mm' },
]
const fieldLabel = (key) => fields.find((f) => f.key === key)?.label ?? key
// 一開始先框厚度偏高的那幾批
const brush = ref({ x: 'temp', y: 'thickness', x0: 215, x1: 235, y0: 1.32, y1: 1.45 })
const lotColumns = matrixColumns(lots, fields)
const brushed = computed(() => (brush.value ? brushIndices(lotColumns, brush.value).map((i) => lots[i].lot) : []))
const pairLog = ref('')
const pCode = `<ScatterMatrixChart
  v-model:brush="brush"              // { x, y, x0, x1, y0, y1 } | null
  :data="lots" label-field="lot"
  :fields="[
    { key: 'temp', label: '料溫', unit: '°C' },
    { key: 'pressure', label: '保壓', unit: 'MPa' },
    { key: 'speed', label: '射速', unit: 'mm/s' },
    { key: 'thickness', label: '厚度', unit: 'mm' },
  ]"
  :top-pairs="3"                     // 列出最相關的三對
  show-regression                    // 趨勢線；框選時只用選到的點
  show-comparison                    // 框選後與其他的比較
  method-switchable                  // 線性 / 等級相關（v-model:method）
  @selection-change="(indices) => …"
  @pair-click="({ x, y, r, n }) => …"
/>`

const grouped = Array.from({ length: 30 }, (_, i) => {
  const machine = i % 2 ? 'M-02' : 'M-01'
  const off = i % 2 ? 6 : 0
  const a = 50 + off + rand(i, 5) * 10
  return { lot: `G${i + 1}`, machine, 溫度: +a.toFixed(1), 濕度: +(40 + rand(i, 6) * 15).toFixed(1), 拉力: +(a * 0.8 + rand(i, 7) * 6).toFixed(1) }
})
const gCode = `<ScatterMatrixChart :data="rows" group-field="machine" label-field="lot" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一筆；非數字的值不畫、不算進相關係數' },
  { name: 'fields', type: 'MatrixField[]', def: '[]', desc: '{ key, label?, unit? }；不給時取數值欄位（2～6 個最好讀）' },
  { name: 'labelField', type: 'string', def: "'label'", desc: '每列的名稱（提示框）' },
  { name: 'groupField / groupColors', type: 'string / Record<string, string>', def: "'' / {}", desc: '群組欄位（依群組上色）與顏色' },
  { name: 'method', type: "'pearson' | 'spearman'", def: "'pearson'", desc: '相關係數的算法：線性或等級（v-model:method）' },
  { name: 'methodSwitchable', type: 'boolean', def: 'false', desc: '顯示算法的切換' },
  { name: 'showRegression', type: 'boolean', def: 'false', desc: '每張散佈圖畫趨勢線（至少 3 點；框選時只用選到的點）' },
  { name: 'showComparison', type: 'boolean', def: 'false', desc: '框選後列出選到的與其他的平均差幾個標準差，上三角另寫框選範圍內的 r' },
  { name: 'topPairs', type: 'number', def: '0', desc: '列出最相關的幾對，點一下標出那兩格並送出 pair-click；0 不列' },
  { name: 'bins', type: 'number', def: '10', desc: '對角線分布的分箱數' },
  { name: 'brush', type: 'MatrixBrush | null', def: 'null', desc: '框選範圍（v-model:brush）' },
  { name: 'pointRadius', type: 'number', def: '2.5', desc: '點的半徑（px）；超過 1,500 筆時點越多越小（最小 1.5）' },
  { name: 'width', type: 'number', def: '560', desc: '寬度（正方形，最大 900）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'valueFormat', type: '(v: number) => string', def: '範圍用 1.5k、2M，提示框用千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '少於兩個欄位或沒有資料時的文字' },
]
const dataRows = [
  { name: 'MatrixBrush', type: '{ x, y, x0, x1, y0, y1 }', def: '—', desc: '框選的兩個欄位與資料範圍' },
  { name: 'ScatterMatrixPair', type: '{ x, y, r, n }', def: '—', desc: 'r 是相關係數（依 method；少於 3 筆為 null），n 是兩欄都有值的筆數' },
  { name: 'ScatterMatrixRowEvent', type: '{ index, label, datum }', def: '—', desc: '滑過的列' },
]
const events = [
  { name: 'point-hover', params: '(row: ScatterMatrixRowEvent | null)', desc: '滑過的列；離開時為 null' },
  { name: 'pair-click', params: '(pair: ScatterMatrixPair)', desc: '點上三角的格子、最相關的那幾對，或鍵盤 Enter' },
  { name: 'update:brush', params: '(brush: MatrixBrush | null)', desc: '框選改變（v-model）；只點一下不拖曳會清除框選' },
  { name: 'update:method', params: '(method: CorrelationMethod)', desc: '切換算法（v-model）' },
  { name: 'selection-change', params: '(indices: number[])', desc: '框選到的列位置' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData, tooltipVisible }', desc: "自訂提示：tooltipData.type 是 'point'（列）、'pair'（r、n）或 'field'（分布摘要）" }]
const methods = [
  { name: 'columns()', type: '() => MatrixColumn[]', desc: '各欄位的值與範圍' },
  { name: 'selectedIndices()', type: '() => number[]', desc: '目前框選到的列位置' },
  { name: 'setMethod(method)', type: "(method: 'pearson' | 'spearman') => void", desc: '切換算法' },
  { name: 'pairs()', type: '() => { a, b, r, n }[]', desc: '參數組合依 |r| 由大到小' },
  { name: 'comparison()', type: '() => MatrixComparison[]', desc: '選到的與其他的比較：{ key, mean, rest, z }（需要 showComparison 與框選）' },
]
const fns = [
  { name: 'matrixColumns(data, fields)', type: '→ MatrixColumn[]', def: '—', desc: '每個欄位的值與範圍' },
  { name: 'pairCorrelation(a, b, method?, only?) / strongestPair(columns, method?)', type: '→ { r, n } / { a, b, r } | null', def: '—', desc: '兩欄的相關係數；相關最強的一對' },
  { name: 'rankedPairs(columns, method?)', type: '→ { a, b, r, n }[]', def: '—', desc: '所有組合依 |r| 由大到小' },
  { name: 'compareSelection(columns, selected)', type: '→ MatrixComparison[]', def: '—', desc: '選到的列（Set）與其他列在每個欄位差幾個標準差' },
  { name: 'columnBins(column, bins?)', type: '→ MatrixBin[]', def: '—', desc: '等寬分箱' },
  { name: 'brushIndices(columns, brush)', type: '→ number[]', def: '—', desc: '框選範圍內的列位置' },
  { name: 'inferMatrixFields(data, exclude?) / matrixStep(n, row, col, move)', type: '→ MatrixField[] / { row, col }', def: '—', desc: '推測數值欄位；鍵盤在格子之間移動' },
]
</script>
