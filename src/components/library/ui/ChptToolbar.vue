<template>
  <div
    ref="root"
    role="toolbar"
    :aria-label="props.label || t.label"
    aria-orientation="horizontal"
    class="relative flex min-w-0 items-center gap-1"
    :class="props.overflow ? 'flex-nowrap' : 'flex-wrap'"
    data-chpt-toolbar
    @keydown="onKeydown"
    @focusin="onFocusIn"
  >
    <template v-for="(item, i) in visibleItems" :key="keyOf(item, i)">
      <span v-if="item.divided && i > 0" role="separator" aria-orientation="vertical" class="mx-1 h-5 w-px shrink-0 bg-stroke-light"></span>
      <button
        :ref="(el) => setButton(el, i)"
        type="button"
        :tabindex="i === focusIndex ? 0 : -1"
        v-disabled="item.disabled"
        :aria-label="item.iconOnly ? item.label : undefined"
        :title="item.iconOnly ? item.label : undefined"
        :class="buttonClass(item)"
        data-toolbar-item
        @click="choose(item)"
      >
        <ChptIcon v-if="item.icon" :size="18" color="current" aria-hidden="true">{{ item.icon }}</ChptIcon>
        <span v-if="!item.iconOnly">{{ item.label }}</span>
      </button>
    </template>

    <ChptDropdown
      v-if="overflowItems.length"
      :items="overflowDropdownItems"
      :placement="morePlacement"
      :size="props.size"
      @select="onOverflowSelect"
      @open="placeMenu"
    >
      <template #trigger="{ toggle, attrs, onKeydown: onTriggerKeydown }">
        <button
          :ref="(el) => setButton(el, visibleItems.length)"
          v-bind="attrs"
          type="button"
          :tabindex="focusIndex === visibleItems.length ? 0 : -1"
          :aria-label="t.more"
          :title="t.more"
          :class="buttonClass({ label: t.more, iconOnly: true })"
          data-toolbar-more
          @click="toggle"
          @keydown="onTriggerKeydown"
        >
          <ChptIcon :size="18" color="current" aria-hidden="true">more_horiz</ChptIcon>
        </button>
      </template>
    </ChptDropdown>

    <!-- 量寬度用：與上面相同的按鈕，看不見、不可操作，也不在無障礙樹上。
         外面包一層 0×0 + overflow:hidden，不然絕對定位的副本會算進捲動範圍、撐出橫向捲軸 -->
    <div v-if="props.overflow" class="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 overflow-hidden" aria-hidden="true" inert>
    <div ref="measure" class="flex w-max items-center gap-1 whitespace-nowrap">
      <template v-for="(item, i) in props.items" :key="`m-${keyOf(item, i)}`">
        <span v-if="item.divided && i > 0" class="mx-1 h-5 w-px shrink-0" data-measure-divider></span>
        <span :class="buttonClass(item)" data-measure-item>
          <ChptIcon v-if="item.icon" :size="18" color="current">{{ item.icon }}</ChptIcon>
          <span v-if="!item.iconOnly">{{ item.label }}</span>
        </span>
      </template>
      <span :class="buttonClass({ label: '', iconOnly: true })" data-measure-more>
        <ChptIcon :size="18" color="current">more_horiz</ChptIcon>
      </span>
    </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type ComponentPublicInstance } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptDropdown, { type DropdownItem } from './ChptDropdown.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isShortcut } from '../shared/typing'

/**
 * ChptToolbar（CHPT 主題） - 響應式工具列
 *
 * 一排動作按鈕（表格上方的操作、看板頁首、編輯器工具列）。寬度不夠時，
 * 放不下的按鈕自動收進最後的「更多」選單，手機上不會擠成好幾行或溢出。
 *
 * 鍵盤照 WAI-ARIA toolbar：
 *   - 整排只佔一個 Tab 停留點（roving tabindex），← → 移動（略過停用、頭尾循環），Home / End 跳到頭尾
 *   - 「更多」也在輪替裡；在它上面按 ↓ / Enter 開選單，選單內的操作同 ChptDropdown
 *   - 再次 Tab 進來時回到上次停留的按鈕
 *
 * 只有圖示的按鈕（iconOnly）以 label 當名稱並顯示 title 提示。
 */

