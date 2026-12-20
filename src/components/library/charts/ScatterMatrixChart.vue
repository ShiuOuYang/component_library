<template>
  <div ref="containerRef" class="scatter-matrix-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="strongest" data-strongest>{{ t.strongest(labelOf(strongest.a), labelOf(strongest.b), rText(strongest.r)) }}</span>
      <span v-if="brushState" class="inline-flex items-center gap-1 tabular-nums" data-brush-count>
        {{ t.brushed(selected.size, rowCount) }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-brush
          @click="setBrush(null)"
        >{{ t.clear }}</button>
      </span>
    </div>
    <ul v-if="groups.length > 1" class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-secondary" :aria-label="t.legend" data-legend>
      <li v-for="g in groups" :key="g" class="inline-flex items-center gap-1">
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: colorOfGroup(g) }" aria-hidden="true" />{{ g || '—' }}
      </li>
    </ul>

    <p v-if="columns.length < 2 || !rowCount" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        ref="svgRef"
        :width="svgSize"
        :height="svgSize"
        class="sm-svg block touch-none select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearCursor"
        @mouseleave="onLeave"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
      >
        <g v-for="cell in cells" :key="`${cell.row}-${cell.col}`" :data-cell="`${cell.row}-${cell.col}`" :data-kind="cell.kind">
          <rect
            :x="cell.x"
            :y="cell.y"
            :width="cellSize"
            :height="cellSize"
            :style="{
              fill: cell.kind === 'upper' && cell.r !== null ? (cell.r >= 0 ? chartPalette.primary : chartPalette.critical) : chartTheme.surface,
              fillOpacity: cell.kind === 'upper' && cell.r !== null ? Math.abs(cell.r) * 0.22 : 1,
              stroke: isCursor(cell) ? chartTheme.text : chartTheme.border,
            }"
            :stroke-width="isCursor(cell) ? 2 : 1"
            :class="cell.kind === 'lower' ? 'cursor-crosshair' : cell.kind === 'upper' ? 'cursor-pointer' : ''"
            data-cell-bg
            @pointerdown="cell.kind === 'lower' ? onPointerDown($event, cell) : undefined"
            @mouseenter="onCellEnter(cell)"
            @click="cell.kind === 'upper' ? pairClick(cell) : undefined"
          />

          <!-- 對角線：欄位名稱＋分布 -->
          <template v-if="cell.kind === 'diag'">
            <rect
              v-for="(b, bi) in cell.bins"
              :key="bi"
              :x="b.x"
              :y="b.y"
              :width="Math.max(0.5, b.w - 1)"
              :height="b.h"
              :style="{ fill: chartPalette.deemphasis }"
              pointer-events="none"
              aria-hidden="true"
            />
            <rect
              v-for="(b, bi) in cell.selBins"
              :key="`s${bi}`"
              :x="b.x"
              :y="b.y"
              :width="Math.max(0.5, b.w - 1)"
              :height="b.h"
              :style="{ fill: chartPalette.primary }"
              pointer-events="none"
              aria-hidden="true"
              data-sel-bin
            />
            <text :x="cell.x + 5" :y="cell.y + 13" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }" pointer-events="none" data-diag-label>{{ cell.label }}</text>
          </template>

          <!-- 上三角：相關係數 -->
          <text
            v-else-if="cell.kind === 'upper'"
            :x="cell.x + cellSize / 2"
            :y="cell.y + cellSize / 2"
            text-anchor="middle"
            dy="0.35em"
            :font-size="cell.r === null ? 11 : Math.round(11 + Math.abs(cell.r) * Math.min(10, cellSize / 12))"
            font-weight="600"
            class="tabular-nums"
            :style="{ fill: chartTheme.text }"
            pointer-events="none"
            data-r
          >{{ cell.r === null ? '—' : rText(cell.r) }}</text>

          <!-- 下三角：散佈圖 -->
          <g v-else @pointerdown="onPointerDown($event, cell)">
            <circle
              v-for="pt in cell.points"
              :key="pt.i"
              :cx="pt.x"
              :cy="pt.y"
              :r="pt.i === hoverRow ? props.pointRadius + 2 : props.pointRadius"
              :style="{
                fill: pt.dim ? chartPalette.muted : colorOfGroup(groupOf(pt.i)),
                stroke: pt.i === hoverRow ? chartTheme.text : 'none',
                opacity: pt.dim ? 0.45 : 0.85,
              }"
              :stroke-width="pt.i === hoverRow ? 1.5 : 0"
              :data-point="pt.i"
              @mouseenter="onPointEnter(pt.i, cell)"
            />
            <rect
              v-if="liveBrush && liveBrush.row === cell.row && liveBrush.col === cell.col"
              :x="Math.min(liveBrush.px0, liveBrush.px1)"
              :y="Math.min(liveBrush.py0, liveBrush.py1)"
              :width="Math.abs(liveBrush.px1 - liveBrush.px0)"
              :height="Math.abs(liveBrush.py1 - liveBrush.py0)"
              :style="{ fill: chartPalette.primary, stroke: chartPalette.primary }"
              fill-opacity="0.12"
              stroke-width="1"
              pointer-events="none"
              data-brush
            />
          </g>
        </g>

        <!-- 外框刻度：最下面一列寫 x 範圍、最左邊一欄寫 y 範圍 -->
        <g aria-hidden="true">
          <template v-for="(col, ci) in columns" :key="`x${col.key}`">
            <text :x="M.l + ci * cellSize + 2" :y="M.t + n * cellSize + 12" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ fmt(col.extent[0]) }}</text>
            <text :x="M.l + (ci + 1) * cellSize - 2" :y="M.t + n * cellSize + 12" text-anchor="end" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ fmt(col.extent[1]) }}</text>
          </template>
          <template v-for="(col, ri) in columns" :key="`y${col.key}`">
            <text :x="M.l - 4" :y="M.t + (ri + 1) * cellSize - 2" text-anchor="end" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ fmt(col.extent[0]) }}</text>
            <text :x="M.l - 4" :y="M.t + ri * cellSize + 9" text-anchor="end" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ fmt(col.extent[1]) }}</text>
          </template>
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
        <div
          v-if="tooltipData && props.enableTooltip"
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <template v-if="tooltipData.type === 'point'">
            <div class="mb-0.5 font-medium text-content-primary">{{ tooltipData.label }}</div>
            <div v-for="c in columns" :key="c.key" class="flex gap-3 tabular-nums" :class="c.key === tooltipData.x || c.key === tooltipData.y ? 'font-semibold text-content-primary' : 'text-content-secondary'">
              <span>{{ c.label }}</span><span class="ml-auto">{{ valueText(c, tooltipData.index) }}</span>
            </div>
          </template>
          <template v-else-if="tooltipData.type === 'pair'">
            <div class="font-medium text-content-primary">{{ labelOf(tooltipData.x) }} × {{ labelOf(tooltipData.y) }}</div>
            <div class="tabular-nums text-content-secondary">{{ tooltipData.r === null ? t.noCorr : `r = ${rText(tooltipData.r)}${t.separator}${strengthText(tooltipData.r)}` }}</div>
            <div class="tabular-nums text-content-tertiary">n = {{ tooltipData.n }}</div>
          </template>
          <template v-else>
            <div class="font-medium text-content-primary">{{ labelOf(tooltipData.x) }}</div>
            <div class="tabular-nums text-content-secondary">{{ tooltipData.text }}</div>
          </template>
        </div>
      </slot>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.pair }}</th>
            <th scope="col">r</th>
            <th scope="col">n</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in pairList" :key="`${p.a}-${p.b}`">
            <th scope="row">{{ labelOf(p.a) }} × {{ labelOf(p.b) }}</th>
            <td>{{ p.r === null ? '—' : rText(p.r) }}</td>
            <td>{{ p.n }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  brushIndices,
  columnBins,
  inferMatrixFields,
  matrixColumns,
  matrixStep,
  pairCorrelation,
  strongestPair,
  type MatrixBrush,
  type MatrixColumn,
  type MatrixField,
  type MatrixMove,
} from './utils/scatterMatrix'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * ScatterMatrixChart —— 散佈圖矩陣
 *
 * 多個製程參數（溫度、壓力、轉速、厚度…）兩兩畫散佈圖：下三角是散佈圖、上三角是相關係數（越深越相關，藍正紅負）、
 * 對角線是各參數的分布。一次看出哪些參數彼此相關、哪幾筆在每一張圖都偏離。
 *
 * - 標題列寫出相關最強的一對
 * - 在任一張散佈圖上拖曳框選（v-model:brush）：選到的列在所有格子、對角線分布同時強調，其他變灰（連動篩選）
 * - 滑過一點：同一列在所有格子一起放大，提示框列出該列所有參數；滑過上三角看 r、n 與強弱
 * - 點上三角的格子或鍵盤 Enter 送出 pair-click（例如帶到 ScatterChart 細看）
 * - 鍵盤：Tab 進入後方向鍵在格子之間移動、Home / End、Enter 選這一對、Esc 清除框選
 */

