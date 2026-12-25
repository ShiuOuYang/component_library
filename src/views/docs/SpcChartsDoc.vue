<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2">SPC 管制圖與製程能力</h1>
        <p class="text-lg text-content-secondary">
          <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">ControlChart</code> 自動計算管制界限並用 Nelson 規則找出異常點；
          <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">CapabilityHistogram</code> 畫出分布並算出 Cp、Cpk、Pp、Ppk。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入；型別
          <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">ControlChartAnalysis</code>、<code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">ControlChartPoint</code>、<code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">CapabilityResult</code> 等也從同一個入口取得。
        </p>
      </div>

      <section id="imr" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">I-MR 圖（個別值與移動全距）</h2>
        <p class="text-sm text-content-secondary mb-4">
          每筆量測一點，適合抽檢頻率低、無法分組的製程。σ̂ = MR̄ ÷ 1.128，界限 = 平均 ± 3σ̂。
          這裡用 <code>baseline-count="30"</code>：前 30 點建立界限，之後的點拿來監控 —— 第 36 點起製程往上偏，觸發規則 5、6；第 20 點是單點超出界限（規則 1）。
          異常點是紅色菱形加規則編號；滑過或聚焦圖表後用方向鍵查看每一點。
        </p>
        <div class="bg-surface-secondary rounded-xl p-4 border border-stroke-light">
          <div style="height: 440px">
            <ControlChart
              :data="imrData"
              value-field="thickness"
              label-field="time"
              title="銅厚（µm）"
              :baseline-count="30"
              :spec-limits="{ usl: 10.5, lsl: 9.5 }"
              :auto-resize="true"
              @analysis-change="(a) => (imrAnalysis = a)"
            />
          </div>
          <p v-if="imrAnalysis" class="mt-2 text-xs text-content-secondary" aria-live="polite">
            analysis-change：UCL {{ imrAnalysis.limits.ucl.toFixed(3) }}、CL {{ imrAnalysis.limits.cl.toFixed(3) }}、LCL {{ imrAnalysis.limits.lcl.toFixed(3) }}；
            異常點 {{ imrAnalysis.violations.map((v) => `#${v.index + 1}（規則 ${v.rules.join('、')}）`).join('、') || '無' }}
          </p>
        </div>
        <ChptCodeBlock class="mt-4" :code="imrCode" />
      </section>

      <section id="xbar" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">X̄-R 圖（子組平均與全距）</h2>
          <p class="text-sm text-content-secondary mb-4">
            每次抽 n 個（這裡 5 個）為一組。資料有 <code>subgroup</code> 欄位時同值的列為一組，沒有時依 <code>subgroup-size</code> 依序切。
            子組大於 10 請用 <code>type="xbar-s"</code>。<code>show-zones</code> 畫出 ±1σ、±2σ 區帶。
          </p>
          <div class="bg-surface-secondary rounded-xl p-4 border border-stroke-light">
            <div style="height: 420px">
              <ControlChart :data="xbarData" type="xbar-r" label-field="batch" title="錫膏厚度（µm）" :show-zones="true" :auto-resize="true" />
            </div>
          </div>
        </DocLazy>
      </section>

      <section id="p" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">p 圖（不良率）</h2>
          <p class="text-sm text-content-secondary mb-4">
            每批的不良數與檢驗數（<code>defects-field</code>、<code>size-field</code>）。每批數量不同時界限逐批計算（階梯狀），數量越多界限越窄。
            缺點數用 <code>type="u"</code>（每單位缺點數）。
          </p>
          <div class="bg-surface-secondary rounded-xl p-4 border border-stroke-light">
            <div style="height: 320px">
              <ControlChart :data="pData" type="p" label-field="lot" defects-field="ng" size-field="qty" title="AOI 不良率" :auto-resize="true" />
            </div>
          </div>
        </DocLazy>
      </section>

      <section id="explore" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">選取、縮放與異常點跳轉</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>selectable</code>：點一點選取（<code>v-model:selected</code>），上方工具列顯示它的數值與觸發的規則，‹ › 在異常點之間跳轉（鍵盤 n / p）。
            <code>zoomable</code>：在圖上<strong>左右拖曳</strong>放大一段（<code>v-model:range</code>），界限仍以全部資料計算；縮放中跳到範圍外的異常點，範圍會跟著平移。
            鍵盤：+ − 以目前這一點為中心縮放、0 還原，← → 走到看得到的範圍外時跟著平移，Home／End 是全部資料的第一點與最後一點；Esc 依序關提示框、清選取、還原縮放。
          </p>
          <div class="bg-surface-secondary rounded-xl p-4 border border-stroke-light">
            <div style="height: 440px">
              <ControlChart
                v-model:selected="ccSelected"
                v-model:range="ccRange"
                :data="imrData"
                value-field="thickness"
                label-field="time"
                title="銅厚（µm）"
                :baseline-count="30"
                :selectable="true"
                :zoomable="true"
                :auto-resize="true"
              />
            </div>
            <p class="mt-2 text-xs text-content-secondary" aria-live="polite">
              selected：{{ ccSelected === null ? 'null' : ccSelected }}；range：{{ ccRange ? `[${ccRange.join(', ')}]` : 'null' }}
            </p>
          </div>
          <ChptCodeBlock class="mt-4" :code="exploreCode" />
        </DocLazy>
      </section>

      <section id="rules" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">判異規則（Nelson）</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>rules</code> 指定要檢查哪幾條，預設 [1, 2, 3, 5, 6]。標出的是「讓規則成立的那一點」；副圖（MR／R／S）只檢查規則 1。
          </p>
          <ApiTable of="-" title="規則" :rows="ruleRows" />
        </DocLazy>
      </section>

      <section id="capability" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">製程能力（直方圖 + Cpk）</h2>
          <p class="text-sm text-content-secondary mb-4">
            Cp、Cpk 用組內標準差（<code>subgroup-size</code> 為 1 時用移動全距，資料要依生產順序排列），Pp、Ppk 用整體標準差。
            Cpk 依 <code>cpk-thresholds</code>（預設 1.0／1.33）顯示「不足／尚可／達標」。完全落在規格外的組是紅色。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-3 text-sm">
            <label for="cap-shift" class="text-content-secondary">平均偏移</label>
            <input id="cap-shift" v-model.number="shift" type="range" min="-0.15" max="0.15" step="0.01" class="w-48" />
            <span class="tabular-nums text-content-primary">{{ shift >= 0 ? '+' : '' }}{{ shift.toFixed(2) }}</span>
            <label class="ml-4 inline-flex items-center gap-1.5 text-content-secondary">
              <input v-model="showWithin" type="checkbox" /> 組內曲線
            </label>
            <label class="ml-4 inline-flex items-center gap-1.5 text-content-secondary">
              <input v-model="capDrag" type="checkbox" /> 可拖曳規格線
            </label>
          </div>
          <p class="mb-3 text-sm text-content-secondary">
            點一組看該組的筆數；<strong>Shift + 點</strong>（或 Shift + 方向鍵）延伸成連續範圍（<code>v-model:range</code>），統計面板會列出範圍內的筆數、平均和規格外筆數。
            勾選「可拖曳規格線」後拖曳 LSL／USL（或 Tab 到規格線用方向鍵），Cp、Cpk 會即時重算，放開時送出 <code>update:lsl</code>／<code>update:usl</code>。
          </p>
          <p class="mb-3 text-xs text-content-secondary tabular-nums">
            v-model:range = {{ capRange ? capRange.map((v) => v.toFixed(3)).join(' ～ ') : 'null' }}；LSL {{ capLsl }}、USL {{ capUsl }}
          </p>
          <div class="bg-surface-secondary rounded-xl p-4 border border-stroke-light">
            <div style="height: 340px">
              <CapabilityHistogram
                v-model:range="capRange"
                v-model:lsl="capLsl"
                v-model:usl="capUsl"
                :draggable-specs="capDrag"
                :data="capData"
                :target="10"
                title="銅厚（µm）"
                :show-within-curve="showWithin"
                :auto-resize="true"
              />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="capCode" />
        </DocLazy>
      </section>

      <section id="ewma" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">EWMA / CUSUM（小偏移管制圖）</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>EwmaCusumChart</code>：一般的個別值管制圖對 1.5σ 以下的偏移反應很慢；EWMA 與 CUSUM 會累積過去的資訊，0.5～1σ 的偏移也能在十幾點內發出訊號。
            上半部是 EWMA（λ 越小越能抓小偏移，但反應越慢）與隨點數展開的管制界限，下半部是表格式 CUSUM 的上下累積和與決策界限 ±H，
            發出訊號時往回估計<strong>偏移開始的位置與新平均</strong>。下面的資料從第 31 點起平均往上偏 1σ（+0.08 µm）：
            個別值都還在 ±3σ 之內，I-MR 圖看不出來。
            淡紅色區塊是估計的偏移區間（偏移開始 → 第一個 CUSUM 訊號）；上方的 ‹ › 或聚焦後按 N / P 可以在訊號點之間跳，
            點一下或按 Enter 會選取該點並在下方列出明細（v-model:selected），Esc 取消選取。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-3 text-sm text-content-secondary">
            <span>λ</span>
            <ChptSegmented v-model="ewLambda" size="sm" :options="[{ label: '0.05', value: 0.05 }, { label: '0.1', value: 0.1 }, { label: '0.2', value: 0.2 }, { label: '0.4', value: 0.4 }]" />
            <span>顯示</span>
            <ChptSegmented v-model="ewMode" size="sm" :options="[{ label: '兩者', value: 'both' }, { label: 'EWMA', value: 'ewma' }, { label: 'CUSUM', value: 'cusum' }]" />
            <ChptSwitch v-model="ewShift" size="sm" label="偏移區間" />
            <ChptButton size="xs" class="is-outline" @click="ewSelected = 29">選取第 30 點</ChptButton>
          </div>
          <div class="bg-surface-secondary rounded-xl p-4 border border-stroke-light">
            <EwmaCusumChart
              :data="ewData"
              value="thickness"
              label="sample"
              title="銅厚（µm）"
              unit="µm"
              :target="10"
              :sigma="0.08"
              :lambda="ewLambda"
              :mode="ewMode"
              :auto-resize="true"
              :show-shift-region="ewShift"
              v-model:selected="ewSelected"
              @point-click="(p) => (ewClicked = `樣本 ${p.label}：${p.value}`)"
            />
            <p class="mt-2 text-xs text-content-secondary">
              v-model:selected = {{ ewSelected ?? 'null' }}<template v-if="ewClicked">；point-click：{{ ewClicked }}</template>
            </p>
          </div>
          <ChptCodeBlock class="mt-4" :code="ewCode" />
          <p class="mt-3 text-sm text-content-secondary">
            <strong>注意：</strong>μ0 與 σ 不給時用資料本身估（平均、移動全距 ÷ 1.128）；資料裡已經有偏移時，平均會被拉過去、訊號變慢，
            監控時請用穩定期算好的 <code>target</code> 與 <code>sigma</code>。常用組合：λ = 0.2、L = 2.86～3；k = 0.5、h = 4～5（偵測 1σ 的偏移）。
          </p>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <h3 class="text-lg font-semibold text-content-primary mt-4">ControlChart</h3>
          <ApiTable of="ControlChart" title="Props" :rows="ccProps" />
          <ApiTable of="ControlChart" title="Events" :rows="ccEvents" />
          <ApiTable of="ControlChart" title="Slots 與方法" :rows="ccSlots" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">CapabilityHistogram</h3>
          <ApiTable of="CapabilityHistogram" title="Props" :rows="chProps" />
          <ApiTable of="CapabilityHistogram" title="Events" :rows="chEvents" />
          <ApiTable of="CapabilityHistogram" title="Slots 與方法" :rows="chSlots" />
          <h3 class="text-lg font-semibold text-content-primary mt-6">EwmaCusumChart</h3>
          <ApiTable of="EwmaCusumChart" title="Props" :rows="ewProps" />
          <ApiTable of="EwmaCusumChart" title="Events" :rows="ewEvents" />
          <ApiTable of="EwmaCusumChart" title="方法（ref）" :rows="ewMethods" />
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { computed, ref } from 'vue'
import { ChptButton, ChptCodeBlock, ChptSegmented, ChptSwitch, ControlChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'
import { lazyDemo } from './components/docLazy.js'

// 只在下方段落用到的元件：段落渲染時才下載
const CapabilityHistogram = lazyDemo(() => import('@/components/library/charts/CapabilityHistogram.vue'))
const EwmaCusumChart = lazyDemo(() => import('@/components/library/charts/EwmaCusumChart.vue'))

/** 可重現的常態亂數（Box–Muller） */
function normalGen(seed) {
  let s = seed >>> 0
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s + 0.5) / 4294967296
  }
  return (mu, sigma) => mu + sigma * Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand())
}

