<template>
  <div class="scatter-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <!-- 容器沒有固定高度時高度就是 height（圖是絕對定位，不會把它撐高）。
         🔧 沒開 autoResize 時原本寫 height：在直排的 flex 裡，flex-1 會讓它不算數，高度變成 0，圖蓋到下面的內容 -->
    <div ref="containerRef" class="relative min-h-0 flex-1" :style="{ flexBasis: `${props.height}px` }">
      <p v-if="!finite.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">
        {{ props.emptyText ?? i18n.scatter.empty }}
      </p>
      <template v-else>
        <!-- 底層：格線、軸、信賴帶 -->
        <svg
          :width="effectiveWidth"
          :height="effectiveHeight"
          class="sc-svg absolute left-0 top-0 block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="onBlur"
        >
          <g :transform="`translate(${M.left},${M.top})`">
            <g :style="{ stroke: chartTheme.grid }">
              <line v-for="t in xTicks" :key="`gx${t}`" :x1="xScale(t)" :x2="xScale(t)" y1="0" :y2="plotH" />
              <line v-for="t in yTicks" :key="`gy${t}`" x1="0" :x2="plotW" :y1="yScale(t)" :y2="yScale(t)" />
            </g>
            <g font-size="11" :style="{ fill: chartTheme.textMuted }">
              <text v-for="t in xTicks" :key="`tx${t}`" :x="tickX(xScale(t), xTickFormat(t), 11, plotW + M.right, -M.left)" :y="plotH + 16" text-anchor="middle">{{ xTickFormat(t) }}</text>
              <text v-for="t in yTicks" :key="`ty${t}`" x="-8" :y="yScale(t)" text-anchor="end" dy="0.32em">{{ yTickFormat(t) }}</text>
            </g>
            <line x1="0" :x2="plotW" :y1="plotH" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
            <line x1="0" x2="0" y1="0" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
            <text v-if="xAxisTitle" :x="plotW / 2" :y="plotH + 36" text-anchor="middle" font-size="12" :style="{ fill: chartTheme.text }">{{ xAxisTitle }}</text>
            <text v-if="yAxisTitle" :transform="`translate(${-M.left + 14},${plotH / 2}) rotate(-90)`" text-anchor="middle" font-size="12" :style="{ fill: chartTheme.text }">
              {{ yAxisTitle }}
            </text>
            <g :clip-path="`url(#${uid}-clip)`">
              <path v-for="f in fits" v-show="props.showBand && f.band" :key="`b${f.key}`" :d="f.band ?? ''" :style="{ fill: f.color, fillOpacity: 0.14 }" />
            </g>
          </g>
        </svg>

        <!-- 大量點：Canvas -->
        <canvas
          v-if="useCanvas"
          ref="canvasRef"
          class="pointer-events-none absolute"
          :style="{ left: `${M.left}px`, top: `${M.top}px`, width: `${plotW}px`, height: `${plotH}px` }"
          aria-hidden="true"
        ></canvas>

        <!-- 上層：點（少量時）、迴歸線、選取、滑過、框選 -->
        <svg
          :width="effectiveWidth"
          :height="effectiveHeight"
          class="absolute left-0 top-0 block touch-pan-y touch-pinch-zoom"
          aria-hidden="true"
        >
          <defs>
            <clipPath :id="`${uid}-clip`"><rect x="0" y="0" :width="plotW" :height="plotH" /></clipPath>
          </defs>
          <g :transform="`translate(${M.left},${M.top})`">
            <g v-if="!useCanvas" :clip-path="`url(#${uid}-clip)`">
              <circle
                v-for="i in visible"
                :key="i"
                :cx="px[i]"
                :cy="py[i]"
                :r="props.pointRadius"
                :style="{ fill: colorOfIndex(i), fillOpacity: dimPoint(i) ? 0.15 : 0.75, stroke: chartTheme.surface }"
                :data-point="i"
                stroke-width="0.75"
              />
            </g>
            <g :clip-path="`url(#${uid}-clip)`">
              <line
                v-for="f in fits"
                :key="`l${f.key}`"
                :x1="xScale(f.x0)"
                :y1="yScale(f.y0)"
                :x2="xScale(f.x1)"
                :y2="yScale(f.y1)"
                :style="{ stroke: f.color }"
                stroke-width="2"
                :stroke-dasharray="f.key === ALL ? '6 4' : undefined"
              />
            </g>
            <!-- 選取的點（Canvas 模式時另外畫外框） -->
            <g v-if="useCanvas && selection.length <= 2000">
              <circle v-for="i in selection" :key="`s${i}`" :cx="px[i]" :cy="py[i]" :r="dotR + 1.5" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1" />
            </g>
            <!-- 十字線：從滑過的點畫到兩軸，軸上標出數值 -->
            <g v-if="hoverIndex >= 0 && props.showCrosshair && !keyArea" pointer-events="none" data-crosshair>
              <line :x1="px[hoverIndex]" :x2="px[hoverIndex]" :y1="py[hoverIndex]" :y2="plotH" stroke-dasharray="3 3" :style="{ stroke: chartTheme.textMuted }" />
              <line x1="0" :x2="px[hoverIndex]" :y1="py[hoverIndex]" :y2="py[hoverIndex]" stroke-dasharray="3 3" :style="{ stroke: chartTheme.textMuted }" />
              <g :transform="`translate(${px[hoverIndex]},${plotH + 2})`" data-crosshair-x>
                <rect :x="-crossW(crossX) / 2" y="0" :width="crossW(crossX)" height="16" rx="3" :style="{ fill: chartTheme.text }" />
                <text x="0" y="8" dy="0.35em" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.surface }">{{ crossX }}</text>
              </g>
              <g :transform="`translate(-2,${py[hoverIndex]})`" data-crosshair-y>
                <rect :x="-crossW(crossY)" y="-8" :width="crossW(crossY)" height="16" rx="3" :style="{ fill: chartTheme.text }" />
                <text :x="-crossW(crossY) / 2" y="0" dy="0.35em" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.surface }">{{ crossY }}</text>
              </g>
            </g>
            <circle v-if="hoverIndex >= 0" :cx="px[hoverIndex]" :cy="py[hoverIndex]" :r="props.pointRadius + 3" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.5" data-hover-ring />
            <rect
              v-if="boxView"
              :x="boxView.x[0]"
              :y="boxView.y[0]"
              :width="boxView.x[1] - boxView.x[0]"
              :height="boxView.y[1] - boxView.y[0]"
              :style="{ fill: chartTheme.accent, fillOpacity: 0.12, stroke: chartTheme.accent }"
              stroke-dasharray="4 3"
              data-box
            />
            <rect
              x="0"
              y="0"
              :width="plotW"
              :height="plotH"
              fill="transparent"
              data-overlay
              :class="props.brushable ? 'cursor-crosshair' : 'cursor-default'"
              @pointerdown="onPointerdown"
              @pointermove="onTouchMove"
              @mousemove="onMove"
              @mouseleave="hoverIndex = -1"
              @click="onClick"
            />
          </g>
        </svg>
        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
          <div
            v-if="tip && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
            :style="tip.style"
            role="tooltip"
            data-tooltip
            data-export-ignore
          >
            <div v-for="(line, i) in tip.lines" :key="i" :class="i === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
          </div>
        </slot>
        <p class="sr-only" aria-live="polite">{{ liveText }}</p>
      </template>
    </div>
    <p v-if="selection.length" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ selectionText }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="clearSelection()"
      >{{ i18n.scatter.clearSelection }}</button>
    </p>

    <!-- 圖例（分類：點了顯示 / 隱藏）與迴歸式 -->
    <div v-if="finite.length && (showCategoryLegend || fits.length)" class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs">
      <div v-if="showCategoryLegend" class="flex flex-wrap justify-center gap-1.5 pointer-coarse:gap-y-2" role="group" :aria-label="i18n.scatter.legend">
        <button
          v-for="c in categories"
          :key="c"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-full border border-stroke-default px-2.5 py-0.5 transition-colors hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :class="hidden.has(c) ? 'text-content-tertiary line-through' : 'text-content-primary'"
          :aria-pressed="!hidden.has(c)"
          :data-legend-item="c"
          @click="toggle(c)"
          @mouseenter="legendFocus = c"
          @mouseleave="legendFocus = null"
          @focus="legendFocus = c"
          @blur="legendFocus = null"
        >
          <span class="h-2.5 w-2.5 rounded-full" :style="{ background: colorOf(c) }" aria-hidden="true"></span>{{ c }}
        </button>
      </div>
      <ul v-if="fits.length" class="flex flex-wrap justify-center gap-x-3 gap-y-1 text-content-secondary">
        <li v-for="f in fits" :key="f.key" class="inline-flex items-center gap-1.5">
          <svg width="18" height="6" aria-hidden="true"><line x1="0" y1="3" x2="18" y2="3" :style="{ stroke: f.color }" stroke-width="2" :stroke-dasharray="f.key === ALL ? '6 4' : undefined" /></svg>
          <span>{{ i18n.scatter.fitText(f.key === ALL ? null : f.key, equation(f.reg), f.reg.r2.toFixed(3), f.reg.n) }}</span>
        </li>
      </ul>
    </div>

    <!-- 給螢幕閱讀器：各迴歸的統計 -->
    <ChartHiddenTable v-if="fits.length">
      <table>
        <caption>{{ i18n.scatter.statsCaption(props.title || i18n.scatter.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.scatter.group }}</th>
            <th scope="col">n</th>
            <th scope="col">{{ i18n.scatter.equation }}</th>
            <th scope="col">R²</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in fits" :key="f.key">
            <th scope="row">{{ f.key === ALL ? i18n.scatter.all : f.key }}</th>
            <td>{{ f.reg.n }}</td>
            <td>{{ equation(f.reg) }}</td>
            <td>{{ f.reg.r2.toFixed(3) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useItemMoves } from './composables/useFollowItem'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePointerDrag } from './composables/usePointerDrag'
import { useHoverKey } from './composables/usePresent'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { boxAround, boxStep, isArrow, mouseMoved, stretchBox, type KeyBox, type KeyRun } from './utils/keyBox'
import { nearestPointIndex, resolveCanvasColor } from './utils/largeData'
import { DRAWN_DOTS, dotBatches, dotRadius } from './utils/thin'
import { bandPoints, formatEquation, indicesInRect, linearRegression, predict, type Regression, type ScatterPoint } from './utils/scatter'
import { axisRoom, tickX } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import { numberText } from './utils/numberText'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * ScatterChart —— 散佈圖與迴歸
 *
 * 用途：看兩個變數的關係 —— 爐溫與空焊率、錫膏厚度與良率、機台速度與拋料率。
 *   - 分類（category）用不同顏色，圖例可顯示 / 隱藏
 *   - 直線迴歸：regression='all' 全部一條（虛線）、'category' 每個分類一條；顯示迴歸式、R²、n
 *   - 平均反應的 95% 信賴帶（showBand）：點越少、越靠兩端越寬
 *   - 框選（brushable）：拖曳框出一群點 → select 事件；沒選到的變淡；點一下空白處取消
 *     （觸控時上下滑動仍是捲動頁面，左右拖曳才框選）
 *   - 點多於 canvasThreshold 時改畫在 Canvas（10 萬點也順），滑過仍可看單點
 *   - 滑過的點畫十字線、兩軸標出數值（showCrosshair）；tooltip 可用插槽自訂
 *   - 鍵盤：Tab 進圖後方向鍵移到那個方向最近的點、Home / End 最左 / 最右、Enter 等同點擊、Esc 取消；目前的點會念出。
 *     Shift + 方向鍵從目前的點往那個方向框選，馬上往回按就縮回來
 *   - 滑過圖例只亮那一類；點圖例顯示 / 隱藏（v-model:hidden-categories）
 *   - 隱藏的統計表給螢幕閱讀器（各組的 n、迴歸式、R²）
 */

interface ScatterChartProps {
  data: ScatterPoint[]
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  xLabel?: string
  yLabel?: string
  xUnit?: string
  yUnit?: string
  /** 軸範圍；不給時依資料（留一點邊再取整） */
  xDomain?: [number, number] | null
  yDomain?: [number, number] | null
  /** 分類顏色；不給時依出現順序用圖表色 */
  categoryColors?: Record<string, string>
  /** 迴歸線：none 不畫、all 全部一條、category 每個分類一條 */
  regression?: 'none' | 'all' | 'category'
  /** 迴歸的 95% 信賴帶 */
  showBand?: boolean
  /** 拖曳框選 */
  brushable?: boolean
  pointRadius?: number
  /** 點數超過這個值時改用 Canvas */
  canvasThreshold?: number
  showLegend?: boolean
  valueFormat?: ((value: number, axis: 'x' | 'y') => string) | null
  /** 隱藏的分類（v-model:hidden-categories） */
  hiddenCategories?: string[]
  /** 滑過的點畫十字線、軸上標數值 */
  showCrosshair?: boolean
  /** 內建 tooltip（關掉時仍可用 tooltip slot） */
  enableTooltip?: boolean
  emptyText?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<ScatterChartProps>(), {
  width: 640,
  height: 400,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  xLabel: '',
  yLabel: '',
  xUnit: '',
  yUnit: '',
  xDomain: null,
  yDomain: null,
  categoryColors: undefined,
  regression: 'all',
  showBand: true,
  brushable: true,
  pointRadius: 3.5,
  canvasThreshold: 3000,
  showLegend: true,
  valueFormat: null,
  hiddenCategories: () => [],
  showCrosshair: true,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  /** 框選完成（取消時為空陣列） */
  (e: 'select', points: ScatterPoint[]): void
  (e: 'point-click', point: ScatterPoint): void
  /** 滑過或鍵盤移到的點；離開時為 null */
  (e: 'point-hover', point: ScatterPoint | null): void
  /** 圖例切換後目前顯示的分類 */
  (e: 'visibility-change', visible: string[]): void
  (e: 'update:hiddenCategories', hidden: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const uid = useId()
const ALL = '\u0000all'
const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))

// ---- 版面 ----
const xAxisTitle = computed(() => i18n.value.scatter.axisTitle(props.xLabel, props.xUnit))
const yAxisTitle = computed(() => i18n.value.scatter.axisTitle(props.yLabel, props.yUnit))
const MY = computed(() => ({ top: 12, bottom: xAxisTitle.value ? 46 : 28 }))
/** 左邊照最長的刻度留 */
const M = computed(() => ({
  ...MY.value,
  right: 16,
  left: axisRoom(yTicks.value.map(yTickFormat), 11, { min: yAxisTitle.value ? 64 : 48, beside: yAxisTitle.value ? 32 : 12, max: effectiveWidth.value * 0.35 }),
}))
const plotW = computed(() => Math.max(10, effectiveWidth.value - M.value.left - M.value.right))
const plotH = computed(() => Math.max(10, effectiveHeight.value - MY.value.top - MY.value.bottom))

// ---- 資料 ----
/**
 * ✅ 座標與分類先抄出來，後面都用這一份：資料放在 ref 裡時，每讀一個欄位都要經過響應式代理，
 * 刻度、位置、迴歸、上色各讀一遍就慢了好幾倍。每個欄位都有讀到，直接改某一筆照樣會重畫
 */
const cols = computed(() => {
  const { data } = props
  const n = data.length
  const [x, y] = [new Float64Array(n), new Float64Array(n)]
  const category = new Array<string | undefined>(n)
  for (let i = 0; i < n; i++) {
    const d = data[i]
    x[i] = typeof d.x === 'number' ? d.x : NaN
    y[i] = typeof d.y === 'number' ? d.y : NaN
    category[i] = d.category
  }
  return { n, x, y, category }
})
const finite = computed(() => {
  const { n, x, y } = cols.value
  const out: number[] = []
  for (let i = 0; i < n; i++) if (Number.isFinite(x[i]) && Number.isFinite(y[i])) out.push(i)
  return out
})
const categories = computed(() => {
  const { category } = cols.value
  const seen = new Set<string>()
  for (const i of finite.value) {
    const c = category[i]
    if (c !== undefined) seen.add(c)
  }
  return [...seen]
})
const showCategoryLegend = computed(() => props.showLegend && categories.value.length > 0)
const colorOf = (c: string | undefined) => {
  if (c === undefined) return chartPalette.categorical[0]
  if (props.categoryColors?.[c]) return props.categoryColors[c]
  const i = categories.value.indexOf(c)
  return i >= 0 && i < chartPalette.categorical.length ? chartPalette.categorical[i] : chartPalette.other
}
const colorOfIndex = (i: number) => colorOf(cols.value.category[i])

const hidden = ref(new Set<string>(props.hiddenCategories))
watch(
  () => props.hiddenCategories,
  (v) => (hidden.value = new Set(v)),
)
function toggle(c: string): void {
  const next = new Set(hidden.value)
  if (next.has(c)) next.delete(c)
  else next.add(c)
  hidden.value = next
  emit('visibility-change', categories.value.filter((x) => !next.has(x)))
  emit('update:hiddenCategories', [...next])
}
/** 滑過或聚焦圖例時突顯的分類 */
const legendFocus = useHoverKey(() => categories.value)
const visible = computed(() => {
  const { category } = cols.value
  const off = hidden.value
  if (!off.size) return finite.value
  return finite.value.filter((i) => {
    const c = category[i]
    return c === undefined || !off.has(c)
  })
})
const useCanvas = computed(() => visible.value.length > props.canvasThreshold)
const dotR = computed(() => (useCanvas.value ? dotRadius(visible.value.length, props.pointRadius) : props.pointRadius))

// ---- 刻度 ----
function domainOf(axis: 'x' | 'y', given: [number, number] | null): [number, number] {
  if (given) return given
  const col = cols.value[axis]
  const vals = finite.value.map((i) => col[i])
  const [lo, hi] = d3.extent(vals) as [number, number]
  if (lo === undefined) return [0, 1]
  const pad = hi === lo ? Math.abs(lo) * 0.1 || 1 : (hi - lo) * 0.05
  return [lo - pad, hi + pad]
}
const xScale = computed(() => {
  const s = d3.scaleLinear().domain(domainOf('x', props.xDomain)).range([0, plotW.value])
  return props.xDomain ? s : s.nice()
})
const yScale = computed(() => {
  const s = d3.scaleLinear().domain(domainOf('y', props.yDomain)).range([plotH.value, 0])
  return props.yDomain ? s : s.nice()
})
const xTicks = computed(() => xScale.value.ticks(Math.max(2, Math.floor(plotW.value / 80))))
const yTicks = computed(() => yScale.value.ticks(Math.max(2, Math.floor(plotH.value / 50))))
const xTickFormat = (v: number) => (props.valueFormat ? props.valueFormat(v, 'x') : xScale.value.tickFormat(xTicks.value.length)(v))
const yTickFormat = (v: number) => (props.valueFormat ? props.valueFormat(v, 'y') : yScale.value.tickFormat(yTicks.value.length)(v))

/** 每一點的像素座標（索引同 data） */
const px = computed(() => {
  const { n, x } = cols.value
  const out = new Float64Array(n).fill(NaN)
  const s = xScale.value
  for (const i of finite.value) out[i] = s(x[i])
  return out
})
const py = computed(() => {
  const { n, y } = cols.value
  const out = new Float64Array(n).fill(NaN)
  const s = yScale.value
  for (const i of finite.value) out[i] = s(y[i])
  return out
})

// ---- 迴歸 ----
interface Fit {
  key: string
  color: string
  reg: Regression
  x0: number
  y0: number
  x1: number
  y1: number
  band: string | null
}
const fits = computed<Fit[]>(() => {
  if (props.regression === 'none') return []
  const { x, y, category } = cols.value
  const groups: Array<{ key: string; color: string; idx: number[] }> =
    props.regression === 'all' || !categories.value.length
      ? [{ key: ALL, color: chartTheme.text, idx: visible.value }]
      : categories.value.filter((c) => !hidden.value.has(c)).map((c) => ({ key: c, color: colorOf(c), idx: visible.value.filter((i) => category[i] === c) }))
  const out: Fit[] = []
  for (const g of groups) {
    const reg = linearRegression(g.idx.map((i) => ({ x: x[i], y: y[i] })))
    if (!reg) continue
    const pts = bandPoints(reg, reg.xMin, reg.xMax, 48)
    const area = d3
      .area<{ x: number; lo: number; hi: number }>()
      .x((d) => xScale.value(d.x))
      .y0((d) => yScale.value(d.lo))
      .y1((d) => yScale.value(d.hi))
    out.push({ key: g.key, color: g.color, reg, x0: reg.xMin, y0: predict(reg, reg.xMin), x1: reg.xMax, y1: predict(reg, reg.xMax), band: reg.n > 2 ? area(pts) : null })
  }
  return out
})
const numFmt = (n: number) => numberText(n, 4)
const equation = (reg: Regression) => formatEquation(reg, numFmt)

// ---- 選取 ----
/** 選取的是第幾筆；資料一時清空時還記著 */
const heldSelection = shallowRef<number[]>([])
const selection = computed({
  get: () => (props.data.length ? heldSelection.value : []),
  set: (v) => (heldSelection.value = v),
})
const selectedSet = computed(() => new Set(selection.value))
const dimPoint = (i: number) =>
  (selection.value.length > 0 && !selectedSet.value.has(i)) || (legendFocus.value !== null && cols.value.category[i] !== legendFocus.value)
function clearSelection(): void {
  endKeyBox()
  if (selection.value.length) select([])
}
/** 認得出同一點的東西 */
const samePoint = { items: () => props.data, id: (d: ScatterPoint) => d.id ?? d.label, mark: rowMark }
// 🔧 原本資料一更新就清掉選取；跟著同樣的那些點，有的不在了才再通知一次
useItemMoves({
  ...samePoint,
  current: () => heldSelection.value,
  moved: (move) => {
    const was = heldSelection.value
    const rows = move(was).filter((i) => i !== null)
    if (rows.length === was.length) selection.value = rows
    else select(rows)
  },
})
const selectionText = computed(() => {
  const pts = selection.value.map((i) => props.data[i])
  const mean = (k: 'x' | 'y') => d3.mean(pts, (p) => p[k]) ?? 0
  return i18n.value.scatter.selected(pts.length, fmtValue(mean('x'), 'x', 4), fmtValue(mean('y'), 'y', 4))
})

// ---- 滑過、框選、點擊 ----
const hoverIndex = ref(-1)
const brush = ref<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
const local = (e: MouseEvent) => {
  const r = (e.currentTarget as Element).getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}
function hitTest(x: number, y: number): number {
  const vis = visible.value
  const vx = new Float64Array(vis.length)
  const vy = new Float64Array(vis.length)
  vis.forEach((i, k) => ((vx[k] = px.value[i]), (vy[k] = py.value[i])))
  const k = nearestPointIndex(vx, vy, x, y, Math.max(8, props.pointRadius + 4))
  return k < 0 ? -1 : vis[k]
}
function onMove(e: MouseEvent): void {
  if (brush.value || (keyArea.value && !mouseMoved(e))) return
  endKeyBox()
  const p = local(e)
  hoverIndex.value = hitTest(p.x, p.y)
}
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: () => {
    hoverIndex.value = -1
    legendFocus.value = null
  },
  // 可以框選時，左右滑就是框選
  follow: (e) => {
    if (!props.brushable) onMove(e)
  },
  marks: '[data-overlay]',
  data: () => props.data,
})
const { onPointerdown, consumeClick } = usePointerDrag<{ x: number; y: number; left: number; top: number }>({
  threshold: 5,
  start: (e) => {
    if (!props.brushable) return null
    endKeyBox()
    const p = local(e)
    return { ...p, left: e.clientX - p.x, top: e.clientY - p.y }
  },
  move: (e, { x, y, left, top }) => {
    hoverIndex.value = -1
    brush.value = { x0: x, y0: y, x1: Math.min(plotW.value, Math.max(0, e.clientX - left)), y1: Math.min(plotH.value, Math.max(0, e.clientY - top)) }
  },
  end: () => {
    const b = boxView.value
    brush.value = null
    if (b) select(inBox(b))
  },
  cancel: () => (brush.value = null),
})
function inBox({ x, y }: KeyBox): number[] {
  const vis = visible.value
  const vx = vis.map((i) => px.value[i])
  const vy = vis.map((i) => py.value[i])
  return indicesInRect(vx, vy, x[0], y[0], x[1], y[1]).map((k) => vis[k])
}
function select(rows: number[]): void {
  selection.value = rows
  liveText.value = rows.length ? selectionText.value : ''
  emit('select', rows.map((i) => props.data[i]))
}
function onClick(e: MouseEvent): void {
  if (consumeClick()) return
  const p = local(e)
  const hit = hitTest(p.x, p.y)
  if (hit >= 0) emit('point-click', props.data[hit])
  else clearSelection()
}

