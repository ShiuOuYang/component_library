<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">VariwideChart 寬度可變長條圖</h1>
        <p class="text-lg text-content-secondary">
          高度是比率（不良率、停機率、單位成本），寬度是量（產量、台數、工時），面積就是實際影響（不良數、停機時數、總成本）。
          只看比率會高估小量的項目、只看量又看不出效率；又高又寬的那條，才是最該先處理的。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各產品不良率 × 產量</h2>
        <p class="text-sm text-content-secondary mb-4">
          紅色虛線是目標（<code>reference</code>），超標的長條改用警示色，標題列顯示超標項目佔總產量多少；黑色點線是加權平均（<code>show-mean</code>）。
          右上角切換排序（<code>sortable</code>）。<strong>滑過</strong>看比率、產量、不良數與佔比，<strong>點一下選取</strong>（<code>v-model:selected</code>）。
          Tab 進圖後 ← → 逐條、Enter 選取、Esc 關閉。
          圖下方（<code>show-excess</code>）列出超標產品<strong>降到目標可減少多少不良數</strong>：不良率最高的 P-500 產量小，能減少的反而比 P-300 少。
          點選產品<strong>試算</strong>改善後的加權平均，圖上用虛線框保留原本的高度。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <VariwideChart
            v-model:selected="picked"
            v-model:sort="sort"
            v-model:improved="improved"
            sortable
            show-excess
            :data="products"
            category-field="product"
            value-field="rate"
            weight-field="output"
            :reference="1.2"
            reference-label="目標"
            show-mean
            title="不良率與產量"
            value-label="不良率"
            weight-label="產量"
            area-label="不良數"
            unit="%"
            weight-unit="件"
            :value-format="(v) => v.toFixed(2)"
            :area-format="(v) => Math.round(v / 100).toLocaleString()"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="downtime" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">各機種停機率 × 台數</h2>
          <p class="text-sm text-content-secondary mb-4">
            依面積排序（<code>sort="area-desc"</code>）就是依停機總時數排序；自訂顏色（<code>color</code>）與間隔（<code>gap</code>）。
            <code>bar-hover</code> 帶回滑到的長條（含寬度起訖、面積與佔比）。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <VariwideChart
              :data="fleet"
              category-field="model"
              value-field="downRate"
              weight-field="units"
              sort="area-desc"
              color="rgb(var(--t-content-tertiary))"
              :gap="4"
              :height="260"
              title="停機率"
              value-label="停機率"
              weight-label="台數"
              area-label="停機影響"
              unit="%"
              weight-unit="台"
              :auto-resize="true"
              @bar-hover="(b) => (hoverLog = b ? `${b.key}：停機率 ${b.value}%、${b.weight} 台，佔停機影響 ${Math.round(b.areaShare * 100)}%` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到一條）' }}</p>
          <ChptCodeBlock class="mt-4" :code="fCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="VariwideChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="VariwideChart" title="Events" :rows="events" />
          <ApiTable of="VariwideChart" title="Slots" :rows="slots" />
          <ApiTable of="VariwideChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>同時有「比率」與「量」、而且兩者相乘有意義時。只要看組成比例用 MarimekkoChart；只看單一數值用一般長條圖。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, VariwideChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const sort = ref('area-desc')
const improved = ref(['P-300'])
const products = [
  { product: 'P-100', rate: 0.85, output: 48000 },
  { product: 'P-200', rate: 2.4, output: 6200 },
  { product: 'P-300', rate: 1.45, output: 31000 },
  { product: 'P-400', rate: 0.62, output: 22000 },
  { product: 'P-500', rate: 3.1, output: 2800 },
  { product: 'P-600', rate: 1.18, output: 15500 },
  { product: 'P-700', rate: 1.9, output: 9800 },
]
const picked = ref(null)
const dCode = `<VariwideChart
  v-model:selected="picked"
  :data="[{ product: 'P-100', rate: 0.85, output: 48000 }, …]"
  category-field="product" value-field="rate" weight-field="output"
  v-model:sort="sort" sortable       // 'none' | 'value-desc' | 'value-asc' | 'weight-desc' | 'area-desc'
  :reference="1.2" reference-label="目標" show-mean
  show-excess v-model:improved="improved"   // ['P-300']：試算降到目標的產品
  value-label="不良率" weight-label="產量" area-label="不良數"
  unit="%" weight-unit="件"
  :area-format="(v) => Math.round(v / 100).toLocaleString()"   // 不良率 % × 產量 ÷ 100 ＝ 不良數
/>`

