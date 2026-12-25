<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">MarginalScatterChart 邊際分布散佈圖</h1>
        <p class="text-lg text-content-secondary">
          中間是兩個變數的散佈圖，上方與右側是各自的直方圖。在散佈圖上<strong>拖曳框選</strong>一塊範圍，兩側直方圖用深色標出框選的點落在哪幾箱，
          圖下方寫出框選點數、占比、兩軸平均與框內相關係數。適合回答「厚度偏薄的那一群，溫度是不是都偏高」這類問題。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="process" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">壓合溫度與板厚</h2>
        <p class="text-sm text-content-secondary mb-4">
          80 批壓合紀錄。框選右下角（高溫、偏薄）看看這些批在兩側直方圖的位置；<strong>滑過直方圖的一箱</strong>會強調那一箱的點，
          <strong>點一箱</strong>把框選範圍設成那一箱。<strong>點一個點</strong>選取（<code>v-model:selected</code>），框選範圍也可以 <code>v-model:brush</code>。
          Tab 進圖後 ← → 依 X 逐點、↑ ↓ 依 Y 逐點、Shift + 方向鍵從這一點往那個方向框選、Enter 選取、Esc 依序關閉提示、清框選、清選取。
          紅色虛線是板厚規格（<code>limits</code>），超出的點加紅框，標題列 ‹ › 或 n / p 逐一跳過去；
          框選後與框外比較（<code>show-comparison</code>）：高溫那一塊的規格外比例遠高於其他地方。
        </p>
        <div class="mb-3 flex flex-wrap gap-2">
          <ChptButton size="sm" class="is-outline" @click="brush = { x: [186, 196], y: [1.5, 1.565] }">框選高溫偏薄</ChptButton>
          <ChptButton size="sm" class="is-outline" @click="brush = null">清除框選</ChptButton>
        </div>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 540px">
          <MarginalScatterChart
            v-model:brush="brush"
            v-model:selected="picked"
            :limits="{ y: [1.55, 1.64] }"
            show-comparison
            :data="press"
            x-field="temp"
            y-field="thickness"
            label-field="lot"
            x-label="壓合溫度"
            y-label="板厚"
            x-unit="°C"
            y-unit="mm"
            title="壓合製程"
            :y-format="(v) => v.toFixed(3)"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          框選：<strong class="text-content-primary">{{ brush ? `${brush.x[0].toFixed(1)}–${brush.x[1].toFixed(1)} °C、${brush.y[0].toFixed(3)}–${brush.y[1].toFixed(3)} mm` : '（無）' }}</strong>
          <span class="ml-3">選取：<strong class="text-content-primary">{{ picked === null ? '（無）' : press[picked].lot }}</strong></span>
        </p>
        <ChptCodeBlock class="mt-4" :code="pCode" />
      </section>

      <section id="groups" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">分組：兩條產線的轉速與振動</h2>
          <p class="text-sm text-content-secondary mb-4">
            有 <code>group-field</code> 時依組上色並顯示圖例，點圖例強調一組：其他組變淡，滑鼠與鍵盤只會停在這一組的點。箱數可以調整，<code>show-group-stats</code> 替每組各畫一條迴歸線並列出相關與斜率：合在一起 r = 0.56，分開看 B 線是 0.83，斜率約是 A 線的兩倍。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">箱數：</span>
            <ChptButton v-for="b in [8, 16, 24]" :key="b" size="sm" :class="bins === b ? '' : 'is-outline'" @click="bins = b">{{ b }}</ChptButton>
            <ChptButton size="sm" :class="reg ? '' : 'is-outline'" @click="reg = !reg">迴歸線</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 460px">
            <MarginalScatterChart
              :data="spindle"
              x-field="rpm"
              y-field="vib"
              label-field="id"
              group-field="line"
              show-group-stats
              :bins="bins"
              :show-regression="reg"
              x-label="轉速"
              y-label="振動"
              x-unit="rpm"
              y-unit="mm/s"
              title="主軸振動"
              :auto-resize="true"
              @group-click="(g) => (groupLog = g)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">最後點的圖例：{{ groupLog || '（無）' }}</p>
          <ChptCodeBlock class="mt-4" :code="gCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="MarginalScatterChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="MarginalScatterChart" title="Events" :rows="events" />
          <ApiTable of="MarginalScatterChart" title="Slots" :rows="slots" />
          <ApiTable of="MarginalScatterChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>同時看兩個變數的關係與各自的分布，並且要框選子集合追查。只看關係用 ScatterChart；點很多（上千）時用 HexbinChart；
            多個變數兩兩比較用 ScatterMatrixChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, MarginalScatterChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const gauss = (i, k) => Array.from({ length: 12 }, (_, j) => rand(i, k * 13 + j)).reduce((s, v) => s + v, 0) - 6

