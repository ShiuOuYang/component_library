<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">HexbinChart 六角密度圖</h1>
        <p class="text-lg text-content-secondary">
          上萬筆量測畫成散佈圖會糊成一片、看不出哪裡最密。把平面切成六角格、數每格有幾點，顏色越深越密。
          點一格可以把格子裡的資料拿出來追查。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="spi" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">SPI 錫膏厚度 × 面積比</h2>
        <p class="text-sm text-content-secondary mb-4">
          {{ spi.length.toLocaleString() }} 個焊墊。主群集中在 120 µm 附近，右上方另有一小群偏厚（某片鋼板）。
          滑過看每格點數與範圍、色階上會標出位置；<strong>點一格</strong>選取，下方列出格子裡的板號。
          <strong>在圖上拖曳</strong>框選一塊（<code>brushable</code>），列出點數、兩軸平均與這一塊自己的相關係數：這裡先框了右上那一小群；
          右上角的「涵蓋範圍」圈出含 50%、80%、95% 點的最密格子，−／+ 調格子大小。
          Tab 進圖後方向鍵移到相鄰的格子（加 Shift 框選）、Home 跳到最密的一格、+ − 調格子大小、Enter 選取、Esc 依序關閉提示、取消框選、取消選取。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="countScale" :options="scaleOptions" aria-label="色階" size="xs" />
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <HexbinChart
            v-model:selected-bin="selected"
            v-model:radius="radius"
            v-model:core="core"
            v-model:brush="brush"
            radius-adjustable
            core-switchable
            brushable
            :data="spi"
            x-field="thickness"
            y-field="ratio"
            :count-scale="countScale"
            :reference-lines="[{ axis: 'x', value: 100, label: 'LSL 100' }, { axis: 'x', value: 140, label: 'USL 140' }]"
            title="錫膏厚度 vs 面積比"
            x-label="厚度"
            x-unit="µm"
            y-label="面積比"
            y-unit="%"
            :height="380"
            :auto-resize="true"
            @bin-click="onBin"
          />
          <p class="mt-2 text-xs text-content-secondary break-words" aria-live="polite">
            <template v-if="picked.length">選取 {{ picked.length }} 點，板號：{{ pickedBoards }}</template>
            <template v-else>（點一格看裡面的資料）</template>
          </p>
        </div>
        <ChptCodeBlock class="mt-4" :code="spiCode" />
      </section>

      <section id="wafer" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">晶圓參數相關（自訂色階、隱藏稀疏格）</h2>
          <p class="text-sm text-content-secondary mb-4">
            Vt 與 Idsat 的相關。<code>color-range</code> 指定兩端顏色；<code>min-count="3"</code> 把只有一兩點的稀疏格拿掉，
            只看主要分布；<code>count-scale="log"</code> 讓中心很密時邊緣仍看得出來；<code>show-regression</code> 用全部的點算迴歸線與相關係數。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <HexbinChart
              :data="wafer"
              x-field="vt"
              y-field="idsat"
              :radius="8"
              count-scale="log"
              show-regression
              :min-count="3"
              :color-range="['#fde7c7', '#b4461a']"
              title="Vt vs Idsat"
              x-label="Vt"
              x-unit="V"
              y-label="Idsat"
              y-unit="mA"
              :height="320"
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="waferCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="HexbinChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="HexbinChart" title="Events" :rows="events" />
          <ApiTable of="HexbinChart" title="Slots" :rows="slots" />
          <ApiTable of="HexbinChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>點數上千、散佈圖疊成一團時。點數不多（幾百點內）請用散佈圖（ScatterChart），每一點都看得到；
            想看一個變數的分布請用直方圖（HistogramChart）。格子是以畫面像素切的，圖變寬時格子數會跟著變。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { computed, ref } from 'vue'
