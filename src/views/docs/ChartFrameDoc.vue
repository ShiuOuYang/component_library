<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2">ChptChartFrame 圖表外框與匯出</h1>
        <p class="text-lg text-content-secondary">
          任何一張圖放進外框，就有一致的標題、載入中、沒有資料、錯誤（附重試），以及匯出 PNG / SVG / CSV、放大檢視、切換成資料表、複製到剪貼簿。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入
          <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">ChptChartFrame</code>；
          自己做匯出按鈕時也可以直接用 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">exportChart</code>、<code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">csvBlob</code>、<code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">downloadBlob</code>。
        </p>
      </div>

      <section id="basic" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">匯出圖片與資料</h2>
        <p class="text-sm text-content-secondary mb-4">
          右上角「匯出」：<strong>PNG</strong> 適合貼進通訊軟體與文件；<strong>SVG</strong> 是向量圖，貼進 PowerPoint 放大也清楚，
          而且是純 SVG（不靠 foreignObject），PowerPoint、Illustrator 都打得開；<strong>CSV</strong> 帶 BOM，Excel 直接開不會亂碼。
          圖片跟畫面上看到的一樣：標題、圖例、統計面板、明細表都畫進去，字型、色階、縮放後看的範圍也一樣。
          只有操作用的東西不畫：工具列、清除與重設鈕、「點一下…」這類提示、還沒輸入的搜尋框。
        </p>
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChptChartFrame
            title="本週不良原因"
            description="SMT 線 · 11/10–11/16 · 單位：件"
            height="18rem"
            exportable
            filename="不良原因-第46週"
            :csv-data="defects"
            :csv-columns="[{ key: 'reason', title: '不良原因' }, { key: 'count', title: '數量' }]"
          >
            <HorizontalBarChart
              :data="defects"
              label-field="reason"
              value-field="count"
              :top-n="6"
              :show-others="true"
              :show-percent="true"
              :auto-resize="true"
              :auto-height="true"
            />
          </ChptChartFrame>

          <ChptChartFrame title="工單狀態" description="圖例是 HTML，一樣會出現在匯出的圖片裡" height="18rem" exportable :csv-data="orderStatus">
            <PieChart :data="orderStatus" label-field="status" value-field="count" center-label="張工單" :auto-resize="true" />
          </ChptChartFrame>
        </div>
        <ChptCodeBlock class="mt-4" :code="basicCode" />
      </section>

      <section id="view" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">放大檢視、資料表、複製</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>expandable</code>：放大到整個視窗，圖表不重新掛載，縮放與選取都留著；<kbd>Esc</kbd> 先讓圖表清掉選取，再按一次才收合。
            <code>view-switchable</code>：切換成資料表看確切數字，點標題排序，CSV 與複製也照這個順序。
            <code>copyable</code>：直接複製圖片或資料，貼到信件、簡報或試算表。
            <code>updated-at</code> 顯示多久前更新，超過 <code>stale-after</code> 分鐘就提醒；要能手動或定時更新，把
            <code>ChptRefreshControl</code> 放進 <code>#actions</code>。
          </p>
          <div class="grid grid-cols-1 gap-6 lg:grid-cols-2" data-doc-frame-view>
            <ChptChartFrame
              title="每小時產出"
              description="SMT-01 · 11/10–11/12 · 單位：片 · 拖曳可以放大一段時間"
              height="18rem"
              exportable
              copyable
              expandable
              view-switchable
              :csv-data="hourly"
              :csv-columns="hourlyColumns"
              :updated-at="updatedAt"
              :stale-after="60"
            >
              <TimeSeriesChart :series="hourlySeries" auto-resize zoomable y-label="片" />
            </ChptChartFrame>

            <ChptChartFrame
              v-model:view="defectView"
              title="本週不良原因"
              description="一開始就是資料表"
              height="18rem"
              exportable
              copyable
              expandable
              view-switchable
              :csv-data="defectRows"
              :csv-columns="defectColumns"
            >
              <template #default="{ expanded }">
                <HorizontalBarChart
                  :data="defectRows"
                  label-field="reason"
                  value-field="count"
                  :top-n="expanded ? 12 : 6"
                  :show-others="true"
                  :show-percent="true"
                  :auto-resize="true"
                  :auto-height="true"
                />
              </template>
            </ChptChartFrame>
          </div>
          <ChptCodeBlock class="mt-4" :code="viewCode" />
        </DocLazy>
      </section>

      <section id="height" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">圖表配合外框的高度</h2>
          <p class="text-sm text-content-secondary mb-4">
            外框給 <code>height</code>、圖表開 <code>auto-resize</code> 就好，圖表不必再給高度：圖例、摘要那幾列扣掉後都留給圖，
            外框裡另外放的說明文字、篩選列也會扣掉。放大檢視時撐滿整個視窗。圖表自己給了高度（<code>height</code>、<code>size</code>）就照圖表的，放大時才撐滿。
            高度由列數決定的圖（點圖、龍捲風圖、狀態時間軸、樹狀分群、日曆、相關矩陣…）是每列一起加高，最多兩倍；差一點放不下時每列縮一點，不用捲就看得完。
            真的放不下時在外框裡捲動（可以用方向鍵捲），不會蓋到下面的內容，匯出的圖片仍然是完整的一張。
          </p>
          <ChptSegmented v-model="frameHeight" :options="heightOptions" aria-label="外框高度" size="xs" class="mb-3" />
          <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-2" data-doc-frame-height>
            <ChptChartFrame title="各線不良組成" description="圖表沒有給高度，跟著外框" :height="frameHeight" exportable expandable>
              <MarimekkoChart :data="mix" auto-resize />
            </ChptChartFrame>
            <ChptChartFrame title="各站早晚班不良率" description="高度由列數決定：每列一起加高（最多兩倍）或縮一點" :height="frameHeight" exportable expandable>
              <DotPlotChart :data="shiftRates" category-field="station" unit="%" auto-resize />
            </ChptChartFrame>
            <ChptChartFrame title="設備綜合效率" description="內容比較多：外框矮的時候在裡面捲動" :height="frameHeight" exportable expandable class="lg:col-span-2">
              <OeeChart :items="oeeItems" auto-resize />
            </ChptChartFrame>
          </div>
          <ChptCodeBlock class="mt-4" :code="heightCode" />
        </DocLazy>
      </section>

      <section id="states" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">載入中、沒有資料、錯誤</h2>
          <p class="text-sm text-content-secondary mb-4">
            三種狀態由外框統一處理，各圖表不必各自實作。重新查詢時舊的圖留在半透明遮罩下，不會整塊閃成空白；
            錯誤時送出 <code>retry</code> 事件。這些狀態下圖片匯出會停用。
          </p>
          <ChptSegmented v-model="demoState" :options="stateOptions" aria-label="示範狀態" size="xs" class="mb-3" />
          <ChptChartFrame
            title="各線產出"
            height="16rem"
            exportable
            :loading="demoState === 'loading'"
            :empty="demoState === 'empty'"
            :error="demoState === 'error' ? '連線逾時，無法取得產出資料' : false"
            @retry="demoState = 'normal'"
          >
            <HorizontalBarChart :data="output" label-field="name" value-field="qty" :auto-resize="true" :auto-height="true" />
          </ChptChartFrame>
          <ChptCodeBlock class="mt-4" :code="statesCode" />
        </DocLazy>
      </section>

      <section id="live" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">定時更新</h2>
          <p class="text-sm text-content-secondary mb-4">
            下面兩張圖每 3 秒抓一次新資料。試著打開提示框、選幾項、左右拖曳放大一段、展開「其他」：更新後都還在，提示框裡換成新的數字；
            放大看著最新的一段時，新的樣本進來會跟著往前。資料要怎麼給，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#live">最佳實踐的說明</RouterLink>。
          </p>
          <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-2" data-doc-frame-live>
            <ChptChartFrame title="錫膏厚度" description="最新 30 批 · 單位：µm" height="20rem">
              <template #actions>
                <ChptRefreshControl v-model:interval="liveInterval" :refresh="fetchLive" :intervals="[0, 3000, 10_000]" />
              </template>
              <ControlChart
                v-model:range="liveRange"
                v-model:selected="liveSample"
                :data="samples"
                label-field="lot"
                :zoomable="true"
                :selectable="true"
                :auto-resize="true"
              />
            </ChptChartFrame>
            <ChptChartFrame title="今天的不良原因" description="依數量排名，更新後名次會變 · 單位：件" height="20rem">
              <HorizontalBarChart
                v-model:selected-keys="livePicked"
                :data="liveDefects"
                label-field="reason"
                value-field="count"
                :top-n="5"
                :show-others="true"
                :expand-others="true"
                selectable="multiple"
                :auto-resize="true"
                :auto-height="true"
              />
            </ChptChartFrame>
          </div>
          <ChptCodeBlock class="mt-4" :code="liveCode" />
        </DocLazy>
      </section>

      <section id="custom" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">大量資料（Canvas）與自訂處理</h2>
          <p class="text-sm text-content-secondary mb-4">
            大量資料模式畫在 Canvas 上的點也會匯出。<code>:auto-download="false"</code> 時只送 <code>export</code> 事件、不下載 ——
            下面把匯出的 PNG 直接顯示出來（實務上可以上傳到伺服器、附在報告裡）。也可以用 ref 呼叫 <code>exportAs(format)</code> 取得 Blob。
          </p>
          <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ChptChartFrame
              title="測試點分布"
              :description="`${scatterPoints.length.toLocaleString()} 個測試點（Canvas）`"
              height="20rem"
              :exportable="['png', 'svg']"
              :auto-download="false"
              @export="onExport"
            >
              <StatusScatterMap :data="scatterPoints" :auto-resize="true" />
            </ChptChartFrame>
            <div class="flex flex-col rounded-lg border border-dashed border-stroke-default p-4">
              <p class="mb-2 text-sm text-content-secondary">
                {{ preview ? `上一次匯出：${preview.filename}（${(preview.size / 1024).toFixed(0)} KB）` : '在左邊按「匯出」，結果會顯示在這裡' }}
              </p>
              <img v-if="preview" :src="preview.url" alt="匯出的圖表預覽" class="max-h-80 self-start rounded border border-stroke-light object-contain" />
            </div>
          </div>
          <ChptCodeBlock class="mt-4" :code="customCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-4">API</h2>
          <ApiTable of="ChptChartFrame" title="Props" :rows="frameProps" />
          <ApiTable of="ChptChartFrame" title="Events" :rows="frameEvents" />
          <ApiTable of="ChptChartFrame" title="Slots" :rows="frameSlots" />
          <ApiTable of="ChptChartFrame" title="方法（ref）" :rows="frameMethods" />
          <ApiTable of="-" title="匯出工具函式" :rows="exportUtils" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>不會出現在匯出圖片裡的：</strong>隱藏的元素、螢幕閱讀器專用文字，以及標了
            <code>data-export-ignore</code> 的元素（HTML 或 SVG 裡的都可以）—— 自己的圖表有不想匯出的按鈕時加上這個屬性即可。
            模糊的陰影、用 <code>::before</code>／<code>::after</code> 畫的裝飾也不會畫，要出現在圖片上的內容請寫成真的元素。
            圖表裡面左右捲動的長條與明細表，匯出時會攤開成完整的寬度。
          </p>
          <p class="text-sm text-content-secondary mt-2">
            <strong>字型：</strong>PNG 會把圖上用到的網頁字型放進去，字跟畫面上一樣；字型主機連不上時最多等 3 秒，改用電腦裡的字型。
            SVG 只寫字型的名稱，在沒有那個字型的電腦上打開會換成別的字型。只在瀏覽器裡看的 SVG 可以給
            <code>embedFonts: true</code> 放進去；簡報與繪圖軟體讀不到檔案裡的字型，中文字型又大，所以預設不放。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { lazyDemo } from './components/docLazy.js'
