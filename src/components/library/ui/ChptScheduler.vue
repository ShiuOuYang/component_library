<template>
  <div class="scheduler flex flex-col overflow-hidden rounded-lg border border-stroke-default bg-surface-primary text-sm sr-only-parent">
    <!-- 工具列 -->
    <div class="flex flex-wrap items-center gap-2 border-b border-stroke-light px-3 py-2">
      <div class="inline-flex items-center gap-1">
        <button type="button" :class="navBtn" :aria-label="t.scheduler.prev" @click="step(-1)">
          <span class="material-symbols-outlined text-lg" aria-hidden="true">chevron_left</span>
        </button>
        <button type="button" :class="[navBtn, 'px-2.5 text-xs']" @click="goTo(nowMs)">{{ t.scheduler.today }}</button>
        <button type="button" :class="navBtn" :aria-label="t.scheduler.next" @click="step(1)">
          <span class="material-symbols-outlined text-lg" aria-hidden="true">chevron_right</span>
        </button>
      </div>
      <h3 class="min-w-0 truncate text-sm font-semibold text-content-primary" aria-live="polite">{{ rangeTitle }}</h3>
      <div class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.scheduler.viewLabel">
        <button
          v-for="v in (['week', 'day'] as const)"
          :key="v"
          type="button"
          class="whitespace-nowrap px-3 py-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="curView === v ? SOLID_SELECTED : 'bg-surface-primary text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="curView === v"
          @click="setView(v)"
        >
          {{ t.scheduler.views[v] }}
        </button>
      </div>
    </div>

    <!-- 時間格 -->
    <div ref="scrollEl" v-uncover-focus class="overflow-auto" :style="{ maxHeight: px(props.height) }">
      <div class="relative grid" :style="{ gridTemplateColumns: `3.5rem repeat(${columns.length}, minmax(${props.minColumnWidth}px, 1fr))` }">
        <!-- 表頭 -->
        <div class="sticky left-0 top-0 z-30 border-b border-r border-stroke-light bg-surface-primary" />
        <div
          v-for="col in columns"
          :key="`h-${col.key}`"
          class="sticky top-0 z-20 flex min-w-0 items-center justify-center gap-1 border-b border-r border-stroke-light bg-surface-primary px-1 py-1.5 text-xs"
          :class="col.isToday ? 'font-semibold text-accent-on-subtle' : 'text-content-secondary'"
        >
          <button
            v-if="curView === 'week'"
            type="button"
            class="touch-target min-w-0 rounded px-1 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :aria-label="t.scheduler.openDay(col.label)"
            @click="openDay(col.day)"
          >
            <span class="block truncate">{{ col.label }}</span>
          </button>
          <template v-else>
            <span v-if="col.color" class="h-2 w-2 shrink-0 rounded-full" :style="{ background: col.color }" aria-hidden="true" />
            <span class="truncate">{{ col.label }}</span>
          </template>
        </div>

        <!-- 時間刻度 -->
        <div class="sticky left-0 z-10 border-r border-stroke-light bg-surface-primary" :style="{ height: px(bodyHeight) }" aria-hidden="true">
          <div class="relative h-full">
            <span
              v-for="h in hours"
              :key="h"
              class="absolute right-1.5 -translate-y-1/2 text-[11px] tabular-nums text-content-tertiary"
              :style="{ top: px((h - props.dayStart) * props.hourHeight) }"
            >
              {{ h === props.dayStart ? '' : `${pad(h)}:00` }}
            </span>
          </div>
        </div>

        <!--
          用鍵盤選時段：平常看不見，Tab 停到時間格上才出現。
          疊在格線上（絕對定位的格線項目以自己那一格為準，要寫明到哪一欄為止），換天、換資源時還是同一顆，焦點不會掉
        -->
        <button
          v-if="canCreate"
          ref="slotEl"
          type="button"
          class="pointer-events-none absolute inset-x-1 z-[6] flex scroll-mb-2 scroll-ml-16 scroll-mt-12 items-start overflow-hidden rounded-md border-2 border-dashed border-accent bg-accent-subtle px-1.5 py-0.5 text-left text-xs text-accent-on-subtle opacity-0 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :style="{ gridArea: `2 / ${slot.col + 2} / 3 / ${slot.col + 3}`, top: pct(slot.top), height: `max(${pct(slot.height)}, 18px)` }"
          :aria-label="slot.label"
          data-slot
          @click="createAtSlot"
          @focus="onSlotFocus"
          @keydown="onSlotKey"
        >
          {{ slot.text }}
        </button>

        <!-- 欄 -->
        <div
          v-for="(col, ci) in columns"
          :key="col.key"
          class="relative border-r border-stroke-light"
          :class="props.readonly ? '' : 'cursor-cell touch-manipulation select-none [-webkit-touch-callout:none]'"
          :style="{
            height: px(bodyHeight),
            backgroundImage: gridLines,
            backgroundSize: `100% ${props.hourHeight}px`,
            backgroundColor: col.isToday && curView === 'week' ? 'color-mix(in srgb, rgb(var(--t-accent-solid)) 5%, transparent)' : undefined,
          }"
          :data-col="ci"
          @pointerdown="onGridDown($event, ci)"
        >
          <!-- 事件 -->
          <button
            v-for="p in placed[ci]"
            :key="p.event.id"
            type="button"
            class="sched-event absolute flex flex-col overflow-hidden rounded-md border-l-[3px] px-1.5 py-0.5 text-left text-xs leading-tight text-content-primary shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :class="[
              selectedId === p.event.id ? 'z-[5] ring-2 ring-stroke-focus' : 'z-[2]',
              drag && dragId === p.event.id ? 'opacity-90 shadow-md' : '',
              held && dragId === p.event.id ? 'ring-2 ring-stroke-focus' : '',
              canEdit(p.event) ? 'cursor-grab' : 'cursor-pointer',
            ]"
            :style="eventStyle(p)"
            :aria-label="eventAria(p)"
            :aria-pressed="selectedId === p.event.id"
            :data-id="p.event.id"
            @pointerdown.stop="onEventDown($event, p.event, ci)"
            @click="onEventClick(p.event)"
            @keydown="onEventKey($event, p.event, ci)"
          >
            <span class="flex min-w-0 items-center gap-0.5 font-medium">
              <span v-if="conflictIds.has(p.event.id)" class="material-symbols-outlined shrink-0 text-danger" style="font-size: 13px" aria-hidden="true">warning</span>
              <span v-if="p.event.locked" class="material-symbols-outlined shrink-0 text-content-tertiary" style="font-size: 13px" aria-hidden="true">lock</span>
              <span class="truncate">{{ p.event.title }}</span>
            </span>
            <!-- 標題與時段之間留空白：名稱以「標題 時段」開頭（WCAG 2.5.3），沒有空白「A→B」與「12:00」會黏成一個詞 -->
            {{ ' ' }}
            <span v-if="p.end - p.start >= 45 * MIN_MS" class="truncate tabular-nums text-content-secondary">{{ timeRange(p.start, p.end) }}</span>
            <span
              v-if="canEdit(p.event) && !p.clippedEnd"
              class="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize touch-none pointer-coarse:h-3"
              data-resize
              :aria-label="t.scheduler.resize"
              @pointerdown.stop="onResizeDown($event, p.event, ci)"
            />
          </button>

          <!-- 拖曳建立中 -->
          <div
            v-if="createGhost && createGhost.col === ci"
            class="pointer-events-none absolute inset-x-1 z-[6] rounded-md border-2 border-dashed border-accent bg-accent-subtle px-1.5 py-0.5 text-xs text-accent-on-subtle"
            :style="{ top: pct(createGhost.top), height: pct(createGhost.height) }"
            data-ghost
          >
            {{ t.scheduler.newEvent }} {{ timeRange(createGhost.start, createGhost.end) }}
          </div>

          <!-- 現在時間 -->
          <div v-if="nowTop[ci] !== null" class="pointer-events-none absolute inset-x-0 z-[7] h-0.5" :style="{ top: pct(nowTop[ci]!), background: 'rgb(var(--t-danger-solid))' }" data-now>
            <span class="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full" :style="{ background: 'rgb(var(--t-danger-solid))' }" />
          </div>
        </div>
      </div>
    </div>
    <span class="sr-only" aria-live="polite" data-slot-live>{{ slotLive }}</span>
    <p class="border-t border-stroke-light px-3 py-1.5 text-[11px] text-content-tertiary">{{ props.readonly ? t.scheduler.readonlyHint : t.scheduler.hint }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptScheduler 週 / 日行事曆 —— 設備預約、會議室、保養排程。
 * 週檢視 7 天、日檢視可依資源（機台、會議室、人）分欄；時間重疊的事件並排；
 * 空白處拖曳建立（emit create）、拖曳事件移動（可換天 / 換資源）、拉下緣調整長度；同一資源時間衝突標 ⚠。
 * 手指直接滑是捲動，按住一下再拖才是建立、移動；拖到邊緣會自己捲。
 * 鍵盤：Tab 停到時間格上會出現一格虛線框，方向鍵選時段、Enter 一樣送出 create。
 * 拖到一半事件更新了：只改時間與資源，其他照新的；拖的那一筆被刪掉、鎖住了就取消。
 */
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useLocale } from '../shared/config'
import {
  MIN_MS,
  addDays,
  conflictsOf,
  layoutColumn,
  moveEvent,
  resizeEvent,
  snap,
  startOfDay,
  toMs,
  weekDays,
  type PlacedEvent,
  type SchedEvent,
  type SchedResource,
} from '../shared/scheduler'
import { isTouch, useEdgeScroll, useTouchHold } from '../shared/touchDrag'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { SOLID_SELECTED } from '../shared/toggleClasses'
import { isShortcut } from '../shared/typing'

