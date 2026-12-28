<template>
  <div class="flex flex-col gap-2 sr-only-parent">
    <!-- 工具列：模式、筆刷（要填入的班別）、提醒摘要 -->
    <div v-if="!props.readonly" class="flex flex-wrap items-center gap-2">
      <ChptSegmented v-model="mode" :options="modeOptions" :aria-label="t.shiftRoster.mode" size="xs" />
      <div v-if="mode === 'fill'" class="flex flex-wrap gap-1" role="radiogroup" :aria-label="t.shiftRoster.brush">
        <button
          v-for="s in brushOptions"
          :key="s.code ?? '__clear__'"
          type="button"
          role="radio"
          :aria-checked="brush === s.code"
          class="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="brush === s.code ? 'border-stroke-focus ring-1 ring-stroke-focus' : 'border-stroke-default hover:bg-surface-tertiary'"
          :style="s.code ? { background: tint(s.code, 22) } : undefined"
          @click="brush = s.code"
        >
          <span v-if="!s.code" class="material-symbols-outlined text-sm" aria-hidden="true">ink_eraser</span>
          <span class="text-content-primary">{{ s.label }}</span>
          <kbd v-if="s.key" class="rounded border border-stroke-default px-1 text-[10px] text-content-tertiary">{{ s.key }}</kbd>
        </button>
      </div>
      <span class="ml-auto text-xs" :class="shortList.length || warnings.length ? 'text-danger' : 'text-content-tertiary'" aria-live="polite">
        {{ summaryText }}
      </span>
    </div>

    <div ref="scroller" v-uncover-focus class="relative max-w-full overflow-x-auto rounded-md border border-stroke-light">
      <table
        role="grid"
        :aria-label="props.label || t.shiftRoster.label"
        :aria-readonly="props.readonly || undefined"
        :aria-describedby="props.readonly ? undefined : `${uid}-hint`"
        class="w-full border-collapse text-sm"
        @pointermove="onFingerMove"
        @pointerup="endDrag"
        @pointercancel="onFingerCancel"
        @pointerleave="endDrag"
      >
        <thead>
          <tr class="bg-surface-secondary">
            <th scope="col" class="sticky left-0 z-[1] min-w-[8rem] border-b border-r border-stroke-light bg-surface-secondary px-2 py-1.5 text-left text-xs font-semibold text-content-secondary">
              {{ t.shiftRoster.person }}
            </th>
            <th
              v-for="d in dates"
              :key="d"
              scope="col"
              class="min-w-[3.25rem] border-b border-stroke-light px-1 py-1.5 text-center text-xs font-medium"
              :class="isWeekend(d) ? 'bg-surface-tertiary text-content-secondary' : 'text-content-primary'"
            >
              <div class="tabular-nums">{{ shortDate(d) }}</div>
              <div class="text-[10px] text-content-tertiary">{{ weekday(d) }}</div>
            </th>
            <th v-if="props.showStats" scope="col" class="min-w-[5rem] border-b border-l border-stroke-light px-2 py-1.5 text-left text-xs font-semibold text-content-secondary">
              {{ t.shiftRoster.stats }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(p, ri) in props.people" :key="p.id" class="border-b border-stroke-light last:border-b-0">
            <th scope="row" class="sticky left-0 z-[1] border-r border-stroke-light bg-surface-primary px-2 py-1 text-left font-normal">
              <div class="truncate text-sm font-medium text-content-primary">{{ p.name }}</div>
              <div v-if="p.group" class="truncate text-[11px] text-content-tertiary">{{ p.group }}</div>
            </th>
            <td
              v-for="(d, ci) in dates"
              :key="d"
              role="gridcell"
              :tabindex="ri === focusRow && ci === focusCol ? 0 : -1"
              :aria-label="cellLabel(p, d)"
              :aria-selected="grab && grab.row === ri && grab.col === ci ? true : undefined"
              class="relative h-10 touch-manipulation select-none p-0.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
              :class="[isWeekend(d) ? 'bg-surface-secondary' : 'bg-surface-primary', props.readonly ? '' : 'cursor-pointer', grab && overRow === ri && grab.col === ci && grab.row !== ri ? 'ring-2 ring-inset ring-stroke-focus' : '']"
              @pointerdown="onCellDown($event, ri, ci)"
              @pointerenter="onCellEnter(ri, ci)"
              @focus="focusRow = ri; focusCol = ci"
              @keydown="onCellKeydown($event, ri, ci)"
            >
              <span
                v-if="shiftOf(model, p.id, d)"
                class="flex h-full w-full items-center justify-center rounded text-xs font-semibold text-content-primary"
                :class="grab && grab.row === ri && grab.col === ci ? 'ring-2 ring-stroke-focus' : ''"
                :style="{ background: tint(shiftOf(model, p.id, d)!, 26), boxShadow: `inset 0 0 0 1px ${colorOf(shiftOf(model, p.id, d)!)}` }"
              >{{ shiftOf(model, p.id, d) }}</span>
              <span v-else-if="grab && grab.row === ri && grab.col === ci" class="block h-full w-full rounded ring-2 ring-stroke-focus"></span>
              <span
                v-if="warningAt(p.id, d)"
                class="material-symbols-outlined absolute right-0 top-0 text-[13px] leading-none text-warning"
                aria-hidden="true"
              >warning</span>
            </td>
            <td v-if="props.showStats" class="border-l border-stroke-light px-2 py-1 text-xs text-content-secondary">
              <div class="font-medium tabular-nums text-content-primary">{{ t.shiftRoster.workDays(statsOf(p.id).work) }}</div>
              <div class="truncate tabular-nums text-content-tertiary">{{ statsDetail(p.id) }}</div>
            </td>
          </tr>
        </tbody>
        <!-- 人力：每天每個班別排了幾個 / 需要幾個 -->
        <tfoot v-if="workShifts.length">
          <tr v-for="s in workShifts" :key="s.code" class="border-t border-stroke-light bg-surface-secondary">
            <th scope="row" class="sticky left-0 z-[1] border-r border-stroke-light bg-surface-secondary px-2 py-1 text-left text-xs font-medium text-content-secondary">
              <span class="mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle" :style="{ background: colorOf(s.code) }" aria-hidden="true"></span>{{ s.label }}
            </th>
            <td
              v-for="d in dates"
              :key="d"
              class="px-1 py-1 text-center text-xs tabular-nums"
              :class="isShort(d, s.code) ? 'font-semibold text-danger' : 'text-content-secondary'"
              :aria-label="t.shiftRoster.coverageLabel(shortDate(d), s.label, cov[d][s.code], required(props.requirements, d, s.code))"
            >
              <span v-if="isShort(d, s.code)" aria-hidden="true">▲</span>{{ cov[d][s.code] }}<template v-if="required(props.requirements, d, s.code)">/{{ required(props.requirements, d, s.code) }}</template>
            </td>
            <td v-if="props.showStats" class="border-l border-stroke-light"></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <ul v-if="warnings.length && props.showWarnings" class="space-y-0.5 text-xs text-content-secondary">
      <li v-for="(w, i) in warnings.slice(0, 6)" :key="i" class="flex items-center gap-1">
        <span class="material-symbols-outlined text-sm text-warning" aria-hidden="true">warning</span>{{ warningText(w) }}
      </li>
      <li v-if="warnings.length > 6" class="text-content-tertiary">{{ t.shiftRoster.more(warnings.length - 6) }}</li>
    </ul>
    <p v-if="!props.readonly" :id="`${uid}-hint`" class="text-xs text-content-tertiary">{{ mode === 'fill' ? t.shiftRoster.hintFill : t.shiftRoster.hintSwap }}</p>
    <span class="sr-only" aria-live="assertive">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import ChptSegmented from '@/components/library/ui/ChptSegmented.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  coverage,
  fillRange,
  personStats,
  required,
  rosterDates,
  rosterWarnings,
  setShift,
  shiftOf,
  shortages,
  swapShifts,
  type Roster,
  type RosterPerson,
  type RosterRules,
  type RosterWarning,
  type RosterShift,
  type ShiftRequirement,
} from '@/examples/utils/shiftRoster'
import { isTouch, useEdgeScroll, useTouchHold } from '@/components/library/shared/touchDrag'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { vUncoverFocus } from '@/components/library/shared/uncoverFocus'
import { isShortcut } from '@/components/library/shared/typing'

