<template>
  <div class="marimekko-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="data.total" data-total>{{ t.total(fmtValue(data.total), data.columns.length) }}</span>
      <span v-if="props.mode === 'residual'" class="text-content-tertiary" data-mode>{{ t.residualHint }}</span>
      <!-- 殘差最大的格子：點一下顯示 tooltip -->
      <span v-if="props.mode === 'residual' && topRes.length" class="inline-flex flex-wrap items-center gap-1 pointer-coarse:gap-y-2" data-top-residuals>
        {{ t.topResiduals }}
        <button
          v-for="c in topRes"
          :key="`${c.x}|${c.y}`"
          type="button"
          class="mk-link tabular-nums touch-target"
          :data-top-residual="`${c.x}|${c.y}`"
          @click="focusCell(c)"
        >
          {{ c.x }} · {{ c.y }} {{ fmtRes(c.residual) }}
        </button>
      </span>
    </div>

    <!-- 圖例：段（點選標示）或殘差色階 -->
    <div v-if="data.segments.length" class="flex flex-wrap items-center gap-2 text-xs" data-legend>
      <template v-if="props.mode === 'share'">
        <button
          v-for="(s, k) in data.segments"
          :key="s"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 touch-target"
          :class="selectedSeg === s ? 'border-stroke-focus bg-surface-secondary text-content-primary' : 'border-stroke-light text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="selectedSeg === s"
          :data-seg="s"
          @click="toggleSeg(s)"
          @mouseenter="hoverSeg = s"
          @mouseleave="hoverSeg = null"
        >
          <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: segColor(k) }" aria-hidden="true" />
          {{ s }}
        </button>
      </template>
      <span v-else class="inline-flex items-center gap-2 text-content-secondary">
        {{ t.fewer }}
        <span class="inline-block h-2.5 w-28 rounded-sm" :style="{ background: `linear-gradient(to right, ${resColor(-props.residualMax)}, ${resColor(0)}, ${resColor(props.residualMax)})` }" aria-hidden="true" />
        {{ t.more }}
      </span>
    </div>

    <div ref="containerRef" class="relative" :style="{ height: `${svgHeight}px` }">
      <p v-if="!data.columns.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgW"
        :height="svgHeight"
        class="block rounded outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        role="group"
        tabindex="0"
        :aria-label="ariaLabel"
        :aria-describedby="hintId"
        @keydown="onKey"
        @focus="onFocus"
        @blur="onBlur"
        @mouseleave="onLeave"
      >
        <g :transform="`translate(${M.l},${M.t})`">
          <!-- y 軸（欄內比例） -->
          <g aria-hidden="true">
            <template v-for="tk in [0, 0.25, 0.5, 0.75, 1]" :key="tk">
              <line :x1="-4" :x2="0" :y1="tk * plotH" :y2="tk * plotH" :style="{ stroke: chartTheme.axis }" />
              <text :x="-6" :y="tk * plotH" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ Math.round((1 - tk) * 100) }}%</text>
            </template>
          </g>
          <!-- 格子 -->
          <g
            v-for="r in layout.rects"
            :key="`${r.cell.x}|${r.cell.y}`"
            :data-cell="`${r.cell.x}|${r.cell.y}`"
            class="cursor-pointer"
            :style="{ opacity: dimCell(r) || dimCol(r) ? 0.25 : 1 }"
            @mouseenter="active = { col: r.col, seg: r.seg }"
            @click="onCellClick(r)"
          >
            <rect
              :x="r.x"
              :y="plotH - r.y - r.h"
              :width="Math.max(0, r.w)"
              :height="Math.max(0, r.h)"
              :style="{ fill: cellFill(r), stroke: chartTheme.surface }"
              stroke-width="1"
            />
            <text
              v-if="r.w >= 34 && r.h >= 16"
              :x="r.x + r.w / 2"
              :y="plotH - r.y - r.h / 2"
              dy="0.35em"
              text-anchor="middle"
              font-size="10"
              font-weight="600"
              :style="{ fill: labelFill(r), pointerEvents: 'none' }"
            >{{ fmtPct(r.cell.share) }}</text>
          </g>
          <!-- 目前格子外框 -->
          <rect
            v-if="activeRect"
            :x="activeRect.x + 1"
            :y="plotH - activeRect.y - activeRect.h + 1"
            :width="Math.max(0, activeRect.w - 2)"
            :height="Math.max(0, activeRect.h - 2)"
            fill="none"
            stroke-width="2"
            :style="{ stroke: chartTheme.text, pointerEvents: 'none' }"
            data-active
          />
          <!-- 選取的欄：外框 -->
          <rect
            v-for="i in selColIdx"
            :key="`sel-${i}`"
            :x="layout.columns[i].x - 1"
            :y="-1"
            :width="Math.max(0, layout.columns[i].w + 2)"
            :height="plotH + 2"
            fill="none"
            stroke-width="2"
            :style="{ stroke: chartTheme.accent, pointerEvents: 'none' }"
            data-col-selected
          />
          <!-- 欄標題：名稱與占比（點一下選取該欄） -->
          <g aria-hidden="true">
            <g
              v-for="(c, i) in data.columns"
              :key="c.key"
              :data-col-label="c.key"
              :class="props.columnSelectable ? 'cursor-pointer' : ''"
              @click="toggleColumn(c.key)"
            >
              <rect :x="layout.columns[i].x" :y="plotH + 2" :width="Math.max(0, layout.columns[i].w)" :height="M.b - 2" fill="transparent" />
              <!-- 名稱斜著寫時，占比移到名稱上面；放不下的不寫（提示框裡有） -->
              <text
                v-if="names.texts[i]"
                v-bind="bandNameAttrs(names.tilted, layout.columns[i].x + layout.columns[i].w / 2, plotH + (names.tilted ? SHARE_H : 0), 14)"
                font-size="11"
                :style="{ fill: isColSel(c.key) ? chartTheme.accent : chartTheme.text, fontWeight: isColSel(c.key) ? 700 : 400 }"
                data-col-name
              ><title v-if="names.full[i]">{{ names.full[i] }}</title>{{ names.texts[i] }}</text>
              <text v-if="shareFits(i)" :x="layout.columns[i].x + layout.columns[i].w / 2" :y="plotH + (names.tilted ? 12 : 27)" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-col-share>{{ fmtPct(c.share) }}</text>
            </g>
          </g>
        </g>
      </svg>

      <div
        v-if="tip"
        v-tip
        class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
        :style="tip.style"
        data-export-ignore
        data-tip
        role="tooltip"
        data-tooltip
      >
        <div v-for="(line, k) in tip.lines" :key="k" :class="k === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
      </div>
    </div>

    <!-- 選取的欄：一欄看組成與全部的差，兩欄比較組成 -->
    <div
      v-if="selCols.length"
      class="flex flex-col gap-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-2 text-xs text-content-secondary"
      data-column-panel
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 pointer-coarse:gap-y-2">
        <span class="font-semibold text-content-primary" data-column-title>
          {{ colCompare ? t.compareTitle(colCompare.b, colCompare.a) : t.columnTitle(selCols[0].key, fmtValue(selCols[0].total), fmtPct(selCols[0].share)) }}
        </span>
        <span v-if="colCompare" class="tabular-nums" data-column-total>{{ t.totalShift(fmtValue(colCompare.totalA), fmtValue(colCompare.totalB)) }}</span>
        <span v-else class="text-content-tertiary" data-export-ignore data-column-hint>{{ t.pickAnother }}</span>
        <button type="button" class="mk-link ml-auto touch-target" data-export-ignore data-clear-columns @click="clearColumns">{{ t.clear }}</button>
      </div>
      <div class="flex flex-wrap gap-x-3 gap-y-1">
        <template v-if="colCompare">
          <span v-for="r in colCompare.rows" :key="r.segment" class="inline-flex items-center gap-1 tabular-nums" :data-compare-row="r.segment">
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: segColor(data.segments.indexOf(r.segment)) }" aria-hidden="true" />
            {{ t.compareRow(r.segment, fmtPct(r.shareA), fmtPct(r.shareB), t.pp(signedPp(r.diff))) }}
          </span>
        </template>
        <template v-else>
          <span v-for="r in profile" :key="r.segment" class="inline-flex items-center gap-1 tabular-nums" :data-profile-row="r.segment">
            <span class="inline-block h-2 w-2 rounded-sm" :style="{ background: segColor(data.segments.indexOf(r.segment)) }" aria-hidden="true" />
            {{ t.vsOverall(r.segment, fmtPct(r.share), fmtPct(r.overall), t.pp(signedPp(r.diff))) }}
          </span>
        </template>
      </div>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.column }}</th>
            <th v-for="s in data.segments" :key="s" scope="col">{{ s }}</th>
            <th scope="col">{{ t.sum }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in data.columns" :key="c.key">
            <th scope="row">{{ c.key }}</th>
            <td v-for="cell in c.cells" :key="cell.y">{{ t.cell(fmtValue(cell.value), fmtPct(cell.share)) }}</td>
            <td>{{ fmtValue(c.total) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p :id="hintId" class="sr-only">{{ t.hint }}{{ props.columnSelectable ? t.columnHint : '' }}</p>
    <span class="sr-only" aria-live="polite" data-live>{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useHoverKey, usePresent } from './composables/usePresent'
import { bandNameAttrs, bandNames } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  buildMekko,
  compareMekkoColumns,
  mekkoColumnProfile,
  mekkoLayout,
  topMekkoResiduals,
  type MekkoCell,
  type MekkoInput,
  type MekkoRect,
} from './utils/marimekko'
import { numberText, tidyNumber } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * MarimekkoChart —— 馬賽克圖
 *
 * 兩個維度的組成：欄寬是各欄的總量（例如各產線的不良數），欄內高度是各類別的比例（例如不良類型）。
 * 寬的欄是「量大的」，同一種顏色在各欄高低不同就是「組成不同」。
 * mode="residual" 改用 Pearson 殘差上色：紅色 = 比預期多、藍色 = 比預期少，一眼找出特別的組合。
 */

export interface MarimekkoChartProps {
  data: MekkoInput[]
  mode?: 'share' | 'residual'
  sortColumns?: 'input' | 'total'
  sortSegments?: 'input' | 'total'
  /** 最多幾段，其餘併成「其他」 */
  maxSegments?: number
  /** 標示的段（v-model:selected） */
  selected?: string | null
  /** 殘差色階的上限（超過的顏色一樣深） */
  residualMax?: number
  colors?: string[] | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((v: number) => string) | null
  emptyText?: string
  /** 選取的欄（v-model:columns；最多兩欄，選兩欄時比較組成） */
  columns?: string[] | null
  /** 點欄名或按 C 可選取欄 */
  columnSelectable?: boolean
  /** 殘差模式列出 |殘差| 最大的幾格（0 不顯示） */
  topResiduals?: number
}

const i18n = useLocale()
const t = computed(() => i18n.value.marimekko)
const props = withDefaults(defineProps<MarimekkoChartProps>(), {
  mode: 'share',
  sortColumns: 'input',
  sortSegments: 'input',
  maxSegments: 8,
  selected: null,
  residualMax: 4,
  colors: null,
  width: 720,
  height: 360,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  emptyText: undefined,
  columns: null,
  columnSelectable: true,
  topResiduals: 3,
})

const emit = defineEmits<{
  (e: 'update:selected', segment: string | null): void
  (e: 'update:columns', columns: string[]): void
  (e: 'cell-click', cell: MekkoCell): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const hintId = `${useId()}-hint`
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    onLeave()
    hoverSeg.value = null
  },
  marks: '[data-cell]',
})
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 160 })

