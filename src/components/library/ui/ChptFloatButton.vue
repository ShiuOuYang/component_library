<template>
  <div
    ref="root"
    class="z-40 flex gap-3"
    :class="[props.strategy === 'fixed' ? 'fixed' : 'absolute', FLEX[dir], rootAlign]"
    :style="positionStyle"
    data-float-button
    :data-open="open"
    @keydown="onKeydown"
    @focusout="onFocusOut"
  >
    <button
      ref="trigger"
      type="button"
      v-bind="$attrs"
      class="inline-flex shrink-0 items-center justify-center rounded-full shadow-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-primary"
      :class="[SIZE[props.size], VARIANT[props.variant]]"
      :aria-label="mainLabel"
      :title="props.items.length ? undefined : mainLabel"
      :aria-haspopup="props.items.length ? 'menu' : undefined"
      :aria-expanded="props.items.length ? open : undefined"
      :aria-controls="props.items.length ? menuId : undefined"
      data-float-trigger
      @click="onTriggerClick"
    >
      <slot name="icon" :open="open">
        <ChptIcon
          :size="ICON[props.size]"
          color="current"
          class="transition-transform duration-200 motion-reduce:transition-none"
          :class="props.items.length && open && props.icon === 'add' ? 'rotate-45' : ''"
        >{{ props.icon }}</ChptIcon>
      </slot>
    </button>

    <Transition
      enter-active-class="transition duration-150 motion-reduce:transition-none"
      :enter-from-class="`opacity-0 ${ENTER_FROM[dir]}`"
      leave-active-class="transition duration-100 motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
    <ul
      v-if="props.items.length"
      ref="menu"
      v-show="open"
      :id="menuId"
      role="menu"
      :aria-label="mainLabel"
      :aria-orientation="dir === 'up' || dir === 'down' ? 'vertical' : 'horizontal'"
      class="flex gap-2"
      :class="[LIST[dir], listPad]"
      data-float-menu
    >
      <li v-for="(item, i) in props.items" :key="item.key" role="none" class="flex" :class="vertical ? itemJustify : ''">
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          :aria-disabled="item.disabled || undefined"
          :aria-label="labelsVisible ? undefined : item.label"
          :title="labelsVisible ? undefined : item.label"
          class="group flex items-center gap-2 rounded-full focus:outline-none"
          :class="[itemRowClass, item.disabled ? 'cursor-not-allowed opacity-50' : '']"
          :data-float-item="item.key"
          @click="select(item)"
          @focus="activeIndex = i"
        >
          <span
            class="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-stroke-light bg-surface-primary text-content-secondary shadow-md transition-colors group-hover:bg-surface-secondary group-hover:text-content-primary group-focus-visible:ring-2 group-focus-visible:ring-stroke-focus"
            aria-hidden="true"
          >
            <ChptIcon v-if="item.icon" :size="20" color="current">{{ item.icon }}</ChptIcon>
            <span v-else class="text-sm font-medium">{{ item.label.slice(0, 1) }}</span>
          </span>
          <span
            v-if="labelsVisible"
            class="whitespace-nowrap rounded-md bg-surface-primary px-2 py-1 text-sm text-content-primary shadow-md ring-1 ring-stroke-light group-focus-visible:ring-2 group-focus-visible:ring-stroke-focus"
          >{{ item.label }}</span>
        </button>
      </li>
    </ul>
    </Transition>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFloatButton — 懸浮按鈕（快捷動作）
 *
 * 固定在畫面角落的主要按鈕；有 items 時點開展開成一串快捷動作（speed dial）。
 * - 沒有 items：就是一顆一般按鈕，送出 click
 * - 有 items：主按鈕 aria-haspopup="menu" + aria-expanded；選單 role="menu"，每項 role="menuitem"
 * - 鍵盤：Enter / Space / 方向鍵開啟並聚焦第一項；方向鍵沿展開方向移動（Home / End）；
 *   Esc 收合並回到主按鈕；Tab 離開時自動收合
 * - 點選項目或點外面會收合；選了項目後焦點回到主按鈕
 * - 位置可放四個角，自動加上手機安全區（瀏海、底部橫條）
 */
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useActiveItem } from '../shared/useActiveItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isShortcut } from '../shared/typing'

