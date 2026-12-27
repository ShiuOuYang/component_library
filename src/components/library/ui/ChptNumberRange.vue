<template>
  <!-- max-w-full：放在 flex 容器裡時跟著容器縮，窄螢幕不會被裁掉 -->
  <div class="flex max-w-full min-w-0 flex-col gap-1" :class="props.fullWidth ? 'w-full' : ''">
    <span v-if="props.label" :id="labelId" class="text-sm text-content-secondary">{{ props.label }}</span>
    <div
      role="group"
      :aria-labelledby="groupLabelledBy"
      :aria-describedby="groupDescribedBy"
      class="flex flex-wrap items-center gap-2"
      :class="props.fullWidth ? 'w-full' : 'w-80 max-w-full'"
      data-number-range
    >
      <div class="flex-1" :class="halfWidth">
        <ChptInputNumber
          ref="startInput"
          :model-value="value[0]"
          :min="props.min"
          :max="props.max"
          :step="props.step"
          :precision="props.precision"
          :unit="props.unit"
          :size="props.size"
          :controls="props.controls"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :placeholder="placeholders[0]"
          :aria-label="props.startLabel || t.start"
          :invalid="invalid"
          full-width
          data-number-range-start
          @update:model-value="(v) => update(0, v)"
          @blur="onBlur"
        />
      </div>
      <span class="shrink-0 text-content-tertiary" aria-hidden="true">{{ props.separator }}</span>
      <div class="flex-1" :class="halfWidth">
        <ChptInputNumber
          :model-value="value[1]"
          :min="props.min"
          :max="props.max"
          :step="props.step"
          :precision="props.precision"
          :unit="props.unit"
          :size="props.size"
          :controls="props.controls"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :placeholder="placeholders[1]"
          :aria-label="props.endLabel || t.end"
          :invalid="invalid"
          full-width
          data-number-range-end
          @update:model-value="(v) => update(1, v)"
          @blur="onBlur"
        />
      </div>
    </div>
    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref, useId, useTemplateRef, watch } from 'vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { FORM_ITEM_KEY } from '../shared/formContext'
import { useLocale } from '../shared/config'
import type { ComponentSize } from '../shared/types/ui.types'
import { useGiveBack } from '../shared/useOwnValue'

/**
 * ChptNumberRange（CHPT 主題） - 數值區間輸入
 *
 * 篩選列常見的「數量 10 ~ 50」「重量 1.2 ~ 1.5 kg」：兩個 ChptInputNumber 加分隔符號，
 * v-model 是 `[最小, 最大]`，任一邊可以是 null（不設限）。
 * - 兩邊都有值且最小 > 最大時自動對調（autoSwap），不用另外寫驗證
 * - 放進 ChptFormItem：點標籤聚焦「最小值」，驗證失敗時兩格一起變紅框；整組以 role="group" 帶標籤
 * - 篩選資料時可用匯出的 `numberInRange(value, range)`（null 端視為不設限）
 */

export type NumberRangeValue = [number | null, number | null]

interface ChptNumberRangeProps {
  /** [最小, 最大]（v-model）；null 表示該端不設限 */
  modelValue?: NumberRangeValue | null
  /** 可輸入的下限 / 上限（兩格共用） */
  min?: number
  max?: number
  step?: number
  precision?: number
  /** 單位（顯示在兩格內） */
  unit?: string
  /** 可見標籤（不在 ChptFormItem 裡時用） */
  label?: string
  /** 兩格的名稱（預設「最小值」「最大值」） */
  startLabel?: string
  endLabel?: string
  /** 預留文字（預設「最小」「最大」） */
  placeholder?: [string, string]
  /** 中間的分隔符號 */
  separator?: string
  /** 最小 > 最大時自動對調 */
  autoSwap?: boolean
  size?: ComponentSize
  controls?: boolean
  disabled?: boolean
  readonly?: boolean
  fullWidth?: boolean
  errorText?: string
}

const props = withDefaults(defineProps<ChptNumberRangeProps>(), {
  modelValue: null,
  min: -Infinity,
  max: Infinity,
  step: 1,
  precision: undefined,
  unit: '',
  label: '',
  startLabel: '',
  endLabel: '',
  placeholder: undefined,
  separator: '–',
  autoSwap: true,
  size: undefined,
  controls: false,
  disabled: false,
  readonly: false,
  fullWidth: false,
  errorText: '',
})

/** 每一格至少這麼寬（有 −、＋ 按鈕時多留一點）；排不下就換行，不會縮到連數字都看不到 */
const halfWidth = computed(() => {
  if (!props.controls) return 'min-w-16'
  const size: ComponentSize = props.size ?? 'sm'
  return size === 'xs' ? 'min-w-[6.5rem]' : size === 'sm' ? 'min-w-[7.5rem]' : 'min-w-[9rem]'
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: NumberRangeValue): void
  /** 值確定改變時（含自動對調後的結果） */
  (e: 'change', value: NumberRangeValue, oldValue: NumberRangeValue): void
  /** 焦點離開整組時 */
  (e: 'blur', event: FocusEvent): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.numberRange)

// 不 claim FormItem 的 id：讓第一格（最小值）去 claim，點標籤才會聚焦它；這裡只讀錯誤狀態與標籤
const item = inject(FORM_ITEM_KEY, null)
const uid = useId()
const labelId = `${uid}-label`
const errorId = `${uid}-error`
const invalid = computed(() => !!props.errorText || !!item?.error.value)
const groupLabelledBy = computed(() => (props.label ? labelId : item?.labelId?.value))
const groupDescribedBy = computed(() => (props.errorText ? errorId : item?.describedBy.value))

const placeholders = computed(() => props.placeholder ?? [t.value.startPlaceholder, t.value.endPlaceholder])

function normalizeValue(v: NumberRangeValue | null | undefined): NumberRangeValue {
  return [v?.[0] ?? null, v?.[1] ?? null]
}
// 非受控時也能用
const inner = ref<NumberRangeValue>(normalizeValue(props.modelValue))
function follow(): void {
  inner.value = normalizeValue(props.modelValue)
}
watch(() => props.modelValue, follow)
const giveBack = useGiveBack(follow)
const value = computed(() => inner.value)

function update(index: 0 | 1, v: number | null): void {
  const old = value.value
  const next: NumberRangeValue = index === 0 ? [v, old[1]] : [old[0], v]
  if (props.autoSwap && next[0] !== null && next[1] !== null && next[0] > next[1]) next.reverse()
  if (next[0] === old[0] && next[1] === old[1]) return
  inner.value = next
  emit('update:modelValue', next)
  emit('change', next, old)
  giveBack()
}

const startInput = useTemplateRef<InstanceType<typeof ChptInputNumber>>('startInput')
function onBlur(event: FocusEvent): void {
  // 焦點移到另一格不算離開
  const group = (event.target as HTMLElement | null)?.closest('[data-number-range]')
  const to = event.relatedTarget as Node | null
  if (group && to && group.contains(to)) return
  emit('blur', event)
}

defineExpose({ focus: () => startInput.value?.focus() })
</script>
