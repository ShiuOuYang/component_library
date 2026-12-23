<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">BlandAltmanChart 一致性分析圖</h1>
        <p class="text-lg text-content-secondary">
          Bland–Altman 圖：同一批樣品用兩種方法各量一次（新舊量具、兩台設備、兩位檢驗員），橫軸是兩者平均、縱軸是差值。
          中間實線是偏差（平均差），上下虛線是一致性界限（偏差 ± 1.96 個標準差），淺色帶是它們的信賴區間。
          界限比可接受誤差窄，兩種方法才能互換；偏差的信賴區間不含 0 表示有系統性偏差，可以用校正抵銷。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="gauges" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">新舊卡尺比對</h2>
        <p class="text-sm text-content-secondary mb-4">
          40 個軸徑由兩位檢驗員分別用舊卡尺與新數位卡尺量測。灰色帶是規格允許的 ±0.03 mm，標題列寫出差值落在帶內的比例與界限外的點數。
          <strong>點圖例</strong>強調一位檢驗員，<strong>點一個點</strong>選取（<code>v-model:selected</code>）。
          Tab 進圖後 ← → 依平均逐點、n / p 跳到界限外的點、Enter 選取、x 排除或恢復、Esc 依序關閉提示、清選取、清強調。
          選取後可<strong>排除</strong>（<code>excludable</code>）抄錯或夾歪的樣品重新計算，圖下方對照排除前後的偏差與界限寬度；被排除的點改成虛線空心圓，仍留在圖上。
          下方列出<strong>兩位檢驗員各自的偏差與界限</strong>（<code>show-group-stats</code>）。右上角切換<strong>差值或百分比</strong>（<code>mode-switchable</code>）。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 580px">
          <BlandAltmanChart
            v-model:selected="picked"
            v-model:excluded="excluded"
            excludable
            show-group-stats
            v-model:mode="diffMode"
            mode-switchable
            :data="calipers"
            a-field="digital"
            b-field="vernier"
            label-field="part"
            group-field="inspector"
            a-label="數位卡尺"
            b-label="舊卡尺"
            :acceptable-limit="diffMode === 'percent' ? 0.12 : 0.03"
            title="軸徑量測一致性"
            unit="mm"
            :value-format="(v) => v.toFixed(3)"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          選取：<strong class="text-content-primary">{{ picked === null ? '（無）' : `${calipers[picked].part}（${calipers[picked].inspector}）` }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="gCode" />
      </section>

      <section id="percent" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">百分比差值：線上分析儀對實驗室</h2>
          <p class="text-sm text-content-secondary mb-4">
            濃度範圍大、誤差跟著濃度變大時，改用 <code>mode="percent"</code>：差值除以兩者平均。
            打開迴歸線可以看差值是否隨量測大小變化（比例偏差）；顯著時標題列會提醒，這時只看偏差和界限不夠。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <ChptButton size="sm" :class="mode === 'percent' ? '' : 'is-outline'" @click="mode = mode === 'percent' ? 'absolute' : 'percent'">百分比</ChptButton>
            <ChptButton size="sm" :class="showReg ? '' : 'is-outline'" @click="showReg = !showReg">迴歸線</ChptButton>
            <ChptButton size="sm" :class="showConf ? '' : 'is-outline'" @click="showConf = !showConf">信賴帶</ChptButton>
            <span class="text-content-secondary ml-2">信賴水準：</span>
            <ChptButton v-for="c in [0.9, 0.95, 0.99]" :key="c" size="sm" :class="conf === c ? '' : 'is-outline'" @click="conf = c">{{ c * 100 }}%</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 360px">
            <BlandAltmanChart
              :data="analyzer"
              a-field="online"
              b-field="lab"
              label-field="batch"
              a-label="線上"
              b-label="實驗室"
              :mode="mode"
              :confidence="conf"
              :show-confidence="showConf"
              :show-regression="showReg"
              title="銅濃度"
              unit="g/L"
              :auto-resize="true"
              @point-hover="(p) => (hoverLog = p ? `${p.label}：線上 ${p.a}、實驗室 ${p.b}` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到點上）' }}</p>
          <ChptCodeBlock class="mt-4" :code="pCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="BlandAltmanChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="BlandAltmanChart" title="Events" :rows="events" />
          <ApiTable of="BlandAltmanChart" title="Slots" :rows="slots" />
          <ApiTable of="BlandAltmanChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>判斷兩種量測方法能不能互換。看兩者相關程度用 ScatterChart（相關高不代表一致）；評估量測系統的重複性與再現性用 GageRRChart；
            看單一方法的量測值分布用 HistogramChart 或 ProbabilityPlot。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { BlandAltmanChart, ChptButton, ChptCodeBlock } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
// 近似常態：12 個均勻亂數相加減 6
const gauss = (i, k) => Array.from({ length: 12 }, (_, j) => rand(i, k * 13 + j)).reduce((s, v) => s + v, 0) - 6

const calipers = Array.from({ length: 40 }, (_, i) => {
  const truth = 24.9 + rand(i, 1) * 0.25
  const inspector = i % 2 ? '林' : '陳'
  // 數位卡尺比舊卡尺平均多 0.008 mm；陳讀數稍大
  const vernier = truth + gauss(i, 2) * 0.008 + (inspector === '陳' ? 0.003 : 0)
  let digital = truth + 0.008 + gauss(i, 3) * 0.006
  if (i === 17) digital += 0.045
  if (i === 31) digital -= 0.04
  return { part: `S${String(i + 1).padStart(2, '0')}`, inspector, digital: +digital.toFixed(3), vernier: +vernier.toFixed(3) }
})
const picked = ref(null)
const excluded = ref([])
const diffMode = ref('absolute')
const gCode = `<BlandAltmanChart
  v-model:selected="picked"            // 選取的資料列索引
  v-model:excluded="excluded" excludable    // 排除的資料列索引，重新計算
  show-group-stats                     // 各組分開計算
  v-model:mode="mode" mode-switchable  // 切換差值／百分比
  :data="[{ part: 'S01', inspector: '陳', digital: 25.012, vernier: 25.004 }, …]"
  a-field="digital"
  b-field="vernier"
  label-field="part"
  group-field="inspector"              // 依檢驗員上色，點圖例強調
  a-label="數位卡尺"
  b-label="舊卡尺"
  :acceptable-limit="mode === 'percent' ? 0.12 : 0.03"    // 可接受誤差，單位跟著 mode
  unit="mm"
/>`

const analyzer = Array.from({ length: 28 }, (_, i) => {
  const lab = 8 + rand(i, 5) * 42
  // 線上分析儀在高濃度時偏高（比例偏差）
  const online = lab * (1.01 + lab * 0.0009) + gauss(i, 6) * lab * 0.018
  return { batch: `B${i + 101}`, lab: +lab.toFixed(1), online: +online.toFixed(1) }
})
const mode = ref('percent')
const showReg = ref(true)
const showConf = ref(true)
const conf = ref(0.95)
const hoverLog = ref('')
const pCode = `<BlandAltmanChart
  :data="[{ batch: 'B101', online: 21.4, lab: 20.8 }, …]"
  a-field="online"
  b-field="lab"
  mode="percent"                       // 差值 ÷ 平均 × 100%
  :confidence="0.95"
  :show-regression="true"              // 差值對平均的迴歸線
  @point-hover="(p) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一個樣品；任一邊不是數字的列略過' },
  { name: 'aField / bField', type: 'string', def: "'a' / 'b'", desc: '兩種方法的量測值欄位；差值 = A − B' },
  { name: 'labelField', type: 'string', def: "''", desc: '樣品名稱欄位；沒有時用序號' },
  { name: 'groupField', type: 'string', def: "''", desc: '分組上色（檢驗員、班別）；有兩組以上時顯示圖例' },
  { name: 'aLabel / bLabel', type: 'string', def: "'A' / 'B'", desc: '兩種方法的名稱（軸標題、提示）' },
  { name: 'mode', type: "'absolute' | 'percent'", def: "'absolute'", desc: 'percent：差值除以兩者平均（平均為 0 的列略過）（v-model:mode）' },
  { name: 'modeSwitchable', type: 'boolean', def: 'false', desc: '標題列顯示差值／百分比切換；acceptableLimit 的單位跟著目前的方式，要自己換' },
  { name: 'excluded', type: 'number[]', def: '[]', desc: '不列入計算的資料列索引（v-model:excluded）；點仍留在圖上' },
  { name: 'excludable', type: 'boolean', def: 'false', desc: '可排除選取的樣品（按鈕或鍵盤 x）' },
  { name: 'showGroupStats', type: 'boolean', def: 'false', desc: '各組分開列出偏差與界限（需要 groupField，每組至少 2 個樣品）' },
  { name: 'confidence', type: 'number', def: '0.95', desc: '信賴水準：界限的倍數（0.95 → 1.96）與信賴區間' },
  { name: 'showConfidence', type: 'boolean', def: 'true', desc: '偏差與界限的信賴區間帶' },
  { name: 'showRegression', type: 'boolean', def: 'false', desc: '差值對平均的迴歸線' },
  { name: 'acceptableLimit', type: 'number | null', def: 'null', desc: '可接受誤差（±，與差值同單位）；畫出灰色帶並計算帶內比例' },
  { name: 'selected', type: 'number | null', def: 'null', desc: '選取的資料列索引（v-model:selected）' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各組顏色；預設用主題色盤' },
  { name: 'width / height', type: 'number', def: '640 / 360', desc: '尺寸（高度不含標題列）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v) => string', def: 'null', desc: '數值顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'BlandAltmanPoint', type: '{ index, label, a, b, mean, diff, datum }', def: '—', desc: 'index 是原始資料列索引；percent 模式下 diff 是百分比' },
  {
    name: 'BlandAltmanStats',
    type: '{ n, bias, sd, lower, upper, biasCI, lowerCI, upperCI, slope, intercept, proportional, biased }',
    def: '—',
    desc: 'proportional：迴歸斜率顯著不為 0；biased：偏差的信賴區間不含 0',
  },
  { name: 'BlandAltmanTooltip', type: "{ point, status: 'inside' | 'above' | 'below', group }", def: '—', desc: 'tooltip 插槽拿到的資料' },
]
const events = [
  { name: 'point-hover', params: '(point: BlandAltmanPoint | null)', desc: '滑過或鍵盤移到的點；離開時為 null' },
  { name: 'point-click', params: '(point: BlandAltmanPoint)', desc: '點擊或 Enter' },
  { name: 'group-click', params: '(group: string)', desc: '點圖例' },
  { name: 'update:selected', params: '(index: number | null)', desc: '選取改變（v-model）；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
  { name: 'update:mode', params: "(mode: 'absolute' | 'percent')", desc: '切換差值表示方式（v-model）' },
  { name: 'update:excluded', params: '(indexes: number[])', desc: '排除的樣品改變（v-model）；資料更新後換了位置時送出新的位置，不在了的從清單拿掉' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: BlandAltmanTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'points()', type: '() => BlandAltmanPoint[]', desc: '整理後的點' },
  { name: 'stats()', type: '() => BlandAltmanStats | null', desc: '偏差、界限與檢定（不含排除的樣品）；少於 2 點時為 null' },
  { name: 'setMode(mode) / setExcluded(indexes)', type: '(value) => void', desc: '切換差值表示方式／指定排除的樣品（空陣列全部恢復）' },
]
const fns = [
  { name: 'blandAltmanPoints(data, options)', type: '→ BlandAltmanPoint[]', def: '—', desc: 'options：aField、bField、labelField、mode' },
  { name: 'blandAltmanStats(points, confidence?)', type: '→ BlandAltmanStats | null', def: '—', desc: '界限的信賴區間用 SE = sd × √(3 / n) 近似' },
  { name: 'blandAltmanStatus(point, stats)', type: "→ 'inside' | 'above' | 'below'", def: '—', desc: '點在界限內、上方或下方' },
  { name: 'withinLimit(points, limit)', type: '→ number | null', def: '—', desc: '差值在 ±limit 內的比例' },
]
</script>
