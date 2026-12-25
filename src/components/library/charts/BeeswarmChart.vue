<template>
  <div ref="containerRef" class="beeswarm-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="totalN" data-total>{{ i18n.chart.records(totalN) }}</span>
      <span v-if="hasSpec && totalN" class="inline-flex items-center gap-1" :style="{ color: outTotal ? chartTheme.danger : chartTheme.success }" data-out-total>
        <span aria-hidden="true">{{ outTotal ? '▲' : '✓' }}</span>{{ t.outCount(outTotal) }}
      </span>
      <span v-if="layout.overflow" class="inline-flex items-center gap-1" :style="{ color: chartTheme.warning }" data-overflow>
        <span aria-hidden="true">⚠</span>{{ t.overflow }}
      </span>
    </div>

    <p v-if="!totalN" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        ref="svgRef"
        :width="svgWidth"
        :height="svgHeight"
        class="bs-svg block"
        :class="{ 'touch-pan-y touch-pinch-zoom': props.enableRangeSelect }"
        :role="groupClickable ? 'group' : 'img'"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="onBlur"
        @mouseleave="clearHover"
        @pointerdown="onPointerdown"
      >
        <!-- 數值軸格線與刻度 -->
        <g aria-hidden="true">
          <template v-for="tk in ticks" :key="`t${tk}`">
            <line v-if="horizontal" :x1="vs(tk)" :x2="vs(tk)" :y1="M.t" :y2="svgHeight - M.b" :style="{ stroke: chartTheme.grid }" />
            <line v-else :x1="M.l" :x2="svgWidth - M.r" :y1="vs(tk)" :y2="vs(tk)" :style="{ stroke: chartTheme.grid }" />
            <text
              v-if="horizontal"
              :x="vs(tk)"
              :y="svgHeight - M.b + 14"
              text-anchor="middle"
              font-size="10"
              :style="{ fill: chartTheme.textMuted }"
            >{{ tickText(tk) }}</text>
            <text v-else :x="M.l - 6" :y="vs(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tickText(tk) }}</text>
          </template>
          <text
            v-if="axisTitle"
            :x="horizontal ? svgWidth - M.r : 0"
            :y="horizontal ? svgHeight - 2 : M.t - 8"
            :text-anchor="horizontal ? 'end' : 'start'"
            font-size="10"
            :style="{ fill: chartTheme.textMuted }"
          >{{ axisTitle }}</text>
        </g>

        <!-- 每組：底色帶、名稱、中位數 / 平均 -->
        <g v-for="(g, gi) in groupViews" :key="g.name" :data-group="g.name" :style="{ opacity: dimGroup(gi) ? 0.3 : 1 }">
          <rect
            v-if="gi % 2 === 1"
            :x="horizontal ? M.l : g.center - band / 2"
            :y="horizontal ? g.center - band / 2 : M.t"
            :width="horizontal ? svgWidth - M.l - M.r : band"
            :height="horizontal ? band : svgHeight - M.t - M.b"
            :style="{ fill: chartTheme.surfaceMuted }"
            fill-opacity="0.6"
            aria-hidden="true"
          />
          <!-- 組名：有人聽 group-click 時也能用 Tab 走到 -->
          <rect v-if="kbLabel === gi" v-bind="labelRing(gi)" rx="4" fill="none" stroke-width="2" :style="{ stroke: chartTheme.accent }" data-label-ring />
          <text
            v-bind="horizontal ? { x: M.l - 8, y: g.center, dy: '0.35em', 'text-anchor': 'end' } : { x: g.center, y: svgHeight - M.b + 16, 'text-anchor': 'middle' }"
            font-size="12"
            class="cursor-pointer outline-none"
            :style="{ fill: chartTheme.text }"
            :role="groupClickable ? 'button' : undefined"
            :tabindex="groupClickable ? (gi === (labelAt ?? 0) ? 0 : -1) : undefined"
            :aria-label="groupClickable ? groupText(gi) : undefined"
            :data-group-label="gi"
            @mouseenter="enterGroup(gi)"
            @mouseleave="hoverGroup = null"
            @focus="onLabelFocus($event, gi)"
            @blur="onLabelBlur"
            @keydown="onLabelKey($event, gi)"
            @click="emitGroup(gi)"
          ><title v-if="shortName(g.label) !== g.label">{{ g.label }}</title>{{ shortName(g.label) }}</text>
          <g v-if="g.stats" aria-hidden="true">
            <line
              v-if="props.showMedian"
              v-bind="crossLine(g.center, vs(g.stats.median))"
              stroke-width="2.5"
              stroke-linecap="round"
              :style="{ stroke: chartTheme.text }"
              data-median
            />
            <path v-if="props.showMean" :d="diamond(g.center, vs(g.stats.mean))" :style="{ fill: chartTheme.surface, stroke: chartTheme.text }" stroke-width="1.5" data-mean />
          </g>
        </g>

        <!-- 規格線與目標 -->
        <g aria-hidden="true">
          <g v-for="s in specLines" :key="s.key" :data-spec="s.key">
            <line v-bind="fullLine(vs(s.value))" stroke-width="1.5" :stroke-dasharray="s.key === 'target' ? '5 3' : undefined" :style="{ stroke: s.key === 'target' ? chartTheme.success : chartTheme.danger }" />
            <text
              :x="horizontal ? vs(s.value) : svgWidth - M.r"
              :y="horizontal ? M.t - 5 : vs(s.value) - 4"
              :text-anchor="horizontal ? 'middle' : 'end'"
              font-size="10"
              font-weight="600"
              :style="{ fill: s.key === 'target' ? chartTheme.success : chartTheme.danger }"
            >{{ s.text }}</text>
          </g>
        </g>

        <!-- 框選的數值範圍（拖曳中也顯示） -->
        <rect
          v-if="rangeRect"
          v-bind="rangeRect.attrs"
          :class="{ 'is-dragging': rangeRect.dragging }"
          :style="{ fill: chartTheme.accent, fillOpacity: 0.1, stroke: chartTheme.accent, strokeOpacity: 0.6 }"
          pointer-events="none"
          aria-hidden="true"
          data-range-band
        />

        <!-- 點：很多時合成路徑、自己一層，用座標找指到哪一點；滑過、選取的另外畫 -->
        <g v-if="many" class="will-change-transform">
          <g v-for="(g, gi) in groupViews" :key="g.name" :style="{ opacity: dimGroup(gi) ? 0.3 : 1 }">
            <path
              v-for="l in groupLayers[gi]"
              :key="l.key"
              :d="l.d"
              fill="none"
              :stroke-width="layout.radius * 2"
              stroke-linecap="round"
              :style="{ stroke: l.color }"
              :opacity="l.dim ? 0.2 : 1"
              :stroke-opacity="l.color === chartPalette.critical ? 1 : 0.85"
              pointer-events="none"
              data-dots
            />
          </g>
        </g>
        <rect
          v-if="many"
          :x="M.l"
          :y="M.t"
          :width="svgWidth - M.l - M.r"
          :height="svgHeight - M.t - M.b"
          fill="transparent"
          :class="{ 'cursor-pointer': hovering }"
          data-hit
          @mousemove="onPlotMove"
          @click="onPlotClick"
        />
        <g>
          <g v-for="(g, gi) in groupViews" :key="g.name" :style="{ opacity: dimGroup(gi) ? 0.3 : 1 }">
            <circle
              v-for="{ p, pi } in drawnPoints[gi]"
              :key="p.point.index"
              :cx="p.x"
              :cy="p.y"
              :r="isActive(gi, pi) || isSel(p.point) ? layout.radius + (isActive(gi, pi) ? 2 : 1) : layout.radius"
              :style="{
                fill: fillOf(p.point, gi),
                stroke: isActive(gi, pi) ? chartTheme.text : isSel(p.point) ? chartTheme.accent : p.point.status === 'ok' ? chartTheme.surface : chartTheme.danger,
              }"
              :opacity="pointDim(p.point) ? 0.2 : 1"
              :stroke-width="isActive(gi, pi) || isSel(p.point) ? 2 : p.point.status === 'ok' ? 0.75 : 1.5"
              :fill-opacity="p.point.status === 'ok' ? 0.85 : 1"
              class="cursor-pointer"
              :data-point="p.point.index"
              :data-status="p.point.status"
              :data-selected="isSel(p.point) || undefined"
              :data-in-range="inRange(p.point) || undefined"
              :pointer-events="many ? 'none' : undefined"
              aria-hidden="true"
              @mouseenter="show(gi, pi)"
              @click="emitPoint(gi, pi)"
            />
          </g>
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
        <div
          v-if="tooltipVisible && tooltipData && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-medium text-content-primary">{{ tooltipData.label || groupLabel(tooltipData.group) }}</div>
          <div v-if="tooltipData.label && hasGroups" class="text-content-secondary">{{ groupLabel(tooltipData.group) }}</div>
          <div class="tabular-nums text-content-primary">{{ withUnit(fmt(tooltipData.value)) }}</div>
          <div v-if="tooltipData.status !== 'ok'" class="font-medium" :style="{ color: chartTheme.danger }">
            <span aria-hidden="true">▲ </span>{{ statusText(tooltipData.status) }}
          </div>
        </div>
      </slot>
    </div>

    <!-- 數值範圍：範圍內幾筆、各組幾筆 -->
    <div
      v-if="rangeSummary"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-range-summary
    >
      <span class="font-semibold text-content-primary" data-range-title>{{ t.rangeTitle(withUnit(fmt(rangeSummary.lo)), withUnit(fmt(rangeSummary.hi))) }}</span>
      <span data-range-count>{{ t.rangeCount(rangeSummary.count, rangeSummary.total, pctFmt(rangeSummary.share)) }}</span>
      <template v-if="hasGroups">
        <span v-for="g in rangeSummary.groups" :key="g.name" :data-range-group="g.name">{{ groupLabel(g.name) }} {{ g.count }}</span>
      </template>
      <button type="button" class="bs-link ml-auto touch-target" data-export-ignore data-clear-range @click="clearRange">{{ t.clear }}</button>
    </div>
    <!-- 選取的點：筆數、平均、範圍 -->
    <div
      v-if="selStats"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-selection-summary
    >
      <span class="font-semibold text-content-primary" data-selection-count>{{ t.selectedCount(selStats.count) }}</span>
      <span data-selection-mean>{{ t.mean }} {{ withUnit(fmt(selStats.mean)) }}</span>
      <span v-if="selStats.count > 1" data-selection-span>{{ t.span(fmt(selStats.min), withUnit(fmt(selStats.max))) }}</span>
      <span v-if="hasSpec && selStats.out" :style="{ color: chartTheme.danger }" data-selection-out>{{ t.outCount(selStats.out) }}</span>
      <button type="button" class="bs-link ml-auto touch-target" data-export-ignore data-clear-selection @click="clearSelection">{{ t.clear }}</button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.group }}</th>
            <th scope="col">{{ t.n }}</th>
            <th scope="col">{{ t.mean }}</th>
            <th scope="col">{{ t.median }}</th>
            <th scope="col">{{ t.min }}</th>
            <th scope="col">{{ t.max }}</th>
            <th v-if="hasSpec" scope="col">{{ t.outOfSpec }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in groupViews" :key="g.name">
            <th scope="row">{{ g.label }}</th>
            <td>{{ g.stats ? g.stats.n : 0 }}</td>
            <td>{{ g.stats ? fmt(g.stats.mean) : '—' }}</td>
            <td>{{ g.stats ? fmt(g.stats.median) : '—' }}</td>
            <td>{{ g.stats ? fmt(g.stats.min) : '—' }}</td>
            <td>{{ g.stats ? fmt(g.stats.max) : '—' }}</td>
            <td v-if="hasSpec">{{ g.stats ? g.stats.below + g.stats.above : 0 }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useFollowItem } from './composables/useFollowItem'
import { useItemCursor } from './composables/useItemCursor'
import { useSpanDrag } from './composables/useSpanDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { axisRoom } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  beeswarmDomain,
  beeswarmGroups,
  beeswarmRangeSummary,
  beeswarmSelectionStats,
  fitSwarm,
  type BeeswarmDatum,
  type BeeswarmGroup,
  type BeeswarmPoint,
  type BeeswarmRangeSummary,
  type BeeswarmStatus,
} from './utils/beeswarm'
import { nearestPointIndex } from './utils/largeData'
import { numberText, ticksFormat } from './utils/numberText'
import { DRAWN_DOTS, MANY_DOTS, dotLayers } from './utils/thin'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'

