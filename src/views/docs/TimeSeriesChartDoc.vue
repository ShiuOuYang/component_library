<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">TimeSeriesChart 時間序列圖</h1>
        <p class="text-lg text-content-secondary">
          多條線隨時間變化：各線產量、各站稼動率、溫溼度。折線、面積、堆疊、百分比堆疊四種模式；
          滑過任何位置都有對齊時間點的十字線與所有線的數值，拖曳框選一段放大。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="output" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各線日產量</h2>
        <p class="text-sm text-content-secondary mb-4">
          60 天、四條線。<strong>拖曳</strong>選一段時間（<code>range-selectable</code>），圖下方列出每條線在這段的平均、和其他時間差多少；
          一開始選的是換線之後。「放大這段」放大、「重設縮放」還原。沒開 <code>range-selectable</code> 時，拖曳就是直接放大。
          「移動平均」切到 7 點，抹平每天的起伏看趨勢（<code>smooth-options</code>）。點圖例隱藏一條線、滑過圖例只亮那一條。
          切到「堆疊」看總產量與組成、「百分比」只看組成。虛線是日目標，直線是事件標記（換線、保養）。
          Tab 進圖後 ← → 逐日、↑ ↓ 切換線條，Enter 選取，Shift + ← → 選一段，+ − 以目前這一天為中心縮放、0 還原，Esc 逐步取消。放大後走到邊緣再往外，看的範圍跟著移。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="mode" :options="modeOptions" aria-label="模式" size="xs" />
          <ChptSegmented v-model="curve" :options="curveOptions" aria-label="線形" size="xs" />
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <TimeSeriesChart
            v-model:hidden-series="hidden"
            v-model:range="range"
            v-model:smooth="smooth"
            range-selectable
            :smooth-options="[0, 7, 14]"
            :series="output"
            :mode="mode"
            :curve="curve"
            :reference-lines="mode === 'line' ? [{ value: 1200, label: '日目標 1,200' }] : []"
            :x-markers="markers"
            title="各線日產量"
            y-label="產量"
            unit="片"
            :height="340"
            :auto-resize="true"
            @point-click="(p) => (log = `${p.series}，${new Date(p.x).toISOString().slice(0, 10)}：${p.y ?? '—'} 片`)"
            @zoom-change="(d) => (zoomLog = d ? `${new Date(d[0]).toISOString().slice(0, 10)} ～ ${new Date(d[1]).toISOString().slice(0, 10)}` : '')"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">
            {{ log || '（點一個點）' }}<span v-if="zoomLog"> · 放大：{{ zoomLog }}</span><span v-if="hidden.length"> · 隱藏：{{ hidden.join('、') }}</span>
          </p>
        </div>
        <ChptCodeBlock class="mt-4" :code="oCode" />
      </section>

      <section id="sensor" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">溫溼度（上下限、數字 x、缺值、階梯線）</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>limits</code> 畫出上下限並圈出超出的點，標題下方寫有幾點，按 ‹ ›（鍵盤 n / p）逐一跳過去看是哪一條線、什麼時間。
            x 也可以是數字（這裡是班內的分鐘數）。沒有值（感測器斷線）的地方線會斷開，tooltip 顯示「—」。
            <code>curve="step"</code> 適合設定值這類「改了才變」的資料；<code>x-format</code> 自訂 x 的文字。
          </p>
          <div class="grid gap-4 grid-cols-1 md:grid-cols-2">
            <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <TimeSeriesChart
                :series="climate"
                title="無塵室溫度"
                unit="°C"
                :limits="{ lower: 20, upper: 24 }"
                :x-format="minuteText"
                :height="260"
                :auto-resize="true"
              />
            </div>
            <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <TimeSeriesChart :series="setpoint" title="爐溫設定值" unit="°C" curve="step" show-points="never" :x-format="minuteText" :height="260" :auto-resize="true" />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="TimeSeriesChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="TimeSeriesChart" title="Events" :rows="events" />
          <ApiTable of="TimeSeriesChart" title="Slots" :rows="slots" />
          <ApiTable of="TimeSeriesChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>時間一律以 UTC 解讀與顯示（ISO 字串 <code>2026-03-01</code> 就是當天）；要顯示當地時間請給 <code>x-format</code>。
            線超過 6～8 條時顏色難分，建議用圖例只留要比較的幾條，或改用小倍數圖（GridFacetChart）。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, ChptSegmented, TimeSeriesChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const DAY = 86400000
