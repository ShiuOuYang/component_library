<template>
  <div class="min-h-screen bg-surface-secondary p-4 sm:p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-content-primary mb-2 break-words">SmedChart 換線時間分析</h1>
        <p class="text-lg text-content-secondary">
          SMED（快速換線）的第一步是把換線作業分成<strong>內部作業</strong>（機台要停下來才能做）與<strong>外部作業</strong>（機台還在生產時就能先做或之後再做）。
          每位人員一列時間軸，紅底是停機期間；點一下作業就在內部 / 外部之間切換，立即看到停機時間縮短多少。
          多人並行時，停機時間取決於最忙的那個人。
        </p>
        <p class="mt-3 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/SmedChart.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。
          它帶有特定的業務假設，請複製到專案後依實際需求修改。
        </p>
      </div>

      <section id="molding" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <h2 class="text-2xl font-semibold text-content-primary mb-2">射出機換模：從 103 分鐘開始</h2>
        <p class="text-sm text-content-secondary mb-4">
          現況是機台停下來之後才去找模具、找工具、預熱模具，全部都在停機時間裡。點選可以提早做的作業（找模具、備工具、模具預熱）把它們變成外部作業，
          或直接按「套用改善」看結果；拆舊模、裝新模（左側黑條）本身一定要停機。
        </p>
        <div class="mb-3 flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="auto_fix_high" @click="applyKaizen">套用改善（外部化 + 兩人並行）</ChptButton>
          <ChptButton size="sm" color="secondary" is-outline icon="restart_alt" @click="reset">回到現況</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
          <SmedChart v-model:elements="elements" :baseline="baseline" :crew-labels="['技術員 A', '技術員 B']" title="IM-07 換模（分）" :auto-resize="true" @toggle="(p) => (log = `${p.element.name} → ${p.type === 'internal' ? '內部' : '外部'}`)" />
          <p v-if="log" class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ log }}</p>
        </div>
        <ChptCodeBlock class="mt-4" :code="sample" />
      </section>

      <section id="crew" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">SMT 換線：三人並行（唯讀）</h2>
          <p class="text-sm text-content-secondary mb-4">
            上料車在前一張工單生產時就備好（外部），停機後三個人同時換 Feeder、改程式、首件檢驗。最忙的人決定停機時間——
            技術員 C 的首件檢驗是瓶頸，要再縮短就得從這裡下手。
          </p>
          <div class="bg-surface-secondary rounded-xl p-3 sm:p-4 border border-stroke-light">
            <SmedChart :elements="smt" :crew-labels="['技術員 A', '技術員 B', '技術員 C']" title="SMT-2 換線（分）" readonly :auto-resize="true" />
          </div>
        </DocLazy>
      </section>

      <section id="api" class="bg-surface-primary rounded-lg shadow-sm p-4 sm:p-6 mb-8 scroll-mt-24">
        <DocLazy>
          <h2 class="text-2xl font-semibold text-content-primary mb-2">API</h2>
          <ApiTable of="SmedChart" title="Props" :rows="props" />
          <ApiTable of="SmedChart" title="Events" :rows="events" />
          <ApiTable of="SmedChart" title="方法（ref）" :rows="methods" />
          <ApiTable of="-" title="SmedElement 與計算函式" :rows="fns" />
          <p class="text-sm text-content-secondary mt-4">
            <strong>注意：</strong>同一位人員的作業依陣列順序排；外部作業依 <code>phase</code> 放在停機前（準備）或停機後（收尾）。
            作業之間的先後關係（例如裝模一定在拆模之後）不會檢查，請依實際順序排列。
          </p>
        </DocLazy>
      </section>
    </div>
  </div>
</template>

<script setup>
import DocLazy from './components/_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock } from '@/components/library'
import { SmedChart } from '@/examples'
import ApiTable from './components/_ApiTable.vue'

