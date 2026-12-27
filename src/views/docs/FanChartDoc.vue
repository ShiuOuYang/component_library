<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">FanChart 分位數帶狀圖</h1>
        <p class="text-lg text-content-secondary">
          每期一組分布：中位數一條線，外面一層層的分位數帶（例如 P25–P75、P5–P95）。
          看得出製程分布隨時間變寬、變窄或偏移；疊上實際值，跑出預期範圍的期一眼看到。也適合畫預測的不確定範圍。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="weekly" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">每週的軸徑分布與抽檢值</h2>
        <p class="text-sm text-content-secondary mb-4">
          每週的 P5、P25、P50、P75、P95 已由 MES 算好（<code>band-fields</code>、<code>median-field</code>），深色帶是中間一半、淺色帶是 90%；
          黑點是每週一次的抽檢值（<code>actual-field</code>），跑出 P5–P95 的週標紅並在標題列計數。從第 9 週起分布明顯變寬 —— 刀具磨耗的徵兆。
          <strong>滑過圖</strong>看該週的各層範圍與抽檢值，<strong>點一週選取</strong>（<code>v-model:selected</code>）。
          Tab 進圖後 ← → 換週、n / p（或標題列 ‹ ›）跳到跑出範圍的週、Enter 選取、Esc 依序關閉提示、取消選段、清選取。
          <strong>在圖上左右拖曳</strong>選一段期間（<code>range-selectable</code>，鍵盤用 Shift + ← →）：這裡先選了 W09 之後，中位數只偏一點，帶子卻寬了一大截。
          <code>show-coverage</code> 列出抽檢值實際落在每一層的比例與理論值：P5–P95 應包住 90%，明顯少於這個數就會標「範圍太窄」。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 440px">
          <FanChart
            v-model:selected="picked"
            v-model:range="range"
            range-selectable
            show-coverage
            :data="weekly"
            x-field="week"
            :band-fields="[['p5', 'p95'], ['p25', 'p75']]"
            median-field="p50"
            actual-field="sample"
            :reference="25"
            reference-label="目標"
            title="軸徑"
            unit="mm"
            :value-format="(v) => v.toFixed(3)"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong></p>
        <ChptCodeBlock class="mt-4" :code="wCode" />
      </section>

      <section id="forecast" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">由樣本計算：良率與未來四週的預測範圍</h2>
          <p class="text-sm text-content-secondary mb-4">
            給 <code>samples-field</code>（每期一個數字陣列），元件自己算中位數與分位數；<code>bands</code> 可改成三層。
            過去的期是每日良率，未來的期是模擬出來的預測值 —— <code>forecast-start</code> 之後打底標成「預測」，帶子越往後越寬表示越不確定。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">分位數層：</span>
            <ChptButton v-for="b in bandSets" :key="b.label" size="sm" :class="bands === b.value ? '' : 'is-outline'" @click="bands = b.value">{{ b.label }}</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 340px">
            <FanChart
              :data="yieldWeeks"
              x-field="week"
              samples-field="yields"
              :bands="bands"
              forecast-start="W13"
              title="每週良率"
              unit="%"
              :auto-resize="true"
              @period-hover="(p) => (hoverLog = p ? `${p.key}：${p.n} 筆，中位數 ${p.median.toFixed(1)}%` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到圖上）' }}</p>
          <ChptCodeBlock class="mt-4" :code="fCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="FanChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="FanChart" title="Events" :rows="events" />
          <ApiTable of="FanChart" title="Slots" :rows="slots" />
          <ApiTable of="FanChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>每期有一整組數值、想看分布隨時間怎麼變時。每期只有一個值用 LineChart 或 ControlChart；要看每期的完整形狀用 RidgelineChart；比較不同組的分布用 BoxPlotChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, FanChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const wk = (i) => `W${String(i + 1).padStart(2, '0')}`

// 前 8 週穩定；第 9 週起刀具磨耗，分布變寬、略往上偏
const weekly = Array.from({ length: 14 }, (_, i) => {
  const wear = Math.max(0, i - 7)
  const mid = 25 + wear * 0.0012
  const s = 0.006 + wear * 0.0018
  const sample = +(mid + (rand(i, 3) - 0.5) * s * 3.6 + (i === 11 ? 0.012 : 0) - (i === 4 ? 0.022 : 0)).toFixed(4)
  return {
    week: wk(i),
    p5: +(mid - 1.645 * s).toFixed(4),
    p25: +(mid - 0.674 * s).toFixed(4),
    p50: +mid.toFixed(4),
    p75: +(mid + 0.674 * s).toFixed(4),
    p95: +(mid + 1.645 * s).toFixed(4),
    sample,
  }
})
const picked = ref(null)
const range = ref(['W09', 'W14'])
const wCode = `<FanChart
  v-model:selected="picked"
  v-model:range="range" range-selectable    // ['W09', 'W14']：與其他週比較
  show-coverage                      // 抽檢值落在每一層的比例與理論值
  :data="[{ week: 'W01', p5: 24.990, p25: 24.996, p50: 25, p75: 25.004, p95: 25.010, sample: 25.002 }, …]"
  x-field="week"
  :band-fields="[['p5', 'p95'], ['p25', 'p75']]"   // 每層 [下限, 上限]，由外到內
  median-field="p50"
  actual-field="sample"              // 跑出最外層的點標紅
  :reference="25" reference-label="目標"
  unit="mm"
/>`

