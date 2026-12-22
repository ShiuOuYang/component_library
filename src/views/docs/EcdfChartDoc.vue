<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">EcdfChart 累積分布圖</h1>
        <p class="text-lg text-content-secondary">
          經驗累積分布（ECDF）：橫軸是量測值，縱軸是「小於等於這個值的比例」，每組畫成一條階梯線。不用分箱、也不用假設分配，
          樣本少或多組比較時比直方圖清楚：線越往右代表數值越大，兩條線之間的水平距離就是同一個百分位的差。
          兩組時標題列寫出 Kolmogorov–Smirnov 檢定（D 是兩線最大垂直距離），淺色帶是 DKW 信賴帶。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="suppliers" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">三家供應商的拉伸強度</h2>
        <p class="text-sm text-content-secondary mb-4">
          虛線是規格下限 410 MPa，標題列寫出各組低於下限的比例。<strong>點圖例</strong>強調一家（<code>v-model:selected</code>），
          這時 KS 檢定改成「這一家對其他家」；<strong>點圖面</strong>在那個值放一條探針（<code>v-model:probe</code>），標題列寫出各組在探針左側的比例。
          Tab 進圖後 ← → 逐值移動、↑ ↓ 換強調的組、Enter 放探針、Esc 依序關閉提示、取消選段、清探針、清強調。
          右上角切換<strong>分位數</strong>（<code>quantile-selectable</code>）：P5 是「95% 的料都高於這個值」，訂保證強度時比平均實用。
          <strong>在圖上左右拖曳</strong>（<code>range-selectable</code>，鍵盤用 Shift + ← →）選一段範圍，看各家有多少比例落在裡面。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 440px">
          <EcdfChart
            v-model:selected="focus"
            v-model:probe="probe"
            v-model:quantile="quantile"
            v-model:range="range"
            quantile-selectable
            :quantiles="[0.05, 0.5, 0.95]"
            range-selectable
            :data="tensile"
            value-field="mpa"
            group-field="supplier"
            :groups="['甲', '乙', '丙']"
            :spec-limits="{ lsl: 410 }"
            title="拉伸強度"
            unit="MPa"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          強調：<strong class="text-content-primary">{{ focus ?? '（無）' }}</strong>
          <span class="ml-3">探針：<strong class="text-content-primary">{{ probe === null ? '（無）' : `${probe.toFixed(1)} MPa` }}</strong></span>
        </p>
        <ChptCodeBlock class="mt-4" :code="sCode" />
      </section>

      <section id="single" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">單組：交期天數與信賴帶</h2>
          <p class="text-sm text-content-secondary mb-4">
            只有一組時直接讀百分位：縱軸 0.9 對到的橫軸值就是 90% 訂單的交期。信賴帶的寬度只跟樣本數有關，可切換信賴水準看看。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <ChptButton size="sm" :class="band ? '' : 'is-outline'" @click="band = !band">信賴帶</ChptButton>
            <span class="text-content-secondary ml-2">信賴水準：</span>
            <ChptButton v-for="c in [0.9, 0.95, 0.99]" :key="c" size="sm" :class="conf === c ? '' : 'is-outline'" @click="conf = c">{{ c * 100 }}%</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 320px">
            <EcdfChart
              :data="leadTimes"
              value-field="days"
              :show-band="band"
              :confidence="conf"
              title="訂單交期"
              unit="天"
              :value-format="(v) => v.toFixed(1)"
              :auto-resize="true"
              @value-hover="(v) => (hoverLog = v === null ? hoverLog : `${v.toFixed(1)} 天`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">滑到：{{ hoverLog || '（無）' }}</p>
          <ChptCodeBlock class="mt-4" :code="lCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="EcdfChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="EcdfChart" title="Events" :rows="events" />
          <ApiTable of="EcdfChart" title="Slots" :rows="slots" />
          <ApiTable of="EcdfChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>比較幾組數值的整體分布、讀百分位、看超出規格的比例。想看分布形狀（雙峰、偏態）用 HistogramChart 或 RidgelineChart；
            判斷是否符合常態用 ProbabilityPlot；只想比較中位數與四分位用 BoxPlotChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, EcdfChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const gauss = (i, k) => Array.from({ length: 12 }, (_, j) => rand(i, k * 13 + j)).reduce((s, v) => s + v, 0) - 6

const spec = { 甲: [432, 9], 乙: [425, 13], 丙: [441, 7] }
const tensile = ['甲', '乙', '丙'].flatMap((supplier, si) =>
  Array.from({ length: 30 + si * 6 }, (_, i) => ({ supplier, mpa: +(spec[supplier][0] + gauss(i, si + 1) * spec[supplier][1]).toFixed(1) })),
)
const focus = ref(null)
const probe = ref(null)
const quantile = ref(0.05)
const range = ref([420, 440])
const sCode = `<EcdfChart
  v-model:selected="focus"             // 強調的組
  v-model:probe="probe"                // 探針位置
  v-model:quantile="quantile"          // 0.05：各組的 P5
  quantile-selectable :quantiles="[0.05, 0.5, 0.95]"
  v-model:range="range" range-selectable    // [420, 440]：落在裡面的比例
  :data="[{ supplier: '甲', mpa: 431.2 }, …]"
  value-field="mpa"
  group-field="supplier"
  :groups="['甲', '乙', '丙']"          // 組的順序
  :spec-limits="{ lsl: 410 }"
  unit="MPa"
/>`

