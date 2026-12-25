<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-tray-map>
    <!-- 畫筆 -->
    <div v-if="!readonly && !disabled" class="flex flex-wrap items-center gap-2" role="radiogroup" :aria-label="t.brush" data-tray-brushes>
      <button
        v-for="(s, i) in statusList"
        :key="s.value"
        type="button"
        role="radio"
        :aria-checked="brush === s.value"
        class="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="brush === s.value ? 'border-stroke-focus bg-surface-secondary font-medium text-content-primary' : 'border-stroke-light text-content-secondary hover:bg-surface-secondary'"
        :data-tray-brush="s.value"
        @click="brush = s.value"
      >
        <span class="inline-flex h-5 w-5 items-center justify-center rounded border text-xs font-bold" :class="TONE[s.tone ?? 'neutral']" aria-hidden="true">{{ shortOf(s) }}</span>
        {{ s.label }}
        <kbd v-if="i < 9" class="hidden rounded border border-stroke-light px-1 text-[10px] text-content-tertiary sm:inline">{{ i + 1 }}</kbd>
      </button>
      <button
        type="button"
        role="radio"
        :aria-checked="brush === ''"
        class="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="brush === '' ? 'border-stroke-focus bg-surface-secondary font-medium text-content-primary' : 'border-stroke-light text-content-secondary hover:bg-surface-secondary'"
        data-tray-brush=""
        @click="brush = ''"
      >
        <ChptIcon :size="18" color="current">ink_eraser</ChptIcon>
        {{ t.eraser }}
      </button>
      <ChptButton class="ml-auto" size="sm" is-outline color="danger" icon="restart_alt" :disabled="!summary.marked" data-tray-clear @click="clearAll">
        {{ confirmClear ? t.clearConfirm : t.clearAll }}
      </ChptButton>
    </div>

    <!-- 格子 -->
    <div v-uncover-focus class="max-w-full overflow-auto">
      <div
        ref="gridEl"
        class="inline-grid gap-1"
        :style="{ gridTemplateColumns: `auto repeat(${cols}, ${cellSize}px)` }"
        role="grid"
        :aria-label="t.gridLabel(rows, cols)"
        :aria-readonly="readonly || disabled || undefined"
        data-tray-grid
        @keydown="onKeydown"
      >
        <div role="row" class="contents">
          <span role="columnheader" class="sticky left-0 bg-surface-primary" />
          <span v-for="c in cols" :key="c" role="columnheader" class="text-center text-xs tabular-nums text-content-tertiary">{{ rowLabels === 'alpha' ? c : `C${c}` }}</span>
        </div>
        <div v-for="(r, ri) in grid" :key="ri" role="row" class="contents">
          <span role="rowheader" class="sticky left-0 flex items-center justify-end bg-surface-primary pr-1 text-xs tabular-nums text-content-tertiary">{{ rowLabels === 'alpha' ? rowLetter(ri) : `R${ri + 1}` }}</span>
          <template v-for="cell in r" :key="cell.id">
            <span
              v-if="cell.missing"
              role="gridcell"
              :aria-label="t.missing(cell.id)"
              class="rounded border border-dashed border-stroke-light bg-surface-tertiary/40"
              :style="cellStyle"
              :data-tray-cell="cell.id"
              data-missing
            />
            <button
              v-else
              type="button"
              role="gridcell"
              :tabindex="focusId === cell.id ? 0 : -1"
              :aria-label="t.cellLabel(cell.id, cell.status?.label ?? t.empty)"
              :aria-selected="next === cell.id || undefined"
              v-disabled="disabled"
              class="flex items-center justify-center rounded border text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-1"
              :class="[
                cell.status ? TONE[cell.status.tone ?? 'neutral'] : 'border-stroke-default bg-surface-primary text-content-tertiary',
                next === cell.id && !cell.status ? 'border-2 border-dashed border-stroke-focus' : '',
                readonly || disabled ? 'cursor-default' : 'cursor-pointer hover:brightness-95',
              ]"
              :style="cellStyle"
              :data-tray-cell="cell.id"
              :data-status="cell.value || undefined"
              @click="onCellClick(cell.id, $event)"
              @focus="focusId = cell.id"
            >{{ cell.status ? shortOf(cell.status) : '' }}</button>
          </template>
        </div>
      </div>
    </div>

    <!-- 統計 -->
    <div v-if="showSummary" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-content-secondary" data-tray-summary>
      <span v-for="s in statusList" :key="s.value" class="inline-flex items-center gap-1" :data-tray-count="s.value">
        <span class="h-3 w-3 rounded-sm border" :class="TONE[s.tone ?? 'neutral']" aria-hidden="true" />
        {{ s.label }} <strong class="tabular-nums text-content-primary">{{ summary.counts[s.value] ?? 0 }}</strong>
      </span>
      <span>{{ t.emptyCount(summary.empty, summary.total) }}</span>
      <span v-if="next && showNext" class="text-content-tertiary" data-tray-next>{{ t.next(next) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptTrayMap - 穴位盤
 *
 * 托盤、治具、拼板、測試座等 rows × cols 的位置：點格子或用鍵盤標記狀態（良品、不良、跳過 …），即時統計。
 * 方向鍵移動、Enter / 空白鍵用目前的畫筆標記（再按一次清掉）、數字鍵 1–9 直接選狀態、Delete 清掉；
 * Shift + 點擊把上一格到這一格的矩形一起標。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  nextEmptyPosition,
  parseTrayPosition,
  rowLetter,
  setTrayMark,
  summarizeTray,
  trayPosition,
  type TrayMarks,
  type TrayOrder,
  type TrayRowLabels,
  type TrayStatus,
  type TrayTone,
} from '../shared/trayMap'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { isShortcut } from '../shared/typing'

const props = withDefaults(
  defineProps<{
    /** 位置代號 → 狀態值 */
    modelValue?: TrayMarks
    rows: number
    cols: number
    /** 可用的狀態；沒給時為良品 / 不良 / 跳過 */
    statuses?: TrayStatus[] | null
    /** 列代號用字母（A1）或數字（R1C1） */
    rowLabels?: TrayRowLabels
    /** 沒有穴位的位置 */
    missing?: string[]
    /** 「下一個空位」的順序 */
    order?: TrayOrder
    /** 標出下一個空位 */
    showNext?: boolean
    /** 格子邊長（px） */
    cellSize?: number
    showSummary?: boolean
    readonly?: boolean
    disabled?: boolean
  }>(),
  {
    modelValue: () => ({}),
    statuses: null,
    rowLabels: 'alpha',
    missing: () => [],
    order: 'row',
    showNext: false,
    cellSize: 36,
    showSummary: true,
    readonly: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', marks: TrayMarks): void
  /** 標記一個位置（value 為空字串表示清掉） */
  (e: 'mark', position: string, value: string, previous: string): void
  /** 最後一個空位也標了 */
  (e: 'full', marks: TrayMarks): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.trayMap)
useKeepFocus()

const TONE: Record<TrayTone, string> = {
  success: 'border-success bg-success-solid text-white',
  danger: 'border-danger bg-danger-solid text-white',
  warning: 'border-warning bg-warning-solid text-white',
  info: 'border-info bg-info-solid text-white',
  primary: 'border-stroke-focus bg-accent-solid text-white',
  neutral: 'border-stroke-dark bg-surface-tertiary text-content-secondary',
}

const statusList = computed<TrayStatus[]>(
  () =>
    props.statuses ?? [
      { value: 'good', label: t.value.defaults.good, tone: 'success' },
      { value: 'ng', label: t.value.defaults.ng, tone: 'danger' },
      { value: 'skip', label: t.value.defaults.skip, tone: 'neutral' },
    ],
)
const statusOf = (value: string): TrayStatus | undefined => statusList.value.find((s) => s.value === value)
const shortOf = (s: TrayStatus): string => s.short ?? Array.from(s.label)[0] ?? ''

// 同一個 tick 內連續標記時 props 還沒更新，所以自己保留最新的
const marks = shallowRef<TrayMarks>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (marks.value = v),
)

const layout = computed(() => ({ rows: props.rows, cols: props.cols, rowLabels: props.rowLabels, missing: props.missing }))
const missingSet = computed(() => new Set(props.missing.map((m) => m.toUpperCase())))
const grid = computed(() =>
  Array.from({ length: props.rows }, (_, r) =>
    Array.from({ length: props.cols }, (_, c) => {
      const id = trayPosition(r, c, props.rowLabels)
      const value = marks.value[id] ?? ''
      return { id, value, status: value ? statusOf(value) ?? { value, label: value } : undefined, missing: missingSet.value.has(id) }
    }),
  ),
)
const summary = computed(() => summarizeTray(marks.value, layout.value))
const next = computed(() => (props.showNext ? nextEmptyPosition(marks.value, layout.value, props.order) : null))
const cellStyle = computed(() => ({ width: `${props.cellSize}px`, height: `${props.cellSize}px` }))

const brush = ref<string>(statusList.value[0]?.value ?? '')
const focusId = ref<string>(trayPosition(0, 0, props.rowLabels))
const anchor = ref<string | null>(null)
const gridEl = ref<HTMLElement | null>(null)

function isValid(id: string): boolean {
  const p = parseTrayPosition(id)
  return !!p && p.row < props.rows && p.col < props.cols && !missingSet.value.has(trayPosition(p.row, p.col, props.rowLabels))
}

function apply(updates: Array<[string, string]>): void {
  let updated = marks.value
  const changed: Array<[string, string, string]> = []
  for (const [id, value] of updates) {
    const prev = updated[id] ?? ''
    if (prev === value) continue
    updated = setTrayMark(updated, id, value)
    changed.push([id, value, prev])
  }
  if (!changed.length) return
  const wasFull = summary.value.empty === 0
  marks.value = updated
  emit('update:modelValue', updated)
  for (const [id, value, prev] of changed) emit('mark', id, value, prev)
  if (changed.length === 1) {
    const [id, value] = changed[0]
    speak(t.value.cellLabel(id, value ? statusOf(value)?.label ?? value : t.value.empty))
  } else {
    speak(t.value.markedMany(changed.length))
  }
  const after = summarizeTray(updated, layout.value)
  if (!wasFull && after.empty === 0) {
    speak(t.value.full(after.total))
    emit('full', updated)
  }
}

/** 標記一個位置；value 為空字串清掉 */
function mark(id: string, value: string = brush.value): boolean {
  if (props.readonly || props.disabled) return false
  const pos = parseTrayPosition(id)
  if (!pos) return false
  const key = trayPosition(pos.row, pos.col, props.rowLabels)
  if (!isValid(key)) return false
  if (value && !statusOf(value)) return false
  apply([[key, value]])
  return true
}

/** 標記下一個空位（例如掃描一個放一個）；滿了回傳 null */
function markNext(value: string = brush.value): string | null {
  if (props.readonly || props.disabled || !value) return null
  const id = nextEmptyPosition(marks.value, layout.value, props.order)
  if (!id || !mark(id, value)) return null
  return id
}

/** 全部標成同一個狀態（空字串為全部清掉） */
function fill(value: string): void {
  if (props.readonly || props.disabled) return
  const ids = grid.value.flat().filter((c) => !c.missing).map((c) => c.id)
  apply(ids.map((id) => [id, value]))
}

function onCellClick(id: string, e: MouseEvent): void {
  if (props.readonly || props.disabled) return
  focusId.value = id
  if (e.shiftKey && anchor.value) {
    const a = parseTrayPosition(anchor.value)
    const b = parseTrayPosition(id)
    if (a && b) {
      const updates: Array<[string, string]> = []
      for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
        for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) {
          const key = trayPosition(r, c, props.rowLabels)
          if (isValid(key)) updates.push([key, brush.value])
        }
      apply(updates)
      anchor.value = id
      return
    }
  }
  anchor.value = id
  // 同一個狀態再點一次就清掉
  apply([[id, (marks.value[id] ?? '') === brush.value ? '' : brush.value]])
}