/**
 * ChptShiftRoster（CHPT 主題） - 排班表
 *
 * 用途：產線、品保、設備課的輪班表 —— 人員 × 日期，每格一個班別。
 *   - 填入模式：選一個班別（筆刷）後點格子；按住拖曳一次填一整段、Shift + 點填到上一次點的位置；橡皮擦清除
 *   - 交換模式：把一格拖到同一天另一個人身上，兩人互換班別（鍵盤：空白鍵拿起、方向鍵移動、空白鍵放下）
 *   - 手指：滑過去是捲動，點一下填一格，按住再拖填一整段（拖到邊緣自己捲）；換班按住再拖，或先點一格再點要換的人
 *   - 下方顯示每天每班排了幾人 / 需要幾人（requirements），不足時紅字 ▲
 *   - 規則提醒：兩班之間休息不足（例如夜班接隔天早班）、連續上班太多天 —— 只提醒，不阻止
 *   - 鍵盤：表格一個 Tab 停駐點，方向鍵移動，按班別的快捷鍵直接填入，Delete 清除
 */

interface ChptShiftRosterProps {
  people: RosterPerson[]
  shifts: RosterShift[]
  /** v-model：{ [人員 id]: { 'YYYY-MM-DD': 班別代碼 } } */
  modelValue?: Roster
  /** 第一天 */
  start: string | Date
  /** 顯示幾天 */
  days?: number
  /** 每天每班需要幾人 */
  requirements?: ShiftRequirement
  /** 規則：minRestHours（預設 11）、maxConsecutive（預設 6）；0 為不檢查 */
  rules?: RosterRules
  /** 右側統計欄 */
  showStats?: boolean
  /** 下方列出規則提醒 */
  showWarnings?: boolean
  readonly?: boolean
  label?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptShiftRosterProps>(), {
  modelValue: () => ({}),
  days: 7,
  requirements: undefined,
  rules: () => ({}),
  showStats: true,
  showWarnings: true,
  readonly: false,
  label: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Roster): void
  /** 一次操作改到的格子（填入一段、交換兩格都只送一次） */
  (e: 'change', cells: Array<{ personId: string; date: string; code: string | null }>): void
}>()
useKeepFocus()

