<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">ReliabilityQuadrantChart 設備可靠度象限圖</h1>
        <p class="text-lg text-content-secondary">
          由故障紀錄算出每台設備的 <strong>MTBF</strong>（平均故障間隔，越長越少壞）與 <strong>MTTR</strong>（平均修復時間，越短越好修），
          以目標值或中位數分成四個象限：<strong>常壞又難修</strong>優先處理；常壞但好修是可靠度問題（預防保養、根因分析）；
          少壞但難修是維修性問題（備品、維修技能、手冊）。點的大小是停機時間。
          請由 <code class="bg-surface-tertiary px-1.5 py-0.5 rounded text-sm">@/components/library</code> 匯入。
        </p>
      </div>

      <section id="plant" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">一廠第四季：8 台設備</h2>
        <p class="text-sm text-content-secondary mb-4">
          象限界線用中位數。點選設備（或聚焦後按 Enter）畫出它 9、10、11 月的移動軌跡——SMT-2 換了吸嘴與保養週期之後，
          從左上一路往右下移動。空壓機這三個月沒有故障，列在圖下方。
          <strong>點下方圖例</strong>只看某個象限（<code>v-model:quadrant</code>），會依停機時間列出該象限的設備，點名稱就能選取。
          Esc 依序收起提示、取消選取、取消篩選。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptButton size="xs" class="is-outline" @click="quadrant = 'critical'">只看優先處理</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <ReliabilityQuadrantChart
            v-model:selected="selected"
            v-model:quadrant="quadrant"
            :events="events"
            start="2026-09-01T00:00:00Z"
            end="2026-12-01T00:00:00Z"
            :equipments="equipments"
            :periods="months"
            title="設備可靠度（2026 Q4，小時）"
            :auto-resize="true"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">選取：{{ selected ?? '（無）' }}</p>
        </div>
        <p class="mt-2 min-w-0 break-words text-xs text-content-secondary">v-model:quadrant = {{ quadrant ?? 'null' }}</p>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="target" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">用目標值當界線</h2>
          <p class="text-sm text-content-secondary mb-4">
            中位數只能看出「相對」好壞；用公司的目標值（MTBF ≥ 150 小時、MTTR ≤ 2 小時）當界線，就能看出哪些設備真的沒達標。
            <strong>拖曳虛線</strong>（或 Tab 到界線後用方向鍵）調整目標，看看門檻放寬或收緊時哪些設備會換象限；放開時送出 <code>update:targetMtbf</code>／<code>update:targetMttr</code>。
          </p>
          <div class="flex flex-wrap items-center gap-3 mb-3">
            <ChptButton size="xs" class="is-outline" @click="(tMtbf = 150), (tMttr = 2)">重設為 150 h／2 h</ChptButton>
          </div>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <ReliabilityQuadrantChart :events="events" start="2026-09-01T00:00:00Z" end="2026-12-01T00:00:00Z" v-model:target-mtbf="tMtbf" v-model:target-mttr="tMttr" title="對照目標（MTBF 150 h、MTTR 2 h）" :height="320" :auto-resize="true" />
          </div>
          <p class="mt-2 min-w-0 break-words text-xs text-content-secondary">MTBF 界線 {{ tMtbf }} h；MTTR 界線 {{ tMttr }} h</p>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="ReliabilityQuadrantChart" title="Props" :rows="props" />
          <ApiTable of="ReliabilityQuadrantChart" title="Events" :rows="events_" />
          <ApiTable of="ReliabilityQuadrantChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>故障次數只算觀察期間內開始的故障；停機時間會裁到觀察期間內，重疊的紀錄合併計算。
            沒有故障的設備無法算 MTBF，不畫在圖上（用 <code>equipments</code> 列出來）。故障次數很少時 MTBF 波動很大，請搭配故障次數一起看。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ReliabilityQuadrantChart } from '@/components/library'
import ApiTable from './components/_ApiTable.vue'

const HOUR = 3600_000
const monthStart = ['2026-09-01T00:00:00Z', '2026-10-01T00:00:00Z', '2026-11-01T00:00:00Z', '2026-12-01T00:00:00Z'].map((d) => Date.parse(d))
/** 每台設備每個月：[故障次數, 平均修復小時] */
const profile = {
  'CNC-01': [[9, 0.6], [10, 0.5], [8, 0.7]],
  'CNC-02': [[1, 0.8], [1, 1.2], [1, 0.6]],
  '壓鑄機-3': [[6, 5], [7, 4.5], [5, 6]],
  '射出機-7': [[2, 7], [1, 8], [2, 6]],
  'SMT-1': [[2, 1.2], [3, 0.9], [2, 1]],
  'SMT-2': [[8, 3], [5, 2], [2, 1]],
  '熱處理爐': [[1, 12], [0, 0], [1, 10]],
}
const wobble = [0.6, 1.3, 0.9, 1.2, 0.8, 1.1, 1.0, 0.7, 1.4, 1.0]
const events = []
Object.entries(profile).forEach(([equipment, months], ei) => {
  months.forEach(([n, mttr], m) => {
    const span = monthStart[m + 1] - monthStart[m]
    for (let k = 0; k < n; k++) {
      const start = monthStart[m] + Math.round(((k + 0.5 + (ei % 3) * 0.1) / n) * span)
      events.push({ equipment, start: new Date(start).toISOString(), end: new Date(start + mttr * wobble[(k + ei) % wobble.length] * HOUR).toISOString() })
    }
  })
})
const equipments = [...Object.keys(profile), '空壓機']
const months = [
  { label: '9 月', start: '2026-09-01T00:00:00Z', end: '2026-10-01T00:00:00Z' },
  { label: '10 月', start: '2026-10-01T00:00:00Z', end: '2026-11-01T00:00:00Z' },
  { label: '11 月', start: '2026-11-01T00:00:00Z', end: '2026-12-01T00:00:00Z' },
]
const selected = ref('SMT-2')
const quadrant = ref(null)
const tMtbf = ref(150)
const tMttr = ref(2)