// ---- 鍵盤：方向鍵移到那個方向最近的點 ----
const liveText = ref('')
/**
 * 從 cur 往某個方向找最近的點：主方向的距離 + 2 倍的側向距離（偏離方向的點比較不優先）
 * 同一個位置的點依索引前後排，才不會卡住
 */
function stepFrom(cur: number, key: string): number {
  const vis = visible.value
  if (!vis.length) return -1
  if (cur < 0 || !vis.includes(cur)) {
    // 從最左邊（同 x 時最上面）的點開始
    return vis.reduce((best, i) => (px.value[i] < px.value[best] || (px.value[i] === px.value[best] && py.value[i] < py.value[best]) ? i : best), vis[0])
  }
  const x0 = px.value[cur]
  const y0 = py.value[cur]
  let best = -1
  let bestScore = Infinity
  for (const j of vis) {
    if (j === cur) continue
    const dx = px.value[j] - x0
    const dy = py.value[j] - y0
    let main: number
    let side: number
    if (key === 'ArrowRight') [main, side] = [dx, dy]
    else if (key === 'ArrowLeft') [main, side] = [-dx, dy]
    else if (key === 'ArrowDown') [main, side] = [dy, dx]
    else [main, side] = [-dy, dx]
    if (main < 0 || (main === 0 && (side !== 0 || (key === 'ArrowRight' || key === 'ArrowDown' ? j < cur : j > cur)))) continue
    const score = main + 2 * Math.abs(side)
    if (score < bestScore) [best, bestScore] = [j, score]
  }
  return best < 0 ? cur : best
}
function pointSpeech(i: number): string {
  const d = props.data[i]
  const s = i18n.value.scatter
  const head = [d.label, d.category].filter(Boolean).join(' · ') || s.point
  return [head, s.tipLine(props.xLabel || 'X', fmtValue(d.x, 'x')), s.tipLine(props.yLabel || 'Y', fmtValue(d.y, 'y'))].join(s.listSep)
}