const uid = useId()
const model = computed(() => props.modelValue)
const dates = computed(() => rosterDates(props.start, props.days))

// ---- 班別顏色 ----
const role = (name: string) => `rgb(var(--t-${name}))`
const colorOf = (code: string) => {
  const i = props.shifts.findIndex((s) => s.code === code)
  const s = props.shifts[i]
  if (!s) return role('stroke-dark')
  return s.color ?? (s.off ? role('stroke-dark') : role(`chart-${(i % 8) + 1}`))
}
const tint = (code: string, pct: number) => `color-mix(in srgb, ${colorOf(code)} ${pct}%, transparent)`
const keyOf = (s: RosterShift) => (s.key ?? s.code[0]).toUpperCase()

// ---- 模式與筆刷 ----
const mode = ref<'fill' | 'swap'>('fill')
const modeOptions = computed(() => [
  { label: t.value.shiftRoster.fill, value: 'fill', icon: 'format_paint' },
  { label: t.value.shiftRoster.swap, value: 'swap', icon: 'swap_vert' },
])
const brush = ref<string | null>(props.shifts[0]?.code ?? null)
const brushOptions = computed(() => [
  ...props.shifts.map((s) => ({ code: s.code as string | null, label: s.label, key: keyOf(s) })),
  { code: null, label: t.value.shiftRoster.clear, key: 'Del' },
])

// ---- 日期文字 ----
const toDate = (d: string) => new Date(`${d}T00:00:00`)
const shortDate = (d: string) => `${toDate(d).getMonth() + 1}/${toDate(d).getDate()}`
const weekday = (d: string) => t.value.calendar.weekdaysShort[toDate(d).getDay()]
const isWeekend = (d: string) => [0, 6].includes(toDate(d).getDay())
const shiftLabel = (code: string | null) => (code === null ? t.value.shiftRoster.none : props.shifts.find((s) => s.code === code)?.label ?? code)

