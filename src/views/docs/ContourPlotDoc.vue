<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2">ContourPlot 回應曲面等高線圖</h1>
        <p class="text-lg text-content-secondary">
          找到重要因子之後（例如用 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">DoeEffectsChart</code> 篩選），下一步是找「最佳設定」。
          兩個因子對反應值擬合<strong>二次模型</strong>，畫成等高線：標出範圍內的<strong>最佳點</strong>（最大、最小或最接近目標）與駐點，
          規格外的區域加上斜線；滑過或用方向鍵移動游標查看任一組合的預測值。資料不足 6 點時自動退回較簡單的模型。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="wire-bond" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">打線拉力：中心複合設計（CCD）</h2>
        <p class="text-sm text-content-secondary mb-4">
          超音波功率 50 ~ 70 mW、焊接時間 10 ~ 20 ms，加上軸點（±1.414）與 5 次中心點，共 13 次實驗，量金線拉力（g）。
          曲面有最大值（駐點在範圍內），規格是拉力 ≥ 8 g：左下角功率與時間都不足、右上角過焊的區域都在規格外。
          最佳點附近的等高線很疏，代表製程在那裡最穩健——設定稍微偏移，拉力也不太會變。
          <strong>點圖上任一點</strong>（或用方向鍵移到那裡再按 Enter）釘選比較點（<code>v-model:pins</code>），下方列出各點的預測拉力和與 A 點的差；
          「釘選最佳點」直接把最佳點釘上去。Esc 先收游標、再清除釘選點，Delete 移除最後一點。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="bondGoal" :options="goalOptions" size="sm" aria-label="最佳點的目標" />
          <ChptSwitch v-model="bondSpec" label="規格（≥ 8 g）" />
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <ContourPlot
            v-model:pins="bondPins"
            :data="bond"
            x="power"
            y="time"
            response="pull"
            x-label="超音波功率（mW）"
            y-label="焊接時間（ms）"
            response-label="拉力（g）"
            :goal="bondGoal"
            :target="9"
            :spec="bondSpec ? { lower: 8 } : null"
            title="超音波功率與焊接時間對金線拉力的影響"
            :auto-resize="true"
            @hover="(h) => (bondHover = h ? `功率 ${h.x.toFixed(1)} mW、時間 ${h.y.toFixed(1)} ms → ${h.z.toFixed(2)} g` : '')"
          />
        </div>
        <p class="mt-2 flex min-w-0 flex-wrap gap-x-4 gap-y-1 break-words text-xs text-content-secondary">
          <span aria-live="polite">{{ bondHover }}</span>
          <span>v-model:pins = {{ bondPins.length }} 點</span>
        </p>
        <ChptCodeBlock class="mt-4" :code="bondCode" />
      </section>

      <section id="target" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">目標值與規格上下限：錫膏厚度</h2>
          <p class="text-sm text-content-secondary mb-4">
            刮刀壓力與印刷速度對錫膏厚度（µm）的 3² 全因子實驗。厚度要在 110 ~ 130 µm、越接近 120 越好：
            <code>goal="target"</code> 找最接近目標的組合，兩條虛線是規格上下限，斜線區域是規格外。這個曲面是鞍形，沒有單一的最大或最小值。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <ContourPlot
              :data="paste"
              x="pressure"
              y="speed"
              response="thickness"
              x-label="刮刀壓力（kg）"
              y-label="印刷速度（mm/s）"
              goal="target"
              :target="120"
              :spec="{ lower: 110, upper: 130 }"
              :levels="12"
              title="錫膏厚度（µm）"
              :value-format="(v) => `${v.toFixed(1)} µm`"
              :height="380"
              :auto-resize="true"
            />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="ContourPlot" title="Props" :rows="contourProps" />
          <ApiTable of="ContourPlot" title="Events" :rows="contourEvents" />
          <ApiTable of="ContourPlot" title="方法（ref）" :rows="contourMethods" />
          <ApiTable of="-" title="計算函式" :rows="contourFns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>二次模型需要每個因子至少三個水準（例如中心點或軸點）；只有兩個水準的 2² 設計估不出二次項，會自動退回「一次 + 交互作用」。
            等高線只在實驗範圍內可信，駐點落在範圍外時只列出文字、不畫在圖上。計算時先把兩個因子編碼到 −1 ~ +1，避免原始單位造成數值問題。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, ChptSegmented, ChptSwitch, ContourPlot } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

/** 可重現的雜訊（線性同餘 + Box–Muller） */
function noiseGen(seed) {
  let s = seed >>> 0
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s + 0.5) / 4294967296
  }
  return (sd) => sd * Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand())
}

// 打線：CCD，拉力 = 9.2 + 0.8·P + 0.5·T − 0.9·P² − 0.6·T² − 0.3·P·T（P、T 為編碼值）
const n1 = noiseGen(7)
const a = Math.SQRT2
const ccd = [[-1, -1], [1, -1], [-1, 1], [1, 1], [-a, 0], [a, 0], [0, -a], [0, a], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]
const bond = ccd.map(([P, T]) => ({
  power: +(60 + 10 * P).toFixed(1),
  time: +(15 + 5 * T).toFixed(1),
  pull: +(9.2 + 0.8 * P + 0.5 * T - 0.9 * P * P - 0.6 * T * T - 0.3 * P * T + n1(0.12)).toFixed(2),
}))
const bondGoal = ref('max')
const bondSpec = ref(true)
const bondHover = ref('')
const bondPins = ref([])
const goalOptions = [
  { label: '最大', value: 'max' },
  { label: '最小', value: 'min' },
  { label: '接近 9 g', value: 'target' },
]