import { ChptCodeBlock, ChptSegmented, HexbinChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 固定亂數，畫面每次都一樣
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}
function normal(r) {
  const u = Math.max(1e-9, r())
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}
const r1 = rng(7)
const spi = Array.from({ length: 4000 }, (_, i) => {
  const odd = i % 13 === 0
  const thickness = odd ? 138 + normal(r1) * 4 : 120 + normal(r1) * 7
  const ratio = odd ? 96 + normal(r1) * 3 : 80 + (thickness - 120) * 0.55 + normal(r1) * 4
  return { board: `B${String(1000 + Math.floor(i / 40)).padStart(4, '0')}`, pad: i % 40, thickness: Number(thickness.toFixed(1)), ratio: Number(ratio.toFixed(1)) }
})
const radius = ref(10)
const core = ref(0.8)
const brush = ref({ x: [128, 150], y: [90, 104] })
const countScale = ref('sqrt')
const scaleOptions = [
  { label: '平方根', value: 'sqrt' },
  { label: '線性', value: 'linear' },
  { label: '對數', value: 'log' },
]
const selected = ref(null)
const picked = ref([])
const onBin = (b) => (picked.value = selected.value ? b.items : [])
const pickedBoards = computed(() => {
  const boards = [...new Set(picked.value.map((d) => d.board))]
  return boards.length > 8 ? `${boards.slice(0, 8).join('、')} 等 ${boards.length} 片` : boards.join('、')
})
const spiCode = `<HexbinChart
  v-model:selected-bin="selected"
  :data="spi"                 // [{ board, pad, thickness, ratio }, …]
  x-field="thickness" y-field="ratio"
  v-model:radius="radius" radius-adjustable   // − / + 調格子大小
  v-model:core="core" core-switchable         // 0.8：圈出涵蓋 80% 點的最密格子
  v-model:brush="brush" brushable             // { x: [128, 150], y: [90, 104] }
  count-scale="sqrt"
  :reference-lines="[{ axis: 'x', value: 100, label: 'LSL' }, { axis: 'x', value: 140, label: 'USL' }]"
  @bin-click="(b) => …"       // b = { key, count, share, xRange, yRange, items, … }
/>`

