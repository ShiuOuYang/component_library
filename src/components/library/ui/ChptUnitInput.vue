<template>
  <div class="flex max-w-full min-w-0 flex-col gap-1" :class="props.fullWidth ? 'w-full' : ''" data-unit-input>
    <span v-if="props.label" :id="labelId" class="text-sm text-content-secondary" @click="focus()">{{ props.label }}</span>
    <div class="flex items-start gap-1" :class="props.fullWidth ? 'w-full' : 'w-56 max-w-full'">
      <div class="min-w-0 flex-1">
        <ChptInputNumber
          ref="numberInput"
          :model-value="displayValue"
          :min="displayMin"
          :max="displayMax"
          :step="props.step"
          :precision="current?.precision ?? props.precision"
          :size="props.size"
          :controls="props.controls"
          :disabled="props.disabled"
          :readonly="props.readonly"
          :placeholder="props.placeholder"
          :aria-label="props.label || undefined"
          :invalid="!!props.errorText"
          full-width
          data-unit-value
          @update:model-value="onValue"
          @change="onChange"
          @blur="emit('blur', $event)"
        />
      </div>
      <select
        :value="current?.value"
        v-controlled
        v-disabled="props.disabled || props.readonly || unitList.length < 2"
        :aria-label="t.unit(props.label)"
        class="shrink-0 cursor-pointer rounded-md border border-stroke-default bg-surface-primary pl-2 pr-7 text-content-primary shadow-sm focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:bg-surface-tertiary aria-disabled:bg-surface-tertiary disabled:text-content-disabled aria-disabled:text-content-disabled"
        :class="selectSize"
        data-unit-select
        @change="onUnit(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="u in unitList" :key="u.value" :value="u.value">{{ u.label ?? u.value }}</option>
      </select>
    </div>
    <p v-if="conversion" class="text-xs tabular-nums text-content-tertiary" data-unit-conversion>{{ conversion }}</p>
    <p v-if="props.errorText" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { vDisabled } from '../shared/disabled'
import { resolveSize, useConfig, useLocale } from '../shared/config'
import { baseUnitOf, fromBaseUnit, resolveUnits, toBaseUnit, type UnitDef, type UnitPresetName } from '../shared/units'
import type { ComponentSize } from '../shared/types/ui.types'
import { vControlled } from '../shared/controlled'
import { useGiveBack } from '../shared/useOwnValue'

/**
 * ChptUnitInput（CHPT 主題） - 數值＋單位
 *
 * 重量、長度、溫度、壓力這類有多種單位的數值：右邊選單位，切換時數字自動換算。
 * v-model 一律存「基準單位」的值（g、mm、°C、kPa…），畫面用哪個單位都不影響存的值，
 * 所以來回切換單位不會累積誤差。v-model:unit 是目前顯示的單位（可存到使用者偏好）。
 *
 * - units：內建組 'mass' | 'length' | 'temperature' | 'pressure' | 'volume' | 'time'，或自訂 UnitDef[]
 * - min / max 用基準單位寫，換算成顯示單位後交給輸入框限制
 * - showBase：顯示單位不是基準單位時，下方顯示基準單位的值（「= 1500 g」）
 * - 沒有指定 precision 時顯示最多 4 位小數（只影響顯示；沒有改數字時不會改到存的值）
 * - 放進 ChptFormItem：數字輸入框沿用 FormItem 的標籤與錯誤狀態；單位選單有自己的名稱
 */

interface ChptUnitInputProps {
  /** 基準單位的值（v-model）；空白是 null */
  modelValue?: number | null
  /** 目前顯示的單位（v-model:unit）；不給時用 defaultUnit 或第一個 */
  unit?: string
  /** 非受控時一開始的顯示單位 */
  defaultUnit?: string
  /** 單位組 */
  units?: readonly UnitDef[] | UnitPresetName
  /** 基準單位的上下限 */
  min?: number
  max?: number
  /** 顯示單位的增減量 */
  step?: number
  /** 顯示單位的小數位數（UnitDef.precision 優先） */
  precision?: number
  /** 顯示基準單位的換算結果 */
  showBase?: boolean
  label?: string
  placeholder?: string
  size?: ComponentSize
  controls?: boolean
  disabled?: boolean
  readonly?: boolean
  fullWidth?: boolean
  errorText?: string
}

