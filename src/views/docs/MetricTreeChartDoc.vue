<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">MetricTreeChart 指標樹</h1>
        <p class="text-lg text-content-secondary">
          把一個結果指標拆成驅動因子（營收 = 出貨量 × 單價、OEE = 稼動率 × 性能 × 良率），一路往下找到真正落後的那一項。
          每個節點顯示實績、目標與差異率，左邊色條表示優於、接近或落後目標；上層沒給值時依運算子由下層算出來。
          差異最不利的葉節點會被框起來、自動展開到它。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="revenue" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">月營收拆解：總數達標，產品線 B 落後</h2>
        <p class="text-sm text-content-secondary mb-4">
          營收比目標高 2.4%，看起來沒事；拆開後發現是單價撐住的 —— 出貨量其實落後，問題在產品線 B（−13%）。
          營收與出貨量都沒有直接給值，由下層算出來（標「計算」）。
          <strong>點節點</strong>打開明細（<code>v-model:selected</code>），輸入模擬值或按 ±5%（<code>v-model:overrides</code>）：
          上層依運算子重算，標「模擬」，下方列出對營收的影響——例如把產品線 B 拉回目標，營收會多多少。Esc 關閉明細。
        </p>
        <MetricTreeChart
          v-model:selected="revSelected"
          v-model:overrides="revOverrides"
          :data="revenue"
          :value-format="moneyFmt"
          title="11 月營收"
          @select="(n) => (picked = n.label)"
        />
        <p class="mt-2 text-xs text-content-secondary" aria-live="polite">
          選取：{{ picked || '（點一個節點）' }}；v-model:overrides = {{ JSON.stringify(revOverrides) }}
        </p>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="oee" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">OEE 拆解：停機時間是主因</h2>
          <p class="text-sm text-content-secondary mb-4">
            OEE = 稼動率 × 性能稼動率 × 良率。停機時間是「越低越好」（<code>higherIsBetter: false</code>），實績 62 分鐘比目標 40 分鐘多，所以標成落後；
            容許範圍設為 ±1%（<code>tolerance</code>），一開始全部展開（<code>expand-depth</code>）。
          </p>
          <MetricTreeChart :data="oee" :tolerance="0.01" :expand-depth="5" :value-format="oeeFmt" title="SMT-2 今日 OEE" />
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="MetricTreeChart" title="Props" :rows="props" />
          <ApiTable of="MetricTreeChart" title="Events" :rows="events" />
          <ApiTable of="MetricTreeChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="MetricNode 與計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>上層的目標若也由下層算出來，乘除關係下的目標不一定等於你們真正訂的目標（例如兩個 95% 相乘是 90.25%），
            有正式目標時請直接寫在上層。鍵盤：↑ ↓ 移動、→ 展開或進到第一個子項、← 收合或回到上層、Home / End、Enter 選取並切換展開。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock, MetricTreeChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const revenue = {
  id: 'rev',
  label: '營收',
  op: '×',
  children: [
    {
      id: 'qty',
      label: '出貨量',
      unit: '台',
      op: '+',
      children: [
        { id: 'a', label: '產品線 A（控制器）', value: 5200, target: 5000, unit: '台' },
        { id: 'b', label: '產品線 B（電源）', value: 3900, target: 4500, unit: '台', note: '主要客戶延後拉貨' },
        { id: 'c', label: '產品線 C（模組）', value: 2600, target: 2500, unit: '台' },
      ],
    },
    { id: 'price', label: '平均單價', value: 1050, target: 1000, unit: '元' },
  ],
}
const moneyFmt = (v, n) => (n.id === 'rev' ? `${(v / 10000).toLocaleString('zh-TW', { maximumFractionDigits: 0 })} 萬元` : `${v.toLocaleString('zh-TW')}${n.unit ? ` ${n.unit}` : ''}`)
const picked = ref('')
const revSelected = ref(null)
const revOverrides = ref({})

const oee = {
  id: 'oee',
  label: 'OEE',
  target: 0.8,
  op: '×',
  children: [
    {
      id: 'avail',
      label: '稼動率',
      op: '÷',
      children: [
        {
          id: 'run',
          label: '運轉時間',
          unit: '分',
          op: '-',
          children: [
            { id: 'plan', label: '計畫時間', value: 480, target: 480, unit: '分' },
            { id: 'down', label: '停機時間', value: 62, target: 40, unit: '分', higherIsBetter: false },
          ],
        },
        { id: 'plan2', label: '計畫時間', value: 480, target: 480, unit: '分' },
      ],
    },
    { id: 'perf', label: '性能稼動率', value: 0.93, target: 0.95 },
    {
      id: 'quality',
      label: '良率',
      op: '÷',
      children: [
        { id: 'good', label: '良品數', value: 3650, target: 3700, unit: '片' },
        { id: 'total', label: '總產出', value: 3700, target: 3750, unit: '片' },
      ],
    },
  ],
}
const RATIO = new Set(['oee', 'avail', 'perf', 'quality'])
const oeeFmt = (v, n) => (RATIO.has(n.id) ? `${(v * 100).toFixed(1)}%` : `${v.toLocaleString('zh-TW')}${n.unit ? ` ${n.unit}` : ''}`)