const data = computed(() =>
  buildMekko(props.data, { sortColumns: props.sortColumns, sortSegments: props.sortSegments, maxSegments: props.maxSegments, otherLabel: t.value.other })
)
const svgW = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const LEFT = 40
const RIGHT = 8
const plotW = computed(() => svgW.value - LEFT - RIGHT)
/** 占比那一行多高 */
const SHARE_H = 13
/** 欄名：有一欄放不下就全部斜著寫（寬度跟高度無關，先算好才知道下方要留多高） */
const names = computed(() => {
  const { columns } = mekkoLayout(data.value, plotW.value, 0, 2)
  return bandNames(
    data.value.columns.map((c, i) => ({ at: columns[i].x + columns[i].w / 2, text: c.key, width: columns[i].w, priority: columns[i].w })),
    { fontSize: 11, left: -LEFT, chartHeight: svgHeight.value, flat: 34 },
  )
})
const M = computed(() => ({ l: LEFT, r: RIGHT, t: 6, b: names.value.height + (names.value.tilted ? SHARE_H : 0) }))
const plotH = computed(() => svgHeight.value - M.value.t - M.value.b)
const shareFits = (i: number) => estimateTextWidth(fmtPct(data.value.columns[i].share), 10) <= layout.value.columns[i].w
const layout = computed(() => mekkoLayout(data.value, plotW.value, plotH.value, 2))
const rectAt = (col: number, seg: number) => layout.value.rects.find((r) => r.col === col && r.seg === seg)