const start = Date.UTC(2026, 9, 1)
const wave = (i, a, p, ph) => a * Math.sin((i / p) * Math.PI * 2 + ph)
const lines = [
  { name: 'SMT 1', base: 1250, amp: 80, ph: 0 },
  { name: 'SMT 2', base: 1100, amp: 120, ph: 1.2 },
  { name: 'SMT 3', base: 980, amp: 60, ph: 2.1 },
  { name: 'DIP', base: 640, amp: 90, ph: 0.6 },
]
const output = lines.map((l, li) => ({
  name: l.name,
  data: Array.from({ length: 60 }, (_, i) => {
    // 週日停線；SMT 2 第 20～22 天保養；SMT 1 換線後產量提高
    const sunday = new Date(start + i * DAY).getUTCDay() === 0
    const pm = li === 1 && i >= 20 && i <= 22
    return { x: new Date(start + i * DAY).toISOString().slice(0, 10), y: sunday || pm ? null : Math.round(l.base + (li === 0 && i >= 41 ? 110 : 0) + wave(i, l.amp, 14, l.ph) + ((i * 37 + li * 11) % 50) - 25) }
  }),
}))
const markers = [
  { x: new Date(start + 20 * DAY).toISOString().slice(0, 10), label: 'SMT 2 保養' },
  { x: new Date(start + 41 * DAY).toISOString().slice(0, 10), label: 'SMT 1 換線' },
]
const mode = ref('line')
const modeOptions = [
  { label: '折線', value: 'line' },
  { label: '面積', value: 'area' },
  { label: '堆疊', value: 'stack' },
  { label: '百分比', value: 'percent' },
]
const curve = ref('linear')
const curveOptions = [
  { label: '直線', value: 'linear' },
  { label: '平滑', value: 'monotone' },
]
const hidden = ref([])
/** 一開始選換線之後 */
const range = ref([markers[1].x, output[0].data[59].x])
const smooth = ref(0)
const log = ref('')
const zoomLog = ref('')
const oCode = `<TimeSeriesChart
  v-model:hidden-series="hidden"
  :series="[{ name: 'SMT 1', data: [{ x: '2026-10-01', y: 1250 }, …] }, …]"   // y 為 null 時線斷開
  mode="line" curve="linear" unit="片"
  range-selectable v-model:range="range"          // 拖曳選一段比較；不開時拖曳是直接放大
  v-model:smooth="smooth" :smooth-options="[0, 7, 14]"   // 移動平均，0 是關
  :reference-lines="[{ value: 1200, label: '日目標' }]"
  :x-markers="[{ x: '2026-10-21', label: 'SMT 2 保養' }]"
  @point-click="(p) => …"    // p = { series, x, y, index }
  @zoom-change="(d) => …"    // [x0, x1] 或 null
/>`

