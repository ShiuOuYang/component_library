<template>
  <div ref="containerRef" class="scatter-matrix-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="strongest" data-strongest>{{ t.strongest(labelOf(strongest.a), labelOf(strongest.b), rText(strongest.r)) }}</span>
      <span v-if="props.methodSwitchable && columns.length > 1" class="ml-auto inline-flex items-center gap-1.5">
        {{ t.method }}
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.method" data-method-switch>
          <button
            v-for="o in methodOptions"
            :key="o.value"
            type="button"
            class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
            :aria-pressed="methodState === o.value"
            :data-method="o.value"
            @click="setMethod(o.value)"
          >{{ o.label }}</button>
        </span>
      </span>
    </div>
    <div v-if="topPairList.length" class="flex flex-wrap items-center gap-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2" data-top-pairs>
      <span>{{ t.topPairs }}</span>
      <button
        v-for="p in topPairList"
        :key="`${p.a}|${p.b}`"
        type="button"
        class="rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
        :aria-pressed="isFocusPair(p.a, p.b)"
        :data-top-pair="`${p.a}|${p.b}`"
        @click="toggleFocusPair(p)"
      >{{ labelOf(p.a) }} × {{ labelOf(p.b) }} {{ rText(p.r) }}</button>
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
        class="sm-svg block touch-pan-y touch-pinch-zoom select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="onBlur"
        @mouseleave="onLeave"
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
              stroke: isCursor(cell) || isFocusCell(cell) ? chartTheme.text : chartTheme.border,
            }"
            :stroke-width="isCursor(cell) || isFocusCell(cell) ? 2 : 1"
            :data-focus="isFocusCell(cell) ? '' : undefined"
            :class="cell.kind === 'lower' ? 'cursor-crosshair' : cell.kind === 'upper' ? 'cursor-pointer' : ''"
            data-cell-bg
            @pointerdown="cell.kind === 'lower' ? onPointerDown($event, cell) : undefined"
            @mouseenter="onCellEnter(cell, $event)"
            @mousemove="onCellMove(cell, $event)"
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
          <template v-else-if="cell.kind === 'upper'">
          <text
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
          <text
            v-if="cell.selR !== null && cellSize >= 56"
            :x="cell.x + cellSize / 2"
            :y="cell.y + cellSize - 8"
            text-anchor="middle"
            font-size="10"
            class="tabular-nums"
            :style="{ fill: chartTheme.textMuted }"
            pointer-events="none"
            data-selected-r
          >{{ t.selectedR(rText(cell.selR)) }}</text>
          </template>

          <!-- 下三角：散佈圖 -->
          <g v-else @pointerdown="onPointerDown($event, cell)">
            <!-- 點很多時合成路徑、自己一層（滑過時不用重畫），滑過的另外畫 -->
            <template v-if="cell.dots">
              <g class="will-change-transform" pointer-events="none">
                <path
                  v-for="l in cell.dots.layers"
                  :key="l.key"
                  :d="l.d"
                  fill="none"
                  :stroke-width="dotR * 2"
                  stroke-linecap="round"
                  :style="{ stroke: l.color, opacity: l.dim ? 0.45 : 0.85 }"
                  data-dots
                />
              </g>
              <circle
                v-if="hoverRow !== null && Number.isFinite(cell.dots.px[hoverRow])"
                :cx="cell.dots.px[hoverRow]"
                :cy="cell.dots.py[hoverRow]"
                :r="props.pointRadius + 2"
                :style="{ fill: colorOfGroup(groupOf(hoverRow)), stroke: chartTheme.text }"
                stroke-width="1.5"
                pointer-events="none"
                data-hover-dot
              />
            </template>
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
              @mouseenter="onPointEnter(pt.i, cell, $event)"
            />
            <line
              v-if="cell.fit"
              :x1="cell.fit.x1"
              :y1="cell.fit.y1"
              :x2="cell.fit.x2"
              :y2="cell.fit.y2"
              :style="{ stroke: chartTheme.text }"
              stroke-width="1.25"
              pointer-events="none"
              data-fit
            />
            <rect
              v-if="boxView && boxView.row === cell.row && boxView.col === cell.col"
              :x="boxView.x"
              :y="boxView.y"
              :width="boxView.width"
              :height="boxView.height"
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
            <template v-if="edges[ci].fits">
              <text :x="M.l + ci * cellSize + 2" :y="M.t + n * cellSize + 12" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ edges[ci].texts[0] }}</text>
              <text :x="M.l + (ci + 1) * cellSize - 2" :y="M.t + n * cellSize + 12" text-anchor="end" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ edges[ci].texts[1] }}</text>
            </template>
          </template>
          <template v-for="(col, ri) in columns" :key="`y${col.key}`">
            <text :x="M.l - 4" :y="M.t + (ri + 1) * cellSize - 2" text-anchor="end" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ edges[ri].texts[0] }}</text>
            <text :x="M.l - 4" :y="M.t + ri * cellSize + 9" text-anchor="end" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ edges[ri].texts[1] }}</text>
          </template>
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
        <div
          v-if="tooltipData && props.enableTooltip"
          v-tip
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
    <p v-if="brushState" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-brush-count>
      {{ t.brushed(selected.size, rowCount) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-brush
        @click="setBrush(null)"
      >{{ t.clear }}</button>
    </p>
    <div v-if="comparisonViews.length" class="flex flex-wrap items-center gap-1.5 text-xs" data-comparison>
      <span class="text-content-secondary">{{ t.compareTitle }}</span>
      <span v-for="c in comparisonViews" :key="c.key" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-compare="c.key">{{ c.text }}</span>
    </div>

    <ChartHiddenTable>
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
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useFollowItem } from './composables/useFollowItem'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { boxStep, isArrow, mouseMoved, stretchBox, type KeyBox, type KeyRun } from './utils/keyBox'
import { rowMark } from './utils/trackItems'
import { estimateTextWidth } from './utils/chartText'
import {
  brushIndices,
  columnBins,
  compareSelection,
  inferMatrixFields,
  matrixColumns,
  matrixStep,
  pairCorrelation,
  type MatrixBrush,
  type MatrixColumn,
  type MatrixField,
  type MatrixMove,
} from './utils/scatterMatrix'
import { marginalFit } from './utils/marginalScatter'
import type { CorrelationMethod } from './utils/correlation'
import { nearestPointIndex } from './utils/largeData'
import { numberText, ticksFormat } from './utils/numberText'
import { DRAWN_DOTS, MANY_DOTS, dotLayers, dotRadius } from './utils/thin'
import { useLocale } from '../shared/config'
import { clipNames } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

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
 * - method-switchable：線性（Pearson）或等級（Spearman）相關；show-regression 在每張散佈圖畫趨勢線（框選時只用選到的點）
 * - show-comparison：框選後列出選到的與其他的在每個參數差幾個標準差，上三角另寫框選範圍內的相關係數
 * - top-pairs：列出最相關的幾對，點一下標出那兩格
 * - 鍵盤：Tab 進入後方向鍵在格子之間移動、Home / End、Enter 選這一對、Esc 清除框選；
 *   在下三角的格子按 Shift + 方向鍵框選：按哪邊就只留那一側的點，馬上往回按就放寬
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
  /** 相關係數的算法（v-model:method） */
  method?: CorrelationMethod
  /** 顯示算法的切換 */
  methodSwitchable?: boolean
  /** 每張散佈圖畫趨勢線 */
  showRegression?: boolean
  /** 框選後比較選到的與其他的 */
  showComparison?: boolean
  /** 列出最相關的幾對（0 不列） */
  topPairs?: number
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
  method: 'pearson',
  methodSwitchable: false,
  showRegression: false,
  showComparison: false,
  topPairs: 0,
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
  (e: 'update:method', method: CorrelationMethod): void
  (e: 'selection-change', indices: number[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: onLeave, marks: '[data-cell-bg], [data-point]', data: () => props.data })

// === 資料 ===
const fieldList = computed(() => (props.fields.length ? props.fields : inferMatrixFields(props.data, [props.labelField, props.groupField].filter(Boolean))))
const columns = computed(() => matrixColumns(props.data, fieldList.value))
const n = computed(() => columns.value.length)
const rowCount = computed(() => props.data.length)
const methodState = ref<CorrelationMethod>(props.method)
watch(
  () => props.method,
  (v) => {
    methodState.value = v
  },
)
const methodOptions = computed(() => [
  { value: 'pearson' as const, label: t.value.pearson },
  { value: 'spearman' as const, label: t.value.spearman },
])
function setMethod(v: CorrelationMethod): void {
  if (v === methodState.value) return
  methodState.value = v
  emit('update:method', v)
  liveText.value = t.value.methodSet(v === 'spearman' ? t.value.spearman : t.value.pearson)
}
/** ✅ 每一對的相關係數：標題、最相關的幾對、上三角、提示都用同一份 */
const pairs = computed(() => {
  const out = new Map<string, { a: string; b: string; r: number | null; n: number }>()
  const cs = columns.value
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++) out.set(`${i}-${j}`, { a: cs[i].key, b: cs[j].key, ...pairCorrelation(cs[i], cs[j], methodState.value) })
  return out
})
const pairAt = (row: number, col: number) => pairs.value.get(`${Math.min(row, col)}-${Math.max(row, col)}`)!
const ranked = computed(() => [...pairs.value.values()].filter((p): p is typeof p & { r: number } => p.r !== null).sort((x, y) => Math.abs(y.r) - Math.abs(x.r)))
const strongest = computed(() => ranked.value[0] ?? null)
// 最相關的幾對；點一下標出那兩格
const topPairList = computed(() => (props.topPairs > 0 ? ranked.value.slice(0, Math.floor(props.topPairs)) : []))
const focusPair = ref<{ a: string; b: string } | null>(null)
const isFocusPair = (a: string, b: string) => focusPair.value?.a === a && focusPair.value.b === b
const isFocusCell = (c: { row: number; col: number }) => {
  const a = columns.value[Math.min(c.row, c.col)]
  const b = columns.value[Math.max(c.row, c.col)]
  return c.row !== c.col && !!a && !!b && isFocusPair(a.key, b.key)
}
function toggleFocusPair(p: { a: string; b: string; r: number; n: number }): void {
  if (isFocusPair(p.a, p.b)) {
    focusPair.value = null
    return
  }
  focusPair.value = { a: p.a, b: p.b }
  liveText.value = t.value.pairText(labelOf(p.a), labelOf(p.b), rText(p.r), strengthText(p.r), p.n)
  emit('pair-click', { x: p.a, y: p.b, r: p.r, n: p.n })
}
const pairList = computed(() => [...pairs.value.values()])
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
/** 加上單位；欄位的範圍很窄時多留幾位小數 */
const textIn = (v: number, c: MatrixColumn | undefined, digits = 6, unit = c?.unit) => {
  const s = props.valueFormat ? props.valueFormat(v) : numberText(v, digits, c ? c.extent[1] - c.extent[0] : 0)
  return unit ? `${s} ${unit}` : s
}
const rText = (r: number) => r.toFixed(2).replace('-', '−')
const labelOf = (key: string) => columns.value.find((c) => c.key === key)?.label ?? key
const valueText = (c: MatrixColumn, i: number) => {
  const v = c.values[i]
  return v === null || v === undefined ? '—' : textIn(v, c)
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
/** 每欄範圍兩端的文字（大數縮寫） */
const edgeTexts = computed(() => columns.value.map((c) => c.extent.map(ticksFormat(c.extent, props.valueFormat, true))))
/** 左邊照最長的範圍文字留位置，數字長的不會被切掉 */
const M = computed(() => ({ l: Math.max(30, Math.ceil(d3.max(edgeTexts.value.flat(), (s) => estimateTextWidth(s, 9)) ?? 0) + 6), t: 4, r: 4, b: 16 }))
/** 在 ChptChartFrame 裡可以用的高度（每格至少 60px，再小就看不清楚）；0 為不配合外框 */
const room = useFrameHeight(props, { natural: () => 0, min: () => Math.max(MIN_CHART_WIDTH, M.value.t + M.value.b + n.value * 60), drawn: (): number => svgSize.value })
const svgSize = computed(() => Math.max(MIN_CHART_WIDTH, Math.min(effectiveWidth.value, room.value || 900)))
const cellSize = computed(() => (svgSize.value - M.value.l - M.value.r) / Math.max(1, n.value))
/** 下面的兩個文字在格子裡放不下時不寫：同一欄的範圍左邊也有 */
const edges = computed(() => edgeTexts.value.map((texts) => ({ texts, fits: d3.sum(texts, (s) => estimateTextWidth(s, 9)) + 8 <= cellSize.value })))
const PAD = 4
const xPx = (c: number, v: number) => {
  const [lo, hi] = columns.value[c].extent
  const x0 = M.value.l + c * cellSize.value + PAD
  return x0 + ((v - lo) / (hi - lo)) * (cellSize.value - PAD * 2)
}
const yPx = (r: number, v: number) => {
  const [lo, hi] = columns.value[r].extent
  const y1 = M.value.t + (r + 1) * cellSize.value - PAD
  return y1 - ((v - lo) / (hi - lo)) * (cellSize.value - PAD * 2)
}
const xVal = (c: number, px: number) => {
  const [lo, hi] = columns.value[c].extent
  return lo + ((px - (M.value.l + c * cellSize.value + PAD)) / (cellSize.value - PAD * 2)) * (hi - lo)
}
const yVal = (r: number, py: number) => {
  const [lo, hi] = columns.value[r].extent
  return lo + ((M.value.t + (r + 1) * cellSize.value - PAD - py) / (cellSize.value - PAD * 2)) * (hi - lo)
}
const cellX = (col: number) => M.value.l + col * cellSize.value
const cellY = (row: number) => M.value.t + row * cellSize.value

// === 框選狀態 ===
const brushState = ref<MatrixBrush | null>(props.brush)
watch(
  () => props.brush,
  (b) => (brushState.value = b),
)
const selected = computed(() => new Set(brushState.value ? brushIndices(columns.value, brushState.value) : []))
const comparison = computed(() => (props.showComparison && brushState.value ? compareSelection(columns.value, selected.value) : []))
const comparisonViews = computed(() =>
  comparison.value.map((c) => {
    const col = columns.value.find((x) => x.key === c.key)
    return { key: c.key, text: t.value.compareItem(labelOf(c.key), `${c.z < 0 ? '−' : '+'}${Math.abs(c.z).toFixed(1)}σ`, textIn(c.mean, col, 4), textIn(c.rest, col, 4, '')) }
  }),
)
const liveBrush = ref<{ row: number; col: number; px0: number; py0: number; px1: number; py1: number } | null>(null)
/** 正在用鍵盤框選：畫出框，提示收起才不會擋住 */
const keyBoxing = ref(false)
/** 畫出來的框：拖曳中的，或正在用鍵盤框的那一格 */
const boxView = computed(() => {
  const b = liveBrush.value
  if (b) return { row: b.row, col: b.col, x: Math.min(b.px0, b.px1), y: Math.min(b.py0, b.py1), width: Math.abs(b.px1 - b.px0), height: Math.abs(b.py1 - b.py0) }
  const c = cursor.value
  if (!keyBoxing.value || !c) return null
  const { x, y } = brushedPart(c)
  return { ...c, x: cellX(c.col) + x[0], y: cellY(c.row) + y[0], width: x[1] - x[0], height: y[1] - y[0] }
})

type Cell = {
  row: number
  col: number
  kind: 'lower' | 'upper' | 'diag'
  x: number
  y: number
  r: number | null
  pairN: number
  /** 只算框選到的列 */
  selR: number | null
  fit: { x1: number; y1: number; x2: number; y2: number } | null
  label: string
  points: Array<{ i: number; x: number; y: number; dim: boolean }>
  /** 點很多時改用這個：每一筆的位置（缺值是 NaN）、同色的合成一條路徑 */
  dots: { px: Float64Array; py: Float64Array; layers: ReturnType<typeof dotLayers> } | null
  bins: Array<{ x: number; y: number; w: number; h: number }>
  selBins: Array<{ x: number; y: number; w: number; h: number }>
}

/** 趨勢線（框選時只用選到的點），超出格子的部分截掉 */
function fitLine(row: number, col: number, onlySelected: boolean): Cell['fit'] {
  const cx = columns.value[col]
  const cy = columns.value[row]
  const pts: Array<{ x: number; y: number }> = []
  cx.values.forEach((x, i) => {
    const y = cy.values[i]
    if (x !== null && y !== null && y !== undefined && (!onlySelected || selected.value.has(i))) pts.push({ x, y })
  })
  const f = pts.length >= 3 ? marginalFit(pts) : null
  if (!f) return null
  let [a, b] = cx.extent
  if (f.slope !== 0) {
    const at = cy.extent.map((v) => (v - f.intercept) / f.slope)
    a = Math.max(a, Math.min(at[0], at[1]))
    b = Math.min(b, Math.max(at[0], at[1]))
  }
  if (!(a < b)) return null
  return { x1: xPx(col, a), y1: yPx(row, f.intercept + f.slope * a), x2: xPx(col, b), y2: yPx(row, f.intercept + f.slope * b) }
}

/** 一格一筆一點：點太多時合成路徑 */
const many = computed(() => rowCount.value * pairs.value.size > MANY_DOTS * 3)
const dotR = computed(() => dotRadius(rowCount.value, props.pointRadius))
function dotsOf(row: number, col: number): Cell['dots'] {
  const cx = columns.value[col].values
  const cy = columns.value[row].values
  const at = (v: number | null | undefined, to: (v: number) => number) => (v === null || v === undefined ? NaN : to(v))
  const px = Float64Array.from(cx, (v) => at(v, (x) => xPx(col, x)))
  const py = Float64Array.from(cx, (_, i) => at(cy[i], (y) => yPx(row, y)))
  const hasSel = !!brushState.value
  const styleOf = (i: number) => {
    const dim = hasSel && !selected.value.has(i)
    return { color: dim ? chartPalette.muted : colorOfGroup(groupOf(i)), dim }
  }
  return { px, py, layers: dotLayers(px, py, styleOf, { r: dotR.value, max: DRAWN_DOTS / pairs.value.size }) }
}

const cells = computed<Cell[]>(() => {
  const out: Cell[] = []
  const cs = cellSize.value
  const names = clipNames(columns.value.map((c) => c.label), cs - 10, { size: 11 })
  const hasSel = !!brushState.value
  for (let row = 0; row < n.value; row++) {
    for (let col = 0; col < n.value; col++) {
      const x = M.value.l + col * cs
      const y = M.value.t + row * cs
      const kind: Cell['kind'] = row === col ? 'diag' : row > col ? 'lower' : 'upper'
      const cell: Cell = { row, col, kind, x, y, r: null, pairN: 0, selR: null, fit: null, label: '', points: [], dots: null, bins: [], selBins: [] }
      if (kind === 'upper') {
        const pc = pairAt(row, col)
        if (hasSel && props.showComparison) cell.selR = pairCorrelation(columns.value[col], columns.value[row], methodState.value, selected.value).r
        cell.r = pc.r
        cell.pairN = pc.n
      } else if (kind === 'diag') {
        const c = columns.value[col]
        cell.label = names[col]
        const all = columnBins(c, props.bins)
        const max = maxOf(all.map((b) => b.count), 1)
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
        if (many.value) cell.dots = dotsOf(row, col)
        else
          cx.values.forEach((v, i) => {
            const w = cy.values[i]
            if (v === null || w === null || w === undefined) return
            cell.points.push({ i, x: xPx(col, v), y: yPx(row, w), dim: hasSel && !selected.value.has(i) })
          })
        if (props.showRegression) cell.fit = fitLine(row, col, hasSel)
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
useFollowItem({
  items: () => props.data,
  id: (d) => (props.labelField ? d[props.labelField] : null),
  mark: rowMark,
  brief: true,
  state: hoverRow,
  moved: (i) => i === null && emit('point-hover', null),
})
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
  const u = (v: number) => textIn(v, c)
  return t.value.fieldText(u(minOf(ok)), u(ok.reduce((s, v) => s + v, 0) / ok.length), u(maxOf(ok)))
}
function tipOf(row: number, col: number): Tip | null {
  const a = columns.value[col]
  const b = columns.value[row]
  if (!a || !b) return null
  if (row === col) return { type: 'field', x: a.key, text: fieldSummary(a) }
  const pc = pairAt(row, col)
  return { type: 'pair', x: a.key, y: b.key, r: pc.r, n: pc.n }
}
const tooltipData = computed<Tip | null>(() => {
  if (liveBrush.value || keyBoxing.value) return null
  if (hoverRow.value !== null && hoverCell.value) {
    return { type: 'point', index: hoverRow.value, label: rowLabel(hoverRow.value), x: columns.value[hoverCell.value.col]?.key ?? '', y: columns.value[hoverCell.value.row]?.key ?? '' }
  }
  const c = hoverCell.value ?? cursor.value
  if (!c) return null
  return tipOf(c.row, c.col)
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const c = hoverCell.value ?? cursor.value
  if (!c) return {}
  const { x, y } = pointAt(hoverRow.value, c) ?? { x: M.value.l + (c.col + 0.5) * cellSize.value, y: M.value.t + (c.row + 0.5) * cellSize.value }
  return tooltipPlacement(x, y, svgSize.value, svgSize.value)
})
/** 第 i 筆在這一格的位置；有缺值時沒有 */
function pointAt(i: number | null, c: { row: number; col: number }): { x: number; y: number } | null {
  if (i === null) return null
  const vx = columns.value[c.col]?.values[i] ?? null
  const vy = columns.value[c.row]?.values[i] ?? null
  return vx === null || vy === null ? null : { x: xPx(c.col, vx), y: yPx(c.row, vy) }
}

function clearRow(): void {
  if (hoverRow.value === null) return
  hoverRow.value = null
  emit('point-hover', null)
}
/** 正在拖曳，或用鍵盤框選而滑鼠沒有真的動：不理 */
function ignored(event: MouseEvent): boolean {
  if (liveBrush.value || (keyBoxing.value && !mouseMoved(event))) return true
  endKeyBox()
  return false
}
function onCellEnter(cell: Cell, event: MouseEvent): void {
  if (ignored(event)) return
  hoverCell.value = { row: cell.row, col: cell.col }
  if (cell.kind !== 'lower') clearRow()
}
/** 離開點多遠（px）才換回這一格的相關係數：經過點與點之間不會一直換 */
const DRIFT = 12
function onCellMove(cell: Cell, event: MouseEvent): void {
  if (ignored(event)) return
  const { x, y } = localPoint(event)
  if (cell.dots) {
    const near = nearestPointIndex(cell.dots.px, cell.dots.py, x, y, props.pointRadius + 4)
    if (near >= 0) return onPointEnter(near, cell, event)
  }
  if (hoverRow.value === null) return
  const at = pointAt(hoverRow.value, cell)
  // 🔧 移到同一格的空白處時，原本一直停在上一個點
  if (!at || Math.hypot(x - at.x, y - at.y) > props.pointRadius + DRIFT) clearRow()
}
function onPointEnter(i: number, cell: Cell, event: MouseEvent): void {
  if (ignored(event)) return
  hoverCell.value = { row: cell.row, col: cell.col }
  if (hoverRow.value === i) return
  hoverRow.value = i
  liveText.value = `${rowLabel(i)}${t.value.separator}${columns.value.map((c) => `${c.label} ${valueText(c, i)}`).join(t.value.listSeparator)}`
  emit('point-hover', { index: i, label: rowLabel(i), datum: props.data[i] })
}
function onLeave(): void {
  hoverCell.value = null
  clearRow()
}
function onBlur(): void {
  cursor.value = null
  endKeyBox()
}

// === 框選（滑鼠 / 觸控拖曳） ===
function localPoint(e: MouseEvent): { x: number; y: number } {
  const r = svgRef.value?.getBoundingClientRect()
  return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
}
function onPointerDown(e: PointerEvent, cell: Cell): void {
  if (cell.kind !== 'lower' || e.button > 0) return
  endKeyBox()
  const p = localPoint(e)
  liveBrush.value = { row: cell.row, col: cell.col, px0: p.x, py0: p.y, px1: p.x, py1: p.y }
  drag.onPointerdown(e)
}
const drag = usePointerDrag<object>({
  threshold: 0,
  start: () => liveBrush.value,
  move: resizeBrush,
  end: applyBrush,
  press: applyBrush,
  cancel: () => (liveBrush.value = null),
})
function resizeBrush(e: PointerEvent): void {
  const b = liveBrush.value
  if (!b) return
  const p = localPoint(e)
  const x0 = M.value.l + b.col * cellSize.value
  const y0 = M.value.t + b.row * cellSize.value
  b.px1 = Math.min(x0 + cellSize.value, Math.max(x0, p.x))
  b.py1 = Math.min(y0 + cellSize.value, Math.max(y0, p.y))
}
function applyBrush(): void {
  const b = liveBrush.value
  if (!b) return
  liveBrush.value = null
  // 🔧 幾乎沒拖曳：當作點一下，清除框選
  if (Math.abs(b.px1 - b.px0) < 3 && Math.abs(b.py1 - b.py0) < 3) {
    if (brushState.value) setBrush(null)
    return
  }
  brushPixels(b, [Math.min(b.px0, b.px1), Math.max(b.px0, b.px1)], [Math.min(b.py0, b.py1), Math.max(b.py0, b.py1)])
}
/** 把一格裡的一塊（像素）設成框選範圍 */
function brushPixels({ row, col }: { row: number; col: number }, x: [number, number], y: [number, number]): void {
  setBrush({ x: columns.value[col].key, y: columns.value[row].key, x0: xVal(col, x[0]), x1: xVal(col, x[1]), y0: yVal(row, y[1]), y1: yVal(row, y[0]) })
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
  const { r, n: count } = pairAt(cell.row, cell.col)
  emit('pair-click', { x: a.key, y: b.key, r, n: count })
}

// === 鍵盤框選：停在下三角的一格，Shift + 方向鍵只留那一側的點 ===
let keyRun: KeyRun | null = null
function endKeyBox(): void {
  keyBoxing.value = false
  keyRun = null
}
/** 這一格目前框到哪裡（像素，格子的左上角為 0）；還沒框就是整格 */
function brushedPart({ row, col }: { row: number; col: number }): KeyBox {
  const b = brushState.value
  if (!b || b.x !== columns.value[col]?.key || b.y !== columns.value[row]?.key) return { x: [0, cellSize.value], y: [0, cellSize.value] }
  return { x: [xPx(col, b.x0) - cellX(col), xPx(col, b.x1) - cellX(col)], y: [yPx(row, b.y1) - cellY(row), yPx(row, b.y0) - cellY(row)] }
}
function extendBox(cell: { row: number; col: number }, key: string): void {
  const size = cellSize.value
  const next = stretchBox(brushedPart(cell), keyRun, key, { x: size, y: size }, boxStep(size, size), true)
  keyRun = next.run
  keyBoxing.value = true
  const { x, y } = next.box
  // 縮回整格：等於沒有框選
  if (x[1] - x[0] > size - 0.5 && y[1] - y[0] > size - 0.5) {
    if (brushState.value) setBrush(null)
  } else brushPixels(cell, [x[0] + cellX(cell.col), x[1] + cellX(cell.col)], [y[0] + cellY(cell.row), y[1] + cellY(cell.row)])
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event) || event.key === 'Shift') return
  if (n.value < 2) return
  if (event.shiftKey && isArrow(event.key) && cursor.value && cursor.value.row > cursor.value.col) {
    event.preventDefault()
    extendBox(cursor.value, event.key)
    return
  }
  if (keyBoxing.value) {
    endKeyBox()
    // 框好了：Enter 確定、Esc 取消，都還停在這一格
    if (['Enter', ' ', 'Escape'].includes(event.key)) {
      event.preventDefault()
      if (event.key === 'Escape' && brushState.value) setBrush(null)
      return
    }
  }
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
    if (!cursor.value && !brushState.value && !focusPair.value) return
    event.preventDefault()
    cursor.value = null
    if (brushState.value) setBrush(null)
    else focusPair.value = null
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
  /** 切換相關係數的算法 */
  setMethod,
  /** 參數組合依 |r| 由大到小 */
  pairs: () => [...ranked.value],
  /** 框選到的與其他的比較（需要 showComparison） */
  comparison: () => comparison.value,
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
