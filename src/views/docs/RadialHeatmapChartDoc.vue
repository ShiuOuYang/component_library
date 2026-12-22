<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">RadialHeatmapChart 環狀熱度圖</h1>
        <p class="text-lg text-content-secondary">
          把有循環性的兩個維度排成同心圓：扇區是一天的 24 小時或一年的 12 個月（從 12 點方向順時針），圈是星期、產線或年份（內到外）。
          顏色越深數值越高，看警報、停機、不良集中在哪個時段；首尾相接，跨午夜的集中也不會被切成兩半。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="alarms" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">一週的設備警報時段</h2>
        <p class="text-sm text-content-secondary mb-4">
          每筆是一次警報（時間與星期），不給 <code>value-field</code> 就計算筆數。標題列寫出最高的格子，中心顯示合計或滑過的格子。
          <strong>點星期按鈕</strong>強調整圈、<strong>點外圈的時刻</strong>強調整個時段、<strong>點色階圖例</strong>只看某一級、<strong>點格子</strong>選取（<code>v-model:selected</code>）。
          Tab 進圖後 ← → 換時段、↑ ↓ 換星期（↑ 往外）、Enter 選取、Esc 依序關閉提示、取消選段、清選取、清強調。
          用選單<strong>選一段時段</strong>（<code>span-selectable</code>，鍵盤用 Shift + ← →），可以跨過午夜：這裡先選了夜班 22 時～5 時，列出佔比與「平均分布時應佔多少」。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 540px">
          <RadialHeatmapChart
            v-model:selected="picked"
            v-model:span="span"
            span-selectable
            :data="alarms"
            ring-field="day"
            sector-field="hour"
            :rings="days"
            :sectors="hours"
            :sector-format="(h) => `${h} 時`"
            title="壓縮機警報"
            unit="次"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          選取：<strong class="text-content-primary">{{ picked ? `${picked.ring} ${picked.sector} 時` : '（無）' }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="aCode" />
      </section>

      <section id="months" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">逐年比較：每月停機時數</h2>
          <p class="text-sm text-content-secondary mb-4">
            扇區換成 12 個月、圈換成年份，同一格有多筆時依 <code>aggregate</code> 彙總，右上角可切換加總、平均、最大值或筆數（<code>aggregate-switchable</code>）。
            可以自訂色階顏色與級數；缺資料的格子留白。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">級數：</span>
            <ChptButton v-for="n in [3, 5, 7]" :key="n" size="sm" :class="levels === n ? '' : 'is-outline'" @click="levels = n">{{ n }}</ChptButton>
            <ChptButton size="sm" :class="warm ? '' : 'is-outline'" @click="warm = !warm">暖色</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light" style="height: 420px">
            <RadialHeatmapChart
              :data="downtime"
              ring-field="year"
              sector-field="month"
              value-field="hours"
              v-model:aggregate="agg"
              aggregate-switchable
              :sectors="months"
              :levels="levels"
              :colors="warm ? warmColors.slice(0, levels) : null"
              :inner-radius="0.35"
              :sector-format="(m) => `${m} 月`"
              :value-format="(v) => v.toFixed(1)"
              title="停機時數"
              unit="小時"
              :auto-resize="true"
              @cell-hover="(c) => (hoverLog = c ? `${c.ring} 年 ${c.sector} 月：${c.count} 筆紀錄` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到格子上）' }}</p>
          <ChptCodeBlock class="mt-4" :code="mCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="RadialHeatmapChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="RadialHeatmapChart" title="Events" :rows="events" />
          <ApiTable of="RadialHeatmapChart" title="Slots" :rows="slots" />
          <ApiTable of="RadialHeatmapChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>時段有循環性、想一眼看出集中在哪裡時。要精確比較數值用 PunchCardChart 或一般的熱度圖；看整年每一天用 CalendarHeatmap；
            只有一個維度（例如 24 小時的件數）用 RadialBarChart 或 PolarAreaChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, RadialHeatmapChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

const days = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']
const hours = Array.from({ length: 24 }, (_, h) => String(h))
// 平日早班開機（7～9 時）與夜間除霜（1～3 時）警報較多，週末較少
const alarms = days.flatMap((day, di) =>
  hours.flatMap((hour, h) => {
    const weekend = di >= 5
    let rate = 0.6
    if (h >= 7 && h <= 9) rate += weekend ? 1 : 4.5
    if (h >= 1 && h <= 3) rate += 2.2
    if (h === 14 && di === 2) rate += 5
    const n = Math.floor(rate * (0.4 + rand(di * 24 + h, 3) * 1.2))
    return Array.from({ length: n }, (_, k) => ({ id: `${di}-${h}-${k}`, day, hour }))
  })
)
const picked = ref(null)
const span = ref(['22', '5'])
const aCode = `<RadialHeatmapChart
  v-model:selected="picked"            // { ring, sector }
  v-model:span="span" span-selectable  // ['22', '5']：順時針，可跨過午夜
  :data="[{ day: '週一', hour: '7' }, …]"  // 每筆一次警報
  ring-field="day"                     // 圈：內到外
  sector-field="hour"                  // 扇區：從 12 點方向順時針
  :rings="['週一', …, '週日']"
  :sectors="['0', '1', …, '23']"
  :sector-format="(h) => \`\${h} 時\`"
  unit="次"
/>`

const months = Array.from({ length: 12 }, (_, m) => String(m + 1))
const years = ['2023', '2024', '2025']
// 夏季停機較多；每月 2～4 筆停機紀錄；2023 年 3 月沒有資料
const downtime = years.flatMap((year, yi) =>
  months.flatMap((month, mi) => {
    if (yi === 0 && mi === 2) return []
    const summer = mi >= 5 && mi <= 8 ? 2.5 : 1
    const n = 2 + Math.floor(rand(yi * 12 + mi, 7) * 3)
    return Array.from({ length: n }, (_, k) => ({ year, month, hours: +(summer * (1 + rand(yi * 40 + mi * 3 + k, 9) * 3) * (1 - yi * 0.15)).toFixed(1) }))
  })
)
const agg = ref('sum')
const levels = ref(5)
const warm = ref(false)
const warmColors = ['#fef3c7', '#fde68a', '#fbbf24', '#f59e0b', '#d97706', '#b45309', '#78350f']
const hoverLog = ref('')
const mCode = `<RadialHeatmapChart
  :data="[{ year: '2024', month: '7', hours: 6.4 }, …]"
  ring-field="year"
  sector-field="month"
  value-field="hours"
  v-model:aggregate="agg"              // sum / mean / max / count
  aggregate-switchable                 // 標題列切換彙總方式
  :levels="5"
  :colors="['#fef3c7', …]"             // 淺到深，數量決定級數
  @cell-hover="(cell) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '明細或彙總資料；圈或扇區欄位是空值的列略過' },
  { name: 'ringField / sectorField', type: 'string', def: "'ring' / 'sector'", desc: '圈（內到外）與扇區（從 12 點方向順時針）的欄位' },
  { name: 'valueField', type: 'string', def: "''", desc: '數值欄位；不給時計算筆數' },
  { name: 'aggregate', type: "'sum' | 'mean' | 'count' | 'max' | null", def: 'null', desc: '同一格多筆時的彙總（v-model:aggregate）；null 時有數值欄位用 sum、否則 count' },
  { name: 'aggregateSwitchable', type: 'boolean', def: 'false', desc: '標題列顯示加總、平均、最大、筆數的切換（需要 valueField）' },
  { name: 'spanSelectable', type: 'boolean', def: 'false', desc: '可選一段連續的扇區，列出合計、佔比與平均分布時的比例（平均與最大則和其他時段比）' },
  { name: 'span', type: '[string, string] | null', def: 'null', desc: '選取的一段 [起, 迄] 扇區，順時針、可跨過起點（v-model:span）；需要 spanSelectable' },
  { name: 'rings / sectors', type: 'string[]', def: '[]', desc: '圈、扇區的順序；沒列到的依出現順序接在後面' },
  { name: 'levels', type: 'number', def: '5', desc: '色階級數（給 colors 時以 colors 長度為準）' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各級顏色（淺到深）；預設用主題色深淺' },
  { name: 'innerRadius', type: 'number', def: '0.3', desc: '內圈半徑佔外半徑的比例（0.1～0.7），中間顯示合計' },
  { name: 'selected', type: '{ ring, sector } | null', def: 'null', desc: '選取的格子（v-model:selected）' },
  { name: 'showLegend', type: 'boolean', def: 'true', desc: '色階圖例（可點選只看某一級）' },
  { name: 'width / height', type: 'number', def: '520 / 420', desc: '尺寸（高度不含標題列與圖例）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器大小（容器沒有固定高度時用 height）／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v) => string', def: 'null', desc: '數值顯示文字' },
  { name: 'sectorFormat', type: '(sector) => string', def: 'null', desc: "扇區標籤文字，例如 '14' → '14 時'" },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'RadialCell', type: '{ ring, sector, ri, si, value, count, n, rows }', def: '—', desc: 'value 為 null 表示沒有資料；n 是有數值的列數；rows 是落在這格的原始資料' },
  { name: 'RadialHeatmapResult', type: '{ rings, sectors, cells, ringTotals, sectorTotals, total, aggregate, domain }', def: '—', desc: 'cells 依 ri × 扇區數 + si 排列；ringTotals、sectorTotals、total 用同一種方式彙總（平均模式是全部資料的平均）' },
  { name: 'RadialHeatmapTooltip', type: '{ ring, sector, value, count, ringShare, cell }', def: '—', desc: 'tooltip 插槽拿到的資料；ringShare 是佔該圈合計的比例' },
]
const events = [
  { name: 'cell-hover', params: '(cell: RadialCell | null)', desc: '滑過或鍵盤移到的格子；離開時為 null' },
  { name: 'cell-click', params: '(cell: RadialCell)', desc: '點擊或 Enter' },
  { name: 'ring-click', params: '(ring: string)', desc: '點圈按鈕' },
  { name: 'sector-click', params: '(sector: string)', desc: '點扇區標籤' },
  { name: 'update:selected', params: '(value: { ring, sector } | null)', desc: '選取改變（v-model）' },
  { name: 'update:aggregate', params: "(aggregate: 'sum' | 'mean' | 'max' | 'count')", desc: '切換彙總方式（v-model）' },
  { name: 'update:span', params: '(span: [string, string] | null)', desc: '選取的時段改變（v-model）；兩邊都選好才發出' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: RadialHeatmapTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'result()', type: '() => RadialHeatmapResult', desc: '彙總後的圈、扇區與格子' },
  { name: 'setAggregate(aggregate) / setSpan(span)', type: '(value) => void', desc: '切換彙總方式／指定一段扇區（null 取消）' },
  { name: 'spanSummary()', type: '() => RadialSpanSummary | null', desc: '選取的一段：{ sectors, value, rest, share, expected, rings }' },
]
const fns = [
  { name: 'radialHeatmap(data, options)', type: '→ RadialHeatmapResult', def: '—', desc: 'options：ringField、sectorField、valueField、aggregate、rings、sectors' },
  { name: 'peakCell(result)', type: '→ RadialCell | null', def: '—', desc: '值最大的格子' },
  { name: 'sectorShare(result, si)', type: '→ number', def: '—', desc: '某扇區佔全部的比例' },
  { name: 'radialSpan(result, from, to)', type: '→ RadialSpanSummary | null', def: '—', desc: '從扇區 from 順時針到 to（索引，含頭尾）的彙總' },
  { name: 'combineCells(cells, aggregate)', type: '→ number | null', def: '—', desc: '把幾格合成一個數字：加總與筆數相加、平均依筆數加權、最大取最大值' },
]
</script>
