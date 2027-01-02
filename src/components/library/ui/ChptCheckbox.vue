<template>
  <div>
  <!--
    單一根節點（註解要放在裡面，放外面也算一個根節點）：原本群組、上限提示、錯誤訊息是三個並列的根節點，
    使用端加的 class / style / data-* 沒有地方掛，會被丟掉並印出警告（例如 <ChptCheckbox class="mt-2"> 沒有效果）
  -->
  <div ref="groupEl" class="flex gap-4" :class="directionClass" role="group" :aria-label="props.ariaLabel || undefined" :aria-describedby="describedBy" v-bind="range.bind">
    <!-- 全選：部分勾選時是半選（indeterminate） -->
    <label v-if="props.checkAll && props.items.length" class="flex items-center gap-2 cursor-pointer font-medium" :class="[props.labelSize, props.labelColor]" data-check-all>
      <span class="relative flex shrink-0 items-center justify-center rounded border-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-stroke-focus has-[:focus-visible]:ring-offset-1" :class="boxClass(allState !== 'none')" :style="boxStyle">
        <input
          type="checkbox"
          class="absolute h-0 w-0 opacity-0"
          :checked="allState === 'all'"
          :indeterminate="allState === 'some'"
          v-controlled
          :aria-checked="allState === 'some' ? 'mixed' : allState === 'all'"
          v-disabled="!togglable.length"
          @change="toggleAll"
        />
        <svg v-if="allState === 'all'" class="pointer-events-none h-3 w-3 fill-current" :class="checkClass" viewBox="0 0 12 10" aria-hidden="true">
          <path d="M4.5 7.5L1.5 4.5L0.5 5.5L4.5 9.5L11.5 2.5L10.5 1.5L4.5 7.5Z" />
        </svg>
        <span v-else-if="allState === 'some'" class="pointer-events-none h-0.5 w-2 rounded-full" :class="checkBgClass" aria-hidden="true"></span>
      </span>
      <span v-if="props.isLabelShow" class="select-none">{{ props.checkAllLabel ?? t.checkAll }}</span>
    </label>

    <template v-for="{ key, gap, row: item, index } in shown.items" :key="key">
      <div v-if="gap" v-bind="gap"></div>
      <label
        v-else
        class="flex items-center gap-2"
        :class="[getLabelClasses(item), isLocked(item) ? 'cursor-not-allowed' : 'cursor-pointer']"
        :data-window-row="shown.long ? index : undefined"
      >
        <div
          class="relative flex shrink-0 items-center justify-center rounded border-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-stroke-focus has-[:focus-visible]:ring-offset-1"
          :class="[boxClass(isChecked(item)), isLocked(item) ? 'opacity-50' : '']"
          :style="boxStyle"
        >
          <input
            type="checkbox"
            :value="item.value"
            :checked="isChecked(item)"
            v-controlled
            v-disabled="isLocked(item)"
            :aria-invalid="props.errors?.length ? 'true' : undefined"
            @change="toggle(item)"
            class="absolute opacity-0 w-0 h-0"
            :aria-label="item.label"
          />
          <!-- 打勾 SVG -->
          <svg
            v-if="isChecked(item)"
            class="w-3 h-3 fill-current pointer-events-none"
            :class="checkClass"
            viewBox="0 0 12 10"
            aria-hidden="true"
          >
            <path d="M4.5 7.5L1.5 4.5L0.5 5.5L4.5 9.5L11.5 2.5L10.5 1.5L4.5 7.5Z"/>
          </svg>
        </div>

        <span
          v-if="props.isLabelShow"
          :class="['select-none', { 'text-content-tertiary': isLocked(item) }]"
        >
          {{ item.label }}
        </span>
      </label>
    </template>
  </div>

  <!-- 上限提示：關聯到群組，出現時禮貌報讀（勾到上限的那一刻，其餘選項為什麼突然不能勾） -->
  <p :id="hintId" class="text-xs text-content-tertiary empty:hidden" :class="limitHint ? 'mt-1' : ''" aria-live="polite" data-limit-hint>{{ limitHint }}</p>
  <div v-if="props.errors?.length" :id="errorId" class="flex items-center ml-2 mt-1">
    <ChptIcon class="mr-1" :size="20" weight="300" grade="-25" color="danger">info</ChptIcon>
    <p class="text-danger text-sm">{{ props.errors[0] }}</p>
  </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import type { Direction } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRangeCheck } from '../shared/useRangeCheck'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow, WINDOW_OVER } from '../shared/useRowWindow'
