<template>
  <div>
  <!-- 單一根節點（註解放在裡面）：使用端加的 class / style 才掛得上（原本群組與錯誤訊息並列，屬性被丟掉） -->
  <div
    class="flex gap-4"
    :class="directionClass"
    role="radiogroup"
    :aria-label="props.ariaLabel || undefined"
    :aria-invalid="props.errors?.length ? 'true' : undefined"
    :aria-describedby="props.errors?.length ? errorId : undefined"
  >
    <label
      v-for="item in props.items"
      :key="String(item.value)"
      class="flex items-center gap-2 cursor-pointer"
      :class="getLabelClasses(item)"
    >
      <div
        class="relative flex shrink-0 items-center justify-center rounded-full border-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-stroke-focus has-[:focus-visible]:ring-offset-1"
        :class="[
          sizeClass,
          isChecked(item) ? borderColorClass : 'border-stroke-default',
          item.disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        ]"
      >
        <input
          type="radio"
          :name="groupName"
          :value="item.value"
          :checked="isChecked(item)"
          v-controlled
          v-disabled="item.disabled"
          class="absolute opacity-0 w-0 h-0"
          :aria-label="item.label"
          @change="choose(item)"
        />
        <span
          v-if="isChecked(item)"
          class="rounded-full pointer-events-none"
          :class="[dotColorClass, dotSizeClass]"
        ></span>
      </div>

      <span
        v-if="props.isLabelShow"
        :class="['select-none', props.labelSize, item.disabled ? 'text-content-disabled' : props.labelColor]"
      >
        {{ item.label }}
      </span>
    </label>
  </div>

  <!-- 錯誤：以 aria-describedby 關聯到群組；用主題的 danger（原本固定的 danger-400 深色模式不翻轉） -->
  <div v-if="props.errors?.length" :id="errorId" class="flex items-center ml-2 mt-1">
    <ChptIcon class="mr-1" :size="20" weight="300" grade="-25" color="danger">info</ChptIcon>
    <p class="text-danger text-sm">{{ props.errors[0] }}</p>
  </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import type { ColorVariant, Direction } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { vControlled } from '../shared/controlled'

/**
 * ChptRadio（CHPT 主題） - 單選群組元件
 *
 * 特性：
 * - v-model 支援
 * - 物件選項（label / value / disabled）
 * - 完整 Props / Emits 型別
 * - 同時支援 String | Number | Boolean 值
 * - role="radiogroup"（ariaLabel 給群組名稱）；原生 radio 同名，← → ↑ ↓ 切換由瀏覽器處理
 * - 鍵盤焦點畫在外圈（輸入框本身透明）；錯誤訊息以 aria-describedby 關聯
 */

export interface ChptRadioItem {
  label: string
  value: string | number | boolean
  disabled?: boolean
}

export interface ChptRadioProps {
  /** v-model 值 */
  modelValue?: string | number | boolean
  /** 選項清單 */
  items?: ChptRadioItem[]
  /** radio group name */
  name?: string
  /** 尺寸（3~6 代表 px） */
  size?: '3' | '4' | '5' | '6'
  /** 顏色語意 */
  color?: ColorVariant
  /** 錯誤陣列 */
  errors?: string[]
  /** 是否顯示 label */
  isLabelShow?: boolean
  /** label 尺寸 class */
  labelSize?: string
  /** label 顏色 class */
  labelColor?: string
  /** 方向 */
  direction?: Direction
  /** 群組的無障礙名稱 */
  ariaLabel?: string
}

const props = withDefaults(defineProps<ChptRadioProps>(), {
  // 未選取時以 undefined 表示（modelValue 的型別不含 null）
  modelValue: undefined,
  items: () => [],
  name: undefined,
  size: '4',
  color: 'primary',
  errors: () => [],
  isLabelShow: true,
  labelSize: 'text-sm',
  labelColor: 'text-content-primary',
  direction: 'row',
  ariaLabel: '',
})

/**
 * 沒給 name 時自動產生群組名稱（同一組 radio 共用）。
 * 原本是 Math.random()：SSR 時伺服器與用戶端算出不同的值，造成 hydration 不一致；useId() 兩邊一致。
 */
const autoName = `chpt-radio-${useId()}`
const groupName = computed(() => props.name ?? autoName)
const errorId = `${autoName}-error`

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | boolean | null): void
  /** 使用者選了某個選項（程式改 v-model 不會觸發） */
  (e: 'change', value: string | number | boolean, item: ChptRadioItem): void
}>()
useKeepFocus()

/** 目前選的；沒綁 v-model 時自己記著 */
const model = useOwnValue<string | number | boolean | undefined, string | number | boolean>(() => props.modelValue, (v) => emit('update:modelValue', v))

const isChecked = (item: ChptRadioItem): boolean => model.value === item.value

function choose(item: ChptRadioItem): void {
  model.value = item.value
  emit('change', item.value, item)
}

/** 外圈尺寸 class */
const sizeClass = computed(() => {
  const map: Record<string, string> = {
    '3': 'w-3 h-3',
    '4': 'w-4 h-4',
    '5': 'w-5 h-5',
    '6': 'w-6 h-6',
  }
  return map[props.size] ?? 'w-4 h-4'
})

/** 內圈圓點尺寸 class */
const dotSizeClass = computed(() => {
  const map: Record<string, string> = {
    '3': 'w-1 h-1',
    '4': 'w-1.5 h-1.5',
    '5': 'w-2 h-2',
    '6': 'w-2.5 h-2.5',
  }
  return map[props.size] ?? 'w-1.5 h-1.5'
})

/** 顏色對應 class */
const colorMap: Record<ColorVariant, { border: string; dot: string }> = {
  primary: { border: 'border-stroke-focus', dot: 'bg-accent-solid' },
  secondary: { border: 'border-secondary-500', dot: 'bg-secondary-500' },
  success: { border: 'border-success', dot: 'bg-success-solid' },
  danger: { border: 'border-danger', dot: 'bg-danger-solid' },
  warning: { border: 'border-warning', dot: 'bg-warning-solid' },
  info: { border: 'border-info-500', dot: 'bg-info-solid' },
  dark: { border: 'border-neutral-800', dot: 'bg-neutral-800' },
  light: { border: 'border-stroke-default', dot: 'bg-neutral-300' },
}

const borderColorClass = computed(() => colorMap[props.color]?.border ?? colorMap.primary.border)
const dotColorClass = computed(() => colorMap[props.color]?.dot ?? colorMap.primary.dot)

/** label 樣式 */
function getLabelClasses(item: ChptRadioItem): Record<string, boolean> {
  const disabled = Boolean(item.disabled)
  return {
    'hover:opacity-80': !disabled,
    'opacity-50 cursor-not-allowed': disabled,
  }
}

/** 方向 class */
const directionClass = computed(() =>
  props.direction === 'row' ? 'flex-row items-center' : 'flex-col'
)
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
