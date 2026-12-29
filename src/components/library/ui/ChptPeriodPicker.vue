<template>
  <div role="group" :aria-label="props.label || t.label" class="inline-flex flex-wrap items-center gap-2" data-period-picker>
    <ChptSegmented
      v-if="props.units.length > 1"
      :model-value="unit"
      :options="unitOptions"
      :size="props.size === 'sm' ? 'xs' : 'sm'"
      :aria-label="t.unit"
      :disabled="props.disabled"
      @update:model-value="setUnit"
    />
    <div class="inline-flex items-center gap-1">
      <button
        type="button"
        :class="NAV"
        :aria-label="t.prev[unit]"
        :title="t.prev[unit]"
        v-disabled="props.disabled || !canPrev"
        data-period-prev
        @click="go(-1)"
      >
        <ChptIcon :size="20" color="current" aria-hidden="true">chevron_left</ChptIcon>
      </button>
      <span
        class="inline-flex min-w-[9rem] flex-col items-center px-1 text-center leading-tight"
        aria-live="polite"
        aria-atomic="true"
        data-period-label
      >
        <span class="font-medium text-content-primary" :class="props.size === 'sm' ? 'text-sm' : ''">{{ text.main }}</span>
        <!-- 兩行之間留空白，報讀時才不會黏成「第 49 週11/30」 -->
        <template v-if="text.sub">{{ ' ' }}<span class="text-xs text-content-secondary">{{ text.sub }}</span></template>
      </span>
      <button
        type="button"
        :class="NAV"
        :aria-label="t.next[unit]"
        :title="t.next[unit]"
        v-disabled="props.disabled || !canNext"
        data-period-next
        @click="go(1)"
      >
        <ChptIcon :size="20" color="current" aria-hidden="true">chevron_right</ChptIcon>
      </button>
    </div>
    <ChptButton
      v-if="props.showCurrent"
      :size="props.size === 'sm' ? 'xs' : 'sm'"
      is-outline
      :disabled="props.disabled || isCurrent || !currentAllowed"
      data-period-current
      @click="goCurrent"
    >{{ t.current[unit] }}</ChptButton>
    <slot :range="range" :unit="unit"></slot>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptButton from './ChptButton.vue'
import ChptSegmented from './ChptSegmented.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { isSamePeriod, periodRange, quarterOf, shiftPeriod, weekNumber, type PeriodRange, type PeriodUnit } from '../shared/period'
import { useKeepFocus } from '../shared/useKeepFocus'
import { localeDate } from '../shared/intl'

/**
 * ChptPeriodPicker（CHPT 主題） - 期間切換
 *
 * 報表、看板頁頂的「日 / 週 / 月 / 季 / 年」切換加上「‹ 2026 年第 49 週 ›」與「本週」：
 * - v-model 是期間的開始日期；v-model:unit 是單位；change 送出完整期間 { start, end, nextStart, unit }
 * - 換單位時：正在看的期間包含今天 → 跳到今天所在的新期間；否則以目前期間的開始日為準
 * - min / max 限制可切換的範圍（超出時上一期 / 下一期停用）
 * - 期間文字變動時禮貌報讀；上一期 / 下一期按鈕的名稱會跟著單位變（「上一週」「上個月」）
 *
 * ```vue
 * <ChptPeriodPicker v-model="start" v-model:unit="unit" @change="({ start, end }) => load(start, end)" />
 * ```
 */

interface ChptPeriodPickerProps {
  /** 期間內任一天（v-model；送出的是期間開始日）；不給用今天 */
  modelValue?: Date | string | number | null
  /** 單位（v-model:unit） */
  unit?: PeriodUnit
  /** 可選的單位；只有一個時不顯示切換 */
  units?: PeriodUnit[]
  /** 一週從星期幾開始（0 = 週日，1 = 週一）；週一時週次用 ISO 8601 */
  weekStartsOn?: number
  /** 可切換的最早 / 最晚日期 */
  min?: Date | string | number
  max?: Date | string | number
  /** 顯示「本週 / 本月」按鈕 */
  showCurrent?: boolean
  /** 自訂期間文字 */
  format?: (range: PeriodRange) => string | { main: string; sub?: string }
  /** 群組名稱（預設「期間」） */
  label?: string
  size?: 'sm' | 'md'
  disabled?: boolean
  /** 「今天」（測試、示範用） */
  today?: Date
}

