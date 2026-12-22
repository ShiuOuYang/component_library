<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">CumulativeFlowChart 累積流量圖</h1>
        <p class="text-lg text-content-secondary">
          每天記一次各階段「目前有幾件」，疊起來就是累積流量圖（CFD）：完成在最下面，越上面越接近源頭。
          <strong>垂直距離是在製（WIP），水平距離是交期</strong>；某條帶狀越來越寬，表示那一站進來的比出去的多——瓶頸就在那裡。
          上方摘要是平均 WIP、產出率、以利特爾法則（交期 = WIP ÷ 產出率）估算的交期與瓶頸階段。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="factory" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">工單流量：測試站塞車</h2>
        <p class="text-sm text-content-secondary mb-4">
          每天約 10 張工單進來，前幾站都消化得掉；10/23 起新機種的測試時間變長，測試站每天只能放行 8 張——
          「測試」的帶狀開始變寬，WIP 與交期跟著上升。把滑鼠移到圖上（或聚焦後用 ← →、PageUp / PageDown 一次一週）看當天的
          WIP（垂直粗線）與這天進來的工單要幾天才會全部完成（水平虛線），tooltip 也列出各階段比前一天多或少幾張。
          在圖上<strong>拖曳</strong>（或 Shift + ← →）框出一段期間，下方列出新進、完成、WIP 變化、產出率與瓶頸（<code>v-model:range</code>）；
          點一下選定某天（<code>v-model:selected</code>，再點一次取消）；點圖例的階段名稱可固定強調那一帶。Esc 依序清除期間、選定的那天。
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <ChptButton size="xs" class="is-outline" @click="fRange = ['2026-10-23', '2026-11-15']">框選塞車期間</ChptButton>
          <ChptButton size="xs" class="is-outline" @click="fRange = null">清除期間</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <CumulativeFlowChart
            ref="cfRef"
            v-model:range="fRange"
            v-model:selected="fDay"
            :data="factory"
            :stages="factoryStages"
            title="工單累積流量（張）"
            unit="張"
            :height="340"
            :auto-resize="true"
            @select="(p) => (picked = `${p.date}：WIP ${p.wip} 張`)"
          />
          <div class="mt-2 flex flex-wrap items-center gap-2 text-xs text-content-secondary">
            <span aria-live="polite">{{ rangeLog || '（拖曳框出一段期間）' }}</span>
          </div>
          <p v-if="picked" class="mt-1 text-xs text-content-secondary" aria-live="polite">已選：{{ picked }}（選定 {{ fDay ?? '—' }}）</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="factoryCode" />
      </section>

      <section id="ecn" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">起算階段：交期從哪裡開始算</h2>
          <p class="text-sm text-content-secondary mb-4">
            工程變更（ECN）每週統計一次。從「申請」開始算，交期包含排隊等審核的時間；從「執行」開始算，就只看工程部門實際處理的時間。
            三個階段以上時預設跳過第一個（待辦 / 申請），用 <code>start-stage</code> 指定。
          </p>
          <div class="mb-3 flex flex-wrap gap-2" role="group" aria-label="起算階段">
            <ChptButton v-for="s in ['申請', '審核', '執行']" :key="s" size="sm" :color="ecnStart === s ? 'primary' : 'secondary'" :is-outline="ecnStart !== s" :aria-pressed="ecnStart === s" @click="ecnStart = s">
              從「{{ s }}」起算
            </ChptButton>
          </div>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CumulativeFlowChart :data="ecn" :stages="ecnStages" :start-stage="ecnStart" title="ECN 累積流量（件，每週）" :height="280" :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="CumulativeFlowChart" title="Props" :rows="cfProps" />
          <ApiTable of="CumulativeFlowChart" title="Events" :rows="cfEvents" />
          <ApiTable of="CumulativeFlowChart" title="方法（ref）" :rows="cfMethods" />
          <ApiTable of="-" title="資料格式與計算函式" :rows="cfFns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>利特爾法則假設流程大致穩定（進出平衡）；WIP 一直在變大時，估出來的交期會偏短，
            這時候看圖上的水平距離（摘要下方的「圖上量到的平均交期」）比較準。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { nextTick, ref, watch } from 'vue'
import { ChptButton, ChptCodeBlock, CumulativeFlowChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

/** 固定種子的亂數，每次產生一樣的資料 */
function rng(seed) {
  let s = seed
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648)
}
const iso = (start, days) => new Date(Date.parse(start) + days * 86400000).toISOString().slice(0, 10)

/**
 * 簡單的流程模擬：每期依序（從最後一站往前）把件數往下一站推，一期最多走一站。
 * caps(day) 回傳各站（除了最後的完成）每期能放行的件數。
 */
function simulate({ stages, start, periods, step = 1, initial, arrivals, caps }) {
  const q = stages.map((s) => initial[s] ?? 0)
  const out = []
  for (let d = 0; d < periods; d++) {
    const cap = caps(d)
    for (let k = stages.length - 2; k >= 0; k--) {
      const move = Math.min(q[k], cap[k])
      q[k] -= move
      q[k + 1] += move
    }
    q[0] += arrivals(d)
    out.push({ date: iso(start, d * step), counts: Object.fromEntries(stages.map((s, k) => [s, q[k]])) })
  }
  return out
}

