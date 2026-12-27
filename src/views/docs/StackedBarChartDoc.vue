<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">StackedBarChart 堆疊長條圖</h1>
        <p class="text-lg text-content-secondary">
          一個類別一根長條、系列往上疊：每天各不良類別的件數、各線各班的產量、各月各成本項目。
          同一份資料可切換「堆疊」看合計與組成、「100%」看比例、「並排」比較各系列。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">每日不良組成</h2>
        <p class="text-sm text-content-secondary mb-4">
          資料一列一天，系列是不良類別（<code>series</code> 指定欄位、名稱與顏色）。右上角切換顯示方式（<code>mode-switchable</code>）；
          <strong>點圖例</strong>隱藏 / 顯示系列（<code>v-model:hidden-series</code>），滑過圖例強調該系列。
          滑過任一段整欄打底，提示框列出當天所有類別與合計；<strong>點一段選取</strong>（<code>v-model:selected</code>）。
          Tab 進圖後 ← → 換天、↑ ↓ 換類別、Enter 選取、Esc 關閉。
          中間的段起點高低不一，不好比較：選取一段後按<strong>移到最底層</strong>（<code>rebaseable</code>），那一類每天都從 0 開始。
          <strong>挑兩天比較</strong>（<code>comparable</code>、<code>v-model:compare</code>）：12/11 → 12/12 合計多了 9 件，拆開看是空焊多 9 件、短路反而少 5 件。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <StackedBarChart
            v-model:hidden-series="hiddenSeries"
            v-model:selected="picked"
            v-model:mode="mode"
            v-model:base-series="base"
            v-model:compare="compare"
            mode-switchable
            rebaseable
            comparable
            :data="daily"
            category-field="day"
            :series="defectSeries"
            title="每日不良件數"
            category-label="日期"
            unit="件"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          隱藏：{{ hiddenSeries.length ? hiddenSeries.map(nameOf).join('、') : '（無）' }}；
          已選：<strong class="text-content-primary">{{ picked ? `${picked.category} ${nameOf(picked.series)}` : '（無）' }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="dCode" />
      </section>

      <section id="shifts" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">各線各班產量（依合計排序）</h2>
          <p class="text-sm text-content-secondary mb-4">
            不給 <code>series</code> 時取類別欄位以外的數值欄位當系列。<code>sort="total-desc"</code> 依合計由大到小排；
            <code>segment-click</code> 帶回類別、系列、數值、占比與原始資料，可接著開明細。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <StackedBarChart
              :data="lines"
              category-field="line"
              sort="total-desc"
              title="本週產量"
              unit="pcs"
              :height="280"
              :auto-resize="true"
              @segment-click="(e) => (log = `${e.category} ${e.label}：${e.value} pcs，占該線 ${(e.share * 100).toFixed(1)}%`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ log || '（點一段）' }}</p>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="StackedBarChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="StackedBarChart" title="Events" :rows="events" />
          <ApiTable of="StackedBarChart" title="Slots" :rows="slots" />
          <ApiTable of="StackedBarChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>要同時看合計與組成時。系列超過 6～8 個時顏色難分辨，請把小的併成「其他」；
            只比較單一數值的排名請用 HorizontalBarChart；組成隨時間的連續變化請用 CumulativeFlowChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, StackedBarChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const mode = ref('stacked')
const base = ref(null)
const compare = ref(['12/11', '12/12'])
const defectSeries = [
  { key: 'void', label: '空焊' },
  { key: 'short', label: '短路' },
  { key: 'shift', label: '偏移' },
  { key: 'missing', label: '缺件' },
]
const daily = [
  { day: '12/9', void: 12, short: 5, shift: 8, missing: 2 },
  { day: '12/10', void: 15, short: 4, shift: 6, missing: 3 },
  { day: '12/11', void: 9, short: 11, shift: 7, missing: 1 },
  { day: '12/12', void: 18, short: 6, shift: 9, missing: 4 },
  { day: '12/13', void: 11, short: 3, shift: 12, missing: 2 },
  { day: '12/14', void: 7, short: 2, shift: 4, missing: 1 },
  { day: '12/15', void: 5, short: 2, shift: 3, missing: 0 },
]
const hiddenSeries = ref([])
const nameOf = (key) => defectSeries.find((s) => s.key === key)?.label ?? key
const picked = ref(null)
const dCode = `<StackedBarChart
  v-model:hidden-series="hidden"     // 點圖例隱藏的系列
  v-model:selected="picked"          // { category, series } | null
  :data="[{ day: '12/9', void: 12, short: 5, … }, …]"
  category-field="day"
  :series="[{ key: 'void', label: '空焊' }, …]"
  v-model:mode="mode" mode-switchable        // 'stacked' | 'percent' | 'grouped'
  v-model:base-series="base" rebaseable      // 'short'：短路排在最底層
  v-model:compare="compare" comparable       // ['12/11', '12/12']：各系列增減多少
  unit="件"
/>`

const lines = [
  { line: 'SMT-1', 早班: 4200, 中班: 3900, 晚班: 3100 },
  { line: 'SMT-2', 早班: 3800, 中班: 3600, 晚班: 3500 },
  { line: 'DIP-1', 早班: 2600, 中班: 2400, 晚班: 0 },
  { line: '組裝-1', 早班: 1900, 中班: 1800, 晚班: 1200 },
  { line: '包裝', 早班: 5100, 中班: 4800, 晚班: 2600 },
]
const log = ref('')
const sCode = `<StackedBarChart :data="lines" category-field="line" sort="total-desc" unit="pcs"
  @segment-click="({ category, label, value, share }) => …" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '一列一個類別，系列是欄位' },
  { name: 'categoryField', type: 'string', def: "'category'", desc: '類別欄位' },
  { name: 'series', type: 'StackedSeries[]', def: '[]', desc: '{ key, label?, color? }；不給時取類別欄位以外的數值欄位；顏色依順序取類別色' },
  { name: 'mode', type: "'stacked' | 'percent' | 'grouped'", def: "'stacked'", desc: '堆疊（負值往下疊）／每根疊滿 100%（只算正值）／並排（v-model:mode）' },
  { name: 'modeSwitchable', type: 'boolean', def: 'false', desc: '標題列顯示堆疊／比例／並排切換' },
  { name: 'baseSeries', type: 'string | null', def: 'null', desc: '排在最底層的系列 key（v-model:base-series）；圖例順序與顏色不變' },
  { name: 'rebaseable', type: 'boolean', def: 'false', desc: '選取一段後可把那個系列移到最底層（並排時不顯示）' },
  { name: 'compare', type: '[string, string] | null', def: 'null', desc: '比較的兩個類別 [起點, 終點]（v-model:compare）；列出各系列的增減，percent 時為占比變化' },
  { name: 'comparable', type: 'boolean', def: 'false', desc: '顯示選擇比較類別的選單' },
  { name: 'hiddenSeries', type: 'string[]', def: '[]', desc: '隱藏的系列 key（v-model:hidden-series）；至少留一個；沒綁時自己記著' },
  { name: 'sort', type: "'none' | 'total-desc'", def: "'none'", desc: '依合計由大到小排' },
  { name: 'showTotals', type: 'boolean', def: 'true', desc: 'stacked 模式在長條上方標合計（放不下時不標）' },
  { name: 'selected', type: 'StackedBarSelection | null', def: 'null', desc: '選取的一段 { category, series }（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'width / height', type: 'number', def: '640 / 320', desc: '寬高' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'categoryLabel / yLabel', type: 'string', def: "''", desc: '類別的名稱（資料表表頭）／數值軸名稱（左上角）' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'categoryFormat', type: '(category: string) => string', def: 'null', desc: '類別的顯示文字；類別太多時 x 軸隔幾個才標' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'StackedSeries', type: '{ key, label?, color? }', def: '—', desc: '系列欄位、名稱、顏色' },
  { name: 'StackedBarSegmentEvent', type: '{ category, series, label, value, share, total, datum }', def: '—', desc: 'share 是占該類別可見系列正值合計的比例；datum 是原始資料' },
  { name: 'StackedCategory', type: '{ index, key, total, segments, datum }', def: '—', desc: 'segments 只含可見系列，每段有 y0 / y1（percent 時為 0～1）' },
]
const events = [
  { name: 'segment-click', params: '(seg: StackedBarSegmentEvent)', desc: '點一段或鍵盤 Enter（同時切換選取）' },
  { name: 'segment-hover', params: '(seg: StackedBarSegmentEvent | null)', desc: '滑過或鍵盤移到的一段；離開時為 null' },
  { name: 'update:selected', params: '(sel: StackedBarSelection | null)', desc: '選取改變（v-model）' },
  { name: 'update:hiddenSeries', params: '(keys: string[])', desc: '點圖例隱藏 / 顯示系列（v-model）' },
  { name: 'update:mode', params: '(mode: StackedBarMode)', desc: '切換顯示方式（v-model）' },
  { name: 'update:baseSeries', params: '(series: string | null)', desc: '最底層的系列改變（v-model）' },
  { name: 'update:compare', params: '(compare: [string, string] | null)', desc: '比較的類別改變（v-model）；只選了一邊時不發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: StackedBarSegmentEvent | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'layout()', type: '() => StackedCategory[]', desc: '整理後的類別與每一段的起訖' },
  { name: 'domain()', type: '() => [number, number]', desc: '數值軸範圍' },
  { name: 'setMode(mode) / setBase(series) / setCompare(compare)', type: '(value) => void', desc: '切換顯示方式／指定最底層的系列／比較兩個類別；後兩者傳 null 取消' },
  { name: 'comparison()', type: '() => { total, items: StackedDiff[] } | null', desc: '比較的結果：每個系列的 { from, to, diff, shareDiff }' },
]
const fns = [
  { name: 'stackLayout(data, options?)', type: '→ StackedCategory[]', def: '—', desc: '依模式算每一段的起訖（options：categoryField、series、mode、hidden、sort、base）' },
  { name: 'stackDomain(categories, mode?)', type: '→ [number, number]', def: '—', desc: '數值軸範圍（一定含 0；percent 為 [0, 1]）' },
  { name: 'inferSeries(data, categoryField?) / seriesTotals(categories)', type: '→ StackedSeries[] / Map', def: '—', desc: '推測系列欄位／各系列合計' },
  { name: 'stackCompare(from, to, by?) / baseFirst(list, keyOf, base)', type: '→ { total, items } / T[]', def: '—', desc: '兩個類別之間各系列的變化／把一項移到最前面' },
  { name: 'stackStep(categories, c, s, move)', type: '→ { c, s }', def: '—', desc: '鍵盤移動（換類別時盡量停在同一個系列）' },
]
</script>