export type SchedulerView = 'week' | 'day'

export interface ChptSchedulerProps {
  /** 事件（v-model:events） */
  events?: SchedEvent[]
  /** 週 / 日（v-model:view） */
  view?: SchedulerView
  /** 顯示哪一天（所在的週）；v-model:date；不給時為今天 */
  date?: number | string | Date | null
  /** 日檢視依資源分欄 */
  resources?: SchedResource[]
  /** 可見時段（時） */
  dayStart?: number
  dayEnd?: number
  /** 拖曳吸附（分鐘） */
  snapMinutes?: number
  /** 點一下空白處建立的預設長度（分鐘） */
  defaultDuration?: number
  /** 一小時的高度（px） */
  hourHeight?: number
  /** 時間格最大高度（超過可捲動） */
  height?: number | string
  /** 每欄最小寬度（px；太窄時左右捲動） */
  minColumnWidth?: number
  /** 一週從星期幾開始（0 = 日、1 = 一） */
  weekStartsOn?: 0 | 1
  /** 一開始捲到幾點 */
  initialHour?: number
  /** 「現在」；不給時用現在並每分鐘更新 */
  now?: number | Date | null
  readonly?: boolean
}

const t = useLocale()
const props = withDefaults(defineProps<ChptSchedulerProps>(), {
  events: () => [],
  view: 'week',
  date: null,
  resources: () => [],
  dayStart: 0,
  dayEnd: 24,
  snapMinutes: 15,
  defaultDuration: 60,
  hourHeight: 48,
  height: 520,
  minColumnWidth: 96,
  weekStartsOn: 1,
  initialHour: 8,
  now: null,
  readonly: false,
})