/**
 * BeeswarmChart —— 蜂群圖
 *
 * 每一筆量測畫成一個點：沿數值軸放在真正的位置，太近的點往兩側推開、不重疊。
 * 和直方圖、箱型圖不同的是每一筆都看得到 —— 適合幾十到幾百筆、需要追到個別樣本的資料
 * （各作業員的週期時間、各模穴的尺寸、各批的抽樣結果）。
 *
 * - 依 group 分成多列（或多欄）；每組畫中位數（粗線）與平均（菱形）
 * - lsl / usl / target 規格線；超出規格的點改用警示色並加外框，tooltip、統計表也寫出「低於下限 / 高於上限」
 * - 點太多放不下時自動把點縮小，仍放不下會提示改用直方圖或箱型圖
 * - 滑過點看 tooltip；滑過組名淡化其他組。鍵盤：Tab 進入後 ← → 在組內依數值移動、↑ ↓ 換組（停在數值最接近的點）、
 *   Home / End、Enter 等同點擊、Esc 關閉，按著 Shift 移動就選一段數值；有人聽 group-click 時再按 Tab 走到組名。
 *   附隱藏的統計表給螢幕閱讀器
 */

export interface BeeswarmChartProps {
  data: BeeswarmDatum[]
  /** 組的順序；不給時依資料第一次出現的順序 */
  groups?: string[]
  /** horizontal：組是列、數值軸在下方；vertical：組是欄、數值軸在左側 */
  orientation?: 'horizontal' | 'vertical'
  /** 點的半徑；點太多放不下時會自動縮小 */
  radius?: number
  lsl?: number | null
  usl?: number | null
  target?: number | null
  /** 每組畫中位數線 */
  showMedian?: boolean
  /** 每組畫平均（菱形） */
  showMean?: boolean
  /** 數值範圍；不給時依資料與規格線 */
  domain?: [number, number] | null
  /** 每組帶子的寬度（horizontal 時是每列高度） */
  bandSize?: number
  width?: number
  /** 高度；0 = horizontal 依組數自動、vertical 為 320 */
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 數值軸名稱 */
  valueLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
  /** 已選的點（原始 data 的索引；v-model:selected）；點擊或 Enter 切換 */
  selected?: number[]
  /** 點擊時切換選取；false 時只觸發 point-click */
  selectable?: boolean
  /** 框選的數值範圍（v-model:valueRange）；沿數值軸拖曳設定 */
  valueRange?: [number, number] | null
  /** 沿數值軸拖曳框選範圍 */
  enableRangeSelect?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.beeswarm)