export interface ToolbarItem {
  key?: string | number
  label: string
  /** Material Symbols 圖示 */
  icon?: string
  /** 只顯示圖示（label 當名稱） */
  iconOnly?: boolean
  disabled?: boolean
  /** 危險動作（紅色） */
  danger?: boolean
  /** 主要動作（實心強調色） */
  primary?: boolean
  /** 在這一項前面畫分隔線 */
  divided?: boolean
}

interface ChptToolbarProps {
  items: ToolbarItem[]
  /** 工具列名稱（預設取語系「工具列」） */
  label?: string
  size?: 'sm' | 'md'
  /** 放不下時收進「更多」；false 則換行 */
  overflow?: boolean
  /** 「更多」選單往哪邊展開；工具列貼在畫面底部時用 top */
  menuSide?: 'bottom' | 'top'
}

const props = withDefaults(defineProps<ChptToolbarProps>(), {
  label: '',
  size: 'sm',
  overflow: true,
  menuSide: 'bottom',
})

const emit = defineEmits<{
  /** 按了某個動作（不論在工具列上或「更多」選單裡） */
  (e: 'action', item: ToolbarItem): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.toolbar)
useKeepFocus()

const keyOf = (item: ToolbarItem, i: number) => item.key ?? `${i}-${item.label}`

function buttonClass(item: Pick<ToolbarItem, 'label' | 'iconOnly' | 'danger' | 'primary'>): string {
  const size = props.size === 'md' ? 'h-control-md text-base' : 'h-control-sm text-sm'
  const pad = item.iconOnly ? (props.size === 'md' ? 'w-control-md justify-center' : 'w-control-sm justify-center') : 'px-2.5'
  const tone = item.primary
    ? 'bg-accent-solid text-white hover:bg-accent-solid-hover'
    : item.danger
      ? 'text-danger hover:bg-danger-subtle'
      : 'text-content-primary hover:bg-surface-tertiary'
  return [
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus',
    'disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:bg-transparent aria-disabled:bg-transparent disabled:text-content-disabled aria-disabled:text-content-disabled',
    size,
    pad,
    tone,
  ].join(' ')
}

// ---- 放得下幾個 ----
const root = ref<HTMLElement | null>(null)
const measure = ref<HTMLElement | null>(null)
const visibleCount = ref(props.items.length)

function recompute(): void {
  if (!props.overflow) {
    visibleCount.value = props.items.length
    return
  }
  const box = root.value
  const m = measure.value
  if (!box || !m) return
  const available = box.clientWidth
  const gap = 4
  // 每一項的寬度（含它前面的分隔線）
  const widths: number[] = []
  let divider = 0
  for (const el of Array.from(m.children) as HTMLElement[]) {
    if (el.hasAttribute('data-measure-divider')) divider = el.offsetWidth + 8 + gap // mx-1 × 2
    else if (el.hasAttribute('data-measure-item')) {
      widths.push(el.offsetWidth + gap + divider)
      divider = 0
    }
  }
  const moreEl = m.querySelector<HTMLElement>('[data-measure-more]')
  const total = widths.reduce((a, b) => a + b, 0) - gap
  if (total <= available) {
    visibleCount.value = props.items.length
    return
  }
  const room = available - (moreEl?.offsetWidth ?? 32)
  let used = 0
  let n = 0
  for (const w of widths) {
    if (used + w > room) break
    used += w
    n++
  }
  visibleCount.value = n
}

