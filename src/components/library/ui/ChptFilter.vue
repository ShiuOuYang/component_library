<template>
  <!-- select：單選下拉 -->
  <div v-if="type === 'select'" class="flex items-center gap-2">
    <label v-if="label" :for="id" class="text-sm text-content-secondary whitespace-nowrap" :class="labelClass">{{ label }}</label>
    <select
      :id="id"
      :aria-label="label ? undefined : (placeholderText || t.filter.label)"
      :value="modelValue"
      @change="handleSelectChange"
      v-disabled="disabled"
      class="border-stroke-default rounded-md shadow-sm focus:border-stroke-focus focus:ring-stroke-focus"
      :class="[sizeClass, fullWidth ? 'w-full' : '', selectClass]"
    >
      <option v-if="showAllOption" :value="allValue">{{ placeholderText }}</option>
      <option v-for="option in options" :key="getOptionValue(option)" :value="getOptionValue(option)">
        <slot :option="option">{{ getOptionLabel(option) }}</slot>
      </option>
    </select>
  </div>

  <!-- dropdown：多選下拉 -->
  <div v-else-if="type === 'dropdown'" class="relative" ref="rootRef">
    <!--
      ⚠️ 這顆觸發鈕原本寫死 px-3 py-1.5，完全沒套用 sizeClass ——
         也就是 <ChptFilter type="dropdown" size="md" /> 的 size 是無效的，
         不管給什麼都固定 28px。改為與 select 一樣吃 sizeClass。
    -->
    <button
      type="button"
      @click="isOpen = !isOpen"
      class="w-full text-left bg-surface-primary border border-stroke-default rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-stroke-focus focus:border-stroke-focus hover:border-stroke-medium transition-colors"
      :class="sizeClass"
    >
      <div class="flex h-full items-center justify-between">
        <span class="text-content-primary truncate">{{ displayText }}</span>
        <span class="text-content-tertiary" aria-hidden="true">▼</span>
      </div>
    </button>
    <div v-show="isOpen" class="absolute z-50 w-full mt-1 bg-surface-primary border border-stroke-default rounded-md shadow-lg max-h-32 overflow-auto">
      <div class="px-2 py-1 border-b border-stroke-light">
        <label class="flex items-center pointer-coarse:py-1 hover:bg-surface-secondary cursor-pointer">
          <input type="checkbox" :checked="isAllSelected" :indeterminate="isIndeterminate" @change="toggleAll" class="rounded border-stroke-default text-accent focus:ring-stroke-focus">
          <span class="ml-2 text-xs font-medium text-content-primary">{{ t.common.all }}</span>
        </label>
      </div>
      <div class="py-1">
        <label v-for="option in options" :key="getOptionValue(option)" class="flex items-center px-2 py-1 pointer-coarse:py-2 hover:bg-surface-secondary cursor-pointer">
          <input type="checkbox" :checked="arrayValue.includes(getOptionValue(option))" @change="toggleOption(getOptionValue(option))" class="rounded border-stroke-default text-accent focus:ring-stroke-focus">
          <span class="ml-2 text-xs text-content-primary">{{ getOptionLabel(option) }}</span>
        </label>
      </div>
    </div>
  </div>

  <!-- tag：帶搜尋的緊湊多選 -->
  <div v-else class="w-full bg-surface-primary rounded-lg border border-stroke-light shadow-sm">
    <div class="px-2 py-1 border-b border-stroke-light">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-medium text-content-primary" :class="labelClass">{{ label || t.filter.label }}</h3>
        <div class="flex items-center gap-1">
          <span v-if="arrayValue.length > 0" class="px-1 py-0.5 bg-accent-subtle text-accent-on-subtle text-[10px] rounded">{{ arrayValue.length }}</span>
          <!--
            ⚠️ 原本是 w-4 h-4（16×16），低於 WCAG 2.5.8 的 24×24 最小點擊目標，
               實際用滑鼠也很難點中。改成 control-xs 的正方形（24×24）。
               字體從 text-[9px] 提到 text-xs，9px 的 × 在一般螢幕上幾乎看不見。
          -->
          <button type="button" v-if="showClearAll && arrayValue.length > 0" :aria-label="t.filter.clearAll" @click="clearAll" class="inline-flex items-center justify-center h-control-xs min-w-control-xs text-xs text-danger hover:bg-danger-subtle rounded leading-none">×</button>
        </div>
      </div>
    </div>
    <div class="px-2 py-1 border-b border-stroke-light">
      <input v-live v-model="searchText" type="text" v-bind="AS_TYPED" :placeholder="placeholderText" class="block w-full px-2 py-1 text-xs border border-stroke-default rounded bg-surface-primary focus:outline-none focus:ring-1 focus:ring-stroke-focus focus:border-stroke-focus">
    </div>
    <div class="px-2 py-1">
      <div class="space-y-0.5 max-h-60 overflow-y-auto">
        <!-- 選項是可切換的按鈕（原本是 div，鍵盤到不了） -->
        <button
          v-for="option in filteredOptions"
          :key="getOptionValue(option)"
          type="button"
          :aria-pressed="arrayValue.includes(getOptionValue(option))"
          @click="toggleOption(getOptionValue(option))"
          class="flex w-full items-center px-1 py-0.5 pointer-coarse:py-1.5 border border-stroke-light rounded text-left text-xs cursor-pointer hover:border-accent-subtle-border focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="arrayValue.includes(getOptionValue(option)) ? 'border-stroke-focus bg-accent-subtle text-accent-on-subtle' : 'hover:bg-surface-secondary text-content-primary'"
        >
          <span class="w-2 h-2 rounded border mr-1 flex-shrink-0" :class="arrayValue.includes(getOptionValue(option)) ? 'bg-accent-solid border-stroke-focus' : 'border-stroke-default'" aria-hidden="true"></span>
          <span class="truncate">{{ getOptionLabel(option) }}</span>
        </button>
        <div v-if="filteredOptions.length === 0" class="text-center py-1"><p class="text-xs text-content-tertiary">{{ t.filter.noOptions }}</p></div>
      </div>
      <div v-if="filteredOptions.length > 0" class="flex justify-between items-center mt-1 pt-1 border-t border-stroke-light">
        <span class="text-xs text-content-tertiary">{{ filteredOptions.length }}</span>
        <div class="flex gap-1">
          <button type="button" @click="selectAll" class="inline-flex items-center h-control-xs px-2 text-xs text-accent-on-subtle bg-accent-subtle rounded hover:bg-accent-subtle-hover">{{ t.common.selectAll }}</button>
          <button type="button" @click="unselectAll" class="inline-flex items-center h-control-xs px-2 text-xs text-content-secondary bg-surface-secondary rounded hover:bg-surface-tertiary">{{ t.filter.clear }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, useId } from 'vue'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, vLive } from '../shared/typing'