const sample = `<MetricTreeChart
  :data="tree" :value-format="fmt" @select="onSelect"
  v-model:selected="selected"     // 選取的節點 id，打開明細
  v-model:overrides="overrides"   // 模擬值 { b: 4500 }；上層依運算子重算
/>

const tree = {
  id: 'rev', label: '營收', op: '×',          // 上層沒給 value：由下層相乘
  children: [
    { id: 'qty', label: '出貨量', op: '+', children: [
      { id: 'a', label: '產品線 A', value: 5200, target: 5000 },
      { id: 'b', label: '產品線 B', value: 3900, target: 4500 },
    ] },
    { id: 'price', label: '平均單價', value: 1050, target: 1000, unit: '元' },
    // 成本、不良率等越低越好：higherIsBetter: false
  ],
}`
const props = [
  { name: 'data', type: 'MetricNode | null', def: '—', desc: '樹的根節點' },
  { name: 'tolerance', type: 'number', def: '0.02', desc: '差異率在 ± 這個範圍內算接近目標' },
  { name: 'expandDepth', type: 'number', def: '1', desc: '一開始展開到第幾層（0 = 只有根）；之後資料更新時，展開、收起過的維持原樣' },
  { name: 'highlightWorst', type: 'boolean', def: 'true', desc: '框出差異最不利的葉節點並展開到它，標題旁列出；使用者自己收起來的不會再打開' },
  { name: 'valueFormat', type: '(v, node) => string', def: '千分位（整數完整，小數留 4 位有效數字）+ 單位', desc: '數值格式（實績與目標）' },
  { name: 'title', type: 'string', def: "''", desc: '標題（也是樹的無障礙名稱）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
  { name: 'selected', type: 'string | null', def: 'null', desc: 'v-model:selected：選取的節點 id；下方顯示明細' },
  { name: 'overrides', type: 'Record<string, number> | null', def: 'null', desc: 'v-model:overrides：模擬值（節點 id → 值）；上層依運算子重算（乘除按比例、加減按差額）' },
  { name: 'simulatable', type: 'boolean', def: 'true', desc: '明細裡可輸入模擬值或按 ±5%' },
]
const events = [
  { name: 'select', params: '(node: ResolvedMetric)', desc: '點選節點（含計算後的值、差異、狀態）' },
  { name: 'toggle', params: '(id, expanded)', desc: '展開或收合一個節點' },
  { name: 'update:selected', params: '(id | null)', desc: '選取改變；Esc 或「關閉」為 null' },
  { name: 'update:overrides', params: '(overrides)', desc: '模擬值改變（輸入、±5%、還原、全部還原）' },
]
const methods = [
  { name: 'expandAll()', type: '() => void', desc: '全部展開' },
  { name: 'collapseAll()', type: '() => void', desc: '全部收合' },
  { name: 'resolved()', type: '() => ResolvedMetric | null', desc: '計算後的整棵樹（有模擬值時已套用）' },
  { name: 'select(id)', type: '(id: string | null) => void', desc: '選取節點；null 取消' },
  { name: 'simulate(id, v)', type: '(id: string, v: number | null) => void', desc: '設定某個節點的模擬值；null 還原' },
  { name: 'clearSimulation()', type: '() => void', desc: '清除全部模擬值' },
]
const fns = [
  { name: 'MetricNode', type: "{ id, label, value?, target?, unit?, op?: '+' | '-' | '×' | '÷', higherIsBetter?, note?, children? }", def: '—', desc: 'op 決定上層怎麼由下層組成' },
  { name: 'resolveMetricTree(node, tolerance?)', type: '→ ResolvedMetric', def: '—', desc: '算出缺少的值、差異、差異率與狀態' },
  { name: 'combineMetric(op, values)', type: '→ number | null', def: '—', desc: '依運算子組合；缺值或除以 0 時為 null' },
  { name: 'metricStatus(pct, higherIsBetter, tolerance)', type: "→ 'good' | 'bad' | 'neutral' | 'none'", def: '—', desc: '差異率 → 狀態' },
  { name: 'worstMetric(root)', type: '→ ResolvedMetric | null', def: '—', desc: '差異最不利的落後葉節點' },
  { name: 'visibleMetrics(root, expanded)', type: '→ ResolvedMetric[]', def: '—', desc: '依展開狀態列出看得到的節點' },
  { name: 'simulateMetricTree(root, overrides, tolerance?)', type: '→ ResolvedMetric', def: '—', desc: '套用模擬值並把變化往上傳，重算差異與狀態' },
]
</script>
