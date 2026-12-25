<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">EventDropChart 事件時間軸</h1>
        <p class="text-lg text-content-secondary">
          每一列是一個來源（機台、產線、站點），每個點是一筆事件（警報、停機、換線、客訴），依類型上色。上方的密度條是全部時間的事件數，
          最密集的一段用警示色標出。在密度條或主圖<strong>拖曳框選</strong>就放大到那段時間，看得出事件是不是集中在某個時段、某幾台機台，以及先後順序。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="alarms" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">SMT 線三天的機台警報</h2>
        <p class="text-sm text-content-secondary mb-4">
          六台機台、四種警報。第二天下午貼片機 M3 的真空不足警報密集出現，密度條上那一段標成橘色，<strong>點那一根</strong>直接放大。
          <strong>滑過事件</strong>看時間與距同一台上一筆的間隔，<strong>點事件</strong>選取（<code>v-model:selected</code>），範圍可以 <code>v-model:range</code>。
          Tab 進圖後 ← → 逐筆、↑ ↓ 換機台、Enter 選取、+ − 以目前這一筆為中心縮放、0 顯示全部、Esc 依序關閉提示、清選取、回到全部時間。
          橘色膠囊是<strong>連續密集</strong>的警報（<code>burst</code>：同一台 30 分鐘內 4 筆以上），‹ › 或 n / p 逐段放大；
          放大後比較這段與其他時間的發生頻率（<code>show-rate</code>）；選取一筆後標出前後 60 分鐘還發生了什麼、
          別台最近的前一筆是什麼（<code>related-minutes</code>）；「筆數」把警報最多的機台排到最上面（<code>sortable</code>）。
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-2 text-sm text-content-secondary">
          <span>快速範圍：</span>
          <ChptButton v-for="d in [0, 1, 2]" :key="d" size="sm" class="is-outline" @click="range = [DAY0 + d * DAY, DAY0 + (d + 1) * DAY]">第 {{ d + 1 }} 天</ChptButton>
          <ChptButton size="sm" class="is-outline" @click="range = null">全部</ChptButton>
        </div>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <EventDropChart
            v-model:range="range"
            v-model:selected="picked"
            v-model:sort="sort"
            :burst="{ count: 4, minutes: 30 }"
            :related-minutes="60"
            show-rate
            sortable
            :data="alarms"
            time-field="at"
            source-field="machine"
            type-field="type"
            label-field="code"
            :sources="machines"
            :types="types"
            title="SMT 線警報"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">選取：<strong class="text-content-primary">{{ picked === null ? '（無）' : `${alarms[picked].machine} ${alarms[picked].code}` }}</strong></p>
        <ChptCodeBlock class="mt-4" :code="aCode" />
      </section>

      <section id="shifts" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">依類型篩選：一週的停機與換線</h2>
          <p class="text-sm text-content-secondary mb-4">
            點圖例可以隱藏某一類事件（例如先把計畫性的換線藏起來，只看非計畫停機），圖下方的筆數、最多的產線與最密集時段都會跟著重算。
            <code>time-format</code> 可以自訂提示與圖下方統計的時間文字。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <EventDropChart
              :data="stops"
              time-field="t"
              source-field="line"
              type-field="kind"
              :bins="42"
              :colors="stopColors"
              title="產線停機紀錄"
              :time-format="weekFormat"
              :auto-resize="true"
              @type-toggle="(type, visible) => (toggleLog = `${visible ? '顯示' : '隱藏'} ${type}`)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ toggleLog || '（點圖例試試）' }}</p>
          <ChptCodeBlock class="mt-4" :code="sCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="EventDropChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="EventDropChart" title="Events" :rows="events" />
          <ApiTable of="EventDropChart" title="Slots" :rows="slots" />
          <ApiTable of="EventDropChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>大量「時間點」事件依來源比較。事件有開始與結束（運轉、待機、停機的區間）用 StateTimeline；
            看事件數隨時間的趨勢用 TimeSeriesChart；看一週幾點最常發生用 PunchCardChart 或 RadialHeatmapChart。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, EventDropChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const HOUR = 3600000
const DAY = 24 * HOUR
const DAY0 = new Date(2026, 2, 2).getTime()

