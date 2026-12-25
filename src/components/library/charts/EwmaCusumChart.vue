<template>
  <div class="ewma-cusum-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="series.values.length" class="tabular-nums" data-baseline>{{ t.baseline(fmt(ew.mu0), fmt(ew.sigma)) }}</span>
      <span v-if="showEwma && series.values.length" class="tabular-nums">{{ t.ewmaParams(fmtNum(ew.lambda), fmtNum(ew.L)) }}</span>
      <span v-if="showCusum && series.values.length" class="tabular-nums">{{ t.cusumParams(fmtNum(cs.k), fmtNum(cs.h)) }}</span>
    </div>

    <!-- 訊號摘要 -->
    <div v-if="series.values.length" class="flex flex-wrap gap-2 text-xs" data-summary>
      <span
        v-if="showEwma"
        class="rounded-md px-2 py-0.5"
        :class="ew.firstSignal !== null ? 'bg-danger-subtle text-danger-on-subtle font-medium' : 'bg-success-subtle text-success-on-subtle'"
        data-ewma-summary
      >
        {{ ew.firstSignal !== null ? t.ewmaSignal(labelAt(ew.firstSignal)) : t.ewmaOk }}
      </span>
      <span
        v-if="showCusum"
        class="rounded-md px-2 py-0.5"
        :class="cs.shift ? 'bg-danger-subtle text-danger-on-subtle font-medium' : 'bg-success-subtle text-success-on-subtle'"
        data-cusum-summary
      >
        {{ cs.shift ? t.cusumSignal(labelAt(cs.shift.signalAt), labelAt(cs.shift.onset), t.directions[cs.shift.direction], fmt(cs.shift.newMean)) : t.cusumOk }}
      </span>
      <!-- 訊號導覽：在訊號點之間跳 -->
      <span v-if="signals.length" class="inline-flex items-center gap-1 text-content-secondary" data-signal-nav>
        <span class="tabular-nums" data-signal-count>{{ t.signals(signals.length) }}</span>
        <button type="button" class="ec-link touch-target pointer-coarse:min-w-control-xs" :title="t.prevSignal" :aria-label="t.prevSignal" data-export-ignore data-signal-prev @click="jumpSignal(-1)">‹</button>
        <button type="button" class="ec-link touch-target pointer-coarse:min-w-control-xs" :title="t.nextSignal" :aria-label="t.nextSignal" data-export-ignore data-signal-next @click="jumpSignal(1)">›</button>
      </span>
    </div>

    <div ref="containerRef" v-scroll-region.hint class="chart-scroller relative grid grid-cols-1 overflow-x-auto" :style="{ minHeight: `${svgHeight}px` }">
      <p v-if="!series.values.length" class="flex items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="block max-w-none rounded outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-pan-y touch-pinch-zoom"
        role="slider"
        tabindex="0"
        :aria-label="ariaLabel"
        :aria-valuemin="1"
        :aria-valuemax="n"
        :aria-valuenow="kbIndex + 1"
        :aria-valuetext="pointText(kbIndex)"
        @keydown="onKey"
        @focus="onFocus"
        @blur="onLeave"
        @mousemove="onMove"
        @mouseleave="onLeave"
        @pointermove="onTouchMove"
        @click="onClick"
      >
        <!-- ===== EWMA ===== -->
        <g v-if="showEwma" data-panel="ewma">
          <text :x="M.l" :y="ewPanel.top - 6" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }" aria-hidden="true">EWMA</text>
          <g aria-hidden="true">
            <template v-for="tk in ewTicks" :key="`et${tk}`">
              <line :x1="M.l" :x2="svgWidth - M.r" :y1="ewY(tk)" :y2="ewY(tk)" :style="{ stroke: chartTheme.grid }" />
            </template>
            <!-- 中心線與界限（界限隨點數展開） -->
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="ewY(ew.mu0)" :y2="ewY(ew.mu0)" :style="{ stroke: chartTheme.textMuted }" data-center />
            <path :d="limitPaths.ucl" fill="none" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" data-ucl />
            <path :d="limitPaths.lcl" fill="none" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" data-lcl />
            <text :x="svgWidth - M.r + 4" :y="ewY(lastPoint.ucl)" dy="0.35em" font-size="9" :style="{ fill: chartTheme.danger }">{{ limitTexts.ucl }}</text>
            <text :x="svgWidth - M.r + 4" :y="ewY(ew.mu0)" dy="0.35em" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ limitTexts.mu0 }}</text>
            <text :x="svgWidth - M.r + 4" :y="ewY(lastPoint.lcl)" dy="0.35em" font-size="9" :style="{ fill: chartTheme.danger }">{{ limitTexts.lcl }}</text>
          </g>
          <!-- 原始量測值（淡） -->
          <g v-if="props.showData" aria-hidden="true">
            <circle v-for="p in drawnEw" :key="`x${p.index}`" :cx="x(p.index)" :cy="ewY(p.x)" r="2" :style="{ fill: chartTheme.textMuted, opacity: 0.45 }" data-raw />
          </g>
          <path :d="ewmaPath" fill="none" stroke-width="2" :style="{ stroke: chartPalette.primary }" aria-hidden="true" data-ewma-line />
          <g aria-hidden="true">
            <circle
              v-for="p in drawnEw"
              :key="`z${p.index}`"
              :cx="x(p.index)"
              :cy="ewY(p.z)"
              :r="p.signal ? 4 : 2.5"
              :style="{ fill: p.signal ? chartPalette.critical : chartPalette.primary, stroke: chartTheme.surface }"
              stroke-width="1"
              :data-ewma-signal="p.signal || undefined"
            />
          </g>
        </g>

        <!-- ===== CUSUM ===== -->
        <g v-if="showCusum" data-panel="cusum">
          <text :x="M.l" :y="csPanel.top - 6" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }" aria-hidden="true">CUSUM</text>
          <g aria-hidden="true">
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="csY(0)" :y2="csY(0)" :style="{ stroke: chartTheme.textMuted }" />
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="csY(cs.H)" :y2="csY(cs.H)" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" data-h-plus />
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="csY(-cs.H)" :y2="csY(-cs.H)" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" data-h-minus />
            <text :x="svgWidth - M.r + 4" :y="csY(cs.H)" dy="0.35em" font-size="9" :style="{ fill: chartTheme.danger }">{{ limitTexts.h }}</text>
            <text :x="svgWidth - M.r + 4" :y="csY(-cs.H)" dy="0.35em" font-size="9" :style="{ fill: chartTheme.danger }">−H</text>
            <!-- 偏移開始 -->
            <g v-if="cs.shift" data-onset>
              <line :x1="x(cs.shift.onset)" :x2="x(cs.shift.onset)" :y1="csPanel.top" :y2="csPanel.bottom" stroke-dasharray="3 3" :style="{ stroke: chartTheme.warning }" />
              <text :x="x(cs.shift.onset) + 4" :y="csPanel.top + 10" font-size="9" :style="{ fill: chartTheme.warning }">{{ t.onset }}</text>
            </g>
          </g>
          <path :d="cusumPaths.cPlus" fill="none" stroke-width="1.75" :style="{ stroke: chartPalette.categorical[0] }" aria-hidden="true" data-cplus />
          <path :d="cusumPaths.cMinus" fill="none" stroke-width="1.75" :style="{ stroke: chartPalette.categorical[1] }" aria-hidden="true" data-cminus />
          <g aria-hidden="true">
            <template v-for="p in drawnCs" :key="`c${p.index}`">
              <circle v-if="p.signal" :cx="x(p.index)" :cy="csY(p.signal === 'up' ? p.cPlus : -p.cMinus)" r="3.5" :style="{ fill: chartPalette.critical, stroke: chartTheme.surface }" data-cusum-signal />
            </template>
          </g>
        </g>

        <!-- 左邊的刻度 -->
        <g aria-hidden="true">
          <text v-for="(tk, i) in axisTicks" :key="i" :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.text }}</text>
        </g>
        <!-- x 軸 -->
        <g aria-hidden="true">
          <text v-for="tk in xTicks" :key="`xt${tk.i}`" :x="tk.x" :y="svgHeight - M.b + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick><title v-if="tk.full">{{ tk.full }}</title>{{ tk.label }}</text>
        </g>
        <!-- 游標 -->
        <!-- 偏移區間：估計的偏移開始點到第一個 CUSUM 訊號 -->
        <rect
          v-if="shiftRegion"
          :x="shiftRegion.x"
          :y="M.t"
          :width="shiftRegion.w"
          :height="svgHeight - M.b - M.t"
          :style="{ fill: chartTheme.danger, fillOpacity: 0.07 }"
          pointer-events="none"
          aria-hidden="true"
          data-shift-region
        />
        <line
          v-if="selLocal !== null && selLocal < n"
          :x1="x(selLocal)"
          :x2="x(selLocal)"
          :y1="M.t"
          :y2="svgHeight - M.b"
          stroke-width="2"
          :style="{ stroke: chartTheme.accent }"
          pointer-events="none"
          aria-hidden="true"
          data-selected-line
        />
        <g v-if="active !== null" aria-hidden="true">
          <line :x1="x(active)" :x2="x(active)" :y1="M.t" :y2="svgHeight - M.b" :style="{ stroke: chartTheme.accent, opacity: 0.5 }" data-cursor />
          <rect v-if="kbFocus" :x="x(active) - 6" :y="M.t" width="12" :height="svgHeight - M.b - M.t" rx="3" fill="none" stroke-width="2" :style="{ stroke: chartTheme.accent }" />
        </g>
      </svg>
      <ChartAxisPin v-if="view[0] > 1" :ticks="axisTicks" :to="M.l" :content-width="svgWidth" :height="svgHeight" />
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
        <div v-for="(line, li) in tip.lines" :key="li" :class="li === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
      </div>
    </div>

    <!-- 選取的樣本：數值、EWMA、C⁺ / C⁻ -->
    <div
      v-if="selLocal !== null && selLocal < n"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-selected-detail
    >
      <span class="font-semibold text-content-primary" data-selected-title>{{ t.selectedTitle(labelAt(selLocal)) }}</span>
      <span v-if="signalRank > 0" class="tabular-nums text-content-primary" data-signal-pos>{{ t.signalPos(signalRank, signals.length) }}</span>
      <span v-for="(line, li) in pointLines(selLocal).slice(1)" :key="li" class="tabular-nums" :data-selected-line-text="li">{{ line }}</span>
      <span v-if="shiftRegion && selLocal >= shiftRegion.onset && selLocal <= shiftRegion.signalAt" :style="{ color: chartTheme.danger }" data-selected-in-shift>
        {{ t.shiftRegion(labelAt(shiftRegion.onset), labelAt(shiftRegion.signalAt)) }}
      </span>
      <button type="button" class="ec-link ml-auto touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.sample }}</th>
            <th scope="col">{{ t.value }}</th>
            <th v-if="showEwma" scope="col">EWMA</th>
            <th v-if="showEwma" scope="col">UCL / LCL</th>
            <th v-if="showCusum" scope="col">C⁺</th>
            <th v-if="showCusum" scope="col">C⁻</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(v, i) in tableRows" :key="i">
            <td>{{ series.labels[i] }}</td>
            <td>{{ fmt(v) }}</td>
            <td v-if="showEwma">{{ fmt(ew.points[i].z) }}{{ ew.points[i].signal ? ` ${t.outOfControl}` : '' }}</td>
            <td v-if="showEwma">{{ fmt(ew.points[i].ucl) }} / {{ fmt(ew.points[i].lcl) }}</td>
            <td v-if="showCusum">{{ fmt(cs.points[i].cPlus) }}</td>
            <td v-if="showCusum">{{ fmt(cs.points[i].cMinus) }}{{ cs.points[i].signal ? ` ${t.outOfControl}` : '' }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import * as d3 from 'd3'
import ChartAxisPin from './ChartAxisPin.vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useChartScroll } from './composables/useChartScroll'
import { useDrawnRange } from './composables/useDrawnRange'
import { useFollowItem } from './composables/useFollowItem'
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { computed, ref, watch } from 'vue'
import { cusum, ewma, extractSeries, nextSignal, signalPositions, type CusumPoint, type EwmaPoint } from './utils/ewmaCusum'
import { axisRoom, pointTicks } from './utils/axisLabels'
import { spanDecimals, ticksFormat } from './utils/numberText'
import { rowMark } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * EwmaCusumChart —— 小偏移管制圖
 *
 * 一般的個別值管制圖對 1.5σ 以下的偏移反應很慢；EWMA（指數加權移動平均）與 CUSUM（累積和）
 * 會累積過去的資訊，0.5～1σ 的偏移也能在十幾點內發出訊號。上半部是 EWMA 與隨點數展開的管制界限，
 * 下半部是表格式 CUSUM 的上下累積和（C⁻ 畫在 0 下方）與決策界限 ±H；訊號時估計偏移開始的位置與新平均。
 */
export interface EwmaCusumChartProps {
  /** 數值陣列，或資料列（用 value 指定欄位） */
  data: (number | Record<string, unknown>)[]
  /** 量測值欄位 */
  value?: string
  /** x 軸標籤欄位（預設序號） */
  label?: string
  /** 顯示哪些圖 */
  mode?: 'both' | 'ewma' | 'cusum'
  /** EWMA 平滑係數 λ */
  lambda?: number
  /** EWMA 管制界限寬度 L（σ 倍數） */
  limitWidth?: number
  /** CUSUM 參考值 k（σ 倍數） */
  k?: number
  /** CUSUM 決策界限 h（σ 倍數） */
  h?: number
  /** 目標值 μ0（預設資料平均；有歷史基準時建議指定） */
  target?: number | null
  /** 製程標準差 σ（預設移動全距估計） */
  sigma?: number | null
  /** EWMA 圖上畫出原始量測值 */
  showData?: boolean
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((v: number) => string) | null
  emptyText?: string
  /** 選取的樣本位置（第幾點，從 0 起；v-model:selected）；點擊或 Enter 切換 */
  selected?: number | null
  /** 標出估計的偏移區間（偏移開始點到第一個 CUSUM 訊號） */
  showShiftRegion?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.ewmaCusum)

const props = withDefaults(defineProps<EwmaCusumChartProps>(), {
  value: 'value',
  label: undefined,
  mode: 'both',
  lambda: 0.2,
  limitWidth: 3,
  k: 0.5,
  h: 5,
  target: null,
  sigma: null,
  showData: true,
  width: 760,
  height: 420,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  emptyText: undefined,
  selected: null,
  showShiftRegion: true,
})

export interface EwmaCusumPointEvent {
  index: number
  label: string
  value: number
  ewma: EwmaPoint | null
  cusum: CusumPoint | null
}

const emit = defineEmits<{
  (e: 'chart-resize', size: { width: number; height: number }): void
  (e: 'point-click', point: EwmaCusumPointEvent): void
  (e: 'update:selected', position: number | null): void
}>()
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, { clear: onLeave, follow: onMove, data: () => props.data })
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 200 })