// ---- 覆蓋、規則、統計 ----
const cov = computed(() => coverage(model.value, props.people, dates.value, props.shifts))
const shortList = computed(() => shortages(cov.value, props.requirements))
const isShort = (d: string, code: string) => shortList.value.some((x) => x.date === d && x.code === code)
const workShifts = computed(() => props.shifts.filter((s) => !s.off))
const warnings = computed(() => rosterWarnings(model.value, props.people, dates.value, props.shifts, props.rules))
const warningAt = (personId: string, date: string) => warnings.value.find((w) => w.personId === personId && w.date === date)
const nameOf = (id: string) => props.people.find((p) => p.id === id)?.name ?? id
function warningText(w: RosterWarning): string {
  return w.kind === 'rest'
    ? t.value.shiftRoster.restWarning(nameOf(w.personId), shortDate(w.date), Math.round(w.hours * 10) / 10)
    : t.value.shiftRoster.consecutiveWarning(nameOf(w.personId), shortDate(w.date), w.days)
}
const summaryText = computed(() => {
  if (!shortList.value.length && !warnings.value.length) return t.value.shiftRoster.allGood
  return t.value.shiftRoster.summary(shortList.value.length, warnings.value.length)
})
const statsOf = (id: string) => personStats(model.value, id, dates.value, props.shifts)
const statsDetail = (id: string) => {
  const s = statsOf(id)
  return workShifts.value.filter((x) => s.byCode[x.code]).map((x) => `${x.code}×${s.byCode[x.code]}`).join(' ')
}
function cellLabel(p: RosterPerson, d: string): string {
  const parts = [p.name, `${shortDate(d)} ${weekday(d)}`, shiftLabel(shiftOf(model.value, p.id, d))]
  const w = warningAt(p.id, d)
  if (w) parts.push(warningText(w))
  return parts.join(', ')
}

// ---- 寫入 ----
const announcement = ref('')
function commit(next: Roster, cells: Array<{ personId: string; date: string; code: string | null }>): void {
  if (props.readonly || !cells.length) return
  emit('update:modelValue', next)
  emit('change', cells)
}
function apply(ri: number, ci: number, code: string | null): void {
  const p = props.people[ri]
  const d = dates.value[ci]
  if (shiftOf(model.value, p.id, d) === code) return
  commit(setShift(model.value, p.id, d, code), [{ personId: p.id, date: d, code }])
  announcement.value = t.value.shiftRoster.assigned(p.name, shortDate(d), shiftLabel(code))
}
function applyRange(ri: number, fromCol: number, toCol: number, code: string | null): void {
  const p = props.people[ri]
  const ds = dates.value
  const lo = Math.min(fromCol, toCol)
  const hi = Math.max(fromCol, toCol)
  const cells = ds.slice(lo, hi + 1).map((date) => ({ personId: p.id, date, code }))
  commit(fillRange(model.value, p.id, ds, ds[lo], ds[hi], code), cells)
  announcement.value = t.value.shiftRoster.filled(p.name, shortDate(ds[lo]), shortDate(ds[hi]), shiftLabel(code))
}
function swap(col: number, rowA: number, rowB: number): void {
  if (rowA === rowB) return
  const d = dates.value[col]
  const a = props.people[rowA]
  const b = props.people[rowB]
  const next = swapShifts(model.value, d, a.id, b.id)
  commit(next, [
    { personId: a.id, date: d, code: shiftOf(next, a.id, d) },
    { personId: b.id, date: d, code: shiftOf(next, b.id, d) },
  ])
  announcement.value = t.value.shiftRoster.swapped(a.name, b.name, shortDate(d))
}

// ---- 滑鼠 / 觸控 ----
/** 拖曳中：填入模式記起點列與起點欄、交換模式記拿起的格子 */
let drag: { row: number; col: number } | null = null
let lastClicked: { row: number; col: number } | null = null
const grab = ref<{ row: number; col: number } | null>(null)
/** 交換時拖到誰身上 */
const overRow = ref<number | null>(null)
function onCellDown(e: PointerEvent, ri: number, ci: number): void {
  if (props.readonly || (e.pointerType === 'mouse' && e.button !== 0)) return
  if (isTouch(e)) {
    onFingerDown(e, ri, ci)
    return
  }
  focusRow.value = ri
  focusCol.value = ci
  drag = { row: ri, col: ci }
  if (mode.value === 'swap') {
    grab.value = { row: ri, col: ci }
    return
  }
  if (e.shiftKey && lastClicked && lastClicked.row === ri) applyRange(ri, lastClicked.col, ci, brush.value)
  else apply(ri, ci, brush.value)
  lastClicked = { row: ri, col: ci }
}
function onCellEnter(ri: number, ci: number): void {
  if (!drag) return
  if (mode.value === 'swap') overRow.value = ci === drag.col ? ri : null
  else if (ri === drag.row) applyRange(ri, drag.col, ci, brush.value)
}
function endDrag(e: PointerEvent): void {
  if (e.type === 'pointerup') onFingerUp(e)
  if (drag && mode.value === 'swap' && grab.value && e.type === 'pointerup') {
    const target = (e.target as HTMLElement).closest?.('td[role="gridcell"]') as HTMLElement | null
    const pos = target && cellPos(target)
    if (pos && pos.col === grab.value.col) swap(pos.col, grab.value.row, pos.row)
    grab.value = null
  }
  if (drag) overRow.value = null
  drag = null
}

