<template>
  <div
    ref="root"
    role="radiogroup"
    :aria-label="props.ariaLabel || undefined"
    class="inline-flex max-w-full shrink-0 flex-wrap items-stretch gap-0.5 pointer-coarse:gap-y-1 p-0.5 rounded-lg bg-surface-tertiary"
    :class="[props.block ? 'flex w-full' : '', props.disabled ? 'opacity-60' : '']"
    @keydown="onKeydown"
  >
    <button
      v-for="(option, index) in normalized"
      :key="String(option.value)"
      type="button"
      role="radio"
      :aria-checked="option.value === model"
      :tabindex="index === focusIndex ? 0 : -1"
      v-disabled="props.disabled || option.disabled"
      class="inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
      :class="[
        sizeClass,
        props.block ? 'flex-1' : '',
        option.value === model
          ? 'bg-surface-primary text-content-primary shadow-sm'
          : 'text-content-secondary hover:text-content-primary disabled:hover:text-content-secondary aria-disabled:hover:text-content-secondary',
        option.disabled ? 'opacity-50' : '',
      ]"
      @click="select(index)"
      @focus="activeIndex = index"
    >
      <ChptIcon v-if="option.icon" :size="iconSize" color="current">{{ option.icon }}</ChptIcon>
      <span v-if="option.label">{{ option.label }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useActiveItem } from '../shared/useActiveItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptSegmented（CHPT 主題） - 分段控制器
 *
 * 用途：在 2~5 個互斥選項之間切換「檢視方式」—— 日 / 週 / 月、清單 / 卡片、
 * 良率 / 不良數。選項少、而且想讓所有選項一直看得到時，比下拉選單直覺。
 * 要切換的是「頁面內容區塊」時請用 ChptTabs。
 *
 * 鍵盤行為照 WAI-ARIA 的 radiogroup：整組只佔一個 Tab 停駐點，
 * ← → ↑ ↓ 在選項間移動並直接選取，Home / End 跳到頭尾；停用的選項會被略過。
 */

type SegmentValue = string | number

export interface SegmentOption {
  label?: string
  value: SegmentValue
  /** Material Symbols 圖示名稱 */
  icon?: string
  disabled?: boolean
}

interface ChptSegmentedProps {
  /** v-model：目前選取的值 */
  modelValue?: SegmentValue
  /** 選項；字串陣列時 label 與 value 相同 */
  options: (SegmentOption | SegmentValue)[]
  /** 尺寸（高度與按鈕同一套 control token） */
  size?: 'xs' | 'sm' | 'md' | 'lg'
  /** 撐滿容器寬度，選項平均分配 */
  block?: boolean
  /** 整組禁用 */
  disabled?: boolean
  /** 給螢幕閱讀器的群組名稱（畫面上沒有標籤時務必提供） */
  ariaLabel?: string
}

const props = withDefaults(defineProps<ChptSegmentedProps>(), {
  modelValue: undefined,
  size: 'sm',
  block: false,
  disabled: false,
  ariaLabel: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: SegmentValue): void
  (e: 'change', value: SegmentValue): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<SegmentValue | undefined, SegmentValue>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()

const root = useTemplateRef<HTMLElement>('root')

const normalized = computed<SegmentOption[]>(() =>
  props.options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o }))
)

/**
 * 可以 Tab 進來的那一個選項：目前選取的；沒有選取時是第一個可用的
 * （radiogroup 的規則：整組只有一個 tabindex=0）
 */
const focusIndex = computed(() => {
  const selected = normalized.value.findIndex((o) => o.value === model.value && !o.disabled)
  if (selected !== -1) return selected
  return Math.max(0, normalized.value.findIndex((o) => !o.disabled))
})

/**
 * 按鈕高度扣掉外框的 2px 內距（p-0.5 × 2 = 4px），整組外高才會等於同尺寸的按鈕：
 * 整組放在工具列上時與旁邊的 ChptButton 對齊。按得到的範圍則是同尺寸按鈕的完整高度（touch-target-y）。
 */
const sizeClass = computed(() => {
  const map: Record<string, string> = {
    xs: 'touch-target-y h-5 px-2 text-xs',
    sm: 'touch-target-y-sm h-7 px-3 text-sm',
    md: 'touch-target-y-md h-9 px-4 text-base',
    lg: 'touch-target-y-lg h-11 px-5 text-lg',
  }
  return map[props.size] ?? map.sm
})

const iconSize = computed(() => ({ xs: 14, sm: 16, md: 18, lg: 20 })[props.size] ?? 16)

/** 照畫面上的順序：選項中途增減時，v-for 收集的 ref 順序不一定一樣 */
const buttons = () => [...(root.value?.querySelectorAll<HTMLElement>(':scope > [role="radio"]') ?? [])]
/** 焦點停在哪一個：選項更新後它不見了，方向鍵從原本的位置接著走 */
const active = useActiveItem(() => normalized.value, {
  keyOf: (o) => o.value,
  skip: (o) => o.disabled,
  back: { box: () => root.value, focus: (i) => buttons()[i]?.focus() },
})
const activeIndex = active.index

function select(index: number): void {
  const option = normalized.value[index]
  if (!option || props.disabled || option.disabled) return
  activeIndex.value = index
  if (option.value !== model.value) {
    model.value = option.value
    emit('change', option.value)
  }
  nextTick(() => buttons()[activeIndex.value]?.focus())
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  let target: number
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      target = active.next(1)
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      target = active.next(-1)
      break
    case 'Home':
      target = active.first()
      break
    case 'End':
      target = active.first(-1)
      break
    default:
      return
  }
  event.preventDefault()
  select(target)
}
</script>