const emit = defineEmits<{
  (e: 'update:events', events: SchedEvent[]): void
  (e: 'update:view', view: SchedulerView): void
  (e: 'update:date', day: number): void
  /** 拖曳或點擊空白處：要建立的時段（元件不會自己新增，由使用端決定） */
  (e: 'create', slot: { start: number; end: number; resource?: string }): void
  (e: 'select', event: SchedEvent): void
  /** 移動或調整後 */
  (e: 'change', payload: { event: SchedEvent; previous: SchedEvent; kind: 'move' | 'resize' }): void
  /** 選取的事件按 Delete */
  (e: 'delete', event: SchedEvent): void
}>()
useKeepFocus()

const pad = (n: number) => String(n).padStart(2, '0')
const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v)
const pct = (v: number) => `${v * 100}%`
const navBtn =
  'inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-stroke-default bg-surface-primary text-content-secondary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const gridLines = 'linear-gradient(to bottom, rgb(var(--t-stroke-light)) 1px, transparent 1px)'

// ---- 現在 ----
const clock = ref(Date.now())
const timer = setInterval(() => (clock.value = Date.now()), 60_000)
onBeforeUnmount(() => clearInterval(timer))
const nowMs = computed(() => (props.now === null ? clock.value : toMs(props.now)))

// ---- 檢視與日期（可受控也可不受控） ----
const curView = ref<SchedulerView>(props.view)
watch(
  () => props.view,
  (v) => (curView.value = v)
)
const curDay = ref(startOfDay(props.date === null ? nowMs.value : toMs(props.date)))
watch(
  () => props.date,
  (v) => {
    if (v !== null) curDay.value = startOfDay(toMs(v))
  }
)
function setView(v: SchedulerView): void {
  curView.value = v
  emit('update:view', v)
}
function goTo(t0: number): void {
  curDay.value = startOfDay(t0)
  emit('update:date', curDay.value)
}
function step(dir: 1 | -1): void {
  goTo(addDays(curDay.value, curView.value === 'week' ? 7 * dir : dir))
}
function openDay(day: number): void {
  goTo(day)
  setView('day')
}

