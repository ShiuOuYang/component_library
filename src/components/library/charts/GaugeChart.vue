<template>
  <div class="gauge-chart" :class="{ 'flex max-h-full flex-col': autoResize }" :style="containerStyle">
    <!-- 自動大小：寬度撐滿；容器有固定高度時不超出（max-h-full），等比例縮小 -->
    <svg
      ref="svgRef"
      :class="{ 'min-h-0': autoResize }"
      :viewBox="`0 0 ${VB_W} ${geometry.height}`"
      :width="autoResize ? '100%' : width"
      :height="autoResize ? undefined : (width * geometry.height) / VB_W"
      role="meter"
      :aria-label="title || i18n.gauge.title"
      :aria-valuemin="min"
      :aria-valuemax="max"
      :aria-valuenow="hasValue ? (value as number) : undefined"
      :aria-valuetext="ariaValueText"
    >
      <g :transform="`translate(${CX}, ${geometry.cy})`">
        <!-- 區間（外圈細環）：看得出門檻在哪 -->
        <g v-if="showBands && bandArcs.length" class="gauge-bands" aria-hidden="true">
          <path v-for="b in bandArcs" :key="b.key" :d="b.d" :style="{ fill: b.color }" />
        </g>
        <!-- 軌道：同色系的淡色，整條都看得出是哪個狀態 -->
        <path class="gauge-track" :d="trackPath" :style="{ fill: fillColor }" />
        <path v-if="valuePath" class="gauge-value" :d="valuePath" :style="{ fill: fillColor }" />
        <!-- 前一次的數值：弧外的小三角 -->
        <path v-if="previousMark" class="gauge-previous" :d="previousMark" aria-hidden="true" data-previous />

        <!-- 目標：弧上的刻度；文字放在中央（放弧外面在窄卡片裡會被切掉） -->
        <g v-if="targetView" class="gauge-target">
          <line :x1="targetView.x1" :y1="targetView.y1" :x2="targetView.x2" :y2="targetView.y2" aria-hidden="true" />
          <text x="0" :y="geometry.targetY" text-anchor="middle" dominant-baseline="central" aria-hidden="true" data-target-label>{{ targetView.label }}</text>
          <template v-if="draggableTarget">
            <line class="gauge-target-hit" :x1="targetView.x1" :y1="targetView.y1" :x2="targetView.x2" :y2="targetView.y2" aria-hidden="true" @pointerdown="onTargetDown" @touchmove.prevent />
            <circle
              class="gauge-target-handle"
              :cx="targetView.x2"
              :cy="targetView.y2"
              r="5"
              role="slider"
              tabindex="0"
              :aria-label="i18n.gauge.targetHandle"
              :aria-valuemin="domainMin"
              :aria-valuemax="domainMax"
              :aria-valuenow="targetLocal ?? undefined"
              :aria-valuetext="targetLocal === null ? undefined : fmt(targetLocal)"
              data-target-handle
              @pointerdown="onTargetDown"
              @touchmove.prevent
              @keydown="onTargetKey"
            />
          </template>
        </g>
        <text v-if="deltaText" class="gauge-delta" x="0" :y="geometry.deltaY" text-anchor="middle" dominant-baseline="central" data-delta>{{ deltaText }}</text>

        <!-- 中央數值 -->
        <text class="gauge-value-text" x="0" :y="geometry.valueY" text-anchor="middle" dominant-baseline="central">
          {{ valueText }}<tspan v-if="unit && hasValue" class="gauge-unit" dx="2">{{ unit }}</tspan>
        </text>
        <text v-if="title" class="gauge-title" x="0" :y="geometry.titleY" text-anchor="middle" dominant-baseline="central">{{ title }}</text>

        <!-- 狀態：圖示 + 文字（不能只靠顏色） -->
        <g v-if="currentBand?.label" class="gauge-status" :transform="`translate(${-statusWidth / 2}, ${geometry.statusY})`">
          <g :style="{ color: fillColor }" aria-hidden="true">
            <circle v-if="currentBand.status !== 'warning'" cx="6" cy="0" r="6" fill="currentColor" />
            <path v-else d="M6,-6 L12,5 L0,5 Z" fill="currentColor" />
            <path v-if="currentBand.status === 'good'" d="M3,0 L5.2,2.2 L9,-2" class="gauge-icon-stroke" />
            <path v-else-if="currentBand.status === 'critical'" d="M3.5,-2.5 L8.5,2.5 M8.5,-2.5 L3.5,2.5" class="gauge-icon-stroke" />
            <path v-else-if="currentBand.status === 'warning'" d="M6,-2.5 L6,1.2 M6,3 L6,3.2" class="gauge-icon-stroke" />
          </g>
          <text x="17" y="0" dominant-baseline="central">{{ currentBand.label }}</text>
        </g>

        <!-- 兩端的最小、最大值 -->
        <template v-if="showMinMax">
          <text class="gauge-minmax" :x="geometry.startX" :y="geometry.endY + 14" text-anchor="middle">{{ fmt(min) }}</text>
          <text class="gauge-minmax" :x="-geometry.startX" :y="geometry.endY + 14" text-anchor="middle">{{ fmt(max) }}</text>
        </template>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette } from './chartTheme'