// ---- 資料 ----
const series = computed(() => extractSeries(props.data, props.value, props.label))
const n = computed(() => series.value.values.length)
const ew = computed(() => ewma(series.value.values, { lambda: props.lambda, L: props.limitWidth, target: props.target, sigma: props.sigma }))
const cs = computed(() => cusum(series.value.values, { k: props.k, h: props.h, target: props.target, sigma: props.sigma }))
const showEwma = computed(() => props.mode !== 'cusum')
const showCusum = computed(() => props.mode !== 'ewma')
const lastPoint = computed(() => ew.value.points[ew.value.points.length - 1] ?? { ucl: ew.value.mu0, lcl: ew.value.mu0 })
const labelAt = (i: number) => series.value.labels[i] ?? String(i + 1)

// ---- 版面 ----
const MY = { t: 22, b: 24 }
/** 左邊照最長的刻度、右邊照最長的界限數值留 */
const M = computed(() => ({
  ...MY,
  l: axisRoom(axisTicks.value.map((tk) => tk.text), 10, { min: 52, max: effectiveWidth.value * 0.35 }),
  r: axisRoom(Object.values(limitTexts.value), 9, { min: 64, beside: 8, max: effectiveWidth.value * 0.35 }),
}))
const PANEL_GAP = 30
const MIN_STEP = 6
/** 點太多放不下時圖比框寬，在框裡左右捲動 */
const svgWidth = computed(() => Math.max(effectiveWidth.value, M.value.l + M.value.r + n.value * MIN_STEP))
const x = (i: number) => M.value.l + (n.value <= 1 ? (svgWidth.value - M.value.l - M.value.r) / 2 : (i * (svgWidth.value - M.value.l - M.value.r)) / (n.value - 1))
const panels = computed(() => {
  const top = MY.t
  const bottom = svgHeight.value - MY.b
  if (!showEwma.value || !showCusum.value) return { ew: { top, bottom }, cs: { top, bottom } }
  const split = top + (bottom - top - PANEL_GAP) * 0.56
  return { ew: { top, bottom: split }, cs: { top: split + PANEL_GAP, bottom } }
})
const ewPanel = computed(() => panels.value.ew)
const csPanel = computed(() => panels.value.cs)