export interface FloatButtonItem {
  /** 識別值 */
  key: string | number
  /** 名稱（顯示文字與輔助科技名稱） */
  label: string
  /** 圖示（Material Symbols 名稱）；沒給時顯示名稱第一個字 */
  icon?: string
  /** 停用 */
  disabled?: boolean
}

type Placement = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
type Direction = 'up' | 'down' | 'left' | 'right'

defineOptions({ name: 'ChptFloatButton', inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** 快捷動作；空陣列時主按鈕就是一般按鈕 */
    items?: FloatButtonItem[]
    /** 主按鈕名稱；預設語系「快捷動作」 */
    label?: string
    /** 主按鈕圖示；預設 add（展開時轉 45° 變成 ✕） */
    icon?: string
    /** 位置 */
    placement?: Placement
    /** 與邊緣的距離（px） */
    offsetX?: number
    offsetY?: number
    /** 展開方向；預設依位置（下方往上、上方往下） */
    direction?: Direction
    /** 項目旁顯示文字標籤；false 時只顯示圖示（名稱改放 aria-label / title） */
    showLabels?: boolean
    /** fixed：固定在視窗；absolute：放在定位容器內 */
    strategy?: 'fixed' | 'absolute'
    /** 主按鈕尺寸 */
    size?: 'md' | 'lg'
    /** 主按鈕配色 */
    variant?: 'primary' | 'neutral'
    /** 展開狀態（v-model:open） */
    open?: boolean
  }>(),
  {
    items: () => [],
    label: '',
    icon: 'add',
    placement: 'bottom-right',
    offsetX: 24,
    offsetY: 24,
    direction: undefined,
    showLabels: true,
    strategy: 'fixed',
    size: 'lg',
    variant: 'primary',
    open: undefined,
  },
)

const emit = defineEmits<{
  /** 沒有 items 時點主按鈕 */
  click: [event: MouseEvent]
  /** 選了某個快捷動作 */
  select: [item: FloatButtonItem]
  'update:open': [open: boolean]
}>()

const i18n = useLocale()
useKeepFocus()
const mainLabel = computed(() => props.label || i18n.value.floatButton.label)
const menuId = `chpt-float-menu-${useId()}`

const rootEl = useTemplateRef<HTMLElement>('root')
const triggerEl = useTemplateRef<HTMLButtonElement>('trigger')
const menuEl = useTemplateRef<HTMLElement>('menu')

// ---- 開關（受控 / 非受控皆可） ----
const inner = ref(false)
const open = computed(() => (props.open ?? inner.value) && props.items.length > 0)
function setOpen(v: boolean) {
  if (v === open.value) return
  inner.value = v
  emit('update:open', v)
}

// ---- 位置與方向 ----
const dir = computed<Direction>(() => props.direction ?? (props.placement.startsWith('top') ? 'down' : 'up'))
const positionStyle = computed(() => {
  const [v, h] = props.placement.split('-') as ['top' | 'bottom', 'left' | 'right']
  const safe = props.strategy === 'fixed'
  return {
    [v]: safe ? `calc(${props.offsetY}px + env(safe-area-inset-${v}, 0px))` : `${props.offsetY}px`,
    [h]: safe ? `calc(${props.offsetX}px + env(safe-area-inset-${h}, 0px))` : `${props.offsetX}px`,
  }
})
/** 外層排列：主按鈕永遠在角落，選單往展開方向長 */
const FLEX: Record<Direction, string> = {
  up: 'flex-col-reverse',
  down: 'flex-col',
  left: 'flex-row-reverse',
  right: 'flex-row',
}
/** 第一項最靠近主按鈕 */
const LIST: Record<Direction, string> = {
  up: 'flex-col-reverse',
  down: 'flex-col',
  left: 'flex-row-reverse',
  right: 'flex-row',
}
const ENTER_FROM: Record<Direction, string> = { up: 'translate-y-2', down: '-translate-y-2', left: 'translate-x-2', right: '-translate-x-2' }
const vertical = computed(() => dir.value === 'up' || dir.value === 'down')
/** 橫向展開時只顯示圖示（名稱放 aria-label / title），文字標籤只在直向展開時顯示 */
const labelsVisible = computed(() => props.showLabels && vertical.value)
const isRight = computed(() => props.placement.endsWith('right'))
/** 直向：靠角落那一側對齊；橫向：置中對齊主按鈕 */
const rootAlign = computed(() => (vertical.value ? (isRight.value ? 'items-end' : 'items-start') : 'items-center'))
/** 文字標籤放在靠畫面中間的那一側，才不會超出視窗 */
const itemRowClass = computed(() => (isRight.value ? 'flex-row-reverse' : 'flex-row'))
const itemJustify = computed(() => (isRight.value ? 'justify-end' : 'justify-start'))
/** 項目圓鈕（40px）的中心對齊主按鈕中心 */
const listPad = computed(() => {
  if (!vertical.value) return ''
  const lg = props.size === 'lg'
  if (isRight.value) return lg ? 'pr-2' : 'pr-1'
  return lg ? 'pl-2' : 'pl-1'
})