const climate = [
  { name: 'A 區', data: Array.from({ length: 49 }, (_, i) => ({ x: i * 10, y: i >= 18 && i <= 21 ? null : Number((22 + Math.sin(i / 6) * 1.2 + (i > 30 ? 0.9 : 0)).toFixed(1)) })) },
  { name: 'B 區', data: Array.from({ length: 49 }, (_, i) => ({ x: i * 10, y: Number((21.5 + Math.cos(i / 7) * 0.8).toFixed(1)) })) },
]
const setpoint = [
  { name: 'Zone 5', data: [0, 60, 150, 210, 330, 480].map((x, i) => ({ x, y: [235, 240, 240, 245, 238, 238][i] })) },
  { name: 'Zone 6', data: [0, 60, 150, 210, 330, 480].map((x, i) => ({ x, y: [245, 245, 250, 250, 248, 252][i] })) },
]
const minuteText = (m) => `${String(8 + Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const sCode = `<TimeSeriesChart :series="climate" unit="°C"
  :limits="{ lower: 20, upper: 24 }"              // 圈出超出的點，‹ › 逐一跳過去
  :x-format="(m) => …" />
<TimeSeriesChart :series="setpoint" curve="step" show-points="never" />`

const props = [
  { name: 'series', type: 'TimeSeriesInput[]', def: '—', desc: '{ name, data: [{ x, y }], color? }；x 是 Date、ISO 字串或數字，y 為 null 時線斷開' },
  { name: 'mode', type: "'line' | 'area' | 'stack' | 'percent'", def: "'line'", desc: '折線、半透明面積、堆疊、百分比堆疊（只疊正值）' },
  { name: 'curve', type: "'linear' | 'monotone' | 'step'", def: "'linear'", desc: '直線、平滑（不超過資料）、階梯' },
  { name: 'showPoints', type: "'auto' | 'always' | 'never'", def: "'auto'", desc: '資料點；auto 在範圍內 40 點以內才畫' },
  { name: 'hiddenSeries', type: 'string[]', def: '[]', desc: '隱藏的線（v-model:hidden-series）；至少留一條' },
  { name: 'zoomable', type: 'boolean', def: 'true', desc: '拖曳框選放大（觸控時上下滑動仍是捲動）；鍵盤 + − 縮放、0 還原' },
  { name: 'rangeSelectable', type: 'boolean', def: 'false', desc: '拖曳改為選一段（不直接放大）：列出每條線在這段的平均與其他時間的差，可再放大；鍵盤 Shift + ← →' },
  { name: 'range', type: '[x, x] | null', def: 'null', desc: '選取的一段（v-model:range，需要 rangeSelectable）；送出的是毫秒（時間）或數字' },
  { name: 'smooth', type: 'number', def: '0', desc: '移動平均的點數（自己與之前共幾點，v-model:smooth）；0 或 1 不平均。原始線變細變淡。只用在 line、area' },
  { name: 'smoothOptions', type: 'number[]', def: '[]', desc: '可以切換的點數，例如 [0, 7, 14]（0 顯示為「關」）；空陣列時不顯示切換' },
  { name: 'limits', type: 'TimeSeriesLimits | null', def: 'null', desc: '上下限 { lower?, upper? }：畫線、圈出超出的點並寫出點數，‹ › 或 n / p 逐一跳過去。只用在 line、area' },
  { name: 'referenceLines', type: 'TimeSeriesReference[]', def: '[]', desc: '水平參考線 { value, label?, color? }' },
  { name: 'xMarkers', type: 'TimeSeriesMarker[]', def: '[]', desc: '事件標記 { x, label?, color? }（垂直虛線）' },
  { name: 'yDomain', type: '[number, number] | null', def: 'null', desc: 'y 範圍；不給時依資料與參考線（line 不強制含 0，其他模式從 0 起，percent 固定 0～100%）' },
  { name: 'yLabel / unit', type: 'string', def: "''", desc: 'y 軸名稱／單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: 'y 的數值格式' },
  { name: 'xFormat', type: '(x: number) => string', def: '自動', desc: 'x 的文字（時間是 UTC 毫秒）' },
  { name: 'width / height', type: 'number', def: '640 / 320', desc: '尺寸（autoResize 時寬度跟著容器）。放在 ChptChartFrame 裡而沒有指定 height 時，高度配合外框；放大檢視時撐滿' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'TimeSeriesInput', type: '{ name, data: { x, y }[], color? }', def: '—', desc: '同一條線同一個 x 多筆時取最後一筆' },
  { name: 'TimeSeriesHover', type: '{ x, index, values, total }', def: '—', desc: 'values = [{ series, color, value }]（顯示中的線）；total 是正值合計' },
  { name: 'TimeSeriesPointEvent', type: '{ series, x, y, index }', def: '—', desc: 'x 是毫秒（時間）或數字' },
  { name: 'TimeSeriesSpanStat', type: '{ series, n, mean, min, max, rest }', def: '—', desc: '一條線在選取範圍內的點數、平均、最小、最大；rest 是範圍外的平均（沒有點時為 null）' },
]
const events = [
  { name: 'point-click', params: '(p: TimeSeriesPointEvent)', desc: '點一下（取該時間點離游標最近的線）或鍵盤 Enter' },
  { name: 'hover-change', params: '(h: TimeSeriesHover | null)', desc: '十字線移動；離開時為 null' },
  { name: 'update:hiddenSeries', params: '(names: string[])', desc: '點圖例後隱藏的線（v-model）' },
  { name: 'update:range', params: '(range: [number, number] | null)', desc: '選了一段；取消時為 null（v-model）' },
  { name: 'update:smooth', params: '(window: number)', desc: '切換移動平均的點數（v-model）' },
  { name: 'zoom-change', params: '(domain: [number, number] | null)', desc: '框選放大；重設時為 null' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [
  { name: 'tooltip', params: '{ tooltipData: TimeSeriesHover | null, tooltipVisible: boolean }', desc: '自訂 tooltip' },
]
const methods = [
  { name: 'resetZoom()', type: '() => void', desc: '取消放大' },
  { name: 'zoomDomain()', type: '() => [number, number] | null', desc: '目前的放大範圍' },
  { name: 'setRange(range)', type: '(range: [x, x] | null) => void', desc: '選一段；null 取消' },
  { name: 'rangeSummary()', type: '() => TimeSeriesSpanStat[]', desc: '選取的一段裡，每條顯示中的線的平均與其他時間的平均' },
  { name: 'setSmooth(window)', type: '(window: number) => void', desc: '設定移動平均的點數；0 關閉' },
  { name: 'outOfLimits()', type: '() => TimeSeriesPointEvent[]', desc: '超出上下限的點（顯示中的線、放大範圍內），依時間排' },
  { name: 'jumpOut(dir)', type: '(dir: 1 | -1) => void', desc: '跳到下一個／上一個超出上下限的點' },
  { name: 'hiddenSeries()', type: '() => string[]', desc: '隱藏的線' },
  { name: 'bands()', type: '() => { xs, bands }', desc: '對齊後的 x 與各線的上下緣（堆疊後）' },
]
const fns = [
  { name: 'normalizeSeries(series) / xUnion(norm)', type: '→ …', def: '—', desc: 'x 換成數字並排序／所有線的 x 聯集' },
  { name: 'stackBands(norm, xs, mode, hidden?)', type: '→ TimeSeriesBand[]', def: '—', desc: '每條線在每個 x 的上下緣（line / stack / percent）' },
  { name: 'nearestIndex(xs, x) / zoomSlice(xs, domain)', type: '→ number / [i0, i1] | null', def: '—', desc: '最近的點／放大範圍內的索引區間' },
  { name: 'movingAverage(values, window)', type: '→ (number | null)[]', def: '—', desc: '自己與之前共 window 點的平均；自己沒有值、或湊不到半個視窗時為 null' },
  { name: 'spanStats(xs, series, span)', type: '→ TimeSeriesSpanStat[]', def: '—', desc: '一段範圍內外的平均；series 為 { name, raw }[]' },
  { name: 'limitBreaches(series, limits)', type: '→ { series, index }[]', def: '—', desc: '超出上下限的點（剛好等於不算），依時間排' },
]
</script>