import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import { ChptChartFrame, ChptCodeBlock, ChptRefreshControl, ChptSegmented, HorizontalBarChart, PieChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 只在下方段落用到的元件：段落渲染時才下載
const ControlChart = lazyDemo(() => import('@/components/library/charts/ControlChart.vue'))
const StatusScatterMap = lazyDemo(() => import('@/components/library/charts/StatusScatterMap.vue'))
const TimeSeriesChart = lazyDemo(() => import('@/components/library/charts/TimeSeriesChart.vue'))
const DotPlotChart = lazyDemo(() => import('@/components/library/charts/DotPlotChart.vue'))
const MarimekkoChart = lazyDemo(() => import('@/components/library/charts/MarimekkoChart.vue'))
const OeeChart = lazyDemo(() => import('@/components/library/charts/OeeChart.vue'))

const defects = [
  { reason: '錫橋（短路）', count: 132 },
  { reason: '空焊', count: 98 },
  { reason: '零件偏移', count: 76 },
  { reason: '立碑（墓碑效應）', count: 41 },
  { reason: '錫珠', count: 35 },
  { reason: '極性反向', count: 22 },
  { reason: '缺件', count: 18 },
  { reason: '錫量不足', count: 12 },
]
const orderStatus = [
  { status: '生產中', count: 42 },
  { status: '待料', count: 18 },
  { status: '已完工', count: 96 },
  { status: '暫停', count: 7 },
]
const output = [
  { name: 'SMT-01', qty: 1380 },
  { name: 'SMT-02', qty: 1124 },
  { name: 'SMT-03', qty: 968 },
  { name: 'DIP-01', qty: 742 },
]

// 放大檢視、資料表、複製
const hourly = Array.from({ length: 72 }, (_, i) => {
  const at = new Date(2026, 10, 10, i)
  const shift = at.getHours() < 8 ? 0.82 : 1 // 大夜班產出較低
  const down = i >= 40 && i <= 42 ? 0.3 : 1 // 11/11 下午換線
  const qty = Math.round((310 + 28 * Math.sin(i / 3) + ((i * 37) % 23)) * shift * down)
  return { at, qty, plan: 300, rate: qty / 300 }
})
const hourlyColumns = [
  { key: 'at', title: '時間' },
  { key: 'qty', title: '產出' },
  { key: 'plan', title: '計畫' },
  { key: 'rate', title: '達成率', format: (v) => `${(v * 100).toFixed(1)}%` },
]
const hourlySeries = [
  { name: '產出', data: hourly.map((d) => ({ x: d.at, y: d.qty })) },
  { name: '計畫', data: hourly.map((d) => ({ x: d.at, y: d.plan })) },
]
const updatedAt = Date.now() - 95 * 60000
const defectView = ref('table')
const totalDefects = defects.reduce((sum, d) => sum + d.count, 0)
const defectRows = defects.map((d, i) => ({ ...d, ratio: Math.round((d.count / totalDefects) * 1000) / 10, last: [118, 104, 92, 38, null, 25, 9, 14][i] }))
const defectColumns = [
  { key: 'reason', title: '不良原因' },
  { key: 'count', title: '本週' },
  { key: 'last', title: '上週' },
  { key: 'ratio', title: '占比（%）' },
]

// 圖表配合外框的高度
const frameHeight = ref('20rem')
const heightOptions = [
  { label: '矮（15rem）', value: '15rem' },
  { label: '一般（20rem）', value: '20rem' },
  { label: '高（40rem）', value: '40rem' },
]
const mix = [
  ['SMT-01', 132, 98, 41],
  ['SMT-02', 64, 120, 22],
  ['DIP-01', 18, 35, 76],
].flatMap(([x, ...counts]) => counts.map((value, i) => ({ x, y: ['錫橋', '空焊', '零件偏移'][i], value })))
const shiftRates = [
  ['印刷', 0.8, 1.4],
  ['貼片', 1.2, 1.1],
  ['回焊', 0.6, 0.9],
  ['自動光學檢查', 1.9, 2.6],
  ['插件', 2.2, 3.1],
  ['波焊', 1.5, 1.7],
  ['功能測試', 0.9, 0.7],
  ['包裝', 0.3, 0.5],
].map(([station, 早班, 晚班]) => ({ station, 早班, 晚班 }))
const oeeItems = [
  { id: 'smt1', name: 'SMT-01', plannedTime: 480, losses: { breakdown: 32, setup: 24, minorStops: 18, reducedSpeed: 14, startupRejects: 3, productionRejects: 7 } },
  { id: 'smt2', name: 'SMT-02', plannedTime: 480, losses: { breakdown: 8, setup: 30, minorStops: 12, reducedSpeed: 9, startupRejects: 2, productionRejects: 4 } },
]

// 定時更新：樣本往前推一批，不良件數增加、名次會變
let lotNo = 0
const nextSample = () => ({ lot: `B${String(++lotNo).padStart(3, '0')}`, value: Math.round((120 + (Math.random() - 0.5) * 14) * 10) / 10 })
const samples = shallowRef(Array.from({ length: 30 }, nextSample))
const liveDefects = shallowRef(defects)
const liveInterval = ref(3000)
const liveRange = ref(null)
const liveSample = ref(null)
const livePicked = ref([])
async function fetchLive() {
  samples.value = [...samples.value.slice(1), nextSample()]
  liveDefects.value = liveDefects.value.map((d) => ({ ...d, count: d.count + Math.floor(Math.random() * 15) }))
}

const demoState = ref('normal')
const stateOptions = [
  { label: '正常', value: 'normal' },
  { label: '載入中', value: 'loading' },
  { label: '沒有資料', value: 'empty' },
  { label: '錯誤', value: 'error' },
]

// 固定亂數種子：每次重新整理畫面都一樣
function seeded(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}
const scatterPoints = shallowRef(
  (() => {
    const rand = seeded(11)
    return Array.from({ length: 20_000 }, (_, i) => {
      const r = Math.sqrt(rand()) * 100
      const a = rand() * Math.PI * 2
      const edge = r > 85
      const p = rand()
      return {
        id: `P-${i}`,
        x: r * Math.cos(a),
        y: r * Math.sin(a),
        status: edge ? (p < 0.25 ? 'FAIL' : p < 0.5 ? 'NEARFAIL' : 'PASS') : p < 0.02 ? 'FAIL' : p < 0.06 ? 'NEARFAIL' : 'PASS',
      }
    })
  })()
)

const preview = shallowRef(null)
function onExport({ blob, filename, format }) {
  if (format !== 'png' && format !== 'svg') return
  if (preview.value) URL.revokeObjectURL(preview.value.url)
  preview.value = { url: URL.createObjectURL(blob), filename, size: blob.size }
}
onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value.url))

