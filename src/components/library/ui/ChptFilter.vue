<template>
  <!-- select：單選下拉 -->
  <!-- 字色寫在外層：下拉框的字會跟著它，selectClass 自己寫了字色時仍以 selectClass 為準 -->
  <div v-if="type === 'select'" class="flex items-center gap-2 text-content-primary">
    <label v-if="label" :for="id" class="text-sm text-content-secondary whitespace-nowrap" :class="labelClass">{{ label }}</label>
    <select
      :id="id"
      :aria-label="label ? undefined : (placeholderText || t.filter.label)"
      :value="model"
      v-controlled
      @change="handleSelectChange"
      v-disabled="disabled"
      class="border border-stroke-default rounded-md shadow-sm focus:outline-none focus:ring-1 focus:border-stroke-focus focus:ring-stroke-focus"
      :class="[sizeClass, fullWidth ? 'w-full' : '', disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : ownBackground ? '' : 'bg-surface-primary', selectClass]"
    >
      <option v-if="showAllOption" :value="allValue">{{ placeholderText }}</option>
      <option v-for="option in options" :key="getOptionValue(option)" :value="getOptionValue(option)">
        <slot :option="option">{{ getOptionLabel(option) }}</slot>
      </option>
    </select>
  </div>

  <!-- dropdown：多選下拉 -->
  <div v-else-if="type === 'dropdown'" ref="rootRef" class="flex items-center gap-2" @focusout="onFocusOut" @keydown.esc="onEscape">
    <label v-if="label" :id="labelId" :for="id" class="text-sm text-content-secondary whitespace-nowrap" :class="labelClass">{{ label }}</label>
    <div class="relative min-w-0 flex-1">
      <!--
        ⚠️ 這顆觸發鈕原本寫死 px-3 py-1.5，完全沒套用 sizeClass ——
           也就是 <ChptFilter type="dropdown" size="md" /> 的 size 是無效的，
           不管給什麼都固定 28px。改為與 select 一樣吃 sizeClass。
      -->
      <button
        :id="id"
        ref="triggerRef"
        type="button"
        aria-haspopup="dialog"
        :aria-expanded="isOpen"
        :aria-controls="panelId"
        :aria-labelledby="label ? `${labelId} ${valueId}` : undefined"
        v-disabled="disabled"
        class="w-full text-left border border-stroke-default rounded-md shadow-sm focus:outline-none focus:ring-1 focus:ring-stroke-focus focus:border-stroke-focus transition-colors"
        :class="[sizeClass, disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : 'bg-surface-primary text-content-primary hover:border-stroke-medium']"
        @click="isOpen = !isOpen"
        @keydown="onTriggerKeydown"
      >
        <span class="flex h-full items-center justify-between gap-2">
          <span :id="valueId" class="truncate">{{ displayText }}</span>
          <span class="text-content-tertiary" aria-hidden="true">▼</span>
        </span>
      </button>
      <div
        v-show="isOpen"
        :id="panelId"
        ref="panelRef"
        role="dialog"
        :aria-label="label || t.filter.label"
        v-stay-in-view.full
        class="absolute left-0 top-full z-dropdown mt-1 flex max-h-64 w-full min-w-[10rem] flex-col bg-surface-primary border border-stroke-default rounded-md shadow-lg"
        @keydown="onPanelKeydown"
      >
        <p v-if="!options.length" class="px-2 py-1.5 text-xs text-content-tertiary">{{ t.filter.noOptions }}</p>
        <template v-else>
          <div class="shrink-0 px-2 py-1 border-b border-stroke-light">
            <label class="flex items-center pointer-coarse:py-1 hover:bg-surface-secondary cursor-pointer">
              <input type="checkbox" :checked="isAllSelected" v-controlled :indeterminate="isIndeterminate" @change="toggleAll" class="rounded border-stroke-default text-accent focus:ring-stroke-focus">
              <span class="ml-2 text-xs font-medium text-content-primary">{{ t.common.all }}</span>
            </label>
          </div>
          <div ref="listRef" class="min-h-0 overflow-auto py-1" v-bind="range.bind">
            <template v-for="{ key, gap, row: option, index } in shown.items" :key="key">
            <div v-if="gap" v-bind="gap"></div>
            <label v-else :data-window-row="shown.long ? index : undefined" class="flex items-center px-2 py-1 pointer-coarse:py-2 hover:bg-surface-secondary cursor-pointer">
              <input type="checkbox" :checked="chosen.has(getOptionValue(option))" v-controlled @change="toggleOption(getOptionValue(option))" class="rounded border-stroke-default text-accent focus:ring-stroke-focus">
              <span class="ml-2 text-xs text-content-primary">{{ getOptionLabel(option) }}</span>
            </label>
            </template>
          </div>
        </template>
      </div>
    </div>
  </div>

  <!-- tag：帶搜尋的緊湊多選 -->
  <div v-else role="group" :aria-labelledby="labelId" class="w-full bg-surface-primary text-content-primary rounded-lg border border-stroke-light shadow-sm">
    <div class="px-2 py-1 border-b border-stroke-light">
      <div class="flex items-center justify-between">
        <h3 :id="labelId" class="text-xs font-medium text-content-primary" :class="labelClass">{{ label || t.filter.label }}</h3>
        <div class="flex items-center gap-1">
          <span v-if="arrayValue.length > 0" class="px-1 py-0.5 bg-accent-subtle text-accent-on-subtle text-[10px] rounded">{{ arrayValue.length }}</span>
          <!--
            ⚠️ 原本是 w-4 h-4（16×16），低於 WCAG 2.5.8 的 24×24 最小點擊目標，
               實際用滑鼠也很難點中。改成 control-xs 的正方形（24×24）。
               字體從 text-[9px] 提到 text-xs，9px 的 × 在一般螢幕上幾乎看不見。
          -->
          <button type="button" v-if="showClearAll && arrayValue.length > 0 && !disabled" :aria-label="t.filter.clearAll" @click="clearAll" class="inline-flex items-center justify-center h-control-xs min-w-control-xs text-xs text-danger hover:bg-danger-subtle rounded leading-none">×</button>
        </div>
      </div>
    </div>
    <div class="px-2 py-1 border-b border-stroke-light">
      <input v-live v-model="searchText" type="text" v-bind="AS_TYPED" v-disabled="disabled" :placeholder="placeholder ?? t.common.search" :aria-label="t.common.search" class="block w-full px-2 py-1 text-xs border border-stroke-default rounded bg-surface-primary focus:outline-none focus:ring-1 focus:ring-stroke-focus focus:border-stroke-focus disabled:cursor-not-allowed disabled:bg-surface-tertiary aria-disabled:cursor-not-allowed aria-disabled:bg-surface-tertiary">
    </div>
    <div class="px-2 py-1">
      <div ref="listRef" class="space-y-0.5 max-h-60 overflow-y-auto" v-bind="range.bind">
        <!-- 選項是可切換的按鈕（原本是 div，鍵盤到不了） -->
        <template v-for="{ key, gap, row: option, index } in shown.items" :key="key">
        <div v-if="gap" v-bind="gap"></div>
        <button
          v-else
          type="button"
          :data-window-row="shown.long ? index : undefined"
          :aria-pressed="chosen.has(getOptionValue(option))"
          v-disabled="disabled"
          @click="toggleOption(getOptionValue(option))"
          class="flex w-full items-center px-1 py-0.5 pointer-coarse:py-1.5 border border-stroke-light rounded text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
          :class="[
            chosen.has(getOptionValue(option)) ? 'border-stroke-focus bg-accent-subtle text-accent-on-subtle' : 'text-content-primary',
            disabled ? '' : 'cursor-pointer hover:border-accent-subtle-border',
            disabled || chosen.has(getOptionValue(option)) ? '' : 'hover:bg-surface-secondary',
          ]"
        >
          <span class="w-2 h-2 rounded border mr-1 flex-shrink-0" :class="chosen.has(getOptionValue(option)) ? 'bg-accent-solid border-stroke-focus' : 'border-stroke-default'" aria-hidden="true"></span>
          <span class="truncate">{{ getOptionLabel(option) }}</span>
        </button>
        </template>
        <div v-if="filteredOptions.length === 0" class="text-center py-1"><p class="text-xs text-content-tertiary">{{ t.filter.noOptions }}</p></div>
      </div>
      <div v-if="filteredOptions.length > 0" class="flex justify-between items-center mt-1 pt-1 border-t border-stroke-light">
        <span class="text-xs text-content-tertiary">{{ filteredOptions.length }}</span>
        <div v-if="!disabled" class="flex gap-1">
          <button type="button" @click="selectAll" class="inline-flex items-center h-control-xs px-2 text-xs text-accent-on-subtle bg-accent-subtle rounded hover:bg-accent-subtle-hover">{{ t.common.selectAll }}</button>
          <button type="button" @click="unselectAll" class="inline-flex items-center h-control-xs px-2 text-xs text-content-secondary bg-surface-secondary rounded hover:bg-surface-tertiary">{{ t.filter.clear }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, useId, watch } from 'vue'
