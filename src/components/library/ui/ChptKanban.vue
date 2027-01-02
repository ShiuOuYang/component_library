<template>
  <div ref="root" class="chpt-kanban relative flex items-start gap-3 overflow-x-auto pb-2" role="region" :aria-label="props.ariaLabel ?? t.kanban.label">
    <section
      v-for="col in props.columns"
      :key="col.id"
      class="kanban-column flex shrink-0 flex-col rounded-lg border bg-surface-secondary text-content-primary"
      :class="[
        isOver(col) ? 'border-[rgb(var(--t-danger-solid))]' : 'border-stroke-light',
        plan?.to === col.id && blocked ? 'is-blocked' : '',
        plan?.to === col.id && !blocked && dragging ? 'is-target' : '',
      ]"
      :style="{ width: `${props.columnWidth}px` }"
      :data-column="col.id"
      :aria-labelledby="`${uid}-${col.id}-title`"
    >
      <header class="flex items-center gap-2 px-3 pb-1 pt-2.5">
        <span v-if="col.color" class="size-2.5 shrink-0 rounded-full" :style="{ background: col.color }" aria-hidden="true"></span>
        <h3 :id="`${uid}-${col.id}-title`" class="min-w-0 flex-1 truncate text-sm font-semibold text-content-primary">
          <slot name="column-header" :column="col" :cards="columnCards(col.id)">{{ col.title }}</slot>
        </h3>
        <span
          class="kanban-count shrink-0 rounded-full px-2 text-xs tabular-nums"
          :class="isOver(col) ? 'bg-danger-subtle text-danger-on-subtle font-semibold' : 'bg-surface-tertiary text-content-secondary'"
          :title="isOver(col) ? t.kanban.overLimit(col.limit!) : undefined"
        >
          {{ columnCards(col.id).length }}<template v-if="col.limit !== undefined"> / {{ col.limit }}</template>
          <span v-if="isOver(col)" class="sr-only">{{ t.kanban.overLimit(col.limit!) }}</span>
        </span>
      </header>

      <ul class="kanban-list flex min-h-16 flex-col gap-2 overflow-y-auto p-2" :style="props.maxHeight ? { maxHeight: `${props.maxHeight}px` } : undefined">
        <li v-for="card in columnCards(col.id)" :key="keyOf(card)">
          <div
            class="kanban-card rounded-md border bg-surface-primary p-2.5 text-sm text-content-primary shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-[rgb(var(--t-stroke-focus))]"
            :class="[
              keyOf(card) === activeKey ? 'is-moving border-dashed border-[rgb(var(--t-accent))] opacity-60' : 'border-stroke-light',
              movable(card) ? 'cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]' : '',
            ]"
            :data-card-key="keyOf(card)"
            tabindex="0"
            :aria-describedby="movable(card) ? helpId : undefined"
            @pointerdown="onPointerDown($event, card)"
            @keydown="onCardKey($event, card)"
          >
            <slot name="card" :card="card" :column="col">{{ titleOf(card) }}</slot>
          </div>
        </li>
        <li v-if="!columnCards(col.id).length" class="py-4 text-center text-xs text-content-tertiary">
          <slot name="empty" :column="col">{{ props.emptyText ?? t.kanban.empty }}</slot>
        </li>
      </ul>
      <slot name="column-footer" :column="col" :cards="columnCards(col.id)"></slot>
    </section>

    <!-- 拖曳中的卡片（跟著游標、手指） -->
    <div
      v-if="ghost && active"
      class="kanban-ghost pointer-events-none fixed z-50 rotate-2 rounded-md border border-stroke-default bg-surface-primary p-2.5 text-sm text-content-primary shadow-xl"
      :style="{ left: `${ghost.x}px`, top: `${ghost.y}px`, width: `${ghost.width}px` }"
      aria-hidden="true"
    >
      <slot name="card" :card="active" :column="columnById(columnOf(active))">{{ titleOf(active) }}</slot>
    </div>

    <span :id="helpId" class="sr-only">{{ t.kanban.help }}</span>
    <span class="sr-only" aria-live="assertive">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts" generic="T extends Record<string, unknown>">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { dropIndex, groupCards, indexInColumn, moveCard } from '../shared/kanban'
import { isTouch, useEdgeScroll, useTouchHold } from '../shared/touchDrag'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { keepIndex } from '../shared/sameRow'
import { isShortcut } from '../shared/typing'

