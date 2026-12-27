<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">CandlestickChart 高低圖</h1>
        <p class="text-lg text-content-secondary">
          每期（每天、每班、每批）一根：開（第一筆）、收（最後一筆）、最高、最低。
          一眼看出每期的變動幅度、期內往上還是往下走、哪一期的高低點超出管制界限 —— 比只畫每期平均更看得到期內的波動。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="oven" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">烘箱每日溫度</h2>
        <p class="text-sm text-content-secondary mb-4">
          收高於開為實心、收低於開為空心；紅色虛線是管制上下限，超出的日子（這裡有三天）以紅色細線與三角形標出，標題列寫出天數。
          橘線是收值的 5 日移動平均（<code>moving-average</code>），綠色點線是目標。
          <strong>滑過一天</strong>看開高低收與振幅；<strong>點一天選取</strong>（<code>v-model:selected</code>）。Tab 進圖後 ← → 換天、Enter 選取、Esc 關閉。
          標題列的 ‹ › 或 n / p 逐一跳到超出界限的日子。<strong>在圖上左右拖曳</strong>選一段期間（<code>range-selectable</code>，鍵盤用 Shift + ← →）看開到收、最高最低與平均振幅。
          下方小圖是每天的振幅（<code>show-amplitude</code>），超過 <code>amplitude-limit</code> 的標紅：收值穩定不代表期內穩定，三天異常在這裡最明顯。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <CandlestickChart
            v-model:selected="picked"
            v-model:range="range"
            range-selectable
            show-amplitude
            :amplitude-limit="7"
            :height="360"
            :data="oven"
            period-field="day"
            :upper-limit="186"
            :lower-limit="174"
            :target="180"
            :moving-average="5"
            title="烘箱溫度"
            unit="°C"
            :value-format="(v) => v.toFixed(1)"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong></p>
        <ChptCodeBlock class="mt-4" :code="oCode" />
      </section>

      <section id="series" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">由原始量測彙總：每班的射出壓力</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>mode="series"</code> 時給原始量測（期別 + 數值），元件依期別分組：開 = 第一筆、收 = 最後一筆。
            提示框另列每期筆數；<code>candle-click</code> 帶回整理後的這一期。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CandlestickChart
              :data="readings"
              mode="series"
              period-field="shift"
              value-field="pressure"
              :upper-limit="96"
              :height="240"
              title="射出壓力"
              unit="MPa"
              :auto-resize="true"
              @candle-click="(c) => (clickLog = `${c.key}：${c.count} 筆，振幅 ${(c.high - c.low).toFixed(1)} MPa`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ clickLog || '（點一班）' }}</p>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="CandlestickChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="CandlestickChart" title="Events" :rows="events" />
          <ApiTable of="CandlestickChart" title="Slots" :rows="slots" />
          <ApiTable of="CandlestickChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>每期有很多筆量測、想同時看期內範圍與期與期的走勢時。要判斷製程是否穩定用 ControlChart（Xbar-R）；只看一條數值線用 TimeSeriesChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, CandlestickChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
// 溫度在目標 180 °C 附近波動（會拉回目標）；第 5、10、18 天各有一次異常
let prev = 180
const oven = Array.from({ length: 24 }, (_, i) => {
  const open = 180 + (prev - 180) * 0.6 + (rand(i, 1) - 0.5) * 1.5
  const close = 180 + (open - 180) * 0.5 + (rand(i, 2) - 0.5) * 4
  const spike = i === 9 ? 6 : i === 17 ? 5 : 0
  const dip = i === 4 ? 5 : 0
  const high = Math.max(open, close) + rand(i, 3) * 2 + spike
  const low = Math.min(open, close) - rand(i, 4) * 2 - dip
  prev = close
  return { day: `12/${String(i + 1).padStart(2, '0')}`, open: +open.toFixed(1), high: +high.toFixed(1), low: +low.toFixed(1), close: +close.toFixed(1) }
})
const picked = ref(null)
const range = ref(null)
const oCode = `<CandlestickChart
  v-model:selected="picked"
  :data="[{ day: '12/01', open: 179.2, high: 181.4, low: 177.9, close: 180.3 }, …]"
  period-field="day"                 // 開高低收欄位預設 open / high / low / close
  :upper-limit="186" :lower-limit="174" :target="180"
  :moving-average="5"
  v-model:range="range" range-selectable     // 拖曳選一段：['12/08', '12/14']
  show-amplitude :amplitude-limit="7"        // 下方加每天振幅的小圖
  unit="°C"
/>`