import { onClickOutside } from '../shared/onClickOutside'
import { vDisabled } from '../shared/disabled'
import { vStayInView } from '../shared/stayInView'
import { AS_TYPED, isShortcut, vLive } from '../shared/typing'
import type { ComponentSize } from '../shared/types/ui.types'
import type { Recordable, SelectOption } from '../shared/types/ui.types'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRangeCheck } from '../shared/useRangeCheck'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow } from '../shared/useRowWindow'
import { vControlled } from '../shared/controlled'

/**
 * ChptFilter（CHPT 主題） - 過濾選擇元件
 *
 * 整合原 FilterSelect / FilterDropdown / TagFilterDropdown，以 type 切換：
 * - type="select"：單選下拉（原始 select）
 * - type="dropdown"：多選下拉（checkbox 面板 + 全選）；↓ 打開並移到第一項，↑ ↓ 換項、空白鍵勾選、Esc 收起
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
  /** 標籤；螢幕閱讀器也用它念出這是哪一個篩選 */
  label?: string
  /** 選項（primitive 或 { label, value }） */
  options?: SelectOption[] | Array<string | number>
  /** 沒選時顯示的字（預設「全部」）；tag 是搜尋框的提示（預設「搜尋」） */
  placeholder?: string
  /** all 選項的值（select 用） */
  allValue?: string | number
  /** 是否顯示 all 選項 */
  showAllOption?: boolean
  /** 是否禁用 */
  disabled?: boolean
  /** 尺寸（select、dropdown 用） */
  size?: ComponentSize | 'xs' | 'sm' | 'md' | 'lg'
  /** 是否全寬（select 用；dropdown 本來就撐滿） */
  fullWidth?: boolean
  /** 選項是別種形狀的物件時，值與名稱的鍵 */
  valueKey?: string
  labelKey?: string
  /** 附加在下拉框上的 class（select 用） */
  selectClass?: string
  /** 附加在標籤上的 class */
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
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<ChptFilterValue | undefined, ChptFilterValue>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()