import { useTextMeter, widestAt } from '../shared/useTextMeter'
import { vControlled } from '../shared/controlled'

/**
 * ChptCheckbox（CHPT 主題） - 多選核取方塊元件
 *
 * 特性：
 * - v-model（陣列）支援
 * - 物件選項（label / value / disabled）
 * - checkAll：最前面加一個「全選」，部分勾選時顯示半選（aria-checked="mixed"）；只會動到沒有停用的選項
 * - min / max：勾到上限時其餘選項停用；剩下限數量時已勾的選項不能再取消
 * - 顏色預設跟著主題（accent）；勾選狀態在深色模式也看得清楚
 * - 直排（direction 不是 'row'）上百個時，捲到附近才畫，不用另外設定
 */

export interface ChptCheckboxItem {
  label: string
  value: string | number | boolean
  disabled?: boolean
}

export interface ChptCheckboxProps {
  /** v-model 值（選中的 value 陣列） */
  modelValue?: Array<string | number | boolean>
  /** 選項清單 */
  items?: ChptCheckboxItem[]
  /** 方框尺寸（Tailwind spacing 單位：4 = 16px） */
  size?: string
  /**
   * 勾選時的背景色（主題色名，例如 'success-solid'；會組成 bg-{color}，主題色名一定有產生）。
   * 沒給時用主題的 accent；建議不要給，讓深淺色模式自動正確
   */
  bgColor?: string
  /** 勾選時的邊框色（主題色名）；沒給時同 bgColor */
  borderColor?: string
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
  /** 顯示「全選」 */
  checkAll?: boolean
  /** 全選的文字（預設語系） */
  checkAllLabel?: string
  /** 最少勾幾個（0 = 不限） */
  min?: number
  /** 最多勾幾個（0 = 不限） */
  max?: number
  /** 群組的無障礙名稱 */
  ariaLabel?: string
}

const props = withDefaults(defineProps<ChptCheckboxProps>(), {
  modelValue: () => [],
  items: () => [],
  size: '4',
  bgColor: '',
  borderColor: '',
  errors: () => [],
  isLabelShow: true,
  labelSize: 'text-sm',
  labelColor: 'text-content-primary',
  direction: 'row',
  checkAll: false,
  checkAllLabel: undefined,
  min: 0,
  max: 0,
  ariaLabel: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Array<string | number | boolean>): void
  /** 使用者勾選 / 取消某個選項 */
  (e: 'click', item: ChptCheckboxItem): void
  /** 使用者勾選 / 取消某個選項後的值（程式改 v-model 不會觸發；全選也會觸發，item 為 null） */
  (e: 'change', value: Array<string | number | boolean>, item: ChptCheckboxItem | null): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.checkbox)
useKeepFocus()
const uid = useId()
const errorId = `${uid}-error`
const hintId = `${uid}-hint`
/** 群組的描述：上限提示與錯誤訊息 */
const describedBy = computed(() => [limitHint.value ? hintId : '', props.errors?.length ? errorId : ''].filter(Boolean).join(' ') || undefined)

/** 目前勾的；沒綁 v-model 時自己記著 */
const model = useOwnValue<Array<string | number | boolean>>(() => props.modelValue, (v) => emit('update:modelValue', v))

/** 按住 Shift 勾：從上一次勾的到這一個一起改 */
const range = useRangeCheck<ChptCheckboxItem['value']>(() => togglable.value.map((i) => i.value))

/** 照畫面上勾著沒決定要勾還是取消，不看原生勾選框：外面沒收下時，它可能還停在按下去的樣子 */
function toggle(item: ChptCheckboxItem): void {
  const { keys, on } = range.pick(item.value, (v) => ticked.value.has(v))
  // 一次勾一整段時一樣不超過 max、不少於 min
  const room = on ? (props.max > 0 ? props.max - count.value : Infinity) : props.min > 0 ? count.value - props.min : Infinity
  const changed = new Set(keys.filter((v) => ticked.value.has(v) !== on).slice(0, Math.max(0, room)))
  const next = on ? [...model.value, ...changed] : model.value.filter((v) => !changed.has(v))
  if (changed.size) model.value = next
  emit('click', item)
  if (changed.size) emit('change', next, item)
}