// ---- 顏色 ----
const segColor = (k: number) => {
  const list = props.colors ?? chartPalette.categorical
  const s = data.value.segments[k]
  if (data.value.folded.length && s === t.value.other && !props.colors) return chartPalette.other
  return list[k % list.length]
}
/** 殘差：負 → 強調色（藍），正 → 危險色（紅），0 → 底色 */
function resColor(r: number): string {
  const v = Math.max(-1, Math.min(1, r / props.residualMax))
  const base = v >= 0 ? 'var(--t-danger-solid)' : 'var(--t-accent)'
  const a = Math.abs(v) * 0.85 + 0.06
  return `rgb(${base} / ${a.toFixed(2)})`
}
const cellFill = (r: MekkoRect) => (props.mode === 'residual' ? resColor(r.cell.residual) : segColor(r.seg))
const labelFill = (r: MekkoRect) => (props.mode === 'residual' ? (Math.abs(r.cell.residual) > props.residualMax * 0.55 ? '#fff' : chartTheme.text) : '#fff')

// ---- 文字 ----
const fmtValue = (v: number) => {
  const s = props.valueFormat ? props.valueFormat(v) : numberText(v, 2, 0, 2)
  return props.unit ? `${s} ${props.unit}` : s
}
const fmtPct = (v: number) => `${d3.format('.1f')(v * 100)}%`
const fmtRes = (v: number) => d3.format('+.1f')(v)
const signedPp = (v: number) => {
  const s = d3.format('.1f')(v * 100)
  return v > 0 ? `+${s}` : s
}
const ariaLabel = computed(() => t.value.ariaLabel(props.title || t.value.title, data.value.columns.length, data.value.segments.length))
function cellLines(r: MekkoRect): string[] {
  const s = t.value
  const c = r.cell
  const lines = [`${c.x} · ${c.y}`, fmtValue(c.value), s.shares(fmtPct(c.share), c.x, fmtPct(c.shareTotal))]
  if (props.mode === 'residual') lines.push(s.residualLine(d3.format('+.2f')(c.residual), fmtValue(tidyNumber(c.expected, 3))))
  return lines
}