/**
 * 元件內部使用的 id。
 * 原本是 computed(() => `…${Math.random()}`)：computed 沒有反應式相依所以值其實穩定，
 * 但 SSR 時伺服器與用戶端會算出不同的值，造成 hydration 不一致。
 * useId()（Vue 3.5+）就是為此設計的。
 */
const id = useId()
const labelId = `${id}-label`
const valueId = `${id}-value`
const panelId = `${id}-panel`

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

/** selectClass 自己寫了底色：用它的 */
const ownBackground = computed(() => /(?:^|[\s:])bg-/.test(props.selectClass))

function handleSelectChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  // 🔧 下拉框給的一律是字串：找回選項原本的值，選項是數字時才比得到
  const own = [props.allValue, ...props.options.map(getOptionValue)].find((v) => String(v) === value)
  model.value = own ?? value
}

/** 沒傳 placeholder 時用語系的「全部」 */
const placeholderText = computed(() => props.placeholder ?? t.value.common.all)

// ===== dropdown / tag（多選） =====
const arrayValue = computed<SelectOption['value'][]>(() =>
  Array.isArray(model.value) ? (model.value as SelectOption['value'][]) : []
)
/** 勾著的；每個選項都要問 */
const chosen = computed(() => new Set(arrayValue.value))