const fleet = [
  { model: '射出機 A', downRate: 4.2, units: 12 },
  { model: '射出機 B', downRate: 2.1, units: 28 },
  { model: '沖床', downRate: 6.8, units: 6 },
  { model: 'CNC 立式', downRate: 3.4, units: 20 },
  { model: 'CNC 臥式', downRate: 5.1, units: 8 },
]
const hoverLog = ref('')
const fCode = `<VariwideChart :data="fleet" category-field="model" value-field="downRate" weight-field="units"
  sort="area-desc" color="rgb(var(--t-content-tertiary))" :gap="4" @bar-hover="(b) => …" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每筆一條；數值不是數字或寬度不是正數的列略過' },
  { name: 'categoryField / valueField / weightField', type: 'string', def: "'category' / 'value' / 'weight'", desc: '類別、高度（比率）、寬度（量）欄位' },
  { name: 'sort', type: 'VariwideSort', def: "'none'", desc: "'value-desc' / 'value-asc' 依比率、'weight-desc' 依量、'area-desc' 依面積（v-model:sort）" },
  { name: 'sortable', type: 'boolean', def: 'false', desc: '標題列顯示排序切換（原順序、依比率、依量、依面積）' },
  { name: 'showExcess', type: 'boolean', def: 'false', desc: '圖下方列出超標項目降到目標可減少的面積，點選可試算（需要 reference）' },
  { name: 'improved', type: 'string[]', def: '[]', desc: '試算降到目標的類別（v-model:improved）；沒超標的不計' },
  { name: 'reference / referenceLabel', type: 'number | null / string', def: "null / ''", desc: '目標線；高於目標的長條改用警示色' },
  { name: 'showMean', type: 'boolean', def: 'false', desc: '畫加權平均線（Σ 比率 × 量 ÷ Σ 量）' },
  { name: 'showValues', type: 'boolean', def: 'true', desc: '長條上方寫數值（放得下時）' },
  { name: 'color / gap', type: 'string / number', def: '主色 / 2', desc: '未超標的長條顏色／長條間隔（px）' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的類別（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'width / height', type: 'number', def: '640 / 320', desc: '尺寸' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / categoryLabel', type: 'string', def: "''", desc: '標題／類別的名稱（資料表表頭）' },
  { name: 'valueLabel / weightLabel / areaLabel', type: 'string', def: "''", desc: '高度、寬度、面積的名稱（提示框、資料表）' },
  { name: 'unit / weightUnit', type: 'string', def: "''", desc: '高度與寬度的單位' },
  { name: 'valueFormat / weightFormat / areaFormat', type: '(v: number) => string', def: '千分位', desc: '高度、寬度、面積的格式' },
  { name: 'categoryFormat', type: '(category: string) => string', def: 'null', desc: '類別的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'VariwideBar', type: '{ index, key, value, weight, x0, x1, weightShare, area, areaShare, datum }', def: '—', desc: 'x0 / x1 是累計寬度佔比（0–1），area = value × weight' },
]
const events = [
  { name: 'bar-click', params: '(bar: VariwideBar)', desc: '點一條或鍵盤 Enter（同時切換選取）' },
  { name: 'bar-hover', params: '(bar: VariwideBar | null)', desc: '滑過或鍵盤移到的長條；離開時為 null' },
  { name: 'update:selected', params: '(category: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:sort', params: '(sort: VariwideSort)', desc: '切換排序（v-model）' },
  { name: 'update:improved', params: '(categories: string[])', desc: '試算的類別改變（v-model）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: VariwideBar | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'bars()', type: '() => VariwideBar[]', desc: '版面（含寬度起訖、面積與佔比）' },
  { name: 'weightedMean()', type: '() => number | null', desc: '加權平均' },
  { name: 'excess()', type: '() => VariwideExcess[]', desc: '超標項目 { bar, excess, share }，依可減少的面積由大到小（showExcess 時才有）' },
  { name: 'improvement()', type: '() => VariwideImprovement | null', desc: '目前試算的 { reduction, reductionShare, totalArea, weightedMean }；沒有勾選時為 null' },
  { name: 'setImproved(categories)', type: '(categories: string[]) => void', desc: '指定試算降到目標的類別' },
]
const fns = [
  { name: 'variwideLayout(data, options)', type: '→ { bars, totalWeight, totalArea, weightedMean }', def: '—', desc: '排序並算出寬度起訖與面積（options：categoryField、valueField、weightField、sort）' },
  { name: 'variwideDomain(bars, extra?)', type: '→ [number, number]', def: '—', desc: '數值軸範圍（含 0 與參考值）' },
  { name: 'largestArea(bars)', type: '→ VariwideBar | null', def: '—', desc: '面積最大（影響最大）的長條' },
  { name: 'variwideExcess(layout, reference)', type: '→ VariwideExcess[]', def: '—', desc: '超過參考值的長條與可減少的面積：(value − reference) × weight' },
  { name: 'variwideImprove(layout, reference, keys)', type: '→ VariwideImprovement', def: '—', desc: '試算指定的長條降到參考值後的總面積與加權平均（量不變）' },
]
</script>