import type { ComponentSize } from '../shared/types/ui.types'
import type { Recordable, SelectOption } from '../shared/types/ui.types'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptFilter（CHPT 主題） - 過濾選擇元件
 *
 * 整合原 FilterSelect / FilterDropdown / TagFilterDropdown，以 type 切換：
 * - type="select"：單選下拉（原始 select）
 * - type="dropdown"：多選下拉（checkbox 面板 + 全選）
 * - type="tag"：帶搜尋的緊湊多選標籤面板
 *
 * 注意：modelValue 型別因 type 而異
 * - select → String | Number
 * - dropdown / tag → Array
 */

type ChptFilterType = 'select' | 'dropdown' | 'tag'

type ChptFilterValue = SelectOption['value'] | SelectOption['value'][]

interface ChptFilterProps {
  /** 過濾型態 */
  type?: ChptFilterType
  /** v-model 值 */
  modelValue?: ChptFilterValue
  /** 標籤 */
  label?: string
  /** 選項（primitive 或 { label, value }） */
  options?: SelectOption[] | Array<string | number>
  /** 佔位符 / 全部文字 */
  placeholder?: string
  /** all 選項的值（select 用） */
  allValue?: string | number
  /** 是否顯示 all 選項 */
  showAllOption?: boolean
  /** 是否禁用 */
  disabled?: boolean
  /** 尺寸（select） */
  size?: ComponentSize | 'xs' | 'sm' | 'md' | 'lg'
  /** 是否全寬 */
  fullWidth?: boolean
  /** select 模式：物件的 value/label 鍵 */
  valueKey?: string
  labelKey?: string
  /** 附加在下拉框上的 class（select 用） */
  selectClass?: string
  /** 附加在標籤上的 class（select、tag 用） */
  labelClass?: string
  /**
   * tag 模式：是否顯示「清空」按鈕。
   * 對應 legacy TagFilterDropdown 的 isUnselectAll（該元件預設不顯示）。
   */
  showClearAll?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptFilterProps>(), {
  type: 'select',
  modelValue: undefined,
  showClearAll: true,
  label: '',
  options: () => [],
  placeholder: undefined,
  allValue: '',
  showAllOption: true,
  disabled: false,
  size: 'sm',
  fullWidth: false,
  valueKey: undefined,
  labelKey: undefined,
  selectClass: '',
  labelClass: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ChptFilterValue): void
}>()
useKeepFocus()

/**
 * 元件內部使用的 id。
 * 原本是 computed(() => `…${Math.random()}`)：computed 沒有反應式相依所以值其實穩定，
 * 但 SSR 時伺服器與用戶端會算出不同的值，造成 hydration 不一致。
 * useId()（Vue 3.5+）就是為此設計的。
 */
