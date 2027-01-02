<template>
  <div class="contour-plot flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <template v-if="model">
      <p class="text-xs text-content-secondary" data-fit>{{ fitText }}</p>
      <p class="flex flex-wrap gap-x-3 gap-y-1 text-xs pointer-coarse:gap-y-2" data-summary>
        <span class="font-medium" :style="{ color: chartTheme.text }" data-optimum>{{ optimumText }}</span>
        <span v-if="stationaryText" class="text-content-secondary" data-stationary>{{ stationaryText }}</span>
        <span v-if="specShare !== null" class="text-content-secondary" data-spec-share>{{ t.inSpecShare(pct(specShare)) }}</span>
        <button v-if="props.pinnable && optimum" type="button" class="ct-link touch-target" data-export-ignore data-pin-optimum @click="addPin(optimum)">{{ t.pinOptimum }}</button>
      </p>
    </template>

    <div ref="containerRef" class="relative">
      <p v-if="!model" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <template v-else>
        <svg
          :width="svgWidth"
          :height="svgHeight"
          class="block touch-pan-y touch-pinch-zoom outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          role="group"
          tabindex="0"
          :aria-label="t.plotLabel(props.title || t.title, xName, yName, props.responseLabel)"
          data-plot
          @keydown="onKey"
          @blur="setCursor(null)"
        >
          <defs>
            <clipPath :id="`${uid}-clip`">
              <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" />
            </clipPath>
            <pattern :id="`${uid}-hatch`" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" :style="{ fill: chartTheme.surface }" fill-opacity="0.45" />
              <line x1="0" y1="0" x2="0" y2="6" stroke-width="2" :style="{ stroke: chartTheme.text }" stroke-opacity="0.55" />
            </pattern>
            <linearGradient :id="`${uid}-grad`" x1="0" x2="0" y1="1" y2="0">
              <stop v-for="s in gradientStops" :key="s.offset" :offset="s.offset" :stop-color="s.color" />
            </linearGradient>
          </defs>

          <!-- 等高線填色 -->
          <g :clip-path="`url(#${uid}-clip)`" aria-hidden="true">
            <path v-for="c in bands" :key="c.value" :d="c.d" :fill="color(c.value)" :style="{ stroke: chartTheme.surface }" stroke-opacity="0.5" stroke-width="0.6" :data-level="c.value" />
            <!-- 規格外 -->
            <path v-if="outPath" :d="outPath" :fill="`url(#${uid}-hatch)`" data-out-of-spec />
            <path v-for="(s, i) in specLines" :key="i" :d="s" fill="none" stroke-width="1.75" stroke-dasharray="6 3" :style="{ stroke: chartTheme.text }" data-spec-line />
          </g>

          <!-- 軸 -->
          <g aria-hidden="true">
            <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="none" :style="{ stroke: chartTheme.axis }" />
            <template v-for="tk in xTicks" :key="`x${tk}`">
              <line :x1="sx(tk)" :x2="sx(tk)" :y1="M.t + plotH" :y2="M.t + plotH + 4" :style="{ stroke: chartTheme.axis }" />
              <text :x="sx(tk)" :y="M.t + plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ xTickText(tk) }}</text>
            </template>
            <template v-for="tk in yTicks" :key="`y${tk}`">
              <line :x1="M.l - 4" :x2="M.l" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.axis }" />
              <text :x="M.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
            </template>
            <text :x="M.l + plotW / 2" :y="svgHeight - 6" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }">{{ xName }}</text>
            <text :transform="`translate(14, ${M.t + plotH / 2}) rotate(-90)`" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }">{{ yName }}</text>
          </g>

          <!-- 色階 -->
          <g aria-hidden="true" data-legend>
            <text v-if="props.responseLabel" :x="svgWidth - 2" :y="M.t - 10" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }" data-legend-title>
              <title v-if="legendTitle.full">{{ legendTitle.full }}</title>{{ legendTitle.text }}
            </text>
            <rect :x="legendX" :y="M.t" width="12" :height="plotH" :fill="`url(#${uid}-grad)`" rx="2" />
            <template v-for="tk in legendTicks" :key="`l${tk}`">
              <line :x1="legendX + 12" :x2="legendX + 16" :y1="ly(tk)" :y2="ly(tk)" :style="{ stroke: chartTheme.axis }" />
              <text :x="legendX + 18" :y="ly(tk)" dy="0.35em" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ zTickText(tk) }}</text>
            </template>
            <template v-for="(v, i) in specValues" :key="`s${i}`">
              <line :x1="legendX - 3" :x2="legendX + 15" :y1="ly(v)" :y2="ly(v)" stroke-width="2" stroke-dasharray="3 2" :style="{ stroke: chartTheme.text }" />
            </template>
          </g>

          <!-- 實驗點 -->
          <g v-if="props.showPoints" aria-hidden="true" data-points>
            <path v-if="manyPoints" :d="manyPoints" fill="none" stroke-width="3" stroke-linecap="round" :style="{ stroke: chartTheme.text }" stroke-opacity="0.6" data-dots />
            <circle v-for="(p, i) in points" v-else :key="i" :cx="sx(p.x)" :cy="sy(p.y)" r="3.5" :style="{ fill: chartTheme.surface, stroke: chartTheme.text }" stroke-width="1.25" />
          </g>

          <!-- 駐點與最佳點 -->
          <g v-if="stationaryInside" aria-hidden="true" data-stationary-mark>
            <path :d="`M${sx(stationary.x) - 5},${sy(stationary.y) - 5} l10,10 m0,-10 l-10,10`" stroke-width="2.5" :style="{ stroke: chartTheme.surface }" />
            <path :d="`M${sx(stationary.x) - 5},${sy(stationary.y) - 5} l10,10 m0,-10 l-10,10`" stroke-width="1.5" :style="{ stroke: chartTheme.text }" />
          </g>
          <g v-if="optimum" aria-hidden="true" data-optimum-mark>
            <path :d="starPath(sx(optimum.x), sy(optimum.y))" stroke-width="1.5" :style="{ fill: chartTheme.surface, stroke: chartTheme.text }" />
            <text
              :x="optLabel.x"
              :y="optLabel.y"
              :text-anchor="optLabel.anchor"
              font-size="11"
              font-weight="600"
              paint-order="stroke"
              stroke-width="3"
              :style="{ fill: chartTheme.text, stroke: chartTheme.surface }"
            >
              {{ fmt(optimum.z) }}
            </text>
          </g>

          <!-- 游標 -->
          <g v-if="cursor" aria-hidden="true" data-cursor>
            <line :x1="sx(cursor.x)" :x2="sx(cursor.x)" :y1="M.t" :y2="M.t + plotH" stroke-dasharray="3 3" :style="{ stroke: chartTheme.text }" stroke-opacity="0.6" />
            <line :x1="M.l" :x2="M.l + plotW" :y1="sy(cursor.y)" :y2="sy(cursor.y)" stroke-dasharray="3 3" :style="{ stroke: chartTheme.text }" stroke-opacity="0.6" />
            <circle :cx="sx(cursor.x)" :cy="sy(cursor.y)" r="4" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" stroke-width="1.5" />
            <line v-if="cursorZ !== null" :x1="legendX - 4" :x2="legendX + 16" :y1="ly(cursorZ)" :y2="ly(cursorZ)" stroke-width="2.5" :style="{ stroke: chartTheme.text }" />
          </g>

          <!-- 釘選點 -->
          <g v-if="pinRows.length" aria-hidden="true" data-pins>
            <line
              v-for="(p, i) in pinRows.slice(1)"
              :key="`pl${i}`"
              :x1="sx(pinRows[0].x)"
              :y1="sy(pinRows[0].y)"
              :x2="sx(p.x)"
              :y2="sy(p.y)"
              stroke-width="1.5"
              stroke-dasharray="4 3"
              :style="{ stroke: chartTheme.text }"
              stroke-opacity="0.7"
            />
            <g v-for="(p, i) in pinRows" :key="`p${i}`" :data-pin="pinName(i)">
              <circle :cx="sx(p.x)" :cy="sy(p.y)" r="8" stroke-width="1.5" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" />
              <text :x="sx(p.x)" :y="sy(p.y)" dy="0.35em" text-anchor="middle" font-size="10" font-weight="700" :style="{ fill: chartTheme.surface }">{{ pinName(i) }}</text>
            </g>
          </g>

          <rect
            :x="M.l"
            :y="M.t"
            :width="plotW"
            :height="plotH"
            fill="transparent"
            class="cursor-crosshair"
            data-plot-area
            @mousemove="onPointer"
            @pointermove="onTouchMove"
            @mouseleave="setCursor(null)"
            @click="onPlotClick"
          />
        </svg>

        <div
          v-if="cursor && cursorZ !== null"
          v-tip
          class="pointer-events-none absolute z-10 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          :style="tooltipStyle"
          data-tooltip
          role="tooltip"
          data-export-ignore
        >
          <div class="text-content-secondary">{{ xName }} <span class="tabular-nums text-content-primary">{{ fmtX(cursor.x) }}</span></div>
          <div class="text-content-secondary">{{ yName }} <span class="tabular-nums text-content-primary">{{ fmtY(cursor.y) }}</span></div>
          <div class="font-semibold text-content-primary">
            {{ props.responseLabel ? t.predictedOf(props.responseLabel) : t.predicted }} <span class="tabular-nums">{{ fmt(cursorZ) }}</span>
            <span v-if="specValues.length && !inSpec(cursorZ)" class="ml-1 font-medium" :style="{ color: chartTheme.danger }">{{ t.outOfSpec }}</span>
          </div>
        </div>
        <span class="sr-only" aria-live="polite">{{ cursorAnnounce }}</span>
        <span class="sr-only" aria-live="polite" data-pin-announce>{{ pinAnnounce }}</span>
      </template>
    </div>
    <div v-if="model && pinRows.length" class="rounded-md border border-stroke-light bg-surface-secondary text-content-primary px-3 py-2 text-xs" data-pin-panel>
      <div class="mb-1 flex items-center gap-2">
        <span class="font-semibold text-content-primary">{{ t.pinsTitle }}</span>
        <button type="button" class="ct-link ml-auto touch-target" data-export-ignore data-clear-pins @click="clearPins">{{ t.clearPins }}</button>
      </div>
      <ul class="flex flex-col gap-0.5">
        <li v-for="(p, i) in pinRows" :key="i" class="flex flex-wrap items-center gap-x-2 tabular-nums" data-pin-row>
          <span class="text-content-primary">{{ t.pinRow(pinName(i), xName, fmtX(p.x), yName, fmtY(p.y), fmt(p.z)) }}</span>
          <span v-if="p.inSpec === false" class="font-medium" :style="{ color: chartTheme.danger }">{{ t.outOfSpec }}</span>
          <button type="button" class="ct-link touch-target" :aria-label="t.removePin(pinName(i))" data-export-ignore data-pin-remove @click="removePin(i)">×</button>
        </li>
      </ul>
      <p v-for="(p, i) in pinRows.slice(1)" :key="`d${i}`" class="mt-1 font-semibold tabular-nums text-content-primary" data-pin-delta>
        {{ t.pinDelta(pinName(i + 1), pinName(0), signed(p.z - pinRows[0].z)) }}
      </p>
    </div>
    <div v-if="model" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-content-secondary">
      <span v-if="props.showPoints" class="inline-flex items-center gap-1" data-legend-points>
        <span class="inline-block rounded-full" :class="manyPoints ? 'size-1 bg-content-primary opacity-60' : 'size-2.5 border border-content-primary bg-surface-primary'" aria-hidden="true"></span>{{ t.observed }}
      </span>
      <span class="inline-flex items-center gap-1"><span aria-hidden="true">★</span>{{ goalText }}</span>
      <span v-if="specValues.length" class="inline-flex items-center gap-1">
        <svg width="16" height="10" aria-hidden="true"><rect width="16" height="10" :fill="`url(#${uid}-hatch)`" :style="{ stroke: chartTheme.axis }" /></svg>{{ t.outOfSpec }}
      </span>
      <span class="ml-auto text-content-tertiary" data-export-ignore>{{ props.pinnable ? t.hintPinnable : t.hint }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import { chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { fitLabel } from './utils/chartText'
import { evaluateContourPins, findOptimum, fitResponseSurface, predictGrid, stationaryPoint, type ContourGoal, type ContourModelKind, type ContourPoint } from './utils/contour'
import { axisRoom } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS, dotPath } from './utils/thin'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { extentOf } from './utils/extent'

/**
 * ContourPlot —— 回應曲面等高線圖
 *
 * 兩個因子（例如溫度、時間）對反應值（例如強度、良率）的二次模型，畫成等高線。
 * 標出範圍內的最佳點（最大、最小或最接近目標）、駐點，規格外的區域加上斜線；滑過或用方向鍵移動游標查看預測值。
 */
export interface ContourPlotProps {
  /** 每一列一次實驗 */
  data: Record<string, unknown>[]
  /** 橫軸因子欄位 */
  x: string
  /** 縱軸因子欄位 */
  y: string
  /** 反應值欄位 */
  response: string
  /** 橫軸名稱；不給時用欄位名 */
  xLabel?: string
  /** 縱軸名稱；不給時用欄位名 */
  yLabel?: string
  /** 反應值名稱：寫在色階上方、提示框與念出來的文字裡 */
  responseLabel?: string
  /** 最佳點的目標：最大、最小或最接近 target */
  goal?: ContourGoal
  target?: number
  /** 規格；規格外的區域加斜線 */
  spec?: { lower?: number | null; upper?: number | null } | null
  /** 等高線的層數（大約） */
  levels?: number
  /** 模型（資料不足時自動退回較簡單的） */
  model?: ContourModelKind
  /** 顯示範圍；不給時用資料的範圍 */
  xDomain?: [number, number] | null
  yDomain?: [number, number] | null
  showPoints?: boolean
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  valueFormat?: ((v: number) => string) | null
  emptyText?: string
  /** v-model:pins：釘選的比較點（點一下或 Enter 釘選） */
  pins?: { x: number; y: number }[] | null
  /** 最多幾個釘選點（超過時移除最早的） */
  maxPins?: number
  /** 可以釘選比較點 */
  pinnable?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.contour)
const uid = useId()

const props = withDefaults(defineProps<ContourPlotProps>(), {
  xLabel: '',
  yLabel: '',
  responseLabel: '',
  goal: 'max',
  target: 0,
  spec: null,
  levels: 10,
  model: 'quadratic',
  xDomain: null,
  yDomain: null,
  showPoints: true,
  width: 640,
  height: 420,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  valueFormat: null,
  emptyText: undefined,
  pins: null,
  maxPins: 2,
  pinnable: true,
})

const emit = defineEmits<{
  /** 游標移動（離開時為 null） */
  (e: 'hover', payload: { x: number; y: number; z: number } | null): void
  /** 釘選點改變 */
  (e: 'update:pins', pins: { x: number; y: number }[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 200 })

// ---- 資料與模型 ----
const num = (v: unknown) => (v === null || v === undefined || v === '' ? NaN : Number(v))
const points = computed<ContourPoint[]>(() =>
  props.data.map((r) => ({ x: num(r[props.x]), y: num(r[props.y]), z: num(r[props.response]) })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)),
)
const model = computed(() => fitResponseSurface(points.value, props.model))
const xDom = computed<[number, number]>(() => props.xDomain ?? extentOf(points.value.map((p) => p.x)))
const yDom = computed<[number, number]>(() => props.yDomain ?? extentOf(points.value.map((p) => p.y)))
const xName = computed(() => props.xLabel || props.x)
const yName = computed(() => props.yLabel || props.y)

// ---- 版面 ----
// 手機上卡片裡大約只有 285px：最小寬度再大就會超出去
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 有反應值名稱時，上方多留一行寫在色階上面 */
const MY = computed(() => ({ t: props.responseLabel ? 26 : 10, b: 40 }))
/** 左邊、右邊的色階照最長的刻度留 */
const M = computed(() => ({
  ...MY.value,
  l: axisRoom(yTicks.value.map(yTickText.value), 10, { min: 52, beside: 28, max: svgWidth.value * 0.3 }),
  r: axisRoom(legendTicks.value.map(zTickText.value), 10, { min: 74, beside: 36, max: svgWidth.value * 0.3 }),
}))
/** 色階的標題：靠右對齊，太長就截短 */
const legendTitle = computed(() => fitLabel(props.responseLabel, svgWidth.value - M.value.l, 11))
const plotW = computed(() => svgWidth.value - M.value.l - M.value.r)
const plotH = computed(() => svgHeight.value - MY.value.t - MY.value.b)
const legendX = computed(() => M.value.l + plotW.value + 14)
const xScale = computed(() => d3.scaleLinear().domain(xDom.value).range([M.value.l, M.value.l + plotW.value]))
const yScale = computed(() => d3.scaleLinear().domain(yDom.value).range([MY.value.t + plotH.value, MY.value.t]))
const sx = (v: number) => xScale.value(v)
const sy = (v: number) => yScale.value(v)
/** 實驗點很多時換成小點、每 8px 最多一個：看得出哪裡有做實驗，底下的顏色也還看得到 */
const manyPoints = computed(() => (points.value.length > MANY_DOTS ? dotPath(points.value.map((p) => sx(p.x)), points.value.map((p) => sy(p.y)), { r: 8, max: MANY_DOTS }) : ''))
const xTicks = computed(() => xScale.value.ticks(Math.max(2, Math.floor(plotW.value / 70))))
const yTicks = computed(() => yScale.value.ticks(Math.max(2, Math.floor(plotH.value / 50))))

// ---- 格點與等高線 ----
const NX = 72
const NY = 72
const grid = computed(() => {
  const m = model.value
  if (!m) return null
  // 每個格點代表一格的中心：d3.contours 的座標 c 對應 domain0 − 格寬 + c × 格寬。
  // 四周各多算一格（外插）：等高線多邊形沿著格子邊界的那一段就落在繪圖區外面被裁掉，
  // 規格線才不會在圖框上多畫一圈虛線
  const dx = (xDom.value[1] - xDom.value[0]) / NX
  const dy = (yDom.value[1] - yDom.value[0]) / NY
  return predictGrid(m, [xDom.value[0] - dx / 2, xDom.value[1] + dx / 2], [yDom.value[0] - dy / 2, yDom.value[1] + dy / 2], NX + 2, NY + 2)
})
const zDomain = computed<[number, number]>(() => {
  const g = grid.value
  if (!g) return [0, 1]
  return g.max > g.min ? [g.min, g.max] : [g.min - 1, g.max + 1]
})
const thresholds = computed(() => d3.ticks(zDomain.value[0], zDomain.value[1], Math.max(2, props.levels)))
const color = (v: number) => d3.interpolateViridis((v - zDomain.value[0]) / (zDomain.value[1] - zDomain.value[0] || 1))
const gridPath = computed(() => {
  const dx = (xDom.value[1] - xDom.value[0]) / NX
  const dy = (yDom.value[1] - yDom.value[0]) / NY
  const x0 = xDom.value[0] - dx
  const y0 = yDom.value[0] - dy
  const xs = xScale.value
  const ys = yScale.value
  return d3.geoPath(
    d3.geoTransform({
      point(px, py) {
        this.stream.point(xs(x0 + px * dx), ys(y0 + py * dy))
      },
    }),
  )
})
const bands = computed(() => {
  const g = grid.value
  if (!g) return []
  // 最低一層從資料最小值開始，整塊底色都有顏色
  const th = [zDomain.value[0], ...thresholds.value.filter((v) => v > zDomain.value[0])]
  return d3
    .contours()
    .size([g.nx, g.ny])
    .thresholds(th)(g.values)
    .map((c) => ({ value: c.value, d: gridPath.value(c) ?? '' }))
})

// ---- 規格 ----
const specValues = computed(() => [props.spec?.lower, props.spec?.upper].filter((v): v is number => typeof v === 'number' && Number.isFinite(v)))
const inSpec = (z: number) => (props.spec?.lower == null || z >= props.spec.lower) && (props.spec?.upper == null || z <= props.spec.upper)
/** 規格外的區域。🔧 用預測值算，邊緣才會貼著規格線（原本看每一格合不合格，邊緣是鋸齒） */
const outPath = computed(() => {
  const g = grid.value
  if (!g || !specValues.value.length) return ''
  // 大於等於 at 的範圍；低於下限的部分正負號反過來算
  const above = (values: number[], at: number) => gridPath.value(d3.contours().size([g.nx, g.ny]).contour(values, at)) ?? ''
  const { lower, upper } = props.spec!
  const below = Number.isFinite(lower) ? above(g.values.map((v) => -v), -lower!) : ''
  return below + (Number.isFinite(upper) ? above(g.values, upper!) : '')
})
const specLines = computed(() => {
  const g = grid.value
  if (!g) return []
  return d3
    .contours()
    .size([g.nx, g.ny])
    .thresholds(specValues.value)(g.values)
    .map((c) => {
      // 只要邊界線：把多邊形畫成不填色的線
      return gridPath.value(c) ?? ''
    })
    .filter(Boolean)
})
const specShare = computed(() => {
  const g = grid.value
  if (!g || !specValues.value.length) return null
  // 只算繪圖區內的格子（不含四周外插的那一圈）
  let n = 0
  let ok = 0
  for (let j = 1; j <= NY; j++)
    for (let i = 1; i <= NX; i++) {
      n++
      if (inSpec(g.values[j * g.nx + i])) ok++
    }
  return ok / n
})

// ---- 最佳點與駐點 ----
const optimum = computed(() => (model.value ? findOptimum(model.value, xDom.value, yDom.value, props.goal, props.target) : null))
const stationary = computed(() => (model.value ? stationaryPoint(model.value) : { kind: 'none' as const, x: NaN, y: NaN, z: NaN }))
const stationaryInside = computed(
  () =>
    stationary.value.kind !== 'none' &&
    stationary.value.x >= xDom.value[0] &&
    stationary.value.x <= xDom.value[1] &&
    stationary.value.y >= yDom.value[0] &&
    stationary.value.y <= yDom.value[1],
)
const goalText = computed(() => (props.goal === 'target' ? t.value.goals.target(fmt(props.target)) : t.value.goals[props.goal]))
const optimumText = computed(() => (optimum.value ? t.value.optimum(goalText.value, fmtX(optimum.value.x), fmtY(optimum.value.y), fmt(optimum.value.z)) : ''))
const stationaryText = computed(() => {
  const s = stationary.value
  if (s.kind === 'none') return ''
  return t.value.stationaryAt(t.value.stationary[s.kind], fmtX(s.x), fmtY(s.y), fmt(s.z)) + (stationaryInside.value ? '' : t.value.stationaryOutside)
})
const fitText = computed(() => {
  const m = model.value!
  return t.value.fit(t.value.models[m.kind], m.n, d3.format('.3f')(m.r2), Number.isFinite(m.adjR2) ? d3.format('.3f')(m.adjR2) : null)
})
const optLabel = computed(() => {
  const o = optimum.value!
  const x = sx(o.x)
  const y = sy(o.y)
  const right = x < M.value.l + plotW.value - 50
  return { x: right ? x + 10 : x - 10, y: y < M.value.t + 16 ? y + 18 : y - 8, anchor: right ? 'start' : 'end' }
})
function starPath(cx: number, cy: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 3.2 : 8
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`)
  }
  return `M${pts.join('L')}Z`
}

// ---- 色階 ----
const legendScale = computed(() => d3.scaleLinear().domain(zDomain.value).range([MY.value.t + plotH.value, MY.value.t]))
const ly = (v: number) => legendScale.value(Math.min(zDomain.value[1], Math.max(zDomain.value[0], v)))
const legendTicks = computed(() => legendScale.value.ticks(5))
const gradientStops = computed(() => Array.from({ length: 11 }, (_, i) => ({ offset: `${i * 10}%`, color: d3.interpolateViridis(i / 10) })))

// ---- 格式 ----
const spanOf = ([lo, hi]: [number, number]) => hi - lo
const fmt = (v: number) => (props.valueFormat && Number.isFinite(v) ? props.valueFormat(v) : numberText(v, 4, spanOf(zDomain.value)))
const fmtX = (v: number) => numberText(v, 4, spanOf(xDom.value))
const fmtY = (v: number) => numberText(v, 4, spanOf(yDom.value))
const xTickText = computed(() => ticksFormat(xTicks.value))
const yTickText = computed(() => ticksFormat(yTicks.value))
const zTickText = computed(() => ticksFormat(legendTicks.value, props.valueFormat))
const pct = (r: number) => d3.format('.0%')(r)

// ---- 游標 ----
const cursor = ref<{ x: number; y: number } | null>(null)
const cursorZ = computed(() => (cursor.value && model.value ? model.value.predict(cursor.value.x, cursor.value.y) : null))
const cursorAnnounce = computed(() => (cursor.value && cursorZ.value !== null ? t.value.cursor(xName.value, fmtX(cursor.value.x), yName.value, fmtY(cursor.value.y), fmt(cursorZ.value), props.responseLabel) : ''))
function setCursor(c: { x: number; y: number } | null) {
  cursor.value = c
  emit('hover', c && model.value ? { ...c, z: model.value.predict(c.x, c.y) } : null)
}
function pointFromEvent(e: MouseEvent) {
  const rect = (e.currentTarget as SVGRectElement).getBoundingClientRect()
  const fx = rect.width ? (e.clientX - rect.left) / rect.width : 0
  const fy = rect.height ? (e.clientY - rect.top) / rect.height : 0
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  return { x: xDom.value[0] + clamp(fx) * (xDom.value[1] - xDom.value[0]), y: yDom.value[1] - clamp(fy) * (yDom.value[1] - yDom.value[0]) }
}
function onPointer(e: MouseEvent) {
  setCursor(pointFromEvent(e))
}
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: () => {
    if (cursor.value) setCursor(null)
  },
  follow: onPointer,
  marks: '[data-plot-area]',
  data: () => props.data,
})
function onPlotClick(e: MouseEvent) {
  addPin(pointFromEvent(e))
}
function onKey(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }
  // 🔧 Esc 分層：先收游標，再清除釘選點
  if (e.key === 'Escape') {
    if (cursor.value) setCursor(null)
    else if (pinsLocal.value.length) clearPins()
    else return
    e.preventDefault()
    return
  }
  if (e.key === 'Enter' && cursor.value) {
    e.preventDefault()
    return addPin(cursor.value)
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && pinsLocal.value.length) {
    e.preventDefault()
    return removePin(pinsLocal.value.length - 1)
  }
  if (e.key === 'Home' && optimum.value) {
    e.preventDefault()
    return setCursor({ x: optimum.value.x, y: optimum.value.y })
  }
  const d = dirs[e.key]
  if (!d) return
  e.preventDefault()
  const stepX = (xDom.value[1] - xDom.value[0]) / (e.shiftKey ? 5 : 20)
  const stepY = (yDom.value[1] - yDom.value[0]) / (e.shiftKey ? 5 : 20)
  const cur = cursor.value ?? { x: (xDom.value[0] + xDom.value[1]) / 2, y: (yDom.value[0] + yDom.value[1]) / 2 }
  const clampTo = (v: number, dom: [number, number]) => Math.min(dom[1], Math.max(dom[0], v))
  setCursor(cursor.value ? { x: clampTo(cur.x + d[0] * stepX, xDom.value), y: clampTo(cur.y + d[1] * stepY, yDom.value) } : cur)
}
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const c = cursor.value!
  return tooltipPlacement(sx(c.x), sy(c.y), svgWidth.value, svgHeight.value)
})

// ---- 釘選點 ----
const pinsLocal = ref<{ x: number; y: number }[]>(props.pins ? props.pins.map((p) => ({ ...p })) : [])
watch(
  () => props.pins,
  (p) => (pinsLocal.value = p ? p.map((q) => ({ ...q })) : []),
)
const pinAnnounce = ref('')
const pinRows = computed(() => (model.value ? evaluateContourPins(model.value, pinsLocal.value, props.spec) : []))
const pinName = (i: number) => String.fromCharCode(65 + i)
const signed = (d: number) => (Number.isFinite(d) ? `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d))}` : '—')
function setPins(next: { x: number; y: number }[], msg: string) {
  pinsLocal.value = next
  pinAnnounce.value = msg
  emit('update:pins', next.map((p) => ({ ...p })))
}
function addPin(p: { x: number; y: number }) {
  if (!props.pinnable || !model.value) return
  const next = [...pinsLocal.value, { x: p.x, y: p.y }].slice(-Math.max(1, props.maxPins))
  setPins(next, t.value.pinned(pinName(next.length - 1), fmt(model.value.predict(p.x, p.y))))
}
function removePin(i: number) {
  setPins(
    pinsLocal.value.filter((_, j) => j !== i),
    pinsLocal.value.length > 1 ? '' : t.value.pinsCleared,
  )
}
function clearPins() {
  setPins([], t.value.pinsCleared)
}

defineExpose({
  /** 釘選一個比較點 */
  pin: (x: number, y: number) => addPin({ x, y }),
  /** 各釘選點的預測值 */
  pins: () => pinRows.value,
  /** 清除釘選點 */
  clearPins,
  /** 原始單位的預測值（沒有模型時為 NaN） */
  predict: (x: number, y: number) => (model.value ? model.value.predict(x, y) : NaN),
  /** 擬合結果 */
  model: () => model.value,
  /** 範圍內的最佳點 */
  optimum: () => optimum.value,
  /** 駐點 */
  stationary: () => stationary.value,
})
</script>

<style scoped>
.ct-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .ct-link:hover {
    text-decoration: underline;
  }
}
.ct-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