const ewScale = computed(() => {
  const vals: number[] = [ew.value.mu0]
  for (const p of ew.value.points) {
    vals.push(p.z)
    if (Number.isFinite(p.ucl)) vals.push(p.ucl, p.lcl)
    if (props.showData) vals.push(p.x)
  }
  const [lo, hi] = d3.extent(vals.filter(Number.isFinite)) as [number, number]
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.06
  return d3.scaleLinear().domain([lo - pad, hi + pad]).range([ewPanel.value.bottom, ewPanel.value.top]).nice()
})
const ewY = (v: number) => ewScale.value(v)
const ewTicks = computed(() => ewScale.value.ticks(Math.max(2, Math.floor((ewPanel.value.bottom - ewPanel.value.top) / 40))))
const csScale = computed(() => {
  const H = Number.isFinite(cs.value.H) ? cs.value.H : 1
  const up = maxOf(cs.value.points.map((p) => p.cPlus), H) * 1.1
  const down = maxOf(cs.value.points.map((p) => p.cMinus), H) * 1.1
  return d3.scaleLinear().domain([-down, up]).range([csPanel.value.bottom, csPanel.value.top])
})
const csY = (v: number) => csScale.value(v)

/** 點很多時只畫看得到的那一段 */
const drawnEw = computed(() => ew.value.points.slice(...drawn.value))
const drawnCs = computed(() => cs.value.points.slice(...drawn.value))
const ewmaPath = computed(() => d3.line<EwmaPoint>().x((p) => x(p.index)).y((p) => ewY(p.z))(drawnEw.value) ?? '')
/** 界限展開後就不再變：一樣高的不用每一點都畫 */
const limitPaths = computed(() => {
  const path = (which: 'ucl' | 'lcl') => {
    const { points } = ew.value
    return (
      d3
        .line<EwmaPoint>()
        .defined((p) => Number.isFinite(p[which]))
        .x((p) => x(p.index))
        .y((p) => ewY(p[which]))
        .curve(d3.curveStepAfter)(points.filter((p, i) => i === points.length - 1 || p[which] !== points[i - 1]?.[which])) ?? ''
    )
  }
  return { ucl: path('ucl'), lcl: path('lcl') }
})
const cusumPaths = computed(() => {
  const path = (y: (p: CusumPoint) => number) => d3.line<CusumPoint>().x((p) => x(p.index)).y((p) => csY(y(p)))(drawnCs.value) ?? ''
  return { cPlus: path((p) => p.cPlus), cMinus: path((p) => -p.cMinus) }
})