const basicCode = `<ChptChartFrame
  title="本週不良原因"
  description="SMT 線 · 單位：件"
  height="18rem"
  exportable
  filename="不良原因-第46週"
  :csv-data="defects"
  :csv-columns="[{ key: 'reason', title: '不良原因' }, { key: 'count', title: '數量' }]"
>
  <HorizontalBarChart :data="defects" label-field="reason" value-field="count" auto-resize />
</ChptChartFrame>`

const viewCode = `<ChptChartFrame
  title="每小時產出"
  height="18rem"
  exportable
  copyable                      // 匯出選單多出「複製圖片」「複製資料」
  expandable                    // v-model:expanded
  view-switchable               // v-model:view = 'chart' | 'table'
  :csv-data="hourly"            // 資料表、CSV、複製資料都用它
  :csv-columns="[
    { key: 'at', title: '時間' },
    { key: 'qty', title: '產出' },
    // format 只影響資料表裡的寫法；CSV 仍是原始值
    { key: 'rate', title: '達成率', format: (v) => (v * 100).toFixed(1) + '%' },
  ]"
  :updated-at="lastFetchedAt"   // 2 小時前更新
  :stale-after="60"             // 超過 60 分鐘提醒
>
  <!-- 放大時多顯示一點內容 -->
  <template #default="{ expanded }">
    <HorizontalBarChart :data="rows" :top-n="expanded ? 12 : 6" auto-resize />
  </template>
  <template #actions>
    <ChptRefreshControl :refresh="fetchRows" />
  </template>
</ChptChartFrame>`

