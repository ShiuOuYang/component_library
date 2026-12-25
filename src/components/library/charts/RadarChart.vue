<template>
  <div class="radar-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!props.axes.length || !props.series.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">
        {{ props.emptyText ?? i18n.radar.empty }}
      </p>
      <svg
        v-else
        :width="effectiveWidth"
        :height="effectiveHeight"
        class="rc-svg block overflow-visible"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @mouseleave="clearHover"
        @keydown="onKeydown"
        @blur="clearHover"
      >
        <!-- 網格：同心多邊形 + 軸線 -->
        <g :style="{ stroke: chartTheme.grid }" fill="none">
          <polygon v-for="lv in levelRatios" :key="lv" :points="ringPoints(lv)" />
          <line
            v-for="(a, i) in props.axes"
            :key="a.key"
            :x1="cx"
            :y1="cy"
            :x2="axisEnd(i).x"
            :y2="axisEnd(i).y"
            :style="activeAxis === i ? { stroke: chartTheme.accent } : undefined"
            :stroke-width="activeAxis === i ? 2 : 1"
            :data-spoke="a.key"
          />
        </g>
        <!-- 軸名稱 -->
        <g>
          <text
            v-for="(a, i) in props.axes"
            :key="a.key"
            :x="labelPos(i).x"
            :y="labelPos(i).y"
            :text-anchor="labelAnchor(i, props.axes.length)"
            dy="0.35em"
            font-size="12"
            :font-weight="activeAxis === i ? 600 : undefined"
            class="cursor-pointer"
            :style="{ fill: chartTheme.text }"
            :data-axis-label="a.key"
            @mouseenter="onAxisEnter(i)"
            @click="emitAxis(i)"
          >
            <title v-if="axisNames[i].full">{{ axisNames[i].full }}</title>{{ axisNames[i].text }}<tspan v-if="a.lowerIsBetter" font-size="10" :style="{ fill: chartTheme.textMuted }"> ↓</tspan>
          </text>
        </g>
        <!-- 目標：虛線多邊形 -->
        <path
          v-if="targetPoly"
          :d="targetPoly.path"
          fill="none"
          stroke-width="1.5"
          stroke-dasharray="5 4"
          :style="{ stroke: chartTheme.text }"
          pointer-events="none"
          data-target
        />
        <!-- 系列：多邊形 -->
        <g v-for="s in shown" :key="s.series.name" :style="{ opacity: dimmed(s.series.name) ? 0.15 : 1 }" class="transition-opacity" :data-series-group="s.series.name">
          <path
            :d="s.poly.path"
            :style="{ fill: s.color, fillOpacity: props.fillOpacity, stroke: s.color }"
            :stroke-width="focusSeries === s.series.name ? 3 : 2"
            stroke-linejoin="round"
            :data-series="s.series.name"
          />
        </g>
        <!-- 滑鼠目標：每一軸左右各半格的扇形（指到軸附近就算；蓋在多邊形上面，多邊形內部也能比較各系列） -->
        <g aria-hidden="true">
          <path
            v-for="(a, i) in props.axes"
            :key="`hit-${a.key}`"
            :d="wedgePath(i)"
            fill="transparent"
            class="cursor-pointer"
            :data-axis-hit="a.key"
            @mouseenter="onAxisEnter(i)"
            @click="emitAxis(i)"
          />
        </g>
        <!-- 系列：點（在扇形上面，滑過單一點看該系列） -->
        <g v-for="s in shown" :key="`pts-${s.series.name}`" :style="{ opacity: dimmed(s.series.name) ? 0.15 : 1 }" class="transition-opacity" :data-series-points="s.series.name">
          <circle
            v-for="pt in s.poly.points.filter((p) => p.ratio !== null)"
            :key="pt.axis.key"
            :cx="pt.x"
            :cy="pt.y"
            :r="activeAxisKey === pt.axis.key ? 5.5 : 4"
            :style="{ fill: s.color, stroke: chartTheme.surface }"
            stroke-width="1.5"
            class="cursor-pointer"
            :data-point="`${s.series.name}|${pt.axis.key}`"
            @mouseenter="onPointEnter(s.series.name, pt.axis.key)"
            @click="emitPoint(s.series.name, pt.axis.key)"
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
          <div v-for="(line, i) in tip.lines" :key="i" :class="i === 0 ? 'font-medium' : 'flex items-center gap-1.5 text-content-secondary'" :data-tip-line="i">
            <span v-if="line.color" class="inline-block size-2 rounded-full" :style="{ background: line.color }" aria-hidden="true"></span>
            <span>{{ line.text }}</span>
            <span v-if="line.below" class="font-medium" :style="{ color: chartTheme.danger }">▼ {{ i18n.radar.belowTarget }}</span>
          </div>
        </div>
      </slot>
    </div>

    <!-- 圖例：點了顯示 / 隱藏，滑過突顯 -->
    <div v-if="props.showLegend && props.series.length > 0" class="flex flex-wrap items-center justify-center gap-1.5 pointer-coarse:gap-y-2" role="group" :aria-label="i18n.radar.legend">
      <button
        v-for="(s, i) in props.series"
        :key="s.name"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border border-stroke-default px-2.5 py-0.5 text-xs transition-colors hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        :class="hidden.has(s.name) ? 'text-content-tertiary line-through' : 'text-content-primary'"
        :aria-pressed="!hidden.has(s.name)"
        @click="toggle(s.name)"
        @mouseenter="hover = { series: s.name, axis: null }"
        @mouseleave="hover = null"
        @focus="hover = { series: s.name, axis: null }"
        @blur="hover = null"
      >
        <span class="h-2.5 w-2.5 rounded-full" :style="{ background: colorOf(s, i) }" aria-hidden="true"></span>{{ s.name }}
      </button>
      <span v-if="targetPoly" class="inline-flex items-center gap-1.5 px-1 text-xs text-content-secondary" data-target-legend>
        <svg width="16" height="6" aria-hidden="true"><line x1="0" y1="3" x2="16" y2="3" stroke-dasharray="4 3" stroke-width="1.5" :style="{ stroke: chartTheme.text }" /></svg>{{ targetName }}
      </span>
    </div>

    <!-- 給螢幕閱讀器的資料表 -->
    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.radar.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.radar.metric }}</th>
            <th v-for="s in props.series" :key="s.name" scope="col">{{ s.name }}</th>
            <th v-if="targetPoly" scope="col">{{ targetName }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in props.axes" :key="a.key">
            <th scope="row">{{ a.lowerIsBetter ? i18n.radar.lowerIsBetterLabel(a.label) : a.label }}</th>
            <td v-for="s in props.series" :key="s.name">{{ valueText(s.values[a.key], a) }}{{ belowTarget(s.values[a.key], a) ? ` ${i18n.radar.belowTarget}` : '' }}</td>
            <td v-if="targetPoly">{{ valueText(props.target?.[a.key], a) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { sideRoom } from './utils/axisLabels'
import { clipNames } from '../shared/textClip'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { labelAnchor, radarPoint, radarRatio, radarScales, seriesPolygon, type RadarAxis, type RadarSeries } from './utils/radar'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * RadarChart —— 雷達圖
 *
 * 用途：同時比較幾個對象在多個指標上的表現 —— 供應商評分（品質 / 交期 / 成本 / 服務）、各線的 OEE 三率、人員技能。
 * 一個對象一個多邊形，「哪一項特別弱」一眼看出來。
 *
 * - 每一軸有自己的範圍（min / max）；不給時從 0 到最大值取整，`max` 可讓所有軸用同一個刻度
 * - lowerIsBetter：越小越好的指標（不良率、交期天數）反轉方向，越好越靠外圈，軸名稱標 ↓
 * - target：每一軸的目標值畫成虛線多邊形；沒達到目標的值在 tooltip 與資料表標「未達目標」
 * - 滑過點看該系列的值；滑過軸（軸線附近的扇形或軸名稱）看所有系列在這一軸的值、該軸加粗
 * - 鍵盤：Tab 進入圖表後 ← → 逐軸（循環）、Home / End、↑ ↓ 切換突顯的系列、Enter 等同點擊、Esc 關閉；目前的值會念出
 * - 滑過圖例突顯該系列，點圖例顯示 / 隱藏（v-model:hidden-series）
 * - 附隱藏的資料表（指標 × 系列）給螢幕閱讀器；圖例按鈕是 aria-pressed 開關
 * - 指標超過 8 個或系列超過 4 個時建議改用長條圖：多邊形會擠在一起看不出差異
 */

/** 一個系列在某一軸的值（事件與 tooltip 用） */
export interface RadarValue {
  series: string
  color: string
  value: number | null
  /** 沒達到目標（沒有 target 時一律 false） */
  belowTarget: boolean
}

/** axis-click / axis-hover / tooltip slot 的內容 */
export interface RadarAxisEvent {
  axis: RadarAxis
  index: number
  /** 只含顯示中的系列 */
  values: RadarValue[]
  target: number | null
}

/** point-click 的內容 */
export interface RadarPointEvent extends RadarValue {
  axis: RadarAxis
}

interface RadarChartProps {
  axes: RadarAxis[]
  series: RadarSeries[]
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 網格圈數 */
  levels?: number
  /** 所有軸共用的最大值（軸自己的 max 優先） */
  max?: number | null
  /** 填色透明度 */
  fillOpacity?: number
  showLegend?: boolean
  valueFormat?: ((value: number, axis: RadarAxis) => string) | null
  /** 每一軸的目標值（依軸的 key）；畫成虛線多邊形 */
  target?: Record<string, number | null | undefined> | null
  /** 目標的名稱（圖例、資料表） */
  targetLabel?: string
  /** 隱藏的系列名稱（v-model:hidden-series） */
  hiddenSeries?: string[]
  /** 滑過或鍵盤選到時顯示 tooltip（關掉時仍可用 tooltip slot） */
  enableTooltip?: boolean
  emptyText?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<RadarChartProps>(), {
  width: 480,
  height: 400,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  levels: 4,
  max: null,
  fillOpacity: 0.18,
  showLegend: true,
  valueFormat: null,
  target: null,
  targetLabel: '',
  hiddenSeries: () => [],
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  /** 圖例切換後目前顯示的系列名稱 */
  (e: 'visibility-change', visible: string[]): void
  (e: 'update:hiddenSeries', hidden: string[]): void
  (e: 'axis-click', payload: RadarAxisEvent): void
  (e: 'axis-hover', payload: RadarAxisEvent | null): void
  (e: 'point-click', payload: RadarPointEvent): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-axis-label], [data-axis-hit], [data-point]' })

// 軸名稱需要的空間：左右較寬（文字橫向）、上下較窄
const LABEL_X = 72
const LABEL_Y = 26
const cx = computed(() => effectiveWidth.value / 2)
const cy = computed(() => effectiveHeight.value / 2)
const radius = computed(() => Math.max(10, Math.min(effectiveWidth.value / 2 - LABEL_X, effectiveHeight.value / 2 - LABEL_Y)))

const hasTarget = computed(() => !!props.target && props.axes.some((a) => Number.isFinite(props.target?.[a.key] ?? NaN)))
// 目標也算進自動範圍，免得目標畫到外圈以外
const scales = computed(() =>
  radarScales(props.axes, hasTarget.value ? [...props.series, { name: '', values: props.target ?? {} }] : props.series, props.max),
)
const levelRatios = computed(() => Array.from({ length: Math.max(1, props.levels) }, (_, i) => (i + 1) / Math.max(1, props.levels)))
const ringPoints = (r: number) => props.axes.map((_, i) => radarPoint(i, props.axes.length, r, radius.value, cx.value, cy.value)).map((p) => `${p.x},${p.y}`).join(' ')
const axisEnd = (i: number) => radarPoint(i, props.axes.length, 1, radius.value, cx.value, cy.value)
const labelPos = (i: number) => radarPoint(i, props.axes.length, 1, radius.value + 12, cx.value, cy.value)
/** 軸名稱：寫到圖的邊緣為止，放不下就截短（「越小越好」的箭頭要留 14px） */
const axisNames = computed(() => {
  const room = props.axes.map((a, i) => sideRoom(labelPos(i).x, labelAnchor(i, props.axes.length), effectiveWidth.value) - (a.lowerIsBetter ? 14 : 0))
  return clipNames(props.axes.map((a) => a.label), room).map((text, i) => ({ text, full: text === props.axes[i].label ? null : props.axes[i].label }))
})
/** 第 i 軸的扇形：從中心到外圈再多一點，左右各半格 */
function wedgePath(i: number): string {
  const n = props.axes.length
  const r = radius.value + 8
  const p = (k: number) => radarPoint(k, n, 1, r, cx.value, cy.value)
  const a = p(i - 0.5)
  const m = p(i)
  const b = p(i + 0.5)
  return n < 2 ? '' : `M${cx.value},${cy.value}L${a.x},${a.y}L${m.x},${m.y}L${b.x},${b.y}Z`
}

const colorOf = (s: RadarSeries, i: number) => s.color ?? chartPalette.categorical[i % chartPalette.categorical.length]
const hidden = ref(new Set<string>(props.hiddenSeries))
watch(
  () => props.hiddenSeries,
  (v) => (hidden.value = new Set(v)),
)
function toggle(name: string): void {
  const next = new Set(hidden.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  hidden.value = next
  emit('visibility-change', props.series.map((s) => s.name).filter((n) => !next.has(n)))
  emit('update:hiddenSeries', [...next])
}
const shown = computed(() =>
  props.series
    .map((s, i) => ({ series: s, color: colorOf(s, i), poly: seriesPolygon(s, props.axes, scales.value, radius.value, cx.value, cy.value) }))
    .filter((s) => !hidden.value.has(s.series.name)),
)
const targetName = computed(() => props.targetLabel || i18n.value.radar.target)
const targetPoly = computed(() =>
  hasTarget.value ? seriesPolygon({ name: '', values: props.target ?? {} }, props.axes, scales.value, radius.value, cx.value, cy.value) : null,
)

// ---- 文字 ----
function valueText(v: number | null | undefined, a: RadarAxis): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  const s = props.valueFormat ? props.valueFormat(v, a) : numberText(v)
  return a.unit ? `${s} ${a.unit}` : s
}
/** 沒達到目標：比較換算後的比例（越小越好的軸已反轉），所以兩種方向都適用 */
function belowTarget(v: number | null | undefined, a: RadarAxis): boolean {
  const t = props.target?.[a.key]
  if (t === null || t === undefined || !Number.isFinite(t)) return false
  const rv = radarRatio(v, scales.value[a.key], a.lowerIsBetter)
  const rt = radarRatio(t, scales.value[a.key], a.lowerIsBetter)
  return rv !== null && rt !== null && rv < rt - 1e-9
}

// ---- 滑過、鍵盤 ----
/** axis 為 null：只突顯系列（滑過多邊形或圖例）；series 為 null：整軸（滑過軸或鍵盤） */
const hover = ref<{ series: string | null; axis: string | null } | null>(null)
const dimmed = (name: string) => !!hover.value?.series && hover.value.series !== name
const activeAxisKey = computed(() => (hover.value && !hover.value.series ? hover.value.axis : null))
const activeAxis = computed(() => (activeAxisKey.value === null ? -1 : props.axes.findIndex((a) => a.key === activeAxisKey.value)))
/** 鍵盤切換的突顯系列 */
const focusSeries = computed(() => hover.value?.series ?? null)
const liveText = ref('')

function axisEvent(i: number): RadarAxisEvent | null {
  const a = props.axes[i]
  if (!a) return null
  const t = props.target?.[a.key]
  return {
    axis: a,
    index: i,
    values: shown.value.map((s) => {
      const v = s.series.values[a.key]
      const value = v === null || v === undefined || !Number.isFinite(v) ? null : v
      return { series: s.series.name, color: s.color, value, belowTarget: belowTarget(value, a) }
    }),
    target: t === null || t === undefined || !Number.isFinite(t) ? null : t,
  }
}
function axisSpeech(ev: RadarAxisEvent, only: string | null): string {
  const r = i18n.value.radar
  const parts = ev.values
    .filter((v) => !only || v.series === only)
    .map((v) => `${r.point(v.series, valueText(v.value, ev.axis))}${v.belowTarget ? ` ${r.belowTarget}` : ''}`)
  if (ev.target !== null) parts.push(r.point(targetName.value, valueText(ev.target, ev.axis)))
  return r.axisValues(ev.axis.label, parts.join(r.listSep))
}

/** 外面現在知道的是哪一軸。🔧 停在點上、或那一軸不見了，離開時也要通知 */
let told: string | null = null
function tellAxis(key: string | null): void {
  if (key === told) return
  told = key
  emit('axis-hover', key === null ? null : axisEvent(props.axes.findIndex((a) => a.key === key)))
}
function onAxisEnter(i: number): void {
  const a = props.axes[i]
  if (!a) return
  hover.value = { series: null, axis: a.key }
  tellAxis(a.key)
}
function onPointEnter(series: string, axis: string): void {
  hover.value = { series, axis }
  tellAxis(axis)
}
function clearHover(): void {
  hover.value = null
  tellAxis(null)
}
function emitAxis(i: number): void {
  const ev = axisEvent(i)
  if (ev) emit('axis-click', ev)
}
function emitPoint(series: string, axisKey: string): void {
  const i = props.axes.findIndex((a) => a.key === axisKey)
  const v = axisEvent(i)?.values.find((x) => x.series === series)
  if (v) emit('point-click', { ...v, axis: props.axes[i] })
}

/** 鍵盤：目前的軸與突顯的系列分開記，← → 換軸時保留系列 */
const kbSeries = ref<string | null>(null)
function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const n = props.axes.length
  if (!n) return
  const cur = activeAxis.value >= 0 ? activeAxis.value : hover.value?.axis ? props.axes.findIndex((a) => a.key === hover.value!.axis) : -1
  let next = cur
  if (e.key === 'ArrowRight') next = cur < 0 ? 0 : (cur + 1) % n
  else if (e.key === 'ArrowLeft') next = cur < 0 ? n - 1 : (cur - 1 + n) % n
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const names = shown.value.map((s) => s.series.name)
    if (!names.length) return
    // null（全部）→ 第一個 → … → 最後一個 → null
    const order: (string | null)[] = [null, ...names]
    const k = order.indexOf(kbSeries.value)
    kbSeries.value = order[(k + (e.key === 'ArrowDown' ? 1 : order.length - 1)) % order.length]
    if (cur < 0) next = 0
  } else if (e.key === 'Enter' || e.key === ' ') {
    if (cur < 0) return
    e.preventDefault()
    if (kbSeries.value) emitPoint(kbSeries.value, props.axes[cur].key)
    else emitAxis(cur)
    return
  } else if (e.key === 'Escape') {
    if (kbSeries.value === null && !hover.value) return
    e.preventDefault()
    kbSeries.value = null
    clearHover()
    return
  } else return
  e.preventDefault()
  // 🔧 系列被隱藏了就回到「全部」
  if (kbSeries.value && !shown.value.some((s) => s.series.name === kbSeries.value)) kbSeries.value = null
  const key = props.axes[next].key
  hover.value = kbSeries.value ? { series: kbSeries.value, axis: key } : { series: null, axis: key }
  const ev = axisEvent(next)
  if (ev) liveText.value = axisSpeech(ev, kbSeries.value)
  tellAxis(key)
}

// ---- tooltip ----
type TipLine = { text: string; color?: string; below?: boolean }
const tooltipData = computed<RadarAxisEvent | null>(() => {
  const h = hover.value
  if (!h?.axis) return null
  const i = props.axes.findIndex((a) => a.key === h.axis)
  const ev = axisEvent(i)
  if (!ev) return null
  return h.series ? { ...ev, values: ev.values.filter((v) => v.series === h.series) } : ev
})
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const ev = tooltipData.value
  if (!ev) return null
  const h = hover.value!
  const r = i18n.value.radar
  let lines: TipLine[]
  let anchor: { x: number; y: number }
  if (h.series) {
    // 單一系列的一個點：沿用原本的兩行（系列、軸：值）
    const v = ev.values[0]
    const s = shown.value.find((x) => x.series.name === h.series)
    const pt = s?.poly.points.find((p) => p.axis.key === h.axis)
    if (!v || !pt) return null
    lines = [{ text: h.series }, { text: r.point(ev.axis.label, valueText(v.value, ev.axis)), below: v.belowTarget }]
    anchor = pt
  } else {
    lines = [
      { text: ev.axis.label },
      ...ev.values.map((v) => ({ text: r.point(v.series, valueText(v.value, ev.axis)), color: shown.value.find((s) => s.series.name === v.series)?.color, below: v.belowTarget })),
      ...(ev.target !== null ? [{ text: r.point(targetName.value, valueText(ev.target, ev.axis)) }] : []),
    ]
    anchor = axisEnd(ev.index)
  }
  return { lines, style: tooltipPlacement(anchor.x, anchor.y, effectiveWidth.value, effectiveHeight.value) }
})
// 🔧 軸或系列改變時，hover 指向的東西可能不在了
watch([() => props.axes, shown], () => {
  const h = hover.value
  if (!h) return
  if ((h.axis && !props.axes.some((a) => a.key === h.axis)) || (h.series && !shown.value.some((s) => s.series.name === h.series))) clearHover()
})

const ariaLabel = computed(
  () => `${i18n.value.radar.ariaLabel(props.title || i18n.value.radar.title, props.axes.map((a) => a.label), props.series.map((s) => s.name))}${i18n.value.radar.keyHint}`,
)
</script>

<style scoped>
.rc-svg {
  outline: none;
}

.rc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