// 溫度越高板厚越薄，另有一群高溫批明顯偏薄
const press = Array.from({ length: 80 }, (_, i) => {
  const temp = 176 + rand(i, 1) * 18
  let thickness = 1.62 - (temp - 176) * 0.0022 + gauss(i, 2) * 0.012
  // 高溫段有一群批次明顯偏薄（疑似壓力異常）
  if (temp > 187 && i % 3 === 1) thickness -= 0.04
  return { lot: `L${String(i + 1).padStart(2, '0')}`, temp: +temp.toFixed(1), thickness: +thickness.toFixed(3) }
})
const brush = ref({ x: [187, 194], y: [1.5, 1.65] })
const picked = ref(null)
const pCode = `<MarginalScatterChart
  v-model:brush="brush"                // { x: [min, max], y: [min, max] } | null
  v-model:selected="picked"            // 選取的資料列索引
  :limits="{ y: [1.55, 1.64] }"        // 規格界限；也可以給 x
  show-comparison                      // 框選後與框外比較
  :data="[{ lot: 'L01', temp: 182.4, thickness: 1.604 }, …]"
  x-field="temp"
  y-field="thickness"
  label-field="lot"
  x-label="壓合溫度"
  y-label="板厚"
  x-unit="°C"
  y-unit="mm"
/>`