const baseline = [
  { id: 'e1', name: '停機、確認下一張工單', duration: 3, type: 'internal' },
  { id: 'e2', name: '找模具、運到機台', duration: 12, type: 'internal' },
  { id: 'e3', name: '找工具與螺栓', duration: 6, type: 'internal' },
  { id: 'e4', name: '拆舊模', duration: 10, type: 'internal', fixed: true },
  { id: 'e5', name: '清潔模座', duration: 5, type: 'internal' },
  { id: 'e6', name: '裝新模', duration: 12, type: 'internal', fixed: true },
  { id: 'e7', name: '接水路、油路', duration: 8, type: 'internal' },
  { id: 'e8', name: '模具預熱', duration: 15, type: 'internal' },
  { id: 'e9', name: '調整成型參數', duration: 10, type: 'internal' },
  { id: 'e10', name: '試射、首件檢驗', duration: 14, type: 'internal' },
  { id: 'e11', name: '舊模送回模具房', duration: 8, type: 'internal', phase: 'after' },
]
const elements = ref(baseline.map((e) => ({ ...e })))
const log = ref('')
const reset = () => {
  elements.value = baseline.map((e) => ({ ...e }))
  log.value = ''
}
const applyKaizen = () => {
  const ext = new Set(['e2', 'e3', 'e8', 'e11'])
  const crewB = new Set(['e5', 'e7'])
  elements.value = baseline.map((e) => ({ ...e, type: ext.has(e.id) ? 'external' : e.type, crew: crewB.has(e.id) ? 1 : 0 }))
  log.value = '已套用改善'
}

const smt = [
  { id: 's1', name: '備料車上料', duration: 25, type: 'external', crew: 0 },
  { id: 's2', name: '程式下載確認', duration: 5, type: 'external', crew: 1 },
  { id: 's3', name: '換 Feeder（前段）', duration: 9, type: 'internal', crew: 0 },
  { id: 's4', name: '換 Feeder（後段）', duration: 8, type: 'internal', crew: 1 },
  { id: 's5', name: '軌道寬度調整', duration: 3, type: 'internal', crew: 2 },
  { id: 's6', name: '首件檢驗', duration: 12, type: 'internal', crew: 2, fixed: true },
  { id: 's7', name: '舊料退庫', duration: 15, type: 'external', crew: 0, phase: 'after' },
]

const sample = `<SmedChart
  v-model:elements="elements"   // [{ id, name, duration, type: 'internal' | 'external', phase?, crew?, fixed? }]
  :baseline="before"            // 改善前（顯示縮短比例）
  :crew-labels="['技術員 A', '技術員 B']"
/>`
const props = [
  { name: 'elements', type: 'SmedElement[]', def: '—', desc: '換線作業（v-model:elements，切換內部 / 外部時寫回）' },
  { name: 'baseline', type: 'SmedElement[] | null', def: 'null', desc: '改善前的作業，顯示停機時間的前後對照與縮短比例' },
  { name: 'crewLabels', type: 'string[]', def: '語系（人員 1…）', desc: '人員名稱（依 crew 順序）' },
  { name: 'unit', type: 'string', def: '語系（分）', desc: '時間單位' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能切換' },
  { name: 'width', type: 'number', def: '760', desc: '寬度（autoResize 時忽略）；高度依人員數' },
  { name: 'autoResize', type: 'boolean', def: 'false', desc: '跟著容器寬度' },
  { name: 'debounceDelay', type: 'number', def: '100', desc: 'autoResize 的防抖（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有作業時的文字' },
]
const events = [
  { name: 'update:elements', params: '(elements)', desc: '切換後的作業' },
  { name: 'toggle', params: '({ element, type })', desc: '切換一項作業（type 是切換後的類型）' },
  { name: 'chart-resize', params: '({ width, height })', desc: 'autoResize 時尺寸改變' },
]
const methods = [
  { name: 'layout()', type: '() => SmedLayout', desc: '時間軸配置：各作業的起訖、停機時間、停機前後時間、作業時間總和' },
  { name: 'reduction()', type: '() => number | null', desc: '與改善前相比的停機縮短比例' },
]
const fns = [
  { name: 'SmedElement', type: "{ id, name, duration, type, phase?: 'before' | 'after', crew?, fixed? }", def: '—', desc: 'crew 是第幾位人員（0 起算）；fixed 的作業不能轉成外部' },
  { name: 'smedLayout(elements)', type: '→ SmedLayout', def: '—', desc: '停機時間 = 各人員內部作業總和的最大值' },
  { name: 'toggleSmedType(elements, id)', type: '→ SmedElement[]', def: '—', desc: '內部 / 外部切換（不改原陣列）' },
  { name: 'smedReduction(before, after)', type: '→ number | null', def: '—', desc: '停機縮短比例' },
]
</script>