/** x 軸刻度：大約每 60px 一個 */
const allTicks = computed(() => pointTicks(series.value.labels, { at: x, step: x(1) - x(0), fontSize: 10, width: svgWidth.value, least: 60 }))
const xTicks = computed(() => allTicks.value.filter((tk) => tk.i >= drawn.value[0] && tk.i < drawn.value[1]))

// ---- 數字格式 ----
/** 資料的範圍很窄時（10,000.1～10,000.4、0.0012～0.0014）多留幾位小數 */
const leastDecimals = computed(() => {
  const [lo, hi] = ewScale.value.domain()
  return spanDecimals(hi - lo)
})
const fmt = (v: number) => {
  if (!Number.isFinite(v)) return '—'
  if (props.valueFormat) return props.valueFormat(v)
  const a = Math.abs(v)
  return d3.format(`,.${Math.max(a >= 1000 ? 0 : a >= 10 ? 2 : 3, leastDecimals.value)}f`)(v)
}
const ewTickText = computed(() => ticksFormat(ewTicks.value, props.valueFormat))
/** 右邊寫的界限 */
const limitTexts = computed(() => ({
  ucl: `UCL ${fmt(lastPoint.value.ucl)}`,
  mu0: `μ0 ${fmt(ew.value.mu0)}`,
  lcl: `LCL ${fmt(lastPoint.value.lcl)}`,
  h: `+H ${fmt(cs.value.H)}`,
}))
/** 左邊的刻度：原圖與捲動時固定在左邊的那一份共用（單位寫在上面，y 是文字的中間） */
const axisTicks = computed(() => [
  ...(showEwma.value ? ewTicks.value.map((v) => ({ y: ewY(v), text: ewTickText.value(v) })) : []),
  ...(showEwma.value && props.unit ? [{ y: ewPanel.value.top - 9.5, text: props.unit }] : []),
  ...(showCusum.value ? [{ y: csY(cs.value.H), text: 'C⁺' }, { y: csY(-cs.value.H), text: 'C⁻' }] : []),
])
const fmtNum = (v: number) => String(Number(v.toFixed(3)))