// 錫膏：3² 全因子、重複 2 次，厚度 = 121 + 6·Pr − 4·S + 2·Pr² − 3·S² + 4·Pr·S（鞍形）
const n2 = noiseGen(19)
const paste = []
for (const Pr of [-1, 0, 1]) for (const S of [-1, 0, 1]) for (let r = 0; r < 2; r++) {
  paste.push({ pressure: 8 + 2 * Pr, speed: 40 + 20 * S, thickness: +(121 + 6 * Pr - 4 * S + 2 * Pr * Pr - 3 * S * S + 4 * Pr * S + n2(1.2)).toFixed(1) })
}

const bondCode = `<ContourPlot
  :data="runs"                 // [{ power: 60, time: 15, pull: 9.1 }, …]
  x="power"
  y="time"
  response="pull"
  x-label="超音波功率（mW）"
  y-label="焊接時間（ms）"
  response-label="拉力（g）"    // 寫在色階上方與提示框裡
  goal="max"                   // 'max' | 'min' | 'target'（搭配 :target）
  :spec="{ lower: 8 }"         // 規格外的區域加斜線
  title="超音波功率與焊接時間對金線拉力的影響"
  :auto-resize="true"
  @hover="(h) => h && console.log(h.x, h.y, h.z)"
  v-model:pins="pins"          // 點一下或 Enter 釘選比較點，最多 max-pins 個
/>`

const contourProps = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每一列一次實驗' },
  { name: 'x', type: 'string', def: '—', desc: '橫軸因子欄位' },
  { name: 'y', type: 'string', def: '—', desc: '縱軸因子欄位' },
  { name: 'response', type: 'string', def: '—', desc: '反應值欄位' },
  { name: 'xLabel', type: 'string', def: "''", desc: '橫軸名稱（不給時用欄位名）' },
  { name: 'yLabel', type: 'string', def: "''", desc: '縱軸名稱（不給時用欄位名）' },
  { name: 'responseLabel', type: 'string', def: "''", desc: '反應值名稱；寫在色階上方、提示框與念出來的文字裡，不給時只寫「預測」' },
  { name: 'goal', type: "'max' | 'min' | 'target'", def: "'max'", desc: '最佳點的目標' },
  { name: 'target', type: 'number', def: '0', desc: "goal 為 'target' 時的目標值" },
  { name: 'spec', type: '{ lower?, upper? } | null', def: 'null', desc: '規格；規格外的區域加斜線，邊界畫虛線，並算出範圍內符合規格的比例' },
  { name: 'levels', type: 'number', def: '10', desc: '等高線層數（大約）' },
  { name: 'model', type: "'quadratic' | 'interaction' | 'linear'", def: "'quadratic'", desc: '模型；資料不足或設計估不出時自動退回較簡單的' },
  { name: 'xDomain', type: '[min, max] | null', def: '資料範圍', desc: '橫軸顯示範圍' },
  { name: 'yDomain', type: '[min, max] | null', def: '資料範圍', desc: '縱軸顯示範圍' },
  { name: 'showPoints', type: 'boolean', def: 'true', desc: '畫出實驗點' },
  { name: 'pins', type: '{ x, y }[] | null', def: 'null', desc: 'v-model:pins：釘選的比較點；下方列出預測值、是否在規格內，以及和 A 點的差' },
  { name: 'maxPins', type: 'number', def: '2', desc: '最多幾個釘選點；超過時移除最早的' },
  { name: 'pinnable', type: 'boolean', def: 'true', desc: '點擊或 Enter 釘選；也顯示「釘選最佳點」' },
  { name: 'width', type: 'number', def: '640', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '420', desc: '高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'valueFormat', type: '(v: number) => string', def: 'null', desc: '預測值格式' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '資料不足時的文字' },
]
const contourEvents = [
  { name: 'hover', params: '({ x, y, z } | null)', desc: '游標移動（滑鼠或方向鍵）；離開時為 null' },
  { name: 'update:pins', params: '({ x, y }[])', desc: '釘選點改變（新增、移除或清除）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const contourMethods = [
  { name: 'predict(x, y)', type: '(number, number) => number', desc: '原始單位的預測值' },
  { name: 'pin(x, y)', type: '(number, number) => void', desc: '釘選一個比較點' },
  { name: 'pins()', type: '() => ContourPinRow[]', desc: '各釘選點 { x, y, z, inSpec }' },
  { name: 'clearPins()', type: '() => void', desc: '清除釘選點' },
  { name: 'model()', type: '() => ContourModel | null', desc: '擬合結果（模型、係數、R²、調整後 R²、RMSE）' },
  { name: 'optimum()', type: '() => { x, y, z } | null', desc: '範圍內的最佳點' },
  { name: 'stationary()', type: "() => { kind: 'maximum' | 'minimum' | 'saddle' | 'none', x, y, z }", desc: '駐點' },
]
const contourFns = [
  { name: 'fitResponseSurface(points, prefer?)', type: '({ x, y, z }[]) => ContourModel | null', def: '—', desc: '最小平方法擬合；不足 6 點退回一次 + 交互作用（≥ 4 點）或平面（≥ 3 點）' },
  { name: 'stationaryPoint(model)', type: '→ { kind, x, y, z }', def: '—', desc: '梯度為 0 的點與型態（最大、最小、鞍點）' },
  { name: 'findContourOptimum(model, xDomain, yDomain, goal, target?)', type: '→ { x, y, z }', def: '—', desc: '範圍內格點搜尋再細搜' },
  { name: 'predictContourGrid(model, xDomain, yDomain, nx?, ny?)', type: '→ ContourGrid', def: '—', desc: '格點預測值（可自己畫或匯出）' },
  { name: 'evaluateContourPins(model, pins, spec?)', type: '→ ContourPinRow[]', def: '—', desc: '各點的預測值與是否在規格內（沒有規格時 inSpec 為 null）' },
]
</script>
