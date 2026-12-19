<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">HistogramChart 直方圖</h1>
        <p class="text-lg text-content-secondary">
          看一組數值怎麼分布：集中在哪、散多開、有沒有雙峰或長尾。組寬預設用 Freedman–Diaconis 規則（對離群值不敏感），並取成好讀的數；
          多組資料共用同一組分組，可以疊加或堆疊比較。y 軸可切換筆數、百分比、密度（組數不同的兩組要比形狀時用百分比或密度）。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="cycle" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">週期時間分布：長尾與目標線</h2>
        <p class="text-sm text-content-secondary mb-4">
          組裝站 600 筆週期時間。大部分在 48 秒附近，但右邊拖了一條長尾 —— 平均被拉高到中位數之上，這種時候看平均會誤判。
          紅線是 60 秒的目標上限；曲線是核密度估計，幫忙看出整體形狀。
          滑過任一欄看這一組的筆數與百分比；也可以 Tab 進入圖表後用 ← → 逐組查看、Enter 選取。點一欄會觸發 <code>bin-click</code>。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <HistogramChart
            v-model:normalize="cycleMode"
            :series="[{ name: '組裝站 A3', values: cycle }]"
            :ref-lines="[{ value: 60, label: '目標上限 60 s' }]"
            x-label="週期時間"
            unit="秒"
            show-density
            show-mean
            title="組裝站 A3 週期時間"
            :auto-resize="true"
            @bin-click="(b) => (cycleLog = `${b.x0} ~ ${b.x1} 秒：${b.series[0].count} 筆`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ cycleLog || '（點一欄看那一組）' }}</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="compare" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">兩班比較：疊加或堆疊</h2>
          <p class="text-sm text-content-secondary mb-4">
            早班 400 筆、夜班 250 筆的扭力量測。筆數不同，用「百分比」比較形狀才公平：夜班整體偏高、也比較散。
            「疊加」看兩組的重疊，「堆疊」看合計的分布。組寬也可以直接指定（這裡用 0.2 N·m）。
            圖例是切換按鈕：點「早班」可以暫時隱藏，只看夜班（<code>v-model:hidden-series</code>，至少會留一組）。
            tooltip 同時列出兩班在這一組的百分比。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <HistogramChart
              v-model:layout="shiftLayout"
              v-model:hidden-series="hiddenShifts"
              :series="shifts"
              normalize="percent"
              :bin-width="0.2"
              :ref-lines="[{ value: 11, label: 'LSL' }, { value: 13.4, label: 'USL' }]"
              x-label="扭力"
              unit="N·m"
              show-mean
              title="鎖附扭力（早班 vs 夜班）"
              :height="260"
              :auto-resize="true"
            />
            <p class="mt-2 text-xs text-content-secondary">
              目前排法：{{ shiftLayout === 'overlay' ? '疊加' : '堆疊' }}；隱藏：{{ hiddenShifts.length ? hiddenShifts.join('、') : '無' }}
            </p>
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="HistogramChart" title="Props" :rows="props" />
          <ApiTable of="HistogramChart" title="Events" :rows="events" />
          <ApiTable of="HistogramChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="HistogramChart" title="Slots" :rows="slots" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>只有一組資料、要和規格比較並算 Cp / Cpk 時，用 CapabilityHistogram；要比較很多組的分布形狀時，箱型圖或山脊圖更省空間。
            組寬會影響看到的形狀：組太寬會把雙峰抹平，太窄會變成雜訊。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, HistogramChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 固定亂數種子，讓範例資料每次都一樣
function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(7)
const normal = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand())
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d
// 週期時間：主體約 48 秒，加上 15% 的停頓造成右側長尾
const cycle = Array.from({ length: 600 }, () => round(48 + normal() * 3 + (rand() < 0.15 ? Math.abs(normal()) * 12 : 0)))
const cycleMode = ref('count')
const cycleLog = ref('')
const shifts = [
  { name: '早班', values: Array.from({ length: 400 }, () => round(12 + normal() * 0.35, 2)) },
  { name: '夜班', values: Array.from({ length: 250 }, () => round(12.5 + normal() * 0.5, 2)) },
]
const shiftLayout = ref('overlay')
const hiddenShifts = ref([])

