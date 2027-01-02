<template>
  <div ref="containerRef" class="hexbin-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div v-if="props.title || fitText" class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="fitText" class="text-xs tabular-nums text-content-secondary" data-fit-text>{{ fitText }}</span>
    </div>

    <div v-if="hasData && (props.radiusAdjustable || props.coreSwitchable)" class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-content-secondary" data-controls>
      <span v-if="props.radiusAdjustable" class="inline-flex items-center gap-1.5" data-export-ignore>
        {{ t.size }}
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.size">
          <button type="button" class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle disabled:opacity-40 aria-disabled:opacity-40 pointer-coarse:py-1.5 pointer-coarse:min-w-control-xs" v-disabled="r <= RADIUS_MIN" :aria-label="t.smaller" data-radius-down @click="stepRadius(-1)">−</button>
          <button type="button" class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle disabled:opacity-40 aria-disabled:opacity-40 pointer-coarse:py-1.5 pointer-coarse:min-w-control-xs" v-disabled="r >= RADIUS_MAX" :aria-label="t.larger" data-radius-up @click="stepRadius(1)">+</button>
        </span>
      </span>
      <span v-if="props.coreSwitchable" class="inline-flex items-center gap-1.5">
        {{ t.core }}
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.core" data-core-switch>
          <button
            v-for="c in coreOptions"
            :key="c.label"
            type="button"
            class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
            :aria-pressed="coreLevel === c.value"
            :data-core="c.value ?? 'none'"
            @click="setCore(c.value)"
          >{{ c.label }}</button>
        </span>
      </span>
    </div>
    <p v-if="coreText" class="text-xs tabular-nums text-content-primary" data-core-text>{{ coreText }}</p>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary" :style="{ height: `${svgHeight}px` }">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative" :style="{ height: `${svgHeight}px` }">
      <svg
        :width="chartW"
        :height="svgHeight"
        class="hx-svg block touch-pan-y touch-pinch-zoom"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
      >
        <defs>
          <clipPath :id="`${uid}-clip`"><rect x="0" y="0" :width="plotW" :height="plotH" /></clipPath>
        </defs>
        <g :transform="`translate(${M.l},${M.t})`">
          <!-- 格線與軸 -->
          <g aria-hidden="true" :style="{ stroke: chartTheme.grid }">
            <line v-for="v in xTicks" :key="`gx${v}`" :x1="xScale(v)" :x2="xScale(v)" y1="0" :y2="plotH" />
            <line v-for="v in yTicks" :key="`gy${v}`" x1="0" :x2="plotW" :y1="yScale(v)" :y2="yScale(v)" />
          </g>
          <g aria-hidden="true" font-size="11" :style="{ fill: chartTheme.textMuted }">
            <text v-for="v in xTicks" :key="`tx${v}`" :x="tickX(xScale(v), xTickText(v), 11, plotW + M.r, -M.l)" :y="plotH + 16" text-anchor="middle">{{ xTickText(v) }}</text>
            <text v-for="v in yTicks" :key="`ty${v}`" x="-8" :y="yScale(v)" text-anchor="end" dy="0.32em">{{ yTickText(v) }}</text>
          </g>
          <line aria-hidden="true" x1="0" :x2="plotW" :y1="plotH" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
          <line aria-hidden="true" x1="0" x2="0" y1="0" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
          <text v-if="xTitle" aria-hidden="true" :x="plotW / 2" :y="plotH + 36" text-anchor="middle" font-size="12" :style="{ fill: chartTheme.text }">{{ xTitle }}</text>
          <text
            v-if="yTitle"
            aria-hidden="true"
            :transform="`translate(${-M.l + 14},${plotH / 2}) rotate(-90)`"
            text-anchor="middle"
            font-size="12"
            :style="{ fill: chartTheme.text }"
          >{{ yTitle }}</text>

          <!-- 六角格 -->
          <g :clip-path="`url(#${uid}-clip)`" aria-hidden="true">
            <path
              v-for="(b, k) in bins"
              :key="b.key"
              :d="hexD"
              :transform="`translate(${b.cx},${b.cy})`"
              :style="{ fill: fillOf(b.count), fillOpacity: opacityOf(b.count), stroke: chartTheme.surface }"
              stroke-width="0.5"
              :opacity="dimOthers && k !== active && b.key !== selectedKey ? 0.35 : 1"
              :data-bin="b.key"
              :data-count="b.count"
            />
          </g>

          <!-- 涵蓋指定比例的點的格子 -->
          <path v-if="coreView" aria-hidden="true" :clip-path="`url(#${uid}-clip)`" :d="hexOutline(coreView.bins, r)" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.75" stroke-linecap="round" data-core-outline />
          <!-- 迴歸線 -->
          <line
            v-if="fitLine"
            aria-hidden="true"
            :clip-path="`url(#${uid}-clip)`"
            :x1="fitLine.x1"
            :x2="fitLine.x2"
            :y1="fitLine.y1"
            :y2="fitLine.y2"
            :style="{ stroke: chartTheme.text }"
            stroke-width="1.5"
            stroke-dasharray="6 3"
            data-regression
          />

          <!-- 參考線 -->
          <g v-for="(rl, ri) in refs" :key="`r${ri}`" aria-hidden="true" data-reference>
            <line
              :x1="rl.x1"
              :x2="rl.x2"
              :y1="rl.y1"
              :y2="rl.y2"
              :style="{ stroke: rl.color }"
              stroke-width="1.25"
              stroke-dasharray="5 3"
            />
            <text v-if="rl.label" :x="rl.tx" :y="rl.ty" :text-anchor="rl.anchor" font-size="10" :style="{ fill: rl.color }">{{ rl.label }}</text>
          </g>

          <!-- 選取的格子：外框 + 格子裡的點 -->
          <g v-if="selBin" aria-hidden="true" :clip-path="`url(#${uid}-clip)`" data-selected>
            <path :d="hexD" :transform="`translate(${selBin.cx},${selBin.cy})`" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="2" />
            <template v-if="props.showSelectedPoints && selBin.count <= 300">
              <circle
                v-for="idx in selBin.indices"
                :key="`p${idx}`"
                :cx="px[idx].x"
                :cy="px[idx].y"
                r="1.2"
                :style="{ fill: chartTheme.text, fillOpacity: 0.55 }"
                data-selected-point
              />
            </template>
          </g>
          <!-- 滑過的格子 -->
          <path
            v-if="hoverBin && hoverBin.key !== selectedKey"
            aria-hidden="true"
            :d="hexD"
            :transform="`translate(${hoverBin.cx},${hoverBin.cy})`"
            fill="none"
            :style="{ stroke: chartTheme.text }"
            stroke-width="1.5"
            data-hover-bin
          />

          <!-- 框選範圍 -->
          <rect
            v-if="brushView"
            aria-hidden="true"
            :clip-path="`url(#${uid}-clip)`"
            :x="brushView.x"
            :y="brushView.y"
            :width="brushView.w"
            :height="brushView.h"
            :style="{ fill: chartPalette.warning, stroke: chartPalette.warning }"
            fill-opacity="0.1"
            stroke-width="1.5"
            stroke-dasharray="4 3"
            data-brush
          />

          <!-- 滑鼠目標 -->
          <rect
            :width="plotW"
            :height="plotH"
            fill="transparent"
            class="cursor-crosshair"
            data-overlay
            @pointerdown="onPointerdown"
            @pointermove="onTouchMove"
            @mousemove="onPointer"
            @mouseleave="clearHover"
            @click="onClick"
          />
        </g>
      </svg>

      <div
        v-if="tooltipVisible && tooltipData"
        v-tip
        class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary text-content-primary px-2.5 py-1.5 text-xs shadow-lg"
        :style="tooltipStyle"
        data-export-ignore
      >
        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div v-if="props.enableTooltip" role="tooltip" data-tooltip>
            <p class="font-semibold tabular-nums text-content-primary">{{ t.points(fmtCount(tooltipData.count)) }} <span class="font-normal text-content-secondary">{{ t.share(pct(tooltipData.share)) }}</span></p>
            <p class="tabular-nums text-content-secondary" data-tooltip-x>{{ xName }}{{ t.colon }}{{ rangeText(tooltipData.xRange, 'x') }}</p>
            <p class="tabular-nums text-content-secondary" data-tooltip-y>{{ yName }}{{ t.colon }}{{ rangeText(tooltipData.yRange, 'y') }}</p>
          </div>
        </slot>
      </div>
      <p class="sr-only" aria-live="polite">{{ liveText }}</p>
    </div>
    <p v-if="brushText" class="text-xs tabular-nums text-content-primary" data-brush-text>
      {{ brushText }}
      <button type="button" class="hx-link touch-target" data-export-ignore data-clear-brush @click="setBrush(null)">{{ t.clearBrush }}</button>
    </p>
    <p v-else-if="props.brushable && hasData" class="text-xs text-content-tertiary" data-export-ignore data-brush-hint>{{ t.brushHint }}</p>

    <!-- 選到的格子：寫在下面，點了之後圖不會往下跳 -->
    <p v-if="selectedKey && selectedEvent" class="flex items-center gap-2 text-xs text-content-secondary">
      <span data-selected-text>{{ t.selected(selectedEvent.count) }}</span>
      <button
        type="button"
        class="rounded border border-stroke-default px-1.5 py-0.5 text-content-primary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="select(null)"
      >{{ t.clear }}</button>
    </p>

    <!-- 密度色階 -->
    <div v-if="hasData && props.showLegend" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" :style="{ paddingLeft: `${M.l}px` }" data-legend>
      <span>{{ t.legend }}</span>
      <svg :width="legendW + 12" height="30" aria-hidden="true" class="overflow-visible">
        <defs>
          <linearGradient :id="`${uid}-grad`" x1="0" x2="1" y1="0" y2="0">
            <stop v-for="s in legendStops" :key="s.o" :offset="s.o" :style="{ stopColor: s.color, stopOpacity: s.opacity }" />
          </linearGradient>
        </defs>
        <rect x="6" y="2" :width="legendW" height="10" rx="2" :fill="`url(#${uid}-grad)`" :style="{ stroke: chartTheme.grid }" />
        <text v-for="tk in legendTicks" :key="`lt${tk.v}`" :x="6 + tk.x" y="26" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ fmtCount(tk.v) }}</text>
        <path v-if="legendMarker !== null" :d="`M${6 + legendMarker},13 l-4,6 h8 z`" :style="{ fill: chartTheme.text }" data-legend-marker />
      </svg>
    </div>

    <!-- 給螢幕閱讀器：最密的幾格 -->
    <ChartHiddenTable v-if="hasData">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ xName }}</th>
            <th scope="col">{{ yName }}</th>
            <th scope="col">{{ t.count }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in tableRows" :key="row.key">
            <td>{{ rangeText(row.xRange, 'x') }}</td>
            <td>{{ rangeText(row.yRange, 'y') }}</td>
            <td>{{ row.count }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useListening } from './composables/useFollowItem'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { hexbinPixels, hexbinSummary, hexBinOf, hexCenter, hexCore, hexCountExtent, hexGeometry, hexOutline, hexPath, hexStep, type HexBin, type HexCore, type HexDirection } from './utils/hexbin'
import { inBrush, marginalFit, type BrushRange } from './utils/marginalScatter'
import { pearson } from './utils/correlation'
import { axisRoom, tickX } from './utils/axisLabels'
import { numberText } from './utils/numberText'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * HexbinChart —— 六角密度圖
 *
 * 上萬筆量測畫成散佈圖會糊成一片，看不出哪裡最密。把平面切成六角格、數每格有幾個點，
 * 顏色越深代表越密：SPI 錫膏厚度 vs 面積、每片晶圓的兩個參數、機台的溫度 vs 電流。
 *
 * - 滑過一格看點數、佔比與這格裡的點的 x / y 範圍；色階上會標出這格的位置
 * - 點一格選取（v-model:selected-bin）：外框加粗、畫出格子裡的每一個點，bin-click 帶出那些資料
 * - 鍵盤：Tab 進圖後方向鍵移到那個方向最近的格子、Home 跳到最密的一格、Enter 選取、Esc 取消
 * - radius-adjustable 用 − / + 調格子大小；core-switchable 圈出涵蓋 50% / 80% / 95% 點的最密格子
 * - brushable 在圖上拖曳框選一塊（鍵盤 Shift + 方向鍵），列出點數、平均與相關係數；show-regression 畫迴歸線
 * - 色階預設用 sqrt：少數很密的格子不會把其他格子都壓成淡色（count-scale 可改 linear / log）
 */

export interface HexbinReference {
  axis: 'x' | 'y'
  value: number
  label?: string
  color?: string
}

export interface HexbinBinEvent {
  key: string
  count: number
  /** 佔全部有效點的比例（0～1） */
  share: number
  /** 格子中心（資料單位） */
  x: number
  y: number
  /** 這格裡的點的範圍與平均（資料單位） */
  xRange: [number, number]
  yRange: [number, number]
  xMean: number
  yMean: number
  items: Record<string, unknown>[]
}

export type HexbinCountScale = 'sqrt' | 'linear' | 'log'

export interface HexbinChartProps {
  data: Record<string, unknown>[]
  xField?: string
  yField?: string
  /** 六角形半徑（px）；越小格子越細（v-model:radius） */
  radius?: number
  /** 顯示 − / + 調整格子大小（鍵盤 − / + 也可以） */
  radiusAdjustable?: boolean
  /** 圈出涵蓋多少比例的點的最密格子（0～1，v-model:core） */
  core?: number | null
  /** 顯示涵蓋範圍的切換 */
  coreSwitchable?: boolean
  /** 切換用的比例 */
  coreLevels?: number[]
  /** 可在圖上拖曳框選 */
  brushable?: boolean
  /** 框選範圍（資料單位，v-model:brush）；需要 brushable */
  brush?: BrushRange | null
  /** 畫迴歸線並列出相關係數 */
  showRegression?: boolean
  xDomain?: [number, number] | null
  yDomain?: [number, number] | null
  xLabel?: string
  yLabel?: string
  xUnit?: string
  yUnit?: string
  /** 規格線、目標線 */
  referenceLines?: HexbinReference[]
  /** 點數 → 顏色的刻度 */
  countScale?: HexbinCountScale
  /** 自訂色階 [最淡, 最深]（具體顏色）；不給時用主色深淺 */
  colorRange?: [string, string] | null
  /** 少於這個點數的格子不畫（仍算進總數） */
  minCount?: number
  /** 選取的格子（v-model:selected-bin） */
  selectedBin?: string | null
  /** 選取後畫出格子裡的點（超過 300 點不畫） */
  showSelectedPoints?: boolean
  showLegend?: boolean
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  valueFormat?: ((value: number, axis: 'x' | 'y') => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.hexbin)

const props = withDefaults(defineProps<HexbinChartProps>(), {
  xField: 'x',
  yField: 'y',
  radius: 10,
  radiusAdjustable: false,
  core: null,
  coreSwitchable: false,
  coreLevels: () => [0.5, 0.8, 0.95],
  brushable: false,
  brush: null,
  showRegression: false,
  xDomain: null,
  yDomain: null,
  xLabel: '',
  yLabel: '',
  xUnit: '',
  yUnit: '',
  referenceLines: () => [],
  countScale: 'sqrt',
  colorRange: null,
  minCount: 1,
  selectedBin: null,
  showSelectedPoints: true,
  showLegend: true,
  width: 560,
  height: 380,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'bin-click', bin: HexbinBinEvent): void
  (e: 'bin-hover', bin: HexbinBinEvent | null): void
  (e: 'update:selectedBin', key: string | null): void
  (e: 'update:radius', radius: number): void
  (e: 'update:core', core: number | null): void
  (e: 'update:brush', range: BrushRange | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus()

const uid = useId()
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: clearHover,
  // 可以框選時，左右滑就是框選
  follow: (e) => {
    if (!props.brushable) onPointer(e)
  },
  marks: '[data-overlay]',
  data: () => props.data,
})
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 180 })
const chartW = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))