const shiftNames = ['1日早', '1日中', '1日晚', '2日早', '2日中', '2日晚', '3日早', '3日中', '3日晚', '4日早', '4日中', '4日晚']
const readings = shiftNames.flatMap((shift, si) =>
  Array.from({ length: 6 + (si % 3) * 2 }, (_, j) => ({ shift, pressure: +(90 + Math.sin(si / 2) * 2 + (rand(si * 10 + j, 5) - 0.5) * (si === 7 ? 14 : 6)).toFixed(1) })),
)
const clickLog = ref('')
const sCode = `<CandlestickChart
  :data="[{ shift: '1日早', pressure: 90.4 }, { shift: '1日早', pressure: 91.2 }, …]"
  mode="series" period-field="shift" value-field="pressure"
  :upper-limit="96" unit="MPa"
  @candle-click="(c) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: 'ohlc：每期一列；series：原始量測' },
  { name: 'mode', type: "'ohlc' | 'series'", def: "'ohlc'", desc: '資料是每期的開高低收，或原始量測（依期別彙總）' },
  { name: 'periodField', type: 'string', def: "'period'", desc: '期別欄位' },
  { name: 'openField / highField / lowField / closeField', type: 'string', def: "'open' / 'high' / 'low' / 'close'", desc: 'ohlc 模式的欄位；缺值的列略過，高低會擴到包含開收' },
  { name: 'valueField', type: 'string', def: "'value'", desc: 'series 模式的數值欄位' },
  { name: 'periods', type: 'string[]', def: '[]', desc: 'series 模式的期別順序；不給時依出現順序' },
  { name: 'upperLimit / lowerLimit', type: 'number | null', def: 'null', desc: '管制上下限；超出的期別以紅色標出並計數' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標線' },
  { name: 'movingAverage', type: 'number', def: '0', desc: '收值移動平均的期數（0 或 1 不畫）' },
  { name: 'upColor / downColor', type: 'string', def: "''（主色）", desc: '收高於開的填色、收低於開的外框色' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的期別（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'rangeSelectable', type: 'boolean', def: 'false', desc: '可拖曳選一段期間看彙總（開到收、最高最低、平均振幅、超出界限的期數）' },
  { name: 'range', type: '[string, string] | null', def: 'null', desc: '選取的一段 [起, 迄] 期別（v-model:range）' },
  { name: 'showAmplitude', type: 'boolean', def: 'false', desc: '下方加每期振幅（高 − 低）的小圖與平均線；總高度不變' },
  { name: 'amplitudeLimit', type: 'number | null', def: 'null', desc: '振幅上限；超過的期別在小圖標紅並計數（需要 showAmplitude）' },
  { name: 'width / height', type: 'number', def: '720 / 300', desc: '尺寸' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat / periodFormat', type: '(v) => string', def: 'null', desc: '數值、期別的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'Candle', type: '{ index, key, open, high, low, close, count, change, direction, breach, datum }', def: '—', desc: "change 是收 − 前一期收；direction：'up' / 'down' / 'flat'；breach：'upper' / 'lower' / 'both' / null" },
]
const events = [
  { name: 'candle-hover', params: '(candle: Candle | null)', desc: '滑過或鍵盤移到的期別；離開時為 null' },
  { name: 'candle-click', params: '(candle: Candle)', desc: '點一期或鍵盤 Enter（同時切換選取）' },
  { name: 'update:selected', params: '(period: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:range', params: '(range: [string, string] | null)', desc: '選取的一段改變（v-model）；拖曳放開後才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: Candle | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'candles()', type: '() => Candle[]', desc: '整理後的每一期' },
  { name: 'domain()', type: '() => [number, number]', desc: '數值軸範圍' },
  { name: 'setRange(range)', type: '(range: [string, string] | null) => void', desc: '指定一段期間；null 取消' },
  { name: 'rangeSummary()', type: '() => CandleSpanSummary | null', desc: '選取的一段的彙總；沒有選時為 null' },
  { name: 'jumpBreach(dir)', type: '(dir: 1 | -1) => void', desc: '跳到下一個（1）或上一個（−1）超出界限的期別' },
]
const fns = [
  { name: 'buildCandles(data, fields, limits?)', type: '→ Candle[]', def: '—', desc: '每期一列的資料（fields：periodField、openField、highField、lowField、closeField）' },
  { name: 'candlesFromSeries(data, options, limits?)', type: '→ Candle[]', def: '—', desc: '由原始量測依期別彙總（options：periodField、valueField、periods）' },
  { name: 'candleMovingAverage(candles, window)', type: '→ (number | null)[]', def: '—', desc: '收值移動平均' },
  { name: 'candleDomain(candles, extra?) / candleBreaches(candles) / widestCandle(candles)', type: '→ [number, number] / { upper, lower } / Candle | null', def: '—', desc: '數值軸範圍；超出界限的期數；振幅最大的一期' },
  { name: 'candleSpanSummary(candles, from, to)', type: '→ CandleSpanSummary | null', def: '—', desc: '一段期間（索引，含頭尾）的彙總：{ periods, open, close, change, highest, lowest, meanRange, breaches }' },
  { name: 'nextCandleBreach(candles, from, dir)', type: '→ number', def: '—', desc: '下一個超出界限的期別索引，到底後從另一端繼續；沒有時為 −1' },
]
</script>