function moveFocus(dr: number, dc: number, toEdge = false): void {
  const p = parseTrayPosition(focusId.value) ?? { row: 0, col: 0 }
  let { row, col } = p
  let first = false
  if (toEdge) {
    // Home / End：先到這一列的頭或尾，遇到沒有穴位的再往內找
    col = dc < 0 ? 0 : props.cols - 1
    dc = -dc
    first = true
  }
  for (let step = 0; step <= props.rows * props.cols; step++) {
    if (!first) {
      row += dr
      col += dc
    }
    first = false
    if (row < 0 || row >= props.rows || col < 0 || col >= props.cols) return
    const id = trayPosition(row, col, props.rowLabels)
    if (!missingSet.value.has(id)) {
      focusId.value = id
      gridEl.value?.querySelector<HTMLElement>(`[data-tray-cell="${id}"]`)?.focus()
      return
    }
  }
}

function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
  if (moves[e.key]) {
    e.preventDefault()
    moveFocus(...moves[e.key])
    return
  }
  if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    moveFocus(0, e.key === 'Home' ? -1 : 1, true)
    return
  }
  if (props.readonly || props.disabled) return
  const id = focusId.value
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    anchor.value = id
    apply([[id, (marks.value[id] ?? '') === brush.value ? '' : brush.value]])
  } else if (e.key === 'Delete' || e.key === 'Backspace' || e.key === '0') {
    e.preventDefault()
    apply([[id, '']])
  } else if (/^[1-9]$/.test(e.key)) {
    const s = statusList.value[Number(e.key) - 1]
    if (!s) return
    e.preventDefault()
    brush.value = s.value
    apply([[id, s.value]])
  }
}

// 清除全部要按兩次
const confirmClear = ref(false)
let clearTimer: ReturnType<typeof setTimeout> | null = null
function clearAll(): void {
  if (!confirmClear.value) {
    confirmClear.value = true
    if (clearTimer) clearTimeout(clearTimer)
    clearTimer = setTimeout(() => (confirmClear.value = false), 3000)
    return
  }
  confirmClear.value = false
  fill('')
}
onBeforeUnmount(() => {
  if (clearTimer) clearTimeout(clearTimer)
})

defineExpose({ mark, markNext, fill, clear: () => fill(''), brush, next, summary })
</script>