// ---- 互動 ----
const activeCol = useItemCursor(() => data.value.columns.map((c) => c.key))
const activeSeg = useItemCursor(() => data.value.segments)
const active = computed({
  get: () => (activeCol.value === null || activeSeg.value === null ? null : { col: activeCol.value, seg: activeSeg.value }),
  set: (at) => {
    activeCol.value = at?.col ?? null
    activeSeg.value = at?.seg ?? null
  },
})
const activeRect = computed(() => (active.value ? rectAt(active.value.col, active.value.seg) : undefined))
const hoverSeg = useHoverKey(() => data.value.segments)
const selectedSeg = usePresent(ref<string | null>(props.selected), () => data.value.segments)
watch(
  () => props.selected,
  (v) => (selectedSeg.value = v)
)

// ---- 選取欄 ----
const heldCols = ref<string[]>(props.columns ? props.columns.slice(-2) : [])
const colSel = usePresent(heldCols, () => data.value.columns.map((c) => c.key))
watch(
  () => props.columns,
  (v) => (colSel.value = v ? v.slice(-2) : [])
)
function setColumns(keys: string[]): void {
  colSel.value = keys.slice(-2)
  emit('update:columns', [...colSel.value])
}
// 選取的欄不在了，外面的也要拿掉；🔧 重新載入時先清空的那一下不算
watch(data, (d) => {
  if (d.columns.length && colSel.value.length !== heldCols.value.length) setColumns(colSel.value)
})
const isColSel = (k: string) => colSel.value.includes(k)
/** 依選取順序的欄 */
const selCols = computed(() => colSel.value.map((k) => data.value.columns.find((c) => c.key === k)).filter((c): c is NonNullable<typeof c> => !!c))
const selColIdx = computed(() => selCols.value.map((c) => data.value.columns.indexOf(c)))
const dimCol = (r: MekkoRect) => selCols.value.length > 0 && !isColSel(r.cell.x)
const profile = computed(() => (selCols.value.length === 1 ? (mekkoColumnProfile(data.value, selCols.value[0].key) ?? []) : []))
const colCompare = computed(() => (selCols.value.length === 2 ? compareMekkoColumns(data.value, selCols.value[0].key, selCols.value[1].key) : null))
/** 第三欄會換掉最早選的 */
function toggleColumn(k: string): void {
  if (!props.columnSelectable) return
  // 🔧 以實際存在的欄為準（v-model 帶進來不存在的欄不佔名額）
  const cur = selCols.value.map((c) => c.key)
  const on = !cur.includes(k)
  setColumns(on ? [...cur, k] : cur.filter((x) => x !== k))
  announcement.value = t.value.columnSelected(k, on)
}
function clearColumns(): void {
  setColumns([])
  announcement.value = t.value.cleared
}
const topRes = computed(() => (props.mode === 'residual' ? topMekkoResiduals(data.value, props.topResiduals) : []))
/** 把格子設成目前格子（顯示 tooltip 並念出） */
function focusCell(c: MekkoCell): void {
  const col = data.value.columns.findIndex((x) => x.key === c.x)
  const seg = data.value.segments.indexOf(c.y)
  if (col < 0 || seg < 0) return
  active.value = { col, seg }
  announce()
}
const focusSeg = computed(() => hoverSeg.value ?? selectedSeg.value)
// 殘差模式沒有類別圖例，不淡化（避免看不出顏色、也無從取消）
const dimCell = (r: MekkoRect) => props.mode === 'share' && focusSeg.value !== null && r.cell.y !== focusSeg.value
function toggleSeg(s: string): void {
  selectedSeg.value = selectedSeg.value === s ? null : s
  emit('update:selected', selectedSeg.value)
}
function onCellClick(r: MekkoRect): void {
  emit('cell-click', r.cell)
}
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const r = activeRect.value
  if (!r) return null
  const lines = cellLines(r)
  return { lines, style: tooltipPlacement(LEFT + r.x + r.w / 2, M.value.t + plotH.value - r.y - r.h / 2, svgW.value, svgHeight.value) }
})
function onLeave(): void {
  if (!kbActive) active.value = null
}