/** 資料更新後怎麼認出同一個樣本：沒有標籤欄位的看內容，最後一點的數值還在變時看位置 */
const samples = computed(() => series.value.rows.map((i) => props.data[i]))
const sameSample = {
  items: () => samples.value,
  id: (d: (typeof props.data)[number]) => (props.label && typeof d === 'object' ? d[props.label] : null),
  mark: rowMark,
  stay: true,
}

// 圖寬要看左右的文字，所以放在文字後面
const { view, reveal, jumpTo, startFrom } = useChartScroll(containerRef, {
  width: () => svgWidth.value,
  pinned: () => M.value.l,
  latest: true,
  initial: () => (selLocal.value === null ? null : x(selLocal.value)),
  columns: { ...sameSample, x },
})
const drawn = useDrawnRange({ view, width: () => svgWidth.value, frame: () => effectiveWidth.value, latest: true, count: () => n.value, x })

// ---- 互動：滑鼠、鍵盤（slider） ----
const hoverIndex = ref<number | null>(null)
const kbAt = ref(0)
/** 鍵盤停在第幾點；資料變短後停在最後一點 */
const kbIndex = computed({
  get: () => Math.max(0, Math.min(kbAt.value, n.value - 1)),
  set: (i) => {
    kbAt.value = i
  },
})
const kbFocus = ref(false)
const announcement = ref('')
const active = computed(() => {
  const i = kbFocus.value ? kbIndex.value : hoverIndex.value
  // 🔧 資料變短後，滑過的那一點可能已經沒有了（原本會出錯，整張圖停在舊的畫面）
  return i !== null && i < n.value ? i : null
})

