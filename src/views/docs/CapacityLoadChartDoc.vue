<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">CapacityLoadChart 產能負荷圖</h1>
        <p class="text-lg text-content-secondary">
          生管排程時最常問的問題：<strong>這幾週哪個工作中心會塞爆？</strong>每期（週）一根柱子，依訂單堆疊，虛線是產能，超出產能的部分加紅色斜線，柱頂是利用率。
          下方的<strong>平準化建議</strong>把超載期間裡可移動的工作移到最近、放得下的期間——先提早做，往後移時不超過交期，可以逐項或全部套用。
        </p>
        <p class="mt-3 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/CapacityLoadChart.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。
          它帶有特定的業務假設，請複製到專案後依實際需求修改。
        </p>
      </div>

      <section id="smt" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">SMT 兩條線 + 測試站：8 週負荷</h2>
        <p class="text-sm text-content-secondary mb-4">
          SMT-1 每週 120 小時；SMT-2 在 W52（年底保養）只剩 60 小時。W49 有兩張急單擠進 SMT-1，超載 38 小時——
          建議把優先序低的 WO-105 提早到 W48。切換上方的工作中心看其他產線；套用後圖會立即更新。
        </p>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <CapacityLoadChart
            v-model:items="smtItems"
            v-model:work-center="smtWc"
            :periods="weeks"
            :capacity="smtCapacity"
            title="SMT 課 產能負荷（小時）"
            :auto-resize="true"
            @apply="(m) => (smtLog = `已套用 ${m.length} 項：${m.map((x) => `${x.order} ${x.from}→${x.to}`).join('、')}`)"
          />
          <p v-if="smtLog" class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ smtLog }}</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="smtCode" />
      </section>

      <section id="fixed" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">移不動的時候：固定工作與交期</h2>
          <p class="text-sm text-content-secondary mb-4">
            熱處理爐的批次（<code>movable: false</code>）固定在原本的週，客戶急件有交期（<code>due</code>）不能往後移。
            W02 超載的部分找不到地方放，建議只能消掉一部分，剩下的會明確標出來——這時候要加班或外包，而不是期待排程自己解決。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <CapacityLoadChart :items="heatItems" :periods="['W01', 'W02', 'W03', 'W04']" :capacity="{ 熱處理: 100 }" title="熱處理爐（小時）" readonly :height="240" :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="CapacityLoadChart" title="Props" :rows="clProps" />
          <ApiTable of="CapacityLoadChart" title="Events" :rows="clEvents" />
          <ApiTable of="CapacityLoadChart" title="方法（ref）" :rows="clMethods" />
          <ApiTable of="-" title="LoadItem 與計算函式" :rows="clFns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>建議是簡單的貪婪法（依期間順序、優先序低和時數小的先移、工作不拆開），目的是快速看出「有沒有地方放」，
            不是完整的排程最佳化；前後工序的先後關係、換線時間都沒有考慮。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptCodeBlock } from '@/components/library'
import { CapacityLoadChart } from '@/examples'
import ApiTable from './components/_ApiTable.vue'

const weeks = ['W47', 'W48', 'W49', 'W50', 'W51', 'W52', 'W01', 'W02']
let seq = 0
const job = (order, workCenter, period, hours, extra = {}) => ({ id: `j${++seq}`, order, workCenter, period, hours, ...extra })
const smtItems = ref([
  job('WO-101', 'SMT-1', 'W47', 60), job('WO-102', 'SMT-1', 'W47', 40),
  job('WO-102', 'SMT-1', 'W48', 30), job('WO-103', 'SMT-1', 'W48', 45),
  job('WO-104', 'SMT-1', 'W49', 70, { priority: 2 }), job('WO-105', 'SMT-1', 'W49', 38), job('WO-106', 'SMT-1', 'W49', 50, { priority: 3 }),
  job('WO-103', 'SMT-1', 'W50', 55), job('WO-107', 'SMT-1', 'W50', 40),
  job('WO-108', 'SMT-1', 'W51', 90), job('WO-101', 'SMT-1', 'W52', 60), job('WO-102', 'SMT-1', 'W01', 80), job('WO-102', 'SMT-1', 'W02', 50),
  job('WO-201', 'SMT-2', 'W47', 90), job('WO-202', 'SMT-2', 'W48', 100), job('WO-203', 'SMT-2', 'W49', 85),
  job('WO-204', 'SMT-2', 'W51', 70), job('WO-205', 'SMT-2', 'W52', 90, { due: 'W01' }), job('WO-206', 'SMT-2', 'W01', 60), job('WO-207', 'SMT-2', 'W02', 40),
  job('WO-101', '測試', 'W48', 30), job('WO-104', '測試', 'W50', 40), job('WO-108', '測試', 'W52', 35), job('WO-102', '測試', 'W02', 45),
])
const smtCapacity = { 'SMT-1': 120, 'SMT-2': { W47: 110, W48: 110, W49: 110, W50: 110, W51: 110, W52: 60, W01: 110, W02: 110 }, 測試: 60 }
const smtWc = ref('SMT-1')
const smtLog = ref('')

