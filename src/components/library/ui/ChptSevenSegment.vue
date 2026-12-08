<template>
  <span
    role="img"
    :aria-label="spoken"
    class="chpt-seven-segment inline-flex max-w-full items-end gap-[0.15em] align-middle"
    :class="[colorClass, props.panel ? PANEL_CLASS : '', blinking ? 'chpt-seven-segment--blink' : '']"
    :style="rootStyle"
    data-seven-segment
    :data-overflow="overflow ? '' : undefined"
  >
    <svg
      :viewBox="`0 0 ${layout.width} ${VIEW_H}`"
      :width="(layout.width / VIEW_H) * props.size"
      :height="props.size"
      class="block max-w-full shrink"
      aria-hidden="true"
      focusable="false"
    >
      <g :transform="props.italic ? `translate(${SKEW_PAD} 0) skewX(-${SKEW_DEG})` : undefined">
        <g v-for="(cell, i) in layout.cells" :key="i" :transform="`translate(${cell.x} 0)`" :data-seg-cell="cell.kind">
          <template v-if="cell.kind === 'digit'">
            <polygon
              v-for="seg in SEGMENTS"
              v-show="props.dim || isOn(cell.segments, seg.bit)"
              :key="seg.name"
              :points="seg.points"
              :fill-opacity="isOn(cell.segments, seg.bit) ? 1 : offOpacity"
              fill="currentColor"
              :data-seg="seg.name"
              :data-on="isOn(cell.segments, seg.bit) ? '' : undefined"
            />
            <circle
              v-if="layout.dots"
              v-show="props.dim || cell.dot"
              :cx="DOT_X"
              :cy="BOTTOM"
              :r="STROKE / 2 + 0.5"
              fill="currentColor"
              :fill-opacity="cell.dot ? 1 : offOpacity"
              data-seg="dp"
              :data-on="cell.dot ? '' : undefined"
            />
          </template>
          <template v-else>
            <circle :cx="COLON_W / 2" :cy="32" :r="STROKE / 2 + 0.5" fill="currentColor" :fill-opacity="colonOn ? 1 : offOpacity" data-seg="colon" />
            <circle :cx="COLON_W / 2" :cy="68" :r="STROKE / 2 + 0.5" fill="currentColor" :fill-opacity="colonOn ? 1 : offOpacity" data-seg="colon" />
          </template>
        </g>
      </g>
    </svg>
    <span v-if="props.unit" class="shrink-0 font-semibold leading-none" :style="{ fontSize: `${Math.max(10, props.size * 0.32)}px` }" aria-hidden="true" data-seven-unit>{{ props.unit }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useLocale } from '../shared/config'
import { usePrefersReducedMotion } from '../shared/useMediaQuery'
import { SEGMENT_NAMES, formatSegmentValue, parseSegmentText, segmentDigitCount } from '../shared/sevenSegment'

/**
 * ChptSevenSegment（CHPT 主題） - 七段顯示器
 *
 * 看板、儀表上的數字：溫度、計數、倒數、節拍、壓力值。像實體的 LED 儀表一樣，
 * 未點亮的段位淡淡顯示（`dim`），位數固定時數字跳動不會讓版面晃。
 * - `value` 可給數字或文字（'12:34'、'E-01'、'---'）；`digits` 固定位數靠右對齊，超出時顯示 '----'
 * - `decimals` 小數位數、`pad="zero"` 補 0；'.' 畫在前一格的小數點、':' 是冒號（`colonBlink` 每秒閃）
 * - `tone` 顏色（跟著主題）或 `color` 自訂色；`panel` 黑底面板（真的 LED 看板）；`blink` 整個閃（異常、超限）
 * - 元件是 role="img"，名稱是 label + 數值 + 單位（不唸補齊用的空白）；減少動態效果時不閃爍
 */

type SevenSegmentTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'

interface ChptSevenSegmentProps {
  /** 要顯示的數值或文字；null / NaN 顯示 '-' */
  value?: number | string | null
  /** 固定位數（不含小數點與冒號） */
  digits?: number
  /** 數字的小數位數 */
  decimals?: number
  /** 左邊補空白或 0 */
  pad?: 'blank' | 'zero'
  /** 高度（px） */
  size?: number
  tone?: SevenSegmentTone
  /** 自訂顏色（CSS 色值），優先於 tone */
  color?: string
  /** 顯示未點亮的段位 */
  dim?: boolean
  /** 斜體（實體 LED 的樣子） */
  italic?: boolean
  /** 黑底面板 */
  panel?: boolean
  /** 整個閃爍 */
  blink?: boolean
  /** 冒號每秒閃一次（時鐘） */
  colonBlink?: boolean
  /** 單位（°C、pcs），顯示在右下 */
  unit?: string
  /** 無障礙名稱的前綴（例如「爐溫」） */
  label?: string
}

const props = withDefaults(defineProps<ChptSevenSegmentProps>(), {
  value: null,
  digits: undefined,
  decimals: undefined,
  pad: 'blank',
  size: 48,
  tone: 'neutral',
  color: '',
  dim: true,
  italic: true,
  panel: false,
  blink: false,
  colonBlink: false,
  unit: '',
  label: '',
})