const machines = ['印刷機 P1', 'SPI', '貼片機 M1', '貼片機 M2', '貼片機 M3', '回焊爐 R1']
const types = ['過溫', '卡料', '真空不足', '門開啟']
const codeOf = { 過溫: 'E101', 卡料: 'E205', 真空不足: 'E310', 門開啟: 'E401' }
const alarms = []
machines.forEach((machine, mi) => {
  const n = 10 + Math.round(rand(mi, 1) * 10)
  for (let i = 0; i < n; i++) {
    const type = types[Math.floor(rand(mi * 40 + i, 2) * (machine.startsWith('回焊') ? 1 : machine.startsWith('貼片') ? 4 : 2)) % 4]
    alarms.push({ machine, type, code: codeOf[type], at: DAY0 + rand(mi * 40 + i, 3) * 3 * DAY })
  }
})
// 第二天 14:00～16:30 M3 真空不足密集發生
for (let i = 0; i < 14; i++) alarms.push({ machine: '貼片機 M3', type: '真空不足', code: 'E310', at: DAY0 + DAY + 14 * HOUR + rand(i, 7) * 2.5 * HOUR })
const range = ref(null)
const picked = ref(null)
const sort = ref('default')
const aCode = `<EventDropChart
  v-model:range="range"                // [開始毫秒, 結束毫秒] | null
  v-model:selected="picked"            // 選取的資料列索引
  v-model:sort="sort" sortable         // 'default' | 'count'
  :burst="{ count: 4, minutes: 30 }"   // 同一台 30 分鐘內 4 筆以上
  :related-minutes="60" show-rate      // 選取後看前後 60 分鐘；放大時比較發生頻率
  :data="[{ machine: '貼片機 M3', type: '真空不足', code: 'E310', at: 1772431200000 }, …]"
  time-field="at"                      // Date、毫秒或可解析的字串
  source-field="machine"               // 分列
  type-field="type"                    // 上色
  label-field="code"
  :sources="['印刷機 P1', 'SPI', …]"    // 列的順序
/>`

