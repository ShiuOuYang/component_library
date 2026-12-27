<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">DendrogramChart 樹狀分群圖</h1>
        <p class="text-lg text-content-secondary">
          每個項目一組數值（例如每台機台的溫度、壓力、Cycle Time、不良率），由下而上把最相近的合併成一棵樹：
          找出「行為相似的機台」「參數相近的批次」，切在某個距離就分成幾群。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="machines" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">哪些射出機的狀態相似</h2>
        <p class="text-sm text-content-secondary mb-4">
          12 台射出機各有 5 個參數的平均值，單位都不同，所以預設先標準化（每個欄位平均 0、標準差 1）再算距離。
          樹枝越往右合併，表示兩群差越多；紅色虛線是切線，左邊的色點是各台所屬的群。
          <strong>點或拖曳下方距離軸</strong>移動切線，或用標題列的 <strong>− ＋</strong> 調整群數（<code>v-model:cut-height</code>）；
          <strong>滑過樹枝</strong>看合併距離與成員，<strong>滑過一列</strong>看最相近的機台與原始數值；
          <strong>點一列選取</strong>（<code>v-model:selected</code>），它到樹根的路徑會加粗。
          Tab 進圖後 ↑ ↓ 逐台、Enter 選取、＋ − 調整群數、← → 移動切線、Esc 關閉。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <code>show-profile</code> 直接寫出每一群的特徵（和全部平均差幾個標準差），不用逐台比對數值；
          <code>show-quality</code> 列出分群清楚度（輪廓係數，越接近 1 越清楚），有更清楚的群數時給一鍵調整的按鈕；
          <code>method-switchable</code> 切換合併方式與距離，群數不變，可以看結果穩不穩。
        </p>
        <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <DendrogramChart
            v-model:selected="picked"
            v-model:cut-height="cut"
            :data="machines"
            label-field="machine"
            :fields="fields"
            :field-labels="fieldLabels"
            :clusters="3"
            show-profile
            show-quality
            method-switchable
            title="射出機狀態分群"
            :auto-resize="true"
            @clusters-change="(list) => (groups = list)"
          />
        </div>
        <p class="mt-2 text-sm text-content-secondary" aria-live="polite">
          clusters-change：{{ groups.map((g, i) => `第 ${i + 1} 群 ${g.join('、')}`).join('；') }}
        </p>
        <p class="mt-1 text-sm text-content-secondary">
          已選：<strong class="text-content-primary">{{ picked || '（無）' }}</strong>；切線距離：<strong class="text-content-primary tabular-nums">{{ cut === null ? '（依群數）' : cut.toFixed(2) }}</strong>
        </p>
        <ChptCodeBlock class="mt-4" :code="mCode" />
      </section>

      <section id="options" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">距離與合併方式</h2>
          <p class="text-sm text-content-secondary mb-4">
            <code>metric</code>：<code>euclidean</code> 看數值本身差多少；<code>correlation</code>（1 − 相關係數）只看各參數的「起伏形狀」像不像，
            適合找趨勢相同但水準不同的項目。<code>linkage</code>：<code>average</code>（預設）用兩群所有成員距離的平均，
            <code>complete</code> 用最遠的一對（群比較緊湊），<code>single</code> 用最近的一對（容易串成一長條）。
            某一欄缺值時只用兩邊都有值的欄位計算。
          </p>
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">距離：</span>
            <ChptButton v-for="m in metrics" :key="m.value" size="sm" :class="metric === m.value ? '' : 'is-outline'" @click="metric = m.value">{{ m.label }}</ChptButton>
            <span class="ml-2 text-content-secondary">合併：</span>
            <ChptButton v-for="l in linkages" :key="l.value" size="sm" :class="linkage === l.value ? '' : 'is-outline'" @click="linkage = l.value">{{ l.label }}</ChptButton>
          </div>
          <div class="min-w-0 bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <DendrogramChart
              :data="machines"
              label-field="machine"
              :fields="fields"
              :field-labels="fieldLabels"
              :metric="metric"
              :linkage="linkage"
              :clusters="3"
              :auto-resize="true"
            />
          </div>
          <ChptCodeBlock class="mt-4" :code="oCode" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="DendrogramChart" title="Props" :rows="props" />
          <ApiTable of="-" title="資料格式" :rows="dataRows" />
          <ApiTable of="DendrogramChart" title="Events" :rows="events" />
          <ApiTable of="DendrogramChart" title="Slots" :rows="slots" />
          <ApiTable of="DendrogramChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>什麼時候用：</strong>項目有好幾個數值、想知道誰跟誰像時。只有兩個數值直接用 ScatterChart；要看參數彼此的關係用 ScatterMatrixChart 或 CorrelationMatrix。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, DendrogramChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