const i18n = useLocale()
const t = computed(() => i18n.value.sevenSegment)

// ---- 幾何（viewBox 高 100）----
const VIEW_H = 100
const STROKE = 10
const LEFT = 8
const RIGHT = 48
const TOP = 7
const MID = 50
const BOTTOM = 93
const GAP = 1.5
const DOT_X = RIGHT + 9
const DIGIT_W = 56
const DIGIT_DOT_W = 64
const COLON_W = 22
const SKEW_DEG = 8
const SKEW_PAD = Math.ceil(Math.tan((SKEW_DEG * Math.PI) / 180) * VIEW_H)

const h = STROKE / 2
const pts = (list: number[][]) => list.map(([x, y]) => `${x},${y}`).join(' ')
const hSeg = (x1: number, x2: number, y: number) =>
  pts([[x1, y], [x1 + h, y - h], [x2 - h, y - h], [x2, y], [x2 - h, y + h], [x1 + h, y + h]])
const vSeg = (x: number, y1: number, y2: number) =>
  pts([[x, y1], [x + h, y1 + h], [x + h, y2 - h], [x, y2], [x - h, y2 - h], [x - h, y1 + h]])

const GEOMETRY: Record<string, string> = {
  a: hSeg(LEFT + GAP, RIGHT - GAP, TOP),
  b: vSeg(RIGHT, TOP + GAP, MID - GAP),
  c: vSeg(RIGHT, MID + GAP, BOTTOM - GAP),
  d: hSeg(LEFT + GAP, RIGHT - GAP, BOTTOM),
  e: vSeg(LEFT, MID + GAP, BOTTOM - GAP),
  f: vSeg(LEFT, TOP + GAP, MID - GAP),
  g: hSeg(LEFT + GAP, RIGHT - GAP, MID),
}
const SEGMENTS = SEGMENT_NAMES.map((name, bit) => ({ name, bit, points: GEOMETRY[name] }))
const isOn = (segments: number, bit: number) => (segments & (1 << bit)) !== 0

// ---- 內容 ----
const text = computed(() =>
  formatSegmentValue(props.value, { digits: props.digits, decimals: props.decimals, pad: props.pad }),
)
const missing = computed(
  () => props.value === null || props.value === undefined || props.value === '' || (typeof props.value === 'number' && !Number.isFinite(props.value)),
)
const overflow = computed(() => {
  if (missing.value || !props.digits) return false
  const raw = formatSegmentValue(props.value, { decimals: props.decimals })
  return segmentDigitCount(raw) > props.digits
})

const layout = computed(() => {
  const cells = parseSegmentText(text.value)
  const dots = cells.some((c) => c.kind === 'digit' && c.dot)
  let x = 0
  const placed = cells.map((cell) => {
    const at = x
    x += cell.kind === 'colon' ? COLON_W : dots ? DIGIT_DOT_W : DIGIT_W
    return { ...cell, x: at }
  })
  return { cells: placed, dots, width: Math.max(1, x + (props.italic ? SKEW_PAD : 0) + 2) }
})

const spoken = computed(() => {
  const value = missing.value ? t.value.noValue : overflow.value ? t.value.overflow : text.value.trim()
  return [props.label, value, missing.value || overflow.value ? '' : props.unit].filter(Boolean).join(' ')
})

const offOpacity = computed(() => (props.panel ? 0.14 : 0.1))

const PANEL_CLASS = 'rounded-md bg-neutral-950 px-[0.4em] py-[0.3em]' // theme-ok：實體 LED 面板兩個主題都是黑底
const TONES: Record<SevenSegmentTone, [string, string]> = {
  neutral: ['text-content-primary', 'text-neutral-100'], // theme-ok：panel 是固定黑底的 LED 面板
  accent: ['text-accent', 'text-primary-400'],
  success: ['text-success', 'text-success-400'],
  warning: ['text-warning', 'text-warning-400'],
  danger: ['text-danger', 'text-danger-500'],
  info: ['text-info', 'text-info-400'],
}
const colorClass = computed(() => (props.color ? '' : (TONES[props.tone] ?? TONES.neutral)[props.panel ? 1 : 0]))
const rootStyle = computed(() => (props.color ? { color: props.color } : undefined))

// ---- 閃爍 ----
const reduceMotion = usePrefersReducedMotion()
const blinking = computed(() => props.blink && !reduceMotion.value)
const colonOn = ref(true)
let colonTimer: ReturnType<typeof setInterval> | undefined
watch(
  () => props.colonBlink && !reduceMotion.value,
  (on) => {
    clearInterval(colonTimer)
    colonOn.value = true
    if (on) colonTimer = setInterval(() => (colonOn.value = !colonOn.value), 500)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(colonTimer))
</script>

<style scoped>
.chpt-seven-segment--blink {
  animation: chpt-seven-segment-blink 1s steps(1, end) infinite;
}
@keyframes chpt-seven-segment-blink {
  50% {
    opacity: 0.15;
  }
}
@media (prefers-reduced-motion: reduce) {
  .chpt-seven-segment--blink {
    animation: none;
  }
}
</style>