const id = useId()

// ===== 通用選項處理 =====

/**
 * 用 valueKey / labelKey 取值時，選項可以是任意形狀的物件，
 * 而 SelectOption 沒有索引簽章，直接 as Record<...> 會被 TS 擋下。
 */
const asRecord = (option: SelectOption): Recordable => option as unknown as Recordable

function getOptionValue(option: SelectOption | string | number): SelectOption['value'] {
  if (option && typeof option === 'object') {
    if (props.valueKey) return asRecord(option)[props.valueKey] as SelectOption['value']
    return (option as SelectOption).value
  }
  return option as SelectOption['value']
}

function getOptionLabel(option: SelectOption | string | number): string {
  if (option && typeof option === 'object') {
    if (props.labelKey) return String(asRecord(option)[props.labelKey])
    return String((option as SelectOption).label)
  }
  return String(option)
}

// ===== select =====
/**
 * 尺寸對應的幾何，高度取自 design tokens 的 control
 * （xs 24 / sm 32 / md 40 / lg 48 / xl 56px），與按鈕同一套。
 *
 * ⚠️ 原本靠 py-* 撐高度，算出來是 22 / 30 / 38 / 46px —— 比同尺寸的按鈕
 *    各矮 2px。工具列上輸入框與按鈕並排時，就是這 2px 讓整列看起來沒對齊。
 *    改用 h-control-* 後兩者完全一致（Tailwind 的 border-box 已把邊框算進去）。
 */
const sizeClass = computed(() => {
  const map: Record<string, string> = {
    xs: 'text-xs h-control-xs px-2',
    sm: 'text-sm h-control-sm px-3',
    md: 'text-base h-control-md px-4',
    lg: 'text-lg h-control-lg px-6',
  }
  return map[props.size] ?? map.sm
})

function handleSelectChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  emit('update:modelValue', value)
}

/** 沒傳 placeholder 時用語系的「全部」 */
const placeholderText = computed(() => props.placeholder ?? t.value.common.all)

// ===== dropdown / tag（多選） =====
const arrayValue = computed<SelectOption['value'][]>(() =>
  Array.isArray(props.modelValue) ? (props.modelValue as SelectOption['value'][]) : []
)

const displayText = computed(() => {
  if (arrayValue.value.length === 0) return placeholderText.value
  if (arrayValue.value.length === 1) return String(arrayValue.value[0])
  return t.value.filter.selected(arrayValue.value.length)
})

const allOptionValues = computed(() => props.options.map(getOptionValue))
const isAllSelected = computed(
  () => arrayValue.value.length > 0 && arrayValue.value.length === allOptionValues.value.length
)
const isIndeterminate = computed(
  () => arrayValue.value.length > 0 && arrayValue.value.length < allOptionValues.value.length
)

function toggleOption(value: SelectOption['value']): void {
  const now = [...arrayValue.value]
  const index = now.indexOf(value)
  if (index > -1) now.splice(index, 1)
  else now.push(value)
  emit('update:modelValue', now)
}

function toggleAll(): void {
  emit('update:modelValue', isAllSelected.value ? [] : [...allOptionValues.value])
}

function clearAll(): void {
  emit('update:modelValue', [])
}

// ===== tag 專屬：搜尋 =====
const isOpen = ref(false)
const searchText = ref('')

const filteredOptions = computed(() => {
  if (!searchText.value) return props.options
  return props.options.filter((opt) =>
    getOptionLabel(opt).toLowerCase().includes(searchText.value.toLowerCase())
  )
})

function selectAll(): void {
  const merged = [...new Set([...arrayValue.value, ...filteredOptions.value.map(getOptionValue)])]
  emit('update:modelValue', merged)
}

function unselectAll(): void {
  const filteredValues = filteredOptions.value.map(getOptionValue)
  const remaining = arrayValue.value.filter((v) => !filteredValues.includes(v))
  emit('update:modelValue', remaining)
}

// ===== 點擊外部關閉 dropdown =====
const rootRef = ref<HTMLElement | null>(null)
function handleOutsideClick(event: MouseEvent): void {
  if (rootRef.value && !rootRef.value.contains(event.target as Node)) {
    isOpen.value = false
  }
}
onMounted(() => document.addEventListener('click', handleOutsideClick))
onUnmounted(() => document.removeEventListener('click', handleOutsideClick))
</script>

<style scoped>
.overflow-y-auto::-webkit-scrollbar { width: 3px; }
.overflow-y-auto::-webkit-scrollbar-track { background: rgb(var(--t-surface-secondary)); }
.overflow-y-auto::-webkit-scrollbar-thumb { background: rgb(var(--t-stroke-default)); border-radius: 1px; }
</style>
