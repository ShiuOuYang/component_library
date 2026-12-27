<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">ForestPlotChart 信賴區間圖</h1>
        <p class="text-lg text-content-secondary">
          每組一列：平均值（方塊）與信賴區間（橫線），跟目標比較。區間整段在目標之上或之下才算「顯著」不同，
          跨過目標表示目前的樣本還看不出差異 —— 比只比平均值更不容易把隨機波動當成問題。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="machines" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各機台的平均外徑</h2>
        <p class="text-sm text-content-secondary mb-4">
          目標 10.00 mm，綠色打底是可接受範圍（<code>band</code>）。<code>higher-is-better</code> 設為 <code>false</code>：
          區間整段高於目標的機台標紅、低於的標綠，跨過目標的維持灰色；方塊大小依樣本數（<code>n</code>）。
          <strong>滑過一列</strong>看平均、區間、半寬與跟目標的差；<strong>點一列選取</strong>（<code>v-model:selected</code>）。
          Tab 進圖後 ↑ ↓ 換列、Enter 選取、Esc 關閉。
          選取一台後（<code>show-comparison</code>），下方列出它與其他各台<strong>平均差的信賴區間</strong>，圖上只淡化沒有顯著差異的機台。
          CNC-01 與 CNC-04 都要跟 10.00 比，也常被拿來互比：兩個區間重不重疊不能直接當結論，要看平均差的區間含不含 0。
          點標題列的組數可只看那一類（<code>filterable</code>）；滑過「無顯著差異」的機台，提示框會估計約需多少樣本才看得出來（假設平均與標準差維持目前的值）。
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span class="text-content-secondary">排序：</span>
          <ChptButton v-for="s in sorts" :key="s.value" size="sm" :class="sort === s.value ? '' : 'is-outline'" @click="sort = s.value">{{ s.label }}</ChptButton>
        </div>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <ForestPlotChart
            v-model:selected="picked"
            v-model:status-filter="statusFilter"
            show-comparison
            filterable
            :data="machines"
            label-field="machine"
            :reference="10"
            reference-label="目標"
            :band="[9.95, 10.05]"
            :higher-is-better="false"
            :sort="sort"
            title="外徑"
            unit="mm"
            :value-format="(v) => v.toFixed(3)"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong></p>
        <ChptCodeBlock class="mt-4" :code="mCode" />
      </section>

      <section id="samples" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">由原始樣本計算：各班的 Cycle Time</h2>
          <p class="text-sm text-content-secondary mb-4">
            給 <code>samples-field</code>（每組一個數字陣列），元件用 t 分配算平均與信賴區間；
            切換信賴水準看區間寬度怎麼變。沒有給 <code>higher-is-better</code> 時，顯著的組用主色、不顯著的用灰色。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">信賴水準：</span>
            <ChptButton v-for="c in [0.9, 0.95, 0.99]" :key="c" size="sm" :class="confidence === c ? '' : 'is-outline'" @click="confidence = c">{{ c * 100 }}%</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <ForestPlotChart
              :data="shifts"
              label-field="shift"
              samples-field="times"
              :confidence="confidence"
              :reference="42"
              reference-label="標準工時"
              title="Cycle Time"
              unit="秒"
              :auto-resize="true"
              @row-hover="(r) => (hoverLog = r ? `${r.key}：n = ${r.n}，平均 ${r.mean.toFixed(1)} 秒` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到一列）' }}</p>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="ForestPlotChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="ForestPlotChart" title="Events" :rows="events" />
          <ApiTable of="ForestPlotChart" title="Slots" :rows="slots" />
          <ApiTable of="ForestPlotChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>比較多組的平均值、而且要知道差異是不是只是抽樣誤差時。看各組的完整分布用 BoxPlotChart；只看一組的製程能力用 CapabilitySummaryChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ForestPlotChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const machines = [
  { machine: 'CNC-01', mean: 10.004, lower: 9.991, upper: 10.017, n: 30 },
  { machine: 'CNC-02', mean: 10.031, lower: 10.019, upper: 10.043, n: 45 },
  { machine: 'CNC-03', mean: 9.982, lower: 9.961, upper: 10.003, n: 12 },
  { machine: 'CNC-04', mean: 9.972, lower: 9.963, upper: 9.981, n: 60 },
  { machine: 'CNC-05', mean: 10.012, lower: 9.996, upper: 10.028, n: 25 },
  { machine: 'CNC-06', mean: 10.058, lower: 10.041, upper: 10.075, n: 20 },
]
const sorts = [
  { value: 'none', label: '原順序' },
  { value: 'mean', label: '平均' },
  { value: 'width', label: '區間寬度' },
  { value: 'status', label: '顯著與否' },
]
const sort = ref('none')
const picked = ref('CNC-01')
const statusFilter = ref([])
const mCode = `<ForestPlotChart
  v-model:selected="picked" show-comparison      // 選一組後與其他組比較平均差
  v-model:status-filter="status" filterable      // ['above', 'below', 'overlap']；空陣列為全部
  :data="[{ machine: 'CNC-01', mean: 10.004, lower: 9.991, upper: 10.017, n: 30 }, …]"
  label-field="machine"
  :reference="10" reference-label="目標"
  :band="[9.95, 10.05]"              // 可接受範圍
  :higher-is-better="false"          // 越低越好：高於目標的標紅
  sort="status"                      // none / mean / width / status
  unit="mm"
/>`

