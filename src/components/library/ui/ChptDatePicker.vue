<template>
  <div
    ref="root"
    class="flex flex-col gap-1"
    :class="props.fullWidth ? 'w-full' : ''"
    @keydown.capture="onKeydownCapture"
    @pointerdown.capture="lastKeyboard = false"
  >
    <label v-if="props.label" :for="formItem ? undefined : inputId" class="text-sm text-content-secondary">
      {{ props.label }}
    </label>

    <VueDatePicker
      ref="picker"
      :uid="formItem ? undefined : uid"
      :aria-labels="ariaLabels"
      :model-value="innerModelValue"
      :range="props.range"
      :enable-time-picker="props.enableTimePicker"
      :format="props.format"
      :min-date="props.minDate"
      :max-date="props.maxDate"
      :disabled="props.disabled"
      :clearable="props.clearable"
      :auto-apply="props.autoApply"
      :placeholder="props.placeholder ?? t.datePicker.placeholder"
      :locale="t.code"
      :week-start="props.weekStart"
      :select-text="t.common.confirm"
      :cancel-text="t.common.cancel"
      :preset-dates="presetDates"
      :state="invalid ? false : undefined"
      class="chpt-date-picker"
      :class="sizeClass"
      @update:model-value="handleUpdate"
      @open="menuOpen = true"
      @closed="onMenuClosed"
    />

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, h, inject, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import type { ModelValue } from '@vuepic/vue-datepicker'

/**
 * @vuepic/vue-datepicker + date-fns 約 200 KB（壓縮前）。
 * ⚠️ 原本靜態 import：與 ChptRadio、ChptInputNumber 打在同一個共用 chunk 裡，
 *    只用到單選或數字輸入的頁面也要下載整個日期套件。改成第一次渲染日期選擇器時才載入，
 *    載入期間放一個同尺寸的佔位框，版面不會跳動。
 */
const VueDatePicker = defineAsyncComponent({
  loader: async () => {
    const [mod] = await Promise.all([
      import('@vuepic/vue-datepicker'),
      import('@vuepic/vue-datepicker/dist/main.css'),
    ])
    return mod.default
  },
  loadingComponent: {
    render: () =>
      h('div', {
        class: 'chpt-date-picker-loading h-control-sm w-full min-w-[12rem] animate-pulse rounded-md border border-stroke-default bg-surface-secondary',
        'aria-hidden': 'true',
      }),
  },
  delay: 0,
})
import type { ComponentSize } from '../shared/types/ui.types'
import { FORM_ITEM_KEY } from '../shared/formContext'
import { useLocale } from '../shared/config'
import {
  DEFAULT_DATE_PRESETS,
  resolvePresetValue,
  shiftRange,
  type DatePreset,
  type ShiftDef,
} from '../shared/datePresets'
import { isImeKey } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptDatePicker（CHPT 主題） - 日期選擇元件
 *
 * 基於 @vuepic/vue-datepicker 封裝，
 * 支援單日、日期區間、時間選擇。
 *
 * 特性：
 * - v-model 支援
 * - 完整 Props 型別定義
 * - 尺寸樣式統一
 */

export type ChptDatePickerValue = string | Date | [Date | string, Date | string] | null

interface ChptDatePickerProps {
  /** v-model 值 */
  modelValue?: ChptDatePickerValue | null
  /** Label */
  label?: string
  /** 佔位符 */
  placeholder?: string
  /** 是否為日期區間 */
  range?: boolean
  /** 是否啟用時間選擇 */
  enableTimePicker?: boolean
  /** 顯示格式 */
  format?: string
  /** 最小日期 */
  minDate?: string | Date
  /** 最大日期 */
  maxDate?: string | Date
  /** 尺寸 */
  size?: ComponentSize
  /** 是否禁用 */
  disabled?: boolean
  /** 可否清除 */
  clearable?: boolean
  /** 是否自動套用 */
  autoApply?: boolean
  /** 是否全寬 */
  fullWidth?: boolean
  /** 錯誤訊息 */
  errorText?: string
  /**
   * 快捷選項（日曆旁的按鈕）：true 為預設的今天、昨天、本週、近 7 天、本月、上月；
   * 也可以指定內建的 key（含 'currentShift' / 'previousShift'）或自訂 { label, value }。
   * 單日模式時取區間的開始日
   */
  presets?: boolean | DatePreset[]
  /** 一週的第一天（0 = 週日、1 = 週一）；影響日曆與「本週 / 上週」 */
  weekStart?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  /** 班別（'currentShift' / 'previousShift' 用）；不給時為早班 08:00、晚班 20:00 */
  shifts?: ShiftDef[]
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptDatePickerProps>(), {
  modelValue: null,
  label: '',
  placeholder: undefined,
  range: false,
  enableTimePicker: false,
  format: 'yyyy-MM-dd',
  minDate: undefined,
  maxDate: undefined,
  size: 'sm',
  disabled: false,
  clearable: true,
  autoApply: false,
  fullWidth: false,
  errorText: '',
  presets: false,
  weekStart: 1,
  shifts: undefined,
})

