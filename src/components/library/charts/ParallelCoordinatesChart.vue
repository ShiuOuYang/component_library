<template>
  <div class="parallel-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <div v-if="props.title || findText" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <button
        v-if="findText"
        type="button"
        class="rounded-md border border-stroke-default px-2 py-0.5 text-xs text-content-primary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-find-window
        @click="findWindow"
      >{{ findText }}</button>
    </div>
    <p class="sr-only" aria-live="polite" data-live>{{ liveText }}</p>
    <!-- 容器沒有固定高度時高度就是 height（圖是絕對定位，不會把它撐高）。
         🔧 沒開 autoResize 時原本寫 height：在直排的 flex 裡，flex-1 會讓它不算數，高度變成 0，圖蓋到下面的內容 -->
    <div ref="containerRef" class="relative min-h-0 flex-1" :style="{ flexBasis: `${props.height}px` }">
      <p v-if="!props.data.length || props.axes.length < 2" class="flex h-full items-center justify-center text-sm text-content-tertiary">
        {{ props.emptyText ?? i18n.parallel.empty }}
      </p>
      <template v-else>
        <canvas
          v-if="useCanvas"
          ref="canvasRef"
          class="pointer-events-none absolute"
          :style="{ left: `${M.left}px`, top: `${M.top}px`, width: `${plotW}px`, height: `${plotH}px` }"
          aria-hidden="true"
        ></canvas>
        <svg :width="effectiveWidth" :height="effectiveHeight" class="absolute left-0 top-0 block touch-pan-y touch-pinch-zoom select-none" role="group" :aria-label="ariaLabel">
          <g :transform="`translate(${M.left},${M.top})`">
            <!-- 線（多的時候改用 Canvas） -->
            <g v-if="!useCanvas" fill="none">
              <path
                v-for="i in drawOrder"
                :key="i"
                :d="pathOf(i)"
                :style="{
                  stroke: selectedSet.has(i) ? colorOf(i) : chartPalette.muted,
                  strokeOpacity: hoverIdx === i ? 1 : selectedSet.has(i) ? props.lineOpacity : 0.5,
                }"
                :stroke-width="hoverIdx === i ? 2.5 : 1.25"
              />
            </g>
            <path v-if="useCanvas && hoverIdx >= 0" :d="pathOf(hoverIdx)" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="2" data-hover-line />
            <!-- 線很細：指在附近就算，不用剛好壓在線上 -->
            <rect
              :width="plotW"
              :height="plotH"
              fill="transparent"
              class="outline-none"
              :role="lineRole"
              tabindex="0"
              :aria-label="i18n.parallel.lines"
              data-hit
              @mousemove="hoverIdx = lineAt($event)"
              @mouseleave="hoverIdx = -1"
              @click="onClick"
              @focus="linesFocus = isKeyboardFocus($event)"
              @blur="onLinesBlur"
              @keydown="onLinesKeydown"
            />
            <!-- 軸 -->
            <g
              v-for="(a, i) in orderedAxes"
              :key="a.key"
              :transform="`translate(${axisX(i)},0)`"
              :style="{ transition: sliding && draggingAxis !== a.key ? `transform ${SLIDE}ms` : 'none' }"
            >
              <line y1="0" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
              <g font-size="10" :style="{ fill: chartTheme.textMuted }">
                <g v-for="tk in ticksOf(a)" :key="tk.v" :transform="`translate(0,${yOf(a, tk.v)})`">
                  <line x1="-3" x2="0" :style="{ stroke: chartTheme.axis }" />
                  <text x="-5" dy="0.32em" text-anchor="end" paint-order="stroke" stroke-width="3" :style="{ stroke: chartTheme.surface }">{{ tk.text }}</text>
                </g>
              </g>
              <!-- 框選 -->
              <rect
                v-if="brushOf(a.key)"
                x="-7"
                width="14"
                :y="brushY(a)[0]"
                :height="Math.max(2, brushY(a)[1] - brushY(a)[0])"
                rx="2"
                :style="{ fill: chartTheme.accent, fillOpacity: 0.18, stroke: chartTheme.accent }"
                pointer-events="none"
              />
              <!-- 拖曳區：在軸上拖曳框選、拖動已框選的範圍 -->
              <rect
                x="-12"
                width="24"
                y="-4"
                :height="plotH + 8"
                fill="transparent"
                class="block cursor-crosshair touch-none"
                @touchmove.prevent
                @pointerdown="startDrag(axisDrag, a, $event)"
              />
              <!-- 軸名稱：拖曳換位置；鍵盤 ←→ 換位置、↑↓ 調整框的下緣（Shift 是上緣）、Delete 清除框選 -->
              <g
                role="button"
                tabindex="0"
                :aria-label="axisLabel(a)"
                class="cursor-grab outline-none"
                :transform="`translate(0,${titleY(i)})`"
                @pointerdown="startDrag(titleDrag, a, $event)"
                @keydown="onTitleKeydown($event, a, i)"
                @dblclick="props.reversible && toggleReverse(a)"
                @focus="focusAxis = isKeyboardFocus($event) ? a.key : null"
                @blur="focusAxis = null"
              >
                <!-- 看不見的範圍：名稱短的也有 24px 寬；只有一排時上下各多 3px（兩排交錯時多了會蓋到另一排） -->
                <rect :x="-Math.max(24, titleWidth(a) + 8) / 2" :y="stagger ? -11 : -14" :width="Math.max(24, titleWidth(a) + 8)" :height="stagger ? 20 : 26" fill="transparent" data-export-ignore data-title-hit />
                <rect :x="-titleWidth(a) / 2 - 4" y="-11" :width="titleWidth(a) + 8" height="20" rx="4" :style="{ fill: focusAxis === a.key ? chartTheme.surfaceMuted : 'transparent', stroke: focusAxis === a.key ? chartTheme.accent : 'none' }" />
                <text text-anchor="middle" dy="0.32em" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">
                  <title v-if="titleOf(a).full">{{ titleOf(a).full }}</title>{{ titleOf(a).text }}<tspan v-if="a.reverse" :style="{ fill: chartTheme.textMuted }"> ↓</tspan>
                </text>
              </g>
              <text v-if="a.unit" :y="plotH + 16" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ a.unit }}</text>
            </g>
            <!-- 鍵盤停在圖上：外框，與目前這條線在哪一條軸上 -->
            <g v-if="linesFocus" pointer-events="none" aria-hidden="true" data-lines-focus>
              <rect x="-2" y="-7" :width="plotW + 4" :height="plotH + 14" rx="4" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" />
              <circle v-if="linesMark !== null" :cx="axisX(linesAxis)" :cy="linesMark" r="4.5" :style="{ fill: chartTheme.accent, stroke: chartTheme.surface }" stroke-width="2" data-lines-mark />
            </g>
          </g>
        </svg>
        <div
          v-if="tip"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
          :style="tip.style"
          data-export-ignore
          role="tooltip"
          data-tooltip
        >
          <div v-for="(line, i) in tip.lines" :key="i" :class="i === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
        </div>
      </template>
    </div>
    <!-- 框選的結果都寫在圖下方：框的時候文字會換行，圖不能跟著上下跳 -->
    <div class="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <span class="tabular-nums" aria-live="polite" data-selected-count>{{ i18n.parallel.selected(selectedIdx.length, finiteRows.length) }}</span>
      <button
        v-if="hasBrushes"
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-brushes
        @click="setBrushes({})"
      >{{ i18n.parallel.clear }}</button>
      <span v-if="notFound" data-find-none>{{ i18n.parallel.findNone }}</span>
      <span v-if="outcomeView" class="font-medium tabular-nums" :style="{ color: outcomeView.color }" data-outcome>{{ outcomeView.text }}</span>
      <span v-for="b in brushChips" :key="b.key" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-brush-chip="b.key">
        {{ b.text }}
        <button type="button" class="-mr-1 rounded px-1 text-content-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target" :aria-label="b.clear" data-export-ignore @click="clearAxis(b.key)">✕</button>
      </span>
    </div>

    <!-- 顏色說明 -->
    <div v-if="props.colorBy && finiteRows.length" class="flex flex-wrap items-center justify-center gap-2 text-xs text-content-secondary">
      <span>{{ colorTitle }}</span>
      <template v-if="colorMode === 'numeric'">
        <span>{{ fmt(colorDomain[0], colorDomain) }}</span>
        <span class="h-2.5 w-32 rounded-sm" :style="{ background: `linear-gradient(to right, ${rampEnds[0]}, ${rampEnds[1]})` }" aria-hidden="true"></span>
        <span>{{ fmt(colorDomain[1], colorDomain) }}</span>
      </template>
      <template v-else>
        <span v-for="c in categories" :key="c" class="inline-flex items-center gap-1">
          <span class="h-2.5 w-2.5 rounded-full" :style="{ background: categoryColor(c) }" aria-hidden="true"></span>{{ c }}
        </span>
      </template>
    </div>
    <p class="text-xs text-content-tertiary" data-export-ignore>{{ i18n.parallel.hint }}{{ props.reversible ? i18n.parallel.hintReverse : '' }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useItemMoves } from './composables/useFollowItem'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { rowMark } from './utils/trackItems'