/**
 * ChptKanban（CHPT 主題） - 看板
 *
 * 工單、異常單、改善提案這類「有狀態流程」的清單：每一欄是一個狀態，卡片拖到下一欄就是推進流程。
 *
 * - 卡片是一個扁平陣列（v-model），每張卡片的 columnField 記錄它在哪一欄；同一欄的順序就是陣列順序
 * - 滑鼠：拖曳卡片換欄、調整順序；目標位置即時預覽
 * - 手指：按住卡片一下再拖；直接滑是捲動頁面或左右看其他欄。拖到邊緣會自己捲（滑鼠也會）
 * - 鍵盤：空白鍵拿起卡片 → 方向鍵（左右換欄、上下換位置）→ 空白鍵放下；Escape 取消；每一步以 aria-live 念出
 * - 欄的 limit 是在製上限（WIP）：超過時欄框與數字變紅；enforceLimit 時不能放進已滿的欄
 * - canMove(card, from, to) 自訂規則（例如不能跳過品檢直接結案）；不允許的欄拖過去時顯示禁止
 * - 拖到一半資料更新了：照新的資料放下去；拿著的那一張被結案、鎖住了就取消
 */

export interface KanbanColumn {
  id: string
  title: string
  /** 在製上限（WIP） */
  limit?: number
  /** 標題前的小色點 */
  color?: string
}

export interface KanbanMoveEvent<T> {
  card: T
  from: string
  to: string
  /** 在目標欄的位置（0 起） */
  index: number
}