// ---- 欄 ----
interface Column {
  key: string
  day: number
  resource?: string
  label: string
  color?: string
  isToday: boolean
}
const dayLabel = (d: number) => {
  const x = new Date(d)
  return t.value.scheduler.dayHeader(`${x.getMonth() + 1}/${x.getDate()}`, t.value.scheduler.weekdayShort[x.getDay()])
}
const days = computed(() => (curView.value === 'week' ? weekDays(curDay.value, props.weekStartsOn) : [curDay.value]))
const columns = computed<Column[]>(() => {
  const today = startOfDay(nowMs.value)
  if (curView.value === 'day' && props.resources.length)
    return props.resources.map((r) => ({ key: r.id, day: curDay.value, resource: r.id, label: r.name, color: r.color, isToday: curDay.value === today }))
  return days.value.map((d) => ({ key: String(d), day: d, label: dayLabel(d), isToday: d === today }))
})
const colFrom = (c: Column) => new Date(c.day).setHours(props.dayStart, 0, 0, 0)
const colTo = (c: Column) => (props.dayEnd >= 24 ? addDays(c.day, 1) : new Date(c.day).setHours(props.dayEnd, 0, 0, 0))
const colIndex = (key: string) => columns.value.findIndex((c) => c.key === key)
const hours = computed(() => Array.from({ length: props.dayEnd - props.dayStart }, (_, i) => props.dayStart + i))
const bodyHeight = computed(() => (props.dayEnd - props.dayStart) * props.hourHeight)

const rangeTitle = computed(() => {
  const s = t.value.scheduler
  const ymd = (d: number) => {
    const x = new Date(d)
    return `${x.getFullYear()}/${x.getMonth() + 1}/${x.getDate()}`
  }
  if (curView.value === 'day') return s.dayTitle(ymd(curDay.value), s.weekdayShort[new Date(curDay.value).getDay()])
  const [a, b] = [days.value[0], days.value[6]]
  const eb = new Date(b)
  return s.weekTitle(ymd(a), new Date(a).getFullYear() === eb.getFullYear() ? `${eb.getMonth() + 1}/${eb.getDate()}` : ymd(b))
})

// ---- 拖曳中的預覽：把正在拖的事件換成移過去的樣子 ----
// 拖到一半事件、資源可能更新：只記是哪一筆、哪一欄、要移到什麼時候，畫面與送出去的都照現在的算
type Drag =
  | { kind: 'create'; col: string; anchor: number; cur: number; x: number; y: number; moved: boolean }
  | { kind: 'move'; id: string; start: number; resource?: string; offset: number; x: number; y: number; moved: boolean }
  | { kind: 'resize'; id: string; col: string; end: number; moved: boolean }