const visibleItems = computed(() => props.items.slice(0, visibleCount.value))
const overflowItems = computed(() => props.items.slice(visibleCount.value))
const overflowDropdownItems = computed<DropdownItem[]>(() =>
  overflowItems.value.map((item, i) => ({
    key: keyOf(item, visibleCount.value + i),
    label: item.label,
    icon: item.icon,
    disabled: item.disabled,
    danger: item.danger,
    divided: item.divided,
  })),
)
function onOverflowSelect(dd: DropdownItem): void {
  const item = overflowItems.value.find((it, i) => keyOf(it, visibleCount.value + i) === dd.key)
  if (item) choose(item)
}

/**
 * 選單預設與「更多」右緣對齊往左展開；「更多」左邊放不下選單（窄容器、手機）時改成往右展開，
 * 不然選單會跑出螢幕左緣。選單最小寬度 10rem。
 */
const moreAlign = ref<'start' | 'end'>('end')
const morePlacement = computed(() => `${props.menuSide}-${moreAlign.value}` as const)
function placeMenu(): void {
  const trigger = buttons[visibleItems.value.length]
  if (!trigger) return
  const menuWidth = 10 * parseFloat(getComputedStyle(document.documentElement).fontSize || '16')
  moreAlign.value = trigger.getBoundingClientRect().right - menuWidth < 8 ? 'start' : 'end'
}

function choose(item: ToolbarItem): void {
  if (item.disabled) return
  emit('action', item)
}

// ---- roving tabindex ----
const buttons: (HTMLElement | null)[] = []
function setButton(el: Element | ComponentPublicInstance | null, i: number): void {
  buttons[i] = (el as HTMLElement | null) ?? null
}
/** 可聚焦的位置：可用的按鈕 + 「更多」（索引 = visibleItems.length） */
const enabledSlots = computed(() => {
  const slots = visibleItems.value.flatMap((item, i) => (item.disabled ? [] : [i]))
  if (overflowItems.value.length) slots.push(visibleItems.value.length)
  return slots
})
const focusIndex = ref(0)
// 停留點一定要落在可用的位置上，否則整排 Tab 不進來
watch(
  enabledSlots,
  (slots) => {
    if (!slots.includes(focusIndex.value)) focusIndex.value = slots[0] ?? 0
  },
  { immediate: true },
)

function onFocusIn(event: FocusEvent): void {
  const i = buttons.indexOf(event.target as HTMLElement)
  if (i !== -1 && enabledSlots.value.includes(i)) focusIndex.value = i
}

function focusSlot(i: number): void {
  focusIndex.value = i
  buttons[i]?.focus()
}

function onKeydown(event: KeyboardEvent): void {
  // 「更多」選單裡的按鍵（方向鍵、Home / End）歸選單處理
  if (isShortcut(event)) return
  if ((event.target as HTMLElement).closest('[role="menu"]')) return
  const slots = enabledSlots.value
  if (!slots.length) return
  const pos = Math.max(0, slots.indexOf(focusIndex.value))
  let next: number | null = null
  if (event.key === 'ArrowRight') next = slots[(pos + 1) % slots.length]
  else if (event.key === 'ArrowLeft') next = slots[(pos - 1 + slots.length) % slots.length]
  else if (event.key === 'Home') next = slots[0]
  else if (event.key === 'End') next = slots[slots.length - 1]
  if (next === null) return
  event.preventDefault()
  focusSlot(next)
}

// ---- 量測時機 ----
let ro: ResizeObserver | null = null
onMounted(() => {
  recompute()
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => recompute())
    if (root.value) ro.observe(root.value)
    if (measure.value) ro.observe(measure.value)
  }
  // 圖示字型載入後寬度會變
  void document.fonts?.ready?.then(() => recompute())
})
onBeforeUnmount(() => ro?.disconnect())
watch(
  () => [props.items, props.size, props.overflow],
  () => nextTick(recompute),
  { deep: true },
)

defineExpose({ recompute })
</script>