const spindle = ['A 線', 'B 線'].flatMap((line, li) =>
  Array.from({ length: 50 }, (_, i) => {
    const rpm = 6000 + rand(i, li + 4) * 6000
    const vib = 0.8 + rpm * (li ? 0.00028 : 0.00016) + gauss(i, li + 6) * 0.35
    return { id: `${li ? 'B' : 'A'}${i + 1}`, line, rpm: Math.round(rpm), vib: +vib.toFixed(2) }
  }),
)
const bins = ref(16)
const reg = ref(true)
const groupLog = ref('')
const gCode = `<MarginalScatterChart
  :data="[{ id: 'A1', line: 'A 線', rpm: 8120, vib: 2.1 }, …]"
  x-field="rpm"
  y-field="vib"
  group-field="line"                   // 依組上色，點圖例強調一組
  show-group-stats                     // 每組自己的迴歸線、相關與斜率
  :bins="16"
  :show-regression="true"
  @group-click="(g) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一個樣品；x 或 y 不是數字的列略過' },
  { name: 'xField / yField', type: 'string', def: "'x' / 'y'", desc: '兩軸的數值欄位' },
  { name: 'labelField', type: 'string', def: "''", desc: '樣品名稱欄位；沒有時用序號' },
  { name: 'groupField', type: 'string', def: "''", desc: '分組上色；兩組以上時顯示圖例' },
  { name: 'bins', type: 'number', def: '16', desc: '邊際直方圖的箱數' },
  { name: 'xLabel / yLabel', type: 'string', def: "''", desc: '軸標題；預設用欄位名稱' },
  { name: 'xUnit / yUnit', type: 'string', def: "''", desc: '單位（接在軸標題後）' },
  { name: 'showRegression', type: 'boolean', def: 'true', desc: '最小平方迴歸線' },
  { name: 'limits', type: 'MarginalLimits | null', def: 'null', desc: '規格界限 { x: [下限, 上限], y: [下限, 上限] }，沒有的一側給 null；剛好等於界限不算超出' },
  { name: 'showComparison', type: 'boolean', def: 'false', desc: '框選後列出框內外的平均差；有 limits 時再列規格外比例' },
  { name: 'showGroupStats', type: 'boolean', def: 'false', desc: '每組各畫一條迴歸線並列出相關係數與斜率（需要 groupField，兩組以上）' },
  { name: 'brush', type: 'BrushRange | null', def: 'null', desc: '框選範圍（v-model:brush）' },
  { name: 'selected', type: 'number | null', def: 'null', desc: '選取的資料列索引（v-model:selected）' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各組顏色；預設用主題色盤' },
  { name: 'width / height', type: 'number', def: '640 / 480', desc: '尺寸（高度不含標題列）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'xFormat / yFormat', type: '(v) => string', def: 'null', desc: '兩軸數值顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'MarginalPoint', type: '{ index, x, y, label, group, datum }', def: '—', desc: 'index 是原始資料列索引' },
  { name: 'MarginalBin', type: '{ x0, x1, indices, count, selected }', def: '—', desc: 'selected：這一箱在框選範圍內的點數' },
  { name: 'BrushRange', type: '{ x: [number, number], y: [number, number] }', def: '—', desc: '框選範圍（資料座標，含邊界）' },
  { name: 'MarginalTooltip', type: "{ kind: 'point', point } | { kind: 'bin', axis, bin }", def: '—', desc: 'tooltip 插槽拿到的資料' },
]
const events = [
  { name: 'point-hover', params: '(point: MarginalPoint | null)', desc: '滑過或鍵盤移到的點；離開時為 null' },
  { name: 'point-click', params: '(point: MarginalPoint)', desc: '點擊或 Enter' },
  { name: 'group-click', params: '(group: string)', desc: '點圖例' },
  { name: 'update:selected', params: '(index: number | null)', desc: '選取改變（v-model）；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
  { name: 'update:brush', params: '(range: BrushRange | null)', desc: '框選改變（拖曳、點直方圖、Shift + 方向鍵、Esc）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: MarginalTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'points()', type: '() => MarginalPoint[]', desc: '整理後的點' },
  { name: 'stats()', type: '() => { n, r, fit }', desc: '點數、相關係數與迴歸線 { slope, intercept }' },
  { name: 'brushed()', type: '() => MarginalPoint[]', desc: '框選範圍內的點' },
  { name: 'comparison()', type: '() => MarginalBrushComparison | null', desc: '框內與框外的比較：{ n, rest, dx, dy, outInside, outRest }' },
  { name: 'groupStats()', type: '() => MarginalGroupStat[]', desc: '每組自己的相關與迴歸：{ group, n, r, fit, x }' },
  { name: 'outOfLimits()', type: '() => MarginalPoint[]', desc: '超出規格的點，依 x 排列' },
  { name: 'jumpOut(dir)', type: '(dir: 1 | -1) => void', desc: '跳到下一個（1）或上一個（−1）超出規格的點' },
]
const fns = [
  { name: 'marginalPoints(data, options)', type: '→ MarginalPoint[]', def: '—', desc: 'options（MarginalPointOptions）：xField、yField、labelField、groupField' },
  { name: 'marginalFit(points)', type: '→ { slope, intercept } | null', def: '—', desc: '最小平方迴歸；少於 2 點或 x 全相同時為 null' },
  { name: 'inBrush(point, range)', type: '→ boolean', def: '—', desc: '點是否在框選範圍內（含邊界）' },
  { name: 'marginalOut(point, limits)', type: '→ { x: boolean, y: boolean }', def: '—', desc: '點在哪一軸超出規格' },
  { name: 'marginalGroupStats(points)', type: '→ MarginalGroupStat[]', def: '—', desc: '每組自己的相關與迴歸；沒有組名的點不算' },
  { name: 'compareBrush(points, brush, limits?)', type: '→ MarginalBrushComparison | null', def: '—', desc: '框內與框外的比較；任一邊沒有點時為 null' },
  { name: 'marginalBins(points, axis, edges, selectedSet?)', type: '→ MarginalBin[]', def: '—', desc: '依 edges 分箱，最後一箱含右邊界' },
]
</script>