const drag = ref<Drag | null>(null)
const dragId = computed(() => (drag.value && drag.value.kind !== 'create' ? drag.value.id : null))
function changed(e: SchedEvent, d: Exclude<Drag, { kind: 'create' }>): SchedEvent {
  return d.kind === 'move' ? moveEvent(e, d.start, d.resource) : resizeEvent(e, d.end, props.snapMinutes)
}
const shown = computed(() => {
  const d = drag.value
  if (!d?.moved || d.kind === 'create') return props.events
  return props.events.map((e) => (e.id === d.id ? changed(e, d) : e))
})

const placed = computed<PlacedEvent[][]>(() =>
  columns.value.map((c) => {
    const list = c.resource === undefined ? shown.value : shown.value.filter((e) => e.resource === c.resource)
    return layoutColumn(list, colFrom(c), colTo(c))
  })
)

const conflictIds = computed(() => {
  const ids = new Set<string>()
  for (const e of shown.value) if (e.resource !== undefined && conflictsOf(e, shown.value).length) ids.add(e.id)
  return ids
})

const nowTop = computed(() =>
  columns.value.map((c) => {
    const from = colFrom(c)
    const to = colTo(c)
    return nowMs.value >= from && nowMs.value <= to ? (nowMs.value - from) / (to - from) : null
  })
)

const createGhost = computed(() => {
  const d = drag.value
  // 手指按住就先顯示預設長度：看得出已經可以拖了
  if (!d || d.kind !== 'create' || !(d.moved || held.value)) return null
  const col = colIndex(d.col)
  if (col < 0) return null
  const from = colFrom(columns.value[col])
  const span = colTo(columns.value[col]) - from
  const [start, end] = createdRange(d)
  return { col, start, end, top: (start - from) / span, height: (end - start) / span }
})