const MY = { t: 12, b: 44 }
/** 左邊照最長的刻度留 */
const M = computed(() => ({ ...MY, r: 16, l: axisRoom(yTicks.value.map(yTickText), 11, { min: 56, beside: yTitle.value ? 32 : 12, max: chartW.value * 0.35 }) }))
const plotW = computed(() => Math.max(40, chartW.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(40, svgHeight.value - MY.t - MY.b))

// === 資料 ===
const values = computed(() =>
  props.data.map((d) => {
    const [x, y] = [d[props.xField], d[props.yField]]
    return { x: x === null || x === undefined ? NaN : Number(x), y: y === null || y === undefined ? NaN : Number(y) }
  }),
)
const validCount = computed(() => values.value.filter((v) => Number.isFinite(v.x) && Number.isFinite(v.y)).length)
const hasData = computed(() => validCount.value > 0)

function domainOf(axis: 'x' | 'y'): [number, number] {
  const given = axis === 'x' ? props.xDomain : props.yDomain
  if (given) return given
  const ext = d3.extent(values.value, (v) => (Number.isFinite(v[axis]) && Number.isFinite(v[axis === 'x' ? 'y' : 'x']) ? v[axis] : undefined)) as [number | undefined, number | undefined]
  if (ext[0] === undefined || ext[1] === undefined) return [0, 1]
  // 🔧 只有一個值時往兩邊撐開
  if (ext[0] === ext[1]) return ext[0] === 0 ? [-1, 1] : [ext[0] - Math.abs(ext[0]) * 0.1, ext[1] + Math.abs(ext[1]) * 0.1]
  const pad = (ext[1] - ext[0]) * 0.03
  return [ext[0] - pad, ext[1] + pad]
}
const xScale = computed(() => {
  const s = d3.scaleLinear().domain(domainOf('x')).range([0, plotW.value])
  return props.xDomain ? s : s.nice()
})
const yScale = computed(() => {
  const s = d3.scaleLinear().domain(domainOf('y')).range([plotH.value, 0])
  return props.yDomain ? s : s.nice()
})
const xTicks = computed(() => xScale.value.ticks(Math.max(2, Math.floor(plotW.value / 80))))
const yTicks = computed(() => yScale.value.ticks(Math.max(2, Math.floor(plotH.value / 50))))
const xTickText = (v: number) => (props.valueFormat ? props.valueFormat(v, 'x') : xScale.value.tickFormat(xTicks.value.length)(v))
const yTickText = (v: number) => (props.valueFormat ? props.valueFormat(v, 'y') : yScale.value.tickFormat(yTicks.value.length)(v))
const axisTitle = (label: string, unit: string) => t.value.axisTitle(label, unit)
const xTitle = computed(() => axisTitle(props.xLabel, props.xUnit))
const yTitle = computed(() => axisTitle(props.yLabel, props.yUnit))
const xName = computed(() => props.xLabel || 'x')
const yName = computed(() => props.yLabel || 'y')

/** 每一點的像素座標；超出範圍的點設成 NaN（不分格） */
const px = computed(() =>
  values.value.map((v) => {
    const x = xScale.value(v.x)
    const y = yScale.value(v.y)
    const inside = Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= plotW.value && y >= 0 && y <= plotH.value
    return inside ? { x, y } : { x: NaN, y: NaN }
  }),
)
const RADIUS_MIN = 4
const RADIUS_MAX = 40
const radiusState = ref(props.radius)
const r = computed(() => Math.max(3, radiusState.value))
const hexD = computed(() => hexPath(r.value))
const allBins = computed(() => hexbinPixels(px.value, r.value))
const bins = computed<HexBin[]>(() => allBins.value.filter((b) => b.count >= Math.max(1, props.minCount)))
const binIndex = computed(() => new Map(bins.value.map((b, k) => [b.key, k])))
const countExtent = computed(() => hexCountExtent(bins.value))

// === 色階 ===
const tScale = computed(() => {
  const hi = Math.max(1, countExtent.value[1])
  if (props.countScale === 'log') return d3.scaleLog().domain([1, Math.max(2, hi)]).range([0, 1]).clamp(true)
  if (props.countScale === 'linear') return d3.scaleLinear().domain([0, hi]).range([0, 1]).clamp(true)
  return d3.scaleSqrt().domain([0, hi]).range([0, 1]).clamp(true)
})
const MIN_OPACITY = 0.14
const interp = computed(() => (props.colorRange && props.colorRange.length >= 2 ? d3.interpolateRgb(props.colorRange[0], props.colorRange[1]) : null))
const fillOf = (count: number) => (interp.value ? interp.value(tScale.value(count)) : chartPalette.primary)
const opacityOf = (count: number) => (interp.value ? 1 : MIN_OPACITY + (1 - MIN_OPACITY) * tScale.value(count))

/** 色階條的寬度：圖很窄時跟著縮 */
const legendW = computed(() => Math.min(160, chartW.value - M.value.l - 12))
const legendStops = computed(() =>
  [0, 0.25, 0.5, 0.75, 1].map((o) => ({
    o,
    color: interp.value ? interp.value(o) : chartPalette.primary,
    opacity: interp.value ? 1 : MIN_OPACITY + (1 - MIN_OPACITY) * o,
  })),
)
const legendTicks = computed(() => {
  const hi = countExtent.value[1]
  const lo = props.countScale === 'log' ? 1 : 0
  const mid = Math.round(tScale.value.invert(0.5))
  const ticks = [lo, mid, hi].filter((v, k, a) => a.indexOf(v) === k)
  return ticks.map((v) => ({ v, x: tScale.value(v) * legendW.value }))
})

// === 參考線 ===
const refs = computed(() =>
  props.referenceLines
    .filter((rl) => Number.isFinite(rl.value))
    .map((rl) => {
      const color = rl.color ?? chartPalette.critical
      if (rl.axis === 'x') {
        const x = xScale.value(rl.value)
        return { x1: x, x2: x, y1: 0, y2: plotH.value, color, label: rl.label ?? '', tx: x + 4, ty: 10, anchor: 'start' as const }
      }
      const y = yScale.value(rl.value)
      return { x1: 0, x2: plotW.value, y1: y, y2: y, color, label: rl.label ?? '', tx: plotW.value - 4, ty: y - 4, anchor: 'end' as const }
    })
    .filter((rl) => rl.x1 >= 0 && rl.x1 <= plotW.value && rl.y1 >= 0 && rl.y1 <= plotH.value),
)

// === 格式 ===
const fmtNum = (v: number, axis: 'x' | 'y') => {
  const [lo, hi] = (axis === 'x' ? xScale : yScale).value.domain()
  return props.valueFormat ? props.valueFormat(v, axis) : numberText(v, 4, hi - lo)
}
const fmtCount = (v: number) => d3.format(',')(v)
const pct = (share: number) => d3.format('.1~%')(share)
function rangeText(range: [number, number], axis: 'x' | 'y'): string {
  const unit = axis === 'x' ? props.xUnit : props.yUnit
  const a = fmtNum(range[0], axis)
  const b = fmtNum(range[1], axis)
  const body = a === b ? a : t.value.range(a, b)
  return unit ? `${body} ${unit}` : body
}

function binEvent(b: HexBin | undefined): HexbinBinEvent | null {
  if (!b) return null
  const s = hexbinSummary(values.value, b.indices)
  return {
    key: b.key,
    count: b.count,
    share: validCount.value ? b.count / validCount.value : 0,
    x: xScale.value.invert(b.cx),
    y: yScale.value.invert(b.cy),
    xRange: s.xRange,
    yRange: s.yRange,
    xMean: s.xMean,
    yMean: s.yMean,
    items: b.indices.map((k) => props.data[k]),
  }
}

const densest = computed(() => bins.value[0])
const ariaLabel = computed(() => {
  const d = binEvent(densest.value)
  return `${t.value.summary(props.title || t.value.title, fmtCount(validCount.value), bins.value.length, d ? `${xName.value} ${rangeText(d.xRange, 'x')}${t.value.separator}${yName.value} ${rangeText(d.yRange, 'y')}` : '', d ? fmtCount(d.count) : '')}${t.value.keyHint}${props.brushable ? i18n.value.chart.clauseSeparator + i18n.value.chart.boxKeys : ''}`
})
const tableRows = computed(() => bins.value.slice(0, 10).map((b) => binEvent(b)).filter((e): e is HexbinBinEvent => e !== null))

// === 互動 ===
const binKeys = computed(() => bins.value.map((b) => b.key))
/** 滑鼠或鍵盤停在第幾格（依點數排）。資料更新後還是畫面上同一格，裡面沒有點了才收起來 */
const active = useItemCursor(() => binKeys.value, () => emit('bin-hover', null))
/** 滑鼠的位置；鍵盤停著時是 null，提示框放在格子中間 */
const pointer = ref<{ x: number; y: number } | null>(null)
const liveText = ref('')
const hoverBin = computed(() => (active.value === null ? undefined : bins.value[active.value]))
const tooltipData = computed(() => binEvent(hoverBin.value))
const tooltipVisible = computed(() => tooltipData.value !== null)
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const b = hoverBin.value
  const { x, y } = pointer.value ?? { x: (b?.cx ?? 0) + M.value.l, y: (b?.cy ?? 0) + M.value.t }
  return tooltipPlacement(x, y, chartW.value, svgHeight.value)
})