const heightCode = `<!-- 圖表不用給高度：放大、改外框高度時圖表都跟著 -->
<ChptChartFrame title="各線不良組成" height="20rem" expandable>
  <MarimekkoChart :data="mix" auto-resize />
</ChptChartFrame>

<!-- 高度由列數決定的圖：每列配合外框；要固定就自己給 row-height -->
<ChptChartFrame title="各站早晚班不良率" height="20rem">
  <DotPlotChart :data="rates" category-field="station" auto-resize />
</ChptChartFrame>

<!-- 旁邊還有說明文字：自動扣掉 -->
<ChptChartFrame title="直通率" height="20rem">
  <p class="mb-2 text-xs">目標 98%</p>
  <CandlestickChart :data="rows" auto-resize />
</ChptChartFrame>

<!-- 兩張圖上下排：分不出誰該多高，各自維持原本的高度；要控制比例就自己給 height -->
<ChptChartFrame title="產量與不良" height="30rem">
  <TimeSeriesChart :series="output" :height="280" auto-resize />
  <HistogramChart :data="defects" auto-resize />   <!-- 剩下的都給它 -->
</ChptChartFrame>`

const statesCode = `<ChptChartFrame
  title="各線產出"
  height="16rem"
  exportable
  :loading="loading"
  :empty="!loading && !rows.length"
  :error="errorMessage"
  @retry="fetchRows"
>
  <HorizontalBarChart :data="rows" label-field="name" value-field="qty" auto-resize />
</ChptChartFrame>`

