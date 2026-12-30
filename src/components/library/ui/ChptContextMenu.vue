<template>
  <div
    ref="targetRef"
    v-bind="$attrs"
    :class="props.disabled ? '' : 'pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]'"
    @pointerdown="onPress"
    @click.capture="onTargetClick"
    @contextmenu="onContextMenu"
    @keydown="onTargetKeydown"
  >
    <slot />
  </div>

  <Teleport :to="teleportTo">
    <div
      v-for="(level, li) in levels"
      :id="`${uid}-menu-${li}`"
      :key="li"
      ref="menus"
      v-top-layer
      v-tap-guard
      role="menu"
      tabindex="-1"
      :aria-label="li === 0 ? props.label || t.label : level.parentLabel"
      class="fixed z-dropdown min-w-[11rem] max-w-[20rem] overflow-auto rounded-lg border border-stroke-light bg-surface-primary py-1 shadow-lg focus:outline-none"
      :style="{ left: `${level.x}px`, top: `${level.y}px`, maxHeight: `${room.bottom - room.top - MARGIN * 2}px`, visibility: level.placed ? 'visible' : 'hidden' }"
      :data-menu-level="li"
      @keydown="onMenuKeydown($event, li)"
      @contextmenu.prevent
    >
      <template v-for="(item, index) in level.items" :key="itemKey(item, index)">
        <div v-if="item.divided && index > 0" role="separator" class="my-1 h-px bg-stroke-light"></div>
        <button
          type="button"
          :role="item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'"
          tabindex="-1"
          :aria-checked="item.checked === undefined ? undefined : item.checked"
          :aria-disabled="item.disabled ? 'true' : undefined"
          :aria-haspopup="item.children?.length ? 'menu' : undefined"
          :aria-expanded="item.children?.length ? levels[li + 1]?.parentIndex === index : undefined"
          :aria-controls="item.children?.length && levels[li + 1]?.parentIndex === index ? `${uid}-menu-${li + 1}` : undefined"
          class="flex h-8 w-full items-center gap-2 px-3 text-left text-sm transition-colors focus:outline-none"
          :class="[
            item.disabled
              ? 'cursor-not-allowed text-content-disabled'
              : item.danger
                ? 'text-danger hover:bg-danger-subtle focus:bg-danger-subtle'
                : 'text-content-primary hover:bg-surface-tertiary focus:bg-surface-tertiary',
            levels[li + 1]?.parentIndex === index ? 'bg-surface-tertiary' : '',
          ]"
          :data-item="item.key ?? index"
          @click="long.late() || activate(li, index)"
          @mouseenter="onItemHover(li, index)"
        >
          <span class="inline-flex w-4 shrink-0 justify-center" aria-hidden="true">
            <ChptIcon v-if="item.checked" :size="16" color="current">check</ChptIcon>
            <ChptIcon v-else-if="item.icon" :size="16" color="current">{{ item.icon }}</ChptIcon>
          </span>
          <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
          <span v-if="item.shortcut" class="text-xs text-content-tertiary">{{ item.shortcut }}</span>
          <ChptIcon v-if="item.children?.length" :size="16" color="current" aria-hidden="true">chevron_right</ChptIcon>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<script lang="ts">
/** 已經打開選單的事件（右鍵、選單鍵）：選單包著選單時，只開最裡面的那個 */
const TAKEN = new WeakSet<Event>()
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { isTouch, useLongPress } from '../shared/touchDrag'
import { visibleArea } from '../shared/visibleArea'
import { isShortcut } from '../shared/typing'
import type { DropdownItem } from './ChptDropdown.vue'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptContextMenu（CHPT 主題） - 右鍵選單
 *
 * 包住目標區域（表格、樹、畫布…），在上面按右鍵、用手指長按、或在目標裡按 Shift+F10 / 選單鍵時，在游標（或焦點元素）旁打開選單。
 * - 項目格式沿用 ChptDropdown 的 DropdownItem，另外可以有 children（子選單）與 checked（勾選項）
 * - select 事件會帶回右鍵點到的元素（target）：表格裡可以從 target.closest('tr') 知道是哪一列
 * - 超出視窗時往內移；子選單放在右側，右邊放不下時改放左側
 * - 點外面、把點到的東西捲走時關閉；頁面別處捲動、資料更新不會關
 * - 鍵盤照 WAI-ARIA menu：↓ ↑ Home End 移動（略過停用）、→ / Enter 開子選單、← 關子選單、Enter / 空白鍵執行、Escape 關一層、Tab 全關
 * - 關閉時焦點還給打開前的元素，不捲頁面；那個元素已經不在了就還給它外面那一層
 *
 * 🔧 Windows 的選單鍵放開時，瀏覽器還會在焦點上送一次 contextmenu，那時焦點已經在選單裡：
 *    選單上也要擋，不然瀏覽器自己的選單會蓋在上面
 */

