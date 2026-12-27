<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">DotPlotChart 點圖</h1>
        <p class="text-lg text-content-secondary">
          一列一個類別、每個系列一個點畫在同一條數值軸上，點之間連線表示差距：各線三班的不良率、各機台早中晚的 Cycle Time、
          各廠今年與去年的能耗。比並排長條省空間，系列多也不擠，哪一列差最多一眼看得出來。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="shifts" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各線三班不良率</h2>
        <p class="text-sm text-content-secondary mb-4">
          紅色虛線是目標（<code>reference</code>）。上方切換排序：<code>range-desc</code> 依差距（班別間落差最大的排最上面）、
          <code>series:晚班</code> 依某一班。<strong>點圖例</strong>隱藏 / 顯示班別，<strong>點一列選取</strong>（<code>v-model:selected</code>）。
          Tab 進圖後 ↑ ↓ 換線、← → 在點之間移動、Enter 選取、Esc 關閉。
          <strong>挑兩個班別比較</strong>（<code>comparable</code>、<code>v-model:compare</code>）：每列畫出從早班到晚班的箭頭、右側寫差值，
          <code>diff-desc</code> 依差值排序；不良率越低越好（<code>:higher-is-better="false"</code>），上升用紅色。
          <code>limit-side="upper"</code> 把超過目標的點加紅框，並在標題列統計各班有幾點。
        </p>
        <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="排序">
          <ChptButton v-for="s in sorts" :key="s.value" size="sm" :is-outline="sort !== s.value" @click="sort = s.value">{{ s.label }}</ChptButton>
        </div>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <DotPlotChart
            v-model:selected="picked"
            v-model:hidden-series="hiddenSeries"
            v-model:compare="compare"
            comparable
            :higher-is-better="false"
            limit-side="upper"
            :data="shiftRates"
            category-field="line"
            :sort="sort"
            :reference="1.5"
            reference-label="目標"
            title="不良率"
            category-label="產線"
            unit="%"
            :value-format="(v) => v.toFixed(2)"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong>；隱藏：{{ hiddenSeries.length ? hiddenSeries.join('、') : '（無）' }}
        </p>
        <ChptCodeBlock class="mt-4" :code="sCode" />
      </section>

      <section id="yoy" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">各廠能耗：今年 vs 去年</h2>
          <p class="text-sm text-content-secondary mb-4">
            用 <code>series</code> 指定欄位、名稱與顏色（去年用淡色、今年用主色）。只有兩個系列時效果和 DumbbellChart 類似；
            滑過時提示框列出各系列與差距，<code>dot-hover</code> 帶回滑到的點。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <DotPlotChart
              :data="plants"
              category-field="plant"
              :series="yoySeries"
              sort="max-desc"
              title="每千件耗電"
              unit="kWh"
              :row-height="32"
              :auto-resize="true"
              @dot-hover="(d) => (hoverLog = d ? `${d.category} ${d.label}：${d.value} kWh，差距 ${d.range} kWh` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到一個點）' }}</p>
          <ChptCodeBlock class="mt-4" :code="yCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="DotPlotChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="DotPlotChart" title="Events" :rows="events" />
          <ApiTable of="DotPlotChart" title="Slots" :rows="slots" />
          <ApiTable of="DotPlotChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>每個類別有 2～5 個系列、要比較它們的高低與落差時。系列是時間點且要看排名變化請用 SlopeChart 或 BumpChart；
            要看合計請用 StackedBarChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, DotPlotChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const sorts = [
  { value: 'none', label: '原順序' },
  { value: 'range-desc', label: '依差距' },
  { value: 'max-desc', label: '依最高' },
  { value: 'series:晚班', label: '依晚班' },
  { value: 'diff-desc', label: '依比較差值' },
]
const sort = ref('range-desc')
const compare = ref(['早班', '晚班'])
const shiftRates = [
  { line: 'SMT-1', 早班: 0.82, 中班: 1.05, 晚班: 1.62 },
  { line: 'SMT-2', 早班: 1.21, 中班: 1.18, 晚班: 1.34 },
  { line: 'SMT-3', 早班: 0.95, 中班: 1.44, 晚班: 2.31 },
  { line: 'DIP-1', 早班: 1.75, 中班: 1.66, 晚班: 1.92 },
  { line: 'DIP-2', 早班: 1.12, 中班: 0.98, 晚班: 1.08 },
  { line: '組裝-1', 早班: 0.61, 中班: 0.73, 晚班: 1.15 },
  { line: '組裝-2', 早班: 0.88, 中班: 0.79, 晚班: 0.95 },
]
const picked = ref(null)
const hiddenSeries = ref([])
const sCode = `<DotPlotChart
  v-model:selected="picked"          // 點一列選取
  v-model:hidden-series="hidden"     // 點圖例隱藏的系列
  v-model:compare="compare" comparable   // ['早班', '晚班']：每列寫出晚班 − 早班
  :higher-is-better="false"
  :data="[{ line: 'SMT-1', 早班: 0.82, 中班: 1.05, 晚班: 1.62 }, …]"
  category-field="line"
  sort="range-desc"                  // 'none' | 'range-desc' | 'max-desc' | 'min-asc' | 'series:晚班' | 'diff-desc' | 'diff-asc'
  :reference="1.5" reference-label="目標" limit-side="upper"   // 超過目標的點加紅框
  unit="%"
/>`

