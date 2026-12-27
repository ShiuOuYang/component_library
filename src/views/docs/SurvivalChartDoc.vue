<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">SurvivalChart 存活曲線</h1>
        <p class="text-lg text-content-secondary">
          Kaplan–Meier 存活曲線：每個零件或設備一筆，給「用了多久」和「是否已故障」，畫出撐過每個時間點的比例。
          還沒壞就被拆下、或觀察期結束時仍正常的（設限）也算進去，不會低估壽命。多組時附 log-rank 檢定，比較供應商、材料或製程的壽命差異。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="suppliers" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">三家供應商的軸承壽命</h2>
        <p class="text-sm text-content-secondary mb-4">
          每家 30 顆裝機追蹤到 3,000 小時；觀察期結束仍正常、或因換線提早拆下的是設限（曲線上的短直線）。
          淺色帶是 95% 信賴區間，虛線標出中位壽命，標題列是 log-rank 檢定結果。
          <strong>點圖例</strong>強調一家（<code>v-model:selected</code>），<strong>點圖面</strong>固定一條時間線比較各家在那個時間的存活比例（<code>v-model:probe-time</code>）。
          Tab 進圖後 ← → 逐個時間點、↑ ↓ 換組、Enter 固定時間線、Esc 依序關閉提示、清時間線、清選取。
          右上角切換<strong>壽命水準</strong>（<code>life-selectable</code>）：B10 是 10% 已故障的時間，訂更換週期時比中位壽命實用。
          圖下的<strong>觀察中數量</strong>（<code>show-at-risk</code>）越往右越少，剩不到幾顆時曲線一掉就是一大階，別太相信尾端。
          強調一家後（<code>show-comparison</code>）下方列出與另外兩家的平均壽命差與兩兩檢定。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 520px">
          <SurvivalChart
            v-model:selected="supplier"
            v-model:probe-time="probe"
            v-model:life-level="life"
            life-selectable
            show-at-risk
            show-comparison
            :data="bearings"
            time-field="hours"
            event-field="failed"
            group-field="supplier"
            :groups="['A 廠', 'B 廠', 'C 廠']"
            title="軸承壽命"
            time-label="運轉時數"
            time-unit="小時"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          強調：<strong class="text-content-primary">{{ supplier || '（無）' }}</strong>；時間線：<strong class="text-content-primary">{{ probe === null ? '（無）' : `${Math.round(probe)} 小時` }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="sCode" />
      </section>

      <section id="single" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">單一族群：模具的換模前次數</h2>
          <p class="text-sm text-content-secondary mb-4">
            不給 <code>group-field</code> 就整批算一條。事件欄位接受 <code>true</code> / <code>1</code> / <code>'failure'</code> 等寫法，其餘視為設限。
            信賴帶、設限記號、中位線都可以關掉；觀察期太短沒降到 50% 時，圖例顯示「未達 50%」。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <ChptButton size="sm" :class="showCi ? '' : 'is-outline'" @click="showCi = !showCi">信賴帶</ChptButton>
            <ChptButton size="sm" :class="showCensor ? '' : 'is-outline'" @click="showCensor = !showCensor">設限記號</ChptButton>
            <ChptButton size="sm" :class="showMedian ? '' : 'is-outline'" @click="showMedian = !showMedian">中位線</ChptButton>
            <span class="text-content-secondary ml-2">信賴水準：</span>
            <ChptButton v-for="c in [0.8, 0.9, 0.95]" :key="c" size="sm" :class="conf === c ? '' : 'is-outline'" @click="conf = c">{{ c * 100 }}%</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 320px">
            <SurvivalChart
              :data="molds"
              time-field="shots"
              event-field="status"
              :confidence="conf"
              :show-confidence="showCi"
              :show-censored="showCensor"
              :show-median="showMedian"
              title="模具壽命"
              time-label="成型次數（千模）"
              :time-format="(v) => `${(v / 1000).toLocaleString()}k`"
              :auto-resize="true"
              @time-hover="(t) => (hoverLog = t === null ? hoverLog : `游標在 ${Math.round(t).toLocaleString()} 模`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到圖上）' }}</p>
          <ChptCodeBlock class="mt-4" :code="mCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="SurvivalChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="SurvivalChart" title="Events" :rows="events" />
          <ApiTable of="SurvivalChart" title="Slots" :rows="slots" />
          <ApiTable of="SurvivalChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>資料是「多久後故障」而且有些還沒壞時。全部都壞了、只想看分布用 HistogramChart 或 BoxPlotChart；看故障率隨時間的趨勢用 TimeSeriesChart；看每台設備的運轉與停機時段用 GanttChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, SurvivalChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
// Weibull 壽命：scale × (−ln U)^(1/shape)
const weibull = (u, scale, shape) => scale * Math.pow(-Math.log(Math.max(1e-6, u)), 1 / shape)

const END = 3000
const plan = [
  { supplier: 'A 廠', scale: 1700, shape: 1.6, seed: 1 },
  { supplier: 'B 廠', scale: 2900, shape: 2.2, seed: 2 },
  { supplier: 'C 廠', scale: 2300, shape: 1.9, seed: 3 },
]
const bearings = plan.flatMap((p) =>
  Array.from({ length: 30 }, (_, i) => {
    const life = weibull(rand(i, p.seed * 11), p.scale, p.shape)
    // 約 1/8 因換線提早拆下
    const pulled = rand(i, p.seed * 17) < 0.12 ? 400 + rand(i, p.seed * 23) * 2200 : Infinity
    const hours = Math.round(Math.min(life, pulled, END))
    return { unit: `${p.supplier[0]}-${String(i + 1).padStart(2, '0')}`, supplier: p.supplier, hours, failed: life <= Math.min(pulled, END) }
  })
)
const supplier = ref('A 廠')
const life = ref(0.5)
const probe = ref(null)
const sCode = `<SurvivalChart
  v-model:selected="supplier"          // 強調的組
  v-model:probe-time="probe"           // 固定的時間線
  v-model:life-level="life" life-selectable   // 0.1 = B10：10% 已故障的時間
  show-at-risk show-comparison         // 觀察中數量；與其他組兩兩比較
  :data="[{ unit: 'A-01', supplier: 'A 廠', hours: 1840, failed: true }, …]"
  time-field="hours"
  event-field="failed"                 // false = 設限（還沒壞）
  group-field="supplier"
  time-unit="小時"
/>`

const molds = Array.from({ length: 24 }, (_, i) => {
  const life = weibull(rand(i, 41), 420000, 2.4)
  const shots = Math.round(Math.min(life, 380000) / 1000) * 1000
  return { mold: `M${i + 1}`, shots, status: life <= 380000 ? 'failure' : 'running' }
})
const showCi = ref(true)
const showCensor = ref(true)
const showMedian = ref(true)
const conf = ref(0.95)
const hoverLog = ref('')
const mCode = `<SurvivalChart
  :data="[{ mold: 'M1', shots: 312000, status: 'failure' }, { mold: 'M2', shots: 380000, status: 'running' }, …]"
  time-field="shots"
  event-field="status"                 // 'failure' 是故障，其餘設限
  :confidence="0.9"
  :show-censored="false"
  :time-format="(v) => \`\${v / 1000}k\`"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每筆一個個體；時間不是非負數字的略過' },
  { name: 'timeField', type: 'string', def: "'time'", desc: '觀察到的時間（故障時間或設限時間）' },
  { name: 'eventField', type: 'string', def: "'event'", desc: "是否故障：true / 1 / 'failure' / 'failed' / 'yes' 等為故障，其餘為設限" },
  { name: 'groupField', type: 'string', def: "''", desc: '分組欄位；空字串時全部一組' },
  { name: 'groups', type: 'string[]', def: '[]', desc: '組的順序；沒列到的依出現順序接在後面' },
  { name: 'confidence', type: 'number', def: '0.95', desc: '信賴水準（信賴帶與 log-rank 是否顯著）' },
  { name: 'showConfidence / showCensored / showMedian', type: 'boolean', def: 'true', desc: '信賴帶／設限記號／壽命水準虛線（預設中位壽命）' },
  { name: 'lifeLevel', type: 'number', def: '0.5', desc: '壽命水準：已故障的比例（v-model:life-level）；0.5 是中位壽命、0.1 是 B10' },
  { name: 'lifeSelectable / lifeLevels', type: 'boolean / number[]', def: 'false / [0.1, 0.25, 0.5]', desc: '標題列顯示壽命水準切換／可切換的水準' },
  { name: 'showAtRisk', type: 'boolean', def: 'false', desc: '圖下列出各時間刻度仍在觀察的數量（佔用圖的高度）' },
  { name: 'showComparison', type: 'boolean', def: 'false', desc: '強調一組後，列出與其他各組的平均壽命差與兩兩 log-rank 檢定（Holm 校正）' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '強調的組（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'probeTime', type: 'number | null', def: 'null', desc: '固定的時間線（v-model:probe-time）' },
  { name: 'timeDomain', type: '[number, number] | null', def: 'null', desc: '時間軸範圍；不給時 0 到最長的觀察時間' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各組顏色；預設用主題色盤' },
  { name: 'width / height', type: 'number', def: '640 / 320', desc: '尺寸（高度不含標題列）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title / timeLabel / timeUnit', type: 'string', def: "''", desc: '標題／時間軸名稱／時間單位' },
  { name: 'timeFormat / labelFormat', type: '(v) => string', def: 'null', desc: '時間、組名的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'SurvivalGroup', type: '{ key, records, steps, n, events, median }', def: '—', desc: 'median：存活比例第一次 ≤ 50% 的時間，沒降到時為 null' },
  { name: 'SurvivalStep', type: '{ time, atRisk, events, censored, survival, lower, upper }', def: '—', desc: '每個時間點一步；第一步是時間 0、存活 100%' },
  { name: 'SurvivalTooltip', type: '{ time, rows: { key, color, survival, lower, upper, atRisk }[] }', def: '—', desc: 'tooltip 插槽拿到的資料' },
]
const events = [
  { name: 'time-hover', params: '(time: number | null)', desc: '滑過或鍵盤移到的時間；離開時為 null' },
  { name: 'group-click', params: '(group: SurvivalGroup)', desc: '點圖例' },
  { name: 'update:selected', params: '(key: string | null)', desc: '強調的組改變（v-model）' },
  { name: 'update:probeTime', params: '(time: number | null)', desc: '時間線改變（v-model:probe-time）' },
  { name: 'update:lifeLevel', params: '(level: number)', desc: '壽命水準改變（v-model:life-level）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: SurvivalTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'groups()', type: '() => SurvivalGroup[]', desc: '各組的 Kaplan–Meier 結果' },
  { name: 'logRank()', type: '() => { chi2, df, p } | null', desc: 'log-rank 檢定；少於兩組時為 null' },
  { name: 'setLifeLevel(level)', type: '(level: number) => void', desc: '切換壽命水準' },
  { name: 'comparison()', type: '() => { tau, items } | null', desc: '強調的組與其他各組的比較；每項有 { key, diff, p }' },
]
const fns = [
  { name: 'kaplanMeier(records, confidence?)', type: '→ SurvivalStep[]', def: '—', desc: 'Greenwood 變異數加 log-log 轉換的信賴區間；同時間的設限算在故障之後' },
  { name: 'survivalGroups(data, options)', type: '→ SurvivalGroup[]', def: '—', desc: 'options：timeField、eventField、groupField、groups、confidence' },
  { name: 'survivalAt(steps, t) / survivalQuantile(steps, p)', type: '→ number | null', def: '—', desc: '時間 t 的存活比例／第一次降到 p 以下的時間' },
  { name: 'logRank(groups) / chiSquareP(stat, df)', type: '→ { chi2, df, p } | null / number', def: '—', desc: '多組 log-rank 檢定／卡方分配右尾機率' },
  { name: 'numberAtRisk(group, t) / restrictedMean(steps, tau)', type: '→ number', def: '—', desc: '時間 t 仍在觀察的數量／0 到 tau 之間曲線下的面積（限制平均壽命）' },
  { name: 'compareSurvival(groups, baseKey)', type: '→ { tau, items: SurvivalComparison[] } | null', def: '—', desc: '基準組與其他各組：平均壽命差與 Holm 校正後的 p 值' },
  { name: 'isEvent(value)', type: '→ boolean', def: '—', desc: '事件欄位的值轉成故障或設限' },
]
</script>