// 過去 12 週每天的良率；後 4 週是模擬的預測值（越往後越分散）
const yieldWeeks = Array.from({ length: 16 }, (_, i) => {
  const future = i >= 12
  const n = future ? 200 : 7
  const spread = future ? 0.8 + (i - 11) * 0.6 : 0.9
  const center = 96.2 + Math.sin(i / 2.5) * 0.6 + (future ? 0.15 * (i - 11) : 0)
  return { week: wk(i), yields: Array.from({ length: n }, (_, j) => +Math.min(100, center + (rand(j, i + 31) + rand(j, i + 57) - 1) * spread * 2).toFixed(2)) }
})
const bandSets = [
  { label: 'P5–P95、P25–P75', value: [[5, 95], [25, 75]] },
  { label: 'P10–P90', value: [[10, 90]] },
  { label: '三層', value: [[5, 95], [15, 85], [30, 70]] },
]
const bands = ref(bandSets[0].value)
const hoverLog = ref('')
const fCode = `<FanChart
  :data="[{ week: 'W01', yields: [96.1, 95.8, …] }, …]"
  x-field="week"
  samples-field="yields"             // 每期的原始樣本
  :bands="[[5, 95], [25, 75]]"       // 百分位，預設這兩層
  forecast-start="W13"               // 之後的期標成預測
  unit="%"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每期一列；算不出中位數也沒有分位數的期略過' },
  { name: 'xField', type: 'string', def: "'period'", desc: '期別欄位' },
  { name: 'samplesField', type: 'string', def: "''", desc: '每期原始樣本的欄位（數字陣列）；有給時分位數由樣本算' },
  { name: 'bands', type: '[number, number][]', def: '[[5, 95], [25, 75]]', desc: '分位數層（百分位）；欄位模式下是 bandFields 的對應標籤' },
  { name: 'bandFields', type: '[string, string][]', def: '[]', desc: '已算好的分位數欄位：每層 [下限, 上限]，順序同 bands（上下限顛倒會自動對調）' },
  { name: 'medianField', type: 'string', def: "''", desc: '已算好的中位數欄位' },
  { name: 'actualField', type: 'string', def: "''", desc: '實際值欄位；跑出最外層帶的期標紅並計數' },
  { name: 'forecastStart', type: 'string | null', def: 'null', desc: '從這一期起打底標成預測' },
  { name: 'reference / referenceLabel', type: 'number | null / string', def: "null / ''", desc: '參考線（目標、規格）與名稱' },
  { name: 'domain', type: '[number, number] | null', def: 'null', desc: '數值軸範圍；不給時依資料' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的期（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'showCoverage', type: 'boolean', def: 'false', desc: '列出實際值落在每一層的比例與理論值，明顯不符時標出太窄或太寬（需要 actualField）' },
  { name: 'rangeSelectable', type: 'boolean', def: 'false', desc: '可拖曳選一段期間，與其他期比較中位數與最外層帶的寬度' },
  { name: 'range', type: '[string, string] | null', def: 'null', desc: '選取的一段 [起, 迄] 期別（v-model:range）；需要 rangeSelectable' },
  { name: 'width / height', type: 'number', def: '640 / 320', desc: '尺寸（高度不含標題列）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat / labelFormat', type: '(v) => string', def: 'null', desc: '數值、期別的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'FanPeriod', type: '{ index, key, median, bands, n, actual, datum }', def: '—', desc: 'bands 由外到內：{ p: [下, 上], lo, hi }[]；n 只有樣本模式才有' },
]
const events = [
  { name: 'period-hover', params: '(period: FanPeriod | null)', desc: '滑過或鍵盤移到的期；離開時為 null' },
  { name: 'period-click', params: '(period: FanPeriod)', desc: '點一期或鍵盤 Enter（同時切換選取）' },
  { name: 'update:selected', params: '(key: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:range', params: '(range: [string, string] | null)', desc: '選取的一段改變（v-model）；拖曳放開後才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: FanPeriod | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'periods()', type: '() => FanPeriod[]', desc: '整理後的每一期' },
  { name: 'outside()', type: "() => { period, side: 'above' | 'below' }[]", desc: '實際值跑出最外層帶的期' },
  { name: 'coverage()', type: '() => FanCoverage[]', desc: '每一層的覆蓋率：{ p, n, inside, share, expected, verdict }' },
  { name: 'setRange(range)', type: '(range: [string, string] | null) => void', desc: '指定一段期間；null 取消' },
  { name: 'rangeSummary()', type: '() => FanSpanSummary | null', desc: '選取的一段與其他期的比較：{ periods, median, restMedian, width, restWidth, outside }' },
  { name: 'jumpOutside(dir)', type: '(dir: 1 | -1) => void', desc: '跳到下一個（1）或上一個（−1）跑出範圍的期' },
]
const fns = [
  { name: 'fanPeriods(data, options)', type: '→ FanPeriod[]', def: '—', desc: '整理每一期（options 同 props 的欄位與 bands）' },
  { name: 'fanDomain(periods, extra?)', type: '→ [number, number]', def: '—', desc: '數值軸範圍（上下各留 5%）' },
  { name: 'fanOutside(periods) / widestFan(periods)', type: '→ { period, side }[] / FanPeriod | null', def: '—', desc: '跑出範圍的期；最外層最寬的期' },
  { name: 'fanCoverage(periods)', type: '→ FanCoverage[]', def: '—', desc: '實際值落在每一層的比例；用二項檢定（兩端各 2.5%）判斷 narrow / wide / ok' },
  { name: 'fanSpanSummary(periods, from, to)', type: '→ FanSpanSummary | null', def: '—', desc: '一段期間（索引，含頭尾）與其他期比較' },
  { name: 'nextFanOutside(periods, from, dir)', type: '→ number', def: '—', desc: '下一個跑出範圍的期別索引，到底後從另一端繼續；沒有時為 −1' },
  { name: 'DEFAULT_FAN_BANDS', type: '[[5, 95], [25, 75]]', def: '—', desc: '預設的分位數層' },
]
</script>