const props = withDefaults(defineProps<BeeswarmChartProps>(), {
  groups: () => [],
  orientation: 'horizontal',
  radius: 4,
  lsl: null,
  usl: null,
  target: null,
  showMedian: true,
  showMean: false,
  domain: null,
  bandSize: 56,
  width: 720,
  height: 0,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  valueLabel: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
  selected: () => [],
  selectable: true,
  valueRange: null,
  enableRangeSelect: true,
})

const emit = defineEmits<{
  (e: 'point-click', point: BeeswarmPoint): void
  (e: 'point-hover', point: BeeswarmPoint | null): void
  (e: 'group-click', group: BeeswarmGroup): void
  (e: 'update:selected', indices: number[]): void
  (e: 'update:valueRange', range: [number, number] | null): void
  (e: 'range-select', summary: BeeswarmRangeSummary): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
// === 資料 ===
const spec = computed(() => ({ lsl: props.lsl, usl: props.usl }))
const groups = computed(() => beeswarmGroups(props.data, { order: props.groups, spec: spec.value }))
const totalN = computed(() => groups.value.reduce((a, g) => a + g.points.length, 0))
const hasGroups = computed(() => groups.value.length > 1 || (groups.value.length === 1 && groups.value[0].name !== ''))
const hasSpec = computed(() => props.lsl !== null || props.usl !== null)
const outTotal = computed(() => groups.value.reduce((a, g) => a + (g.stats ? g.stats.below + g.stats.above : 0), 0))
const groupLabel = (name: string) => name || t.value.all

// === 版面 ===
const horizontal = computed(() => props.orientation === 'horizontal')
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const labelW = computed(() => {
  if (!horizontal.value) return 0
  return Math.min(svgWidth.value * 0.3, axisRoom(groups.value.map((g) => groupLabel(g.name)), 12, { min: 40, beside: 8 }))
})
const M = computed(() =>
  horizontal.value ? { l: labelW.value + 14, r: 16, t: 22, b: 30 } : { l: 48, r: 16, t: 22, b: 28 },
)
/** 沒有指定 height 時：橫向由組數決定，直向 320 */
const autoHeight = computed(() => (horizontal.value ? M.value.t + M.value.b + Math.max(1, groups.value.length) * props.bandSize : 320))
const svgHeight = useFrameHeight(props, {
  natural: () => props.height || autoHeight.value,
  min: () => (horizontal.value && !props.height ? autoHeight.value : 160),
})
const bandScale = computed(() => {
  const range: [number, number] = horizontal.value ? [M.value.t, svgHeight.value - M.value.b] : [M.value.l, svgWidth.value - M.value.r]
  return d3.scaleBand<number>().domain(groups.value.map((_, i) => i)).range(range).paddingInner(0.08)
})
const band = computed(() => bandScale.value.bandwidth())
const dom = computed<[number, number]>(() => props.domain ?? beeswarmDomain(groups.value, [props.lsl, props.usl, props.target]))
const valueScale = computed(() => {
  const range: [number, number] = horizontal.value ? [M.value.l, svgWidth.value - M.value.r] : [svgHeight.value - M.value.b, M.value.t]
  return d3.scaleLinear().domain(dom.value).range(range).nice()
})
const vs = (v: number) => valueScale.value(v)
const ticks = computed(() => {
  const len = horizontal.value ? svgWidth.value - M.value.l - M.value.r : svgHeight.value - M.value.t - M.value.b
  return valueScale.value.ticks(Math.max(2, Math.floor(len / (horizontal.value ? 80 : 45))))
})

/** 每組的點位：放不下時把點縮小 */
const layout = computed(() =>
  fitSwarm(
    groups.value.map((g) => g.points.map((p) => vs(p.value))),
    props.radius,
    Math.max(2, band.value / 2 - 2),
  ),
)
const groupViews = computed(() =>
  groups.value.map((g, gi) => {
    const center = (bandScale.value(gi) ?? 0) + band.value / 2
    const offs = layout.value.offsets[gi] ?? []
    return {
      name: g.name,
      label: groupLabel(g.name),
      stats: g.stats,
      center,
      points: g.points.map((point, pi) => {
        const pos = vs(point.value)
        const off = offs[pi] ?? 0
        // horizontal：偏移往上為正（螢幕 y 向下，所以減）
        return horizontal.value ? { point, x: pos, y: center - off } : { point, x: center + off, y: pos }
      }),
    }
  }),
)

/** 點太多：合成路徑來畫，只有滑過、選取的一點一個元素 */
const many = computed(() => totalN.value > MANY_DOTS)
/** 全部的點攤平：在圖上的位置、是哪一組的第幾點 */
const spots = computed(() => {
  const list = groupViews.value.flatMap((g, gi) => g.points.map((p, pi) => ({ gi, pi, x: p.x, y: p.y })))
  return { list, px: Float64Array.from(list, (s) => s.x), py: Float64Array.from(list, (s) => s.y) }
})
const groupLayers = computed(() =>
  many.value
    ? groupViews.value.map((g, gi) =>
        dotLayers(
          Float64Array.from(g.points, (p) => p.x),
          Float64Array.from(g.points, (p) => p.y),
          (i) => ({ color: fillOf(g.points[i].point, gi), dim: pointDim(g.points[i].point) }),
          { r: layout.value.radius, max: DRAWN_DOTS / groups.value.length },
        ),
      )
    : [],
)
/** 一點一個元素的：點很多時只有滑過與選取的 */
const drawnPoints = computed(() =>
  groupViews.value.map((g, gi) => {
    if (!many.value) return g.points.map((p, pi) => ({ p, pi }))
    return [...new Set([...(selByGroup.value.get(gi) ?? []).map((s) => s.p), ...(hovering.value && active.value?.g === gi ? [active.value.p] : [])])].map((pi) => ({ p: g.points[pi], pi }))
  }),
)

const specLines = computed(() => {
  const out: { key: 'lsl' | 'usl' | 'target'; value: number; text: string }[] = []
  const inDom = (v: number) => v >= valueScale.value.domain()[0] && v <= valueScale.value.domain()[1]
  if (props.lsl !== null && inDom(props.lsl)) out.push({ key: 'lsl', value: props.lsl, text: `${t.value.lsl} ${fmt(props.lsl)}` })
  if (props.usl !== null && inDom(props.usl)) out.push({ key: 'usl', value: props.usl, text: `${t.value.usl} ${fmt(props.usl)}` })
  if (props.target !== null && inDom(props.target)) out.push({ key: 'target', value: props.target, text: `${t.value.target} ${fmt(props.target)}` })
  return out
})
/** 跨過整個繪圖區、垂直於數值軸的線 */
const fullLine = (pos: number) =>
  horizontal.value
    ? { x1: pos, x2: pos, y1: M.value.t, y2: svgHeight.value - M.value.b }
    : { x1: M.value.l, x2: svgWidth.value - M.value.r, y1: pos, y2: pos }
/** 帶子內、垂直於數值軸的短線（中位數） */
const crossLine = (center: number, pos: number) => {
  const h = band.value * 0.42
  return horizontal.value ? { x1: pos, x2: pos, y1: center - h, y2: center + h } : { x1: center - h, x2: center + h, y1: pos, y2: pos }
}
const diamond = (center: number, pos: number) => {
  const [x, y] = horizontal.value ? [pos, center] : [center, pos]
  const s = 5
  return `M${x},${y - s}L${x + s},${y}L${x},${y + s}L${x - s},${y}Z`
}

// === 文字與顏色 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, dom.value[1] - dom.value[0]))
const tickText = computed(() => ticksFormat(ticks.value, props.valueFormat))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const axisTitle = computed(() => (props.valueLabel && props.unit ? t.value.axisWithUnit(props.valueLabel, props.unit) : props.valueLabel || props.unit))
const statusText = (s: BeeswarmStatus) => (s === 'low' ? t.value.low : s === 'high' ? t.value.high : '')
const pointColor = (p: BeeswarmPoint, gi: number) => p.color ?? (hasGroups.value ? chartPalette.categorical[gi % chartPalette.categorical.length] : chartPalette.primary)
const fillOf = (p: BeeswarmPoint, gi: number) => (p.status === 'ok' ? pointColor(p, gi) : chartPalette.critical)
/** 組名：橫向寫在左邊那一欄，直向寫在一格裡 */
const shortName = computed(() =>
  nameClipper(groups.value.map((g) => groupLabel(g.name)), horizontal.value ? labelW.value - 4 : Math.max(24, band.value - 4), { min: 3 }),
)
function pointText(p: BeeswarmPoint): string {
  const parts = [p.label, hasGroups.value ? groupLabel(p.group) : '', withUnit(fmt(p.value)), statusText(p.status)].filter(Boolean)
  return parts.join(t.value.separator)
}
const ariaLabel = computed(() => `${t.value.summary(props.title || t.value.title, groups.value.length, totalN.value, hasSpec.value ? outTotal.value : null)}${t.value.keyHint}${props.enableRangeSelect ? t.value.rangeKeyHint(horizontal.value) : ''}`)

// === 互動 ===
/** 滑過或鍵盤走到的點：記原始資料的第幾筆，資料更新後跟著同一筆 */
const activeIndex = ref<number | null>(null)
/** 每一筆畫在哪一組的第幾點 */
const places = computed(() => new Map(groups.value.flatMap((g, gi) => g.points.map((p, pi) => [p.index, { g: gi, p: pi }] as const))))
const active = computed(() => (activeIndex.value === null ? null : (places.value.get(activeIndex.value) ?? null)))
// 🔧 原本記第幾組：那一組沒了之後，其他組一直是淡的
const hoverGroup = useItemCursor(() => groups.value.map((g) => g.name))
const hovering = ref(false)
const liveText = ref('')
// 🔧 提示收起來之後，那一點也不再放大（active 留著是給鍵盤接著走）
const isActive = (gi: number, pi: number) => hovering.value && active.value?.g === gi && active.value?.p === pi
const dimGroup = (gi: number) => hoverGroup.value !== null && hoverGroup.value !== gi
const activeView = computed(() => (active.value ? groupViews.value[active.value.g]?.points[active.value.p] : undefined))
const tooltipData = computed<BeeswarmPoint | null>(() => (hovering.value ? activeView.value?.point ?? null : null))
const tooltipVisible = computed(() => tooltipData.value !== null)
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const v = activeView.value
  return v ? tooltipPlacement(v.x, v.y, svgWidth.value, svgHeight.value) : {}
})