function indexAt(px: number): number {
  if (n.value <= 1) return 0
  const step = (svgWidth.value - M.value.l - M.value.r) / (n.value - 1)
  return Math.min(n.value - 1, Math.max(0, Math.round((px - M.value.l) / step)))
}
function onMove(e: MouseEvent) {
  const box = (e.currentTarget as SVGElement).getBoundingClientRect()
  hoverIndex.value = indexAt(e.clientX - box.left)
}
function onLeave() {
  hoverIndex.value = null
  kbFocus.value = false
}
function onFocus(e: FocusEvent) {
  kbFocus.value = isKeyboardFocus(e)
  if (!kbFocus.value) return
  kbIndex.value = startFrom(kbIndex.value, n.value, x)
  reveal(x(kbIndex.value))
}
function eventOf(i: number): EwmaCusumPointEvent {
  return { index: series.value.rows[i], label: labelAt(i), value: series.value.values[i], ewma: ew.value.points[i] ?? null, cusum: cs.value.points[i] ?? null }
}
function onClick(e: MouseEvent) {
  onMove(e)
  if (hoverIndex.value === null) return
  emit('point-click', eventOf(hoverIndex.value))
  toggleSelected(hoverIndex.value)
}

// ---- 選取、訊號導覽、偏移區間 ----
const selLocal = ref<number | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    if (v === selLocal.value) return
    selLocal.value = v
    if (v !== null) jumpTo(x(v))
  }
)
// 資料定時更新時跟著同一個樣本
useFollowItem({
  ...sameSample,
  state: selLocal,
  model: { name: 'selected', given: () => props.selected },
  moved: (i) => emit('update:selected', i),
})
function setSelected(i: number | null): void {
  const had = selLocal.value !== null
  selLocal.value = i
  emit('update:selected', i)
  if (i === null && had) announcement.value = t.value.cleared
}
function toggleSelected(i: number): void {
  setSelected(selLocal.value === i ? null : i)
  if (selLocal.value !== null) announcement.value = `${t.value.selectedTitle(labelAt(i))}, ${pointText(i)}`
}
const signals = computed(() => signalPositions(showEwma.value ? ew.value : null, showCusum.value ? cs.value : null))
/** 目前選取（或鍵盤所在）的是第幾個訊號；不是訊號點為 0 */
const signalRank = computed(() => {
  const at = selLocal.value
  return at === null ? 0 : signals.value.indexOf(at) + 1
})
function jumpSignal(dir: 1 | -1): void {
  const from = selLocal.value ?? (kbFocus.value ? kbIndex.value : null)
  const next = nextSignal(signals.value, from, dir)
  if (next === null) {
    announcement.value = t.value.noMoreSignal
    return
  }
  kbIndex.value = next
  setSelected(next)
  jumpTo(x(next))
  announcement.value = `${t.value.signalPos(signals.value.indexOf(next) + 1, signals.value.length)}, ${pointText(next)}`
}
const shiftRegion = computed(() => {
  const s = cs.value.shift
  if (!props.showShiftRegion || !showCusum.value || !s) return null
  const x0 = x(s.onset)
  const x1 = x(s.signalAt)
  return { x: Math.min(x0, x1) - 4, w: Math.abs(x1 - x0) + 8, onset: s.onset, signalAt: s.signalAt }
})
function onKey(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const map: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }
  let next = kbIndex.value
  if (e.key in map) next = kbIndex.value + map[e.key]
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n.value - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emit('point-click', eventOf(kbIndex.value))
    toggleSelected(kbIndex.value)
    return
  } else if (e.key === 'n' || e.key === 'N' || e.key === 'p' || e.key === 'P') {
    e.preventDefault()
    jumpSignal(e.key.toLowerCase() === 'n' ? 1 : -1)
    kbFocus.value = true
    return
  } else if (e.key === 'Escape') {
    if (selLocal.value !== null) setSelected(null)
    else if (kbFocus.value) kbFocus.value = false
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  kbFocus.value = true
  kbIndex.value = Math.min(n.value - 1, Math.max(0, next))
  // 最後一點連右邊的界限數值一起看
  reveal(x(kbIndex.value), kbIndex.value === n.value - 1 ? svgWidth.value : undefined)
  announcement.value = pointText(kbIndex.value)
}