const liveCode = `<ChptChartFrame title="錫膏厚度" height="20rem">
  <template #actions>
    <ChptRefreshControl v-model:interval="interval" :refresh="fetchSamples" />
  </template>
  <!-- 樣本往前推時，range 與 selected 會收到新的位置 -->
  <ControlChart :data="samples" label-field="lot" zoomable selectable v-model:range="range" v-model:selected="selected" auto-resize />
</ChptChartFrame>

// 抓到新的直接換掉：不用先清空，也不用記住使用者正在看哪裡
async function fetchSamples(signal) {
  samples.value = await api.samples({ last: 30, signal })
}`

const customCode = `<!-- 不自動下載：拿到 Blob 自己處理 -->
<ChptChartFrame :exportable="['png', 'svg']" :auto-download="false" @export="upload">…</ChptChartFrame>

// 或用 ref
const blob = await frame.value.exportAs('png')

// 不用外框，直接把畫面上任一塊區域匯出（也可以只給一個 <svg>）
import { exportChart, downloadBlob } from '@/components/library'
downloadBlob(await exportChart(el, 'svg'), '報表.svg')

// 自己的圖表裡不想出現在圖片上的東西
<button type="button" data-export-ignore @click="reset">重設</button>`

const frameProps = [
  { name: 'title / description', type: 'string', def: "''", desc: '標題與說明（資料範圍、單位…）；會畫進匯出的圖片' },
  { name: 'height', type: 'string', def: '—', desc: '圖表區的高度（CSS 值）。圖表開 auto-resize、自己沒給高度時會配合：圖例、摘要、旁邊的說明文字扣掉後都留給圖；放不下時在外框裡捲動。不給時由內容決定。放大檢視一律撐滿' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '半透明遮罩＋Spinner，舊的圖留在底下；設 aria-busy' },
  { name: 'empty / emptyText', type: 'boolean / string', def: 'false / 語系（繁中「沒有資料」）', desc: '沒有資料：以空狀態取代圖表（載入中時不顯示）' },
  { name: 'error', type: 'boolean | string', def: 'false', desc: '錯誤：true 顯示預設訊息、字串顯示該訊息；附重試鈕' },
  { name: 'exportable', type: "boolean | ('png' | 'svg' | 'csv')[]", def: 'false', desc: '匯出選單；true 為 PNG + SVG（有 csvData 時加 CSV）' },
  { name: 'filename', type: 'string', def: 'title', desc: '下載檔名（不含副檔名）；不允許的字元會換成 _' },
  { name: 'csvData / csvColumns', type: 'object[] / ChartFrameColumn[]', def: '—', desc: '圖的資料與欄位 { key, title?, format? }：CSV、複製資料、資料表都用它；format(value, row) 只影響資料表裡的寫法。有 csvData 才出現這些選項。以 = + - @ 開頭的文字會加上單引號，避免被試算表當成公式' },
  { name: 'exportScale', type: 'number', def: '2', desc: 'PNG 倍率' },
  { name: 'exportBackground', type: 'string', def: '外框底色', desc: "匯出圖片的底色；深色模式就是深底，'transparent' 為透明" },
  { name: 'autoDownload', type: 'boolean', def: 'true', desc: 'false 時只送 export 事件、不下載' },
  { name: 'copyable', type: 'boolean', def: 'false', desc: '選單多出「複製圖片」「複製資料」；瀏覽器不支援的不顯示' },
  { name: 'viewSwitchable / view', type: "boolean / 'chart' | 'table'", def: "false / 'chart'", desc: '可以切換成資料表（v-model:view），點標題排序；最多列 500 筆。切換時圖表只是隱藏，縮放與選取都還在' },
  { name: 'expandable / expanded', type: 'boolean', def: 'false', desc: '可以放大到整個視窗（v-model:expanded），圖表不重新掛載。放大時內容搬到 body 底下，外層頁面寫給外框內部的 CSS 不會套用' },
  { name: 'updatedAt / staleAfter', type: 'Date | number | string | null / number | null', def: 'null', desc: '資料更新時間（「3 分鐘前更新」，不會出現在匯出圖片）；超過幾分鐘提醒可能過時' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '沒有 title 時整個區塊的名稱' },
]
const frameEvents = [
  { name: 'export', params: '({ format, blob, filename })', desc: '匯出完成（自動下載時也會送）' },
  { name: 'export-error', params: '({ format, error })', desc: '匯出失敗（同時以 aria-live 告知）' },
  { name: 'copy', params: "({ type: 'image' | 'data', ok })", desc: '複製到剪貼簿；ok 為 false 表示被瀏覽器擋下' },
  { name: 'update:view / update:expanded', params: "('chart' | 'table') / (boolean)", desc: '切換資料表、放大或收合（v-model）' },
  { name: 'retry', params: '—', desc: '錯誤狀態下按了重試' },
]
const frameSlots = [
  { name: 'default', params: '{ expanded }', desc: '圖表；放大時可以多顯示一點內容' },
  { name: 'title', params: '—', desc: '自訂標題內容（有 title 時才出現）' },
  { name: 'actions', params: '{ expanded, view }', desc: '右上角、匯出選單左邊的動作（不會出現在匯出圖片）；放大後也在' },
  { name: 'empty', params: '—', desc: '自訂空狀態' },
  { name: 'error', params: '{ message, retry }', desc: '自訂錯誤畫面' },
  { name: 'footer', params: '—', desc: '底部說明（資料來源、更新時間…）' },
]
const frameMethods = [
  { name: 'exportAs(format)', type: "(format) => Promise<Blob>", desc: '產生匯出檔，不下載；正在看資料表時，圖片仍是圖表' },
  { name: 'download(format)', type: "(format) => Promise<Blob>", desc: '匯出並下載（autoDownload 為 false 時只送 export 事件）' },
  { name: 'copy(type)', type: "('image' | 'data') => Promise<boolean>", desc: '複製到剪貼簿；成功回傳 true。要在點擊事件裡直接呼叫' },
  { name: 'setView(view) / setExpanded(value)', type: "('chart' | 'table') => void / (boolean) => void", desc: '切換資料表、放大或收合' },
]
const exportUtils = [
  { name: 'exportChart(el, format, options?)', type: "(HTMLElement | SVGSVGElement, 'png' | 'svg', { scale?, background?, padding?, embedFonts? }) => Promise<Blob>", desc: '把畫面上任一塊區域匯出成圖片。scale 為 PNG 倍率（預設 2，整張超過瀏覽器的上限時自動降低）、padding 為四周留白（預設 12）、embedFonts 把網頁字型放進檔案（PNG 預設放、SVG 預設不放）' },
  { name: 'elementToSvg(el, options?)', type: '(HTMLElement | SVGSVGElement, options) => { svg, width, height }', desc: '轉成 SVG 字串（不含字型）' },
  { name: 'toCsv(rows, columns?) / csvBlob(rows, columns?)', type: '→ string / Blob', desc: 'CSV 字串（不含 BOM）/ 帶 BOM 的 Blob' },
  { name: 'downloadBlob(blob, filename)', type: '(Blob, string) => void', desc: '觸發瀏覽器下載' },
]
</script>