export interface ContextMenuItem extends DropdownItem {
  /** 子選單 */
  children?: ContextMenuItem[]
  /** 勾選項：true / false 時顯示成可勾選的項目（menuitemcheckbox） */
  checked?: boolean
}

export interface ContextMenuContext {
  /** 右鍵點到的元素（鍵盤打開時是當時的焦點元素） */
  target: Element | null
  /** 選單打開的位置（視窗座標） */
  x: number
  y: number
}

export interface ChptContextMenuProps {
  items: ContextMenuItem[]
  /** 停用：右鍵照瀏覽器預設 */
  disabled?: boolean
  /** 選單的無障礙名稱 */
  label?: string
  /**
   * 打開前呼叫；回傳 false 不打開（例如右鍵點在空白處時）。
   * 可以回傳新的項目陣列，依點到的位置換選單內容
   */
  beforeOpen?: (ctx: ContextMenuContext) => boolean | ContextMenuItem[] | void
}

// 兩個根節點（目標區與 Teleport）：class 等屬性綁到目標區
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ChptContextMenuProps>(), {
  disabled: false,
  label: '',
  beforeOpen: undefined,
})

const emit = defineEmits<{
  /** 執行一個項目 */
  (e: 'select', item: ContextMenuItem, ctx: ContextMenuContext): void
  (e: 'open', ctx: ContextMenuContext): void
  (e: 'close'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.contextMenu)
const uid = useId()
const teleportTo = useOverlayTarget()
const targetRef = ref<HTMLElement | null>(null)

interface Level {
  items: ContextMenuItem[]
  x: number
  y: number
  /** 量過尺寸、放到正確位置之後才顯示（避免閃一下） */
  placed: boolean
  /** 在上一層的哪一項底下 */
  parentIndex: number
  parentLabel: string
  active: number
}

const levels = ref<Level[]>([])
const menus = useTemplateRef<HTMLElement[]>('menus')
/** 第幾層的選單、裡面的第幾項：照畫面上的找 */
const menuEl = (li: number) => menus.value?.find((el) => el.dataset.menuLevel === String(li))
const itemEl = (li: number, i: number) => menuEl(li)?.querySelectorAll<HTMLElement>('[data-item]')[i]
let ctx: ContextMenuContext = { target: null, x: 0, y: 0 }
/** 打開時，點到的東西和它外面一層一層的在畫面上的哪裡 */
let spots: { el: Element; left: number; top: number }[] = []
/** 打開前的焦點，和它外面一層一層的 */
let before: HTMLElement[] = []

const itemKey = (item: ContextMenuItem, index: number) => item.key ?? `${index}-${item.label}`
const enabled = (items: ContextMenuItem[]) => items.flatMap((it, i) => (it.disabled ? [] : [i]))

const MARGIN = 8
/** 打開時看得到的範圍：螢幕鍵盤開著時只有它上面那一塊 */
const room = ref({ top: 0, bottom: 0 })

/** 依實際尺寸把一層放進視窗：第一層從點的位置往右下，放不下就往內移；子選單放不下時翻到左側 */
async function place(li: number, anchor?: DOMRect) {
  await nextTick()
  const level = levels.value[li]
  const el = menuEl(li)
  if (!level || !el) return
  const w = el.offsetWidth
  const h = el.offsetHeight
  const vw = window.innerWidth
  const { top, bottom } = room.value
  let x = level.x
  let y = level.y
  if (anchor) {
    x = anchor.right
    y = anchor.top - 4
    if (x + w > vw - MARGIN) x = Math.max(MARGIN, anchor.left - w)
  } else if (x + w > vw - MARGIN) {
    x = Math.max(MARGIN, vw - MARGIN - w)
  }
  if (y + h > bottom - MARGIN) y = Math.max(top + MARGIN, bottom - MARGIN - h)
  level.x = x
  level.y = y
  level.placed = true
}

function focusItem(li: number, index: number) {
  const level = levels.value[li]
  if (!level) return
  level.active = index
  itemEl(li, index)?.focus()
}

async function openAt(x: number, y: number, target: Element | null) {
  if (props.disabled) return
  const next: ContextMenuContext = { target, x, y }
  let items = props.items
  if (props.beforeOpen) {
    const r = props.beforeOpen(next)
    if (r === false) return
    if (Array.isArray(r)) items = r
  }
  if (!items.length) return
  if (!levels.value.length) before = layersOf(document.activeElement)
  ctx = next
  spots = spotsFrom(target ?? targetRef.value)
  room.value = visibleArea()
  levels.value = [{ items, x, y, placed: false, parentIndex: -1, parentLabel: '', active: -1 }]
  emit('open', ctx)
  await place(0)
  menuEl(0)?.focus()
  const first = enabled(items)[0]
  if (first !== undefined) focusItem(0, first)
}

function layersOf(el: Element | null): HTMLElement[] {
  const out: HTMLElement[] = []
  for (; el; el = el.parentElement) if (el instanceof HTMLElement) out.push(el)
  return out
}

/** 焦點還回去。🔧 不捲頁面：在下面的表格按右鍵，焦點還在上面的搜尋框，以前選完整頁跳回最上面 */
function giveBack() {
  const item = document.activeElement
  if (!menus.value?.some((el) => el.contains(item))) return
  for (const el of before) {
    // 已經不在畫面上的沒有作用，換外面一層
    el.focus({ preventScroll: true })
    if (document.activeElement !== item) return
  }
}

function closeAll(restore = true) {
  if (!levels.value.length) return
  levels.value = []
  emit('close')
  if (restore) giveBack()
  before = []
}

/** 關掉 li 以後（含）的層 */
function closeFrom(li: number) {
  levels.value = levels.value.slice(0, li)
}

async function openSub(li: number, index: number, focusFirst: boolean) {
  const item = levels.value[li]?.items[index]
  if (!item?.children?.length || item.disabled) return
  if (levels.value[li + 1]?.parentIndex === index) {
    if (focusFirst) focusItem(li + 1, enabled(item.children)[0] ?? 0)
    return
  }
  closeFrom(li + 1)
  levels.value.push({ items: item.children, x: 0, y: 0, placed: false, parentIndex: index, parentLabel: item.label, active: -1 })
  const anchor = itemEl(li, index)?.getBoundingClientRect()
  await place(li + 1, anchor)
  if (focusFirst) focusItem(li + 1, enabled(item.children)[0] ?? 0)
}

function activate(li: number, index: number) {
  const item = levels.value[li]?.items[index]
  if (!item || item.disabled) return
  if (item.children?.length) {
    openSub(li, index, true)
    return
  }
  const c = ctx
  closeAll()
  emit('select', item, c)
}

function onItemHover(li: number, index: number) {
  const item = levels.value[li]?.items[index]
  if (!item) return
  levels.value[li].active = index
  if (item.children?.length && !item.disabled) openSub(li, index, false)
  else closeFrom(li + 1)
}

// ---- 手指長按 ----
const long = useLongPress(() => targetRef.value, ({ x, y, target }) => openAt(x, y, target))
/** 手指按在輸入框上：長按是要選字、貼上，留給瀏覽器 */
let typing = false
function onPress(e: PointerEvent) {
  typing = isTouch(e) && e.target instanceof Element && !!e.target.closest('input, textarea, select, [contenteditable]')
  if (!props.disabled && !typing) long.press(e)
}
function onTargetClick(e: MouseEvent) {
  if (!long.late()) return
  e.preventDefault()
  e.stopPropagation()
}

function onContextMenu(e: MouseEvent) {
  if (props.disabled || typing || TAKEN.has(e)) return
  TAKEN.add(e)
  if (long.menu(e)) return
  e.preventDefault()
  openAt(e.clientX, e.clientY, e.target instanceof Element ? e.target : null)
}

function onTargetKeydown(e: KeyboardEvent) {
  if (props.disabled || TAKEN.has(e)) return
  if ((e.key === 'F10' && e.shiftKey) || e.key === 'ContextMenu') {
    TAKEN.add(e)
    e.preventDefault()
    const target = e.target instanceof Element ? e.target : targetRef.value
    const r = target?.getBoundingClientRect()
    openAt(r ? r.left + 8 : 0, r ? r.bottom : 0, target)
  }
}

function move(li: number, dir: 1 | -1) {
  const level = levels.value[li]
  const ids = enabled(level.items)
  if (!ids.length) return
  const pos = ids.indexOf(level.active)
  const next = pos === -1 ? (dir === 1 ? 0 : ids.length - 1) : (pos + dir + ids.length) % ids.length
  focusItem(li, ids[next])
}

function onMenuKeydown(e: KeyboardEvent, li: number) {
  if (isShortcut(e)) return
  const level = levels.value[li]
  const ids = enabled(level.items)
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      return move(li, 1)
    case 'ArrowUp':
      e.preventDefault()
      return move(li, -1)
    case 'Home':
      e.preventDefault()
      if (ids.length) focusItem(li, ids[0])
      return
    case 'End':
      e.preventDefault()
      if (ids.length) focusItem(li, ids[ids.length - 1])
      return
    case 'ArrowRight':
      e.preventDefault()
      if (level.active >= 0) openSub(li, level.active, true)
      return
    case 'ArrowLeft':
      e.preventDefault()
      if (li > 0) {
        const parent = level.parentIndex
        closeFrom(li)
        focusItem(li - 1, parent)
      }
      return
    case 'Escape':
      e.preventDefault()
      if (li > 0) {
        const parent = level.parentIndex
        closeFrom(li)
        focusItem(li - 1, parent)
      } else closeAll()
      return
    case 'Tab':
      e.preventDefault()
      closeAll()
      return
    case 'Enter':
    case ' ':
      e.preventDefault()
      if (level.active >= 0) activate(li, level.active)
      return
  }
}