function show(gi: number, pi: number): void {
  const p = groupViews.value[gi]?.points[pi]?.point
  if (!p) return
  if (isActive(gi, pi)) return
  activeIndex.value = p.index
  hovering.value = true
  liveText.value = pointText(p)
  emit('point-hover', p)
}
function clearHover(): void {
  hoverGroup.value = null
  if (!hovering.value) return
  hovering.value = false
  emit('point-hover', null)
}
function enterGroup(gi: number): void {
  // 🔧 從點移到組名時，點的提示框原本會一直留著
  clearHover()
  hoverGroup.value = gi
}
/** 點很多時沒有各自的元素：找游標旁邊的那一點 */
function spotNear(event: MouseEvent): { gi: number; pi: number } | null {
  const box = svgRef.value!.getBoundingClientRect()
  return spots.value.list[nearestPointIndex(spots.value.px, spots.value.py, event.clientX - box.left, event.clientY - box.top, layout.value.radius + 4)] ?? null
}
function onPlotMove(event: MouseEvent): void {
  const s = spotNear(event)
  if (s) show(s.gi, s.pi)
  else clearHover()
}
function onPlotClick(event: MouseEvent): void {
  const s = spotNear(event)
  if (s) emitPoint(s.gi, s.pi)
}
useTouchHover(containerRef, { clear: clearHover, marks: '[data-point], [data-group-label], [data-hit]', data: () => many.value && props.data })
/** 認得出同一筆的東西 */
const sameDatum = { items: () => props.data, id: (d: BeeswarmDatum) => d?.id ?? d?.label, mark: rowMark }
useFollowItem({ ...sameDatum, state: activeIndex, moved: (i) => i === null && clearHover() })
// 那一點不在圖上了（清空資料、換了分組）
watch(
  () => activeIndex.value !== null && !active.value,
  (gone) => {
    if (!gone) return
    activeIndex.value = null
    clearHover()
  },
  { flush: 'post' }
)

