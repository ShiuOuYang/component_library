<template>
  <div ref="containerRef" class="hexbin-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div v-if="props.title || selectedKey" class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <p v-if="selectedKey && selectedEvent" class="ml-auto flex items-center gap-2 text-xs text-content-secondary">
        <span data-selected-text>{{ t.selected(selectedEvent.count) }}</span>
        <button
          type="button"
          class="rounded border border-stroke-default px-1.5 py-0.5 text-content-primary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-selection
          @click="select(null)"
        >{{ t.clear }}</button>
      </p>
    </div>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary" :style="{ height: `${props.height}px` }">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative" :style="{ height: `${props.height}px` }">
      <svg
        :width="chartW"
        :height="props.height"
        class="hx-svg block"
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
            <text v-for="v in xTicks" :key="`tx${v}`" :x="xScale(v)" :y="plotH + 16" text-anchor="middle">{{ xTickText(v) }}</text>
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

          <!-- 滑鼠目標 -->
          <rect
            :width="plotW"
            :height="plotH"
            fill="transparent"
            class="cursor-crosshair"
            data-overlay
            @pointermove="onPointer"
            @pointerleave="clearHover"
            @click="onClick"
          />
        </g>
      </svg>

      <div
        v-if="tooltipVisible && tooltipData"
        class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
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

    <!-- 密度色階 -->
    <div v-if="hasData && props.showLegend" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" :style="{ paddingLeft: `${M.l}px` }" data-legend>
      <span>{{ t.legend }}</span>
      <svg :width="LEG_W + 12" height="30" aria-hidden="true" class="overflow-visible">
        <defs>
          <linearGradient :id="`${uid}-grad`" x1="0" x2="1" y1="0" y2="0">
            <stop v-for="s in legendStops" :key="s.o" :offset="s.o" :style="{ stopColor: s.color, stopOpacity: s.opacity }" />
          </linearGradient>
        </defs>
        <rect x="6" y="2" :width="LEG_W" height="10" rx="2" :fill="`url(#${uid}-grad)`" :style="{ stroke: chartTheme.grid }" />
        <text v-for="tk in legendTicks" :key="`lt${tk.v}`" :x="6 + tk.x" y="26" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ fmtCount(tk.v) }}</text>
        <path v-if="legendMarker !== null" :d="`M${6 + legendMarker},13 l-4,6 h8 z`" :style="{ fill: chartTheme.text }" data-legend-marker />
      </svg>
    </div>

    <!-- 給螢幕閱讀器：最密的幾格 -->
    <div v-if="hasData" class="sr-only">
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
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { hexbinPixels, hexbinSummary, hexBinOf, hexCountExtent, hexGeometry, hexPath, hexStep, type HexBin, type HexDirection } from './utils/hexbin'
import { useLocale } from '../shared/config'

/**
 * HexbinChart —— 六角密度圖
 *
 * 上萬筆量測畫成散佈圖會糊成一片，看不出哪裡最密。把平面切成六角格、數每格有幾個點，
 * 顏色越深代表越密：SPI 錫膏厚度 vs 面積、每片晶圓的兩個參數、機台的溫度 vs 電流。
 *
 * - 滑過一格看點數、佔比與這格裡的點的 x / y 範圍；色階上會標出這格的位置
 * - 點一格選取（v-model:selected-bin）：外框加粗、畫出格子裡的每一個點，bin-click 帶出那些資料
 * - 鍵盤：Tab 進圖後方向鍵移到那個方向最近的格子、Home 跳到最密的一格、Enter 選取、Esc 取消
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
  /** 六角形半徑（px）；越小格子越細 */
  radius?: number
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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const uid = useId()
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const chartW = computed(() => Math.max(200, effectiveWidth.value))

const M = { t: 12, r: 16, b: 44, l: 56 }
const plotW = computed(() => Math.max(40, chartW.value - M.l - M.r))
const plotH = computed(() => Math.max(40, props.height - M.t - M.b))