const plants = [
  { plant: '桃園一廠', last: 182, now: 164 },
  { plant: '桃園二廠', last: 205, now: 211 },
  { plant: '台中廠', last: 168, now: 149 },
  { plant: '台南廠', last: 241, now: 198 },
  { plant: '昆山廠', last: 156, now: 158 },
]
const yoySeries = [
  { key: 'last', label: '去年', color: 'rgb(var(--t-content-tertiary))' },
  { key: 'now', label: '今年' },
]
const hoverLog = ref('')
const yCode = `<DotPlotChart :data="plants" category-field="plant" sort="max-desc" unit="kWh"
  :series="[{ key: 'last', label: '去年', color: 'rgb(var(--t-content-tertiary))' }, { key: 'now', label: '今年' }]"
  @dot-hover="(d) => …" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '一列一個類別，系列是欄位；缺值的點不畫' },
  { name: 'categoryField', type: 'string', def: "'category'", desc: '類別欄位' },
  { name: 'series', type: 'DotSeries[]', def: '[]', desc: '{ key, label?, color? }；不給時取類別欄位以外的數值欄位' },
  { name: 'hiddenSeries', type: 'string[]', def: '[]', desc: '隱藏的系列 key（v-model:hidden-series）；至少留一個；沒綁時自己記著' },
  { name: 'sort', type: 'DotPlotSort', def: "'none'", desc: "'range-desc' 依差距、'max-desc' 依最高、'min-asc' 依最低、'diff-desc' / 'diff-asc' 依比較的差值（沒有 compare 時維持原順序）、'series:<key>' 依某系列由大到小；沒有值的排最後" },
  { name: 'reference / referenceLabel', type: 'number | null / string', def: "null / ''", desc: '參考線（目標、規格）與名稱' },
  { name: 'limitSide', type: "'upper' | 'lower' | null", def: 'null', desc: '參考線是上限或下限；超出的點加紅框，標題列統計各系列幾點（剛好等於不算）' },
  { name: 'compare', type: '[string, string] | null', def: 'null', desc: '比較的兩個系列 [起點, 終點]（v-model:compare）；任一個被隱藏時暫不比較' },
  { name: 'comparable', type: 'boolean', def: 'false', desc: '顯示選擇比較系列的選單' },
  { name: 'higherIsBetter', type: 'boolean | null', def: 'null', desc: '決定差值的顏色；null 不分好壞' },
  { name: 'domain', type: '[number, number] | null', def: 'null', desc: '數值軸範圍；不給時依資料與參考線' },
  { name: 'showRange', type: 'boolean', def: 'true', desc: '點之間畫線表示差距' },
  { name: 'rowHeight', type: 'number', def: '28', desc: '每列高度（px），圖的高度依列數決定；沒給時在 ChptChartFrame 裡配合外框加高（最多兩倍）或縮一點' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的類別（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'width', type: 'number', def: '640', desc: '寬度' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／數值單位' },
  { name: 'categoryLabel', type: 'string', def: "''", desc: '類別的名稱（資料表表頭）' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'categoryFormat', type: '(category: string) => string', def: 'null', desc: '類別的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'DotSeries', type: '{ key, label?, color? }', def: '—', desc: '系列欄位、名稱、顏色' },
  { name: 'DotPlotRow', type: '{ index, key, values, min, max, range, mean, datum }', def: '—', desc: 'values 只含可見且有數值的點，依數值由小到大' },
  { name: 'DotPlotDotEvent', type: '{ category, series, label, value, range, datum }', def: '—', desc: 'range 是該列的差距' },
]
const events = [
  { name: 'row-click', params: '(row: DotPlotRow)', desc: '點一列或鍵盤 Enter（同時切換選取）' },
  { name: 'dot-hover', params: '(dot: DotPlotDotEvent | null)', desc: '滑過或鍵盤移到的點；離開時為 null' },
  { name: 'update:selected', params: '(category: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:hiddenSeries', params: '(keys: string[])', desc: '點圖例隱藏 / 顯示系列（v-model）' },
  { name: 'update:compare', params: '(compare: [string, string] | null)', desc: '比較的系列改變（v-model）；只選了一邊時不發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: DotPlotDotEvent | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'rows()', type: '() => DotPlotRow[]', desc: '整理後的列（含最小、最大、差距）' },
  { name: 'domain()', type: '() => [number, number]', desc: '數值軸範圍' },
  { name: 'setCompare(compare)', type: '(compare: [string, string] | null) => void', desc: '比較兩個系列；null 取消' },
]
const fns = [
  { name: 'dotPlotRows(data, options?)', type: '→ DotPlotRow[]', def: '—', desc: '整理每列的點與差距並排序（options：categoryField、series、hidden、sort、compare）' },
  { name: 'dotDomain(rows, reference?)', type: '→ [number, number]', def: '—', desc: '數值軸範圍（含參考值，左右留 5%）' },
  { name: 'inferDotSeries(data, categoryField?) / widestRow(rows)', type: '→ DotSeries[] / DotPlotRow | null', def: '—', desc: '推測系列欄位／差距最大的列' },
  { name: 'dotDiff(row, compare) / dotDiffSummary(rows, compare)', type: '→ DotDiff | null / DotDiffSummary', def: '—', desc: '一列的 { from, to, diff }／上升、下降列數與平均差值' },
  { name: 'dotBeyond(rows, reference, side) / isDotBeyond(value, reference, side)', type: '→ { total, bySeries } / boolean', def: '—', desc: '超出參考線的點數（依系列分開）／單一數值是否超出' },
  { name: 'dotStep(rows, r, d, move)', type: '→ { r, d }', def: '—', desc: '鍵盤移動（換列時盡量停在同一個系列）' },
]
</script>