// ---- 鍵盤：←→ 欄、↑↓ 段 ----
let kbActive = false
const announcement = ref('')
function announce(): void {
  const r = activeRect.value
  if (r) announcement.value = cellLines(r).join(t.value.sep)
}
function onFocus(e: FocusEvent): void {
  // 用滑鼠點的：游標離開後照樣收起來，點空白處也不要冒出第一格
  kbActive = isKeyboardFocus(e)
  if (kbActive && !active.value) active.value = { col: 0, seg: 0 }
  announce()
}
function onBlur(): void {
  kbActive = false
  active.value = null
}
function onKey(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const a = active.value ?? { col: 0, seg: 0 }
  const nc = data.value.columns.length
  const ns = data.value.segments.length
  const next: Record<string, { col: number; seg: number }> = {
    ArrowRight: { col: Math.min(nc - 1, a.col + 1), seg: a.seg },
    ArrowLeft: { col: Math.max(0, a.col - 1), seg: a.seg },
    ArrowUp: { col: a.col, seg: Math.min(ns - 1, a.seg + 1) },
    ArrowDown: { col: a.col, seg: Math.max(0, a.seg - 1) },
    Home: { col: 0, seg: a.seg },
    End: { col: nc - 1, seg: a.seg },
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    const r = rectAt(a.col, a.seg)
    if (r) emit('cell-click', r.cell)
    return
  }
  if (e.key === 'c' || e.key === 'C') {
    const col = data.value.columns[a.col]
    if (col && props.columnSelectable) {
      e.preventDefault()
      toggleColumn(col.key)
    }
    return
  }
  if (e.key === 'Escape') {
    // 分層：先清除欄的選取，再取消標示的類別
    if (colSel.value.length) clearColumns()
    else if (selectedSeg.value !== null) toggleSeg(selectedSeg.value)
    else return
    e.preventDefault()
    return
  }
  if (!next[e.key]) return
  e.preventDefault()
  active.value = next[e.key]
  announce()
}

defineExpose({
  /** 欄、段、各格的值、比例與殘差 */
  result: () => data.value,
  /** 用程式選取欄（最多兩欄，略過不存在的欄） */
  selectColumns: (keys: string[]) => setColumns(keys.filter((k) => data.value.columns.some((c) => c.key === k))),
  /** 目前選取的欄（依選取順序） */
  columnSelection: () => selCols.value,
  /** 選兩欄時的組成比較（b 為後選） */
  columnComparison: () => colCompare.value,
})
</script>

<style scoped>
.mk-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .mk-link:hover {
    text-decoration: underline;
  }
}
.mk-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