/** 班別：沒給時用兩班制，名稱取語系 */
const shiftDefs = computed<ShiftDef[]>(
  () =>
    props.shifts ?? [
      { name: t.value.datePicker.dayShift, start: '08:00' },
      { name: t.value.datePicker.nightShift, start: '20:00' },
    ]
)

/**
 * 給 vue-datepicker 的 preset-dates。
 * value 用 getter：「今天」要在點下去的那一刻才算（頁面開著過了午夜也正確）
 */
const presetDates = computed(() => {
  if (!props.presets) return []
  const list: DatePreset[] = props.presets === true ? DEFAULT_DATE_PRESETS : props.presets
  const options = { weekStart: props.weekStart, shifts: shiftDefs.value }
  const labels = t.value.datePicker
  return list.map((preset) => {
    let label: string
    if (typeof preset !== 'string') label = preset.label
    else if (preset === 'currentShift') label = labels.currentShift(shiftRange(new Date(), shiftDefs.value, 0).shift.name)
    else if (preset === 'previousShift') label = labels.previousShift(shiftRange(new Date(), shiftDefs.value, -1).shift.name)
    else label = labels.presets[preset]
    return {
      label,
      value: () => {
        const range = resolvePresetValue(preset, new Date(), options)
        return props.range ? range : range[0]
      },
    }
  })
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ChptDatePickerValue): void
  (e: 'clear'): void
}>()

/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<ChptDatePickerValue | null | undefined, ChptDatePickerValue>(() => props.modelValue, (v) => emit('update:modelValue', v))

/**
 * VueDatePicker 的 ModelValue 不含 null，也不接受 [Date | string, Date | string]
 * 這種混合元素的 tuple（它要的是 Date[] 或 string[] 同質陣列）。
 * 這裡把 null 收斂成 undefined，區間值交由 VueDatePicker 自行解析。
 */
const innerModelValue = computed<ModelValue | undefined>(() => (model.value ?? undefined) as ModelValue | undefined)

/**
 * 紅框：自己的 errorText，或所在 ChptFormItem 的驗證錯誤。
 *
 * 這裡只讀 FormItem 的錯誤、不「認領」它的 id：vue-datepicker 的輸入框 id 固定是
 * dp-input-{uid}，接不上 FormItem 的 <label for>。id 與 aria-invalid / aria-describedby
 * 交給 FormItem 的原生控制項後援補在那個 <input> 上。
 * ⚠️ 原本放在 FormItem 裡驗證失敗時，錯誤訊息出現了、輸入框卻沒有變紅。
 */
const formItem = inject(FORM_ITEM_KEY, null)
const invalid = computed(() => !!props.errorText || !!formItem?.error.value)

// ===== 無障礙 =====
/**
 * vue-datepicker 的輸入框 id 是 dp-input-{uid}：給定 uid，外面的 <label for> 才接得上。
 * ⚠️ 原本 label 沒有關聯：點標籤不會聚焦輸入框，螢幕閱讀器念的是套件預設的英文「Datepicker input」。
 */
const uid = useId()
// 在 ChptFormItem 裡不給 uid：輸入框沒有 id 時由 FormItem 補上它的 id，<label for> 與 aria 都由 FormItem 處理
const inputId = `dp-input-${uid}`
const errorId = `${uid}-error`
const root = ref<HTMLElement | null>(null)