import { usePointerDrag } from './composables/usePointerDrag'
import { estimateTextWidth } from './utils/chartText'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * GaugeChart —— 儀表（單一數值對照目標或區間）
 *
 * - 填色代表目前落在哪個區間（例如未達標 / 注意 / 達標），軌道是同色的淡色
 * - 狀態一定同時顯示圖示與文字，不只靠顏色
 * - 外圈細環標出各區間的範圍；target 畫出目標刻度
 * - 用 viewBox 縮放：autoResize 時寬度跟著容器，高度依比例
 */

/** 區間；from 是前一個區間的 to（第一個從 min 開始） */
export interface GaugeBand {
  /** 區間上限（含） */
  to: number
  /** 顏色；未指定時依 status，再沒有就用類別色第 1 號 */
  color?: string
  /** 狀態文字（例如「達標」）；有給才會顯示 */
  label?: string
  /** 狀態：決定預設顏色與圖示 */
  status?: 'good' | 'warning' | 'critical'
}

interface GaugeChartProps {
  // === 基礎配置 ===
  /** 寬度（px）；高度依掃描角度自動算 */
  width?: number
  /** 寬度跟著容器（高度依比例） */
  autoResize?: boolean

  // === 數據配置 ===
  value: number | null
  min?: number
  max?: number

  // === 區間配置 ===
  /** 由小到大的區間 */
  bands?: GaugeBand[] | null
  /** 目標值（畫一條刻度） */
  target?: number | null
  targetLabel?: string

  // === 元素樣式配置 ===
  /** 掃描角度（度）：180 是半圓，240 是常見的儀表 */
  sweep?: number
  /** 弧的粗細（以 200 寬為基準） */
  thickness?: number

  // === 視覺配置 ===
  /** 數值下方的名稱（也是讀螢幕的名稱） */
  title?: string
  /** 單位（接在數值後面，例如 %、pcs） */
  unit?: string
  valueFormat?: ((value: number) => string) | null
  showMinMax?: boolean
  /** 外圈顯示各區間 */
  showBands?: boolean