// 交期：右偏（少數訂單拖很久）
const leadTimes = Array.from({ length: 60 }, (_, i) => ({ order: `O${i + 1}`, days: +(3 + -Math.log(1 - rand(i, 9) * 0.98) * 2.6).toFixed(1) }))
const band = ref(true)
const conf = ref(0.95)
const hoverLog = ref('')
const lCode = `<EcdfChart
  :data="[{ order: 'O1', days: 4.2 }, …]"
  value-field="days"
  :show-band="true"                    // DKW 信賴帶
  :confidence="0.95"
  @value-hover="(v) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一個量測值；不是數字的列略過' },
  { name: 'valueField', type: 'string', def: "'value'", desc: '數值欄位' },
  { name: 'groupField', type: 'string', def: "''", desc: '分組欄位；空字串時全部一組' },
  { name: 'groups', type: 'string[]', def: '[]', desc: '組的順序；沒列到的依出現順序接在後面' },
  { name: 'showBand', type: 'boolean', def: 'true', desc: 'DKW 信賴帶（強調的組或唯一的組）' },
  { name: 'confidence', type: 'number', def: '0.95', desc: '信賴帶與 KS 檢定的信賴水準' },
  { name: 'specLimits', type: '{ lsl?, usl? } | null', def: 'null', desc: '規格界限；畫虛線並計算超出比例' },
  { name: 'probe', type: 'number | null', def: 'null', desc: '探針位置（v-model:probe）' },
  { name: 'quantile', type: 'number | null', def: 'null', desc: '分位數線（0～1，v-model:quantile）；列出各組的分位數與最大相差' },
  { name: 'quantileSelectable', type: 'boolean', def: 'false', desc: '標題列顯示分位數切換；再點一次取消' },
  { name: 'quantiles', type: 'number[]', def: '[0.5, 0.9, 0.95]', desc: '可切換的分位數' },
  { name: 'rangeSelectable', type: 'boolean', def: 'false', desc: '可拖曳選一段數值範圍，列出各組落在裡面的比例' },
  { name: 'range', type: '[number, number] | null', def: 'null', desc: '選取的數值範圍 [起, 迄]，含兩端（v-model:range）；需要 rangeSelectable' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '強調的組（v-model:selected）' },
  { name: 'xDomain', type: '[number, number] | null', def: 'null', desc: '橫軸範圍；預設依資料' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各組顏色；預設用主題色盤' },
  { name: 'width / height', type: 'number', def: '640 / 340', desc: '尺寸（高度不含標題列）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v) => string', def: 'null', desc: '數值顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'EcdfGroup', type: '{ key, values, n, rows }', def: '—', desc: 'values 由小到大排序' },
  { name: 'KsResult', type: '{ d, at, fa, fb, p }', def: '—', desc: 'd：最大垂直距離；at：發生位置；p：漸近 p 值' },
  { name: 'EcdfTooltip', type: '{ value, rows: { key, color, share, count, n }[] }', def: '—', desc: 'tooltip 插槽拿到的資料：游標位置與各組累積比例' },
]
const events = [
  { name: 'value-hover', params: '(value: number | null)', desc: '游標或鍵盤所在的值；離開時為 null' },
  { name: 'group-click', params: '(group: EcdfGroup)', desc: '點圖例' },
  { name: 'update:selected', params: '(key: string | null)', desc: '強調的組改變（v-model）' },
  { name: 'update:probe', params: '(value: number | null)', desc: '探針改變（v-model）' },
  { name: 'update:quantile', params: '(value: number | null)', desc: '分位數線改變（v-model）' },
  { name: 'update:range', params: '(range: [number, number] | null)', desc: '選取的範圍改變（v-model）；拖曳放開後才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: EcdfTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'groups()', type: '() => EcdfGroup[]', desc: '各組排序後的值' },
  { name: 'ks()', type: '() => KsResult | null', desc: 'KS 檢定（兩組，或強調組對其餘）；不適用時為 null' },
  { name: 'at(x)', type: '(x: number) => { key, share }[]', desc: '各組在 x 的累積比例' },
  { name: 'between(lo, hi)', type: '(lo: number, hi: number) => { key, share }[]', desc: '各組落在 lo～hi（含兩端）的比例' },
  { name: 'setQuantile(q) / setRange(range)', type: '(value) => void', desc: '指定分位數線／數值範圍；null 取消' },
]
const fns = [
  { name: 'ecdfGroups(data, options)', type: '→ EcdfGroup[]', def: '—', desc: 'options：valueField、groupField、groups' },
  { name: 'ecdfAt(sorted, x)', type: '→ number', def: '—', desc: '≤ x 的比例' },
  { name: 'ecdfBetween(sorted, lo, hi)', type: '→ number', def: '—', desc: '落在 lo～hi（含兩端）的比例' },
  { name: 'ecdfQuantile(sorted, p)', type: '→ number', def: '—', desc: '第 p 分位（反函數）' },
  { name: 'ksTwoSample(a, b)', type: '→ KsResult | null', def: '—', desc: '雙樣本 Kolmogorov–Smirnov 檢定' },
  { name: 'kolmogorovQ(lambda)', type: '→ number', def: '—', desc: 'Kolmogorov 分配的尾機率' },
  { name: 'dkwEpsilon(n, confidence?)', type: '→ number', def: '—', desc: '信賴帶半寬 √(ln(2/α) / 2n)' },
  { name: 'ecdfSteps(sorted)', type: '→ [number, number][]', def: '—', desc: '階梯線的轉折點' },
]
</script>