export interface ScatterMatrixPair {
  x: string
  y: string
  r: number | null
  n: number
}

export interface ScatterMatrixRowEvent {
  index: number
  label: string
  datum: Record<string, unknown>
}

export interface ScatterMatrixChartProps {
  /** 每列一筆，例如 { lot: 'L01', temp: 182, pressure: 6.1, speed: 1200, thickness: 0.52 } */
  data: Record<string, unknown>[]
  /** 要比較的欄位（2–6 個最好讀）；不給時取數值欄位 */
  fields?: MatrixField[]
  /** 每列的名稱欄位（提示框） */
  labelField?: string
  /** 群組欄位（依群組上色） */
  groupField?: string
  groupColors?: Record<string, string>
  /** 對角線分布的分箱數 */
  bins?: number
  /** 框選範圍（可 v-model:brush） */
  brush?: MatrixBrush | null
  pointRadius?: number
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.scatterMatrix)

const props = withDefaults(defineProps<ScatterMatrixChartProps>(), {
  fields: () => [],
  labelField: 'label',
  groupField: '',
  groupColors: () => ({}),
  bins: 10,
  brush: null,
  pointRadius: 2.5,
  width: 560,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-hover', row: ScatterMatrixRowEvent | null): void
  (e: 'pair-click', pair: ScatterMatrixPair): void
  (e: 'update:brush', brush: MatrixBrush | null): void
  (e: 'selection-change', indices: number[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const fieldList = computed(() => (props.fields.length ? props.fields : inferMatrixFields(props.data, [props.labelField, props.groupField].filter(Boolean))))
const columns = computed(() => matrixColumns(props.data, fieldList.value))
const n = computed(() => columns.value.length)
const rowCount = computed(() => props.data.length)
const strongest = computed(() => strongestPair(columns.value))
const pairList = computed(() => {
  const out: Array<{ a: string; b: string; r: number | null; n: number }> = []
  for (let i = 0; i < columns.value.length; i++)
    for (let j = i + 1; j < columns.value.length; j++) out.push({ a: columns.value[i].key, b: columns.value[j].key, ...pairCorrelation(columns.value[i], columns.value[j]) })
  return out
})
const groups = computed(() => {
  if (!props.groupField) return []
  return [...new Set(props.data.map((d) => String(d[props.groupField] ?? '')))]
})
const groupOf = (i: number) => (props.groupField ? String(props.data[i]?.[props.groupField] ?? '') : '')
const colorOfGroup = (g: string) => {
  if (props.groupColors[g]) return props.groupColors[g]
  const i = groups.value.indexOf(g)
  return i < 0 || groups.value.length <= 1 ? chartPalette.primary : chartPalette.categorical[i % chartPalette.categorical.length]
}

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : d3.format('~s')(Number(v.toPrecision(4))).replace('G', 'B'))
const fullFmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : d3.format(',~f')(Number(v.toPrecision(6))))
const rText = (r: number) => r.toFixed(2).replace('-', '−')
const labelOf = (key: string) => columns.value.find((c) => c.key === key)?.label ?? key
const valueText = (c: MatrixColumn, i: number) => {
  const v = c.values[i]
  return v === null || v === undefined ? '—' : c.unit ? `${fullFmt(v)} ${c.unit}` : fullFmt(v)
}
const strengthText = (r: number) => {
  const a = Math.abs(r)
  return a >= 0.7 ? t.value.strong : a >= 0.4 ? t.value.moderate : a >= 0.2 ? t.value.weak : t.value.none
}
const rowLabel = (i: number) => {
  const v = props.data[i]?.[props.labelField]
  return v === undefined || v === null ? String(i + 1) : String(v)
}

// === 版面 ===
const M = { l: 30, t: 4, r: 4, b: 16 }
const svgSize = computed(() => Math.max(220, Math.min(effectiveWidth.value, 900)))
const cellSize = computed(() => (svgSize.value - M.l - M.r) / Math.max(1, n.value))
const PAD = 4
const xPx = (c: number, v: number) => {
  const [lo, hi] = columns.value[c].extent
  const x0 = M.l + c * cellSize.value + PAD
  return x0 + ((v - lo) / (hi - lo)) * (cellSize.value - PAD * 2)
}
const yPx = (r: number, v: number) => {
  const [lo, hi] = columns.value[r].extent
  const y1 = M.t + (r + 1) * cellSize.value - PAD
  return y1 - ((v - lo) / (hi - lo)) * (cellSize.value - PAD * 2)
}
const xVal = (c: number, px: number) => {
  const [lo, hi] = columns.value[c].extent
  return lo + ((px - (M.l + c * cellSize.value + PAD)) / (cellSize.value - PAD * 2)) * (hi - lo)
}
const yVal = (r: number, py: number) => {
  const [lo, hi] = columns.value[r].extent
  return lo + ((M.t + (r + 1) * cellSize.value - PAD - py) / (cellSize.value - PAD * 2)) * (hi - lo)
}

// === 框選狀態 ===
const brushState = ref<MatrixBrush | null>(props.brush)
watch(
  () => props.brush,
  (b) => (brushState.value = b),
)
const selected = computed(() => new Set(brushState.value ? brushIndices(columns.value, brushState.value) : []))
const liveBrush = ref<{ row: number; col: number; px0: number; py0: number; px1: number; py1: number } | null>(null)

type Cell = {
  row: number
  col: number
  kind: 'lower' | 'upper' | 'diag'
  x: number
  y: number
  r: number | null
  pairN: number
  label: string
  points: Array<{ i: number; x: number; y: number; dim: boolean }>
  bins: Array<{ x: number; y: number; w: number; h: number }>
  selBins: Array<{ x: number; y: number; w: number; h: number }>
}

const cells = computed<Cell[]>(() => {
  const out: Cell[] = []
  const cs = cellSize.value
  const hasSel = !!brushState.value
  for (let row = 0; row < n.value; row++) {
    for (let col = 0; col < n.value; col++) {
      const x = M.l + col * cs
      const y = M.t + row * cs
      const kind: Cell['kind'] = row === col ? 'diag' : row > col ? 'lower' : 'upper'
      const cell: Cell = { row, col, kind, x, y, r: null, pairN: 0, label: '', points: [], bins: [], selBins: [] }
      if (kind === 'upper') {
        const pc = pairCorrelation(columns.value[col], columns.value[row])
        cell.r = pc.r
        cell.pairN = pc.n
      } else if (kind === 'diag') {
        const c = columns.value[col]
        cell.label = clipText(c.label, cs - 10, { min: 2 })
        const all = columnBins(c, props.bins)
        const max = Math.max(1, ...all.map((b) => b.count))
        const top = y + 20
        const h = cs - 20 - PAD
        const bw = (cs - PAD * 2) / all.length
        cell.bins = all.map((b, bi) => ({ x: x + PAD + bi * bw, y: top + h - (b.count / max) * h, w: bw, h: (b.count / max) * h }))
        if (hasSel) {
          const sub: MatrixColumn = { ...c, values: c.values.map((v, i) => (selected.value.has(i) ? v : null)) }
          cell.selBins = columnBins(sub, props.bins).map((b, bi) => ({ x: x + PAD + bi * bw, y: top + h - (b.count / max) * h, w: bw, h: (b.count / max) * h }))
        }
      } else {
        const cx = columns.value[col]
        const cy = columns.value[row]
        cx.values.forEach((v, i) => {
          const w = cy.values[i]
          if (v === null || w === null || w === undefined) return
          cell.points.push({ i, x: xPx(col, v), y: yPx(row, w), dim: hasSel && !selected.value.has(i) })
        })
        // 🔧 選到的點畫在最上面
        if (hasSel) cell.points.sort((a, b) => Number(a.dim === false) - Number(b.dim === false))
      }
      out.push(cell)
    }
  }
  return out
})

// === 滑過 / 鍵盤狀態 ===
const hoverRow = ref<number | null>(null)
const hoverCell = ref<{ row: number; col: number } | null>(null)
const cursor = ref<{ row: number; col: number } | null>(null)
const liveText = ref('')
const isCursor = (c: Cell) => !!cursor.value && cursor.value.row === c.row && cursor.value.col === c.col

type Tip =
  | { type: 'point'; index: number; label: string; x: string; y: string }
  | { type: 'pair'; x: string; y: string; r: number | null; n: number }
  | { type: 'field'; x: string; text: string }

function fieldSummary(c: MatrixColumn): string {
  const ok = c.values.filter((v): v is number => v !== null)
  if (!ok.length) return '—'
  const u = (v: number) => (c.unit ? `${fullFmt(v)} ${c.unit}` : fullFmt(v))
  return t.value.fieldText(u(Math.min(...ok)), u(ok.reduce((s, v) => s + v, 0) / ok.length), u(Math.max(...ok)))
}
function tipOf(row: number, col: number): Tip | null {
  const a = columns.value[col]
  const b = columns.value[row]
  if (!a || !b) return null
  if (row === col) return { type: 'field', x: a.key, text: fieldSummary(a) }
  const pc = pairCorrelation(a, b)
  return { type: 'pair', x: a.key, y: b.key, r: pc.r, n: pc.n }
}
const tooltipData = computed<Tip | null>(() => {
  if (liveBrush.value) return null
  if (hoverRow.value !== null && hoverCell.value) {
    return { type: 'point', index: hoverRow.value, label: rowLabel(hoverRow.value), x: columns.value[hoverCell.value.col]?.key ?? '', y: columns.value[hoverCell.value.row]?.key ?? '' }
  }
  const c = hoverCell.value ?? cursor.value
  if (!c) return null
  return tipOf(c.row, c.col)
})
const tooltipStyle = computed(() => {
  const c = hoverCell.value ?? cursor.value
  if (!c) return {}
  let x = M.l + (c.col + 0.5) * cellSize.value
  let y = M.t + (c.row + 0.5) * cellSize.value
  if (hoverRow.value !== null) {
    const vx = columns.value[c.col]?.values[hoverRow.value]
    const vy = columns.value[c.row]?.values[hoverRow.value]
    if (vx !== null && vx !== undefined && vy !== null && vy !== undefined) {
      x = xPx(c.col, vx)
      y = yPx(c.row, vy)
    }
  }
  return tooltipPlacement(x, y, svgSize.value, svgSize.value, 190, 30 + 18 * n.value)
})

function onCellEnter(cell: Cell): void {
  if (liveBrush.value) return
  hoverCell.value = { row: cell.row, col: cell.col }
  if (cell.kind !== 'lower' && hoverRow.value !== null) {
    hoverRow.value = null
    emit('point-hover', null)
  }
}
function onPointEnter(i: number, cell: Cell): void {
  if (liveBrush.value) return
  hoverCell.value = { row: cell.row, col: cell.col }
  if (hoverRow.value === i) return
  hoverRow.value = i
  liveText.value = `${rowLabel(i)}${t.value.separator}${columns.value.map((c) => `${c.label} ${valueText(c, i)}`).join(t.value.listSeparator)}`
  emit('point-hover', { index: i, label: rowLabel(i), datum: props.data[i] })
}
function onLeave(): void {
  hoverCell.value = null
  if (hoverRow.value !== null) {
    hoverRow.value = null
    emit('point-hover', null)
  }
}
function clearCursor(): void {
  cursor.value = null
}

// === 框選（滑鼠 / 觸控拖曳） ===
function localPoint(e: PointerEvent): { x: number; y: number } {
  const r = svgRef.value?.getBoundingClientRect()
  return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
}
function onPointerDown(e: PointerEvent, cell: Cell): void {
  if (cell.kind !== 'lower' || e.button > 0) return
  e.preventDefault()
  e.stopPropagation()
  const p = localPoint(e)
  liveBrush.value = { row: cell.row, col: cell.col, px0: p.x, py0: p.y, px1: p.x, py1: p.y }
  try {
    svgRef.value?.setPointerCapture?.(e.pointerId)
  } catch {
    // 🔧 jsdom 或已釋放的指標：忽略
  }
}
function onPointerMove(e: PointerEvent): void {
  const b = liveBrush.value
  if (!b) return
  const p = localPoint(e)
  const x0 = M.l + b.col * cellSize.value
  const y0 = M.t + b.row * cellSize.value
  b.px1 = Math.min(x0 + cellSize.value, Math.max(x0, p.x))
  b.py1 = Math.min(y0 + cellSize.value, Math.max(y0, p.y))
}
function onPointerUp(): void {
  const b = liveBrush.value
  if (!b) return
  liveBrush.value = null
  // 🔧 幾乎沒拖曳：當作點一下，清除框選
  if (Math.abs(b.px1 - b.px0) < 3 && Math.abs(b.py1 - b.py0) < 3) {
    if (brushState.value) setBrush(null)
    return
  }
  setBrush({
    x: columns.value[b.col].key,
    y: columns.value[b.row].key,
    x0: xVal(b.col, Math.min(b.px0, b.px1)),
    x1: xVal(b.col, Math.max(b.px0, b.px1)),
    y0: yVal(b.row, Math.max(b.py0, b.py1)),
    y1: yVal(b.row, Math.min(b.py0, b.py1)),
  })
}
function setBrush(b: MatrixBrush | null): void {
  brushState.value = b
  emit('update:brush', b)
  const idx = b ? brushIndices(columns.value, b) : []
  emit('selection-change', idx)
  liveText.value = b ? t.value.brushed(idx.length, rowCount.value) : t.value.cleared
}

function pairClick(cell: Cell): void {
  const a = columns.value[cell.col]
  const b = columns.value[cell.row]
  if (!a || !b || cell.row === cell.col) return
  const pc = pairCorrelation(a, b)
  emit('pair-click', { x: a.key, y: b.key, ...pc })
}

function onKeydown(event: KeyboardEvent): void {
  if (n.value < 2) return
  const moves: Record<string, MatrixMove> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'first', End: 'last' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    hoverCell.value = null
    hoverRow.value = null
    cursor.value = cursor.value ? matrixStep(n.value, cursor.value.row, cursor.value.col, moves[k]) : { row: 1, col: 0 }
    const tip = tipOf(cursor.value.row, cursor.value.col)
    if (tip?.type === 'pair') liveText.value = tip.r === null ? `${labelOf(tip.x)} × ${labelOf(tip.y)}${t.value.separator}${t.value.noCorr}` : t.value.pairText(labelOf(tip.x), labelOf(tip.y), rText(tip.r), strengthText(tip.r), tip.n)
    else if (tip?.type === 'field') liveText.value = `${labelOf(tip.x)}${t.value.separator}${tip.text}`
    return
  }
  if ((k === 'Enter' || k === ' ') && cursor.value) {
    event.preventDefault()
    const cell = cells.value.find((c) => c.row === cursor.value!.row && c.col === cursor.value!.col)
    if (cell) pairClick(cell)
    return
  }
  if (k === 'Escape') {
    cursor.value = null
    if (brushState.value) setBrush(null)
  }
}

const ariaLabel = computed(() => {
  const s = strongest.value
  return `${t.value.summary(props.title || t.value.title, n.value, rowCount.value, s ? `${labelOf(s.a)} × ${labelOf(s.b)}` : '', s ? rText(s.r) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 各欄位的值與範圍 */
  columns: () => columns.value,
  /** 目前框選到的列位置 */
  selectedIndices: () => [...selected.value],
})
</script>

<style scoped>
.sm-svg {
  overflow: visible;
  outline: none;
}

.sm-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
