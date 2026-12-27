<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">CyclePlotChart 週期子序列圖</h1>
        <p class="text-lg text-content-secondary">
          把時間序列依「週期內的位置」分組：一月～十二月、週一～週日、早中晚班。每組畫一小段折線（跨年、跨週的變化）加一條平均線，
          同時看得出季節性（哪個月平均最高）與每組自己的趨勢（三月逐年變差），比一條長長的折線好讀。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="monthly" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">每月客訴件數（近三年）</h2>
        <p class="text-sm text-content-secondary mb-4">
          每個月一組，組內三個點依年份排列；橫線是該月三年平均，實心點是最新一年（<code>highlight-latest</code>）。
          <strong>滑過一點</strong>，同一年在所有月份的點一起放大，看出那一年的季節形狀；<strong>點一組選取</strong>（<code>v-model:selected</code>）。
          Tab 進圖後 ← → 逐點、↑ ↓ 跳到相鄰月份的同一年、Enter 選取、Esc 依序關閉提示、取消比較。
          虛線是各月自己的<strong>趨勢</strong>（<code>show-trend</code>），標題列寫出上升、下降最多的月份；月份下方是<strong>季節指數</strong>（<code>show-index</code>，100 是一般水準）。
          用選單<strong>比較兩年</strong>（<code>comparable</code>、<code>v-model:compare</code>）：每個月上方寫出變化，客訴增加是壞事，所以 <code>higher-is-better</code> 設為 false，增加標紅。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <CyclePlotChart
            v-model:selected="picked"
            v-model:compare="compare"
            comparable
            :higher-is-better="false"
            show-trend
            show-index
            :height="320"
            :data="complaints"
            cycle-field="month"
            order-field="year"
            value-field="count"
            :cycle-order="months"
            :reference="20"
            title="客訴件數"
            unit="件"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong>（紅色虛線是每月 20 件的目標）</p>
        <ChptCodeBlock class="mt-4" :code="mCode" />
      </section>

      <section id="weekday" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">星期 × 週次：停機分鐘</h2>
          <p class="text-sm text-content-secondary mb-4">
            週期不一定是年：這裡每組是星期幾、組內是近 6 週。<code>order-format</code> 改寫週次的顯示文字；
            <code>point-hover</code> 帶回滑到的點（含該組平均與首尾變化）。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CyclePlotChart
              :data="downtime"
              cycle-field="day"
              order-field="week"
              value-field="minutes"
              :order-format="(w) => `第 ${w} 週`"
              :height="240"
              title="停機分鐘"
              unit="分"
              :auto-resize="true"
              @point-hover="(p) => (hoverLog = p ? `${p.cycle} 第 ${p.order} 週：${p.value} 分（該組平均 ${p.mean?.toFixed(0)} 分）` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到一個點）' }}</p>
          <ChptCodeBlock class="mt-4" :code="wCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="CyclePlotChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="CyclePlotChart" title="Events" :rows="events" />
          <ApiTable of="CyclePlotChart" title="Slots" :rows="slots" />
          <ApiTable of="CyclePlotChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>有明顯週期（月、星期、班別）且想同時看季節性與趨勢時。只看一條時間線用 TimeSeriesChart；只看各組平均用長條圖。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, CyclePlotChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
const base = [14, 11, 16, 15, 18, 22, 26, 25, 19, 16, 15, 21]
const complaints = ['2024', '2025', '2026'].flatMap((year, yi) =>
  months.map((month, mi) => ({ year, month, count: Math.round(base[mi] + (mi === 2 ? yi * 5 : mi === 6 ? -yi * 3 : yi - 1) + ((mi * 7 + yi * 3) % 5) - 2) })),
)
const picked = ref(null)
const compare = ref(['2024', '2026'])
const mCode = `<CyclePlotChart
  v-model:selected="picked"          // 點一組選取
  :data="[{ year: '2024', month: '1月', count: 14 }, …]"
  cycle-field="month" order-field="year" value-field="count"
  :cycle-order="['1月', '2月', …, '12月']"
  :reference="20" unit="件"
  show-trend show-index                        // 各月趨勢線；季節指數
  v-model:compare="compare" comparable         // ['2024', '2026']：每個月的變化
  :higher-is-better="false"                    // 增加標紅、減少標綠
/>`

