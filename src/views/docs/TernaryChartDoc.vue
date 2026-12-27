<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">TernaryChart 三元圖</h1>
        <p class="text-lg text-content-secondary">
          三個成分加起來是 100% 時，一筆資料就是三角形裡的一個點：越靠近哪個頂點，那個成分越多。
          適合看各機台的運轉 / 待機 / 停機時間組成、三種不良原因的佔比、配方三成分；一張圖看出誰偏向哪一邊、哪些機台聚在一起。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="machines" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">各機台時間組成</h2>
        <p class="text-sm text-content-secondary mb-4">
          資料直接給時數，元件會換算成佔比。綠色區域是「運轉 ≥ 85%」、紅色是「停機 ≥ 15%」（<code>zones</code>），標題列統計落在區域的機台數。
          菱形是各廠區平均（<code>show-means</code>）。<strong>滑過一點</strong>會畫出三條讀數輔助線到刻度邊；
          <strong>點圖例</strong>隱藏廠區、<strong>點一下選取</strong>。Tab 進圖後方向鍵往該方向移到最近的點、Enter 選取、Esc 依序關閉提示、取消篩選、清選取。
          <strong>點標題列的區域</strong>只看落在裡面的機台，並列出各廠區有幾台（<code>zone-selectable</code>）；
          十字是目標組成（<code>target</code>），標題列寫出最接近與最遠的機台，滑過時列出每個成分差多少。
        </p>
        <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="平均">
          <ChptButton size="sm" :is-outline="!showMeans" @click="showMeans = !showMeans">{{ showMeans ? '隱藏平均' : '顯示平均' }}</ChptButton>
        </div>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <TernaryChart
            v-model:selected="picked"
            v-model:hidden-groups="hiddenGroups"
            :data="machines"
            a-field="run"
            b-field="idle"
            c-field="down"
            a-label="運轉"
            b-label="待機"
            c-label="停機"
            label-field="machine"
            group-field="area"
            v-model:zone="zone"
            zone-selectable
            :zones="zones"
            :target="{ a: 85, b: 10, c: 5 }"
            :show-means="showMeans"
            title="本週時間組成"
            unit="h"
            :auto-resize="true"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary">
          已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong>；隱藏：{{ hiddenGroups.length ? hiddenGroups.join('、') : '（無）' }}
        </p>
        <ChptCodeBlock class="mt-4" :code="mCode" />
      </section>

      <section id="defects" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">各產品不良原因組成</h2>
          <p class="text-sm text-content-secondary mb-4">
            沒有群組時所有點用主色。<code>grid-step</code> 改成 0.1 畫更密的格線；<code>point-hover</code> 帶回滑到的點（含換算後的佔比與原始數值）。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <TernaryChart
              :data="defects"
              a-field="solder"
              b-field="placement"
              c-field="component"
              a-label="焊接"
              b-label="置件"
              c-label="零件"
              label-field="product"
              :grid-step="0.1"
              :width="420"
              :auto-resize="true"
              title="不良原因"
              unit="件"
              @point-hover="(p) => (hoverLog = p ? `${p.label}：焊接 ${Math.round(p.a * 100)}%、置件 ${Math.round(p.b * 100)}%、零件 ${Math.round(p.c * 100)}%（共 ${p.total} 件）` : hoverLog)"
            />
          </div>
          <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ hoverLog || '（滑到一個點）' }}</p>
          <ChptCodeBlock class="mt-4" :code="dCode" />
        </DocLazy>
      </section>

      <section id="trend" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">八週的組成變化</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>show-path</code> 把同一條線的點依資料順序連起來，箭頭指向最後一週；上方列出頭尾差多少。
            A 線從待機往運轉移動；B 線的待機差不多，運轉變成了停機。
          </p>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <TernaryChart
              :data="weekly"
              a-field="run"
              b-field="idle"
              c-field="down"
              a-label="運轉"
              b-label="待機"
              c-label="停機"
              label-field="week"
              group-field="line"
              show-path
              :point-radius="4"
              :auto-resize="true"
              title="產線時間組成"
              unit="h"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="wCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="TernaryChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="TernaryChart" title="Events" :rows="events" />
          <ApiTable of="TernaryChart" title="Slots" :rows="slots" />
          <ApiTable of="TernaryChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>剛好三個成分、要比較很多筆資料的組成時。只有一兩筆或成分超過三個時，用 StackedBarChart 的 percent 模式更好讀。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, TernaryChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const machines = [
  { machine: 'CNC-01', area: 'A 區', run: 142, idle: 18, down: 8 },
  { machine: 'CNC-02', area: 'A 區', run: 128, idle: 26, down: 14 },
  { machine: 'CNC-03', area: 'A 區', run: 150, idle: 12, down: 6 },
  { machine: 'CNC-04', area: 'A 區', run: 96, idle: 30, down: 42 },
  { machine: 'PRESS-01', area: 'B 區', run: 110, idle: 48, down: 10 },
  { machine: 'PRESS-02', area: 'B 區', run: 102, idle: 52, down: 14 },
  { machine: 'PRESS-03', area: 'B 區', run: 120, idle: 40, down: 8 },
  { machine: 'MOLD-01', area: 'C 區', run: 138, idle: 10, down: 20 },
  { machine: 'MOLD-02', area: 'C 區', run: 124, idle: 14, down: 30 },
  { machine: 'MOLD-03', area: 'C 區', run: 146, idle: 16, down: 6 },
]
const zones = [
  { axis: 'a', min: 0.85, label: '運轉 ≥ 85%', tone: 'good' },
  { axis: 'c', min: 0.15, label: '停機 ≥ 15%', tone: 'critical' },
]
const showMeans = ref(true)
const zone = ref(null)
const picked = ref(null)
const hiddenGroups = ref([])
const mCode = `<TernaryChart
  v-model:selected="picked"            // 點一下選取（labelField 的值）
  v-model:hidden-groups="hidden"       // 點圖例隱藏的群組
  :data="[{ machine: 'CNC-01', area: 'A 區', run: 142, idle: 18, down: 8 }, …]"
  a-field="run" b-field="idle" c-field="down"
  a-label="運轉" b-label="待機" c-label="停機"
  label-field="machine" group-field="area"
  :zones="[
    { axis: 'a', min: 0.85, label: '運轉 ≥ 85%', tone: 'good' },
    { axis: 'c', min: 0.15, label: '停機 ≥ 15%', tone: 'critical' },
  ]"
  v-model:zone="zone" zone-selectable  // 點標題列的區域篩選；zones 的索引
  :target="{ a: 85, b: 10, c: 5 }"     // 目標組成，佔比或原始數值都可以
  show-means unit="h"
/>`