const displayText = computed(() => {
  if (arrayValue.value.length === 0) return placeholderText.value
  if (arrayValue.value.length === 1) {
    const [value] = arrayValue.value
    const option = props.options.find((opt) => getOptionValue(opt) === value)
    // 選項還沒載入時先顯示值
    return option === undefined ? String(value) : getOptionLabel(option)
  }
  return t.value.filter.selected(arrayValue.value.length)
})

const allOptionValues = computed(() => props.options.map(getOptionValue))
const isAllSelected = computed(
  () => arrayValue.value.length > 0 && arrayValue.value.length === allOptionValues.value.length
)
const isIndeterminate = computed(
  () => arrayValue.value.length > 0 && arrayValue.value.length < allOptionValues.value.length
)

/** 按住 Shift 選：從上一次選的到這一個一起改，只算搜尋後看得到的 */
const range = useRangeCheck<SelectOption['value']>(() => listed.value.map(getOptionValue))
function toggleOption(value: SelectOption['value']): void {
  const { keys, on } = range.pick(value, (v) => chosen.value.has(v))
  const changed = new Set(keys.filter((v) => chosen.value.has(v) !== on))
  if (changed.size) model.value = on ? [...arrayValue.value, ...changed] : arrayValue.value.filter((v) => !changed.has(v))
}

function toggleAll(): void {
  model.value = isAllSelected.value ? [] : [...allOptionValues.value]
}

function clearAll(): void {
  model.value = []
}

// ===== tag 專屬：搜尋 =====
const searchText = ref('')

const filteredOptions = computed(() => {
  if (!searchText.value) return props.options
  return props.options.filter((opt) =>
    getOptionLabel(opt).toLowerCase().includes(searchText.value.toLowerCase())
  )
})

function selectAll(): void {
  const merged = [...new Set([...arrayValue.value, ...filteredOptions.value.map(getOptionValue)])]
  model.value = merged
}

function unselectAll(): void {
  const filteredValues = new Set(filteredOptions.value.map(getOptionValue))
  const remaining = arrayValue.value.filter((v) => !filteredValues.has(v))
  model.value = remaining
}

/** ✅ 選項上百個時只畫看得到的附近；頭尾一定在，方向鍵才循環得到 */
const listRef = ref<HTMLElement | null>(null)
const listed = computed<ReadonlyArray<SelectOption | string | number>>(() =>
  props.type === 'dropdown' ? props.options : props.type === 'tag' ? filteredOptions.value : []
)
const shown = useRowWindow({
  rows: () => listed.value,
  keyOf: getOptionValue,
  box: () => listRef.value,
  estimate: () => 24,
  keep: () => [0, listed.value.length - 1],
})

// ===== dropdown 專屬：開關與鍵盤 =====
const rootRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const isOpen = ref(false)
const boxes = () => [...(panelRef.value?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [])]

const close = () => {
  isOpen.value = false
}
onClickOutside(rootRef, close)
watch(() => props.disabled, close)

/** 焦點移到別的地方就收起來，清單不會一直蓋著下面的內容 */
function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null
  if (next && !rootRef.value?.contains(next)) close()
}

function onEscape(event: KeyboardEvent): void {
  if (!isOpen.value) return
  // 外面的對話框不要跟著關
  event.preventDefault()
  event.stopPropagation()
  close()
  triggerRef.value?.focus()
}

function onTriggerKeydown(event: KeyboardEvent): void {
  // Alt + ↓ 也是打開清單的按法（跟瀏覽器的下拉選單一樣）
  if (isShortcut(event) && !event.altKey) return
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  event.preventDefault()
  isOpen.value = true
  nextTick(() => boxes()[0]?.focus())
}

/** ↑ ↓ 在選項之間移動，頭尾循環 */
function onPanelKeydown(event: KeyboardEvent): void {
  if (isShortcut(event) || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
  event.preventDefault()
  const all = boxes()
  const at = all.indexOf(event.target as HTMLInputElement)
  all[(at + (event.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
}
</script>

<style scoped>
.overflow-y-auto::-webkit-scrollbar { width: 3px; }
.overflow-y-auto::-webkit-scrollbar-track { background: rgb(var(--t-surface-secondary)); }
.overflow-y-auto::-webkit-scrollbar-thumb { background: rgb(var(--t-stroke-default)); border-radius: 1px; }
</style>