// 以固定的偽隨機產生資料，畫面每次一樣
const rand = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
// 三種狀態：正常、模溫偏高（Cycle 長、不良多）、壓力不穩（震動大）
const profiles = [
  { names: ['IM-01', 'IM-04', 'IM-07', 'IM-10', 'IM-12'], temp: 62, pressure: 85, cycle: 28, scrap: 0.8, vibration: 1.2 },
  { names: ['IM-02', 'IM-05', 'IM-09'], temp: 71, pressure: 84, cycle: 33, scrap: 2.4, vibration: 1.4 },
  { names: ['IM-03', 'IM-06', 'IM-08', 'IM-11'], temp: 63, pressure: 92, cycle: 29, scrap: 1.5, vibration: 3.1 },
]
const machines = profiles
  .flatMap((p, k) =>
    p.names.map((machine, i) => ({
      machine,
      temp: +(p.temp + (rand(i, k + 1) - 0.5) * 4).toFixed(1),
      pressure: +(p.pressure + (rand(i, k + 7) - 0.5) * 4).toFixed(1),
      cycle: +(p.cycle + (rand(i, k + 13) - 0.5) * 2).toFixed(1),
      scrap: +(p.scrap + (rand(i, k + 19) - 0.5) * 0.6).toFixed(2),
      vibration: +(p.vibration + (rand(i, k + 23) - 0.5) * 0.6).toFixed(2),
    }))
  )
  .sort((a, b) => a.machine.localeCompare(b.machine))
const fields = ['temp', 'pressure', 'cycle', 'scrap', 'vibration']
const fieldLabels = { temp: '模溫（°C）', pressure: '射出壓力（MPa）', cycle: 'Cycle Time（秒）', scrap: '不良率（%）', vibration: '震動（mm/s）' }
const picked = ref(null)
const cut = ref(null)
const groups = ref([])
const mCode = `<DendrogramChart
  v-model:selected="picked"
  v-model:cut-height="cut"           // null 時依 clusters
  :data="[{ machine: 'IM-01', temp: 62.3, pressure: 85.1, cycle: 28.2, scrap: 0.8, vibration: 1.2 }, …]"
  label-field="machine"
  :fields="['temp', 'pressure', 'cycle', 'scrap', 'vibration']"
  :field-labels="{ temp: '模溫（°C）', … }"
  :clusters="3"
  show-profile                       // 每一群哪些欄位偏高、偏低
  show-quality                       // 分群清楚度與建議的群數
  method-switchable                  // v-model:linkage、v-model:metric
  @clusters-change="(groups) => …"   // [['IM-01', 'IM-04', …], …]
/>`

const metrics = [
  { value: 'euclidean', label: '歐氏距離' },
  { value: 'correlation', label: '1 − 相關係數' },
]
const linkages = [
  { value: 'average', label: '平均' },
  { value: 'complete', label: '最遠' },
  { value: 'single', label: '最近' },
]
const metric = ref('euclidean')
const linkage = ref('average')
const oCode = `<DendrogramChart
  :data="rows"
  label-field="machine"
  :fields="fields"
  metric="correlation"               // euclidean（預設）/ correlation
  linkage="complete"                 // average（預設）/ complete / single
  :standardize="true"                // 預設先標準化各欄位
/>`