const factoryStages = ['待投入', '備料', 'SMT', '組裝', '測試', '完成']
const r1 = rng(7)
const factory = simulate({
  stages: factoryStages,
  start: '2026-10-05',
  periods: 42,
  initial: { 待投入: 14, 備料: 10, SMT: 9, 組裝: 10, 測試: 9 },
  arrivals: () => 8 + Math.floor(r1() * 5),
  caps: (d) => [11 + Math.floor(r1() * 2), 12, 12, 11, d >= 18 ? 8 : 11],
})
const picked = ref('')
const fRange = ref(null)
const fDay = ref(null)
const cfRef = ref(null)
const rangeLog = ref('')
// 期間改變（拖曳或按鈕）後，用 ref 的 range() 讀摘要
watch(fRange, async () => {
  await nextTick()
  const r = cfRef.value?.range()
  rangeLog.value = r ? `${r.from} – ${r.to}：新進 ${r.arrived} 張、完成 ${r.completed} 張，瓶頸 ${r.bottleneck?.stage ?? '—'}` : ''
})

const ecnStages = ['申請', '審核', '執行', '驗證', '結案']
const r2 = rng(3)
const ecn = simulate({
  stages: ecnStages,
  start: '2026-08-03',
  periods: 17,
  step: 7,
  initial: { 申請: 12, 審核: 6, 執行: 8, 驗證: 3 },
  arrivals: () => 5 + Math.floor(r2() * 4),
  caps: () => [5 + Math.floor(r2() * 3), 7, 7, 8],
})
const ecnStart = ref('申請')

const factoryCode = `<CumulativeFlowChart
  :data="snapshots"   // [{ date: '2026-10-05', counts: { 待投入: 14, 備料: 10, …, 完成: 0 } }, …]
  :stages="['待投入', '備料', 'SMT', '組裝', '測試', '完成']"   // 依流程順序，最後一個是完成（累計）
  unit="張"
  v-model:range="range"        // ['2026-10-23', '2026-11-15'] 或 null
  v-model:selected="day"       // '2026-10-30' 或 null
  @select="(p) => openDay(p.date)"
  @range-select="(r) => console.log(r.arrived, r.completed, r.bottleneck)"
/>`

const cfProps = [
  { name: 'data', type: 'CfdSnapshot[]', def: '—', desc: '每天（或每週）的快照：{ date, counts: { 階段: 件數 } }；完成階段是累計數，日期不需要等距' },
  { name: 'stages', type: 'string[]', def: '—', desc: '階段，依流程順序；最後一個是完成' },
  { name: 'startStage', type: 'string | null', def: '三個以上時第二個', desc: '起算階段（承諾點）：WIP 與交期從這裡開始算' },
  { name: 'unit', type: 'string', def: '語系（件）', desc: '件數單位' },
  { name: 'stageColors', type: 'string[]', def: '類別色', desc: '各階段顏色（依 stages 順序）' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '320', desc: '高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
  { name: 'range', type: '[string, string] | null', def: 'null', desc: '框選的期間（v-model:range）；拖曳或 Shift + ← → 設定' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選定的日期（v-model:selected）；點同一天再點一次取消' },
]
const cfEvents = [
  { name: 'select', params: '(point: CfdPoint)', desc: '點選或按 Enter 選定某一天' },
  { name: 'range-select', params: '(summary: CfdRangeSummary)', desc: '拖曳或 Shift + ← → 框出期間時；清除不觸發（看 update:range 的 null）' },
  { name: 'update:range', params: '(range: [string, string] | null)', desc: 'v-model:range' },
  { name: 'update:selected', params: '(date: string | null)', desc: 'v-model:selected' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const cfMethods = [
  { name: 'points()', type: '() => CfdPoint[]', desc: '每個時間點的件數、累計、WIP 與交期' },
  { name: 'summary()', type: '() => CfdSummary', desc: '平均 WIP、產出率、到達率、交期（利特爾法則 / 圖上量到的）與瓶頸' },
  { name: 'range()', type: '() => CfdRangeSummary | null', desc: '目前框選期間的摘要' },
  { name: 'selectRange(from, to)', type: '(from: string | null, to?: string) => void', desc: '用程式框選期間；from 為 null 時清除' },
]
const cfFns = [
  { name: 'CfdPoint', type: '{ date, t, counts, cum, arrivals, departures, wip, leadTime }', def: '—', desc: 'cum[k] 是到達第 k 階段的累計；leadTime 是這天到達的件數要幾天才全部完成（之後的資料追不上時為 null）' },
  { name: 'cfdPoints(data, stages, startStage?)', type: '→ CfdPoint[]', def: '—', desc: '依日期排序後計算每個時間點' },
  { name: 'summarizeFlow(points, stages, startStage?)', type: '→ CfdSummary', def: '—', desc: '摘要；瓶頸是期間內件數增加最多的階段' },
  { name: 'summarizeCfdRange(points, stages, i0, i1, startStage?)', type: '→ CfdRangeSummary | null', def: '—', desc: '第 i0～i1 個時間點的摘要：CfdSummary 再加 from、to、arrived（新進）、completed（完成）、wipChange' },
  { name: 'cfdStartIndex(stages, startStage?)', type: '→ number', def: '—', desc: '起算階段的位置' },
]
</script>