// 點選單外面、點到的東西被捲走、視窗改變大小、切走視窗：全部關閉。除了點外面（焦點跟著按的地方走），焦點都還回去
const isInside = (e: Event) => menus.value?.some((el) => e.target instanceof Node && el.contains(e.target))
function onPointerDown(e: PointerEvent) {
  if (!levels.value.length || isInside(e)) return
  closeAll(false)
}
const onDismiss = () => closeAll()
function spotsFrom(el: Element | null) {
  const out: typeof spots = []
  for (let at = el; at; at = at === targetRef.value ? null : at.parentElement) {
    const { left, top } = at.getBoundingClientRect()
    out.push({ el: at, left, top })
  }
  return out
}
/** 點到的東西還在原本的位置；它自己被更新換掉了就看外面那一層 */
function stayedPut(): boolean {
  const was = spots.find((s) => s.el.isConnected)
  const now = was?.el.getBoundingClientRect()
  return !!was && !!now && Math.abs(now.left - was.left) <= 1 && Math.abs(now.top - was.top) <= 1
}
function onScroll(e: Event) {
  // 選單本身捲動（項目很多時）不算
  if (!levels.value.length || isInside(e)) return
  // 沒說點到哪個元素的（自己呼叫 openAt）：目標區裡面捲動就算
  const inner = !ctx.target && e.target instanceof Node && targetRef.value?.contains(e.target)
  // 🔧 點到的東西沒動就不關：旁邊的紀錄跟著最新的捲、前面多了幾筆時瀏覽器補捲，以前選單會一直被關掉
  if (!inner && stayedPut()) return
  closeAll()
}
onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('resize', onDismiss)
  window.addEventListener('blur', onDismiss)
  window.addEventListener('scroll', onScroll, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('resize', onDismiss)
  window.removeEventListener('blur', onDismiss)
  window.removeEventListener('scroll', onScroll, true)
})

defineExpose({
  /** 在視窗座標 (x, y) 打開；target 會帶進 select 事件 */
  openAt: (x: number, y: number, target: Element | null = null) => openAt(x, y, target),
  /** 關閉 */
  close: () => closeAll(),
})
</script>
