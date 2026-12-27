<template>
  <span
    v-if="props.readonly"
    role="img"
    :aria-label="readonlyLabel"
    class="inline-flex items-center gap-0.5"
  >
    <template v-for="n in props.count" :key="n">
      <span v-if="isPartial(n, model)" class="relative inline-flex" data-rate-partial>
        <ChptIcon :size="iconSize" :fill="0" weight="400" color="current" class="text-stroke-dark">{{ props.icon }}</ChptIcon>
        <span class="absolute inset-y-0 left-0 overflow-hidden" :style="{ width: `${fracOf(n, model) * 100}%` }">
          <ChptIcon :size="iconSize" :fill="1" weight="400" color="current" :class="filledClass">{{ props.icon }}</ChptIcon>
        </span>
      </span>
      <ChptIcon
        v-else
        :size="iconSize"
        :fill="fillOf(n, model)"
        weight="400"
        color="current"
        :class="fillOf(n, model) ? filledClass : 'text-stroke-dark'"
      >{{ props.icon }}</ChptIcon>
    </template>
    <span v-if="props.showText && currentText" class="ml-1.5 text-sm text-content-secondary" aria-hidden="true">{{ currentText }}</span>
  </span>

  <!-- 半顆星：用 slider（一個停駐點、方向鍵每次 0.5），比 2×count 個單選鈕好操作也好報讀 -->
  <span v-else-if="props.allowHalf" class="inline-flex items-center gap-1.5">
    <span
      :id="id"
      ref="group"
      role="slider"
      :tabindex="props.disabled ? -1 : 0"
      aria-valuemin="0"
      :aria-valuemax="props.count"
      :aria-valuenow="model"
      :aria-valuetext="valueText(model)"
      :aria-label="labelledBy ? undefined : ariaLabelText"
      :aria-labelledby="labelledBy"
      :aria-disabled="props.disabled || undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedBy"
      :aria-required="required || undefined"
      class="inline-flex items-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
      :class="props.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'"
      data-rate-slider
      @mouseleave="hover = 0"
      @keydown="onSliderKeydown"
    >
      <span
        v-for="n in props.count"
        :key="n"
        class="inline-flex p-0.5"
        :data-rate-star="n"
        @mousemove="!props.disabled && (hover = pointValue(n, $event))"
        @click="choose(pointValue(n, $event))"
      >
        <span v-if="isPartial(n, shown)" class="relative inline-flex">
          <ChptIcon :size="iconSize" :fill="0" weight="400" color="current" class="text-stroke-dark">{{ props.icon }}</ChptIcon>
          <span class="absolute inset-y-0 left-0 overflow-hidden" :style="{ width: `${fracOf(n, shown) * 100}%` }">
            <ChptIcon :size="iconSize" :fill="1" weight="400" color="current" :class="filledClass">{{ props.icon }}</ChptIcon>
          </span>
        </span>
        <ChptIcon v-else :size="iconSize" :fill="fillOf(n, shown)" weight="400" color="current" :class="fillOf(n, shown) ? filledClass : 'text-stroke-dark'">{{ props.icon }}</ChptIcon>
      </span>
    </span>
    <span v-if="props.showText && shownText" class="min-w-[3em] text-sm text-content-secondary" aria-hidden="true">{{ shownText }}</span>
  </span>

  <span v-else class="inline-flex items-center gap-1.5">
    <span
      :id="id"
      ref="group"
      role="radiogroup"
      :aria-label="labelledBy ? undefined : ariaLabelText"
      :aria-labelledby="labelledBy"
      :aria-disabled="props.disabled || undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedBy"
      :aria-required="required || undefined"
      class="inline-flex items-center"
      @mouseleave="hover = 0"
      @keydown="onKeydown"
    >
      <span
        v-for="n in props.count"
        :key="n"
        role="radio"
        :aria-checked="model === n"
        :aria-label="labelOf(n)"
        :tabindex="props.disabled ? -1 : n === tabStop ? 0 : -1"
        class="inline-flex rounded p-0.5 transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="props.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:scale-110'"
        @click="choose(n)"
        @mouseenter="!props.disabled && (hover = n)"
      >
        <ChptIcon
          :size="iconSize"
          :fill="fillOf(n, shown)"
          weight="400"
          color="current"
          :class="fillOf(n, shown) ? filledClass : 'text-stroke-dark'"
        >{{ props.icon }}</ChptIcon>
      </span>
    </span>
    <span v-if="props.showText && shownText" class="min-w-[3em] text-sm text-content-secondary" aria-hidden="true">{{ shownText }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useFormField } from '../shared/formContext'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptRate（CHPT 主題） - 評分
 *
 * 1 ~ count 顆星，v-model 是整數（0 = 未評分）。
 *
 * 無障礙：可以操作時是 WAI-ARIA radiogroup ——
 *   - 整組只有一個 Tab 停駐點；← → ↑ ↓ 直接改分數（跟原生單選鈕一樣），Home / End 到 1 / 最高
 *   - 每顆星的名稱是 texts 裡的文字（「很差」…「很好」），沒給時是「3 星」
 *   - allowClear：再點一次目前的分數會清成 0（鍵盤按 Delete / Backspace）
 * 唯讀時改成 role="img"，一次唸出「評分 4 / 5」—— 不需要 5 個不能操作的單選鈕。

 */