function emitPoint(gi: number, pi: number): void {
  if (consumeClick()) return
  const p = groupViews.value[gi]?.points[pi]?.point
  if (!p) return
  emit('point-click', p)
  if (!props.selectable) return
  const on = !isSel(p)
  setSelected(on ? [...selLocal.value, p.index] : selLocal.value.filter((i) => i !== p.index))
  liveText.value = t.value.selectedText(pointText(p), on)
}

// === 選取 ===
const selLocal = ref<number[]>([...props.selected])
watch(
  () => props.selected,
  (v) => (selLocal.value = [...v])
)
// 🔧 記的是第幾筆：資料更新後順序或筆數變了，選到的會變成別的點
useFollowItem({ ...sameDatum, state: selLocal, model: { name: 'selected', given: () => props.selected }, moved: (list) => emit('update:selected', [...list]) })
const selSet = computed(() => new Set(selLocal.value))
const isSel = (p: BeeswarmPoint) => selSet.value.has(p.index)
const selPoints = computed(() => (selLocal.value.length ? groups.value.flatMap((g) => g.points.filter(isSel)) : []))
/** 選取的點依組分好 */
const selByGroup = computed(() => d3.group(selLocal.value.flatMap((i) => places.value.get(i) ?? []), (s) => s.g))
const selStats = computed(() => beeswarmSelectionStats(selPoints.value))
function setSelected(indices: number[]): void {
  selLocal.value = indices
  emit('update:selected', [...indices])
}
function clearSelection(): void {
  if (!selLocal.value.length) return
  setSelected([])
  liveText.value = t.value.cleared
}