const pad = (n) => String(n).padStart(2, '0')

// I-MR：前 30 點穩定，第 20 點單點異常，第 36 點起往上偏
const g1 = normalGen(5)
const imrData = Array.from({ length: 50 }, (_, i) => {
  let v = g1(10, 0.08)
  if (i === 19) v = 10.42
  if (i >= 35) v += 0.13
  return { time: `${pad(8 + Math.floor(i / 6))}:${pad((i % 6) * 10)}`, thickness: +v.toFixed(3) }
})
const imrAnalysis = ref(null)

// X̄-R：25 組 × 5
const g2 = normalGen(17)
const xbarData = Array.from({ length: 125 }, (_, i) => ({
  batch: `B${pad(Math.floor(i / 5) + 1)}`,
  subgroup: Math.floor(i / 5) + 1,
  value: +g2(120 + (Math.floor(i / 5) === 17 ? 3.5 : 0), 2).toFixed(2),
}))

// p 圖：每批 150～250 片，第 14 批異常
const g3 = normalGen(29)
const pData = Array.from({ length: 25 }, (_, i) => {
  const qty = 150 + Math.round(Math.abs(g3(0, 1)) * 60)
  const rate = i === 13 ? 0.09 : 0.03
  return { lot: `L${pad(i + 1)}`, qty, ng: Math.max(0, Math.round(qty * rate + g3(0, 1.5))) }
})