const props = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '每列一個項目；名稱重複時只留第一筆' },
  { name: 'labelField', type: 'string', def: "'label'", desc: '項目名稱欄位' },
  { name: 'fields', type: 'string[]', def: '[]', desc: '數值欄位；空陣列時用第一列所有數值欄位' },
  { name: 'fieldLabels', type: 'Record<string, string>', def: '{}', desc: '欄位顯示名稱（提示框用）' },
  { name: 'standardize', type: 'boolean', def: 'true', desc: '先把每個欄位標準化成平均 0、標準差 1' },
  { name: 'linkage', type: "'average' | 'complete' | 'single'", def: "'average'", desc: '兩群的距離：平均、最遠的一對、最近的一對（v-model:linkage）' },
  { name: 'metric', type: "'euclidean' | 'correlation'", def: "'euclidean'", desc: '項目的距離：歐氏距離或 1 − 相關係數（v-model:metric）' },
  { name: 'methodSwitchable', type: 'boolean', def: 'false', desc: '顯示合併方式與距離的切換；切換後群數不變' },
  { name: 'showProfile', type: 'boolean', def: 'false', desc: '列出每一群的特徵：與全部平均差半個標準差以上的欄位，最多三個' },
  { name: 'showQuality', type: 'boolean', def: 'false', desc: '列出分群清楚度（輪廓係數）、建議的群數、比較像別群的項目' },
  { name: 'clusters', type: 'number | null', def: '3', desc: '群數（沒給 cutHeight 時用；null 時不切）。使用者拖過切線後，資料更新時維持他切成的群數' },
  { name: 'cutHeight', type: 'number | null', def: 'null', desc: '切的距離（v-model:cut-height），優先於 clusters' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的項目（v-model:selected）；沒綁時自己記著。寫 :selected="null" 則只送事件、圖上不標' },
  { name: 'colors', type: 'string[] | null', def: 'null', desc: '各群的顏色；未指定時用類別色，超過色數的群用「其他」色' },
  { name: 'rowHeight', type: 'number', def: '22', desc: '每列高度（px）；沒給時在 ChptChartFrame 裡配合外框加高（最多兩倍）或縮一點' },
  { name: 'width', type: 'number', def: '640', desc: '寬度' },
  { name: 'autoResize / debounceDelay', type: 'boolean / number', def: 'false / 100', desc: '寬度跟著容器／防抖毫秒' },
  { name: 'title / distanceLabel', type: 'string', def: "'' / ''", desc: '標題／距離軸名稱（預設「距離」）' },
  { name: 'valueFormat / labelFormat', type: '(v) => string', def: 'null', desc: '距離、項目名稱的顯示文字' },
  { name: 'enableTooltip', type: 'boolean', def: 'true', desc: '內建提示（tooltip 插槽不受影響）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const dataRows = [
  { name: 'DendrogramLeaf', type: '{ key, cluster, nearest, datum }', def: '—', desc: 'cluster 由 1 起算（依畫面由上而下）；nearest 為 { key, distance } 或 null' },
  { name: 'DendroNode', type: '{ id, height, children, members, index }', def: '—', desc: '葉節點 id 是項目名稱；合併節點 id 為 n0、n1…，height 是合併距離' },
]
const events = [
  { name: 'leaf-hover', params: '(leaf: DendrogramLeaf | null)', desc: '滑過或鍵盤移到的項目；離開時為 null' },
  { name: 'leaf-click', params: '(leaf: DendrogramLeaf)', desc: '點一列或鍵盤 Enter（同時切換選取）' },
  { name: 'node-hover', params: '(node: DendroNode | null)', desc: '滑過的樹枝' },
  { name: 'update:selected', params: '(key: string | null)', desc: '選取改變（v-model）' },
  { name: 'update:cutHeight', params: '(value: number)', desc: '切線移動（拖曳、點距離軸、− ＋、鍵盤）' },
  { name: 'update:linkage', params: '(linkage: DendroLinkage)', desc: '切換合併方式（v-model）' },
  { name: 'update:metric', params: '(metric: DendroMetric)', desc: '切換距離（v-model）' },
  { name: 'clusters-change', params: '(clusters: string[][])', desc: '分群改變時（掛載時也送一次）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const slots = [{ name: 'tooltip', params: "{ tooltipData: { kind: 'leaf', leaf } | { kind: 'node', node } | null, tooltipVisible }", desc: '自訂提示' }]
const methods = [
  { name: 'tree()', type: '() => DendroNode | null', desc: '分群樹' },
  { name: 'clusters()', type: '() => string[][]', desc: '目前的分群' },
  { name: 'cutHeight()', type: '() => number | null', desc: '目前切的距離' },
  { name: 'setClusters(k)', type: '(k: number) => void', desc: '改成幾群' },
  { name: 'setLinkage(linkage) / setMetric(metric)', type: '(value) => void', desc: '切換合併方式、距離（群數不變）' },
  { name: 'profiles()', type: '() => ClusterProfile[]', desc: '每一群的特徵：{ cluster, size, fields: [{ index, mean, z }] }' },
  { name: 'quality()', type: '() => ClusterQuality | null', desc: '分群清楚度：{ score, byItem }；少於兩群時為 null' },
]
const fns = [
  { name: 'dendroItems(data, labelField, fields)', type: '→ DendroItem[]', def: '—', desc: '由資料列取出項目' },
  { name: 'standardize(items)', type: '→ DendroItem[]', def: '—', desc: '各欄標準化' },
  { name: 'itemDistance(a, b, metric?)', type: '→ number', def: '—', desc: '兩個項目的距離（只用兩邊都有值的欄位）' },
  { name: 'clusterTree(items, { linkage, metric })', type: '→ DendroNode | null', def: '—', desc: '階層分群' },
  { name: 'cutTree(root, cut) / cutHeightForK(root, k)', type: '→ string[][] / number', def: '—', desc: '切在某個距離；分成 k 群要切在哪' },
  { name: 'dendroNodes(root)', type: '→ DendroNode[]', def: '—', desc: '所有節點（先根後子）' },
  { name: 'clusterProfiles(items, clusters)', type: '→ ClusterProfile[]', def: '—', desc: '每一群各欄位的平均與差幾個標準差' },
  { name: 'clusterQuality(items, clusters, metric?)', type: '→ ClusterQuality | null', def: '—', desc: '輪廓係數：平均與每個項目' },
  { name: 'bestClusterCount(root, items, metric?, maxK?)', type: '→ { k, score } | null', def: '—', desc: '2～maxK（預設 8）群裡最清楚的群數' },
]
</script>