export interface ChptKanbanProps<T> {
  modelValue: T[]
  columns: KanbanColumn[]
  /** 卡片唯一鍵的欄位 */
  keyField?: string
  /** 卡片所在欄的欄位 */
  columnField?: string
  /** 預設卡片內容用的標題欄位（有 #card 插槽時不用） */
  titleField?: string
  /** 自訂移動規則；回傳 false 表示不能從 from 移到 to */
  canMove?: ((card: T, from: string, to: string) => boolean) | null
  /** 不能放進已達在製上限的欄 */
  enforceLimit?: boolean
  /** 不能拖曳的卡片 */
  isLocked?: ((card: T) => boolean) | null
  disabled?: boolean
  columnWidth?: number
  /** 每一欄卡片區的最大高度（px；超過時捲動） */
  maxHeight?: number
  emptyText?: string
  ariaLabel?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptKanbanProps<T>>(), {
  keyField: 'id',
  columnField: 'status',
  titleField: 'title',
  canMove: null,
  enforceLimit: false,
  isLocked: null,
  disabled: false,
  columnWidth: 272,
  maxHeight: undefined,
  emptyText: undefined,
  ariaLabel: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', cards: T[]): void
  (e: 'move', payload: KanbanMoveEvent<T>): void
  /** 點擊卡片（沒有拖曳）或按 Enter */
  (e: 'card-click', card: T): void
}>()
useKeepFocus()

const root = useTemplateRef<HTMLElement>('root')
const uid = useId()
const helpId = `${uid}-help`
const announcement = ref('')
const opts = computed(() => ({ keyField: props.keyField, columnField: props.columnField }))

const keyOf = (card: T) => card[props.keyField] as string | number
const titleOf = (card: T) => String(card[props.titleField] ?? card[props.keyField] ?? t.value.kanban.card)
const columnById = (id: string) => props.columns.find((c) => c.id === id) ?? { id, title: id }
const columnOf = (card: T) => String(card[props.columnField])
/** 拿得起來 */
const movable = (card: T) => !props.disabled && !props.isLocked?.(card)

// === 移動中的卡片 ===
// 拖到一半資料可能更新：只記是哪一張、要放到哪裡，預覽與送出去的都照現在的資料算

/** 移動中的是哪一張（滑鼠或鍵盤） */
const activeKey = ref<string | number | null>(null)
/** 用滑鼠、手指拖的 */
const dragging = ref(false)
/** 要放到哪一欄的第幾個；還沒移動過是 null */
const plan = shallowRef<{ to: string; index: number } | null>(null)

const cardOf = (key: string | number) => props.modelValue.find((c) => keyOf(c) === key)
const active = computed(() => {
  const card = activeKey.value === null ? undefined : cardOf(activeKey.value)
  return card && movable(card) ? card : undefined
})

function allowed(card: T, to: string): boolean {
  const from = columnOf(card)
  if (from === to) return true
  if (props.canMove && !props.canMove(card, from, to)) return false
  const limit = props.enforceLimit ? props.columns.find((c) => c.id === to)?.limit : undefined
  return limit === undefined || props.modelValue.filter((c) => columnOf(c) === to).length < limit
}
const blocked = computed(() => !!active.value && !!plan.value && !allowed(active.value, plan.value.to))

/** 畫面上的卡片：先排過去給你看；不允許的欄就留在原位（停在上一個經過的欄會誤以為放得下） */
const cards = computed(() =>
  active.value && plan.value && !blocked.value
    ? moveCard(props.modelValue, activeKey.value, plan.value.to, plan.value.index, opts.value)
    : props.modelValue
)
const grouped = computed(() => groupCards(cards.value, props.columns.map((c) => c.id), props.columnField))
const columnCards = (id: string) => grouped.value.get(id) ?? []
const isOver = (col: KanbanColumn) => col.limit !== undefined && columnCards(col.id).length > col.limit

/** 移動中的那一張現在排在哪裡 */
function placeNow(): { to: string; index: number } {
  const card = cards.value.find((c) => keyOf(c) === activeKey.value)!
  return { to: columnOf(card), index: indexInColumn(cards.value, activeKey.value, opts.value) }
}

/** 放下 */
function drop(): void {
  const card = active.value
  if (!card) return endMove()
  const next = cards.value
  const { to, index } = placeNow()
  const refused = blocked.value ? plan.value!.to : null
  endMove()
  if (refused !== null) {
    announcement.value = t.value.kanban.blocked(titleOf(card), columnById(refused).title)
    return
  }
  announcement.value = t.value.kanban.dropped(titleOf(card), columnById(to).title, index + 1)
  // 放回原位（順序與所在欄都沒變）時不送事件；被移的卡片是新物件，所以比鍵與欄，不比物件
  const same = next.every((c, i) => keyOf(c) === keyOf(props.modelValue[i]) && c[props.columnField] === props.modelValue[i][props.columnField])
  if (same) return
  emit('update:modelValue', next)
  emit('move', { card: next.find((c) => keyOf(c) === keyOf(card))!, from: columnOf(card), to, index })
}

function cancelMove(card: T): void {
  endMove()
  announcement.value = t.value.kanban.cancelled(titleOf(card))
}

watch(active, (now, before) => {
  if (activeKey.value === null) return
  // 被別人結案、鎖住了：沒有東西可以放
  if (!now) {
    if (before) cancelMove(before)
  } else if (before && !dragging.value && elOf(keyOf(now)) === document.activeElement) {
    // 被別人移到另一欄：元素是新的，焦點跟過去才能繼續用方向鍵
    focusCard(keyOf(now))
  }
})

/** 要放的那一欄裡其他的卡片 */
const others = computed(() => {
  const to = plan.value?.to
  return to === undefined ? null : { to, keys: props.modelValue.filter((c) => columnOf(c) === to && keyOf(c) !== activeKey.value).map(keyOf) }
})
// 用鍵盤移到某一張後面，那一欄又多了幾張：還是在它後面。用拖的看手指在哪裡，不跟著跑
watch(others, (now, before) => {
  if (!now || now.to !== before?.to || dragging.value) return
  const index = keepIndex(before.keys, now.keys, plan.value!.index)
  if (index !== plan.value!.index) plan.value = { to: now.to, index }
})

// === 滑鼠、手指拖曳 ===

interface PointerState {
  key: string | number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
  width: number
  pointerId: number
  /** 真的移動過；手指按住拿起來、沒移動就放開的算點一下 */
  moved: boolean
}
let pointer: PointerState | null = null
const ghost = shallowRef<{ x: number; y: number; width: number } | null>(null)
const hold = useTouchHold(() => root.value)
const edge = useEdgeScroll(() => root.value)

function onPointerDown(e: PointerEvent, card: T): void {
  // 用鍵盤拿著一張的時候不拖另一張
  if (e.button !== 0 || props.disabled || (activeKey.value !== null && !dragging.value)) return
  // 拖到一半又碰到第二根手指：不理它
  if (pointer && isTouch(e) && e.pointerId !== pointer.pointerId) return
  const el = e.currentTarget as HTMLElement
  // 卡片裡的按鈕、連結、輸入框照常運作，不開始拖曳
  if ((e.target as HTMLElement).closest('button, a, input, select, textarea') && e.target !== el) return
  // 滑鼠：擋掉瀏覽器原生的選取文字與拖曳（否則會中斷 pointer 事件）；焦點自己給。
  // 手指：還不知道是要拖、要點、還是要捲動頁面，先不動焦點
  if (!isTouch(e)) {
    e.preventDefault()
    el.focus({ preventScroll: true })
  }
  const rect = el.getBoundingClientRect()
  pointer = {
    key: keyOf(card),
    startX: e.clientX,
    startY: e.clientY,
    offsetX: e.clientX - rect.left,
    offsetY: e.clientY - rect.top,
    width: rect.width,
    pointerId: e.pointerId,
    moved: false,
  }
  if (movable(card)) hold.press(e, lift, endMove)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', endMove)
  window.addEventListener('keydown', onPointerKey, true)
}

/** 拿起卡片。手指按住一下還沒移動時就先顯示，看得出已經拿起來了 */
function lift(): void {
  const p = pointer
  if (!p) return
  dragging.value = true
  activeKey.value = p.key
  ghost.value = { x: p.startX - p.offsetX, y: p.startY - p.offsetY, width: p.width }
}

function onPointerMove(e: PointerEvent): void {
  const p = pointer
  if (!p || e.pointerId !== p.pointerId) return
  const card = cardOf(p.key)
  // 鎖住的卡片不能拖；手指還沒按住夠久的不算
  if (!card || !movable(card) || !hold.ready(e)) return
  // 移動超過 5px 才算拖曳（否則是點擊）
  if (!p.moved && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < 5) return
  p.moved = true
  if (!dragging.value) lift()
  edge.track(e, onPointerMove)
  ghost.value = { x: e.clientX - p.offsetX, y: e.clientY - p.offsetY, width: p.width }

  // 游標在哪一欄（只看水平位置）、該欄的哪個位置
  const columns = [...(root.value?.querySelectorAll<HTMLElement>('[data-column]') ?? [])]
  const colEl = columns.find((c) => {
    const r = c.getBoundingClientRect()
    return e.clientX >= r.left && e.clientX <= r.right
  })
  if (!colEl) return
  const to = colEl.dataset.column!
  const mids = [...colEl.querySelectorAll<HTMLElement>('[data-card-key]')]
    .filter((el) => el.dataset.cardKey !== String(p.key))
    .map((el) => {
      const r = el.getBoundingClientRect()
      return r.top + r.height / 2
    })
  const index = dropIndex(mids, e.clientY)
  if (plan.value?.to !== to || plan.value.index !== index) plan.value = { to, index }
}

function onPointerUp(e: PointerEvent): void {
  const p = pointer
  if (!p || e.pointerId !== p.pointerId) return
  if (p.moved) return drop()
  endMove()
  const card = cardOf(p.key)
  if (card) emit('card-click', card)
}

function onPointerKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || !active.value || !dragging.value) return
  // 只取消拖曳，不要連外面的對話框一起關
  e.preventDefault()
  e.stopPropagation()
  cancelMove(active.value)
}