  // === 互動配置 ===
  /** 可拖曳目標刻度或用方向鍵調整（搭配 v-model:target） */
  draggableTarget?: boolean
  /** 調整目標的步距；不給時為範圍的 1% */
  targetStep?: number | null
  /** 前一次的數值：弧外畫小三角，數值下方顯示變化 */
  previous?: number | null
  /** 目標文字後面加上與目標的差 */
  showGap?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<GaugeChartProps>(), {
  width: 200,
  autoResize: false,
  min: 0,
  max: 100,
  bands: null,
  target: null,
  targetLabel: undefined,
  sweep: 240,
  thickness: 14,
  title: '',
  unit: '',
  valueFormat: null,
  showMinMax: true,
  showBands: true,
  draggableTarget: false,
  targetStep: null,
  previous: null,
  showGap: false,
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  /** 拖曳放開或方向鍵調整目標 */
  'update:target': [value: number]
}>()

// === 目標（本地副本：拖曳中即時更新，放開才送出） ===
const targetLocal = ref<number | null>(props.target ?? null)
let dragging = false
watch(
  () => props.target,
  (v) => {
    if (!dragging) targetLocal.value = v ?? null
  },
)
const hasTarget = computed(() => targetLocal.value !== null && Number.isFinite(targetLocal.value))
const hasPrevious = computed(() => props.previous !== null && props.previous !== undefined && Number.isFinite(props.previous))

/** viewBox 的寬度與圓心 x */
const VB_W = 200
const CX = VB_W / 2
const R = 72

const containerStyle = computed(() => (props.autoResize ? { width: '100%' } : { width: `${props.width}px` }))

const hasValue = computed(() => props.value !== null && props.value !== undefined && Number.isFinite(props.value))

/** 掃描角度夾在 90～300 度 */
const half = computed(() => (Math.min(300, Math.max(90, props.sweep)) / 2) * (Math.PI / 180))

/** 依掃描角度算圓心與高度：中央的幾行文字、兩端標籤都要放得下 */
const geometry = computed(() => {
  const cy = R + (hasPrevious.value ? 16 : 10) // 上方留給外圈區間（有前次標記時多留一點）
  const endY = -R * Math.cos(half.value) // 弧端點相對圓心的 y（> 0 在圓心下方）
  const valueY = half.value > Math.PI / 2 ? 0 : -16 // 半圓時數值往上放
  // 數值下方依序：名稱、狀態、目標（有才佔一行）
  let y = valueY + 4
  const titleY = (y += props.title ? 18 : 0)
  const statusY = (y += props.bands?.some((b) => b.label) ? 18 : 0)
  const targetY = (y += hasTarget.value ? 16 : 0)
  const deltaY = (y += hasPrevious.value && hasValue.value ? 14 : 0)
  const bottom = Math.max(y + 12, endY + 22)
  return { cy, endY, valueY, titleY, statusY, targetY, deltaY, startX: R * Math.sin(-half.value), height: Math.ceil(cy + bottom) }
})

const domainMin = computed(() => Math.min(props.min, props.max))
const domainMax = computed(() => (props.max === props.min ? props.min + 1 : Math.max(props.min, props.max)))

const angle = computed(() =>
  d3.scaleLinear().domain([domainMin.value, domainMax.value]).range([-half.value, half.value]).clamp(true)
)

const innerR = computed(() => R - props.thickness)

const arc = d3.arc<{ startAngle: number; endAngle: number }>().cornerRadius(2)

const trackPath = computed(
  () => arc.innerRadius(innerR.value).outerRadius(R)({ startAngle: -half.value, endAngle: half.value }) ?? ''
)

const valuePath = computed(() => {
  if (!hasValue.value) return ''
  const end = angle.value(props.value as number)
  if (end <= -half.value) return ''
  return arc.innerRadius(innerR.value).outerRadius(R)({ startAngle: -half.value, endAngle: end }) ?? ''
})

// === 區間 ===

const STATUS_COLOR = { good: chartPalette.good, warning: chartPalette.warning, critical: chartPalette.critical }

const sortedBands = computed(() => [...(props.bands ?? [])].filter((b) => Number.isFinite(b.to)).sort((a, b) => a.to - b.to))

function bandColor(b: GaugeBand): string {
  return b.color || (b.status ? STATUS_COLOR[b.status] : chartPalette.primary)
}

/** 目前數值落在哪個區間（超過最後一個區間時算最後一個） */
const currentBand = computed<GaugeBand | null>(() => {
  if (!hasValue.value || !sortedBands.value.length) return null
  const v = props.value as number
  return sortedBands.value.find((b) => v <= b.to) ?? sortedBands.value[sortedBands.value.length - 1]
})

const fillColor = computed(() => (currentBand.value ? bandColor(currentBand.value) : chartPalette.primary))

const bandArcs = computed(() => {
  const ring = d3.arc<{ startAngle: number; endAngle: number }>().innerRadius(R + 3).outerRadius(R + 6)
  let from = domainMin.value
  return sortedBands.value.map((b, i) => {
    const a0 = angle.value(from)
    const a1 = angle.value(b.to)
    from = b.to
    return { key: `${i}-${b.to}`, d: a1 > a0 ? (ring({ startAngle: a0, endAngle: a1 }) ?? '') : '', color: bandColor(b) }
  })
})

const targetView = computed(() => {
  if (!hasTarget.value) return null
  const tv = targetLocal.value as number
  const a = angle.value(tv)
  const sin = Math.sin(a)
  const cos = Math.cos(a)
  const r0 = innerR.value - 3
  const r1 = R + 8
  return {
    x1: r0 * sin,
    y1: -r0 * cos,
    x2: r1 * sin,
    y2: -r1 * cos,
    label: `${props.targetLabel ?? i18n.value.chart.target} ${fmt(tv)}${props.showGap && hasValue.value ? i18n.value.gauge.gap(signed((props.value as number) - tv)) : ''}`,
  }
})

/** 前一次數值的小三角（尖端朝內） */
const previousMark = computed(() => {
  if (!hasPrevious.value) return ''
  const a = angle.value(props.previous as number)
  const sin = Math.sin(a)
  const cos = Math.cos(a)
  const tip = R + 7
  const base = R + 13
  const w = 3.5
  const bx = base * sin
  const by = -base * cos
  return `M${tip * sin},${-tip * cos}L${bx + w * cos},${by + w * sin}L${bx - w * cos},${by - w * sin}Z`
})

const deltaText = computed(() =>
  hasPrevious.value && hasValue.value ? i18n.value.gauge.vsPrevious(signed((props.value as number) - (props.previous as number))) : ''
)

// === 拖曳與鍵盤調整目標 ===
const svgRef = ref<SVGSVGElement | null>(null)
const step = computed(() => (props.targetStep && props.targetStep > 0 ? props.targetStep : (domainMax.value - domainMin.value) / 100))
/** 對齊步距並夾在範圍內 */
function snap(v: number): number {
  const s = step.value
  const snapped = domainMin.value + Math.round((v - domainMin.value) / s) * s
  return Number(Math.min(domainMax.value, Math.max(domainMin.value, snapped)).toPrecision(12))
}
function valueFromPointer(e: PointerEvent): number | null {
  const svg = svgRef.value
  if (!svg) return null
  const rect = svg.getBoundingClientRect()
  if (!rect.width) return null
  const k = VB_W / rect.width
  const px = (e.clientX - rect.left) * k - CX
  const py = (e.clientY - rect.top) * k - geometry.value.cy
  const a = Math.max(-half.value, Math.min(half.value, Math.atan2(px, -py)))
  return snap(angle.value.invert(a))
}
const { onPointerdown: onTargetDown } = usePointerDrag<{ before: number | null }>({
  threshold: 0,
  start: () => {
    if (!props.draggableTarget) return null
    dragging = true
    return { before: targetLocal.value }
  },
  move: (e) => {
    const v = valueFromPointer(e)
    if (v !== null) targetLocal.value = v
  },
  end: () => {
    dragging = false
    if (targetLocal.value !== null && targetLocal.value !== props.target) emit('update:target', targetLocal.value)
  },
  press: () => {
    dragging = false
  },
  cancel: ({ before }) => {
    dragging = false
    targetLocal.value = before
  },
})
function setTarget(v: number) {
  const next = snap(v)
  targetLocal.value = next
  if (next !== props.target) emit('update:target', next)
}
function onTargetKey(e: KeyboardEvent) {
  if (isShortcut(e)) return
  if (targetLocal.value === null) return
  const big = e.shiftKey ? 10 : 1
  const cur = targetLocal.value
  const map: Record<string, number> = {
    ArrowRight: cur + step.value * big,
    ArrowUp: cur + step.value * big,
    ArrowLeft: cur - step.value * big,
    ArrowDown: cur - step.value * big,
    PageUp: cur + step.value * 10,
    PageDown: cur - step.value * 10,
    Home: domainMin.value,
    End: domainMax.value,
  }
  if (!(e.key in map)) return
  e.preventDefault()
  setTarget(map[e.key])
}
defineExpose({
  /** 目前的目標值（拖曳中為即時值） */
  target: () => targetLocal.value,
  /** 用程式調整目標（對齊步距並送出 update:target） */
  setTarget,
})

// === 文字 ===

function fmt(v: number): string {
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 6, 0, 6)
}
/** 帶正負號的差（負號用 U+2212） */
function signed(d: number): string {
  return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmt(Math.abs(d))}`
}

const valueText = computed(() => (hasValue.value ? fmt(props.value as number) : '—'))

const statusWidth = computed(() => (currentBand.value?.label ? 17 + estimateTextWidth(currentBand.value.label, 12) : 0))

const ariaValueText = computed(() => {
  if (!hasValue.value) return i18n.value.chart.noData
  const sep = i18n.value.chart.clauseSeparator
  const base = `${fmt(props.value as number)}${props.unit}`
  const withBand = currentBand.value?.label ? `${base}${sep}${currentBand.value.label}` : base
  return deltaText.value ? `${withBand}${sep}${deltaText.value}` : withBand
})

onMounted(() => {
  emit('chart-ready', { width: props.width, height: (props.width * geometry.value.height) / VB_W })
})
</script>

<style scoped>
.gauge-chart {
  position: relative;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.gauge-chart svg {
  display: block;
  overflow: visible;
}

/* 軌道是填色的淡色版：同色系，整條都看得出狀態 */
.gauge-track {
  opacity: 0.16;
}

.gauge-bands path {
  opacity: 0.55;
}

.gauge-value-text {
  font-size: 28px;
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.gauge-unit {
  font-size: 14px;
  font-weight: 500;
  fill: rgb(var(--t-content-secondary));
}

.gauge-title {
  font-size: 12px;
  fill: rgb(var(--t-content-secondary));
}

.gauge-status text {
  font-size: 12px;
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.gauge-icon-stroke {
  fill: none;
  stroke: rgb(var(--t-content-on-solid));
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.gauge-target line {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2;
  stroke-linecap: round;
}

.gauge-target-hit {
  stroke: transparent !important;
  stroke-width: 14 !important;
  pointer-events: stroke;
}

.gauge-target-hit,
.gauge-target-handle {
  cursor: grab;
  /* SVG 裡的元素要是 block，touch-action 才有效 */
  display: block;
  touch-action: none;
}

/* 手指沒有滑鼠準：可以抓的範圍加寬 */
@media (pointer: coarse) {
  .gauge-target-hit {
    stroke-width: 32 !important;
  }
}

.gauge-target-handle {
  fill: rgb(var(--t-surface-primary));
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2;
  outline: none;
}

.gauge-target-handle:focus-visible {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 3;
}

.gauge-previous {
  fill: rgb(var(--t-content-tertiary));
}

.gauge-delta {
  font-size: 10px;
  fill: rgb(var(--t-content-secondary));
}

.gauge-target text,
.gauge-minmax {
  font-size: 10px;
  fill: rgb(var(--t-content-tertiary));
}
</style>