import { resolveCanvasColor } from './utils/largeData'
import { clipNames } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { axisDomains, axisRatio, bestWindow, compareOutcome, indexAtX, moveAxis, nearestSegment, passesBrushes, toNum, type Brushes, type ParallelAxis, type ParallelRow } from './utils/parallel'
import { axisRoom } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { prefersReducedMotion } from '../shared/scroll'
import { isShortcut } from '../shared/typing'
import { extentOf, maxOf, minOf } from './utils/extent'

/**
 * ParallelCoordinatesChart —— 平行座標圖
 *
 * 用途：多參數的製程視窗 —— 哪些「溫度 + 速度 + 壓力」的組合良率高。每個參數一條垂直軸，每一筆資料是一條折線。
 *   - 在軸上拖曳框出範圍（可以好幾條軸一起框）：所有條件都符合的線保留顏色，其他變淡；v-model:brushes、select 事件
 *   - 拖動已框選的範圍可以平移；在軸上點一下（不拖）清除那條軸的框選
 *   - 拖曳軸名稱換位置（v-model:order）；相鄰的軸最好比較
 *   - colorBy：依某個欄位上色（數值用連續色階、文字用類別色）
 *   - outcome 指定結果欄位（良率）：框選後列出選到的與其他的平均差；windowFinder 一鍵框出結果最好那群的參數範圍
 *   - showBrushList 把每條軸的框選範圍列成標籤，可以單獨取消；reversible 連點兩下軸名稱（或 R 鍵）上下反轉
 *   - 線多於 canvasThreshold 時改畫在 Canvas
 *   - 鍵盤：Tab 到圖上，↑↓ 逐條看線（照這條軸上的高低，框選後只看符合的）、←→ 換一條軸、Enter 等同點擊；
 *     Tab 到軸名稱，←→ 換位置、↑↓ 調整框選的下緣（加 Shift 是上緣）、Delete 清除那條軸的框選
 */