// ---- 呈現 ----
const resourceById = computed(() => new Map(props.resources.map((r) => [r.id, r])))
function colorOf(e: SchedEvent): string {
  return e.color ?? (e.resource !== undefined ? resourceById.value.get(e.resource)?.color : undefined) ?? 'rgb(var(--t-accent-solid))'
}
function eventStyle(p: PlacedEvent) {
  const c = colorOf(p.event)
  return {
    top: pct(p.top),
    height: `max(${pct(p.height)}, 18px)`,
    left: `calc(${pct(p.col / p.cols)} + 2px)`,
    width: `calc(${pct(1 / p.cols)} - 4px)`,
    borderLeftColor: c,
    background: `color-mix(in srgb, ${c} 16%, rgb(var(--t-surface-primary)))`,
  }
}
const hm = (t0: number) => {
  const d = new Date(t0)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const timeRange = (a: number, b: number) => `${hm(a)}–${hm(b)}`
function eventAria(p: PlacedEvent): string {
  const s = t.value.scheduler
  // 先放卡片上看得到的標題與時段，再補日期：名稱要以可見文字開頭（WCAG 2.5.3，語音操作照著念才點得到）
  const parts = [s.eventLabel(p.event.title, timeRange(p.start, p.end)), dayLabel(startOfDay(p.start))]
  if (p.event.resource !== undefined) parts.push(resourceById.value.get(p.event.resource)?.name ?? p.event.resource)
  if (conflictIds.value.has(p.event.id)) parts.push(s.conflict)
  if (p.event.locked) parts.push(s.locked)
  return parts.join(s.separator)
}

// ---- 選取 ----
const selectedId = ref<string | null>(null)
const canEdit = (e: SchedEvent) => !props.readonly && !e.locked
function onEventClick(e: SchedEvent): void {
  if (suppressClick) {
    suppressClick = false
    return
  }
  selectedId.value = e.id
  emit('select', e)
}

// ---- 指標座標 → 時間 / 欄 ----
const scrollEl = ref<HTMLElement | null>(null)
/** 畫面上的第幾欄 */
const colEl = (ci: number) => scrollEl.value?.querySelectorAll('[data-col]')[ci]
function colIndexAt(x: number): number {
  const first = colEl(0)
  if (!first) return 0
  const r = first.getBoundingClientRect()
  const w = r.width || 1
  return Math.max(0, Math.min(columns.value.length - 1, Math.floor((x - r.left) / w)))
}
function timeAt(y: number, ci: number): number {
  const el = colEl(ci) ?? colEl(0)
  const c = columns.value[ci]
  const from = colFrom(c)
  const to = colTo(c)
  if (!el) return from
  const r = el.getBoundingClientRect()
  const f = Math.max(0, Math.min(1, (y - r.top) / (r.height || 1)))
  return from + f * (to - from)
}
const snapTo = (t0: number) => snap(t0, props.snapMinutes)
const isPrimary = (e: PointerEvent) => !(e.pointerType === 'mouse' && e.button !== 0)

/** 現在按著的那根手指（或滑鼠） */
let pointerId: number | null = null
/** 手指點一下（沒按住，也沒滑走）放開時要做的事 */
let onTap: (() => void) | null = null
/** 手指按住、已經拿起來了 */
const held = ref(false)
const hold = useTouchHold(() => scrollEl.value)
const edge = useEdgeScroll(() => scrollEl.value)

/** 開始拖曳：滑鼠按下就開始；手指要按住一下，直接滑是捲動 */
function grab(e: PointerEvent, state: Drag, tap: (() => void) | null = null): void {
  // 拖到一半又碰到第二根手指：不理它
  if (pointerId !== null && isTouch(e) && e.pointerId !== pointerId) return
  pointerId = e.pointerId
  suppressClick = false
  const lift = () => {
    onTap = null
    held.value = true
    drag.value = state
  }
  // 拉長短的把手很小，手指放上去就是要拉
  if (state.kind !== 'resize' && hold.press(e, lift, onCancel)) onTap = tap
  else drag.value = state
  listen()
}
function onGridDown(e: PointerEvent, ci: number): void {
  if (props.readonly || !isPrimary(e)) return
  const at = snapTo(timeAt(e.clientY, ci))
  const state = { kind: 'create' as const, col: columns.value[ci].key, anchor: at, cur: at, x: e.clientX, y: e.clientY, moved: false }
  grab(e, state, () => create(state))
}
function onEventDown(e: PointerEvent, ev: SchedEvent, ci: number): void {
  if (!canEdit(ev) || !isPrimary(e)) return
  const start = toMs(ev.start)
  grab(e, { kind: 'move', id: ev.id, start, offset: timeAt(e.clientY, ci) - start, x: e.clientX, y: e.clientY, moved: false })
}
function onResizeDown(e: PointerEvent, ev: SchedEvent, ci: number): void {
  if (!canEdit(ev) || !isPrimary(e)) return
  grab(e, { kind: 'resize', id: ev.id, col: columns.value[ci].key, end: toMs(ev.end), moved: false })
}
/** 放開之後瀏覽器還會送一次 click，不算點事件 */
let suppressClick = false
let clickTimer: ReturnType<typeof setTimeout> | undefined
function swallowClick(ms: number): void {
  suppressClick = true
  clearTimeout(clickTimer)
  clickTimer = setTimeout(() => (suppressClick = false), ms)
}

function onMove(e: PointerEvent): void {
  if (e.pointerId !== pointerId || !hold.ready(e)) return
  const d = drag.value
  if (!d) return
  if (d.kind === 'create') {
    d.cur = snapTo(timeAt(e.clientY, colIndex(d.col)))
    if (Math.abs(e.clientY - d.y) > 4) d.moved = true
  } else if (d.kind === 'move') {
    if (!d.moved && Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) < 4) return
    d.moved = true
    const ci = colIndexAt(e.clientX)
    d.start = snapTo(timeAt(e.clientY, ci) - d.offset)
    d.resource = columns.value[ci].resource
  } else {
    d.moved = true
    d.end = snapTo(timeAt(e.clientY, colIndex(d.col)))
  }
  if (d.moved) edge.track(e, onMove)
}
/** 拖出來的時段；太短（或只是點一下）用預設長度 */
function createdRange(d: Extract<Drag, { kind: 'create' }>): [start: number, end: number] {
  const start = Math.min(d.anchor, d.cur)
  const end = Math.max(d.anchor, d.cur)
  if (d.moved && end - start >= props.snapMinutes * MIN_MS) return [start, end]
  return [d.anchor, d.anchor + props.defaultDuration * MIN_MS]
}
function create(d: Extract<Drag, { kind: 'create' }>): void {
  const col = columns.value[colIndex(d.col)]
  if (!col) return
  const { resource } = col
  const [start, end] = createdRange(d)
  emit('create', resource === undefined ? { start, end } : { start, end, resource })
}
function onUp(e: PointerEvent): void {
  if (e.pointerId !== pointerId) return
  const d = drag.value
  const tap = onTap
  onCancel()
  // 手指的 click 晚一點才到，會落在剛建立的事件上，變成馬上又選了它
  if (isTouch(e) && (tap || d?.kind === 'create')) swallowClick(400)
  if (!d) {
    tap?.()
    return
  }
  if (d.kind === 'create') {
    create(d)
    return
  }
  if (!d.moved) return
  swallowClick(0)
  const event = props.events.find((ev) => ev.id === d.id)
  if (event) commit(event, changed(event, d), d.kind)
}
// 拖到一半被刪掉、鎖住了，或是那個資源不在了：沒有東西可以放
watch(
  () => {
    const d = drag.value
    const col = d?.kind === 'move' ? d.resource : d?.col
    if (!d || (col !== undefined && colIndex(col) < 0)) return !!d
    return d.kind === 'create' ? props.readonly : !props.events.some((e) => e.id === d.id && canEdit(e))
  },
  (gone) => gone && onCancel()
)
function commit(previous: SchedEvent, next: SchedEvent, kind: 'move' | 'resize'): void {
  if (toMs(next.start) === toMs(previous.start) && toMs(next.end) === toMs(previous.end) && next.resource === previous.resource) return
  emit(
    'update:events',
    props.events.map((e) => (e.id === previous.id ? next : e))
  )
  emit('change', { event: next, previous, kind })
}
function listen(): void {
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
}
function unlisten(): void {
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', onCancel)
}
function onCancel(): void {
  unlisten()
  hold.release()
  edge.stop()
  pointerId = null
  onTap = null
  held.value = false
  drag.value = null
}
onBeforeUnmount(onCancel)

