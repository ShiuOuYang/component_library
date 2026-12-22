<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">SpaghettiDiagram 動線圖</h1>
        <p class="text-lg text-content-secondary">
          精實改善常用的「義大利麵圖」：把人員或物料在廠區內的移動路線畫在平面圖上，一眼看出<strong>走了多遠、哪段最常走、哪裡動線交叉</strong>。
          同一段走越多趟線越粗，箭頭標方向，紅圈是不同動線交叉的地方（容易碰撞、互相等待）。給了改善前的路線（與布置）就能切換前後、並排比較省下多少距離。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="kitting" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">SMT 備料：改善前後</h2>
        <p class="text-sm text-content-secondary mb-4">
          改善前，物料員每次缺料都從倉庫直接送到線上，換線時技術員還要回倉庫旁的工具櫃拿治具，兩條動線在走道上交叉好幾次。
          改善後在產線旁設了備料區（Kitting）、把工具櫃移到兩條線中間：倉庫一次把整單備齊送到備料區，線上只在短距離內補料。
          切到「前後比較」看距離與交叉的變化；點下方的路線可以單獨標示。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <SpaghettiDiagram
            v-model:view="kitView"
            :stations="afterStations"
            :baseline-stations="beforeStations"
            :routes="afterRoutes"
            :baseline="beforeRoutes"
            :zones="zones"
            :floor="{ width: 40, depth: 24 }"
            title="SMT 二課 物料與換線動線（每班）"
            :height="360"
            :auto-resize="true"
          />
        </div>
        <ChptCodeBlock class="mt-4" :code="kitCode" />
      </section>

      <section id="cell" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">沿走道的距離：加工單元</h2>
          <p class="text-sm text-content-secondary mb-4">
            廠內只能沿走道直角移動時用 <code>metric="manhattan"</code>，距離是 |Δx| + |Δy|，線也畫成直角。
            這個單元的作業員一個循環要跑五台機台；量測站離得太遠，「CNC-2 ↔ 量測」是最常走的路段，是下一個要改善的地方。
          </p>
          <p class="text-sm text-content-secondary mb-4">
            滑過路段看方向、趟數與距離，滑過站點看進出趟數，滑過紅圈看是哪兩條路線交叉。
            點路段（或圖例、路線表的名稱）選取路線，點站點在下方列出它的進出路段；兩者都可用 <code>v-model</code> 綁定。
            圖可用 Tab 聚焦：←→ 逐站、↑↓ 切換路線、Enter 選取站點、Esc 清除。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <ChptButton size="sm" class="is-outline" @click="cellStation = 'c2'">選取 CNC-2</ChptButton>
            <ChptButton size="sm" class="is-outline" @click="cellRoute = 'measure'">標示首件與抽檢</ChptButton>
          </div>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <SpaghettiDiagram
              v-model:selected-route="cellRoute"
              v-model:selected-station="cellStation"
              :stations="cellStations"
              :routes="cellRoutes"
              metric="manhattan"
              title="加工單元作業員（每班 40 個循環）"
              :height="300"
              :auto-resize="true"
            />
            <p class="mt-2 min-w-0 break-words text-xs text-content-secondary" data-doc-picked>selected-route：<code>{{ cellRoute ?? 'null' }}</code>，selected-station：<code>{{ cellStation ?? 'null' }}</code></p>
          </div>
          <ChptCodeBlock class="mt-4" :code="cellCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="SpaghettiDiagram" title="Props" :rows="spProps" />
          <ApiTable of="SpaghettiDiagram" title="Events" :rows="spEvents" />
          <ApiTable of="SpaghettiDiagram" title="Slots" :rows="spSlots" />
          <ApiTable of="SpaghettiDiagram" title="方法（ref）" :rows="spMethods" />
          <ApiTable of="-" title="資料型別與計算函式" :rows="spData" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>距離是站點中心到中心，沒有考慮障礙物；直線距離適合開放空間，有固定走道時用直角距離較接近實際。
            交叉以「不同站點對之間的路段」判斷，共用端點（例如都從倉庫出發）的不算交叉。改善前後比較時，兩邊用同一個比例尺。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, SpaghettiDiagram } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const zones = [
  { label: '倉庫', x: 0.5, y: 0.5, w: 9, h: 23 },
  { label: 'SMT 產線', x: 14, y: 3, w: 25, h: 18 },
]
const beforeStations = [
  { id: 'wh', label: '倉庫出料', x: 5, y: 12, w: 4, h: 2 },
  { id: 'tool', label: '工具櫃', x: 5, y: 3, w: 3, h: 1.6 },
  { id: 'l1', label: 'SMT-1', x: 24, y: 8, w: 6, h: 2 },
  { id: 'l2', label: 'SMT-2', x: 24, y: 17, w: 6, h: 2 },
  { id: 'qa', label: '品保', x: 36, y: 5, w: 3, h: 1.6 },
  { id: 'aoi', label: 'AOI', x: 33, y: 12.5, w: 3, h: 1.6 },
]
const afterStations = [
  ...beforeStations.filter((s) => s.id !== 'tool'),
  { id: 'tool', label: '工具櫃', x: 19, y: 12.5, w: 3, h: 1.6 },
  { id: 'kit', label: '備料區', x: 13, y: 12.5, w: 3.2, h: 2 },
]
const beforeRoutes = [
  { id: 'feed', label: '物料員補料', stops: ['wh', 'l1', 'wh', 'l2', 'wh'], count: 9 },
  { id: 'change', label: '技術員換線', stops: ['l2', 'tool', 'l1', 'tool', 'l2'], count: 3 },
  { id: 'qc', label: '品保巡檢', stops: ['qa', 'l1', 'aoi', 'l2', 'qa'], count: 4 },
]
const afterRoutes = [
  { id: 'feed', label: '物料員補料', stops: ['wh', 'kit', 'wh'], count: 3 },
  { id: 'kitline', label: '備料區送線', stops: ['kit', 'l1', 'kit', 'l2', 'kit'], count: 9 },
  { id: 'change', label: '技術員換線', stops: ['l2', 'tool', 'l1', 'tool', 'l2'], count: 3 },
  { id: 'qc', label: '品保巡檢', stops: ['qa', 'l1', 'aoi', 'l2', 'qa'], count: 4 },
]
const kitView = ref('compare')