interface ParallelChartProps {
  data: ParallelRow[]
  axes: ParallelAxis[]
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 依這個欄位上色（數值：連續色階；文字：類別色） */
  colorBy?: string
  colorLabel?: string
  /** 連續色階的兩端（任何 CSS 顏色） */
  colorRange?: [string, string]
  /** v-model:brushes：每條軸的框選範圍（資料單位） */
  brushes?: Brushes
  /** v-model:order：軸的順序（key） */
  order?: string[] | null
  /** 結果欄位（良率、不良率）：框選後比較選到的與其他的平均 */
  outcome?: string
  /** 結果越高越好；false 時越低越好，null 不分好壞 */
  higherIsBetter?: boolean | null
  /** 顯示「框出結果最好的參數範圍」按鈕（需要 outcome） */
  windowFinder?: boolean
  /** 取結果最好的多少比例（0～1） */
  windowShare?: number
  /** 找範圍時只看這些軸（可以調整的參數）；空陣列時是結果以外的全部 */
  windowFields?: string[]
  /** 列出每條軸的框選範圍 */
  showBrushList?: boolean
  /** 可以上下反轉軸 */
  reversible?: boolean
  /** 反轉的軸（key，v-model:reversed）；null 時依 axes 的 reverse */
  reversed?: string[] | null
  /** 提示裡的名稱欄位（批號） */
  labelKey?: string
  lineOpacity?: number
  canvasThreshold?: number
  valueFormat?: ((v: number) => string) | null
  emptyText?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<ParallelChartProps>(), {
  width: 720,
  height: 380,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  colorBy: '',
  colorLabel: '',
  colorRange: () => ['rgb(var(--t-chart-1))', 'rgb(var(--t-danger-solid))'],
  brushes: () => ({}),
  order: null,
  outcome: '',
  higherIsBetter: true,
  windowFinder: false,
  windowShare: 0.2,
  windowFields: () => [],
  showBrushList: false,
  reversible: false,
  reversed: null,
  labelKey: '',
  lineOpacity: 0.55,
  canvasThreshold: 800,
  valueFormat: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:brushes', value: Brushes): void
  (e: 'update:order', value: string[]): void
  (e: 'update:reversed', keys: string[]): void
  /** 框選後符合條件的資料 */
  (e: 'select', rows: ParallelRow[]): void
  (e: 'line-click', row: ParallelRow): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: () => (hoverIdx.value = -1), marks: '[data-hit]', data: () => props.data })

// ---- 軸 ----
const order = ref<string[]>(props.order ?? props.axes.map((a) => a.key))
watch(
  () => [props.order, props.axes.map((a) => a.key).join('\u0001')] as const,
  ([o]) => {
    const keys = props.axes.map((a) => a.key)
    // 重新載入時軸也一時清空：留著使用者排的順序
    if (!keys.length) return
    const base = (o ?? order.value).filter((k) => keys.includes(k))
    order.value = [...base, ...keys.filter((k) => !base.includes(k))]
  }
)
const reversedState = ref<string[] | null>(props.reversed)
watch(
  () => JSON.stringify(props.reversed),
  () => (reversedState.value = props.reversed),
)
/** 套用反轉後的軸 */
const viewAxes = computed(() => (reversedState.value ? props.axes.map((a) => ({ ...a, reverse: reversedState.value!.includes(a.key) })) : props.axes))
const orderedAxes = computed(() => order.value.map((k) => viewAxes.value.find((a) => a.key === k)!).filter(Boolean))
function toggleReverse(a: ParallelAxis): void {
  const next = viewAxes.value.filter((x) => (x.key === a.key ? !x.reverse : x.reverse)).map((x) => x.key)
  reversedState.value = next
  emit('update:reversed', next)
  liveText.value = i18n.value.parallel.reverseLive(a.label, next.includes(a.key))
}
const domains = computed(() => axisDomains(props.data, props.axes))
/** ✅ 每一筆在各軸上的比例（反轉前；沒有值是 NaN）：畫線、滑過找線都用這一份，不用每次重讀整份資料 */
const ratios = computed(() => new Map(props.axes.map(({ key }) => [key, Float64Array.from(props.data, (row) => axisRatio(row[key], domains.value[key]) ?? NaN)])))