// 製程能力：200 筆
const g4 = normalGen(41)
const capBase = Array.from({ length: 200 }, () => g4(10.02, 0.07))
const shift = ref(0)
const showWithin = ref(false)
const capRange = ref(null)
const capLsl = ref(9.75)
const capUsl = ref(10.25)
const capDrag = ref(true)
const capData = computed(() => capBase.map((v) => +(v + shift.value).toFixed(4)))

// EWMA / CUSUM：前 30 點穩定（μ = 10、σ = 0.08），第 31 點起往上偏 1σ
const g5 = normalGen(73)
const ewData = Array.from({ length: 60 }, (_, i) => ({ sample: i + 1, thickness: +g5(10 + (i >= 30 ? 0.08 : 0), 0.08).toFixed(3) }))
const ewLambda = ref(0.2)
const ewMode = ref('both')
const ewClicked = ref('')
const ewSelected = ref(null)
const ewShift = ref(true)
const ewCode = `<EwmaCusumChart
  :data="rows"            // 數字陣列，或 [{ sample: 1, thickness: 10.03 }, …]
  value="thickness"
  label="sample"
  :target="10"            // 穩定期的平均（不給時用資料平均）
  :sigma="0.08"           // 穩定期的 σ（不給時用移動全距估計）
  :lambda="0.2" :limit-width="3"   // EWMA：λ 與界限寬度 L
  :k="0.5" :h="5"         // CUSUM
  mode="both"             // 'both' | 'ewma' | 'cusum'
  v-model:selected="selected"   // 選取的樣本位置（從 0 起）；N / P 在訊號點之間跳
  @point-click="(p) => …" // { index, label, value, ewma, cusum }
/>

// 只要數字：ewma(values, { lambda, L, target, sigma })、cusum(values, { k, h, target, sigma })
// cusum(...).shift → { signalAt, onset, direction, newMean }`
const ewProps = [
  { name: 'data', type: '(number | Record<string, unknown>)[]', def: '—', desc: '數值陣列或資料列' },
  { name: 'value', type: 'string', def: "'value'", desc: '量測值欄位' },
  { name: 'label', type: 'string', def: '序號', desc: 'x 軸標籤欄位' },
  { name: 'mode', type: "'both' | 'ewma' | 'cusum'", def: "'both'", desc: '顯示哪些圖' },
  { name: 'lambda', type: 'number', def: '0.2', desc: 'EWMA 平滑係數 λ（0 < λ ≤ 1）' },
  { name: 'limitWidth', type: 'number', def: '3', desc: 'EWMA 管制界限寬度 L（σ 倍數）；λ = 0.2 時 2.86 約對應 ARL₀ 500' },
  { name: 'k', type: 'number', def: '0.5', desc: 'CUSUM 參考值（σ 倍數），通常取要偵測的偏移量的一半' },
  { name: 'h', type: 'number', def: '5', desc: 'CUSUM 決策界限（σ 倍數）' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標值 μ0；null 時用資料平均' },
  { name: 'sigma', type: 'number | null', def: 'null', desc: '製程標準差；null 時用 MR̄ ÷ 1.128' },
  { name: 'showData', type: 'boolean', def: 'true', desc: 'EWMA 圖上畫出原始量測值（淡）' },
  { name: 'width / height', type: 'number', def: '760 / 420', desc: '圖表尺寸；點很多時圖會加寬、在框裡左右捲動，一開始看最新的點，刻度固定在左邊' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器寬度調整' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題 / 單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: 'null', desc: '數值格式' },
  { name: 'emptyText', type: 'string', def: '「沒有資料」', desc: '沒有資料時的文字' },
  { name: 'selected', type: 'number | null', def: 'null', desc: 'v-model:selected：選取的樣本位置（從 0 起）；點擊或 Enter 切換，下方列出明細' },
  { name: 'showShiftRegion', type: 'boolean', def: 'true', desc: '標出估計的偏移區間（偏移開始點到第一個 CUSUM 訊號）' },
]
const ewEvents = [
  { name: 'point-click', params: '(point: EwmaCusumPointEvent)', desc: '點擊或 Enter：{ index, label, value, ewma, cusum }' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
  { name: 'update:selected', params: '(position: number | null)', desc: '選取的樣本改變；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
]
const ewMethods = [
  { name: 'ewma() / cusum()', type: '() => EwmaResult / CusumResult', desc: '計算結果（含界限、訊號與偏移估計）' },
  { name: 'signals()', type: '() => number[]', desc: '訊號點的位置（EWMA 或 CUSUM，由小到大）；工具函式 signalPositions(ewma, cusum) 相同' },
  { name: 'jumpSignal(dir)', type: '(dir?: 1 | -1) => void', desc: '跳到下一個／上一個訊號並選取；工具函式 nextSignal(signals, from, dir)' },
  { name: 'select(i)', type: '(i: number | null) => void', desc: '用程式選取第幾點；null 取消' },
]

const imrCode = `<ControlChart
  :data="rows"                 // [{ time: '08:00', thickness: 10.03 }, …]
  value-field="thickness"
  label-field="time"
  :baseline-count="30"         // 前 30 點建立界限
  :spec-limits="{ usl: 10.5, lsl: 9.5 }"
  @analysis-change="(a) => …"  // { limits, violations, sigma, … }
/>

// X̄-R：type="xbar-r"（資料有 subgroup 欄位，或用 :subgroup-size="5" 依序切）
// p 圖：type="p" defects-field="ng" size-field="qty"
// 已核定的界限：:limits="{ cl: 10, ucl: 10.3, lcl: 9.7 }"`

const capCode = `<CapabilityHistogram
  :data="values"          // 數字陣列或 [{ value }]
  :lsl="9.75" :usl="10.25" :target="10"
  :subgroup-size="1"      // 組內 σ：1 用移動全距，2～10 用全距
  @capability-change="(c) => …"  // { cp, cpk, pp, ppk, ppmObserved, … }
  v-model:range="range"   // [起, 迄]；點一組、Shift + 點延伸
  draggable-specs v-model:lsl="lsl" v-model:usl="usl"  // 拖曳規格線
/>`

const ruleRows = [
  { name: '1', type: '1 點超出管制界限（±3σ）', desc: '突發的特殊原因（換料、設備異常）' },
  { name: '2', type: '連續 9 點在中心線同一側', desc: '平均偏移' },
  { name: '3', type: '連續 6 點持續上升或下降', desc: '趨勢（刀具磨耗、藥水老化）' },
  { name: '4', type: '連續 14 點上下交錯', desc: '兩個來源輪流（雙機台、雙班）' },
  { name: '5', type: '連續 3 點中有 2 點在同一側的 2σ 之外', desc: '中等程度的偏移' },
  { name: '6', type: '連續 5 點中有 4 點在同一側的 1σ 之外', desc: '小幅偏移' },
  { name: '7', type: '連續 15 點都在 1σ 之內', desc: '變異太小：界限算錯或資料分層' },
  { name: '8', type: '連續 8 點都在 1σ 之外（兩側都有）', desc: '混合了兩個分布' },
]

const ccProps = [
  { name: 'data', type: '(object | number)[]', def: '—', desc: '量測資料（I-MR、X̄ 圖）或每批的不良數（p、u 圖）；I-MR 可以直接給數字陣列' },
  { name: 'type', type: "'imr' | 'xbar-r' | 'xbar-s' | 'p' | 'u'", def: "'imr'", desc: '管制圖種類；計量值圖下方有副圖（MR／R／S）' },
  { name: 'valueField / labelField', type: 'string', def: "'value' / 'label'", desc: '量測值、X 軸標籤（沒有時用序號；X̄ 圖用子組值）' },
  { name: 'subgroupField / subgroupSize', type: 'string / number', def: "'subgroup' / 5", desc: 'X̄ 圖分組：同值的列為一組；沒有此欄位時依大小依序切（不完整的最後一組不算）。全距圖支援 2～10' },
  { name: 'defectsField / sizeField', type: 'string', def: "'defects' / 'size'", desc: 'p、u 圖的不良數（缺點數）與樣本數（檢驗單位數）' },
  { name: 'limits / secondaryLimits', type: 'ControlChartLimits | null', def: 'null', desc: '指定已核定的主圖／副圖界限 { cl, ucl, lcl }，優先於計算值' },
  { name: 'baselineCount', type: 'number | null', def: 'null', desc: '只用前 N 點計算界限（第一階段建立界限，之後監控）' },
  { name: 'rules', type: 'number[]', def: '[1, 2, 3, 5, 6]', desc: 'Nelson 判異規則（見上表）' },
  { name: 'specLimits', type: '{ lsl?, usl?, target? } | null', def: 'null', desc: '規格界限（畫在主圖，與管制界限不同）' },
  { name: 'showZones', type: 'boolean', def: 'false', desc: '畫出 ±1σ、±2σ 區帶' },
  { name: 'showSecondary / secondaryRatio', type: 'boolean / number', def: 'true / 0.32', desc: '計量值圖顯示副圖、副圖佔的高度比例' },
  { name: 'showPoints', type: 'boolean | null', def: 'null', desc: '畫出每一點；null 時點數少於 80 才畫（異常點一定畫）' },
  { name: 'valueFormat', type: '(v) => string', def: "p 圖 '.2%'，其他見說明", desc: '數值格式。沒給時用千分位，界限比量測值多寫兩位小數（最多 4 位）' },
  { name: 'title / emptyText', type: 'string', def: "'' / '沒有資料'", desc: '標題、沒有資料時的提示' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過或方向鍵選到點時顯示提示框（數值、副圖值、界限、觸發的規則）' },
  { name: 'selectable / selected', type: 'boolean / number | null', def: 'false / null', desc: '點一點選取（v-model:selected，索引）；工具列顯示選取的點與異常點跳轉（‹ ›、鍵盤 n / p）' },
  { name: 'zoomable / range', type: 'boolean / [number, number] | null', def: 'false / null', desc: '左右拖曳或鍵盤 + − 放大一段、0 還原（v-model:range，索引範圍）；界限仍以全部資料計算' },
  { name: 'customRenderers', type: '{ tooltip? }', def: '{}', desc: 'tooltip(point) 回傳每行文字' },
  { name: 'width / height / autoResize', type: 'number / boolean', def: '800 / 440 / false', desc: 'autoResize 時跟著容器；容器沒有固定高度時用 height' },
  { name: 'margin / debounceDelay', type: 'Partial<ChartMargin> / number', def: '自動 / 150', desc: '四周留白，可以只給其中幾邊；沒給時上 20、下 28，左右照刻度與界限數值的長度（至少 56、84）。autoResize 的重畫延遲（ms）' },
]

const ccSelected = ref(null)
const ccRange = ref(null)
const exploreCode = `<ControlChart
  v-model:selected="selected"   // 選取的點（索引）
  v-model:range="range"         // 縮放範圍 [起, 迄]（索引），null = 全部
  :data="data"
  :selectable="true"            // 點選、異常點跳轉（‹ › 或 n / p）
  :zoomable="true"              // 左右拖曳、鍵盤 + − 放大
/>`

const ccEvents = [
  { name: 'analysis-change', type: 'ControlChartAnalysis', desc: '界限或異常點改變時（掛載時也送一次）：{ type, limits, secondaryLimits, sigma, violations, secondaryViolations }' },
  { name: 'point-hover / point-click', type: 'ControlChartPoint', desc: '{ index, label, value, secondary, n, rows, violations, ucl, cl, lcl }；鍵盤 Enter 也算點擊' },
  { name: 'update:selected', type: 'number | null', desc: '選取的點改變（v-model:selected）；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
  { name: 'update:range', type: '[number, number] | null', desc: '縮放範圍改變（v-model:range）；資料更新後送出同一批樣本的新位置，放大到最新的一段時則跟著往前，都不在了送出 null' },
  { name: 'tooltip-show / tooltip-hide', type: 'ControlChartTooltip / —', desc: '提示框顯示與隱藏' },
  { name: 'chart-ready / chart-resize', type: '{ width, height }', desc: '掛載完成、autoResize 尺寸改變' },
]

const ccSlots = [
  { name: '#tooltip', type: '{ tooltipData, tooltipVisible }', desc: '完全自訂提示框' },
  { name: 'ref: getAnalysis()', type: 'ControlChartAnalysis', desc: '目前的界限與異常點' },
]

const chProps = [
  { name: 'data', type: '(number | object)[]', def: '—', desc: '量測值；物件時用 valueField。請依生產順序排列（組內標準差用到順序）' },
  { name: 'valueField', type: 'string', def: "'value'", desc: '數值欄位' },
  { name: 'lsl / usl / target', type: 'number | null', def: 'null', desc: '規格上下限與目標；只有單邊規格時 Cp、Pp 為「—」，Cpk 取有規格的那一邊' },
  { name: 'subgroupSize', type: 'number', def: '1', desc: '組內標準差：1 用移動全距 ÷ 1.128，2～10 用全距 ÷ d2，更大用標準差 ÷ c4' },
  { name: 'binCount', type: 'number | null', def: 'null', desc: '組數；未指定時依 Freedman–Diaconis 自動決定（5～60）' },
  { name: 'cpkThresholds', type: '[number, number]', def: '[1.0, 1.33]', desc: 'Cpk 判定門檻：低於第一個「不足」、到第二個「尚可」、以上「達標」' },
  { name: 'showCurve / showWithinCurve', type: 'boolean', def: 'true / false', desc: '整體常態曲線（實線）、組內常態曲線（虛線）' },
  { name: 'showStats / statsPosition / statsWidth', type: "boolean / 'right' | 'bottom' / number", def: "true / 'right' / 210", desc: '統計面板：樣本數、平均、標準差、Cp／Cpk／Pp／Ppk、規格外 PPM；放右邊會把圖擠到不足 220px 時（例如手機）自動改放下方' },
  { name: 'valueFormat', type: '(v) => string', def: '千分位、最多 4 位小數', desc: '數值格式' },
  { name: 'title / emptyText', type: 'string', def: "'' / '沒有資料'", desc: '標題、沒有資料時的提示' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過或方向鍵選到組時顯示筆數、比例與範圍' },
  { name: 'customRenderers', type: '{ barColor?, tooltip? }', def: '{}', desc: 'barColor(bin) 自訂顏色；tooltip(bin) 回傳每行文字' },
  { name: 'width / height / autoResize', type: 'number / boolean', def: '760 / 340 / false', desc: 'autoResize 時跟著容器；容器沒有固定高度時用 height' },
  { name: 'margin / debounceDelay', type: 'Partial<ChartMargin> / number', def: '自動 / 150', desc: '四周留白，可以只給其中幾邊；沒給時上 30、右 16、下 28，左邊照筆數的長度（至少 44）。autoResize 的重畫延遲（ms）' },
  { name: 'range', type: '[number, number] | null', def: 'null', desc: 'v-model:range：選取的數值範圍（對齊組界）；統計面板列出範圍內筆數、平均與規格外筆數' },
  { name: 'rangeSelectable', type: 'boolean', def: 'true', desc: '點組選取、Shift + 點或 Shift + 方向鍵延伸範圍' },
  { name: 'draggableSpecs', type: 'boolean', def: 'false', desc: '可拖曳（或用方向鍵）調整 LSL／USL，指標即時重算；搭配 v-model:lsl／v-model:usl' },
]

const chEvents = [
  { name: 'capability-change', type: 'CapabilityResult', desc: '指標改變時（掛載時也送一次）：{ n, mean, sigmaOverall, sigmaWithin, cp, cpk, cpl, cpu, pp, ppk, ppmObserved, ppmExpected }' },
  { name: 'bin-hover / bin-click', type: 'HistogramBin', desc: '{ index, x0, x1, count, share, outOfSpec, values }' },
  { name: 'tooltip-show / tooltip-hide', type: 'HistogramTooltip / —', desc: '提示框顯示與隱藏' },
  { name: 'chart-ready / chart-resize', type: '{ width, height }', desc: '掛載完成、autoResize 尺寸改變' },
  { name: 'update:range', type: '[number, number] | null', desc: '選取範圍改變' },
  { name: 'update:lsl / update:usl', type: 'number', desc: '拖曳規格線放開或方向鍵調整時送出（LSL 不會超過 USL）' },
]

const chSlots = [
  { name: '#tooltip', type: '{ tooltipData, tooltipVisible }', desc: '完全自訂提示框' },
  { name: 'ref: getCapability()', type: 'CapabilityResult', desc: '目前的製程能力指標' },
  { name: 'ref: range()', type: '[number, number] | null', desc: '目前選取的範圍' },
  { name: 'ref: selectRange(r)', type: '(r: [number, number] | null) => void', desc: '程式選取範圍；null 清除' },
  { name: 'ref: rangeStats()', type: 'CapabilityRangeStats | null', desc: '範圍內統計：{ n, share, mean, outOfSpec }' },
]
</script>