// === 框選數值範圍 ===
const rangeLocal = ref<[number, number] | null>(normRange(props.valueRange))
function normRange(v: [number, number] | null | undefined): [number, number] | null {
  return v && Number.isFinite(v[0]) && Number.isFinite(v[1]) && v[0] !== v[1] ? [Math.min(v[0], v[1]), Math.max(v[0], v[1])] : null
}
watch(
  () => props.valueRange,
  (v) => (rangeLocal.value = normRange(v))
)
const rangeSummary = computed(() => (rangeLocal.value ? beeswarmRangeSummary(groups.value, rangeLocal.value[0], rangeLocal.value[1]) : null))
const inRange = (p: BeeswarmPoint) => !!rangeLocal.value && p.value >= rangeLocal.value[0] && p.value <= rangeLocal.value[1]
/** 有範圍時淡化範圍外的點；否則有選取時淡化沒選的點 */
const pointDim = (p: BeeswarmPoint) => (rangeLocal.value ? !inRange(p) : selLocal.value.length ? !isSel(p) : false)
const pctFmt = (v: number) => `${d3.format('.1f')(v * 100)}%`
function setRange(a: number, b: number): void {
  rangeLocal.value = [Math.min(a, b), Math.max(a, b)]
  emit('update:valueRange', [...rangeLocal.value])
  const s = rangeSummary.value!
  emit('range-select', s)
  liveText.value = `${t.value.rangeTitle(withUnit(fmt(s.lo)), withUnit(fmt(s.hi)))}${t.value.separator}${t.value.rangeCount(s.count, s.total, pctFmt(s.share))}`
}
/** 鍵盤選範圍的起點（第幾筆）；放開 Shift 移動、離開之後重新開始 */
let anchor: number | null = null
/** 選從起點到目前這一點之間的數值；回到起點就清除 */
function extendRange(from: BeeswarmPoint, to: BeeswarmPoint): void {
  anchor ??= from.index
  const start = places.value.get(anchor)
  const a = start ? groups.value[start.g].points[start.p].value : from.value
  if (a === to.value) clearRange()
  else setRange(a, to.value)
}
function clearRange(): void {
  if (!rangeLocal.value) return
  rangeLocal.value = null
  emit('update:valueRange', null)
  liveText.value = t.value.clearedRange
}
const svgRef = ref<SVGSVGElement | null>(null)
/** 沿數值軸的位置（px） */
function axisPos(e: PointerEvent): number {
  const box = svgRef.value?.getBoundingClientRect()
  return horizontal.value ? e.clientX - (box?.left ?? 0) : e.clientY - (box?.top ?? 0)
}
const plotSpan = computed<[number, number]>(() => {
  const r = valueScale.value.range()
  return [Math.min(r[0], r[1]), Math.max(r[0], r[1])]
})
const clampPos = (v: number) => Math.max(plotSpan.value[0], Math.min(plotSpan.value[1], v))
const { dragSpan, onPointerdown, consumeClick } = useSpanDrag({
  enabled: () => props.enableRangeSelect,
  indexAt: (e) => {
    const pos = axisPos(e)
    // 從軸或圖例上按下不算；拖出圖外就停在邊上
    return e.type === 'pointerdown' && pos !== clampPos(pos) ? null : clampPos(pos)
  },
  onSelect: ([a, b]) => setRange(snap(valueScale.value.invert(a)), snap(valueScale.value.invert(b))),
  threshold: 3,
})
/** 拖曳得到的值對齊到刻度間距的 1/10，避免 58.0325 這種數字 */
function snap(v: number): number {
  const tk = ticks.value
  const q = (tk.length > 1 ? Math.abs(tk[1] - tk[0]) : 1) / 10
  return Number((Math.round(v / q) * q).toPrecision(12))
}
const rangeRect = computed(() => {
  const dragging = !!dragSpan.value
  let a: number
  let b: number
  if (dragSpan.value) [a, b] = dragSpan.value
  else if (rangeLocal.value) {
    const p0 = clampPos(vs(rangeLocal.value[0]))
    const p1 = clampPos(vs(rangeLocal.value[1]))
    a = Math.min(p0, p1)
    b = Math.max(p0, p1)
  } else return null
  const w = Math.max(2, b - a)
  const attrs = horizontal.value
    ? { x: a, y: M.value.t, width: w, height: svgHeight.value - M.value.t - M.value.b }
    : { x: M.value.l, y: a, width: svgWidth.value - M.value.l - M.value.r, height: w }
  return { attrs, dragging }
})
function emitGroup(gi: number): void {
  const g = groups.value[gi]
  if (g) emit('group-click', g)
}
// 組名用鍵盤點：有人聽 group-click 時才停得到，整排只佔一個 Tab 停駐點
const instance = getCurrentInstance()
const groupClickable = computed(() => !!instance?.vnode.props?.onGroupClick)
const groupNames = () => groups.value.map((g) => g.name)
const labelAt = useItemCursor(groupNames)
/** 用鍵盤停在哪一組的名稱（畫外框） */
const kbLabel = useItemCursor(groupNames)
function groupText(gi: number): string {
  const { name, stats } = groups.value[gi]
  return i18n.value.chart.titled(groupLabel(name), stats ? `${t.value.n} ${stats.n}${t.value.separator}${t.value.median} ${withUnit(fmt(stats.median))}` : t.value.empty)
}
function labelRing(gi: number): { x: number; y: number; width: number; height: number } {
  const { center, label } = groupViews.value[gi]
  const width = estimateTextWidth(shortName.value(label), 12) + 8
  return horizontal.value
    ? { x: Math.max(1, M.value.l - 4 - width), y: center - 11, width: Math.min(width, M.value.l - 5), height: 22 }
    : { x: center - width / 2, y: svgHeight.value - M.value.b + 2, width, height: 20 }
}
function onLabelFocus(event: FocusEvent, gi: number): void {
  labelAt.value = gi
  if (!isKeyboardFocus(event)) return
  kbLabel.value = gi
  enterGroup(gi)
}
function onLabelBlur(): void {
  kbLabel.value = null
  hoverGroup.value = null
}
function onLabelKey(event: KeyboardEvent, gi: number): void {
  if (isShortcut(event)) return
  const last = groups.value.length - 1
  const to = { ArrowUp: gi - 1, ArrowLeft: gi - 1, ArrowDown: gi + 1, ArrowRight: gi + 1, Home: 0, End: last }[event.key]
  if (event.key === 'Enter' || event.key === ' ') emitGroup(gi)
  else if (to === undefined) return
  event.preventDefault()
  // 圖本身也聽方向鍵（逐點看），不要一起動
  event.stopPropagation()
  if (to === undefined) return
  labelAt.value = Math.max(0, Math.min(last, to))
  const svg = svgRef.value
  void nextTick(() => svg?.querySelector<SVGElement>('[data-group-label][tabindex="0"]')?.focus())
}

