<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">StackedAreaChart 堆疊面積圖</h1>
        <p class="text-lg text-content-secondary">
          每期一列、每個系列一欄，一層層疊起來：上緣是總量，每一層的厚度是該系列的量。
          可切成佔比（看組成怎麼變）或流線圖（看各系列的起伏）。適合不良類別、產品線產量、能源用途等「總量加組成」隨時間變化的資料。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">每週外觀不良：總量與組成</h2>
        <p class="text-sm text-content-secondary mb-4">
          五種不良由下往上疊。第 7 週換了包材後壓傷大增，第 11 週改善後回落。
          <strong>點圖例</strong>顯示或隱藏系列（<code>v-model:hidden</code>，至少留一個；顏色不會因此改變），
          <strong>點一層面積</strong>選取（<code>v-model:selected</code>），圖下方顯示它的平均佔比與佔比最高的一週。
          滑過圖看該週各類件數與佔比。Tab 進圖後 ← → 逐週、↑ ↓ 換系列（停在哪一層會標出來）、Enter 等同點這一層、Esc 依序關提示、取消選段、清選取。
          <strong>在圖上左右拖曳</strong>選一段期間（<code>range-selectable</code>，鍵盤用 Shift + ← →）：這裡先選了 W07～W11，比其他週多出來的幾乎都是壓傷。
          右上角切換顯示方式（<code>mode-switchable</code>）；選取一個系列後可<strong>移到最底層</strong>（<code>rebaseable</code>），不受下面各層起伏影響，才看得準它的走勢。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 460px">
          <StackedAreaChart
            v-model:selected="picked"
            v-model:hidden="hidden"
            v-model:range="range"
            range-selectable
            mode-switchable
            rebaseable
            :data="defects"
            x-field="week"
            :series="['scratch', 'dent', 'stain', 'burr', 'other']"
            :series-labels="labels"
            title="外觀不良"
            unit="件"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          選取：<strong class="text-content-primary">{{ picked ? labels[picked] : '（無）' }}</strong>；隱藏：<strong class="text-content-primary">{{ hidden.length ? hidden.map((k) => labels[k]).join('、') : '（無）' }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="modes" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">數量、佔比、流線圖</h2>
          <p class="text-sm text-content-secondary mb-4">
            同一份各產品線的月產量：<code>mode="absolute"</code> 看總產量、<code>"percent"</code> 看產品組合怎麼移轉、<code>"stream"</code> 以中線上下對稱、看各線的起伏（沒有數值刻度）。
            <code>curve</code> 可選平滑、折線或階梯。不給 <code>series</code> 時自動抓 x 以外的數值欄位。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">模式：</span>
            <ChptButton v-for="m in modes" :key="m.value" size="sm" :class="mode === m.value ? '' : 'is-outline'" @click="mode = m.value">{{ m.label }}</ChptButton>
            <span class="text-content-secondary ml-2">曲線：</span>
            <ChptButton v-for="c in curves" :key="c.value" size="sm" :class="curve === c.value ? '' : 'is-outline'" @click="curve = c.value">{{ c.label }}</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 340px">
            <StackedAreaChart
              :data="output"
              x-field="month"
              :mode="mode"
              :curve="curve"
              title="各產品線月產量"
              unit="千件"
              :auto-resize="true"
              @period-hover="(p) => (hoverLog = p ? `${p.x}：合計 ${p.total.toLocaleString()} 千件` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到圖上）' }}</p>
          <ChptCodeBlock class="mt-4" :code="mCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="StackedAreaChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="StackedAreaChart" title="Events" :rows="events" />
          <ApiTable of="StackedAreaChart" title="Slots" :rows="slots" />
          <ApiTable of="StackedAreaChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>期數多、想看總量與組成連續變化時。期數少、要比較每期的精確數值用 StackedBarChart；只看一期的組成用 PieChart 或 WaffleChart；系列之間要比較各自的趨勢用 TimeSeriesChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, StackedAreaChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

const labels = { scratch: '刮傷', dent: '壓傷', stain: '髒污', burr: '毛邊', other: '其他' }
const defects = Array.from({ length: 16 }, (_, i) => {
  const pack = i >= 6 && i <= 10 ? 1 : 0
  return {
    week: `W${String(i + 1).padStart(2, '0')}`,
    scratch: Math.round(14 + rand(i, 1) * 6 - i * 0.3),
    dent: Math.round(6 + rand(i, 2) * 3 + pack * (10 + (i - 6) * 2)),
    stain: Math.round(5 + rand(i, 3) * 4),
    burr: Math.round(3 + rand(i, 4) * 3 + (i > 12 ? 2 : 0)),
    other: Math.round(1 + rand(i, 5) * 2),
  }
})
const picked = ref(null)
const hidden = ref([])
const range = ref(['W07', 'W11'])
const dCode = `<StackedAreaChart
  v-model:selected="picked"            // 選取的系列
  v-model:hidden="hidden"              // 隱藏的系列
  v-model:range="range" range-selectable    // ['W07', 'W11']：與其他週比較
  mode-switchable rebaseable                // 模式切換；把選取的系列移到最底層
  :data="[{ week: 'W01', scratch: 18, dent: 7, stain: 6, burr: 4, other: 2 }, …]"
  x-field="week"
  :series="['scratch', 'dent', 'stain', 'burr', 'other']"   // 由下往上
  :series-labels="{ scratch: '刮傷', dent: '壓傷', … }"
  unit="件"
/>`

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
const output = months.map((month, i) => ({
  month,
  '控制器': Math.round(120 + Math.sin(i / 2) * 18 + rand(i, 7) * 10),
  '電源模組': Math.round(90 - i * 3 + rand(i, 8) * 8),
  '感測器': Math.round(40 + i * 6 + rand(i, 9) * 8),
  '線材': Math.round(60 + Math.cos(i / 1.6) * 12 + rand(i, 10) * 6),
}))
const modes = [
  { label: '數量', value: 'absolute' },
  { label: '佔比', value: 'percent' },
  { label: '流線圖', value: 'stream' },
]
const curves = [
  { label: '平滑', value: 'monotone' },
  { label: '折線', value: 'linear' },
  { label: '階梯', value: 'step' },
]
const mode = ref('absolute')
const curve = ref('monotone')
const hoverLog = ref('')
const mCode = `<StackedAreaChart
  :data="[{ month: '1月', 控制器: 124, 電源模組: 93, 感測器: 44, 線材: 75 }, …]"
  x-field="month"                      // 其餘數值欄位自動當系列
  mode="percent"                       // absolute | percent | stream
  curve="step"                         // monotone | linear | step
  unit="千件"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每期一列；負值與缺值當 0' },
  { name: 'xField', type: 'string', def: "'period'", desc: '期別欄位' },
  { name: 'series', type: 'string[]', def: '[]', desc: '系列欄位（由下往上疊）；空陣列時用 x 以外的所有數值欄位' },
  { name: 'seriesLabels', type: 'Record<string, string>', def: '{}', desc: '系列的顯示名稱' },
  { name: 'mode', type: "'absolute' | 'percent' | 'stream'", def: "'absolute'", desc: '數量／每期換成佔比／以中線上下對稱的流線圖（v-model:mode）' },
  { name: 'modeSwitchable', type: 'boolean', def: 'false', desc: '標題列顯示三種模式的切換' },
  { name: 'baseSeries', type: 'string | null', def: 'null', desc: '排在最底層的系列（v-model:base-series）；圖例順序與顏色不變' },
  { name: 'rebaseable', type: 'boolean', def: 'false', desc: '選取一個系列後可把它移到最底層（流線圖不顯示）' },
  { name: 'rangeSelectable', type: 'boolean', def: 'false', desc: '可拖曳選一段期間，列出各系列段內的每期平均與其他期的差' },
  { name: 'range', type: '[string, string] | null', def: 'null', desc: '選取的一段 [起, 迄]（v-model:range），值是期別欄位的內容' },
  { name: 'curve', type: "'monotone' | 'linear' | 'step'", def: "'monotone'", desc: '平滑／折線／階梯' },
  { name: 'hidden', type: 'string[]', def: '[]', desc: '隱藏的系列（v-model:hidden）；至少留一個顯示' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的系列（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各系列顏色（依 series 原順序）；預設用主題色盤' },
  { name: 'width / height', type: 'number', def: '640 / 320', desc: '尺寸（高度不含標題列）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat / labelFormat', type: '(v) => string', def: 'null', desc: '數值、期別的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'AreaStackResult', type: '{ keys, xs, totals, layers, domain }', def: '—', desc: 'totals 只算顯示中的系列' },
  { name: 'StackLayer', type: '{ key, points: { y0, y1, value, share }[], total }', def: '—', desc: 'share 是佔該期總量的比例' },
  { name: 'StackedAreaTooltip', type: '{ index, x, total, rows: { key, label, color, value, share }[] }', def: '—', desc: 'rows 由上往下（和畫面一致）' },
]
const events = [
  { name: 'period-hover', params: '(payload: StackedAreaTooltip | null)', desc: '滑過或鍵盤移到的期；離開時為 null' },
  { name: 'series-click', params: '(key: string)', desc: '點一層面積，或鍵盤用 ↑ ↓ 停到這一層後按 Enter' },
  { name: 'update:selected', params: '(key: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:hidden', params: '(keys: string[])', desc: '隱藏的系列改變（v-model:hidden）' },
  { name: 'update:mode', params: '(mode: StackMode)', desc: '切換顯示方式（v-model）' },
  { name: 'update:baseSeries', params: '(key: string | null)', desc: '最底層的系列改變（v-model）' },
  { name: 'update:range', params: '(range: [string, string] | null)', desc: '選取的一段改變（v-model）；拖曳放開後才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: StackedAreaTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'stack()', type: '() => AreaStackResult', desc: '目前的堆疊結果（只含顯示中的系列）' },
  { name: 'setMode(mode) / setBase(series) / setRange(range)', type: '(value) => void', desc: '切換顯示方式／指定最底層的系列／指定一段期間；後兩者傳 null 取消' },
  { name: 'rangeSummary()', type: '() => StackSpanSummary | null', desc: '選取的一段與其他期的比較：{ periods, total, mean, restMean, items }' },
]
const fns = [
  { name: 'stackSeries(data, { xField, keys, mode })', type: '→ AreaStackResult', def: '—', desc: '計算堆疊' },
  { name: 'stackKeys(data, xField)', type: '→ string[]', def: '—', desc: 'x 以外的數值欄位' },
  { name: 'stackSpanSummary(stack, from, to)', type: '→ StackSpanSummary | null', def: '—', desc: '一段期間（索引，含頭尾）與其他期相比，總量與各系列的每期平均' },
  { name: 'peakShare(layer) / averageShare(layer, totals)', type: '→ number', def: '—', desc: '佔比最高的期（index，全 0 時 −1）／平均佔比' },
]
</script>