// ---- 鍵盤：上下移動、Shift + 上下調整長度、左右換天 / 換資源、Delete ----
function onEventKey(e: KeyboardEvent, ev: SchedEvent, ci: number): void {
  if (isShortcut(e)) return
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (!canEdit(ev)) return
    e.preventDefault()
    emit('delete', ev)
    return
  }
  const dir = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (dir === undefined || !canEdit(ev)) return
  e.preventDefault()
  const stepMs = props.snapMinutes * MIN_MS
  let next: SchedEvent
  let kind: 'move' | 'resize' = 'move'
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (e.shiftKey) {
      next = resizeEvent(ev, toMs(ev.end) + dir * stepMs, props.snapMinutes)
      kind = 'resize'
    } else next = moveEvent(ev, toMs(ev.start) + dir * stepMs)
  } else {
    const target = columns.value[ci + dir]
    if (!target) return
    const cur = columns.value[ci]
    if (target.resource !== undefined) next = moveEvent(ev, toMs(ev.start), target.resource)
    else next = moveEvent(ev, addDays(toMs(ev.start), Math.round((target.day - cur.day) / 86_400_000)))
  }
  selectedId.value = ev.id
  commit(ev, next, kind)
  // 換欄後元素會重建：把焦點移回同一個事件。🔧 移到前一天時，先畫新的才拿掉舊的，用 ref 收集會被舊的蓋掉
  void nextTick(() => scrollEl.value?.querySelector<HTMLElement>(`[data-id="${CSS.escape(ev.id)}"]`)?.focus())
}