const selectedKey = ref<string | null>(props.selectedBin)
watch(
  () => props.selectedBin,
  (v) => (selectedKey.value = v),
)
watch(
  () => props.radius,
  (v) => (radiusState.value = v),
)
const listening = useListening('selectedBin')
const grid = computed(() => ({ r: r.value, x: xScale.value, y: yScale.value, bins: bins.value, values: values.value }))
/** 有資料時最後畫的格子：重新載入常常先清空再填回來，填回來時和清空前的比 */
let drawn = bins.value.length ? grid.value : null
/** 原本那一格的點現在大多在哪一格；那些點都不在圖上了是 null */
function followBin(key: string, was: typeof grid.value, now: typeof grid.value, index: ReadonlyMap<string, number>): string | null {
  const [i, j] = key.split(',').map(Number)
  const c = hexCenter(i, j, was.r)
  const held = was.bins.find((b) => b.key === key)
  const points = held ? held.indices.map((k) => was.values[k]) : [{ x: was.x.invert(c.x), y: was.y.invert(c.y) }]
  const tally = new Map<string, number>()
  let best: string | null = null
  for (const p of points) {
    const at = hexBinOf(now.x(p.x), now.y(p.y), now.r)
    const to = `${at.i},${at.j}`
    if (!index.has(to)) continue
    tally.set(to, (tally.get(to) ?? 0) + 1)
    if (best === null || tally.get(to)! > tally.get(best)!) best = to
  }
  return best
}
// 🔧 key 是畫面上的第幾格：格子大小、圖的大小或座標軸的範圍變了，同一個 key 指的就是別的地方。
// 改選原本那些點現在的格子；那裡已經沒有點就取消
watch([binIndex, grid, () => props.selectedBin], ([index, now, given], [, , wasGiven]) => {
  if (!index.size) return
  const was = drawn
  drawn = now
  if (!was) return
  if (now !== was) anchor = null
  const resized = now.r !== was.r
  if (resized) clearHover()
  const cur = selectedKey.value
  // 外面換了一格，或只給位置：照外面的
  if (cur === null || given !== wasGiven || (cur === given && !resized && !listening())) return
  select(followBin(cur, was, now, index))
})
const selBin = computed(() => (selectedKey.value ? bins.value[binIndex.value.get(selectedKey.value) ?? -1] : undefined))
const selectedEvent = computed(() => binEvent(selBin.value))
/** 有選取或滑過時，其他格子變淡 */
const dimOthers = computed(() => !!selBin.value)
const legendMarker = computed(() => {
  const b = hoverBin.value ?? selBin.value
  return b ? tScale.value(b.count) * legendW.value : null
})