/** 圖的上面留多高：名稱一排或上下交錯兩排 */
const TITLE_ROWS = [34, 52] as const
const BOTTOM = 24
const plotHeight = (top: number) => Math.max(10, effectiveHeight.value - top - BOTTOM)
/** 最左邊那一軸的刻度寫在圖外面，照最長的留（交錯與否會改變圖高、刻度，兩種都算進去才不會互相影響） */
const ticksW = computed(() => {
  const first = orderedAxes.value[0]
  const texts = first ? TITLE_ROWS.flatMap((top) => ticksOf(first, plotHeight(top)).map((tk) => tk.text)) : []
  return axisRoom(texts, 10, { min: 44, max: effectiveWidth.value * 0.3 })
})
/**
 * 🔧 軸名稱最寬多少：最多圖寬的 36%，左右兩端的才不會把圖擠窄（原本名稱長的時候，圖只剩中間一小塊、刻度疊在一起）；
 * 交錯排時同一排的隔兩格，也不能疊到
 */
const titleMax = computed(() => {
  const n = orderedAxes.value.length
  const w = effectiveWidth.value
  const gaps = 10 * (n - 1)
  // 兩端各讓出半個名稱（或左邊的刻度）之後，兩格要放得下一個名稱
  const room = Math.min((2 * (w - 16) - gaps) / (n + 1), (2 * (w - ticksW.value - 8) - gaps) / Math.max(1, n))
  return Math.max(36, Math.min(w * 0.36, room))
})
const titles = computed(() => {
  const list = orderedAxes.value
  const texts = clipNames(list.map((a) => a.label), list.map((a) => titleMax.value - (a.reverse ? 12 : 0)))
  return new Map(list.map((a, i) => [a.key, { text: texts[i], full: texts[i] === a.label ? null : a.label }]))
})
const titleOf = (a: ParallelAxis) => titles.value.get(a.key)!
const titleWidth = (a: ParallelAxis) => estimateTextWidth(titleOf(a).text, 12) + (a.reverse ? 12 : 0)
/** 左右兩端留多寬：放得下半個名稱和最左邊的刻度 */
const side = computed(() => {
  const half = (a?: ParallelAxis) => (a ? titleWidth(a) / 2 + 8 : 30)
  return { left: Math.max(ticksW.value, half(orderedAxes.value[0])), right: Math.max(24, half(orderedAxes.value[orderedAxes.value.length - 1])) }
})
/** 軸距放不下名稱時，名稱上下交錯排（手機上不會疊在一起） */
const stagger = computed(() => {
  const n = orderedAxes.value.length
  if (n < 2) return false
  const widest = maxOf(orderedAxes.value.map(titleWidth))
  return (effectiveWidth.value - side.value.left - side.value.right) / (n - 1) < widest + 10
})
const titleY = (i: number) => (stagger.value && i % 2 === 1 ? -40 : -22)
const M = computed(() => ({ top: TITLE_ROWS[stagger.value ? 1 : 0], bottom: BOTTOM, ...side.value }))
const plotW = computed(() => Math.max(10, effectiveWidth.value - M.value.left - M.value.right))
const plotH = computed(() => plotHeight(M.value.top))
const step = computed(() => (orderedAxes.value.length > 1 ? plotW.value / (orderedAxes.value.length - 1) : 0))
const dragX = ref<number | null>(null)
const draggingAxis = ref<string | null>(null)
/** 換位置時軸滑過去的時間（毫秒） */
const SLIDE = 150
/** 離線多近（px）就算指到 */
const HIT = 10
/** 🔧 只有換位置時才滑：改大小時線直接到位，軸慢半拍會對不上（第一個畫面也會從預設寬度滑過來） */
const sliding = ref(false)
let slideTimer: ReturnType<typeof setTimeout> | undefined
function slide(): void {
  sliding.value = !prefersReducedMotion()
  clearTimeout(slideTimer)
  slideTimer = setTimeout(() => (sliding.value = false), SLIDE + 50)
}
watch(order, slide)
const axisX = (i: number) => (draggingAxis.value === orderedAxes.value[i]?.key && dragX.value !== null ? dragX.value : i * step.value)
const yOf = (a: ParallelAxis, v: number) => {
  const r = axisRatio(v, domains.value[a.key], a.reverse)
  return r === null ? 0 : plotH.value * (1 - r)
}
const valueAtY = (a: ParallelAxis, y: number) => {
  const [lo, hi] = domains.value[a.key]
  let r = 1 - y / plotH.value
  if (a.reverse) r = 1 - r
  return lo + Math.min(1, Math.max(0, r)) * (hi - lo)
}
/** domain：這個數值所在那一軸的範圍，很窄時多留幾位小數 */
const fmt = (v: number, domain?: readonly [number, number]) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4, domain ? domain[1] - domain[0] : 0))
function ticksOf(a: ParallelAxis, height: number = plotH.value): { v: number; text: string }[] {
  const ticks = d3.scaleLinear().domain(domains.value[a.key]).ticks(Math.max(2, Math.floor(height / 45)))
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, text: text(v) }))
}

