<template>
  <div class="flex max-w-full min-w-0 flex-col gap-1" :class="props.fullWidth ? 'w-full' : ''" data-duration-input>
    <ChptInput
      ref="inputComp"
      :model-value="text"
      :label="props.label"
      :placeholder="props.placeholder || t.placeholder"
      :size="props.size"
      :disabled="props.disabled"
      :readonly="props.readonly"
      :clearable="props.clearable"
      :full-width="props.fullWidth"
      :prefix-icon="props.prefixIcon"
      :error-text="parseError || props.errorText"
      :input-attrs="inputAttrs"
      @update:model-value="onInput"
      @clear="commit"
      @focus="focused = true"
      @blur="onBlur"
    />
    <p v-if="preview" :id="previewId" class="text-xs text-content-secondary" data-duration-preview>{{ preview }}</p>
    <div v-if="props.presets.length" role="group" :aria-label="t.presets" class="flex flex-wrap gap-1 pointer-coarse:gap-y-2" data-duration-presets>
      <button
        v-for="p in props.presets"
        :key="p"
        type="button"
        :aria-pressed="isCurrent(p)"
        v-disabled="props.disabled || props.readonly"
        class="rounded-full border px-2.5 py-0.5 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50 touch-target"
        :class="isCurrent(p) ? 'border-accent bg-accent-subtle text-accent' : 'border-stroke-default text-content-secondary hover:bg-surface-tertiary'"
        @click="setSeconds(clampRound(p * UNIT_SECONDS[props.unit]))"
      >
        {{ format(p * UNIT_SECONDS[props.unit]) }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { DURATION_SECONDS, formatDuration, parseDuration, roundDuration, type DurationUnit } from '../shared/duration'
import type { ComponentSize } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'
import { AS_TYPED, isImeKey, isShortcut } from '../shared/typing'
import { useGiveBack } from '../shared/useOwnValue'

/**
 * ChptDurationInput（CHPT 主題） - 時長輸入
 *
 * 停機時間、標準工時、保養週期、逾時設定…一格文字輸入就好，不用拆成「時」「分」兩個數字框：
 * 打 `1h30m`、`1:30`、`90`（純數字依 numberUnit，預設分鐘）、`1.5h`，或語系的寫法（中文「1 小時 30 分」）都可以，
 * 離開欄位或按 Enter 時換成統一的顯示（「1 小時 30 分鐘」或時鐘格式 `1:30`）。
 *
 * - v-model 是數字，單位由 unit 決定（預設秒；也可以 'ms' / 'min' / 'h'），空白是 null
 * - 輸入時下方預覽會變成多少；看不懂時顯示說明、不改值
 * - ↑ / ↓ 加減 step（預設一個最小單位），PageUp / PageDown 加減大一級的單位；Esc 還原成目前的值
 * - min / max 超出時夾到範圍內（預覽會先說）
 * - presets：常用時長的快選按鈕
 */

export type DurationModelUnit = 'ms' | 's' | 'min' | 'h'

interface ChptDurationInputProps {
  /** 時長（v-model），單位見 unit；null 是空白 */
  modelValue?: number | null
  /** v-model / min / max / step / presets 的單位 */
  unit?: DurationModelUnit
  /** 純數字輸入的單位（「90」是 90 分鐘還是 90 秒），預設同 smallestUnit */
  numberUnit?: DurationUnit
  /** 顯示到的最大單位，預設 'h'（26 小時顯示「26 小時」，'d' 時顯示「1 天 2 小時」） */
  largestUnit?: DurationUnit
  /** 顯示與取整的最小單位，預設 'min' */
  smallestUnit?: DurationUnit
  /** 'units'：1 小時 30 分鐘；'clock'：1:30 */
  display?: 'units' | 'clock'
  /** 下限 / 上限（unit 單位） */
  min?: number
  max?: number
  /** 方向鍵每次加減（unit 單位）；預設一個 smallestUnit */
  step?: number
  /** 快選按鈕（unit 單位） */
  presets?: readonly number[]
  label?: string
  placeholder?: string
  size?: ComponentSize
  disabled?: boolean
  readonly?: boolean
  clearable?: boolean
  fullWidth?: boolean
  prefixIcon?: string
  errorText?: string
}

const props = withDefaults(defineProps<ChptDurationInputProps>(), {
  modelValue: null,
  unit: 's',
  numberUnit: undefined,
  largestUnit: 'h',
  smallestUnit: 'min',
  display: 'units',
  min: 0,
  max: Infinity,
  step: undefined,
  presets: () => [],
  label: '',
  placeholder: '',
  size: undefined,
  disabled: false,
  readonly: false,
  clearable: false,
  fullWidth: false,
  prefixIcon: '',
  errorText: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | null): void
  /** 值確定改變時（離開欄位、Enter、方向鍵、快選） */
  (e: 'change', value: number | null, oldValue: number | null): void
  (e: 'blur', event: FocusEvent): void
}>()

const UNIT_SECONDS: Readonly<Record<DurationModelUnit, number>> = { ms: 0.001, s: 1, min: 60, h: 3600 }
/** 由大到小，PageUp / PageDown 用 */
const ORDER: readonly DurationUnit[] = ['d', 'h', 'min', 's']

const i18n = useLocale()
const t = computed(() => i18n.value.durationInput)
useKeepFocus()
const previewId = `${useId()}-preview`

// 非受控時也能用
const inner = ref<number | null>(props.modelValue ?? null)
const toSeconds = (v: number | null): number | null => (v === null || !Number.isFinite(v) ? null : v * UNIT_SECONDS[props.unit])
function fromSeconds(sec: number): number {
  const v = sec / UNIT_SECONDS[props.unit]
  return props.unit === 'ms' ? Math.round(v) : v
}

const formatOptions = computed(() => ({
  style: props.display,
  largestUnit: props.largestUnit,
  smallestUnit: props.smallestUnit,
  part: t.value.part,
}))
const format = (sec: number | null): string => formatDuration(sec, formatOptions.value)
/** 語系的單位別名（以空白分隔）→ 陣列 */
const aliases = computed(() => {
  const a = t.value.aliases
  const split = (s: string): string[] => s.split(/\s+/).filter(Boolean)
  return { d: split(a.d), h: split(a.h), min: split(a.min), s: split(a.s) }
})
const parse = (s: string): number | null =>
  parseDuration(s, {
    numberUnit: props.numberUnit ?? props.smallestUnit,
    clockPair: props.largestUnit === 'min' ? 'ms' : 'hm',
    aliases: aliases.value,
  })

const minSec = computed(() => props.min * UNIT_SECONDS[props.unit])
const maxSec = computed(() => props.max * UNIT_SECONDS[props.unit])
function clampRound(sec: number): number {
  return Math.min(maxSec.value, Math.max(minSec.value, roundDuration(sec, props.smallestUnit)))
}

const text = ref(format(toSeconds(inner.value)))
const focused = ref(false)
const parseError = ref('')

watch(
  () => props.modelValue,
  (v) => {
    inner.value = v ?? null
    if (!focused.value) {
      text.value = format(toSeconds(inner.value))
      parseError.value = ''
    }
  },
)
const giveBack = useGiveBack(() => {
  inner.value = props.modelValue ?? null
  text.value = format(toSeconds(inner.value))
})
// 顯示方式或語系改變：重新格式化（輸入中不打擾）
watch(formatOptions, () => {
  if (!focused.value && !parseError.value) text.value = format(toSeconds(inner.value))
})

function setSeconds(sec: number | null): void {
  const old = inner.value
  const next = sec === null ? null : fromSeconds(sec)
  text.value = format(sec)
  parseError.value = ''
  if (next === old) return
  inner.value = next
  emit('update:modelValue', next)
  emit('change', next, old)
  giveBack()
}

function commit(): void {
  const parsed = parse(text.value)
  if (parsed !== null && Number.isNaN(parsed)) {
    parseError.value = t.value.invalid(t.value.unitNames[props.numberUnit ?? props.smallestUnit])
    return
  }
  setSeconds(parsed === null ? null : clampRound(parsed))
}

function onInput(v: string): void {
  text.value = v
  parseError.value = ''
}

function onBlur(event: FocusEvent): void {
  focused.value = false
  commit()
  emit('blur', event)
}

/** 輸入中、而且會被改寫時，預覽結果 */
const preview = computed(() => {
  if (!focused.value || parseError.value) return ''
  const p = parse(text.value)
  if (p === null || Number.isNaN(p)) return ''
  const value = clampRound(p)
  const shown = format(value)
  const rounded = roundDuration(p, props.smallestUnit)
  const note = rounded > maxSec.value ? t.value.max(format(maxSec.value)) : rounded < minSec.value ? t.value.min(format(minSec.value)) : ''
  if (!note && shown === text.value.trim()) return ''
  return t.value.preview(shown, note)
})

function isCurrent(preset: number): boolean {
  const cur = toSeconds(inner.value)
  return cur !== null && Math.abs(cur - preset * UNIT_SECONDS[props.unit]) < 1e-6
}

function onKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (props.disabled || props.readonly) return
  if (event.key === 'Enter') {
    commit()
    return
  }
  if (event.key === 'Escape') {
    const original = format(toSeconds(inner.value))
    if (text.value !== original || parseError.value) {
      // 有東西可以還原時才攔下 Esc（不然交給外層，例如關閉對話框）
      event.preventDefault()
      event.stopPropagation()
      text.value = original
      parseError.value = ''
    }
    return
  }
  if (isShortcut(event)) return
  let delta = 0
  const stepSec = props.step !== undefined ? props.step * UNIT_SECONDS[props.unit] : DURATION_SECONDS[props.smallestUnit]
  const bigger = ORDER[Math.max(0, ORDER.indexOf(props.smallestUnit) - 1)]
  if (event.key === 'ArrowUp') delta = stepSec
  else if (event.key === 'ArrowDown') delta = -stepSec
  else if (event.key === 'PageUp') delta = DURATION_SECONDS[bigger]
  else if (event.key === 'PageDown') delta = -DURATION_SECONDS[bigger]
  else return
  event.preventDefault()
  const p = parse(text.value)
  const base = p !== null && !Number.isNaN(p) ? p : (toSeconds(inner.value) ?? 0)
  setSeconds(clampRound(base + delta))
}

const inputAttrs = computed(() => ({
  ...AS_TYPED,
  'aria-describedby': preview.value ? previewId : undefined,
  'data-duration-field': '',
  onKeydown,
}))

const inputComp = useTemplateRef<InstanceType<typeof ChptInput>>('inputComp')
defineExpose({
  focus: () => inputComp.value?.focus(),
  select: () => inputComp.value?.select(),
})
</script>