// ---- 鍵盤框選 ----
/** 用鍵盤框的範圍（資料座標）；按了別的鍵、離開、滑鼠移過來就收起，選到的點留著 */
const keyArea = shallowRef<KeyBox | null>(null)
let keyRun: KeyRun | null = null
function endKeyBox(): void {
  keyArea.value = null
  keyRun = null
}
/** 畫出來的框（像素）：拖曳中的，或用鍵盤框的 */
const boxView = computed<KeyBox | null>(() => {
  const b = brush.value
  if (b) return { x: [Math.min(b.x0, b.x1), Math.max(b.x0, b.x1)], y: [Math.min(b.y0, b.y1), Math.max(b.y0, b.y1)] }
  const a = keyArea.value
  return a && { x: [xScale.value(a.x[0]), xScale.value(a.x[1])], y: [yScale.value(a.y[0]), yScale.value(a.y[1])] }
})
function extendBox(key: string): void {
  const now = boxView.value
  const size = { x: plotW.value, y: plotH.value }
  // 剛開始的框：剛好圍住目前的點
  const from = now ?? boxAround(px.value[hoverIndex.value], py.value[hoverIndex.value], dotR.value + 2, size)
  const next = stretchBox(from, keyRun, key, size, boxStep(size.x, size.y))
  keyRun = next.run
  const { x, y } = next.box
  keyArea.value = { x: [xScale.value.invert(x[0]), xScale.value.invert(x[1])], y: [yScale.value.invert(y[0]), yScale.value.invert(y[1])] }
  const rows = inBox(next.box)
  // 一步只會變多或變少：點數一樣就是同一批，不用再通知
  if (!now || rows.length !== selection.value.length) select(rows)
}

