<template>
  <div
    ref="rootEl"
    class="flex min-w-0 flex-wrap items-center gap-2 focus:outline-none sr-only-parent"
    :tabindex="rootFocusable ? -1 : undefined"
    data-active-filters
  >
    <template v-if="props.items.length">
      <span v-if="props.showLabel" :id="labelId" class="shrink-0 text-sm text-content-secondary" data-active-filters-label>{{ labelText }}{{ t.separator }}</span>
      <ul class="flex min-w-0 flex-wrap items-center gap-2" role="list" :aria-label="props.showLabel ? undefined : labelText" :aria-labelledby="props.showLabel ? labelId : undefined">
        <li v-for="(item, i) in visibleItems" :key="item.key" class="flex min-w-0 max-w-full" data-active-filter :data-key="item.key">
          <button
            v-if="item.removable !== false"
            type="button"
            class="group inline-flex min-w-0 max-w-full items-center gap-1 rounded-full bg-accent-subtle pl-3 pr-1.5 text-accent-on-subtle hover:bg-accent-subtle-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-1"
            :class="SIZE[props.size]"
            :aria-label="t.remove(chipText(item))"
            :title="t.remove(chipText(item))"
            v-tap-guard="false"
            data-active-filter-remove
            @click="remove(item, i)"
          >
            <span class="min-w-0 truncate">
              <span v-if="item.label">{{ item.label }}{{ t.separator }}</span><span class="font-medium">{{ item.value }}</span>
            </span>
            <span class="material-symbols-outlined shrink-0 rounded-full text-base leading-none group-hover:bg-accent-solid group-hover:text-white" aria-hidden="true">close</span>
          </button>
          <span v-else class="inline-flex min-w-0 max-w-full items-center rounded-full bg-surface-tertiary px-3 text-content-secondary" :class="SIZE[props.size]" data-active-filter-fixed>
            <span class="min-w-0 truncate">
              <span v-if="item.label">{{ item.label }}{{ t.separator }}</span><span class="font-medium text-content-primary">{{ item.value }}</span>
            </span>
          </span>
        </li>
        <li v-if="hiddenCount || expanded" class="flex">
          <button
            type="button"
            class="inline-flex items-center rounded-full px-2 text-sm font-medium text-accent hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :class="SIZE[props.size]"
            :aria-expanded="expanded"
            data-active-filters-more
            @click="expanded = !expanded"
          >
            {{ expanded ? t.less : t.more(hiddenCount) }}
          </button>
        </li>
      </ul>
      <button
        v-if="showClear"
        ref="clearBtn"
        type="button"
        class="inline-flex items-center rounded-md px-2 text-sm font-medium text-content-secondary underline-offset-2 hover:text-content-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="SIZE[props.size]"
        data-active-filters-clear
        @click="clearAll"
      >
        {{ props.clearText ?? t.clearAll }}
      </button>
      <slot name="extra" />
    </template>
    <span class="sr-only" aria-live="polite" data-active-filters-live>{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptActiveFilters — 已套用的篩選
 *
 * 清單上方一排「產線：SMT-1 ✕」，一眼看出現在套了哪些條件，點一下就拿掉：
 * ```vue
 * <ChptActiveFilters
 *   :items="[
 *     { key: 'line', label: '產線', value: 'SMT-1' },
 *     { key: 'status:abnormal', label: '狀態', value: '異常' },
 *     { key: 'plant', label: '廠區', value: '竹科', removable: false },
 *   ]"
 *   return-focus="#wo-search"
 *   @remove="(item) => clearFilter(item.key)"
 *   @clear="resetFilters"
 * />
 * ```
 * - 每個條件是一顆按鈕，名稱是「移除篩選：產線 SMT-1」；removable: false 的條件只顯示、不能移除（例如權限限定的廠區）
 * - 可移除的條件有 clearMin（預設 2）個以上時顯示「清除全部」
 * - max：最多顯示幾個，其餘收成「還有 N 個」，點開展開
 * - 移除後焦點移到下一個條件（沒有就上一個、再沒有就「清除全部」），全部清掉時移到 returnFocus（例如搜尋框）；並禮貌報讀「已移除篩選」
 * - 也支援 v-model:items：移除時直接送出剩下的條件
 * - 沒有條件時什麼都不顯示（不佔空間）
 */
import { computed, nextTick, ref, useId } from 'vue'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import type { ComponentSize } from '../shared/types/ui.types'
import { giveFocus, useKeepFocus } from '../shared/useKeepFocus'

defineOptions({ name: 'ChptActiveFilters' })

export interface ActiveFilterItem {
  /** 唯一識別（同一欄位多個值時用 'line:SMT-1' 之類） */
  key: string
  /** 欄位名稱（產線）；可省略 */
  label?: string
  /** 顯示的值（SMT-1） */
  value: string
  /** 可以移除（預設 true） */
  removable?: boolean
}

const props = withDefaults(
  defineProps<{
    items?: ActiveFilterItem[]
    /** 最多顯示幾個，其餘收起；0 = 全部顯示 */
    max?: number
    /** 可移除的條件有幾個以上才顯示「清除全部」；0 = 不顯示 */
    clearMin?: number
    /** 前面顯示「篩選：」 */
    showLabel?: boolean
    label?: string
    clearText?: string
    /** 全部清掉後焦點移到哪裡（CSS 選擇器、元素，或回傳元素的函式） */
    returnFocus?: string | HTMLElement | (() => HTMLElement | null | undefined)
    size?: ComponentSize
  }>(),
  {
    items: () => [],
    max: 0,
    clearMin: 2,
    showLabel: true,
    label: undefined,
    clearText: undefined,
    returnFocus: undefined,
    size: 'md',
  },
)

const emit = defineEmits<{
  /** 移除一個條件 */
  (e: 'remove', item: ActiveFilterItem): void
  /** 按「清除全部」（只會移除 removable 的條件） */
  (e: 'clear', removed: ActiveFilterItem[]): void
  /** v-model:items */
  (e: 'update:items', items: ActiveFilterItem[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.activeFilters)
useKeepFocus()
const labelText = computed(() => props.label ?? t.value.label)
const labelId = `chpt-active-filters-${useId()}`

const SIZE: Record<ComponentSize, string> = {
  xs: 'h-6 text-xs',
  sm: 'h-7 text-xs',
  md: 'h-8 text-sm',
  lg: 'h-9 text-sm',
  xl: 'h-10 text-base',
}

const chipText = (item: ActiveFilterItem): string => (item.label ? `${item.label} ${item.value}` : item.value)

const expanded = ref(false)
const visibleItems = computed(() => (props.max > 0 && !expanded.value ? props.items.slice(0, props.max) : props.items))
const hiddenCount = computed(() => Math.max(0, props.items.length - visibleItems.value.length))
const removable = computed(() => props.items.filter((it) => it.removable !== false))
const showClear = computed(() => props.clearMin > 0 && removable.value.length >= props.clearMin)

// ---- 報讀 ----
const announcement = ref('')
function announce(text: string): void {
  // 先清空再填，相同文字也會再報讀一次
  announcement.value = ''
  void nextTick(() => {
    announcement.value = text
  })
}

// ---- 焦點 ----
const rootEl = ref<HTMLElement | null>(null)
const clearBtn = ref<HTMLButtonElement | null>(null)
const rootFocusable = ref(false)

function resolveReturnFocus(): HTMLElement | null {
  const target = props.returnFocus
  if (!target) return null
  if (typeof target === 'string') return document.querySelector<HTMLElement>(target)
  if (typeof target === 'function') return target() ?? null
  return target
}

/** 焦點掉了（按鈕被移除）才接手；父層自己把焦點放到別處就不搶 */
function focusLost(): boolean {
  const active = document.activeElement
  return !active || active === document.body || active === rootEl.value
}

function focusFallback(): void {
  const target = resolveReturnFocus()
  if (target) {
    giveFocus(target)
    return
  }
  // 沒有指定：焦點留在元件上（不要掉回頁面最上面）
  rootFocusable.value = true
  void nextTick(() => rootEl.value?.focus())
}

/**
 * 都取消了：馬上把焦點放到 returnFocus
 *
 * 🔧 放在表格這些元件裡面時，外層的 useKeepFocus 再過一輪就會把不見的焦點交給旁邊的（欄名），再按一次 Enter 變成排序
 */
async function settledFirst(): Promise<boolean> {
  await nextTick()
  if (removable.value.length || !focusLost() || !resolveReturnFocus()) return false
  focusFallback()
  return true
}

async function remove(item: ActiveFilterItem, index: number): Promise<void> {
  const rest = props.items.filter((it) => it.key !== item.key)
  emit('remove', item)
  emit('update:items', rest)
  announce(t.value.removed(chipText(item)))
  if (await settledFirst()) return
  await nextTick()
  if (!focusLost()) return
  const buttons = [...(rootEl.value?.querySelectorAll<HTMLElement>('[data-active-filter-remove]') ?? [])]
  const next = buttons[Math.min(index, buttons.length - 1)]
  if (next) next.focus()
  else if (clearBtn.value) clearBtn.value.focus()
  else focusFallback()
}

async function clearAll(): Promise<void> {
  const removed = removable.value
  const rest = props.items.filter((it) => it.removable === false)
  emit('clear', removed)
  emit('update:items', rest)
  expanded.value = false
  announce(t.value.cleared)
  if (await settledFirst()) return
  await nextTick()
  if (!focusLost()) return
  focusFallback()
}

defineExpose({
  /** 把焦點放到第一個可移除的條件 */
  focus: () => rootEl.value?.querySelector<HTMLElement>('[data-active-filter-remove]')?.focus(),
})
</script>