/** 選單裡按鈕的名稱改用語系（套件預設是英文，例如「Previous month」）；輸入框的名稱用 label */
const ariaLabels = computed(() => {
  const a = t.value.datePicker.aria
  return {
    input: props.label || props.placeholder || t.value.datePicker.placeholder,
    menu: a.menu,
    calendarWrap: a.calendarDays,
    calendarDays: a.calendarDays,
    prevMonth: a.prevMonth,
    nextMonth: a.nextMonth,
    prevYear: a.prevYear,
    nextYear: a.nextYear,
    openMonthsOverlay: a.openMonths,
    openYearsOverlay: a.openYears,
    clearInput: a.clear,
    calendarIcon: a.calendarIcon,
    openTimePicker: a.openTimePicker,
    closeTimePicker: a.closeTimePicker,
    incrementValue: a.increment,
    decrementValue: a.decrement,
    openTpOverlay: a.openTimeOverlay,
    amPmButton: a.amPm,
  }
})

/**
 * 套件不接受輸入框屬性：aria-invalid / aria-describedby 直接補在它畫出的 <input> 上。
 * 套件是延遲載入、也可能重畫輸入框，所以用 MutationObserver 在輸入框出現 / 換掉時再補一次。
 * 在 ChptFormItem 裡時由 FormItem 的原生控制項後援處理，這裡不覆蓋。
 */