// === 格子大小 ===
function setRadius(v: number): void {
  const next = Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(v)))
  if (!Number.isFinite(next) || next === radiusState.value) return
  radiusState.value = next
  emit('update:radius', next)
  liveText.value = t.value.sizeText(next)
}
/** 每次約 25%，至少 1 px */
const stepRadius = (dir: 1 | -1) => setRadius(r.value + dir * Math.max(1, Math.round(r.value * 0.25)))

// === 涵蓋範圍 ===
const coreState = ref<number | null>(props.core)
watch(
  () => props.core,
  (v) => (coreState.value = v),
)
const coreLevel = computed(() => (coreState.value !== null && coreState.value > 0 ? Math.min(1, coreState.value) : null))
const coreOptions = computed(() => [{ value: null as number | null, label: t.value.coreNone }, ...props.coreLevels.map((v) => ({ value: v as number | null, label: d3.format('.0~%')(v) }))])
const coreView = computed<HexCore | null>(() => (coreLevel.value === null ? null : hexCore(allBins.value, coreLevel.value)))
const coreText = computed(() => {
  const c = coreView.value
  if (!c) return ''
  const s = hexbinSummary(values.value, c.bins.flatMap((b) => b.indices))
  return t.value.coreText(d3.format('.0%')(c.share), c.bins.length, `${xName.value} ${rangeText(s.xRange, 'x')}`, `${yName.value} ${rangeText(s.yRange, 'y')}`)
})
function setCore(v: number | null): void {
  if (v === coreState.value) return
  coreState.value = v
  emit('update:core', v)
  liveText.value = v === null ? t.value.coreCleared : coreText.value
}