const days = ['週一', '週二', '週三', '週四', '週五', '週六']
const downtime = [1, 2, 3, 4, 5, 6].flatMap((week) =>
  days.map((day, di) => ({ week: String(week), day, minutes: 30 + di * 6 + (di === 0 ? 25 - week * 3 : 0) + ((week * 5 + di * 11) % 13) })),
)
const hoverLog = ref('')
const wCode = `<CyclePlotChart :data="downtime" cycle-field="day" order-field="week" value-field="minutes"
  :order-format="(w) => \`第 \${w} 週\`" unit="分" @point-hover="(p) => …" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每筆一個值；非數字的值略過' },
  { name: 'cycleField / orderField / valueField', type: 'string', def: "'cycle' / 'order' / 'value'", desc: '週期內位置（月份、星期）、週期序（年份、週次）、數值欄位' },
  { name: 'cycleOrder / orders', type: 'string[]', def: '[]', desc: '組的順序、期的順序；不給時依出現順序（最後一期當作最新）' },
  { name: 'showMean', type: 'boolean', def: 'true', desc: '畫每組的平均線' },
  { name: 'highlightLatest', type: 'boolean', def: 'true', desc: '最新一期的點實心強調' },
  { name: 'reference', type: 'number | null', def: 'null', desc: '參考線（目標）' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的組（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'showTrend', type: 'boolean', def: 'false', desc: '每組畫直線趨勢（最小平方法），標題列寫出上升、下降最多的組' },
  { name: 'showIndex', type: 'boolean', def: 'false', desc: '組名下方寫季節指數：該組平均 ÷ 各組平均的平均 × 100；平均不是正數時不顯示' },
  { name: 'compare', type: '[string, string] | null', def: 'null', desc: '比較的兩期 [起點, 終點]（v-model:compare）；每組上方寫出變化，面板太窄時只在提示框顯示' },
  { name: 'comparable', type: 'boolean', def: 'false', desc: '顯示選擇比較期別的選單' },
  { name: 'higherIsBetter', type: 'boolean | null', def: 'null', desc: '比較時增加是好（綠）還是壞（紅）；null 不分好壞' },
  { name: 'width / height', type: 'number', def: '720 / 280', desc: '尺寸' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / valueLabel / unit', type: 'string', def: "''", desc: '標題／數值軸名稱／單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'cycleFormat / orderFormat', type: '(s: string) => string', def: 'null', desc: '組名、期名的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'CyclePanel', type: '{ index, key, points, mean, min, max, change }', def: '—', desc: 'points 依期排列；change 是最後一點減第一點' },
  { name: 'CyclePointEvent', type: '{ cycle, order, value, mean, change, datum }', def: '—', desc: 'mean、change 是該組的平均與首尾變化' },
]
const events = [
  { name: 'point-hover', params: '(point: CyclePointEvent | null)', desc: '滑過或鍵盤移到的點；離開時為 null' },
  { name: 'panel-click', params: '(panel: CyclePanel)', desc: '點一組或鍵盤 Enter（同時切換選取）' },
  { name: 'update:selected', params: '(cycle: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:compare', params: '(compare: [string, string] | null)', desc: '比較的兩期改變（v-model）；兩邊都選好才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: CyclePointEvent | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'panels()', type: '() => CyclePanel[]', desc: '分組後的面板' },
  { name: 'domain()', type: '() => [number, number]', desc: '數值軸範圍' },
  { name: 'trends()', type: '() => CycleTrend[]', desc: '每組的直線趨勢；沒有開 showTrend 時為空陣列' },
  { name: 'setCompare(compare)', type: '(compare: [string, string] | null) => void', desc: '指定比較的兩期；null 取消' },
  { name: 'comparison()', type: '() => CycleComparison | null', desc: '比較的結果：{ items, mean, up, down, largest }' },
]
const fns = [
  { name: 'cyclePanels(data, options)', type: '→ CyclePanel[]', def: '—', desc: '依週期內位置分組（options：cycleField、orderField、valueField、cycleOrder、orders）' },
  { name: 'cycleOrders(data, options)', type: '→ string[]', def: '—', desc: '期的順序' },
  { name: 'cycleDomain(panels, extra?) / cycleExtremes(panels)', type: '→ [number, number] / { high, low }', def: '—', desc: '數值軸範圍；平均最高與最低的組' },
  { name: 'cycleTrends(panels, orders)', type: '→ CycleTrend[]', def: '—', desc: '每組的直線趨勢 { key, slope, start, end }；少於兩點的組略過' },
  { name: 'cycleIndexes(panels)', type: '→ (number | null)[]', def: '—', desc: '季節指數（100 是一般水準）' },
  { name: 'cycleCompare(panels, from, to)', type: '→ CycleComparison | null', def: '—', desc: '兩期之間各組的變化；沒有一組兩期都有值時為 null' },
  { name: 'cycleStep(panels, p, i, move)', type: '→ { p, i }', def: '—', desc: "鍵盤移動：'prev' / 'next' 逐點、'prevPanel' / 'nextPanel' 跳到相鄰組的同一期" },
]
</script>