// === 資料 ===
const values = computed(() =>
  props.data.map((d) => {
    const x = Number(d[props.xField])
    const y = Number(d[props.yField])
    return { x: d[props.xField] === null || d[props.xField] === undefined ? NaN : x, y: d[props.yField] === null || d[props.yField] === undefined ? NaN : y }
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
const r = computed(() => Math.max(3, props.radius))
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

const LEG_W = 160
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
  return ticks.map((v) => ({ v, x: tScale.value(v) * LEG_W }))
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
const numFmt = d3.format(',~f')
const fmtNum = (v: number, axis: 'x' | 'y') => (props.valueFormat ? props.valueFormat(v, axis) : numFmt(Number(v.toPrecision(4))))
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
  return `${t.value.summary(props.title || t.value.title, fmtCount(validCount.value), bins.value.length, d ? `${xName.value} ${rangeText(d.xRange, 'x')}${t.value.separator}${yName.value} ${rangeText(d.yRange, 'y')}` : '', d ? fmtCount(d.count) : '')}${t.value.keyHint}`
})
const tableRows = computed(() => bins.value.slice(0, 10).map((b) => binEvent(b)).filter((e): e is HexbinBinEvent => e !== null))

// === 互動 ===
const active = ref(-1)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
const hoverBin = computed(() => (active.value >= 0 ? bins.value[active.value] : undefined))
const tooltipData = computed(() => (tooltipVisible.value ? binEvent(hoverBin.value) : null))
/**
 * 窄圖（手機）時左右都放不下提示框：改成水平置中、夾在圖內，放在點的上方或下方
 */
function narrowPlacement(x: number, y: number, w: number, h: number, boxW: number): Record<string, string | undefined> {
  const bw = Math.min(boxW, w)
  const left = Math.max(0, Math.min(w - bw, x - bw / 2))
  const below = y < h / 2
  return { left: `${left}px`, top: below ? `${y + 16}px` : undefined, bottom: below ? undefined : `${h - y + 16}px`, maxWidth: `${w}px` }
}
const tooltipStyle = computed(() =>
  chartW.value < 420
    ? narrowPlacement(tipPos.value.x, tipPos.value.y, chartW.value, props.height, 200)
    : tooltipPlacement(tipPos.value.x, tipPos.value.y, chartW.value, props.height, 200, 80),
)

const selectedKey = ref<string | null>(props.selectedBin)
watch(
  () => props.selectedBin,
  (v) => (selectedKey.value = v),
)
const selBin = computed(() => (selectedKey.value ? bins.value[binIndex.value.get(selectedKey.value) ?? -1] : undefined))
const selectedEvent = computed(() => binEvent(selBin.value))
/** 有選取或滑過時，其他格子變淡 */
const dimOthers = computed(() => !!selBin.value)
const legendMarker = computed(() => {
  const b = hoverBin.value ?? selBin.value
  return b ? tScale.value(b.count) * LEG_W : null
})

function select(key: string | null): void {
  if (key === selectedKey.value) return
  selectedKey.value = key
  emit('update:selectedBin', key)
}

function show(k: number, x: number, y: number): void {
  const changed = k !== active.value
  active.value = k
  tooltipVisible.value = true
  tipPos.value = { x, y }
  if (!changed) return
  const ev = binEvent(bins.value[k])
  if (ev) liveText.value = t.value.binText(fmtCount(ev.count), pct(ev.share), `${xName.value} ${rangeText(ev.xRange, 'x')}`, `${yName.value} ${rangeText(ev.yRange, 'y')}`)
  emit('bin-hover', ev)
}
function clearHover(): void {
  if (active.value < 0 && !tooltipVisible.value) return
  active.value = -1
  tooltipVisible.value = false
  emit('bin-hover', null)
}
function binAt(event: MouseEvent): number {
  const rect = (event.currentTarget as Element).getBoundingClientRect()
  const { i, j } = hexBinOf(event.clientX - rect.left, event.clientY - rect.top, r.value)
  return binIndex.value.get(`${i},${j}`) ?? -1
}
function onPointer(event: PointerEvent): void {
  const k = binAt(event)
  if (k < 0) {
    clearHover()
    return
  }
  const rect = (event.currentTarget as Element).getBoundingClientRect()
  show(k, event.clientX - rect.left + M.l, event.clientY - rect.top + M.t)
}
function emitClick(k: number): void {
  const b = bins.value[k]
  const ev = binEvent(b)
  if (!b || !ev) return
  select(selectedKey.value === b.key ? null : b.key)
  emit('bin-click', ev)
}
function onClick(event: MouseEvent): void {
  const k = binAt(event)
  if (k < 0) {
    select(null)
    return
  }
  const rect = (event.currentTarget as Element).getBoundingClientRect()
  // 觸控沒有 pointermove，點一下也要顯示提示
  show(k, event.clientX - rect.left + M.l, event.clientY - rect.top + M.t)
  emitClick(k)
}
function showAt(k: number): void {
  const b = bins.value[k]
  if (!b) return
  show(k, b.cx + M.l, b.cy + M.t)
}
const KEY_DIR: Record<string, HexDirection> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
function onKeydown(event: KeyboardEvent): void {
  const n = bins.value.length
  if (!n) return
  let k = active.value
  const dir = KEY_DIR[event.key]
  if (dir) k = k < 0 ? (selBin.value ? (binIndex.value.get(selBin.value.key) ?? 0) : 0) : hexStep(bins.value, k, dir)
  else if (event.key === 'Home') k = 0
  else if (event.key === 'End') k = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && k >= 0) {
    event.preventDefault()
    emitClick(k)
    return
  } else if (event.key === 'Escape') {
    if (active.value >= 0) clearHover()
    else select(null)
    return
  } else return
  event.preventDefault()
  showAt(k)
}
watch(bins, () => {
  if (active.value >= bins.value.length) clearHover()
})

// ✅ 格子間距（給外部對齊用）
const geometry = computed(() => hexGeometry(r.value))

defineExpose({
  /** 所有畫出來的格子（依點數由多到少），含格子裡的資料 */
  bins: () => bins.value.map((b) => binEvent(b)).filter((e): e is HexbinBinEvent => e !== null),
  /** 選取的格子裡的資料 */
  selectedItems: () => selectedEvent.value?.items ?? [],
  /** 六角格的橫向、縱向間距（px） */
  geometry: () => geometry.value,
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
</style>