// === 迴歸線、框選 ===
const validPoints = computed(() => values.value.map((v, index) => ({ ...v, index })).filter((v) => Number.isFinite(v.x) && Number.isFinite(v.y)))
const rText = (list: readonly { x: number; y: number }[]) => {
  const v = pearson(list.map((p) => p.x), list.map((p) => p.y))
  return v === null ? '' : v.toFixed(2).replace('-', '−')
}
const fit = computed(() => (props.showRegression ? marginalFit(validPoints.value) : null))
const fitText = computed(() => {
  if (!fit.value) return ''
  const v = rText(validPoints.value)
  return v ? t.value.fit(v, fmtCount(validPoints.value.length)) : ''
})
const fitLine = computed(() => {
  const f = fit.value
  if (!f) return null
  const [a, b] = xScale.value.domain()
  return { x1: 0, x2: plotW.value, y1: yScale.value(f.intercept + f.slope * a), y2: yScale.value(f.intercept + f.slope * b) }
})

const brushState = ref<BrushRange | null>(props.brush)
watch(
  () => JSON.stringify(props.brush),
  () => (brushState.value = props.brush),
)
const brushed = computed(() => (props.brushable && brushState.value ? validPoints.value.filter((p) => inBrush(p, brushState.value)) : null))
const brushText = computed(() => {
  const l = brushed.value
  if (!l) return ''
  if (!l.length) return t.value.brushEmpty
  const mean = (axis: 'x' | 'y', name: string) => t.value.mean(name, rangeText([d3.mean(l, (p) => p[axis]) ?? 0, d3.mean(l, (p) => p[axis]) ?? 0], axis))
  return t.value.brushText(fmtCount(l.length), pct(l.length / validPoints.value.length), mean('x', xName.value), mean('y', yName.value), l.length > 2 ? rText(l) : '')
})
function setBrush(b: BrushRange | null): void {
  brushState.value = b
  if (b === null) anchor = null
  emit('update:brush', b)
  liveText.value = b === null ? t.value.brushCleared : brushText.value
}
type PixelBox = { x0: number; y0: number; x1: number; y1: number }
const dragBox = ref<PixelBox | null>(null)
const brushView = computed(() => {
  const b = brushState.value
  const box = dragBox.value ?? (props.brushable && b ? { x0: xScale.value(b.x[0]), x1: xScale.value(b.x[1]), y0: yScale.value(b.y[0]), y1: yScale.value(b.y[1]) } : null)
  if (!box) return null
  return { x: Math.min(box.x0, box.x1), y: Math.min(box.y0, box.y1), w: Math.abs(box.x1 - box.x0), h: Math.abs(box.y1 - box.y0) }
})
function brushPixels(b: PixelBox): void {
  const cx = (v: number) => Math.max(0, Math.min(plotW.value, v))
  const cy = (v: number) => Math.max(0, Math.min(plotH.value, v))
  const sort = (a: number, c: number): [number, number] => (a <= c ? [a, c] : [c, a])
  setBrush({
    x: sort(xScale.value.invert(cx(b.x0)), xScale.value.invert(cx(b.x1))),
    y: sort(yScale.value.invert(cy(b.y0)), yScale.value.invert(cy(b.y1))),
  })
}
/** 鍵盤框選的起點格子 */
let anchor: HexBin | null = null
const { onPointerdown, consumeClick } = usePointerDrag<{ left: number; top: number; x0: number; y0: number }>({
  threshold: 0,
  start: (event) => {
    if (!props.brushable) return null
    const { left, top } = (event.currentTarget as Element).getBoundingClientRect()
    return { left, top, x0: event.clientX - left, y0: event.clientY - top }
  },
  move: (event, { left, top, x0, y0 }) => {
    const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v))
    const x1 = clamp(event.clientX - left, plotW.value)
    const y1 = clamp(event.clientY - top, plotH.value)
    // 兩個方向都要拖開才算框選
    if (dragBox.value || (Math.abs(x1 - x0) > 4 && Math.abs(y1 - y0) > 4)) {
      clearHover()
      dragBox.value = { x0, y0, x1, y1 }
    }
  },
  end: () => {
    const b = dragBox.value
    dragBox.value = null
    if (!b) return false
    anchor = null
    brushPixels(b)
  },
  cancel: () => (dragBox.value = null),
})
/** Shift + 方向鍵：從起點格子框到移到的格子 */
function extendBrush(from: number, to: number): void {
  if (!anchor) anchor = bins.value[from] ?? null
  const b = bins.value[to]
  if (!anchor || !b) return
  const half = geometry.value.dx / 2
  brushPixels({
    x0: Math.min(anchor.cx, b.cx) - half,
    x1: Math.max(anchor.cx, b.cx) + half,
    y0: Math.min(anchor.cy, b.cy) - r.value,
    y1: Math.max(anchor.cy, b.cy) + r.value,
  })
}

