<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">TornadoChart 龍捲風圖</h1>
        <p class="text-lg text-content-secondary">
          單因子敏感度分析：每一列是一個輸入變數，把它單獨調到偏低、偏高（其他變數維持基準）時，結果落在哪裡。
          中間直線是基準結果，長條越長代表這個變數影響越大，依擺幅由大到小排成上寬下窄的「龍捲風」，一眼看出該優先管哪幾個變數。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="profit" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">新產品月利潤的敏感度</h2>
        <p class="text-sm text-content-secondary mb-4">
          基準月利潤 120 萬，各變數取合理的下限、上限（藍色是輸入偏低、橘色是輸入偏高；料件成本偏低時利潤反而上升，所以藍色在右邊）。虛線是損益兩平的目標 60 萬，紅點標出單獨變動就可能讓利潤掉到目標以下的變數——這裡是月銷量。
          <strong>滑過一列</strong>看輸入值與結果差，<strong>點一列</strong>選取（<code>v-model:selected</code>），其他列變淡。
          Tab 進圖後 ↑ ↓ 逐項、Enter 選取、Esc 依序關閉提示、清選取、清試算。
          單獨變動時只有月銷量會跌破 60 萬，但最下面一列（<code>show-combined</code>）把全部變數合併後，下緣到了 30 萬左右：實際上幾個變數常常同時偏離。
          <strong>點基準線左側或右側</strong>（<code>scenario-selectable</code>，鍵盤用 ← →）挑幾個變數試算，例如售價與銷量同時偏低。選取整列請點左邊的變數名稱。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <TornadoChart
            v-model:selected="picked"
            v-model:scenario="scenario"
            scenario-selectable
            show-combined
            :data="profit"
            :baseline="120"
            :target="60"
            low-input-field="lowIn"
            high-input-field="highIn"
            title="月利潤"
            unit="萬"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          選取：<strong class="text-content-primary">{{ picked === null ? '（無）' : profit[picked].name }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="pCode" />
      </section>

      <section id="yield" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">製程參數對良率：收合影響小的項目</h2>
          <p class="text-sm text-content-secondary mb-4">
            12 個製程參數各自在允收範圍的上下限時，預測良率是多少。<code>limit</code> 只顯示影響最大的前幾項，其餘收合成一個按鈕，按下展開。
            這裡偏高時良率反而下降的參數（例如溫度），偏高的長條會畫在基準左邊。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">顯示前：</span>
            <ChptButton v-for="n in [4, 6, 0]" :key="n" size="sm" :class="limit === n ? '' : 'is-outline'" @click="limit = n">{{ n === 0 ? '全部' : `${n} 項` }}</ChptButton>
            <span class="text-content-secondary ml-2">目標良率：</span>
            <ChptButton v-for="g in [null, 97, 97.5]" :key="String(g)" size="sm" :class="goal === g ? '' : 'is-outline'" @click="goal = g">{{ g === null ? '不設' : `${g}%` }}</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <TornadoChart
              :data="process"
              :baseline="98.1"
              :target="goal"
              :limit="limit"
              low-input-field="lowIn"
              high-input-field="highIn"
              low-label="參數下限"
              high-label="參數上限"
              title="預測良率"
              unit="%"
              :value-format="(v) => v.toFixed(2)"
              :auto-resize="true"
              @row-hover="(r) => (hoverLog = r ? `${r.label}：擺幅 ${r.swing.toFixed(2)}%` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到列上）' }}</p>
          <ChptCodeBlock class="mt-4" :code="yCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="TornadoChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="TornadoChart" title="Events" :rows="events" />
          <ApiTable of="TornadoChart" title="Slots" :rows="slots" />
          <ApiTable of="TornadoChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>一次只動一個變數的敏感度分析（成本、利潤、良率模型）。各變數已經是對某個基準的正負差，用 DivergingBarChart；
            要看變數之間的交互作用用 DoeEffectsChart；結果的機率分布用 FanChart 或 HistogramChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, TornadoChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const profit = [
  { name: '月銷量', low: 52, high: 168, lowIn: '3,200 台', highIn: '5,800 台' },
  { name: '售價', low: 78, high: 162, lowIn: 'NT$ 2,450', highIn: 'NT$ 2,750' },
  { name: '主要料件成本', low: 152, high: 91, lowIn: '−8%', highIn: '+8%' },
  { name: '製程良率', low: 96, high: 134, lowIn: '94%', highIn: '99%' },
  { name: '人工工時', low: 133, high: 104, lowIn: '−10%', highIn: '+10%' },
  { name: '匯率', low: 113, high: 126, lowIn: '31.5', highIn: '33.0' },
  { name: '運費', low: 124, high: 115, lowIn: '−15%', highIn: '+15%' },
]
const picked = ref(null)
const scenario = ref({ 1: 'low', 2: 'high' })
const pCode = `<TornadoChart
  v-model:selected="picked"            // 選取的資料列索引
  :data="[{ name: '售價', low: 78, high: 162, lowIn: 'NT$ 2,450', highIn: 'NT$ 2,750' }, …]"
  v-model:scenario="scenario" scenario-selectable   // { 1: 'low', 2: 'high' }：資料列索引 → 偏低或偏高
  show-combined                        // 全部變數同時變動的範圍
  :baseline="120"                      // 所有變數都在基準時的結果
  :target="60"                         // 損益兩平；null 時不畫
  low-input-field="lowIn"              // 偏低、偏高時的輸入值（顯示用）
  high-input-field="highIn"
  unit="萬"
/>`

const names = ['迴焊溫度', '錫膏厚度', '置件壓力', '輸送速度', '氮氣濃度', '鋼板張力', '刮刀角度', '印刷速度', '預熱斜率', '冷卻速率', '環境溼度', '吸嘴真空']
const effects = [-0.62, 0.48, 0.21, -0.18, 0.15, 0.11, -0.09, 0.07, 0.05, -0.04, -0.03, 0.02]
const process = names.map((name, i) => {
  const e = effects[i]
  return { name, low: +(98.1 - e).toFixed(2), high: +(98.1 + e - Math.abs(e) * 0.15).toFixed(2), lowIn: '下限', highIn: '上限' }
})
const limit = ref(6)
const goal = ref(97.5)
const hoverLog = ref('')
const yCode = `<TornadoChart
  :data="params"
  :baseline="98.1"
  :target="97.5"
  :limit="6"                           // 只顯示前 6 項，其餘收合
  :value-format="(v) => v.toFixed(2)"
  @row-hover="(row) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一個變數；偏低或偏高不是數字的列略過' },
  { name: 'baseline', type: 'number', def: '—', desc: '基準結果（所有變數都在基準值時）' },
  { name: 'labelField', type: 'string', def: "'name'", desc: '變數名稱欄位' },
  { name: 'lowField / highField', type: 'string', def: "'low' / 'high'", desc: '變數偏低、偏高時的結果' },
  { name: 'lowInputField / highInputField', type: 'string', def: "''", desc: '變數偏低、偏高時的輸入值（只用於顯示）' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標值（損益兩平、規格）；畫虛線並標出可能越過的變數' },
  { name: 'sort', type: "'swing' | 'none'", def: "'swing'", desc: '依擺幅由大到小，或維持資料順序' },
  { name: 'limit', type: 'number', def: '0', desc: '只顯示前幾項，其餘收合（0 為全部）；選取的項目一定顯示' },
  { name: 'lowLabel / highLabel', type: 'string', def: '語系', desc: '兩種輸入水準的名稱（圖例、提示）' },
  { name: 'selected', type: 'number | null', def: 'null', desc: '選取的資料列索引（v-model:selected）' },
  { name: 'showCombined', type: 'boolean', def: 'false', desc: '最下面加一列全部變數同時變動的均方根合併範圍（假設互相獨立），上方寫出極端範圍' },
  { name: 'scenarioSelectable', type: 'boolean', def: 'false', desc: '點基準線左右側，試算多個變數同時偏離的結果（各自的影響相加，不含交互作用）' },
  { name: 'scenario', type: "Record<number, 'low' | 'high'>", def: '{}', desc: '試算的內容：資料列索引 → 輸入偏低或偏高（v-model:scenario）' },
  { name: 'colors', type: '[string, string] | null', def: 'null', desc: '[偏低, 偏高] 的顏色；預設用主題色盤' },
  { name: 'width', type: 'number', def: '640', desc: '寬度；高度依列數決定' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器寬度／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／結果的單位' },
  { name: 'valueFormat', type: '(v) => string', def: 'null', desc: '結果的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  {
    name: 'TornadoRow',
    type: '{ index, label, low, high, lowInput, highInput, min, max, swing, share, crossesTarget, datum }',
    def: '—',
    desc: 'swing = |high − low|；share 是占全部擺幅的比例；crossesTarget：目標落在 min～max 之間',
  },
  { name: 'TornadoTooltip', type: '{ row: TornadoRow }', def: '—', desc: 'tooltip 插槽拿到的資料' },
]
const events = [
  { name: 'row-hover', params: '(row: TornadoRow | null)', desc: '滑過或鍵盤移到的列；離開時為 null' },
  { name: 'row-click', params: '(row: TornadoRow)', desc: '點擊或 Enter' },
  { name: 'update:selected', params: '(index: number | null)', desc: '選取改變（v-model）；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
  { name: 'update:scenario', params: "(scenario: Record<number, 'low' | 'high'>)", desc: '試算的內容改變（v-model）；資料更新後換了位置時送出新的位置，不在了的從清單拿掉' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: TornadoTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'rows()', type: '() => TornadoRow[]', desc: '依排序後的全部列' },
  { name: 'visibleRows()', type: '() => TornadoRow[]', desc: '目前畫出來的列（收合時只有前幾項）' },
  { name: 'combined()', type: '() => { rss: [number, number], worst: [number, number] }', desc: '全部變數同時變動的範圍' },
  { name: 'setScenario(scenario)', type: '(scenario: TornadoScenario) => void', desc: '指定試算的內容；{} 清除' },
  { name: 'scenarioResult()', type: '() => number | null', desc: '試算結果；沒有試算時為 null' },
]
const fns = [
  { name: 'tornadoRows(data, options)', type: '→ TornadoRow[]', def: '—', desc: 'options：labelField、lowField、highField、lowInputField、highInputField、target' },
  { name: 'sortTornado(rows, sort?)', type: '→ TornadoRow[]', def: '—', desc: "依擺幅由大到小（'swing'）或維持順序（'none'）" },
  { name: 'topShare(sorted, k)', type: '→ number', def: '—', desc: '前 k 項占全部擺幅的比例' },
  { name: 'tornadoDomain(rows, baseline, target?)', type: '→ [number, number]', def: '—', desc: '包含結果、基準與目標的範圍，兩邊各留 5%' },
  { name: 'tornadoCombined(rows, baseline)', type: '→ TornadoCombined', def: '—', desc: '均方根合併（rss）與全部偏到極端（worst）；往上、往下分開算' },
  { name: 'tornadoScenario(rows, baseline, scenario) / tornadoSideAt(row, baseline, left)', type: "→ number | null / 'low' | 'high' | null", def: '—', desc: '試算結果／基準線某一側對應哪一種輸入' },
]
</script>