function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e) || e.key === 'Shift') return
  const vis = visible.value
  if (!vis.length) return
  if (e.shiftKey && isArrow(e.key) && props.brushable && (keyArea.value || hoverIndex.value >= 0)) {
    e.preventDefault()
    extendBox(e.key)
    return
  }
  if (keyArea.value) {
    endKeyBox()
    // 框好了：Enter 確定、Esc 取消，都還停在原來的點
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      e.preventDefault()
      if (e.key === 'Escape') {
        clearSelection()
        if (hoverIndex.value >= 0) liveText.value = pointSpeech(hoverIndex.value)
      }
      return
    }
  }
  let next = hoverIndex.value
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowDown') next = stepFrom(next, e.key)
  else if (e.key === 'Home' || e.key === 'End') {
    const byX = [...vis].sort((a, b) => px.value[a] - px.value[b] || a - b)
    next = e.key === 'Home' ? byX[0] : byX[byX.length - 1]
  } else if ((e.key === 'Enter' || e.key === ' ') && hoverIndex.value >= 0) {
    e.preventDefault()
    emit('point-click', props.data[hoverIndex.value])
    return
  } else if (e.key === 'Escape') {
    if (hoverIndex.value < 0 && !selection.value.length) return
    e.preventDefault()
    hoverIndex.value = -1
    clearSelection()
    return
  } else return
  e.preventDefault()
  hoverIndex.value = next
  if (next >= 0) liveText.value = pointSpeech(next)
}
function onBlur(): void {
  hoverIndex.value = -1
  endKeyBox()
}
watch(hoverIndex, (i) => emit('point-hover', i >= 0 && props.data[i] ? props.data[i] : null))
// 資料更新後跟著同一點
useItemMoves({
  ...samePoint,
  current: () => (hoverIndex.value < 0 ? [] : [hoverIndex.value]),
  moved: (move) => (hoverIndex.value = move([hoverIndex.value])[0] ?? -1),
})
// 🔧 點被隱藏時，滑過的點可能不在了
watch(
  visible,
  (v) => {
    if (hoverIndex.value >= 0 && !v.includes(hoverIndex.value)) hoverIndex.value = -1
  },
  { flush: 'post' }
)