// ---- 資料、篩選 ----
const finiteRows = computed(() => props.data.map((_, i) => i))
const brushes = shallowRef<Brushes>(props.brushes)
watch(
  () => props.brushes,
  (v) => (brushes.value = v)
)
const hasBrushes = computed(() => Object.keys(brushes.value).length > 0)
const brushOf = (key: string) => brushes.value[key]
const brushY = (a: ParallelAxis): [number, number] => {
  const [p, q] = brushes.value[a.key]
  const ys = [yOf(a, p), yOf(a, q)]
  return extentOf(ys)
}
const selectedIdx = computed(() => finiteRows.value.filter((i) => passesBrushes(props.data[i], brushes.value)))
const selectedSet = computed(() => new Set(selectedIdx.value))
/** 選到的畫在上面 */
const drawOrder = computed(() => [...finiteRows.value.filter((i) => !selectedSet.value.has(i)), ...selectedIdx.value])
const notFound = ref(false)
function setBrushes(next: Brushes): void {
  notFound.value = false
  brushes.value = next
  emit('update:brushes', next)
  emit('select', selectedIdx.value.map((i) => props.data[i]))
}

// ---- 結果比較、找範圍 ----
const liveText = ref('')
const axisOf = (key: string) => props.axes.find((a) => a.key === key)
const withUnit = (text: string, unit?: string) => (unit ? `${text} ${unit}` : text)
const outcomeName = computed(() => axisOf(props.outcome)?.label ?? (props.outcome === props.colorBy && props.colorLabel ? props.colorLabel : props.outcome))
const outcomeResult = computed(() => (props.outcome && hasBrushes.value ? compareOutcome(props.data, brushes.value, props.outcome) : null))
const outcomeView = computed(() => {
  const r = outcomeResult.value
  if (!r) return null
  const diff = r.mean - r.restMean
  const unit = axisOf(props.outcome)?.unit
  const range = domains.value[props.outcome] ?? (props.outcome === props.colorBy ? colorDomain.value : undefined)
  const shown = fmt(Math.abs(diff), range)
  const flat = shown === fmt(0, range)
  const good = props.higherIsBetter === null || flat ? null : diff > 0 === props.higherIsBetter
  return {
    text: i18n.value.parallel.outcome(outcomeName.value, withUnit(fmt(r.mean, range), unit), withUnit(fmt(r.restMean, range), unit), flat ? '±0' : `${diff > 0 ? '+' : '−'}${shown}`),
    color: good === null ? chartTheme.text : good ? chartTheme.success : chartTheme.danger,
  }
})
const findText = computed(() =>
  props.windowFinder && props.outcome && props.data.length ? i18n.value.parallel.find(outcomeName.value, d3.format('.0%')(props.windowShare), props.higherIsBetter !== false) : '',
)
/** 框出結果最好那群的參數範圍；原本的框選會被取代 */
function findWindow(): void {
  const keys = props.windowFields.length ? props.windowFields : props.axes.map((a) => a.key)
  const next = bestWindow(props.data, keys.filter((k) => axisOf(k)), props.outcome, { share: props.windowShare, higherIsBetter: props.higherIsBetter !== false })
  if (!Object.keys(next).length) {
    liveText.value = i18n.value.parallel.findNone
    notFound.value = true
    return
  }
  setBrushes(next)
  liveText.value = i18n.value.parallel.findLive(orderedAxes.value.filter((a) => next[a.key]).map((a) => a.label).join(i18n.value.parallel.listSeparator))
}
const brushChips = computed(() =>
  props.showBrushList
    ? orderedAxes.value
        .filter((a) => brushOf(a.key))
        .map((a) => {
          const [p, q] = brushOf(a.key)
          return { key: a.key, text: `${a.label} ${withUnit(`${fmt(Math.min(p, q), domains.value[a.key])}–${fmt(Math.max(p, q), domains.value[a.key])}`, a.unit)}`, clear: i18n.value.parallel.clearAxis(a.label) }
        })
    : [],
)
function clearAxis(key: string): void {
  const next = { ...brushes.value }
  delete next[key]
  setBrushes(next)
}

/** 每條軸上，某一筆的 y；缺值為 null */
const rowYs = computed(() =>
  orderedAxes.value.map(({ key, reverse }) => {
    const col = ratios.value.get(key)!
    const h = plotH.value
    return (i: number): number | null => (Number.isNaN(col[i]) ? null : h * (1 - (reverse ? 1 - col[i] : col[i])))
  }),
)
const axisXs = computed(() => orderedAxes.value.map((_, k) => axisX(k)))
const lineGen = d3
  .line<[number, number] | null>()
  .defined((p) => p !== null)
  .x((p) => p![0])
  .y((p) => p![1])