// ---- 手指：按下時還不知道是要捲動、點一下還是拖，所以先不動班表 ----
const scroller = useTemplateRef<HTMLElement>('scroller')
const hold = useTouchHold(() => scroller.value)
const edge = useEdgeScroll(() => scroller.value)
/** to：填到第幾天；還沒拿起來時是 null */
let finger: { pointerId: number; row: number; col: number; to: number | null } | null = null

function onFingerDown(e: PointerEvent, row: number, col: number): void {
  // 第二根手指：是要放大頁面
  if (finger) {
    if (finger.to === null) dropFinger()
    return
  }
  finger = { pointerId: e.pointerId, row, col, to: null }
  const lift = () => {
    finger!.to = col
    if (mode.value === 'swap') {
      grab.value = { row, col }
      return
    }
    apply(row, col, brush.value)
    lastClicked = { row, col }
  }
  hold.press(e, lift, dropFinger)
}
function dropFinger(): void {
  hold.release()
  edge.stop()
  finger = null
  overRow.value = null
}
function onFingerMove(e: PointerEvent): void {
  if (!finger || e.pointerId !== finger.pointerId || !hold.ready(e)) return
  edge.track(e, onFingerMove)
  const { row, col } = finger
  const boxOf = (r: number, c: number) => cellEl(r, c)!.getBoundingClientRect()
  if (mode.value === 'swap') {
    overRow.value = props.people.findIndex((_, r) => e.clientY >= boxOf(r, col).top && e.clientY < boxOf(r, col).bottom)
    return
  }
  const at = dates.value.findIndex((_, c) => e.clientX < boxOf(row, c).right)
  const to = at < 0 ? dates.value.length - 1 : at
  if (to === finger.to) return
  finger.to = to
  applyRange(row, col, to, brush.value)
}
function onFingerUp(e: PointerEvent): void {
  if (e.pointerId !== finger?.pointerId) return
  const { row, col, to } = finger
  const over = overRow.value ?? -1
  dropFinger()
  if (mode.value === 'swap') {
    const from = grab.value
    // 按住拖過來的放在 over；點的：先點一格，再點同一天的另一個人
    if (to !== null) {
      if (over >= 0) swap(col, row, over)
      grab.value = null
    } else if (from && from.col === col) {
      swap(col, from.row, row)
      grab.value = null
    } else pickUp(row, col)
  } else if (to === null) {
    apply(row, col, brush.value)
    lastClicked = { row, col }
  }
}
function onFingerCancel(e: PointerEvent): void {
  if (e.pointerId !== finger?.pointerId) return
  if (finger.to !== null) grab.value = null
  dropFinger()
}

// ---- 鍵盤 ----
const focusRow = ref(0)
const focusCol = ref(0)
const cellsOf = (row: Element | undefined | null) => [...(row?.querySelectorAll<HTMLElement>('[role="gridcell"]') ?? [])]
const rowEls = () => [...(scroller.value?.querySelectorAll('tbody tr') ?? [])]
const cellEl = (r: number, c: number): HTMLElement | undefined => cellsOf(rowEls()[r])[c]
const cellPos = (el: HTMLElement) => ({ row: rowEls().indexOf(el.closest('tr')!), col: cellsOf(el.closest('tr')).indexOf(el) })
function moveFocus(r: number, c: number): void {
  focusRow.value = Math.max(0, Math.min(props.people.length - 1, r))
  focusCol.value = Math.max(0, Math.min(dates.value.length - 1, c))
  void nextTick(() => cellEl(focusRow.value, focusCol.value)?.focus())
}
/** 正在用 Shift + 左右填的那一段：從 from 填到 at，填什麼 */
let span: { row: number; from: number; at: number; code: string | null } | null = null
/** 剛用鍵盤填的那一格：接著按 Shift + 右，填的是它，不是筆刷 */
let typed: { row: number; col: number; code: string | null } | null = null
function typeInto(row: number, col: number, code: string | null): void {
  apply(row, col, code)
  typed = { row, col, code }
  span = null
}
// 換了筆刷：接下來填的是新的筆刷
watch(brush, () => {
  typed = null
  span = null
})