/** 數值文字；digits 是有效位數（平均值用 4 位就夠） */
const fmtValue = (v: number, axis: 'x' | 'y', digits = 6) => {
  const [lo, hi] = (axis === 'x' ? xScale : yScale).value.domain()
  const s = props.valueFormat ? props.valueFormat(v, axis) : numberText(v, digits, Math.abs(hi - lo))
  const u = axis === 'x' ? props.xUnit : props.yUnit
  return u ? `${s} ${u}` : s
}
/** tooltip slot 的內容；用鍵盤框選時收起，才不會擋住正在框的地方 */
const tooltipData = computed(() => (hoverIndex.value >= 0 && !keyArea.value && props.data[hoverIndex.value] ? { point: props.data[hoverIndex.value], index: hoverIndex.value } : null))
/** 十字線的軸上數值 */
const crossX = computed(() => (hoverIndex.value >= 0 && props.data[hoverIndex.value] ? fmtValue(props.data[hoverIndex.value].x, 'x') : ''))
const crossY = computed(() => (hoverIndex.value >= 0 && props.data[hoverIndex.value] ? fmtValue(props.data[hoverIndex.value].y, 'y') : ''))
const crossW = (s: string) => estimateTextWidth(s, 10) + 8
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  if (!tooltipData.value) return null
  const { index: i, point: d } = tooltipData.value
  const head = [d.label, d.category].filter(Boolean).join(' · ') || i18n.value.scatter.point
  return {
    lines: [head, i18n.value.scatter.tipLine(props.xLabel || 'X', fmtValue(d.x, 'x')), i18n.value.scatter.tipLine(props.yLabel || 'Y', fmtValue(d.y, 'y'))],
    style: tooltipPlacement(px.value[i] + M.value.left, py.value[i] + M.value.top, effectiveWidth.value, effectiveHeight.value),
  }
})

