<template>
  <div ref="rootRef" class="measurement-sheet flex flex-col gap-2 text-sm sr-only-parent">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-base font-semibold text-content-primary">{{ props.title }}</h3>
      <span :class="[BADGE, VERDICT_CLASS[summary.verdict]]" data-verdict>{{ t.verdicts[summary.verdict] }}</span>
      <div class="flex min-w-40 flex-1 items-center gap-2 sm:max-w-64">
        <span class="h-2 flex-1 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <span class="block h-full rounded-full bg-accent-solid transition-[width]" :style="{ width: `${summary.total ? (summary.filled / summary.total) * 100 : 0}%` }"></span>
        </span>
        <span class="whitespace-nowrap text-xs tabular-nums text-content-secondary" data-progress>{{ t.progress(summary.filled, summary.total) }}</span>
      </div>
      <span v-if="summary.ng" class="text-xs font-semibold text-danger" data-ng-count>{{ t.ngCount(summary.ng) }}</span>
      <span v-if="summary.invalid" class="text-xs font-semibold text-warning" data-invalid-count>{{ t.invalidCount(summary.invalid) }}</span>
      <span v-if="summary.ngSamples.length" class="text-xs text-content-secondary" data-ng-samples>{{ t.ngSamples(summary.ngSamples.map((i) => sampleName(i)).join(t.listSep)) }}</span>
    </div>

    <p v-if="!props.characteristics.length" class="py-6 text-center text-content-tertiary">{{ t.empty }}</p>
    <div v-else v-uncover-focus class="relative overflow-x-auto rounded-lg border border-stroke-light">
      <table class="w-full border-collapse" @keydown.enter="onEnter">
        <thead>
          <tr class="border-b border-stroke-default bg-surface-secondary text-xs text-content-secondary">
            <th scope="col" class="sticky left-0 z-10 min-w-28 bg-surface-secondary px-2 py-1.5 text-left font-medium sm:min-w-40">{{ t.char }}</th>
            <th scope="col" class="whitespace-nowrap px-2 py-1.5 text-left font-medium">{{ t.spec }}</th>
            <th v-for="s in props.samples" :key="s" scope="col" class="px-1 py-1.5 text-center font-medium tabular-nums">{{ sampleName(s - 1) }}</th>
            <th scope="col" class="px-2 py-1.5 text-center font-medium">{{ t.result }}</th>
            <th scope="col" class="whitespace-nowrap px-2 py-1.5 text-right font-medium">{{ t.range }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(c, ci) in props.characteristics" :key="c.id" class="border-b border-stroke-light last:border-b-0" :data-char="c.id">
            <th scope="row" class="sticky left-0 z-10 bg-surface-primary px-2 py-1.5 text-left font-normal">
              <div class="flex items-center gap-1.5">
                <span v-if="c.balloon !== undefined" class="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-stroke-dark text-[10px] font-semibold tabular-nums text-content-primary" :aria-label="`${t.balloon} ${c.balloon}`">{{ c.balloon }}</span>
                <span class="font-medium text-content-primary">{{ c.label }}</span>
                <abbr v-if="c.charClass" :title="t.classHints[c.charClass]" :class="[BADGE, c.charClass === 'CC' ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-warning-subtle text-warning-on-subtle', 'no-underline']" data-class>{{ t.classes[c.charClass] }}</abbr>
              </div>
              <p v-if="c.method" class="mt-0.5 hidden text-xs text-content-tertiary sm:block">{{ c.method }}</p>
            </th>
            <td class="whitespace-nowrap px-2 py-1.5 tabular-nums text-content-secondary" data-spec>{{ specText(c) }}</td>
            <td v-for="s in props.samples" :key="s" class="px-1 py-1" :class="cellBg(c, s - 1)">
              <select
                v-if="c.type === 'attribute'"
                :value="valueAt(c, s - 1) ?? ''"
                v-controlled
                v-disabled="props.readonly"
                :aria-label="t.cellLabel(c.label, s)"
                :aria-invalid="judge(c, s - 1) === 'ng' || undefined"
                :class="[CELL, 'w-16']"
                :data-cell="`${ci}-${s - 1}`"
                @change="commit(c, s - 1, ($event.target as HTMLSelectElement).value)"
              >
                <option value="">—</option>
                <option value="OK">OK</option>
                <option value="NG">NG</option>
              </select>
              <input
                v-else
                v-value.lazy="displayValue(c, s - 1)"
                type="text"
                :inputmode="(measureLimits(c).lsl ?? 0) < 0 ? signedKeyboard : 'decimal'"
                autocomplete="off"
                :readonly="props.readonly"
                :aria-label="t.cellLabel(c.label, s)"
                :aria-invalid="['ng', 'invalid'].includes(judge(c, s - 1)) || undefined"
                :class="[CELL, 'w-[4.75rem] text-right tabular-nums']"
                :data-cell="`${ci}-${s - 1}`"
                @change="commit(c, s - 1, ($event.target as HTMLInputElement).value)"
              />
            </td>
            <td class="whitespace-nowrap px-2 py-1.5 text-center" :data-result="c.id">
              <span v-if="charSummary(c).ng" :class="[BADGE, 'bg-danger-subtle text-danger-on-subtle']">{{ t.judgements.ng }}</span>
              <span v-else-if="charSummary(c).invalid" :class="[BADGE, 'bg-warning-subtle text-warning-on-subtle']">{{ t.judgements.invalid }}</span>
              <span v-else-if="charSummary(c).measured === props.samples" :class="[BADGE, 'bg-success-subtle text-success-on-subtle']">{{ t.judgements.ok }}</span>
              <span v-else class="text-xs tabular-nums text-content-tertiary">{{ charSummary(c).measured }} / {{ props.samples }}</span>
            </td>
            <td class="whitespace-nowrap px-2 py-1.5 text-right text-xs tabular-nums text-content-secondary" :data-range="c.id">
              <template v-if="charSummary(c).min !== null">
                {{ fmt(c, charSummary(c).min!) }} / {{ fmt(c, charSummary(c).max!) }}
                <span v-if="charSummary(c).worst !== null" class="relative ml-1 inline-block h-1.5 w-12 rounded-full bg-surface-tertiary align-middle" aria-hidden="true" data-usage>
                  <span class="absolute inset-y-0 left-1/2 w-px bg-stroke-dark"></span>
                  <span
                    class="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    :style="{ left: `${(Math.max(-1.2, Math.min(1.2, charSummary(c).worst!)) / 1.2) * 50 + 50}%`, background: role(Math.abs(charSummary(c).worst!) > 1 ? 'danger-solid' : Math.abs(charSummary(c).worst!) > 0.75 ? 'warning-solid' : 'success-solid') }"
                  ></span>
                </span>
              </template>
              <template v-else>—</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="!props.readonly && props.characteristics.length" class="text-xs text-content-tertiary">{{ t.hint }}</p>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMeasurementSheet 量測記錄表 —— 首件檢驗、巡檢的量測輸入。
 *
 * 每列一個量測特性（球號、規格、特殊特性 CC / SC、量具），每欄一個樣品；輸入後立即判定，超差的格子標紅。
 * 按 Enter 跳到下一格（依 entryOrder：同一樣品的下一個特性，或同一特性的下一個樣品），可直接接會送出 Enter 的數位量具。
 * 上方是整張表的判定（合格 / 不合格 / 未完成）、完成度與不合格樣品。
 */
import { computed, nextTick, ref } from 'vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  judgeMeasure,
  measureDecimals,
  measureLimits,
  parseMeasure,
  summarizeMeasure,
  type MeasureChar,
  type MeasureJudgement,
  type MeasureSummary,
  type MeasureValues,
  type MeasureVerdict,
} from '@/examples/utils/measurement'
import { vDisabled } from '@/components/library/shared/disabled'
import { isImeKey, useNumberKeyboard, vValue } from '@/components/library/shared/typing'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { vUncoverFocus } from '@/components/library/shared/uncoverFocus'
import { vControlled } from '@/components/library/shared/controlled'