function pathOf(i: number): string {
  const pts = rowYs.value.map((yOfRow, k) => {
    const y = yOfRow(i)
    return y === null ? null : ([axisXs.value[k], y] as [number, number])
  })
  return lineGen(pts) ?? ''
}

/** 圖的左上角（繪圖區）為原點的位置 */
function localPoint(e: MouseEvent): [number, number] {
  const box = containerRef.value?.getBoundingClientRect()
  return [e.clientX - (box?.left ?? 0) - M.value.left, e.clientY - (box?.top ?? 0) - M.value.top]
}
/** 指到哪一條線；選到的優先，它們畫在上面 */
function lineAt(e: MouseEvent): number {
  const ys = rowYs.value
  const [x, y] = localPoint(e)
  const k = Math.max(0, Math.min(ys.length - 2, Math.floor(x / step.value)))
  const nearest = (rows: number[]) => rows[nearestSegment(rows.map((i) => [ys[k](i), ys[k + 1](i)]), step.value, x - k * step.value, y, HIT)] ?? -1
  const hit = hasBrushes.value ? nearest(selectedIdx.value) : -1
  return hit < 0 ? nearest(finiteRows.value) : hit
}
function onClick(e: MouseEvent): void {
  const i = lineAt(e)
  if (i >= 0) emit('line-click', props.data[i])
}

// ---- 顏色 ----
const colorMode = computed<'numeric' | 'category' | 'none'>(() => {
  if (!props.colorBy) return 'none'
  const vals = props.data.map((r) => r[props.colorBy]).filter((v) => v !== null && v !== undefined && v !== '')
  return vals.length && vals.every((v) => toNum(v) !== null) ? 'numeric' : 'category'
})
const colorDomain = computed<[number, number]>(() => {
  const vals = props.data.map((r) => toNum(r[props.colorBy])).filter((n): n is number => n !== null)
  return vals.length ? (d3.extent(vals) as [number, number]) : [0, 1]
})
const categories = computed(() => [...new Set(props.data.map((r) => String(r[props.colorBy] ?? '')))].filter(Boolean))
const categoryColor = (c: string) => {
  const i = categories.value.indexOf(c)
  return i >= 0 && i < chartPalette.categorical.length ? chartPalette.categorical[i] : chartPalette.other
}
// 連續色階要實際的顏色才能內插：借 DOM 算出 CSS 變數的值（主題改變時重算）
const themeTick = ref(0)
/** 🔧 少於兩種顏色湊不成漸層：用預設的兩端 */
const rampEnds = computed(() => (props.colorRange?.length >= 2 ? props.colorRange : [chartPalette.primary, chartPalette.critical]))
const interp = computed(() => {
  void themeTick.value
  const host = containerRef.value
  return d3.interpolateRgb(resolveCanvasColor(rampEnds.value[0], host), resolveCanvasColor(rampEnds.value[1], host))
})
function colorOf(i: number): string {
  const row = props.data[i]
  if (colorMode.value === 'none') return chartPalette.primary
  if (colorMode.value === 'category') return categoryColor(String(row[props.colorBy] ?? ''))
  const [lo, hi] = colorDomain.value
  const n = toNum(row[props.colorBy])
  return n !== null ? interp.value(hi === lo ? 1 : (n - lo) / (hi - lo)) : chartPalette.other
}
const colorTitle = computed(() => props.colorLabel || props.axes.find((a) => a.key === props.colorBy)?.label || props.colorBy)

// ---- 框選 ----
/** 按下的那條軸 */
let pressed: ParallelAxis | null = null
function startDrag(drag: { onPointerdown: (e: PointerEvent) => void }, a: ParallelAxis, e: PointerEvent): void {
  pressed = a
  drag.onPointerdown(e)
}
const axisDrag = usePointerDrag<{ a: ParallelAxis; y: number; range?: [number, number]; move: boolean; before: Brushes }>({
  start: (e) => {
    if (!pressed) return null
    const a = pressed
    const y = localPoint(e)[1]
    const range = brushOf(a.key)
    return { a, y, range, move: !!range && y >= brushY(a)[0] && y <= brushY(a)[1], before: brushes.value }
  },
  move: (e, { a, y: y0, range, move }) => {
    const y = Math.min(plotH.value, Math.max(0, localPoint(e)[1]))
    if (!move || !range) {
      brushes.value = { ...brushes.value, [a.key]: [valueAtY(a, y0), valueAtY(a, y)].sort((p, q) => p - q) as [number, number] }
      return
    }
    const [lo, hi] = domains.value[a.key]
    const delta = valueAtY(a, y) - valueAtY(a, y0)
    const [p, q] = range
    const shift = Math.min(hi - Math.max(p, q), Math.max(lo - Math.min(p, q), delta))
    brushes.value = { ...brushes.value, [a.key]: [p + shift, q + shift] }
  },
  end: () => setBrushes(brushes.value),
  // 點一下（沒拖）：清除這條軸的框選
  press: (_e, { a, range }) => {
    if (range) clearAxis(a.key)
  },
  cancel: ({ before }) => (brushes.value = before),
})