/**
 * 原本多了 `&& !item.disabled`：停用但已勾選的項目畫成沒勾，
 * 而底下的原生 input 其實是勾著的 —— 畫面與實際值不一致。停用只該變淡、不該改變勾選狀態。
 * （輸入框本身 opacity-0，焦點框改畫在外框上：has-[:focus-visible]）
 */
const isChecked = (item: ChptCheckboxItem): boolean => ticked.value.has(item.value)
/** ✅ 勾了兩千個時，不用每一個都從頭找一次 */
const ticked = computed(() => new Set(model.value))

const count = computed(() => model.value.length)
/** 停用、或受 min / max 限制而不能切換 */
function isLocked(item: ChptCheckboxItem): boolean {
  if (item.disabled) return true
  if (props.max > 0 && count.value >= props.max && !isChecked(item)) return true
  if (props.min > 0 && count.value <= props.min && isChecked(item)) return true
  return false
}

/**
 * 外觀：原本背景與尺寸都是把 prop 接成 class（bg-{bgColor}、w-{size}），Tailwind 掃描不到，
 * 預設的 primary 500 底色根本沒有產生 —— 勾選時方框是透明的、白色勾勾在白底上看不見。
 * 現在預設用主題 token，尺寸改用 inline style；自訂 bgColor 限主題色名（tailwind.config.js 的 safelist 保證會產生）。
 */
const custom = computed(() => !!props.bgColor)
function boxClass(on: boolean): string {
  if (!on) return 'bg-surface-primary border-stroke-default'
  return custom.value ? `bg-${props.bgColor} border-${props.borderColor || props.bgColor}` : 'bg-accent-solid border-accent-solid'
}
const checkClass = 'text-content-on-solid'
const checkBgClass = 'bg-content-on-solid'
const boxStyle = computed(() => {
  const n = Number(props.size)
  const rem = Number.isFinite(n) && n > 0 ? n * 0.25 : 1
  return { width: `${rem}rem`, height: `${rem}rem` }
})

// ---- 全選 ----
/** 全選會動到的選項：沒有停用的 */
const togglable = computed(() => props.items.filter((i) => !i.disabled))
const allState = computed<'none' | 'some' | 'all'>(() => {
  const n = togglable.value.filter(isChecked).length
  if (n === 0) return 'none'
  return n === togglable.value.length ? 'all' : 'some'
})
function toggleAll() {
  const values = new Set(togglable.value.map((i) => i.value))
  const keep = model.value.filter((v) => !values.has(v))
  if (allState.value === 'all') {
    // 全部取消（但保留 min 個）
    const next = props.min > 0 ? [...keep, ...togglable.value.filter(isChecked).slice(0, Math.max(0, props.min - keep.length)).map((i) => i.value)] : keep
    model.value = next
    emit('change', next, null)
  } else {
    let add = [...values]
    if (props.max > 0) add = add.slice(0, Math.max(0, props.max - keep.length))
    const next = [...keep, ...add]
    model.value = next
    emit('change', next, null)
  }
}

const limitHint = computed(() => {
  if (props.max > 0 && count.value >= props.max) return t.value.maxReached(props.max)
  return ''
})

/** label 樣式 */
function getLabelClasses(item: ChptCheckboxItem): Record<string, boolean | string> {
  return {
    'hover:opacity-80': !isLocked(item),
    [props.labelSize]: true,
    [props.labelColor]: true,
  }
}

// ---- 選項很多時 ----
const groupEl = useTemplateRef<HTMLElement>('groupEl')
const isColumn = computed(() => props.direction !== 'row')
const meter = useTextMeter(() => groupEl.value)
/** 最寬的是第幾個：它一直畫著，放在彈出的面板裡時，面板才不會跟著捲動忽寬忽窄 */
const widest = computed(() => {
  const measure = meter.value
  if (!measure || !isColumn.value || props.items.length <= WINDOW_OVER) return -1
  return widestAt(props.items, (item) => measure(String(item.label)))
})
// ✅ 直排上百個時（例如用某一欄的每一個值當選項）只畫看得到的附近；橫排會換行，一律全部畫
const shown = useRowWindow({
  rows: () => props.items,
  keyOf: (item) => String(item.value),
  box: () => groupEl.value,
  estimate: () => 36,
  keep: () => [widest.value],
  when: () => isColumn.value,
})

/** 方向 class */
const directionClass = computed(() => (isColumn.value ? 'flex-col' : 'flex-row flex-wrap items-center'))
</script>
