<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">PolarAreaChart 玫瑰圖</h1>
        <p class="text-lg text-content-secondary">
          每個區段的角度一樣大，數值決定往外伸多遠。適合有循環的類別：一天 24 小時、一週 7 天、一年 12 個月 ——
          哪個時段特別多一眼看出來，而且頭尾相接（23 時旁邊就是 0 時），不像長條圖被切成兩端。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="hours" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">24 小時異常分布</h2>
        <p class="text-sm text-content-secondary mb-4">
          上個月 SMT 線的停機異常，依發生時段與類型堆疊。夜班交接（7–8 時、19–20 時）明顯比較多。
          半徑預設用平方根刻度，讓<strong>面積</strong>與數值成正比；切到線性時大的區段會被誇大。
          點圖例隱藏某一類（<code>v-model:hidden-groups</code>）；滑過區段看各類數量；Tab 進圖後用方向鍵逐段查看（循環），Enter 選取。
          <code>selectable</code> 可以選一段連續時段：點起點，再按住 Shift 點終點（或 Shift + 方向鍵），
          從起點順時針算，<strong>可以跨過午夜</strong>（20 時 → 7 時就是整個夜班），下方顯示合計、佔比、與整體平均的差異。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="scale" :options="scaleOptions" aria-label="半徑刻度" size="xs" />
          <ChptSwitch v-model="showAverage" label="平均線" size="sm" />
          <ChptButton size="sm" is-outline @click="range = [8, 19]">日班</ChptButton>
          <ChptButton size="sm" is-outline @click="range = [20, 7]">夜班</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <PolarAreaChart
            v-model:hidden-groups="hidden"
            v-model:range="range"
            selectable
            :data="hourly"
            :order="hours"
            :group-order="types"
            :scale="scale"
            :show-average="showAverage"
            :size="420"
            title="停機異常（依時段，上月）"
            unit="次"
            :auto-resize="true"
            @sector-click="(s) => (log = `${s.label}：${s.total} 次（${s.parts.map((p) => `${p.group} ${p.value}`).join('、')}）`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">
            {{ log || '（點一個時段）' }}<span v-if="hidden.length"> · 隱藏：{{ hidden.join('、') }}</span>
          </p>
        </div>
        <ChptCodeBlock class="mt-4" :code="hCode" />
      </section>

      <section id="weekday" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">一週虛驚事件</h2>
          <p class="text-sm text-content-secondary mb-4">
            沒有分組時整個區段一個顏色。<code>inner-radius</code> 在中間留空，<code>start-angle</code> 轉動起點。
            週一與週五最多 —— 假期前後是需要加強宣導的時段。
          </p>
          <div class="grid gap-4 grid-cols-1 md:grid-cols-2">
            <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <PolarAreaChart :data="weekly" :order="days" :inner-radius="0.3" :size="320" title="虛驚事件（今年，依星期）" unit="件" show-average :auto-resize="true" />
            </div>
            <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
              <PolarAreaChart :data="monthly" :order="months" :start-angle="-15" :size="320" title="客訴件數（依月份）" unit="件" :colors="{ '': 'rgb(var(--t-chart-3))' }" :auto-resize="true" />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="wCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="PolarAreaChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="PolarAreaChart" title="Events" :rows="events" />
          <ApiTable of="PolarAreaChart" title="Slots" :rows="slots" />
          <ApiTable of="PolarAreaChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>玫瑰圖只適合有循環的類別；沒有順序的類別（部門、機台）請用長條圖 —— 比長度比面積準。
            分組建議不超過 5 類，外圈的組比較難比較，最想比的放最內圈（<code>group-order</code> 的第一個）。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ChptSegmented, ChptSwitch, PolarAreaChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const hours = Array.from({ length: 24 }, (_, h) => `${h}時`)
const types = ['設備', '物料', '品質']
// 交接班前後最多、午夜後少
const base = [3, 2, 2, 1, 1, 2, 4, 11, 9, 5, 4, 3, 6, 5, 4, 4, 5, 6, 7, 12, 8, 5, 4, 3]
const hourly = hours.flatMap((h, i) => [
  { label: h, value: base[i], group: '設備' },
  { label: h, value: Math.round(base[i] * 0.6 + (i % 3)), group: '物料' },
  { label: h, value: Math.round(base[i] * 0.3 + ((i * 7) % 4)), group: '品質' },
])
const scale = ref('sqrt')
const scaleOptions = [
  { label: '平方根（面積）', value: 'sqrt' },
  { label: '線性', value: 'linear' },
]
const showAverage = ref(true)
const hidden = ref([])
const range = ref([20, 7])
const log = ref('')
const hCode = `<PolarAreaChart
  v-model:hidden-groups="hidden"
  :data="[{ label: '0時', value: 3, group: '設備' }, …]"   // 同一時段、同一類多筆會加總
  :order="['0時', '1時', …, '23時']" :group-order="['設備', '物料', '品質']"
  scale="sqrt" show-average unit="次" auto-resize
  selectable v-model:range="range"   // [20, 7]：20 時順時針到 7 時（索引，含兩端）
  @sector-click="(s) => …"   // s = { label, index, total, share, parts }
/>`