export interface ChptMeasurementSheetProps {
  /** 量測特性 */
  characteristics: MeasureChar[]
  /** 量測值（v-model）：特性 id → 各樣品的值 */
  modelValue?: MeasureValues
  /** 樣品數 */
  samples?: number
  /** 樣品名稱（不給時為 #1、#2…） */
  sampleLabels?: string[]
  /** Enter 的移動方向：'sample' 同一樣品往下量完所有特性；'char' 同一特性往右量完所有樣品 */
  entryOrder?: 'sample' | 'char'
  readonly?: boolean
  title?: string
}

const props = withDefaults(defineProps<ChptMeasurementSheetProps>(), {
  modelValue: () => ({}),
  samples: 5,
  sampleLabels: () => [],
  entryOrder: 'sample',
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  'update:modelValue': [values: MeasureValues]
  /** 某一格改變 */
  change: [payload: { charId: string; sample: number; value: number | string | null; judgement: MeasureJudgement }]
  /** 全部填完（判定為合格或不合格） */
  complete: [summary: MeasureSummary]
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.measure)
useKeepFocus()
const role = (name: string) => `rgb(var(--t-${name}))`
const BADGE = 'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-xs font-medium'
const CELL =
  'h-control-sm rounded-md border border-stroke-default bg-surface-primary px-1.5 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-[invalid=true]:border-danger-solid'
const VERDICT_CLASS: Record<MeasureVerdict, string> = {
  pass: 'bg-success-subtle text-success-on-subtle',
  fail: 'bg-danger-subtle text-danger-on-subtle',
  incomplete: 'bg-surface-tertiary text-content-secondary',
}

const values = computed(() => props.modelValue ?? {})
const summary = computed(() => summarizeMeasure(props.characteristics, values.value, props.samples))
const summaryById = computed(() => new Map(summary.value.chars.map((s) => [s.id, s])))
const charSummary = (c: MeasureChar) => summaryById.value.get(c.id)!

const sampleName = (i: number) => props.sampleLabels[i] ?? t.value.sample(i + 1)
const valueAt = (c: MeasureChar, i: number) => values.value[c.id]?.[i] ?? null
const judge = (c: MeasureChar, i: number) => judgeMeasure(c, valueAt(c, i))
const fmt = (c: MeasureChar, n: number) => n.toFixed(measureDecimals(c))
const displayValue = (c: MeasureChar, i: number) => {
  const v = valueAt(c, i)
  return v === null ? '' : String(v)
}
function cellBg(c: MeasureChar, i: number): string {
  const j = judge(c, i)
  return j === 'ng' ? 'bg-danger-subtle' : j === 'invalid' ? 'bg-warning-subtle' : ''
}
function specText(c: MeasureChar): string {
  if (c.type === 'attribute') return t.value.attribute
  const { lsl, usl } = measureLimits(c)
  const unit = c.unit ? ` ${c.unit}` : ''
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(measureDecimals(c))}`
  if (typeof c.nominal === 'number' && typeof c.tolUpper === 'number' && typeof c.tolLower === 'number' && c.lower == null && c.upper == null)
    return t.value.specTol(fmt(c, c.nominal), signed(c.tolUpper), signed(c.tolLower)) + unit
  if (lsl !== null && usl !== null) return t.value.specRange(fmt(c, lsl), fmt(c, usl)) + unit
  if (lsl !== null) return t.value.specMin(fmt(c, lsl)) + unit
  if (usl !== null) return t.value.specMax(fmt(c, usl)) + unit
  return t.value.noSpec
}

// ---- 輸入 ----
/** 規格下限是負的：iPhone 的數字鍵盤沒有負號 */
const signedKeyboard = useNumberKeyboard(() => ({ negative: true, decimal: true }))
const rootRef = ref<HTMLElement | null>(null)
const announcement = ref('')
function setValue(c: MeasureChar, i: number, v: number | string | null) {
  const before = summary.value.filled
  const row = [...(values.value[c.id] ?? [])]
  while (row.length < props.samples) row.push(null)
  row[i] = v
  const next = { ...values.value, [c.id]: row }
  emit('update:modelValue', next)
  const j = judgeMeasure(c, v)
  emit('change', { charId: c.id, sample: i, value: v, judgement: j })
  if (v !== null) announcement.value = t.value.entered(c.label, i + 1, String(v), j === 'empty' ? '' : t.value.judgements[j])
  const after = summarizeMeasure(props.characteristics, next, props.samples)
  if (after.filled === after.total && before < after.total && after.invalid === 0) emit('complete', after)
}
function commit(c: MeasureChar, i: number, raw: string) {
  if (props.readonly) return
  setValue(c, i, parseMeasure(c, raw))
}

/** Enter：先寫入目前這格（量具常常只送 Enter 不觸發 change），再跳到下一格 */
function onEnter(e: KeyboardEvent) {
  if (isImeKey(e)) return
  const el = e.target as HTMLElement
  const cell = el.getAttribute?.('data-cell')
  if (!cell) return
  e.preventDefault()
  const [ci, si] = cell.split('-').map(Number)
  const c = props.characteristics[ci]
  const raw = (el as HTMLInputElement).value
  if (!props.readonly && String(valueAt(c, si) ?? '') !== raw.trim()) commit(c, si, raw)
  const n = props.characteristics.length
  let nc = ci
  let ns = si
  if (props.entryOrder === 'char') {
    ns++
    if (ns >= props.samples) {
      ns = 0
      nc++
    }
  } else {
    nc++
    if (nc >= n) {
      nc = 0
      ns++
    }
  }
  if (nc < n && ns < props.samples) focusAt(nc, ns)
}
function focusAt(ci: number, si: number) {
  void nextTick(() => {
    // 在自己的根元素裡找：同一頁有多張表時不會跳到別張
    const el = rootRef.value?.querySelector<HTMLElement>(`[data-cell="${ci}-${si}"]`)
    el?.focus()
    if (el instanceof HTMLInputElement) el.select()
  })
}

defineExpose({
  /** 目前的統計與判定 */
  summary: () => summary.value,
  /** 把焦點移到某一格 */
  focusCell: (charId: string, sample: number) => {
    const ci = props.characteristics.findIndex((c) => c.id === charId)
    if (ci >= 0) focusAt(ci, sample)
  },
  /** 清除所有量測值 */
  clear: () => emit('update:modelValue', {}),
})
</script>