function pointLines(i: number): string[] {
  const lines = [`${t.value.sample} ${labelAt(i)}`, `${t.value.value} ${fmt(series.value.values[i])}`]
  const ep = ew.value.points[i]
  const cp = cs.value.points[i]
  if (showEwma.value && ep) lines.push(t.value.ewmaLine(fmt(ep.z), fmt(ep.lcl), fmt(ep.ucl)) + (ep.signal ? ` ${t.value.outOfControl}` : ''))
  if (showCusum.value && cp) lines.push(t.value.cusumLine(fmt(cp.cPlus), fmt(cp.cMinus)) + (cp.signal ? ` ${t.value.outOfControl}` : ''))
  return lines
}
const pointText = (i: number) => (n.value ? pointLines(i).join(', ') : '')
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => series.value.values)
const tip = computed(() => {
  const i = active.value
  if (i === null || !n.value) return null
  const yRef = showEwma.value ? ewY(ew.value.points[i].z) : csY(cs.value.points[i].cPlus)
  return { lines: pointLines(i), style: tooltipPlacement(x(i), yRef, svgWidth.value, svgHeight.value) }
})
const ariaLabel = computed(() => {
  const parts = [props.title || t.value.title, t.value.pointsCount(n.value)]
  if (showEwma.value) parts.push(ew.value.firstSignal !== null ? t.value.ewmaSignal(labelAt(ew.value.firstSignal)) : t.value.ewmaOk)
  if (showCusum.value) parts.push(cs.value.shift ? t.value.cusumSignal(labelAt(cs.value.shift.signalAt), labelAt(cs.value.shift.onset), t.value.directions[cs.value.shift.direction], fmt(cs.value.shift.newMean)) : t.value.cusumOk)
  parts.push(t.value.keyHint)
  if (signals.value.length) parts.push(t.value.navHint)
  return parts.join('. ')
})

defineExpose({
  /** EWMA 計算結果 */
  ewma: () => ew.value,
  /** CUSUM 計算結果（含偏移估計） */
  cusum: () => cs.value,
  /** 訊號點的位置（由小到大） */
  signals: () => signals.value,
  /** 跳到下一個（dir = 1）或上一個（dir = −1）訊號並選取 */
  jumpSignal: (dir: 1 | -1 = 1) => jumpSignal(dir),
  /** 用程式選取第幾點；null 取消 */
  select: (i: number | null) => setSelected(i === null ? null : Math.max(0, Math.min(n.value - 1, Math.round(i)))),
})
</script>

<style scoped>
.ec-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .ec-link:hover {
    text-decoration: underline;
  }
}
.ec-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