// ---- 換軸的位置 ----
const titleDrag = usePointerDrag<string>({
  threshold: 4,
  start: () => pressed?.key ?? null,
  move: (e, key) => {
    draggingAxis.value = key
    dragX.value = Math.min(plotW.value, Math.max(0, localPoint(e)[0]))
  },
  end: (_e, key) => {
    const others = order.value.filter((k) => k !== key)
    const positions = others.map((k) => order.value.indexOf(k) * step.value)
    const to = indexAtX(dragX.value ?? 0, positions)
    setOrder([...others.slice(0, to), key, ...others.slice(to)])
    dropAxis()
  },
  cancel: dropAxis,
})
/** 放開軸：滑到定位（放回原位時順序沒變，也要滑回去） */
function dropAxis(): void {
  if (draggingAxis.value) slide()
  draggingAxis.value = null
  dragX.value = null
}
function setOrder(next: string[]): void {
  order.value = next
  emit('update:order', next)
}
const focusAxis = ref<string | null>(null)
function onTitleKeydown(e: KeyboardEvent, a: ParallelAxis, i: number): void {
  if (isShortcut(e)) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    const to = i + (e.key === 'ArrowLeft' ? -1 : 1)
    if (to < 0 || to >= order.value.length) return
    setOrder(moveAxis(order.value, i, to))
    const target = e.currentTarget as SVGGElement
    void nextTick(() => target.focus())
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault()
    moveEdge(a, e.shiftKey, e.key === 'ArrowUp')
  } else if ((e.key === 'r' || e.key === 'R') && props.reversible) {
    e.preventDefault()
    toggleReverse(a)
  } else if (['Delete', 'Backspace', 'Escape'].includes(e.key) && brushOf(a.key)) {
    e.preventDefault()
    clearAxis(a.key)
  }
}
/**
 * 用鍵盤框選：把框的下緣（top 是上緣）往上或往下移一格，還沒框就從整條軸開始；移回整條軸等於沒有框選。
 * 一格是整數倍的數值（1、2、5 開頭），框到的範圍好念、也好跟規格對照
 */
function moveEdge(a: ParallelAxis, top: boolean, up: boolean): void {
  const domain = domains.value[a.key]
  const q = d3.tickStep(domain[0], domain[1], 40)
  let [lo, hi] = extentOf(brushOf(a.key) ?? domain)
  // 反轉的軸：上面是小的
  const larger = up !== !!a.reverse
  const step = (v: number) => {
    const next = larger ? Math.floor(v / q + 1e-6) + 1 : Math.ceil(v / q - 1e-6) - 1
    return Math.min(domain[1], Math.max(domain[0], Number((next * q).toPrecision(12))))
  }
  if (top === !!a.reverse) lo = step(lo)
  else hi = step(hi)
  // 上下緣不能交錯（範圍是空的也不動）
  if (!(lo < hi)) return
  const whole = lo <= domain[0] && hi >= domain[1]
  if (!whole) setBrushes({ ...brushes.value, [a.key]: [lo, hi] })
  else if (brushOf(a.key)) clearAxis(a.key)
  liveText.value = whole ? axisLabel(a) : `${a.label}${i18n.value.parallel.listSeparator}${i18n.value.parallel.brushed(fmt(lo, domain), fmt(hi, domain))}`
}
function axisLabel(a: ParallelAxis): string {
  const d = domains.value[a.key]
  const b = brushOf(a.key)
  return i18n.value.parallel.axis(a.label, fmt(d[0], d), fmt(d[1], d), b ? i18n.value.parallel.brushed(fmt(minOf(b), d), fmt(maxOf(b), d)) : '')
}

// ---- 滑過 ----
const hoverIdx = ref(-1)
useItemMoves({
  items: () => props.data,
  id: (d) => (props.labelKey ? d[props.labelKey] : null),
  mark: rowMark,
  // 沒有名稱的寫成「第幾筆」：內容全變了也還是第幾筆
  stay: true,
  current: () => (hoverIdx.value < 0 ? [] : [hoverIdx.value]),
  moved: (move) => (hoverIdx.value = move([hoverIdx.value])[0] ?? -1),
})
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const i = hoverIdx.value
  if (i < 0 || !props.data[i]) return null
  const row = props.data[i]
  const lines = [props.labelKey ? String(row[props.labelKey] ?? '') : i18n.value.parallel.row(i + 1)]
  for (const a of orderedAxes.value) {
    const n = toNum(row[a.key])
    lines.push(i18n.value.parallel.value(a.label, n !== null ? `${fmt(n, domains.value[a.key])}${a.unit ? ` ${a.unit}` : ''}` : '—'))
  }
  return { lines, style: tooltipPlacement(M.value.left + plotW.value / 2, M.value.top + 10, effectiveWidth.value, effectiveHeight.value) }
})

