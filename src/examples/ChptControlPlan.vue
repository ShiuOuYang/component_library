<template>
  <section class="control-plan flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <span v-if="props.phase" :class="[BADGE, 'bg-accent-subtle text-accent-on-subtle']" data-phase>{{ t.phases[props.phase] }}</span>
      <span v-if="props.partNo" class="text-xs text-content-secondary">{{ props.partNo }}</span>
      <span class="ml-auto text-xs" :class="issues.length ? 'text-danger' : 'text-success'" data-issue-count>{{ issues.length ? t.issueCount(issues.length) : t.noIssues }}</span>
    </div>

    <div class="relative overflow-x-auto rounded-lg border border-stroke-light">
      <table class="min-w-full border-collapse text-xs">
        <caption class="sr-only">{{ props.title || t.title }}</caption>
        <thead class="bg-surface-secondary text-left text-content-secondary">
          <tr>
            <th v-for="c in COLS" :key="c" scope="col" class="whitespace-nowrap px-2 py-2 font-medium">{{ t.cols[c] }}</th>
            <th v-if="!props.readonly" scope="col" class="px-2 py-2"><span class="sr-only">{{ t.actions }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!rows.length">
            <td :colspan="COLS.length + 1" class="px-3 py-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</td>
          </tr>
          <tr v-for="{ row: r, head: g } in lines" :key="r.id" class="border-t border-stroke-light align-top" :data-row="r.id">
            <th v-if="g" scope="rowgroup" :rowspan="g.rows.length" class="min-w-32 bg-surface-secondary px-2 py-1.5 text-left font-semibold text-content-primary" :data-process="g.process">
              <input v-if="!props.readonly" :class="CELL" v-value.lazy="g.process" :aria-label="t.cols.process" data-edit-process @change="renameProcess(g.process, value($event))" />
              <template v-else>{{ g.process }}</template>
              <button v-if="!props.readonly" type="button" :class="LINK" :data-add-to="g.process" @click="addRow(g.process)">+ {{ t.addCharacteristic }}</button>
            </th>
            <td class="min-w-36 px-2 py-1.5">
              <input v-if="!props.readonly" :class="cellClass(r.id, 'noCharacteristic')" v-value.lazy="r.characteristic" :aria-label="t.cellLabel(t.cols.characteristic, r.characteristic)" :aria-invalid="has(r.id, 'noCharacteristic') || undefined" data-field="characteristic" @change="patch(r.id, { characteristic: value($event) })" />
              <span v-else class="text-content-primary">{{ r.characteristic }}</span>
              <span v-if="r.fmeaId" class="mt-0.5 block text-[11px] text-content-tertiary" data-fmea-link>{{ t.fromFmea }}</span>
            </td>
            <td class="px-2 py-1.5">
              <select v-if="!props.readonly" :class="[CELL, 'min-w-20']" :value="r.kind ?? 'product'" v-controlled :aria-label="t.cellLabel(t.cols.kind, r.characteristic)" data-field="kind" @change="patch(r.id, { kind: value($event) as 'product' | 'process' })">
                <option value="product">{{ t.kinds.product }}</option>
                <option value="process">{{ t.kinds.process }}</option>
              </select>
              <span v-else class="whitespace-nowrap text-content-secondary">{{ t.kinds[r.kind ?? 'product'] }}</span>
            </td>
            <td class="px-2 py-1.5">
              <select v-if="!props.readonly" :class="[CELL, 'min-w-16']" :value="r.special ?? ''" v-controlled :aria-label="t.cellLabel(t.cols.special, r.characteristic)" data-field="special" @change="patch(r.id, { special: (value($event) || null) as 'CC' | 'SC' | null })">
                <option value="">—</option>
                <option value="CC">CC</option>
                <option value="SC">SC</option>
              </select>
              <span v-else-if="r.special" :class="[BADGE, r.special === 'CC' ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-warning-subtle text-warning-on-subtle']">{{ r.special }}</span>
            </td>
            <td v-for="f in TEXT_FIELDS" :key="f" class="min-w-28 px-2 py-1.5">
              <input
                v-if="!props.readonly"
                :class="cellClass(r.id, ISSUE_OF[f])"
                v-value.lazy="r[f] ?? ''"
                :aria-label="t.cellLabel(t.cols[f], r.characteristic)"
                :aria-invalid="(ISSUE_OF[f] && has(r.id, ISSUE_OF[f]!)) || undefined"
                :data-field="f"
                @change="patch(r.id, { [f]: value($event) })"
              />
              <span v-else class="text-content-primary">{{ r[f] }}</span>
            </td>
            <td v-if="!props.readonly" class="whitespace-nowrap px-1 py-1.5">
              <button type="button" :class="ICON" :aria-label="t.moveUp(r.characteristic)" data-up @click="move(r.id, -1)"><span class="material-symbols-outlined text-base" aria-hidden="true">arrow_upward</span></button>
              <button type="button" :class="ICON" :aria-label="t.moveDown(r.characteristic)" data-down @click="move(r.id, 1)"><span class="material-symbols-outlined text-base" aria-hidden="true">arrow_downward</span></button>
              <button type="button" :class="[ICON, 'hover:text-danger']" :aria-label="t.remove(r.characteristic)" data-remove @click="remove(r.id)"><span class="material-symbols-outlined text-base" aria-hidden="true">delete</span></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="!props.readonly">
      <ChptButton size="xs" color="secondary" is-outline icon="add" data-add-process @click="addProcess">{{ t.addProcess }}</ChptButton>
    </div>

    <ul v-if="issues.length" class="flex flex-col gap-0.5 text-xs text-danger" data-issues>
      <li v-for="(x, i) in issues.slice(0, props.issueLimit)" :key="i">{{ issueText(x) }}</li>
      <li v-if="issues.length > props.issueLimit" class="text-content-tertiary">{{ t.moreIssues(issues.length - props.issueLimit) }}</li>
    </ul>

    <!-- FMEA 涵蓋 -->
    <div v-if="props.fmea" class="flex flex-col gap-1.5 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-coverage>
      <div class="flex flex-wrap items-center gap-2">
        <h4 class="text-xs font-semibold text-content-secondary">{{ t.coverageTitle }}</h4>
        <span class="text-xs tabular-nums" :class="coverage.uncovered.length ? 'text-warning-on-subtle' : 'text-success'" data-coverage-count>{{ t.coverage(coverage.covered, coverage.highRisk) }}</span>
      </div>
      <ul v-if="coverage.uncovered.length" class="flex flex-col gap-1 text-xs">
        <li v-for="f in coverage.uncovered" :key="f.id" class="flex flex-wrap items-center gap-2" :data-uncovered="f.id">
          <span class="font-medium text-content-primary">{{ f.item }}</span>
          <span class="text-content-secondary">{{ f.failureMode }}</span>
          <span v-if="f.special" :class="[BADGE, f.special === 'CC' ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-warning-subtle text-warning-on-subtle']">{{ f.special }}</span>
          <span class="tabular-nums text-content-tertiary">RPN {{ rpnOf(f) }}</span>
          <ChptButton v-if="!props.readonly" class="ml-auto" size="xs" color="primary" is-outline icon="playlist_add" :data-import="f.id" @click="importFmea(f)">{{ t.importFmea }}</ChptButton>
        </li>
      </ul>
      <p v-else class="text-xs text-content-tertiary">{{ t.allCovered }}</p>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { vValue } from '@/components/library/shared/typing'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { rpnOf, type FmeaRow } from '@/components/library/shared/fmea'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import {
  fmeaCoverage,
  groupByProcess,
  moveRow,
  rowFromFmea,
  validateControlPlan,
  type ControlPlanIssue,
  type ControlPlanIssueCode,
  type ControlPlanRow,
} from '@/examples/utils/controlPlan'
import { vControlled } from '@/components/library/shared/controlled'

/**
 * ChptControlPlan —— 控制計畫表
 *
 * 工序 → 特性 → 規格 → 量測方法 → 抽樣與頻率 → 管制方法 → 反應計畫，同一工序合併顯示，表格內直接編輯。
 * 特殊特性沒有反應計畫、沒有量測方法或頻率都會標出來；給了 FMEA 時列出高風險卻沒有管制列的失效模式，可以一鍵帶入。
 */
export interface ChptControlPlanProps {
  /** 控制計畫（v-model） */
  modelValue?: ControlPlanRow[]
  /** FMEA 列（檢查涵蓋率、帶入管制列） */
  fmea?: FmeaRow[] | null
  /** RPN 達到這個值算高風險 */
  rpnThreshold?: number
  /** 階段：原型、試產、量產 */
  phase?: 'prototype' | 'prelaunch' | 'production' | null
  partNo?: string
  /** 問題清單最多顯示幾筆 */
  issueLimit?: number
  readonly?: boolean
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.controlPlan)
const uid = useId()

const props = withDefaults(defineProps<ChptControlPlanProps>(), {
  modelValue: () => [],
  fmea: null,
  rpnThreshold: 100,
  phase: null,
  partNo: undefined,
  issueLimit: 8,
  readonly: false,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', rows: ControlPlanRow[]): void
}>()
useKeepFocus()

type TextField = 'spec' | 'method' | 'sampleSize' | 'frequency' | 'control' | 'reaction'
const TEXT_FIELDS: TextField[] = ['spec', 'method', 'sampleSize', 'frequency', 'control', 'reaction']
const COLS = ['process', 'characteristic', 'kind', 'special', ...TEXT_FIELDS] as const
const ISSUE_OF: Partial<Record<TextField, ControlPlanIssueCode>> = { spec: 'noSpec', method: 'noMethod', frequency: 'noFrequency', reaction: 'noReaction' }
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold'
const CELL =
  'w-full min-w-0 rounded border border-stroke-default bg-surface-primary px-1.5 py-1 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const LINK = 'touch-target mt-1 block rounded text-[11px] font-medium text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const ICON = 'inline-flex size-6 items-center justify-center rounded text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus'

const rows = computed(() => props.modelValue)
const groups = computed(() => groupByProcess(rows.value))
/** 每一列自己一個；工序的第一列帶著整組。🔧 不照工序名稱分兩層：改了名稱整組會重新產生，正在填的那一格就不見了 */
const lines = computed(() => groups.value.flatMap((g) => g.rows.map((row, i) => ({ row, head: i ? null : g }))))
const issues = computed(() => validateControlPlan(rows.value))
const coverage = computed(() => fmeaCoverage(rows.value, props.fmea ?? [], props.rpnThreshold))
const has = (id: string, code: ControlPlanIssueCode) => issues.value.some((x) => x.rowId === id && x.code === code)
const cellClass = (id: string, code: ControlPlanIssueCode | undefined) => [CELL, code && has(id, code) ? 'border-danger bg-danger-subtle' : '']
const value = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value
const issueText = (x: ControlPlanIssue) => {
  const r = rows.value.find((row) => row.id === x.rowId)!
  return t.value.issue(r.process, r.characteristic || '—', t.value.codes[x.code])
}

// ---- 編輯 ----
let seq = 0
const newId = () => `${uid}-${++seq}`
const announcement = ref('')
const update = (next: ControlPlanRow[]) => emit('update:modelValue', next)
function patch(id: string, change: Partial<ControlPlanRow>) {
  update(rows.value.map((r) => (r.id === id ? { ...r, ...change } : r)))
}
function renameProcess(from: string, to: string) {
  const name = to.trim()
  if (!name) return
  update(rows.value.map((r) => (r.process.trim() === from ? { ...r, process: name } : r)))
}
/** 插在這個工序的最後一列之後（沒有這個工序時加在最後） */
function insertInProcess(row: ControlPlanRow) {
  const lastIdx = rows.value.map((r) => r.process.trim()).lastIndexOf(row.process.trim())
  const next = [...rows.value]
  next.splice(lastIdx < 0 ? next.length : lastIdx + 1, 0, row)
  update(next)
}
function addRow(process: string) {
  insertInProcess({ id: newId(), process, characteristic: '', kind: 'product', special: null })
  announcement.value = t.value.added(process)
}
function addProcess() {
  const process = t.value.newProcess(groups.value.length + 1)
  update([...rows.value, { id: newId(), process, characteristic: '', kind: 'product', special: null }])
  announcement.value = t.value.added(process)
}
function remove(id: string) {
  const r = rows.value.find((x) => x.id === id)!
  update(rows.value.filter((x) => x.id !== id))
  announcement.value = t.value.removed(r.characteristic || r.process)
}
function move(id: string, dir: -1 | 1) {
  const next = moveRow(rows.value, id, dir)
  if (next !== rows.value) update(next)
}
/** 由 FMEA 帶入：工序名稱包含 FMEA 的步驟名稱時（「30 迴焊」⊃「迴焊」）併入那個工序 */
function importFmea(f: FmeaRow) {
  const row = rowFromFmea(f, newId())
  const match = groups.value.find((g) => g.process === f.item.trim()) ?? groups.value.find((g) => f.item.trim() && g.process.includes(f.item.trim()))
  insertInProcess(match ? { ...row, process: match.process } : row)
  announcement.value = t.value.imported(f.failureMode)
}

defineExpose({
  /** 問題清單 */
  issues: () => issues.value,
  /** FMEA 涵蓋 */
  coverage: () => coverage.value,
})
</script>