function syncInputAttrs(): void {
  const input = findInput()
  if (!input || formItem) return
  if (props.errorText) {
    input.setAttribute('aria-invalid', 'true')
    input.setAttribute('aria-describedby', errorId)
  } else {
    input.removeAttribute('aria-invalid')
    input.removeAttribute('aria-describedby')
  }
}
function findInput(): HTMLInputElement | null {
  return root.value?.querySelector<HTMLInputElement>('input.dp__input') ?? null
}
let observer: MutationObserver | null = null
onMounted(() => {
  syncInputAttrs()
  if (typeof MutationObserver === 'undefined' || !root.value) return
  observer = new MutationObserver(syncInputAttrs)
  observer.observe(root.value, { childList: true, subtree: true })
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.errorText, syncInputAttrs, { flush: 'post' })

/**
 * 在選單裡關閉（Escape、Enter 選日期、按「確定」）後，焦點回到輸入框。
 * ⚠️ 原本選單關閉後焦點掉到 <body>，鍵盤使用者得從頁首重新 Tab。
 * 用滑鼠點外面關閉、或已經 Tab 到下一個欄位時不搶焦點。
 */
const lastKeyboard = ref(false)
const menuOpen = ref(false)
function onMenuClosed(): void {
  menuOpen.value = false
  restoreFocus()
}
/**
 * ⚠️ 套件的輸入框對每個按鍵都 preventDefault，選單沒開時的 Esc 也一樣，
 *    外面的對話框、氣泡框會以為這次按鍵被用掉了而關不起來。
 *    選單沒開時攔下來，改從自己的根元素送出一次「沒有人用掉」的 Esc。
 */
function onKeydownCapture(event: KeyboardEvent): void {
  lastKeyboard.value = true
  if (event.key !== 'Escape' || menuOpen.value || event.defaultPrevented || isImeKey(event)) return
  if (event.target === root.value) return // 自己送出的那一次
  event.stopPropagation()
  root.value?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}
function restoreFocus(): void {
  const active = document.activeElement
  // 焦點還留在正要移除的選單裡：在選單內關閉的（Escape、Enter 選日期、按確定，鍵盤或滑鼠都一樣），拉回輸入框
  const inMenu = !!active?.closest('.dp__menu')
  // 焦點掉到 <body>：只有最後一次操作是鍵盤才拉回；滑鼠點頁面空白處關閉時不搶焦點
  const dropped = !active || active === document.body || !active.isConnected
  if (inMenu || (dropped && lastKeyboard.value)) findInput()?.focus()
}

/** 尺寸 class */
const sizeClass = computed(() => `chpt-date-picker--${props.size}`)

const picker = useTemplateRef<{ parseModel?: () => void }>('picker')

/** 值變更事件 */
function handleUpdate(value: ChptDatePickerValue): void {
  model.value = value
  if (value) return
  emit('clear')
  // 按清除時套件自己先把字拿掉，外面沒收下也不會放回去：照目前的值重新顯示
  void nextTick(() => {
    if (model.value) picker.value?.parseModel?.()
  })
}
</script>

<style scoped>
.chpt-date-picker :deep(.dp__input) {
  border-radius: 0.375rem;
  border-color: rgb(var(--t-stroke-default));
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  transition: all 0.2s;
}

.chpt-date-picker :deep(.dp__input:focus) {
  outline: none;
  box-shadow: 0 0 0 1px rgb(var(--t-stroke-focus));
  border-color: rgb(var(--t-stroke-focus));
}

/* 驗證錯誤（state=false）：上面的邊框色權重比 vue-datepicker 自己的 .dp__input_invalid 高，要再蓋回來 */
.chpt-date-picker :deep(.dp__input.dp__input_invalid) {
  border-color: rgb(var(--t-danger));
  box-shadow: none;
}

.chpt-date-picker :deep(.dp__input.dp__input_invalid:focus) {
  box-shadow: 0 0 0 1px rgb(var(--t-danger));
}

.chpt-date-picker :deep(.dp__input:disabled) {
  background-color: rgb(var(--t-surface-tertiary));
  color: rgb(var(--t-content-disabled));
  cursor: not-allowed;
}

/*
 * 尺寸沿用 design tokens 的 control 變數，與按鈕 / 輸入框同一套
 * （24 / 32 / 40 / 48 / 56px）。
 *
 * ⚠️ 原本是寫死的 22 / 28 / 36 / 44 / 52px —— 全庫第三套高度標準，
 *    與按鈕差 2~4px，並排時看得出來。
 *    垂直 padding 設 0：高度已由 height 決定，dp__input 自己會置中文字。
 */
.chpt-date-picker--xs :deep(.dp__input) {
  height: var(--control-height-xs);
  font-size: var(--control-font-size-xs);
  padding: 0 var(--control-padding-x-xs);
}

.chpt-date-picker--sm :deep(.dp__input) {
  height: var(--control-height-sm);
  font-size: var(--control-font-size-sm);
  padding: 0 var(--control-padding-x-sm);
}

.chpt-date-picker--md :deep(.dp__input) {
  height: var(--control-height-md);
  font-size: var(--control-font-size-md);
  padding: 0 var(--control-padding-x-md);
}

.chpt-date-picker--lg :deep(.dp__input) {
  height: var(--control-height-lg);
  font-size: var(--control-font-size-lg);
  padding: 0 var(--control-padding-x-lg);
}

.chpt-date-picker--xl :deep(.dp__input) {
  height: var(--control-height-xl);
  font-size: var(--control-font-size-xl);
  padding: 0 var(--control-padding-x-xl);
}

/*
 * 日期選單的顏色接到主題變數。
 * ⚠️ 原本寫死淺色（#404040 的字、#fafafa 的 hover…）：深色模式下輸入框與選單都還是白的，
 *    放在深色表單裡特別突兀。
 * 兩個選擇器：輸入框那層的 .dp__theme_light 就是元件根節點本身（與 .chpt-date-picker 同一個元素），
 * 選單那層則在它裡面。
 */
.chpt-date-picker.dp__theme_light,
.chpt-date-picker :deep(.dp__theme_light) {
  --dp-background-color: rgb(var(--t-surface-primary));
  --dp-text-color: rgb(var(--t-content-primary));
  --dp-hover-color: rgb(var(--t-surface-tertiary));
  --dp-hover-text-color: rgb(var(--t-content-primary));
  --dp-hover-icon-color: rgb(var(--t-content-secondary));
  --dp-primary-color: rgb(var(--t-accent-solid));
  --dp-primary-text-color: rgb(var(--t-content-on-solid));
  --dp-secondary-color: rgb(var(--t-content-disabled));
  --dp-border-color: rgb(var(--t-stroke-default));
  --dp-menu-border-color: rgb(var(--t-stroke-light));
  --dp-border-color-hover: rgb(var(--t-stroke-medium));
  --dp-disabled-color: rgb(var(--t-surface-tertiary));
  --dp-disabled-color-text: rgb(var(--t-content-disabled));
  --dp-icon-color: rgb(var(--t-content-tertiary));
  --dp-highlight-color: rgb(var(--t-accent-subtle));
  --dp-range-between-dates-background-color: rgb(var(--t-accent-subtle));
  --dp-range-between-dates-text-color: rgb(var(--t-accent-on-subtle));
  --dp-range-between-border-color: rgb(var(--t-accent-subtle));
  --dp-success-color: rgb(var(--t-success-solid));
  --dp-danger-color: rgb(var(--t-danger-solid));
  --dp-scroll-bar-background: rgb(var(--t-surface-tertiary));
  --dp-scroll-bar-color: rgb(var(--t-stroke-medium));
}
</style>