const sample = `<ReliabilityQuadrantChart
  v-model:selected="selected"
  :events="failures"        // [{ equipment: 'SMT-2', start: '2026-09-03T08:10:00Z', end: '2026-09-03T11:00:00Z' }, …]
  start="2026-09-01T00:00:00Z"
  end="2026-12-01T00:00:00Z"
  :equipments="allMachines" // 沒有故障的也列出來
  :periods="months"         // 選取時畫出軌跡
  v-model:quadrant="quadrant"           // 'critical' | 'reliability' | 'maintainability' | 'good' | null
  v-model:target-mtbf="targetMtbf"      // 拖曳虛線調整界線，放開時更新
  v-model:target-mttr="targetMttr"
/>`
const props = [
  { name: 'events', type: 'FailureEvent[]', def: '—', desc: '故障紀錄 { equipment, start, end }（ISO 字串或毫秒）' },
  { name: 'start / end', type: 'string | number', def: '—', desc: '觀察期間' },
  { name: 'equipments', type: 'string[]', def: '[]', desc: '設備清單；沒有故障的會列在圖下方' },
  { name: 'targetMtbf / targetMttr', type: 'number', def: '中位數', desc: '象限界線（小時）' },
  { name: 'periods', type: '{ label, start, end }[]', def: '[]', desc: '分期；選取設備時畫出各期的軌跡' },
  { name: 'selected', type: 'string | null', def: '—', desc: '選取的設備（v-model:selected）' },
  { name: 'unit', type: 'string', def: "'h'", desc: '時間單位（顯示用）' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '380', desc: '高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
  { name: 'quadrant', type: 'ReliabilityQuadrant | null', def: 'null', desc: 'v-model:quadrant：只看某個象限，其他點淡化，並依停機時間列出該象限的設備' },
  { name: 'draggableTargets', type: 'boolean', def: 'true', desc: '可拖曳（或用方向鍵）調整象限界線' },
]
const events_ = [
  { name: 'update:selected', params: '(equipment | null)', desc: '選取或取消選取設備' },
  { name: 'update:quadrant', params: '(quadrant | null)', desc: '象限篩選改變' },
  { name: 'update:targetMtbf', params: '(hours: number)', desc: '拖曳放開或方向鍵調整 MTBF 界線（兩位有效數字）' },
  { name: 'update:targetMttr', params: '(hours: number)', desc: '拖曳放開或方向鍵調整 MTTR 界線' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const methods = [
  { name: 'stats()', type: '() => ReliabilityStat[]', desc: '各設備的故障次數、停機、運轉、MTBF、MTTR、可用度' },
  { name: 'targets()', type: '() => { mtbf, mttr }', desc: '目前的象限界線' },
  { name: 'quadrant(equipment)', type: '(string) => ReliabilityQuadrant | null', desc: '某台設備的象限' },
  { name: 'filterQuadrant(q)', type: '(q: ReliabilityQuadrant | null) => void', desc: '只看某個象限；null 顯示全部' },
  { name: 'members(q)', type: '(q: ReliabilityQuadrant) => ReliabilityStat[]', desc: '某個象限的設備（依停機時間由多到少）' },
]
const fns = [
  { name: 'reliabilityStats(events, start, end, equipments?)', type: '→ ReliabilityStat[]', def: '—', desc: '可靠度統計' },
  { name: 'quadrantTargets(stats, { mtbf?, mttr? })', type: '→ { mtbf, mttr }', def: '—', desc: '界線：給了目標值就用，否則用中位數' },
  { name: 'reliabilityQuadrant(stat, targets)', type: "→ 'good' | 'reliability' | 'maintainability' | 'critical' | null", def: '—', desc: '象限' },
  { name: 'reliabilityTrail(events, equipment, periods)', type: '→ ReliabilityStat[]', def: '—', desc: '某台設備各期間的統計' },
  { name: 'quadrantMembers(stats, targets, quadrant)', type: '→ ReliabilityStat[]', def: '—', desc: '某個象限的設備，依停機時間由多到少' },
  { name: 'niceTarget(v)', type: '→ number', def: '—', desc: '取兩位有效數字（拖曳界線時使用）' },
]
</script>