// ---- Canvas ----
let themeObserver: MutationObserver | null = null
const themeTick = ref(0)
function draw(): void {
  const canvas = canvasRef.value
  if (!useCanvas.value || !canvas) return
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const w = plotW.value
  const h = plotH.value
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const host = containerRef.value
  const cache = new Map<string, string>()
  const resolve = (c: string) => cache.get(c) ?? (cache.set(c, resolveCanvasColor(c, host)), cache.get(c)!)
  const r = dotR.value
  const { category } = cols.value
  const xs = px.value
  const ys = py.value
  const selected = selection.value.length ? selectedSet.value : null
  const focus = legendFocus.value
  const colors = new Map<string | undefined, string>()
  const styleOf = (i: number) => {
    const cat = category[i]
    let color = colors.get(cat)
    if (color === undefined) colors.set(cat, (color = colorOf(cat)))
    return { color, dim: (selected !== null && !selected.has(i)) || (focus !== null && cat !== focus) }
  }
  // ✅ 同色的一起填，減少切換 fillStyle；幾乎疊在一起的只畫一個：二十萬個圓填一次要一秒多
  for (const batch of dotBatches(xs, ys, styleOf, { rows: visible.value, r, max: DRAWN_DOTS * 2 })) {
    ctx.fillStyle = resolve(batch.color)
    ctx.globalAlpha = batch.dim ? 0.15 : 0.7
    ctx.beginPath()
    for (const i of batch.rows) {
      ctx.moveTo(xs[i] + r, ys[i])
      ctx.arc(xs[i], ys[i], r, 0, Math.PI * 2)
    }
    ctx.fill()
  }
  ctx.globalAlpha = 1
}
// 🔧 滑過圖例也要重畫，不然點多時其他分類不會變淡
watch([useCanvas, visible, px, py, selection, legendFocus, plotW, plotH, themeTick, () => props.pointRadius, () => props.categoryColors], () => nextTick(draw), { flush: 'post' })
onMounted(() => {
  nextTick(draw)
  if (typeof MutationObserver !== 'undefined')
    themeObserver = new MutationObserver(() => themeTick.value++)
  themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
})
onBeforeUnmount(() => themeObserver?.disconnect())

const ariaLabel = computed(() =>
  i18n.value.scatter.ariaLabel(
    props.title || i18n.value.scatter.title,
    visible.value.length,
    props.xLabel || 'X',
    props.yLabel || 'Y',
    fits.value.map((f) => `${f.key === ALL ? '' : `${f.key} `}R² ${f.reg.r2.toFixed(2)}`)
  ) +
  i18n.value.scatter.keyHint +
  (props.brushable ? i18n.value.chart.clauseSeparator + i18n.value.chart.boxKeys : '')
)

defineExpose({
  clearSelection,
  /** 目前框選的點 */
  selected: computed(() => selection.value.map((i) => props.data[i])),
  /** 各組的迴歸結果 */
  regressions: computed(() => fits.value.map((f) => ({ group: f.key === ALL ? null : f.key, ...f.reg }))),
  /** 隱藏的分類 */
  hiddenCategories: () => [...hidden.value],
})
</script>

<style scoped>
.sc-svg {
  outline: none;
}

.sc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