// ---- 鍵盤逐條看線 ----
const instance = getCurrentInstance()
/** 沒有人聽 line-click：停在上面只是看數值 */
const lineRole = computed(() => (instance?.vnode.props?.onLineClick ? 'button' : 'img'))
/** 焦點在圖上（用鍵盤移過來的） */
const linesFocus = ref(false)
/** 照哪一條軸上的高低排；換了軸的順序時跟著那條軸走 */
const linesKey = ref('')
const linesAxis = computed(() => Math.max(0, orderedAxes.value.findIndex((a) => a.key === linesKey.value)))
const linesMark = computed(() => (hoverIdx.value < 0 || !props.data[hoverIdx.value] ? null : rowYs.value[linesAxis.value](hoverIdx.value)))
/** 在某條軸上由上到下的線；框選後只看符合的 */
function linesOn(k: number): number[] {
  const y = rowYs.value[k]
  const rows = selectedIdx.value.length ? selectedIdx.value : finiteRows.value
  return rows.filter((i) => y(i) !== null).sort((a, b) => y(a)! - y(b)! || a - b)
}
function onLinesBlur(): void {
  if (linesFocus.value) hoverIdx.value = -1
  linesFocus.value = false
}
function onLinesKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const now = hoverIdx.value
  if ((e.key === 'Enter' || e.key === ' ') && now >= 0) {
    e.preventDefault()
    emit('line-click', props.data[now])
    return
  }
  if (e.key === 'Escape') {
    if (now >= 0) hoverIdx.value = -1
    else if (hasBrushes.value) setBrushes({})
    else return
    e.preventDefault()
    return
  }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
  e.preventDefault()
  // 先用滑鼠點過圖、再按方向鍵的也算
  linesFocus.value = true
  const last = orderedAxes.value.length - 1
  const sideways = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  const from = linesMark.value
  const k = now < 0 ? linesAxis.value : Math.max(0, Math.min(last, linesAxis.value + sideways))
  linesKey.value = orderedAxes.value[k].key
  const list = linesOn(k)
  if (!list.length) return
  const at = list.indexOf(now)
  let next: number
  if (e.key === 'Home') next = list[0]
  else if (e.key === 'End') next = list[list.length - 1]
  else if (sideways) {
    // 同一條線換到旁邊的軸；它在那裡沒有值時換成高度最接近的
    const y = rowYs.value[k]
    const target = from ?? 0
    next = at >= 0 ? now : list.reduce((best, i) => (Math.abs(y(i)! - target) < Math.abs(y(best)! - target) ? i : best))
  } else if (at < 0) next = e.key === 'ArrowDown' ? list[0] : list[list.length - 1]
  else next = list[Math.max(0, Math.min(list.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]
  hoverIdx.value = next
  // 只念這條軸上的數值：軸多的時候每按一次全部念完太久
  const lines = tip.value?.lines ?? []
  liveText.value = [lines[0], lines[k + 1]].join(i18n.value.parallel.listSeparator)
}

// ---- Canvas ----
const useCanvas = computed(() => props.data.length > props.canvasThreshold)
function draw(): void {
  const canvas = canvasRef.value
  if (!useCanvas.value || !canvas) return
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  canvas.width = Math.round(plotW.value * dpr)
  canvas.height = Math.round(plotH.value * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, plotW.value, plotH.value)
  const host = containerRef.value
  const cache = new Map<string, string>()
  const resolve = (c: string) => cache.get(c) ?? (cache.set(c, resolveCanvasColor(c, host)), cache.get(c)!)
  ctx.lineWidth = 1
  for (const i of drawOrder.value) {
    const sel = selectedSet.value.has(i)
    ctx.strokeStyle = resolve(sel ? colorOf(i) : chartPalette.muted)
    ctx.globalAlpha = sel ? props.lineOpacity : 0.35
    ctx.stroke(new Path2D(pathOf(i)))
  }
  ctx.globalAlpha = 1
}
watch([useCanvas, drawOrder, orderedAxes, plotW, plotH, interp, dragX], () => nextTick(draw), { flush: 'post', immediate: true })
let themeObserver: MutationObserver | null = null
onMounted(() => {
  if (typeof MutationObserver !== 'undefined') {
    themeObserver = new MutationObserver(() => themeTick.value++)
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
  }
})
onBeforeUnmount(() => {
  themeObserver?.disconnect()
  clearTimeout(slideTimer)
})

const ariaLabel = computed(() =>
  i18n.value.parallel.ariaLabel(
    props.title || i18n.value.parallel.title,
    orderedAxes.value.map((a) => a.label),
    props.data.length,
    selectedIdx.value.length
  )
)

defineExpose({
  /** 清除所有框選 */
  clearBrushes: () => setBrushes({}),
  /** 設定某條軸的框選（null 清除） */
  setBrush: (key: string, range: [number, number] | null) => {
    const next = { ...brushes.value }
    if (range) next[key] = range
    else delete next[key]
    setBrushes(next)
  },
  /** 框出結果最好那群的參數範圍（需要 outcome） */
  findWindow,
  /** 選到的與其他的結果比較（需要 outcome 與框選） */
  outcomeSummary: () => outcomeResult.value,
  /** 目前符合框選的資料 */
  selected: computed(() => selectedIdx.value.map((i) => props.data[i])),
})
</script>