// ---- 做到一半名單、日期更新了 ----
// 拿著的、拖著的、停著的跟著同一個人、同一天走；只記第幾列的話，名單重新排序後就換到、填到別人身上
watch([() => props.people.map((p) => p.id), dates], ([ids, days], [oldIds, oldDays]) => {
  if (String([ids, days]) === String([oldIds, oldDays])) return
  const rowOf = (row: number) => ids.indexOf(oldIds[row])
  const colOf = (col: number) => days.indexOf(oldDays[col])
  function follow<T extends { row: number; col: number }>(at: T | null): T | null {
    const next = at && { ...at, row: rowOf(at.row), col: colOf(at.col) }
    return next && next.row >= 0 && next.col >= 0 ? next : null
  }
  if (grab.value) {
    grab.value = follow(grab.value)
    // 那個人、那一天不在表上了
    if (!grab.value) announcement.value = t.value.shiftRoster.cancelled
  }
  drag = follow(drag)
  lastClicked = follow(lastClicked)
  typed = follow(typed)
  if (span) {
    const [row, from, at] = [rowOf(span.row), colOf(span.from), colOf(span.at)]
    span = Math.min(row, from, at) >= 0 ? { ...span, row, from, at } : null
  }
  if (finger) {
    const { to } = finger
    finger = follow(finger)
    if (!finger) dropFinger()
    else {
      if (to !== null) finger.to = Math.max(finger.col, colOf(to))
      edge.again()
    }
  }
  const stay = (now: number, was: number, count: number) => (now >= 0 ? now : Math.max(0, Math.min(was, count - 1)))
  focusRow.value = stay(rowOf(focusRow.value), focusRow.value, ids.length)
  focusCol.value = stay(colOf(focusCol.value), focusCol.value, days.length)
})

function pickUp(row: number, col: number): void {
  grab.value = { row, col }
  announcement.value = t.value.shiftRoster.picked(props.people[row].name, shortDate(dates.value[col]))
}
function onCellKeydown(e: KeyboardEvent, ri: number, ci: number): void {
  if (isShortcut(e)) return
  const k = e.key
  if (k === 'ArrowRight' || k === 'ArrowLeft') {
    e.preventDefault()
    const to = Math.max(0, Math.min(dates.value.length - 1, ci + (k === 'ArrowRight' ? 1 : -1)))
    if (e.shiftKey && !props.readonly && mode.value === 'fill') {
      // 跟按住滑鼠拖過去一樣，從開始按 Shift 的那一格填到這裡；中間停過、焦點沒動就接著填
      const code = typed && typed.row === ri && typed.col === ci ? typed.code : brush.value
      span = span && span.row === ri && span.at === ci ? { ...span, at: to } : { row: ri, from: ci, at: to, code }
      applyRange(ri, span.from, to, span.code)
    }
    moveFocus(ri, to)
    return
  }
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    e.preventDefault()
    // 交換模式拿著格子時只能上下移（同一天）
    moveFocus(ri + (k === 'ArrowDown' ? 1 : -1), ci)
    return
  }
  if (k === 'Home' || k === 'End') {
    e.preventDefault()
    moveFocus(ri, k === 'Home' ? 0 : dates.value.length - 1)
    return
  }
  if (props.readonly) return
  if (k === 'Escape' && grab.value) {
    e.preventDefault()
    grab.value = null
    announcement.value = t.value.shiftRoster.cancelled
    return
  }
  if (k === ' ' || k === 'Enter') {
    e.preventDefault()
    if (mode.value === 'fill') {
      typeInto(ri, ci, brush.value)
    } else if (!grab.value) {
      pickUp(ri, ci)
    } else {
      if (grab.value.col === ci) swap(ci, grab.value.row, ri)
      grab.value = null
    }
    return
  }
  if (k === 'Delete' || k === 'Backspace') {
    e.preventDefault()
    typeInto(ri, ci, null)
    return
  }
  // 班別快捷鍵：直接填入（兩種模式都可以）
  const s = k.length === 1 ? props.shifts.find((x) => keyOf(x) === k.toUpperCase()) : undefined
  if (s) {
    e.preventDefault()
    typeInto(ri, ci, s.code)
  }
}

defineExpose({
  /** 目前的人力不足清單 */
  shortages: () => shortList.value,
  /** 目前的規則提醒 */
  warnings: () => warnings.value,
})
</script>