const SIZE = { md: 'size-12', lg: 'size-14' }
const ICON = { md: 24, lg: 28 }
const VARIANT = {
  primary: 'bg-accent-solid text-white hover:bg-accent-solid-hover',
  neutral: 'border border-stroke-light bg-surface-primary text-content-primary hover:bg-surface-secondary',
}

// ---- 焦點 ----
/** 停在哪一項：項目更新後它不見了，方向鍵從原本的位置接著走 */
const active = useActiveItem(() => props.items, { keyOf: (item) => item.key, back: { box: () => menuEl.value, focus: focusItem } })
const activeIndex = active.index
/** 照畫面上的順序找 */
function focusItem(i: number) {
  menuEl.value?.querySelectorAll<HTMLElement>('[role="menuitem"]')[i]?.focus()
}

async function openAndFocus(index = 0) {
  setOpen(true)
  await nextTick()
  focusItem(index)
}

function close(returnFocus: boolean) {
  setOpen(false)
  if (returnFocus) triggerEl.value?.focus()
}

function onTriggerClick(e: MouseEvent) {
  if (!props.items.length) {
    emit('click', e)
    return
  }
  if (open.value) close(false)
  else if (e.detail === 0) void openAndFocus(0) // 鍵盤 Enter / Space 觸發的 click
  else setOpen(true)
}

function select(item: FloatButtonItem) {
  if (item.disabled) return
  emit('select', item)
  close(true)
}

const NEXT: Record<Direction, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
const PREV: Record<Direction, string> = { up: 'ArrowDown', down: 'ArrowUp', left: 'ArrowRight', right: 'ArrowLeft' }

function onKeydown(e: KeyboardEvent) {
  if (isShortcut(e)) return
  if (!props.items.length) return
  const onTrigger = e.target === triggerEl.value
  const next = NEXT[dir.value]
  const prev = PREV[dir.value]
  if (e.key === 'Escape' && open.value) {
    e.preventDefault()
    e.stopPropagation()
    close(true)
    return
  }
  if (onTrigger) {
    if (e.key === next || e.key === prev) {
      e.preventDefault()
      void openAndFocus(e.key === next ? 0 : props.items.length - 1)
    }
    return
  }
  if (!menuEl.value?.contains(e.target as Node)) return
  if (e.key === next) focusItem(active.next(1))
  else if (e.key === prev) focusItem(active.next(-1))
  else if (e.key === 'Home') focusItem(0)
  else if (e.key === 'End') focusItem(props.items.length - 1)
  else return
  e.preventDefault()
}

/** Tab 離開或點到別處：焦點離開整個元件就收合 */
function onFocusOut(e: FocusEvent) {
  const to = e.relatedTarget as Node | null
  if (open.value && to && !rootEl.value?.contains(to)) setOpen(false)
}

function onDocPointerDown(e: PointerEvent) {
  if (open.value && !rootEl.value?.contains(e.target as Node)) setOpen(false)
}
watch(
  open,
  (v) => {
    if (typeof document === 'undefined') return
    if (v) document.addEventListener('pointerdown', onDocPointerDown, true)
    else document.removeEventListener('pointerdown', onDocPointerDown, true)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  if (typeof document !== 'undefined') document.removeEventListener('pointerdown', onDocPointerDown, true)
})

defineExpose({
  /** 展開並聚焦第一項 */
  open: () => openAndFocus(0),
  /** 收合 */
  close: () => close(false),
})
</script>