interface ChptRateProps {
  /** v-model：分數（0 = 未評分） */
  modelValue?: number
  /** 星星數 */
  count?: number
  /** Material Symbols 圖示名稱 */
  icon?: string
  /** 各分數的文字（長度 = count）；作為每顆星的名稱，showText 時也顯示在旁邊 */
  texts?: string[]
  showText?: boolean
  /** 再點一次目前的分數可清除 */
  allowClear?: boolean
  readonly?: boolean
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** 填滿時的顏色 */
  color?: 'warning' | 'danger' | 'accent'
  /** 無障礙名稱（放在有標籤的 ChptFormItem 裡時自動用標籤） */
  ariaLabel?: string
  /**
   * 半顆星：可以評 0.5 為單位（點星星左半邊 = 半顆，方向鍵每次 0.5）；唯讀時平均分四捨五入到 0.5 顯示。
   * 可操作時改用 role="slider"
   */
  allowHalf?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptRateProps>(), {
  modelValue: 0,
  count: 5,
  icon: 'star',
  texts: () => [],
  showText: false,
  allowClear: true,
  readonly: false,
  disabled: false,
  size: 'md',
  color: 'warning',
  ariaLabel: undefined,
  allowHalf: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'change', value: number): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<number>(() => props.modelValue, (v) => emit('update:modelValue', v))

const { id, invalid, describedBy, required, labelledBy } = useFormField(() => undefined)
const group = useTemplateRef<HTMLElement>('group')

const hover = ref(0)
const shown = computed(() => hover.value || model.value)

const iconSize = computed(() => ({ sm: 16, md: 20, lg: 28 })[props.size])
/**
 * 星星刻意鎖定黃色色階（帶數字 = 不隨主題變）：warning-solid 是給白字當底的深琥珀色，
 * 畫成星星會像咖啡色。分數靠「實心 vs 空心」的形狀區分，不只靠顏色；
 * 空心星用 stroke-dark，在淺深兩個主題對背景都有 3:1 以上（WCAG 1.4.11）。
 * danger / accent 給愛心、讚這類圖示。
 */
const filledClass = computed(() => ({ warning: 'text-warning-500', danger: 'text-danger-500', accent: 'text-accent-solid' })[props.color])

/** 顯示用的分數：半顆星時四捨五入到 0.5，否則到整數 */
const snap = (value: number) => (props.allowHalf ? Math.round(value * 2) / 2 : Math.round(value))
/** 第 n 顆填滿多少（0–1） */
const fracOf = (n: number, value: number) => Math.min(1, Math.max(0, snap(value) - (n - 1)))
const fillOf = (n: number, value: number) => (fracOf(n, value) >= 1 ? 1 : 0)
const isPartial = (n: number, value: number) => {
  const f = fracOf(n, value)
  return f > 0 && f < 1
}
const ariaLabelText = computed(() => props.ariaLabel ?? t.value.rate.label)
/** 分數的文字：texts 以「無條件進位」的那顆為準（2.5 → 第 3 顆的文字） */
const textOf = (value: number) => props.texts[Math.ceil(value) - 1] || ''
const labelOf = (n: number) => textOf(n) || t.value.rate.star(n)
/** slider 的 aria-valuetext：「3.5 星」，有 texts 時加上文字 */
const valueText = (value: number) => [t.value.rate.star(value), value ? textOf(value) : ''].filter(Boolean).join(' ')

const currentText = computed(() => (model.value ? (props.allowHalf ? textOf(model.value) || t.value.rate.star(snap(model.value)) : labelOf(model.value)) : ''))
const shownText = computed(() => (shown.value ? (props.allowHalf ? textOf(shown.value) || t.value.rate.star(shown.value) : labelOf(shown.value)) : ''))
const readonlyLabel = computed(() => {
  const value = props.allowHalf ? snap(model.value) : model.value
  const base = `${ariaLabelText.value} ${value} / ${props.count}`
  const text = props.allowHalf ? textOf(value) : props.texts[model.value - 1]
  return text ? `${base}（${text}）` : base
})

/** 可 Tab 的那一顆：目前分數；未評分時是第一顆 */
const tabStop = computed(() => (model.value >= 1 && model.value <= props.count ? model.value : 1))

function set(value: number): void {
  const step = props.allowHalf ? Math.round(value * 2) / 2 : Math.round(value)
  const next = Math.min(props.count, Math.max(0, step))
  if (next === model.value) return
  model.value = next
  emit('change', next)
}

function choose(n: number): void {
  if (props.disabled) return
  set(props.allowClear && n === model.value ? 0 : n)
  hover.value = 0
}

/** 滑鼠在第 n 顆的左半邊 = n - 0.5 */
function pointValue(n: number, event: MouseEvent): number {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  return rect.width > 0 && event.clientX - rect.left < rect.width / 2 ? n - 0.5 : n
}

function onSliderKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  if (props.disabled) return
  const current = model.value
  let next: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowUp':
      next = current + 0.5
      break
    case 'ArrowLeft':
    case 'ArrowDown':
      next = Math.max(0.5, current - 0.5)
      break
    case 'PageUp':
      next = current + 1
      break
    case 'PageDown':
      next = Math.max(0.5, current - 1)
      break
    case 'Home':
      next = 0.5
      break
    case 'End':
      next = props.count
      break
    case 'Delete':
    case 'Backspace':
      if (!props.allowClear) return
      next = 0
      break
    default:
      return
  }
  event.preventDefault()
  set(next)
}

async function focusStar(n: number): Promise<void> {
  await nextTick()
  const stars = group.value?.querySelectorAll<HTMLElement>('[role="radio"]')
  stars?.[n - 1]?.focus()
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  if (props.disabled) return
  const current = model.value
  let next: number | null = null
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowUp':
      next = Math.min(props.count, current + 1)
      break
    case 'ArrowLeft':
    case 'ArrowDown':
      next = Math.max(1, current - 1)
      break
    case 'Home':
      next = 1
      break
    case 'End':
      next = props.count
      break
    case ' ':
    case 'Enter': {
      // 未評分時第一顆雖然是停駐點但沒被選 —— Space 選它（與原生單選鈕相同）
      event.preventDefault()
      const target = (event.target as HTMLElement).closest('[role="radio"]')
      const stars = Array.from(group.value?.querySelectorAll('[role="radio"]') ?? [])
      const n = stars.indexOf(target as Element) + 1
      if (n > 0 && n !== current) set(n)
      return
    }
    case 'Delete':
    case 'Backspace':
      if (props.allowClear) {
        event.preventDefault()
        set(0)
        focusStar(1)
      }
      return
    default:
      return
  }
  event.preventDefault()
  set(next)
  focusStar(next)
}
</script>