const defects = [
  { product: 'P-100', solder: 42, placement: 18, component: 10 },
  { product: 'P-200', solder: 12, placement: 40, component: 8 },
  { product: 'P-300', solder: 20, placement: 22, component: 24 },
  { product: 'P-400', solder: 6, placement: 9, component: 31 },
  { product: 'P-500', solder: 35, placement: 30, component: 5 },
  { product: 'P-600', solder: 15, placement: 12, component: 13 },
]
const weekly = [
  [96, 58, 14], [100, 54, 14], [104, 48, 16], [112, 44, 12], [118, 38, 12], [122, 32, 14], [130, 28, 10], [134, 24, 10],
].map(([run, idle, down], i) => ({ line: 'A 線', week: `W${i + 1}`, run, idle, down })).concat(
  [[136, 22, 10], [132, 24, 12], [126, 24, 18], [128, 20, 20], [118, 24, 26], [112, 22, 34], [104, 24, 40], [98, 22, 48]]
    .map(([run, idle, down], i) => ({ line: 'B 線', week: `W${i + 1}`, run, idle, down })),
)
const wCode = `<TernaryChart :data="weekly" a-field="run" b-field="idle" c-field="down"
  label-field="week" group-field="line" show-path />   // 依資料順序連線`
const hoverLog = ref('')
const dCode = `<TernaryChart :data="defects" a-field="solder" b-field="placement" c-field="component"
  a-label="焊接" b-label="置件" c-label="零件" label-field="product"
  :grid-step="0.1" unit="件" @point-hover="(p) => …" />`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每筆一個點；三個欄位可以是原始數值（自動換算成佔比），有負數或合計為 0 的列略過' },
  { name: 'aField / bField / cField', type: 'string', def: "'a' / 'b' / 'c'", desc: '三個成分的欄位；A 在上、B 在左下、C 在右下' },
  { name: 'aLabel / bLabel / cLabel', type: 'string', def: "''", desc: '三個成分的名稱（頂點、提示框）；不給時用欄位名' },
  { name: 'labelField', type: 'string', def: "'label'", desc: '點的名稱欄位；沒有時用序號' },
  { name: 'groupField / groupColors', type: 'string / Record<string, string>', def: "'' / {}", desc: '群組欄位（依群組上色、篩選）與各群組顏色' },
  { name: 'hiddenGroups', type: 'string[]', def: '[]', desc: '隱藏的群組（v-model:hidden-groups）；至少留一個；沒綁時自己記著' },
  { name: 'zones', type: 'TernaryZoneDef[]', def: '[]', desc: '區域：{ axis, min, label?, tone? }，畫出該成分 ≥ min 的小三角形並統計落點數' },
  { name: 'zoneSelectable', type: 'boolean', def: 'false', desc: '可點標題列的區域篩選，其他點變淡並列出各群組有幾點' },
  { name: 'zone', type: 'number | null', def: 'null', desc: '篩選的區域，zones 的索引（v-model:zone）；需要 zoneSelectable' },
  { name: 'target / targetLabel', type: '{ a, b, c } | null / string', def: "null / ''", desc: '目標組成（佔比或原始數值）與名稱：畫十字、列出最接近與最遠的點、滑過時寫出差距' },
  { name: 'showPath', type: 'boolean', def: 'false', desc: '同一群組依資料順序連線，並列出頭尾差多少' },
  { name: 'gridStep', type: 'number', def: '0.2', desc: '格線間距（0–1）' },
  { name: 'showMeans', type: 'boolean', def: 'false', desc: '畫出各群組的平均組成（菱形）' },
  { name: 'pointRadius', type: 'number', def: '5', desc: '點的半徑（px）；超過 1,500 筆時點越多越小（最小 1.5）' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的點（labelField 的值；v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'width', type: 'number', def: '480', desc: '寬度；三角形邊長最大 560，太寬時置中' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / unit', type: 'string', def: "''", desc: '標題／原始數值單位' },
  { name: 'valueFormat', type: '(v: number) => string', def: '千分位', desc: '原始數值格式' },
  { name: 'percentDigits', type: 'number', def: '0', desc: '佔比的小數位數' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'TernaryZoneDef', type: "{ axis: 'a' | 'b' | 'c', min, label?, tone?: 'good' | 'warning' | 'critical' }", def: '—', desc: '區域；不給 label 時寫成「成分 ≥ 門檻」' },
  { name: 'TernaryPoint', type: '{ index, key, label, group, a, b, c, raw, total, datum }', def: '—', desc: 'a / b / c 是佔比（0–1），raw 是原始數值' },
]
const events = [
  { name: 'point-click', params: '(point: TernaryPoint)', desc: '點一下或鍵盤 Enter（同時切換選取）' },
  { name: 'point-hover', params: '(point: TernaryPoint | null)', desc: '滑過或鍵盤移到的點；離開時為 null' },
  { name: 'update:selected', params: '(label: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:hiddenGroups', params: '(groups: string[])', desc: '點圖例隱藏 / 顯示群組（v-model）' },
  { name: 'update:zone', params: '(index: number | null)', desc: '篩選的區域改變（v-model）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: '{ tooltipData: TernaryPoint | null, tooltipVisible: boolean }', desc: '自訂提示' }]
const methods = [
  { name: 'points()', type: '() => TernaryPoint[]', desc: '換算成佔比後的點（不含隱藏群組）' },
  { name: 'means()', type: '() => Array<{ group, count, a, b, c }>', desc: '各群組的平均組成' },
  { name: 'setZone(index)', type: '(index: number | null) => void', desc: '篩選某個區域；null 取消' },
  { name: 'nearest()', type: '() => Array<{ point, distance }>', desc: '依與目標的差距由近到遠' },
  { name: 'paths()', type: '() => TernaryPath[]', desc: '各群組的路徑：{ group, points, diff }' },
]
const fns = [
  { name: 'ternaryPoints(data, options)', type: '→ TernaryPoint[]', def: '—', desc: '換算佔比並略過無效列（options：aField、bField、cField、labelField、groupField、hidden）' },
  { name: 'ternaryNormalize(a, b, c)', type: '→ { a, b, c } | null', def: '—', desc: '換算佔比；有負數或合計為 0 時為 null' },
  { name: 'ternaryXY(shares, side)', type: '→ { x, y }', def: '—', desc: '佔比換算成三角形內的座標' },
  { name: 'ternaryGridLine(axis, v) / ternaryGuideEnd(p, axis)', type: '→ 兩端點 / 刻度邊端點', def: '—', desc: '格線端點（第一個在刻度邊）；讀數輔助線終點' },
  { name: 'ternaryTicks(step) / ternaryZone(axis, min)', type: '→ number[] / 三個頂點', def: '—', desc: '格線的值；區域的小三角形' },
  { name: 'ternaryGroups(data, field) / ternaryMeans(points)', type: '→ string[] / 平均組成', def: '—', desc: '群組清單；各群組平均組成' },
  { name: 'ternaryStep(xy, from, move)', type: '→ number', def: '—', desc: '鍵盤移動：往該方向找最近的點' },
  { name: 'ternaryDistance(p, q) / ternaryNearest(points, target)', type: '→ number / 排序後的點', def: '—', desc: '兩個組成差多少（0～1，要挪動的比例）；依與目標的差距排序' },
  { name: 'ternaryZoneGroups(points, zone) / ternaryPaths(points)', type: '→ 各群組落點數 / TernaryPath[]', def: '—', desc: '各群組有幾點在區域裡；依資料順序的路徑' },
]
</script>
