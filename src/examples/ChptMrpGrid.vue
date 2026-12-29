<template>
  <section class="mrp-grid flex flex-col gap-3 text-sm" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <span v-if="props.partNo" class="font-semibold tabular-nums text-content-primary">{{ props.partNo }}</span>
      <span v-if="props.description" class="text-content-secondary">{{ props.description }}</span>
    </div>
    <dl class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-params>
      <div class="flex gap-1"><dt class="text-content-secondary">{{ t.onHand }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ qty(props.onHand) }}</dd></div>
      <div class="flex gap-1"><dt class="text-content-secondary">{{ t.safetyStock }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ qty(props.safetyStock) }}</dd></div>
      <div class="flex gap-1"><dt class="text-content-secondary">{{ t.leadTime }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ t.periods(props.leadTime) }}</dd></div>
      <div class="flex gap-1"><dt class="text-content-secondary">{{ t.lotRule }}</dt><dd class="font-semibold text-content-primary" data-rule>{{ ruleText }}</dd></div>
    </dl>

    <div v-if="result.pastDueQty > 0" class="flex items-start gap-2 rounded-md bg-danger-subtle px-3 py-2 text-xs text-danger-on-subtle" role="status" data-past-due>
      <span class="material-symbols-outlined text-base" aria-hidden="true">warning</span>
      <span>{{ t.pastDue(qty(result.pastDueQty), pastDueText) }}</span>
    </div>

    <p v-if="!props.periods.length" class="rounded-lg border border-dashed border-stroke-default p-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else v-uncover-focus class="relative overflow-x-auto rounded-lg border border-stroke-light">
      <table class="min-w-full border-collapse text-xs tabular-nums">
        <caption class="sr-only">{{ t.caption(props.partNo ?? '') }}</caption>
        <thead class="bg-surface-secondary text-content-secondary">
          <tr>
            <th scope="col" class="sticky left-0 z-10 min-w-28 bg-surface-secondary px-3 py-2 text-left font-medium">{{ t.period }}</th>
            <th v-for="(p, i) in props.periods" :key="columns[i]" scope="col" class="min-w-16 px-2 py-2 text-right font-medium">{{ p }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in ROWS" :key="row" class="border-t border-stroke-light" :class="{ 'bg-surface-secondary': row === 'plannedRelease' }" :data-row="row">
            <th scope="row" class="sticky left-0 z-10 bg-surface-primary px-3 py-1.5 text-left font-medium text-content-primary" :class="{ 'bg-surface-secondary': row === 'plannedRelease' }">{{ t.rows[row] }}</th>
            <td v-for="(r, i) in result.rows" :key="columns[i]" class="px-2 py-1.5 text-right" :class="cellClass(row, r.net, r[row])" :data-cell="`${row}:${i}`">
              <input
                v-if="isEditable(row)"
                type="number"
                min="0"
                inputmode="numeric"
                class="h-control-xs w-16 rounded border border-stroke-default bg-surface-primary px-1 text-right text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                v-value.lazy="r[row] || ''"
                :aria-label="t.cellLabel(t.rows[row], props.periods[i])"
                :data-input="`${row}:${i}`"
                @change="onEdit(row as EditableRow, i, ($event.target as HTMLInputElement).value)"
              />
              <template v-else>{{ r[row] ? num(r[row]) : row === 'projected' ? num(r[row]) : '' }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 下單建議 -->
    <div v-if="props.periods.length" class="flex flex-col gap-1" data-actions>
      <h4 class="text-xs font-semibold text-content-secondary">{{ t.actions }}</h4>
      <p v-if="!result.actions.length" class="text-xs text-content-tertiary">{{ t.noActions }}</p>
      <ul v-else class="flex flex-col gap-0.5 text-xs">
        <li v-for="(a, k) in result.actions" :key="k" class="flex items-start gap-2" :class="a.pastDue ? 'text-danger' : 'text-content-primary'" :data-action="a.pastDue ? 'past-due' : 'release'">
          <span class="material-symbols-outlined text-sm leading-4" aria-hidden="true">{{ a.pastDue ? 'priority_high' : 'shopping_cart' }}</span>
          <span class="min-w-0 flex-1">{{ a.pastDue ? t.actionPastDue(qty(a.qty), props.periods[a.receiptIndex], -a.releaseIndex) : t.action(props.periods[a.releaseIndex], qty(a.qty), props.periods[a.receiptIndex]) }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import { vValue } from '@/components/library/shared/typing'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { mrpExplode, type LotRule, type MrpPeriod, type MrpResult } from '@/components/library/shared/mrp'
import { uniqueKeys } from '@/components/library/shared/sameRow'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { vUncoverFocus } from '@/components/library/shared/uncoverFocus'
import { localeNumber } from '@/components/library/shared/intl'

/**
 * ChptMrpGrid —— 物料需求計畫表（單一料號）
 *
 * 橫軸是期間，列出毛需求、預計到貨、預計在庫、淨需求、計畫收料、計畫下單；依批量規則、安全庫存、前置時間即時展開。
 * 毛需求與預計到貨可以直接修改。照前置時間已經來不及下單的需求會列為「逾期下單」，提醒催料或趕工。
 */
export interface ChptMrpGridProps {
  periods: string[]
  /** 毛需求（v-model:gross） */
  gross: number[]
  /** 預計到貨（v-model:scheduled） */
  scheduled?: number[]
  onHand?: number
  safetyStock?: number
  /** 前置時間（期） */
  leadTime?: number
  lotRule?: LotRule
  partNo?: string
  description?: string
  /** 數量單位 */
  unit?: string
  /** 可以編輯的列 */
  editable?: Array<'gross' | 'scheduled'>
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.mrp)
const uid = useId()

const props = withDefaults(defineProps<ChptMrpGridProps>(), {
  scheduled: () => [],
  onHand: 0,
  safetyStock: 0,
  leadTime: 1,
  lotRule: () => ({ kind: 'lfl' }),
  partNo: undefined,
  description: undefined,
  unit: '',
  editable: () => ['gross', 'scheduled'],
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:gross', gross: number[]): void
  (e: 'update:scheduled', scheduled: number[]): void
}>()
useKeepFocus()

type RowKey = keyof Omit<MrpPeriod, 'period'>
type EditableRow = 'gross' | 'scheduled'
const ROWS: RowKey[] = ['gross', 'scheduled', 'projected', 'net', 'plannedReceipt', 'plannedRelease']
/** 哪一期，不是第幾期：計畫往後捲一期時，正在填的那一格還是同一期 */
const columns = computed(() => uniqueKeys(props.periods))

const result = computed<MrpResult>(() =>
  mrpExplode({
    periods: props.periods,
    gross: props.gross,
    scheduled: props.scheduled,
    onHand: props.onHand,
    safetyStock: props.safetyStock,
    leadTime: props.leadTime,
    lotRule: props.lotRule,
  }),
)

const num = (v: number) => localeNumber(v, i18n.value.code, { maximumFractionDigits: 2 })
const qty = (v: number) => (props.unit ? `${num(v)} ${props.unit}` : num(v))
const ruleText = computed(() => {
  const r = props.lotRule
  if (r.kind === 'fixed') return t.value.ruleFixed(num(r.qty))
  if (r.kind === 'min') return t.value.ruleMin(num(r.min), r.multiple ? num(r.multiple) : null)
  if (r.kind === 'poq') return t.value.rulePoq(r.periods)
  return t.value.ruleLfl
})
const pastDueText = computed(() =>
  result.value.actions
    .filter((a) => a.pastDue)
    .map((a) => props.periods[a.receiptIndex])
    .join(t.value.listSep),
)
const isEditable = (row: RowKey) => (row === 'gross' || row === 'scheduled') && props.editable.includes(row)
const cellClass = (row: RowKey, net: number, value: number) => {
  if (row === 'net') return net > 0 ? 'font-semibold text-warning-on-subtle bg-warning-subtle' : 'text-content-tertiary'
  if (row === 'plannedReceipt' || row === 'plannedRelease') return value > 0 ? 'font-semibold text-accent' : ''
  if (row === 'projected') return 'text-content-primary'
  return 'text-content-secondary'
}

function onEdit(row: EditableRow, i: number, raw: string) {
  const v = Math.max(0, Number(raw) || 0)
  const src = row === 'gross' ? props.gross : props.scheduled
  const next = props.periods.map((_, k) => (k === i ? v : (src[k] ?? 0)))
  if (row === 'gross') emit('update:gross', next)
  else emit('update:scheduled', next)
}

defineExpose({
  /** 展開結果 */
  result: () => result.value,
})
</script>