const sample = `<HistogramChart
  :series="[{ name: '組裝站 A3', values: cycleTimes }]"
  :ref-lines="[{ value: 60, label: '目標上限 60 s' }]"
  unit="秒" show-density show-mean
/>

<!-- 多組比較：百分比、指定組寬、堆疊；圖例可隱藏某一組 -->
<HistogramChart :series="[{ name: '早班', values: a }, { name: '夜班', values: b }]"
  normalize="percent" :bin-width="0.2" layout="stack"
  v-model:hidden-series="hidden" @bin-click="(bin) => …" />

<!-- 自訂 tooltip -->
<HistogramChart :series="series">
  <template #tooltip="{ tooltipData, tooltipVisible }">
    <MyTip v-if="tooltipVisible" :bin="tooltipData" />
  </template>
</HistogramChart>`
const props = [
  { name: 'series', type: 'HistogramSeries[]', def: '—', desc: '{ name, values: number[], color? }；非數值會略過' },
  { name: 'binMethod', type: "'fd' | 'sturges' | 'scott'", def: "'fd'", desc: '組寬規則（Freedman–Diaconis、Sturges、Scott）' },
  { name: 'binWidth', type: 'number', def: '—', desc: '直接指定組寬（優先）' },
  { name: 'binCount', type: 'number', def: '—', desc: '大約的組數（取成好讀的組寬）' },
  { name: 'range', type: '[number, number]', def: '—', desc: '只看這個範圍；範圍外的筆數列在統計表下方' },
  { name: 'normalize', type: "'count' | 'percent' | 'density'", def: "'count'", desc: 'y 軸（v-model:normalize）' },
  { name: 'layout', type: "'overlay' | 'stack'", def: "'overlay'", desc: '多組資料疊加或堆疊（v-model:layout）' },
  { name: 'showDensity', type: 'boolean', def: 'false', desc: '核密度曲線（Silverman 頻寬，換算到同一個 y 軸）' },
  { name: 'showMean', type: 'boolean', def: 'false', desc: '每組的平均線' },
  { name: 'showStats', type: 'boolean', def: 'true', desc: '統計表（筆數、平均、標準差、中位數、最小、最大）' },
  { name: 'controls', type: 'boolean', def: 'true', desc: '顯示 y 軸與排法的切換按鈕' },
  { name: 'refLines', type: 'HistogramRefLine[]', def: '[]', desc: '{ value, label?, color? } 參考線（規格、目標）' },
  { name: 'hiddenSeries', type: 'string[]', def: '[]', desc: '隱藏的組（依名稱；v-model:hidden-series）；點圖例切換，至少留一組' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過或鍵盤選到一欄時顯示 tooltip（tooltip 插槽不受影響）' },
  { name: 'xLabel / unit', type: 'string', def: "''", desc: 'x 軸名稱與單位' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '300', desc: '圖的高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const events = [
  { name: 'update:normalize', params: '(mode)', desc: '切換 y 軸' },
  { name: 'update:layout', params: '(layout)', desc: '切換排法' },
  { name: 'update:hiddenSeries', params: '(names: string[])', desc: '點圖例隱藏或顯示某組' },
  { name: 'bin-click', params: '(bin: HistogramBinEvent)', desc: '點一欄或鍵盤 Enter：{ index, x0, x1, series: [{ name, color, count, share }] }（只含顯示中的組）' },
  { name: 'bin-hover', params: '(bin: HistogramBinEvent | null)', desc: '滑過或鍵盤移到一欄；離開時為 null' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const methods = [
  { name: 'bins()', type: '() => HistogramResult', desc: '分組結果：bins（x0、x1、各組筆數）、組寬、各組有效筆數、範圍外筆數' },
  { name: 'stats()', type: '() => (HistogramStats | null)[]', desc: '每組的統計（含四分位數）' },
  { name: 'hiddenSeries()', type: '() => string[]', desc: '目前隱藏的組名' },
]
const slots = [
  { name: 'tooltip', params: '{ tooltipData: HistogramBinEvent | null, tooltipVisible: boolean }', desc: '自訂 tooltip；不放時用內建的' },
]
const fns = [
  { name: 'histogramBins(series, options?)', type: '→ HistogramResult', def: '—', desc: 'options：method、width、count、range、maxBins（預設 200）' },
  { name: 'rawBinWidth(values, method?)', type: '→ number', def: '—', desc: '依規則算出的原始組寬' },
  { name: 'niceBinWidth(w)', type: '→ number', def: '—', desc: '取成 1、2、2.5、5 × 10ⁿ' },
  { name: 'binHeight(count, total, width, mode)', type: '→ number', def: '—', desc: '筆數、百分比或密度' },
  { name: 'densityCurve(values, width, mode, points?)', type: '→ { x, y }[]', def: '—', desc: '換算到直方圖 y 軸的核密度曲線' },
  { name: 'histogramStats(series)', type: '→ (HistogramStats | null)[]', def: '—', desc: '每組的統計' },
]
</script>