function endMove(): void {
  hold.release()
  edge.stop()
  pointer = null
  dragging.value = false
  ghost.value = null
  activeKey.value = null
  plan.value = null
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', endMove)
  window.removeEventListener('keydown', onPointerKey, true)
}
onBeforeUnmount(endMove)

// === 鍵盤 ===

function elOf(key: string | number): HTMLElement | null | undefined {
  return root.value?.querySelector<HTMLElement>(`[data-card-key="${CSS.escape(String(key))}"]`)
}
function focusCard(key: string | number): void {
  nextTick(() => elOf(key)?.focus())
}

function announceMove(prefix: 'grabbed' | 'moved'): void {
  const { to, index } = placeNow()
  announcement.value = t.value.kanban[prefix](titleOf(active.value!), columnById(to).title, index + 1, columnCards(to).length)
}

function onCardKey(e: KeyboardEvent, card: T): void {
  if (isShortcut(e) || dragging.value) return
  if (e.target !== e.currentTarget) return // 卡片裡的按鈕、連結自己處理
  /** 拿著的那一張 */
  const held = active.value
  if (e.key === 'Enter' && !held) {
    e.preventDefault()
    emit('card-click', card)
    return
  }
  if (!movable(card)) return
  if (e.key === ' ') {
    e.preventDefault()
    if (held) {
      drop()
      focusCard(keyOf(held))
    } else {
      activeKey.value = keyOf(card)
      announceMove('grabbed')
    }
    return
  }
  if (!held) return
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    cancelMove(held)
    focusCard(keyOf(held))
    return
  }
  let { to, index } = placeNow()
  if (e.key === 'ArrowUp') index--
  else if (e.key === 'ArrowDown') index++
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const ids = props.columns.map((c) => c.id)
    const step = e.key === 'ArrowLeft' ? -1 : 1
    let i = ids.indexOf(to) + step
    // 跳過不允許的欄
    while (i >= 0 && i < ids.length && !allowed(held, ids[i])) i += step
    if (i < 0 || i >= ids.length) {
      e.preventDefault()
      const blockedId = ids[ids.indexOf(to) + step]
      if (blockedId) announcement.value = t.value.kanban.blocked(titleOf(held), columnById(blockedId).title)
      return
    }
    to = ids[i]
  } else return
  e.preventDefault()
  const max = columnCards(to).filter((c) => keyOf(c) !== keyOf(held)).length
  plan.value = { to, index: Math.max(0, Math.min(max, index)) }
  announceMove('moved')
  focusCard(keyOf(held))
}
</script>

<style scoped>
.kanban-column.is-target {
  border-color: rgb(var(--t-accent));
}

.kanban-column.is-blocked {
  cursor: not-allowed;
  opacity: 0.6;
}

.kanban-card.cursor-grab:active {
  cursor: grabbing;
}
</style>