/** 換組時停在數值最接近的點 */
function nearestIn(gi: number, value: number): number {
  const pts = groups.value[gi].points
  let best = 0
  for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].value - value) < Math.abs(pts[best].value - value)) best = i
  return best
}
/** 往 dir 方向找下一個有點的組 */
function nextGroup(from: number, dir: 1 | -1): number | null {
  for (let gi = from + dir; gi >= 0 && gi < groups.value.length; gi += dir) if (groups.value[gi].points.length) return gi
  return null
}

function onBlur(): void {
  anchor = null
  clearHover()
}
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event) || event.key === 'Shift') return
  const gs = groups.value
  const first = gs.findIndex((g) => g.points.length)
  if (first < 0) return
  const cur = active.value && tooltipVisible.value ? active.value : null
  // horizontal：← → 沿數值、↑ ↓ 換組；vertical 反過來
  const alongPrev = horizontal.value ? 'ArrowLeft' : 'ArrowDown'
  const alongNext = horizontal.value ? 'ArrowRight' : 'ArrowUp'
  const groupPrev = horizontal.value ? 'ArrowUp' : 'ArrowLeft'
  const groupNext = horizontal.value ? 'ArrowDown' : 'ArrowRight'
  let next: { g: number; p: number } | null = null
  const k = event.key
  // 按著 Shift 移動：從按下 Shift 時的那一點，選到目前這一點的數值
  const extending = event.shiftKey && props.enableRangeSelect && !!cur
  if (!extending) anchor = null
  if (!cur && [alongPrev, alongNext, groupPrev, groupNext, 'Home', 'End'].includes(k)) next = { g: first, p: 0 }
  else if (!cur) {
    // 沒有焦點點時 Esc 仍可清除選取與範圍
    if (k === 'Escape') {
      if (selLocal.value.length) clearSelection()
      else if (rangeLocal.value) clearRange()
      else return
      event.preventDefault()
    }
    return
  }
  else if (k === alongNext) next = { g: cur.g, p: Math.min(gs[cur.g].points.length - 1, cur.p + 1) }
  else if (k === alongPrev) next = { g: cur.g, p: Math.max(0, cur.p - 1) }
  else if (k === groupNext || k === groupPrev) {
    const gi = nextGroup(cur.g, k === groupNext ? 1 : -1)
    next = gi === null ? cur : { g: gi, p: nearestIn(gi, gs[cur.g].points[cur.p].value) }
  } else if (k === 'Home') next = { g: cur.g, p: 0 }
  else if (k === 'End') next = { g: cur.g, p: gs[cur.g].points.length - 1 }
  else if (k === 'Enter' || k === ' ') {
    event.preventDefault()
    emitPoint(cur.g, cur.p)
    return
  } else if (k === 'Escape') {
    // 分層：先收 tooltip，再清除選取，最後清除範圍
    if (tooltipVisible.value) clearHover()
    else if (selLocal.value.length) clearSelection()
    else if (rangeLocal.value) clearRange()
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  if (!isActive(next.g, next.p)) show(next.g, next.p)
  if (extending) extendRange(gs[cur.g].points[cur.p], gs[next.g].points[next.p])
}

defineExpose({
  /** 分組後的資料（依數值排序，含統計） */
  groups: () => groups.value,
  /** 點的實際半徑與是否放不下 */
  layoutInfo: () => ({ radius: layout.value.radius, overflow: layout.value.overflow }),
  /** 用程式設定選取（原始 data 的索引） */
  select: (indices: number[]) => setSelected(indices.filter((i) => groups.value.some((g) => g.points.some((p) => p.index === i)))),
  /** 目前選取的點 */
  selection: () => selPoints.value,
  /** 框選範圍的摘要（沒有時為 null） */
  range: () => rangeSummary.value,
  /** 用程式框選數值範圍；lo 為 null 時清除 */
  selectRange: (lo: number | null, hi?: number) => (lo === null || hi === undefined ? clearRange() : lo !== hi && setRange(lo, hi)),
})
</script>

<style scoped>
.bs-svg {
  overflow: visible;
  outline: none;
  /* 拖曳框選時不要選到文字 */
  user-select: none;
}

.bs-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .bs-link:hover {
    text-decoration: underline;
  }
}
.bs-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.bs-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