function select(key: string | null): void {
  if (key === selectedKey.value) return
  selectedKey.value = key
  emit('update:selectedBin', key)
}

function show(k: number, at: { x: number; y: number } | null): void {
  const changed = k !== active.value
  active.value = k
  pointer.value = at
  if (!changed) return
  const ev = binEvent(bins.value[k])
  if (ev) liveText.value = t.value.binText(fmtCount(ev.count), pct(ev.share), `${xName.value} ${rangeText(ev.xRange, 'x')}`, `${yName.value} ${rangeText(ev.yRange, 'y')}`)
  emit('bin-hover', ev)
}
function clearHover(): void {
  if (active.value === null) return
  active.value = null
  emit('bin-hover', null)
}
function binAt(event: MouseEvent): number {
  const rect = (event.currentTarget as Element).getBoundingClientRect()
  const { i, j } = hexBinOf(event.clientX - rect.left, event.clientY - rect.top, r.value)
  return binIndex.value.get(`${i},${j}`) ?? -1
}
/** 滑鼠在 svg 的哪裡 */
function pointIn(event: MouseEvent): { x: number; y: number } {
  const rect = (event.currentTarget as Element).getBoundingClientRect()
  return { x: event.clientX - rect.left + M.value.l, y: event.clientY - rect.top + M.value.t }
}
function onPointer(event: MouseEvent): void {
  if (dragBox.value) return
  const k = binAt(event)
  if (k < 0) {
    clearHover()
    return
  }
  show(k, pointIn(event))
}
function emitClick(k: number): void {
  const b = bins.value[k]
  const ev = binEvent(b)
  if (!b || !ev) return
  select(selectedKey.value === b.key ? null : b.key)
  emit('bin-click', ev)
}
function onClick(event: MouseEvent): void {
  if (consumeClick()) return
  const k = binAt(event)
  if (k < 0) {
    select(null)
    return
  }
  // 觸控沒有 pointermove，點一下也要顯示提示
  show(k, pointIn(event))
  emitClick(k)
}
function showAt(k: number): void {
  if (bins.value[k]) show(k, null)
}
const KEY_DIR: Record<string, HexDirection> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = bins.value.length
  if (!n) return
  let k = active.value ?? -1
  if (props.radiusAdjustable && ['+', '=', '-'].includes(event.key)) {
    event.preventDefault()
    stepRadius(event.key === '-' ? -1 : 1)
    return
  }
  const dir = KEY_DIR[event.key]
  if (dir && event.shiftKey && props.brushable && k >= 0) {
    event.preventDefault()
    const next = hexStep(bins.value, k, dir)
    showAt(next)
    extendBrush(k, next)
    return
  }
  anchor = event.key === 'Shift' ? anchor : null
  if (dir) k = k < 0 ? (selBin.value ? (binIndex.value.get(selBin.value.key) ?? 0) : 0) : hexStep(bins.value, k, dir)
  else if (event.key === 'Home') k = 0
  else if (event.key === 'End') k = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && k >= 0) {
    event.preventDefault()
    emitClick(k)
    return
  } else if (event.key === 'Escape') {
    if (active.value !== null) clearHover()
    else if (brushed.value) setBrush(null)
    else if (selectedKey.value !== null) select(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  showAt(k)
}
// ✅ 格子間距（給外部對齊用）
const geometry = computed(() => hexGeometry(r.value))

defineExpose({
  /** 所有畫出來的格子（依點數由多到少），含格子裡的資料 */
  bins: () => bins.value.map((b) => binEvent(b)).filter((e): e is HexbinBinEvent => e !== null),
  /** 選取的格子裡的資料 */
  selectedItems: () => selectedEvent.value?.items ?? [],
  /** 六角格的橫向、縱向間距（px） */
  geometry: () => geometry.value,
  /** 改格子半徑（4～40 px） */
  setRadius,
  /** 圈出涵蓋多少比例的點；null 取消 */
  setCore,
  /** 涵蓋範圍的格子、點數與比例 */
  coreArea: () => coreView.value,
  /** 指定框選範圍；null 取消 */
  setBrush,
  /** 框選範圍內的資料 */
  brushedItems: () => (brushed.value ?? []).map((p) => props.data[p.index]),
})
</script>

<style scoped>
.hx-svg {
  outline: none;
}

.hx-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.hx-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .hx-link:hover {
    text-decoration: underline;
  }
}

.hx-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