const days = ['週一', '週二', '週三', '週四', '週五', '週六', '週日']
const weekly = [18, 11, 9, 10, 16, 6, 3].map((value, i) => ({ label: days[i], value }))
const months = Array.from({ length: 12 }, (_, i) => `${i + 1} 月`)
const monthly = [4, 3, 6, 5, 8, 12, 14, 11, 7, 5, 4, 6].map((value, i) => ({ label: months[i], value }))
const wCode = `<PolarAreaChart :data="weekly" :order="['週一', …, '週日']" :inner-radius="0.3" show-average unit="件" />
<PolarAreaChart :data="monthly" :start-angle="-15" :colors="{ '': 'rgb(var(--t-chart-3))' }" />`

const props = [
  { name: 'data', type: 'PolarAreaDatum[]', def: '—', desc: '{ label, value, group? }；同一區段同一組多筆會加總，非數值與負數視為 0' },
  { name: 'order', type: 'string[]', def: '[]', desc: '區段順序；資料沒有的區段也畫出（值為 0），沒列到的依出現順序接在後面' },
  { name: 'groupOrder', type: 'string[]', def: '[]', desc: '組別順序（由內往外堆疊）' },
  { name: 'colors', type: 'Record<string, string>', def: '{}', desc: '依組名指定顏色；沒有分組時用空字串當鍵' },
  { name: 'hiddenGroups', type: 'string[]', def: '[]', desc: '隱藏的組（v-model:hidden-groups）；至少留一組' },
  { name: 'scale', type: "'sqrt' | 'linear'", def: "'sqrt'", desc: '半徑刻度：sqrt 面積與數值成正比（建議）、linear 半徑與數值成正比' },
  { name: 'innerRadius', type: 'number', def: '0.1', desc: '內圈半徑佔外圈的比例（0～0.6）' },
  { name: 'startAngle', type: 'number', def: '0', desc: '第一個區段的起始角度（度，0 = 正上方、順時針）' },
  { name: 'size', type: 'number', def: '360', desc: '直徑上限（px）；不超過容器寬度' },
  { name: 'showGrid', type: 'boolean', def: 'true', desc: '刻度圈、分隔線與刻度數字' },
  { name: 'showAverage', type: 'boolean', def: 'false', desc: '虛線圈：各區段合計的平均' },
  { name: 'selectable', type: 'boolean', def: 'false', desc: '可以選取連續區段：點一段選取（再點取消），Shift + 點或 Shift + ← → 延伸終點；Esc 先關提示、再清除選取' },
  { name: 'range', type: '[number, number] | null', def: 'null', desc: '選取的區間 [起, 迄]（v-model:range）；區段索引、含兩端、順時針，迄小於起時跨過頭尾。索引超出範圍時當作沒選' },
  { name: 'width', type: 'number', def: '480', desc: '寬度（autoResize 時忽略）' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '數值格式' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建 tooltip（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'PolarAreaDatum', type: '{ label, value, group? }', def: '—', desc: '任何一筆有 group 就視為分組，顯示圖例' },
  { name: 'PolarAreaSectorEvent', type: '{ label, index, total, share, parts }', def: '—', desc: 'total 只算顯示中的組；share 佔全部區段合計；parts = [{ group, value, start, end }]' },
]
const events = [
  { name: 'sector-click', params: '(s: PolarAreaSectorEvent)', desc: '點區段或鍵盤 Enter' },
  { name: 'sector-hover', params: '(s: PolarAreaSectorEvent | null)', desc: '滑過區段或鍵盤移動；離開時為 null' },
  { name: 'update:hiddenGroups', params: '(names: string[])', desc: '點圖例後隱藏的組（v-model）' },
  { name: 'update:range', params: '(range: [number, number] | null)', desc: '選取的區間改變（v-model）；資料更新後這一段換了位置時送出新的位置，都不在了或被別的項目隔開時為 null' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [
  { name: 'tooltip', params: '{ tooltipData: PolarAreaSectorEvent | null, tooltipVisible: boolean }', desc: '自訂 tooltip' },
]
const methods = [
  { name: 'sectors()', type: '() => PolarAreaSector[]', desc: '各區段的合計與堆疊（只含顯示中的組）' },
  { name: 'hiddenGroups()', type: '() => string[]', desc: '隱藏的組名' },
  { name: 'setRange(range)', type: '([number, number] | null) => void', desc: '設定或清除選取的區間' },
  { name: 'rangeSummary()', type: '() => PolarAreaRangeSummary | null', desc: '選取區間的合計、佔比、平均與整體平均的差異' },
]
const fns = [
  { name: 'polarAreaSectors(data, { order?, groupOrder?, hidden? })', type: '→ PolarAreaResult', def: '—', desc: '{ sectors, groups, max }' },
  { name: 'polarRadius(value, max, inner, outer, scale?)', type: '→ number', def: '—', desc: '數值換半徑；sqrt 時環的面積與數值成正比' },
  { name: 'polarAngles(i, n, startAngle?)', type: '→ { a0, a1, mid }', def: '—', desc: '第 i 個區段的角度（弧度）' },
  { name: 'polarTicks(max, count?)', type: '→ number[]', def: '—', desc: '好讀的刻度值' },
  { name: 'polarRangeIndices(range, n)', type: '→ number[]', def: '—', desc: '區間內的索引（順時針，可跨過頭尾）' },
  { name: 'summarizePolarRange(sectors, range)', type: '→ PolarAreaRangeSummary | null', def: '—', desc: '{ from, to, indices, count, total, share, mean, overallMean, vsAverage }' },
]
</script>