const cellStations = [
  { id: 'in', label: '進料', x: 2, y: 2, w: 2.4, h: 1.4 },
  { id: 'c1', label: 'CNC-1', x: 7, y: 2, w: 2.6, h: 1.6 },
  { id: 'c2', label: 'CNC-2', x: 12, y: 2, w: 2.6, h: 1.6 },
  { id: 'deb', label: '去毛邊', x: 12, y: 8, w: 2.6, h: 1.6 },
  { id: 'cmm', label: '量測', x: 2, y: 11, w: 2.6, h: 1.6 },
  { id: 'out', label: '出料', x: 7, y: 8, w: 2.4, h: 1.4 },
]
const cellRoutes = [
  { id: 'op', label: '作業員循環', stops: ['in', 'c1', 'c2', 'deb', 'out'], count: 40 },
  { id: 'measure', label: '首件與抽檢', stops: ['c2', 'cmm', 'c2'], count: 8 },
]

const cellRoute = ref(null)
const cellStation = ref(null)
const cellCode = `<SpaghettiDiagram
  :stations="stations"
  :routes="routes"
  metric="manhattan"
  v-model:selected-route="route"      // 點路段、圖例或路線表選取
  v-model:selected-station="station"  // 點站點，下方列出進出路段
  @station-click="(s) => console.log(s.label)"
>
  <!-- 自訂提示框：kind 是 'line' | 'station' | 'crossing'，lines 是預設的幾行文字 -->
  <template #tooltip="{ tooltipData }">
    <div v-if="tooltipData" class="my-tip">{{ tooltipData.lines.join(' / ') }}</div>
  </template>
</SpaghettiDiagram>`

const kitCode = `<SpaghettiDiagram
  :stations="stations"          // [{ id: 'wh', label: '倉庫出料', x: 5, y: 12, w: 4, h: 2 }, …]（公尺）
  :routes="[
    { id: 'kitline', label: '備料區送線', stops: ['kit', 'l1', 'kit', 'l2', 'kit'], count: 9 },
    …
  ]"
  :baseline="beforeRoutes"      // 改善前的路線
  :baseline-stations="before"   // 改善前的布置（有搬動站點時）
  :zones="[{ label: '倉庫', x: 0.5, y: 0.5, w: 9, h: 23 }]"
  :floor="{ width: 40, depth: 24 }"
  v-model:view="view"           // 'after' | 'before' | 'compare'
/>`