const lines = ['A 線', 'B 線', 'C 線', 'D 線']
const stops = []
lines.forEach((line, li) => {
  for (let d = 0; d < 7; d++) {
    // 每班換線一次（8:00、20:00 附近）
    for (const h of [8, 20]) if (rand(li * 20 + d, h) > 0.25) stops.push({ line, kind: '換線', t: DAY0 + d * DAY + (h + rand(li, d + h) * 0.8) * HOUR })
    const k = Math.round(rand(li * 7 + d, 5) * (li === 2 ? 5 : 2))
    for (let j = 0; j < k; j++) stops.push({ line, kind: rand(li * 50 + d * 7 + j, 6) > 0.35 ? '非計畫停機' : '待料', t: DAY0 + d * DAY + rand(li * 50 + d * 7 + j, 8) * DAY })
  }
})
const stopColors = ['#dc2626', '#94a3b8', '#d97706']
const WEEK = ['日', '一', '二', '三', '四', '五', '六']
const weekFormat = (d) => `週${WEEK[d.getDay()]} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const toggleLog = ref('')
const sCode = `<EventDropChart
  :data="stops"
  time-field="t"
  source-field="line"
  type-field="kind"
  :bins="42"                           // 密度條箱數（一週 → 每 4 小時一箱）
  :colors="['#dc2626', '#94a3b8', '#d97706']"
  :time-format="(d) => \`週\${'日一二三四五六'[d.getDay()]} \${d.getHours()}:…\`"
  @type-toggle="(type, visible) => …"
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一筆事件；時間無法解析的列略過' },
  { name: 'timeField', type: 'string', def: "'time'", desc: '時間欄位：Date、毫秒或可解析的字串' },
  { name: 'sourceField', type: 'string', def: "'source'", desc: '分列的欄位' },
  { name: 'typeField', type: 'string', def: "''", desc: '上色的欄位；有兩種以上時顯示可切換的圖例' },
  { name: 'labelField', type: 'string', def: "''", desc: '事件名稱欄位（提示的標題）；沒有時用類型' },
  { name: 'sources / types', type: 'string[]', def: '[]', desc: '列與類型的順序；沒列到的依出現順序接在後面' },
  { name: 'range', type: '[number, number] | null', def: 'null', desc: '顯示的時間範圍（毫秒，v-model:range）；null 為全部。這段時間沒有事件也照樣顯示' },
  { name: 'selected', type: 'number | null', def: 'null', desc: '選取的資料列索引（v-model:selected）' },
  { name: 'bins', type: 'number', def: '60', desc: '密度條的箱數（寬度不夠時自動減少）' },
  { name: 'burst', type: '{ count, minutes } | null', def: 'null', desc: '同一來源在 minutes 分鐘內發生 count 筆以上算連續密集，圈起來並可逐段跳' },
  { name: 'relatedMinutes', type: 'number', def: '0', desc: '選取一筆後，標出前後幾分鐘內的其他事件與別的來源最近的前一筆；0 不標' },
  { name: 'showRate', type: 'boolean', def: 'false', desc: '放大到一段時間時，比較這段與其他時間的發生頻率' },
  { name: 'sortable', type: 'boolean', def: 'false', desc: '顯示列順序的切換' },
  { name: 'sort', type: "'default' | 'count'", def: "'default'", desc: '列的順序：預設或依範圍內的筆數（v-model:sort）' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各類型顏色；預設用主題色盤' },
  { name: 'width', type: 'number', def: '720', desc: '寬度；高度依列數決定' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '跟著容器寬度／防抖毫秒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'timeFormat', type: '(time: Date) => string', def: 'null', desc: '提示與圖下方統計的時間文字；預設 YYYY/MM/DD HH:mm' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有事件時的文字' },
]
const dataRows = [
  { name: 'EventItem', type: '{ index, time, source, type, label, datum }', def: '—', desc: 'index 是原始資料列索引；time 是毫秒' },
  { name: 'EventBucket', type: '{ t0, t1, count }', def: '—', desc: '密度條的一箱' },
  { name: 'EventBurst', type: '{ source, t0, t1, items }', def: '—', desc: '連續密集的一段；t0、t1 是第一筆與最後一筆的時間' },
  { name: 'EventDropTooltip', type: '{ item: EventItem, gapBefore: number | null }', def: '—', desc: 'gapBefore：與同一來源上一筆的間隔（毫秒）' },
]
const events = [
  { name: 'event-hover', params: '(item: EventItem | null)', desc: '滑過或鍵盤移到的事件；離開時為 null' },
  { name: 'event-click', params: '(item: EventItem)', desc: '點擊或 Enter' },
  { name: 'update:selected', params: '(index: number | null)', desc: '選取改變（v-model）；資料更新後這一筆換了位置時送出新的位置，不在了送出 null' },
  { name: 'update:range', params: '(range: [number, number] | null)', desc: '範圍改變：拖曳框選、點密度條、+ − 0 鍵、顯示全部' },
  { name: 'update:sort', params: "(sort: 'default' | 'count')", desc: '切換列的順序（v-model）' },
  { name: 'type-toggle', params: '(type: string, visible: boolean)', desc: '點圖例隱藏或顯示一類事件' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: EventDropTooltip | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'items()', type: '() => EventItem[]', desc: '依時間排序的全部事件' },
  { name: 'visible()', type: '() => EventItem[]', desc: '目前範圍內、顯示中類型的事件' },
  { name: 'buckets()', type: '() => EventBucket[]', desc: '密度條的分箱' },
  { name: 'bursts() / jumpBurst(dir)', type: '() => EventBurst[] / (dir: 1 | -1) => void', desc: '連續密集的各段／放大到下一段或上一段' },
  { name: 'related()', type: '() => EventNeighbors | null', desc: '選取事件前後：{ before, after, previousOther }' },
  { name: 'rate()', type: '() => EventRate | null', desc: '每小時筆數：{ inside, outside }（需要 showRate）' },
  { name: 'setSort(sort)', type: "(sort: 'default' | 'count') => void", desc: '切換列的順序' },
]
const fns = [
  { name: 'eventItems(data, options)', type: '→ EventItem[]', def: '—', desc: 'options：timeField、sourceField、typeField、labelField；依時間排序' },
  { name: 'eventsInRange(items, range)', type: '→ EventItem[]', def: '—', desc: '落在範圍內（含兩端）的事件' },
  { name: 'eventBuckets(items, domain, count)', type: '→ EventBucket[]', def: '—', desc: '等寬分箱計數' },
  { name: 'busiestBucket(buckets)', type: '→ EventBucket | null', def: '—', desc: '事件最多的一箱' },
  { name: 'nearestEvent(items, t, maxDist?)', type: '→ EventItem | null', def: '—', desc: '最接近 t 的事件' },
  { name: 'eventDomain(items)', type: '→ [number, number] | null', def: '—', desc: '資料的時間範圍（兩邊各留 2%）' },
  { name: 'orderedKeys(items, key, order?)', type: '→ string[]', def: '—', desc: "來源（'source'）或類型（'type'）的順序" },
  { name: 'toTime(value)', type: '→ number', def: '—', desc: '時間換成毫秒；無法解析時為 NaN' },
  { name: 'eventBursts(items, windowMs, minCount)', type: '→ EventBurst[]', def: '—', desc: '找出連續密集的段落；重疊的併成一段' },
  { name: 'eventsAround(items, item, windowMs)', type: '→ EventNeighbors', def: '—', desc: '某筆事件前後的其他事件' },
  { name: 'eventRate(items, range)', type: '→ EventRate | null', def: '—', desc: '範圍內與其他時間每小時的筆數' },
]
</script>