// ---- 用鍵盤建立：時間格上一個可以移動的時段 ----
const instance = getCurrentInstance()
/** 有人聽 create 才需要（跟滑鼠拖曳一樣，元件自己不會新增） */
const canCreate = computed(() => !props.readonly && !!instance?.vnode.props?.onCreate)
const slotEl = useTemplateRef<HTMLElement>('slotEl')
const slotLive = ref('')
interface SlotAt {
  col: number
  /** 依資源分欄時：哪個資源。順序變了、前面多一個，還是它 */
  resource?: string
  /** 從可見時段開頭算起第幾分鐘、多長 */
  at: number
  length: number
}
/** 移動過、停過的位置 */
const slotAt = ref<SlotAt | null>(null)
const dayMinutes = computed(() => (props.dayEnd - props.dayStart) * 60)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
/** 換週、換檢視後欄數可能變少：每次都收在範圍裡 */
function fitSlot(s: SlotAt) {
  const at = clamp(s.at, 0, Math.max(0, dayMinutes.value - props.snapMinutes))
  const mine = s.resource === undefined ? -1 : columns.value.findIndex((c) => c.resource === s.resource)
  return {
    col: mine >= 0 ? mine : clamp(s.col, 0, columns.value.length - 1),
    at,
    length: clamp(s.length, props.snapMinutes, Math.max(props.snapMinutes, dayMinutes.value - at)),
  }
}
const slot = computed(() => {
  // 還沒移動過：今天那一欄（不在這週就第一欄）、一開始捲到的那個小時
  const s = fitSlot(
    slotAt.value ?? {
      col: Math.max(0, columns.value.findIndex((c) => c.isToday)),
      at: (props.initialHour - props.dayStart) * 60,
      length: props.defaultDuration,
    }
  )
  const col = columns.value[s.col]
  const start = new Date(col.day).setHours(props.dayStart, s.at, 0, 0)
  const end = start + s.length * MIN_MS
  const text = `${t.value.scheduler.newEvent} ${timeRange(start, end)}`
  return {
    ...s,
    start,
    end,
    resource: col.resource,
    top: s.at / dayMinutes.value,
    height: s.length / dayMinutes.value,
    text,
    // 看得到的文字放前面（WCAG 2.5.3），再補是哪一天、哪個資源
    label: `${text}${t.value.scheduler.separator}${col.label}`,
  }
})
function moveSlot(s: SlotAt): void {
  const fit = fitSlot(s)
  slotAt.value = { ...fit, resource: columns.value[fit.col].resource }
}
/** 停在哪個資源上就是它了；依日期分欄時不用記，還沒移動過的跟著今天 */
function onSlotFocus(): void {
  if (slot.value.resource !== undefined) moveSlot(slot.value)
}
function createAtSlot(): void {
  const { start, end, resource } = slot.value
  emit('create', resource === undefined ? { start, end } : { start, end, resource })
}
function onSlotKey(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const { col, at, length } = slot.value
  const next = { col, at, length }
  const step = props.snapMinutes
  switch (e.key) {
    case 'ArrowUp':
    case 'ArrowDown': {
      const by = e.key === 'ArrowUp' ? -step : step
      if (e.shiftKey) next.length += by
      else next.at += by
      break
    }
    case 'ArrowLeft':
      next.col -= 1
      break
    case 'ArrowRight':
      next.col += 1
      break
    case 'PageUp':
      next.at -= 60
      break
    case 'PageDown':
      next.at += 60
      break
    case 'Home':
      next.at = 0
      break
    case 'End':
      next.at = dayMinutes.value - length
      break
    default:
      return
  }
  e.preventDefault()
  moveSlot(next)
  slotLive.value = slot.value.label
  void nextTick(() => slotEl.value?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
}

// ---- 捲動 ----
function scrollToHour(h: number): void {
  if (scrollEl.value) scrollEl.value.scrollTop = Math.max(0, (h - props.dayStart) * props.hourHeight)
}
onMounted(() => scrollToHour(props.initialHour))

defineExpose({
  /** 捲到某個小時 */
  scrollToHour,
  /** 跳到某天（所在的週） */
  goTo,
  /** 同一資源時間重疊的事件 id */
  conflicts: computed(() => [...conflictIds.value]),
})
</script>