const spProps = [
  { name: 'stations', type: 'SpaghettiStation[]', def: '—', desc: '站點：id、label、中心座標 x / y（公尺）、方框大小 w / h' },
  { name: 'routes', type: 'SpaghettiRoute[]', def: '—', desc: '目前（改善後）的路線：依序經過的站點與每班趟數' },
  { name: 'baseline', type: 'SpaghettiRoute[] | null', def: 'null', desc: '改善前的路線；給了才有前後切換與比較' },
  { name: 'baselineStations', type: 'SpaghettiStation[] | null', def: 'null', desc: '改善前的布置；不給時與 stations 相同' },
  { name: 'zones', type: '{ label, x, y, w, h }[]', def: '[]', desc: '背景區域（左上角與大小，公尺）' },
  { name: 'floor', type: '{ width, depth } | null', def: 'null', desc: '廠區範圍（公尺）；不給時依站點與區域決定' },
  { name: 'metric', type: "'euclidean' | 'manhattan'", def: "'euclidean'", desc: '直線距離或沿走道的直角距離' },
  { name: 'view', type: "'after' | 'before' | 'compare'", def: "'after'", desc: '顯示哪個（v-model:view；需要 baseline）' },
  { name: 'unit', type: 'string', def: "'m'", desc: '距離單位（顯示用）' },
  { name: 'showCrossings', type: 'boolean', def: 'true', desc: '標出動線交叉' },
  { name: 'selectedRoute', type: 'string | null', def: 'null', desc: '選取的路線（v-model:selected-route）；其他路線淡化，點路段、圖例或路線表名稱切換' },
  { name: 'selectedStation', type: 'string | null', def: 'null', desc: '選取的站點（v-model:selected-station）；只留與它相連的路段，下方列出進出路段與趟數' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '滑過路段、站點、交叉點時顯示預設提示框（tooltip 插槽不受影響）' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '420', desc: '圖的最大高度（實際高度依廠區比例）' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有站點時的文字' },
]
const spEvents = [
  { name: 'update:view', params: "('after' | 'before' | 'compare')", desc: '切換顯示' },
  { name: 'route-click', params: '(route: SpaghettiRoute)', desc: '點路段、圖例或路線表的路線名稱' },
  { name: 'station-click', params: '(station: SpaghettiStation)', desc: '點站點' },
  { name: 'update:selectedRoute', params: '(id: string | null)', desc: 'v-model:selected-route' },
  { name: 'update:selectedStation', params: '(id: string | null)', desc: 'v-model:selected-station' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const spSlots = [
  { name: 'tooltip', type: '{ tooltipData: SpaghettiTooltip | null, tooltipVisible }', desc: '自訂提示框；SpaghettiTooltip 含 kind（line / station / crossing）、scene（after / before）與預設的幾行文字 lines' },
]
const spMethods = [
  { name: 'stationFlows(id)', type: '(id: string) => SpaghettiStationFlows', desc: '某個站點（改善後）的進出：相連路段（趟數多到少）、合計趟數與經過的路線' },
  { name: 'summary()', type: '() => SpaghettiSummary', desc: '目前的統計（各路線距離、總距離、趟數、重複路段、交叉點）' },
  { name: 'comparison()', type: '() => SpaghettiComparison | null', desc: '改善前後比較（距離減少比例、少走的距離、交叉與趟數變化）' },
]
const spData = [
  { name: 'SpaghettiRoute', type: '{ id, label, stops: string[], count?, color? }', def: '—', desc: 'count 是每班走幾趟（預設 1）；同一路線前後比較時用同一個 id，顏色會一致' },
  { name: 'summarizeSpaghetti(stations, routes, metric?)', type: '→ SpaghettiSummary', def: '—', desc: '各路線距離 × 趟數、路段（不分方向）趟數、重複路段、交叉點' },
  { name: 'compareSpaghetti(stations, before, after, metric?, afterStations?)', type: '→ SpaghettiComparison', def: '—', desc: '前後比較' },
  { name: 'stationDistance(a, b, metric?)', type: '→ number', def: '—', desc: '兩點距離' },
  { name: 'stationFlows(summary, id)', type: '→ SpaghettiStationFlows', def: '—', desc: '站點的進出路段 { station, visits, edges: { other, trips, length, routes }[], routes }' },
]
</script>