const heatItems = [
  job('批次 A', '熱處理', 'W01', 80, { movable: false }),
  job('批次 B', '熱處理', 'W02', 90, { movable: false }),
  job('急件 C', '熱處理', 'W02', 30, { due: 'W02' }),
  job('一般 D', '熱處理', 'W02', 15),
  job('批次 E', '熱處理', 'W03', 85, { movable: false }),
  job('一般 F', '熱處理', 'W04', 60),
]

const smtCode = `<CapacityLoadChart
  v-model:items="jobs"              // [{ id, order: 'WO-105', workCenter: 'SMT-1', period: 'W49', hours: 38, priority?, movable?, due? }]
  v-model:work-center="wc"
  :periods="['W47', 'W48', 'W49', …]"
  :capacity="{ 'SMT-1': 120, 'SMT-2': { W47: 110, …, W52: 60 } }"   // 每期相同或逐期
  @apply="(moves) => api.reschedule(moves)"
/>`

const clProps = [
  { name: 'items', type: 'LoadItem[]', def: '—', desc: '工作（v-model:items，套用建議時寫回 period）' },
  { name: 'periods', type: 'string[]', def: '—', desc: '期間，依時間順序' },
  { name: 'capacity', type: 'Record<工作中心, number | Record<期間, number>>', def: '—', desc: '產能：每期相同或逐期' },
  { name: 'workCenters', type: 'string[]', def: '依工作出現順序', desc: '工作中心清單' },
  { name: 'workCenter', type: 'string | null', def: '第一個', desc: '目前顯示的工作中心（v-model:workCenter）' },
  { name: 'unit', type: 'string', def: "'h'", desc: '時數單位' },
  { name: 'showSuggestions', type: 'boolean', def: 'true', desc: '顯示平準化建議' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能套用建議' },
  { name: 'orderColors', type: 'Record<訂單, string>', def: '{}', desc: '訂單的顏色（不給時依類別色）' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）' },
  { name: 'height', type: 'number', def: '300', desc: '高度' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const clEvents = [
  { name: 'update:items', params: '(items)', desc: '套用移動後的工作' },
  { name: 'update:workCenter', params: '(workCenter)', desc: '切換工作中心' },
  { name: 'apply', params: '(moves)', desc: '套用的移動（{ itemId, order, hours, from, to }）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const clMethods = [
  { name: 'loads()', type: '() => PeriodLoad[]', desc: '目前工作中心每期的負荷、產能、利用率、超載與依訂單的堆疊' },
  { name: 'suggestions()', type: '() => LoadMove[]', desc: '建議的移動' },
  { name: 'applyMoves(moves)', type: '(LoadMove[]) => void', desc: '套用移動' },
]
const clFns = [
  { name: 'LoadItem', type: '{ id, order, workCenter, period, hours, priority?, movable?, due? }', def: '—', desc: 'priority 越大越晚才被移動；movable: false 不移動；due 是最晚可以排到的期間' },
  { name: 'periodLoads(items, periods, capacity, workCenter)', type: '→ PeriodLoad[]', def: '—', desc: '每期負荷、產能、利用率、超載、依訂單堆疊' },
  { name: 'suggestLoadMoves(items, periods, capacity, workCenter)', type: '→ { moves, items }', def: '—', desc: '平準化建議與套用後的工作' },
  { name: 'summarizeLoad(loads)', type: '→ LoadSummary', def: '—', desc: '總負荷、總產能、超載期數、最高利用率' },
]
</script>