const r2 = rng(42)
const wafer = Array.from({ length: 6000 }, () => {
  const vt = 0.45 + normal(r2) * 0.025
  return { vt: Number(vt.toFixed(4)), idsat: Number((12 - (vt - 0.45) * 60 + normal(r2) * 0.35).toFixed(3)) }
})
const waferCode = `<HexbinChart :data="wafer" x-field="vt" y-field="idsat"
  :radius="8" count-scale="log" :min-count="3" show-regression
  :color-range="['#fde7c7', '#b4461a']" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '資料；用 xField / yField 指定欄位，缺值或非數字的列略過' },
  { name: 'xField / yField', type: 'string', def: "'x' / 'y'", desc: '欄位名稱' },
  { name: 'radius', type: 'number', def: '10', desc: '六角形半徑（px）；越小格子越細（v-model:radius）' },
  { name: 'radiusAdjustable', type: 'boolean', def: 'false', desc: '顯示 −／+ 調整格子大小（鍵盤 − / + 也可以）；選取的格子會換成原位置的新格子' },
  { name: 'core', type: 'number | null', def: 'null', desc: '圈出涵蓋多少比例（0～1）的點的最密格子（v-model:core）' },
  { name: 'coreSwitchable / coreLevels', type: 'boolean / number[]', def: 'false / [0.5, 0.8, 0.95]', desc: '顯示涵蓋範圍的切換與可選的比例' },
  { name: 'brushable', type: 'boolean', def: 'false', desc: '可在圖上拖曳框選一塊，列出點數、平均與相關係數' },
  { name: 'brush', type: 'BrushRange | null', def: 'null', desc: '框選範圍 { x: [起, 迄], y: [起, 迄] }，資料單位（v-model:brush）；需要 brushable' },
  { name: 'showRegression', type: 'boolean', def: 'false', desc: '用全部的點畫迴歸線並列出相關係數' },
  { name: 'xDomain / yDomain', type: '[number, number] | null', def: 'null', desc: '座標範圍；不給時依資料；範圍外的點不分格' },
  { name: 'xLabel / yLabel / xUnit / yUnit', type: 'string', def: "''", desc: '軸名稱與單位' },
  { name: 'referenceLines', type: 'HexbinReference[]', def: '[]', desc: '{ axis: x | y, value, label?, color? }：規格線、目標線' },
  { name: 'countScale', type: "'sqrt' | 'linear' | 'log'", def: "'sqrt'", desc: '點數對應顏色深淺的刻度' },
  { name: 'colorRange', type: '[string, string] | null', def: 'null', desc: '自訂色階兩端（具體顏色）；不給時用主色深淺（跟著主題）' },
  { name: 'minCount', type: 'number', def: '1', desc: '少於這個點數的格子不畫（仍算進總數與佔比）' },
  { name: 'selectedBin', type: 'string | null', def: 'null', desc: '選取的格子（v-model:selected-bin）' },
  { name: 'showSelectedPoints', type: 'boolean', def: 'true', desc: '選取後畫出格子裡的每一點（超過 300 點不畫）' },
  { name: 'showLegend', type: 'boolean', def: 'true', desc: '色階圖例' },
  { name: 'width / height', type: 'number', def: '560 / 380', desc: '尺寸（autoResize 時寬度跟著容器）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'valueFormat', type: "(v, axis: 'x' | 'y') => string", def: 'null', desc: '刻度與提示的數字格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'HexbinBinEvent', type: '{ key, count, share, x, y, xRange, yRange, xMean, yMean, items }', def: '—', desc: 'x、y 是格子中心（資料單位）；xRange / yRange 是格子裡的點的範圍；items 是原始資料' },
  { name: 'HexbinReference', type: "{ axis: 'x' | 'y', value, label?, color? }", def: '—', desc: '參考線' },
]
const events = [
  { name: 'bin-click', params: '(bin: HexbinBinEvent)', desc: '點一格或鍵盤 Enter（同時切換選取）' },
  { name: 'bin-hover', params: '(bin: HexbinBinEvent | null)', desc: '滑過或鍵盤移到的格子；離開時為 null' },
  { name: 'update:selectedBin', params: '(key: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:radius', params: '(radius: number)', desc: '調整格子大小（v-model）' },
  { name: 'update:core', params: '(core: number | null)', desc: '切換涵蓋範圍（v-model）' },
  { name: 'update:brush', params: '(range: BrushRange | null)', desc: '框選改變（v-model）；拖曳放開後才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: HexbinBinEvent | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'bins()', type: '() => HexbinBinEvent[]', desc: '畫出來的格子（依點數由多到少）' },
  { name: 'selectedItems()', type: '() => Record<string, unknown>[]', desc: '選取的格子裡的資料' },
  { name: 'geometry()', type: '() => { dx, dy }', desc: '格子的橫向、縱向間距（px）' },
  { name: 'setRadius(px) / setCore(share) / setBrush(range)', type: '(value) => void', desc: '改格子半徑（4～40）／涵蓋範圍／框選範圍；後兩者給 null 取消' },
  { name: 'coreArea()', type: '() => HexCore | null', desc: '涵蓋範圍：{ bins, count, share }' },
  { name: 'brushedItems()', type: '() => Record<string, unknown>[]', desc: '框選範圍內的資料' },
]
const fns = [
  { name: 'hexbinPixels(points, r)', type: '→ HexBin[]', def: '—', desc: '把像素點分進六角格，依點數排序' },
  { name: 'hexBinOf(x, y, r) / hexCenter(i, j, r)', type: '→ { i, j } / { x, y }', def: '—', desc: '像素落在哪一格／格子中心' },
  { name: 'hexPath(r) / hexStep(bins, from, dir)', type: '→ string / number', def: '—', desc: '六角形路徑／鍵盤往某方向最近的格子' },
  { name: 'hexbinSummary(values, indices)', type: '→ { xRange, yRange, xMean, yMean }', def: '—', desc: '一格裡的點的範圍與平均' },
  { name: 'hexCore(bins, share)', type: '→ HexCore | null', def: '—', desc: '涵蓋指定比例的點最少需要哪些格子（從最密的開始）' },
  { name: 'hexOutline(bins, r)', type: '→ string', def: '—', desc: '一群格子的外框路徑' },
]
</script>