const props = withDefaults(defineProps<ChptUnitInputProps>(), {
  modelValue: null,
  unit: undefined,
  defaultUnit: undefined,
  units: 'mass',
  min: -Infinity,
  max: Infinity,
  step: 1,
  precision: undefined,
  showBase: false,
  label: '',
  placeholder: '',
  size: undefined,
  controls: false,
  disabled: false,
  readonly: false,
  fullWidth: false,
  errorText: '',
})

const emit = defineEmits<{
  /** 基準單位的值 */
  (e: 'update:modelValue', value: number | null): void
  (e: 'update:unit', unit: string): void
  /** 值確定改變時（基準單位） */
  (e: 'change', value: number | null, oldValue: number | null): void
  (e: 'blur', event: FocusEvent): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.unitInput)
const labelId = `${useId()}-label`

const unitList = computed(() => resolveUnits(props.units))
const base = computed(() => baseUnitOf(unitList.value))

// 非受控時也能用
const innerUnit = ref(props.unit ?? props.defaultUnit ?? base.value?.value ?? '')
function followUnit(): void {
  if (props.unit !== undefined) innerUnit.value = props.unit
}
watch(() => props.unit, followUnit)
const giveBackUnit = useGiveBack(followUnit, 'unit')
const current = computed<UnitDef | undefined>(() => unitList.value.find((u) => u.value === innerUnit.value) ?? unitList.value[0])

const innerValue = ref<number | null>(props.modelValue ?? null)
function follow(): void {
  innerValue.value = props.modelValue ?? null
}
watch(() => props.modelValue, follow)
const giveBack = useGiveBack(follow)

/** 沒有指定小數位數時最多顯示幾位（換算常有很長的小數；存的基準值不受影響） */
const AUTO_DECIMALS = 4
function show(base: number | null, unit: UnitDef | undefined): number | null {
  if (base === null || !unit || !Number.isFinite(base)) return null
  const v = fromBaseUnit(base, unit)
  return (unit.precision ?? props.precision) === undefined ? Number(v.toFixed(AUTO_DECIMALS)) : v
}
const displayValue = computed(() => show(innerValue.value, current.value))
const displayMin = computed(() => (Number.isFinite(props.min) && current.value ? fromBaseUnit(props.min, current.value) : -Infinity))
const displayMax = computed(() => (Number.isFinite(props.max) && current.value ? fromBaseUnit(props.max, current.value) : Infinity))

function onValue(v: number | null): void {
  const next = v === null || !current.value ? null : toBaseUnit(v, current.value)
  if (next === innerValue.value) return
  innerValue.value = next
  emit('update:modelValue', next)
  giveBack()
}
function onChange(v: number | null, old: number | null): void {
  const u = current.value
  if (!u) return
  emit('change', v === null ? null : toBaseUnit(v, u), old === null ? null : toBaseUnit(old, u))
}
function onUnit(value: string): void {
  if (value === innerUnit.value) return
  innerUnit.value = value
  emit('update:unit', value)
  giveBackUnit()
}

const conversion = computed(() => {
  const b = base.value
  if (!props.showBase || !b || !current.value || current.value.value === b.value || innerValue.value === null) return ''
  return t.value.base(`${innerValue.value} ${b.label ?? b.value}`)
})

const config = useConfig()
const selectSize = computed(() => {
  const map: Record<ComponentSize, string> = {
    xs: 'h-control-xs text-xs',
    sm: 'h-control-sm text-sm',
    md: 'h-control-md text-base',
    lg: 'h-control-lg text-lg',
    xl: 'h-control-xl text-xl',
  }
  return map[resolveSize(props.size, config, 'sm')]
})

const numberInput = useTemplateRef<InstanceType<typeof ChptInputNumber>>('numberInput')
function focus(): void {
  numberInput.value?.focus()
}
defineExpose({ focus })
</script>