const props = withDefaults(defineProps<ChptPeriodPickerProps>(), {
  modelValue: undefined,
  unit: undefined,
  units: () => ['day', 'week', 'month'],
  weekStartsOn: 1,
  min: undefined,
  max: undefined,
  showCurrent: true,
  format: undefined,
  label: '',
  size: 'md',
  disabled: false,
  today: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', start: Date): void
  (e: 'update:unit', unit: PeriodUnit): void
  /** 期間改變（使用者操作才送） */
  (e: 'change', range: PeriodRange): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.periodPicker)
useKeepFocus()

const NAV =
  'inline-flex size-8 items-center justify-center rounded-md text-content-secondary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 disabled:hover:bg-transparent aria-disabled:hover:bg-transparent'

function toDate(v: Date | string | number | null | undefined): Date | null {
  if (v === null || v === undefined || v === '') return null
  const d = v instanceof Date ? new Date(v.getTime()) : new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}
const opts = computed(() => ({ weekStartsOn: props.weekStartsOn }))
const todayDate = () => props.today ?? new Date()

// ---- 狀態（受控 / 非受控皆可） ----
// 預設看週（可選單位裡沒有週時取第一個）
const innerUnit = ref<PeriodUnit>(props.unit ?? (props.units.includes('week') ? 'week' : props.units[0] ?? 'week'))
const unit = computed<PeriodUnit>(() => props.unit ?? innerUnit.value)
const innerAnchor = ref<Date>(toDate(props.modelValue) ?? todayDate())
watch(
  () => props.modelValue,
  (v) => {
    const d = toDate(v)
    if (d) innerAnchor.value = d
  },
)
const range = computed(() => periodRange(innerAnchor.value, unit.value, opts.value))

const minDate = computed(() => toDate(props.min))
const maxDate = computed(() => toDate(props.max))
function allowed(start: Date, u: PeriodUnit): boolean {
  const r = periodRange(start, u, opts.value)
  if (minDate.value && r.end < minDate.value) return false
  if (maxDate.value && r.start > maxDate.value) return false
  return true
}
const canPrev = computed(() => allowed(shiftPeriod(range.value.start, unit.value, -1, opts.value), unit.value))
const canNext = computed(() => allowed(shiftPeriod(range.value.start, unit.value, 1, opts.value), unit.value))
const isCurrent = computed(() => isSamePeriod(range.value.start, todayDate(), unit.value, opts.value))
const currentAllowed = computed(() => allowed(todayDate(), unit.value))

function commit(anchor: Date, u: PeriodUnit): void {
  const unitChanged = u !== unit.value
  // 用新的單位直接算：受控時 props.unit 要等父層更新，這時 range 還是舊單位
  const next = periodRange(anchor, u, opts.value)
  innerAnchor.value = next.start
  innerUnit.value = u
  if (unitChanged) emit('update:unit', u)
  emit('update:modelValue', next.start)
  emit('change', next)
}

function go(n: number): void {
  commit(shiftPeriod(range.value.start, unit.value, n, opts.value), unit.value)
}
function goCurrent(): void {
  commit(todayDate(), unit.value)
}
function setUnit(next: string | number | boolean | null | undefined): void {
  const u = next as PeriodUnit
  if (!u || u === unit.value) return
  // 正在看包含今天的期間 → 換單位後也停在今天；否則以目前期間的開始為準
  const anchor = isSamePeriod(range.value.start, todayDate(), unit.value, opts.value) ? todayDate() : range.value.start
  commit(anchor, u)
}

// ---- 文字 ----
const unitOptions = computed(() => props.units.map((u) => ({ label: t.value.units[u], value: u })))
function fmt(d: Date, o: Intl.DateTimeFormatOptions): string {
  return localeDate(d, i18n.value.code, o)
}
function span(r: PeriodRange): string {
  const o: Intl.DateTimeFormatOptions = { month: 'numeric', day: 'numeric' }
  return `${fmt(r.start, o)} – ${fmt(r.end, o)}`
}
const text = computed<{ main: string; sub?: string }>(() => {
  const r = range.value
  if (props.format) {
    const custom = props.format(r)
    return typeof custom === 'string' ? { main: custom } : custom
  }
  switch (r.unit) {
    case 'day':
      return { main: fmt(r.start, { year: 'numeric', month: '2-digit', day: '2-digit' }), sub: fmt(r.start, { weekday: 'long' }) }
    case 'week': {
      const { year, week } = weekNumber(r.start, opts.value)
      return { main: t.value.week(year, week), sub: span(r) }
    }
    case 'month':
      return { main: fmt(r.start, { year: 'numeric', month: 'long' }) }
    case 'quarter':
      return { main: t.value.quarter(r.start.getFullYear(), quarterOf(r.start)), sub: span(r) }
    case 'year':
      return { main: fmt(r.start, { year: 'numeric' }) }
  }
  return { main: '' }
})

defineExpose({ range, prev: () => go(-1), next: () => go(1), goCurrent })
</script>