// 以固定的偽隨機產生樣本，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const shiftDefs = [
  { shift: '早班', base: 41.2, spread: 3, n: 40 },
  { shift: '中班', base: 42.4, spread: 4, n: 25 },
  { shift: '晚班', base: 44.1, spread: 5, n: 18 },
  { shift: '假日班', base: 42.8, spread: 6, n: 8 },
]
const shifts = shiftDefs.map((d, k) => ({ shift: d.shift, times: Array.from({ length: d.n }, (_, i) => +(d.base + (rand(i, k + 1) - 0.5) * d.spread * 2).toFixed(1)) }))
const confidence = ref(0.95)
const hoverLog = ref('')
const sCode = `<ForestPlotChart
  :data="[{ shift: '早班', times: [41.5, 40.8, …] }, …]"
  label-field="shift"
  samples-field="times"              // 每組的原始樣本
  :confidence="0.95"
  :reference="42" reference-label="標準工時" unit="秒"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每組一列；算不出區間的列略過' },
  { name: 'labelField / valueField / lowerField / upperField', type: 'string', def: "'label' / 'mean' / 'lower' / 'upper'", desc: '組名、平均、下限、上限欄位（上下限顛倒會自動對調）' },
  { name: 'samplesField', type: 'string', def: "''", desc: '每組原始樣本的欄位（數字陣列）；有給時平均與區間由樣本以 t 分配計算（至少 2 筆）' },
  { name: 'nField', type: 'string', def: "'n'", desc: '樣本數欄位（方塊大小依此；samplesField 時自動）' },
  { name: 'confidence', type: 'number', def: '0.95', desc: '信賴水準（0.5～0.9999）' },
  { name: 'reference / referenceLabel', type: 'number | null / string', def: "null / ''", desc: '目標值與名稱；有目標才判斷顯著高於 / 低於' },
  { name: 'band', type: '[number, number] | null', def: 'null', desc: '可接受範圍（打底）' },
  { name: 'higherIsBetter', type: 'boolean | null', def: 'null', desc: 'true：越高越好；false：越低越好；null：顯著的組都用主色' },
  { name: 'sort', type: "'none' | 'mean' | 'width' | 'status'", def: "'none'", desc: '排序：原順序、平均由大到小、區間由寬到窄、先顯著再依平均' },
  { name: 'domain', type: '[number, number] | null', def: 'null', desc: '數值軸範圍；不給時依資料' },
  { name: 'showValues', type: 'boolean', def: 'true', desc: '右側顯示「平均 [下限, 上限]」（寬度不夠時自動隱藏）' },
  { name: 'rowHeight', type: 'number', def: '28', desc: '每列高度（px）；沒給時在 ChptChartFrame 裡配合外框加高（最多兩倍）或縮一點' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的組（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'showComparison', type: 'boolean', def: 'false', desc: '選取一組後列出與其他各組平均差的信賴區間（Welch，未做多重比較校正）' },
  { name: 'filterable', type: 'boolean', def: 'false', desc: '標題列的組數改成按鈕，可只看高於、低於或無顯著差異的組（需要 reference）' },
  { name: 'statusFilter', type: "('above' | 'below' | 'overlap')[]", def: '[]', desc: '目前的篩選（v-model:status-filter）；空陣列為全部，數值軸不隨篩選改變' },
  { name: 'width', type: 'number', def: '640', desc: '寬度' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat / labelFormat', type: '(v) => string', def: 'null', desc: '數值、組名的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'ForestRow', type: '{ index, key, mean, lower, upper, n, status, datum }', def: '—', desc: "status：'above'（整段高於目標）、'below'、'overlap'（跨過目標）、'none'（沒有目標）" },
]
const events = [
  { name: 'row-hover', params: '(row: ForestRow | null)', desc: '滑過或鍵盤移到的列；離開時為 null' },
  { name: 'row-click', params: '(row: ForestRow)', desc: '點一列或鍵盤 Enter（同時切換選取）' },
  { name: 'update:selected', params: '(label: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:statusFilter', params: '(status: ForestStatus[])', desc: '狀態篩選改變（v-model）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: ForestRow | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'rows()', type: '() => ForestRow[]', desc: '目前顯示的列（篩選後）' },
  { name: 'domain()', type: '() => [number, number]', desc: '數值軸範圍' },
  { name: 'comparison()', type: '() => ForestDiff[]', desc: '與選取的組比較：{ key, diff, lower, upper, significant }，依差異大小排序' },
  { name: 'setStatusFilter(status)', type: '(status: ForestStatus[]) => void', desc: '指定狀態篩選；空陣列清除' },
]
const fns = [
  { name: 'forestRows(data, options)', type: '→ ForestRow[]', def: '—', desc: '整理成列（options 同 props 的欄位、confidence、reference、sort）' },
  { name: 'sampleInterval(values, confidence?)', type: '→ { mean, lower, upper, n, sd } | null', def: '—', desc: '由樣本算平均與 t 信賴區間' },
  { name: 'tCritical(df, confidence?) / normalQuantile(p)', type: '→ number', def: '—', desc: '雙尾 t 臨界值；標準常態分配反函數' },
  { name: 'forestStatus(lower, upper, reference)', type: '→ ForestStatus', def: '—', desc: '跟目標比較' },
  { name: 'forestDomain(rows, extra?) / forestCounts(rows)', type: '→ [number, number] / Record<ForestStatus, number>', def: '—', desc: '數值軸範圍；各狀態的組數' },
  { name: 'forestDiff(row, base, confidence?)', type: '→ ForestDiff', def: '—', desc: '兩組平均差的信賴區間（Welch）；標準誤由區間半寬反推，樣本數未知時以常態分配處理' },
  { name: 'forestRequiredN(row, reference, confidence?)', type: '→ number | null', def: '—', desc: '假設平均與標準差不變，區間不再跨過目標所需的樣本數' },
]
</script>
