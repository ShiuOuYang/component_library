<template>
  <div class="bump-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <!-- 比較兩期：選起訖期，右側變化改成這兩期之間，下方列出進步、退步最多的 -->
    <div v-if="props.comparable && rows.length && props.periods.length > 1" class="flex flex-wrap items-center gap-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2" :data-export-ignore="compareLocal ? undefined : ''" data-compare-bar>
      <span>{{ i18n.bump.compare }}</span>
      <select :value="compareLocal ? compareLocal[0] : ''" v-controlled :class="selectCls" :aria-label="i18n.bump.compareFrom" data-compare-from @change="pickPeriod(0, ($event.target as HTMLSelectElement).value)">
        <option value="">{{ i18n.bump.compareNone }}</option>
        <option v-for="(p, i) in props.periods" :key="i" :value="i">{{ p }}</option>
      </select>
      <span aria-hidden="true">→</span>
      <select :value="compareLocal ? compareLocal[1] : ''" v-controlled :class="selectCls" :aria-label="i18n.bump.compareTo" data-compare-to @change="pickPeriod(1, ($event.target as HTMLSelectElement).value)">
        <option value="">{{ i18n.bump.compareNone }}</option>
        <option v-for="(p, i) in props.periods" :key="i" :value="i">{{ p }}</option>
      </select>
      <button v-if="compareLocal" type="button" class="bp-link touch-target" data-export-ignore data-clear-compare @click="setCompare(null)">{{ i18n.bump.clearCompare }}</button>
    </div>
    <div ref="containerRef" v-scroll-region.hint class="chart-scroller relative grid grid-cols-1 overflow-x-auto overflow-y-hidden" :style="{ minHeight: `${chartHeight}px` }">
      <p v-if="!rows.length || !props.periods.length" class="flex items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.bump.empty }}</p>
      <svg v-else :width="chartWidth" :height="chartHeight" class="block max-w-none overflow-visible" role="group" :aria-label="ariaLabel" @mouseleave="hoverName = null; hoverPoint = null">
        <!-- 比較的期間 -->
        <rect
          v-if="compareLocal"
          aria-hidden="true"
          data-compare-band
          :x="x(compareLocal[0]) - dotR - 6"
          :y="M.top - 24"
          :width="x(compareLocal[1]) - x(compareLocal[0]) + 2 * dotR + 12"
          :height="plotBottom - M.top + dotR + 28"
          rx="6"
          :style="{ fill: chartTheme.accent }"
          fill-opacity="0.08"
        />
        <!-- 期別與格線 -->
        <g aria-hidden="true">
          <g v-for="(p, i) in props.periods" :key="`p${i}`">
            <line :x1="x(i)" :x2="x(i)" :y1="M.top - 4" :y2="plotBottom" :style="{ stroke: chartTheme.grid }" />
            <text v-if="periodSpots[i]" :x="periodSpots[i]!.x" :y="M.top - 12" text-anchor="middle" font-size="11" :font-weight="compareLocal && (compareLocal[0] === i || compareLocal[1] === i) ? 600 : 400" :style="{ fill: compareLocal && (compareLocal[0] === i || compareLocal[1] === i) ? chartTheme.text : chartTheme.textMuted }">{{ p }}</text>
          </g>
          <template v-if="props.display === 'value'">
            <text v-for="tk in valueTicks" :key="`v${tk}`" x="0" :y="y(tk)" dy="0.35em" text-anchor="start" font-size="10" :style="{ fill: chartTheme.textMuted }" data-tick>{{ tickText(tk) }}</text>
          </template>
        </g>

        <!--
          序列（DOM 順序照資料，滑過時不重排；高亮的另外疊一份在最上面）。
          可聚焦的 g 只放線與點；名次數字與兩端標籤放在緊跟著的另一個 g（對輔助科技隱藏，滑鼠照樣可點）：
          它們若在按鈕裡，按鈕的可見文字會變成「3 3 2 … SMT 1 SMT 1 ▲1」，跟無障礙名稱對不上（WCAG 2.5.3）
        -->
        <g :class="{ 'will-change-transform': many }">
          <!-- ✅ 滑過時只重畫換了樣子的那幾條 -->
          <g
            v-for="v in rowViews"
            :key="v.key"
            v-memo="[v, emphasis(v.r), v.r.name === tabStop, selectedName === v.r.name, kbFocus === v.r.name ? ringAt(v.r) : -1]"
          >
            <g
              :ref="(el) => setRowEl(v.r.name, el as SVGGElement | null)"
              role="button"
              :tabindex="v.r.name === tabStop ? 0 : -1"
              :aria-label="v.aria"
              :aria-pressed="selectedName === v.r.name"
              class="cursor-pointer outline-none"
              :data-series="v.r.name"
              @mouseenter="hoverName = v.r.name"
              @focus="onFocus($event, v.r)"
              @blur="onBlur"
              @keydown="onKey($event, v.r)"
              @click="toggle(v.r)"
            >
              <path :d="v.path" fill="none" :stroke-width="baseLook(v.r) === 'on' ? 4 : 2.5" stroke-linecap="round" :style="{ stroke: lineColor(v.r), opacity: baseLook(v.r) === 'off' ? 0.35 : 1 }" data-line />
              <!-- 加粗的透明線：好點 -->
              <path :d="v.path" fill="none" stroke="transparent" stroke-width="14" />
              <g v-for="d in v.dots" :key="d.p" :transform="`translate(${d.x}, ${d.y})`" :data-point="d.p" @mouseenter="hoverPoint = { name: v.r.name, p: d.p }" @mouseleave="hoverPoint = null">
                <circle :r="dotR" :style="{ fill: lineColor(v.r), stroke: chartTheme.surface, opacity: baseLook(v.r) === 'off' ? 0.45 : 1 }" stroke-width="2" />
              </g>
              <rect
                v-if="kbFocus === v.r.name"
                :x="x(ringAt(v.r)) - dotR - 4"
                :y="(pointY(v.r, ringAt(v.r)) ?? M.top) - dotR - 4"
                :width="dotR * 2 + 8"
                :height="dotR * 2 + 8"
                rx="6"
                fill="none"
                :style="{ stroke: chartTheme.accent }"
                stroke-width="2"
              />
            </g>
            <g aria-hidden="true" class="cursor-pointer" :data-series-labels="v.r.name" @mouseenter="hoverName = v.r.name" @click="toggle(v.r)">
              <!-- 點裡的名次：不攔滑鼠，讓底下的點收到 mouseenter（提示框） -->
              <template v-if="rankInDot">
                <text
                  v-for="d in v.dots"
                  :key="d.p"
                  :x="d.x"
                  :y="d.y"
                  dy="0.35em"
                  text-anchor="middle"
                  font-size="10"
                  font-weight="600"
                  pointer-events="none"
                  :style="{ fill: chartTheme.surface, opacity: baseLook(v.r) === 'off' ? 0.6 : 1 }"
                  :data-rank="d.p"
                >
                  {{ d.rank }}
                </text>
              </template>
              <!-- 兩端標籤 -->
              <text
                v-if="v.start"
                :x="v.start.x"
                :y="v.start.y"
                dy="0.35em"
                text-anchor="end"
                font-size="12"
                :font-weight="emphasis(v.r) === 'on' ? 600 : 400"
                :style="{ fill: chartTheme.text, opacity: emphasis(v.r) === 'off' ? 0.5 : 1 }"
                data-label="start"
              >
                <title v-if="v.label !== v.r.name">{{ v.r.name }}</title>{{ v.label }}
              </text>
              <text
                v-if="v.end"
                :x="v.end.x"
                :y="v.end.y"
                dy="0.35em"
                font-size="12"
                :font-weight="emphasis(v.r) === 'on' ? 600 : 400"
                :style="{ fill: chartTheme.text, opacity: emphasis(v.r) === 'off' ? 0.5 : 1 }"
                data-label="end"
              >
                <title v-if="v.label !== v.r.name">{{ v.r.name }}</title>{{ v.label }}
                <tspan v-if="v.change !== null" :style="{ fill: changeColor(v.change) }" font-size="11" data-change>{{ changeText(v.change) }}</tspan>
              </text>
            </g>
          </g>
        </g>
        <!-- 高亮的序列疊在最上面（只是畫面，不接收操作） -->
        <g v-if="focusView" aria-hidden="true" pointer-events="none" data-overlay>
          <path :d="focusView.path" fill="none" stroke-width="4" stroke-linecap="round" :style="{ stroke: colorOf(focusView.r) }" />
          <g v-for="d in focusView.dots" :key="d.p" :transform="`translate(${d.x}, ${d.y})`">
            <circle :r="dotR" :style="{ fill: colorOf(focusView.r), stroke: chartTheme.surface }" stroke-width="2" />
            <text v-if="rankInDot" dy="0.35em" text-anchor="middle" font-size="10" font-weight="600" :style="{ fill: chartTheme.surface }">{{ d.rank }}</text>
          </g>
        </g>
      </svg>
      <!-- 左右捲動：看不到右邊的名稱時，左邊寫看得到的第一期的順序 -->
      <ChartAxisPin v-if="view[0] > 1 && pinTo" :to="pinTo" :content-width="chartWidth" :height="chartHeight" @mouseleave="hoverName = null">
        <template v-if="props.display === 'value'">
          <text v-for="tk in valueTicks" :key="`v${tk}`" x="0" :y="y(tk)" dy="0.35em" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tickText(tk) }}</text>
        </template>
        <g
          v-for="n in pinNames"
          :key="rowKeys[n.row.index]"
          class="bp-pin cursor-pointer"
          :style="{ transform: `translateY(${n.y}px)` }"
          :data-pin-name="n.row.name"
          @mouseenter="hoverName = n.row.name"
          @click="toggle(n.row)"
        >
          <rect :x="TICKS" y="-9" :width="pinTo - TICKS" height="18" fill="transparent" />
          <text
            :x="pinTo - 3"
            dy="0.35em"
            text-anchor="end"
            font-size="12"
            :font-weight="emphasis(n.row) === 'on' ? 600 : 400"
            :style="{ fill: chartTheme.text, opacity: emphasis(n.row) === 'off' ? 0.5 : 1 }"
          ><title v-if="shortLabel(n.row.name) !== n.row.name">{{ n.row.name }}</title>{{ shortLabel(n.row.name) }}</text>
        </g>
      </ChartAxisPin>

      <div
        v-if="tip"
        v-tip
        class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
        :style="tip.style"
        data-export-ignore
        role="tooltip"
        data-tooltip
      >
        <div v-for="(line, k) in tip.lines" :key="k" :class="k === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
      </div>
    </div>

    <!-- 比較結果：進步、退步最多的各 3 個 -->
    <div v-if="compareLocal" class="flex flex-col gap-1 text-xs" data-movers>
      <span class="font-medium text-content-primary" data-compare-summary>{{ compareSummary }}</span>
      <span v-if="!gainers.length && !decliners.length" class="text-content-tertiary" data-no-movers>{{ i18n.bump.noMovers }}</span>
      <div v-for="grp in moverGroups" :key="grp.key" class="flex flex-wrap items-center gap-1 pointer-coarse:gap-y-2" :data-mover-group="grp.key">
        <span class="text-content-secondary">{{ grp.label }}</span>
        <button
          v-for="m in grp.items"
          :key="m.name"
          type="button"
          class="inline-flex items-center gap-1 rounded-full border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
          :aria-pressed="selectedName === m.name"
          :aria-label="i18n.bump.moverLabel(m.name, m.from, m.to, changeWords(m.change))"
          :data-mover="m.name"
          @click="toggleByName(m.name)"
        >
          <span class="text-content-primary">{{ m.name }}</span>
          <span class="tabular-nums" :style="{ color: changeColor(m.change) }">{{ changeText(m.change).trim() }}</span>
          <span class="tabular-nums text-content-tertiary">{{ i18n.bump.moverRanks(m.from, m.to) }}</span>
        </button>
      </div>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.bump.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.bump.colName }}</th>
            <th v-for="(p, i) in props.periods" :key="i" scope="col">{{ p }}</th>
            <th scope="col">{{ i18n.bump.colChange }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in byLast" :key="r.index">
            <th scope="row">{{ r.name }}</th>
            <td v-for="(rank, p) in r.ranks" :key="p">{{ rank === null ? i18n.bump.noData : cellText(r, p) }}</td>
            <td>{{ r.change === null ? i18n.bump.noData : changeWords(r.change) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartAxisPin from './ChartAxisPin.vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useChartScroll } from './composables/useChartScroll'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useItemMoves } from './composables/useFollowItem'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { useHoverKey, usePresent } from './composables/usePresent'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { bumpRows, compareBumpPeriods, maxRank, sortByLastRank, tieOffsets, type BumpRow, type BumpSeriesInput } from './utils/bump'
import { dodgeLabels } from './utils/dumbbell'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { axisRoom, fitBandLabels } from './utils/axisLabels'
import { estimateTextWidth } from './utils/chartText'
import { placeLabels, type TextSpot } from './utils/labelPlacement'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { MANY_DOTS } from './utils/thin'
import { uniqueKeys } from './utils/trackItems'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { vControlled } from '../shared/controlled'

/**
 * BumpChart —— 排名變化圖
 *
 * 用途：排名怎麼隨時間變 —— 各線每月良率排名、供應商評分排名、各站停機時間排名。
 * 每期依數值排名（order：越大越前或越小越前，同分同名次），名次 1 在最上面；每個點裡寫名次，右側標出首末期的名次變化（▲ 進步、▼ 退步）。
 *
 * - display：顯示名次（等距）或實際值（看差距多大）
 * - 點一條線高亮（v-model:selected），滑過也會高亮；缺期的地方斷開
 * - 鍵盤：Tab 進入後 ↑↓ 換序列、←→ 換期、Enter 高亮、Esc 取消；附隱藏的名次表
 */

interface BumpChartProps {
  series: BumpSeriesInput[]
  /** 期別（x 軸標籤），長度決定期數 */
  periods: string[]
  /** desc：數值大的排第 1；asc：數值小的排第 1 */
  order?: 'desc' | 'asc'
  /** values 是數值（自動排名）或已經是名次 */
  valueType?: 'value' | 'rank'
  /** y 軸：名次或實際值 */
  display?: 'rank' | 'value'
  /** 高亮的序列（v-model:selected） */
  selected?: string | null
  curve?: 'bump' | 'linear'
  /** 顯示「比較兩期」的選單 */
  comparable?: boolean
  /** 比較的兩期（期別索引，v-model:compare）；右側變化改成這兩期之間，下方列出進步、退步最多的 */
  compare?: [number, number] | null
  width?: number
  /** 高度；0 = 依名次數自動 */
  height?: number
  /** 每個名次的間距（px） */
  rowGap?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
}

const i18n = useLocale()
const props = withDefaults(defineProps<BumpChartProps>(), {
  order: 'desc',
  valueType: 'value',
  display: 'rank',
  selected: null,
  curve: 'bump',
  comparable: false,
  compare: null,
  width: 720,
  height: 0,
  rowGap: 30,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:selected', name: string | null): void
  (e: 'series-click', row: BumpRow): void
  /** 比較的期間改變（選單、清除、Esc） */
  (e: 'update:compare', range: [number, number] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    hoverName.value = null
    hoverPoint.value = null
  },
  marks: '[data-series], [data-point], [data-series-labels], [data-pin-name]',
})

// ---- 資料 ----
const rows = computed(() => bumpRows(props.series, { periods: props.periods.length, order: props.order, valueType: props.valueType }))
const rowKeys = computed(() => uniqueKeys(rows.value.map((r) => r.name)))
const byLast = computed(() => sortByLastRank(rows.value))
const maxR = computed(() => maxRank(rows.value))
const firstIdx = (r: BumpRow) => r.ranks.findIndex((x) => x !== null)
const lastIdx = (r: BumpRow) => {
  for (let i = r.ranks.length - 1; i >= 0; i--) if (r.ranks[i] !== null) return i
  return -1
}

// ---- 版面 ----
const M = { top: 28, bottom: 14 }
/** 右邊的名稱後面，名次變化（▲12）占的寬度 */
const CHANGE = 40
/** 數值模式時最左邊留給刻度的寬度 */
const TICKS = computed(() => (props.display === 'value' ? 40 : 0))
const labelW = computed(() => Math.min(Math.max(MIN_CHART_WIDTH, effectiveWidth.value) * 0.22, axisRoom(rows.value.map((r) => r.name), 12, { min: 36, beside: 6 })))
/** 圓點半徑 r、每期至少 step 寬時，整張圖要多寬 */
const widthOf = (r: number, step: number) => (labelW.value + r) * 2 + 10 + CHANGE + TICKS.value + Math.max(0, props.periods.length - 1) * step
/** 圓點大小與每期至少要有的寬度：放不下時先縮一號，還是放不下圖才變寬、在容器內左右捲動 */
const fit = computed(() => {
  const [normal, small] = props.display === 'rank' ? [{ r: 10, step: 32 }, { r: 8, step: 24 }] : [{ r: 4.5, step: 32 }, { r: 4, step: 24 }]
  return widthOf(normal.r, normal.step) <= effectiveWidth.value ? normal : small
})
const dotR = computed(() => fit.value.r)
const chartWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value, widthOf(fit.value.r, fit.value.step)))
const rankInDot = computed(() => props.display === 'rank')
const plotLeft = computed(() => labelW.value + dotR.value + 10 + TICKS.value)
const plotRight = computed(() => chartWidth.value - labelW.value - dotR.value - CHANGE)
const autoHeight = computed(() => M.top + (maxR.value - 1) * props.rowGap + M.bottom + 2 * dotR.value + 4)
/** 在 ChptChartFrame 裡放得下時拉開名次的間距，放不下時不縮 */
const chartHeight = useFrameHeight(props, { natural: () => props.height || autoHeight.value, min: () => (props.height ? 160 : autoHeight.value) })
const plotTop = computed(() => M.top + dotR.value + 2)
const plotBottom = computed(() => chartHeight.value - M.bottom - dotR.value)
const xScale = computed(() =>
  d3
    .scalePoint<number>()
    .domain(props.periods.map((_, i) => i))
    .range([plotLeft.value, Math.max(plotLeft.value + 1, plotRight.value)])
)
const x = (i: number) => xScale.value(i) ?? plotLeft.value
/** 期別放不下時隔幾個標一個；比較中的兩期一定標 */
const periodSpots = computed(() => {
  const n = props.periods.length
  const { every } = fitBandLabels(props.periods.map((p) => estimateTextWidth(p, 11)), xScale.value.step())
  const rank = (i: number) => (compareLocal.value?.includes(i) ? 0 : i % every === 0 ? 1 : 2)
  const order = props.periods.map((_p, i) => i).sort((a, b) => rank(a) - rank(b) || a - b)
  const spots = placeLabels(order.map((i) => ({ text: props.periods[i], spots: [{ x: x(i), y: 0, anchor: 'middle' }] })), { fontSize: 11, within: { left: 0, right: chartWidth.value }, gap: 6 })
  const out: (TextSpot | null)[] = Array.from({ length: n }, () => null)
  order.forEach((i, k) => (out[i] = spots[k]))
  return out
})
/** 相鄰兩期的圓點之間能寫多寬：晚開始、早結束的序列，名稱寫在圖中間時才不會壓到別人的圓點 */
const roomBetweenDots = computed(() => xScale.value.step() - 2 * dotR.value - 12)
const nameWidth = (r: BumpRow) => estimateTextWidth(shortLabel.value(r.name), 12)
const rankY = computed(() => d3.scaleLinear().domain([1, Math.max(2, maxR.value)]).range([plotTop.value, plotBottom.value]))
const valueExtent = computed(() => {
  const vs = rows.value.flatMap((r) => r.values.filter((v): v is number => v !== null))
  const lo = d3.min(vs) ?? 0
  const hi = d3.max(vs) ?? 1
  return lo === hi ? [lo - 1, hi + 1] : [lo, hi]
})
const valueY = computed(() => {
  const [lo, hi] = valueExtent.value
  // 名次 1 在上：desc 時大的在上、asc 時小的在上
  return d3.scaleLinear().domain(props.order === 'desc' ? [hi, lo] : [lo, hi]).range([plotTop.value, plotBottom.value]).nice()
})
const valueTicks = computed(() => countTicks(valueY.value.ticks(5), () => rows.value.every((r) => r.values.every((v) => v === null || Number.isInteger(v)))))
const y = (v: number) => (props.display === 'rank' ? rankY.value(v) : valueY.value(v))
/** 某序列第 p 期的 y（名次模式用名次、數值模式用數值；值模式下沒有數值時為 null） */
function pointY(r: BumpRow, p: number): number | null {
  if (props.display === 'rank') return r.ranks[p] === null ? null : rankY.value(r.ranks[p]!)
  return r.values[p] === null ? null : valueY.value(r.values[p]!)
}
function linePath(r: BumpRow): string {
  const pts = r.ranks.map((_, p) => [p, pointY(r, p)] as const)
  return (
    d3
      .line<readonly [number, number | null]>()
      .defined((d) => d[1] !== null)
      .x((d) => x(d[0]))
      .y((d) => d[1]!)
      .curve(props.curve === 'bump' ? d3.curveBumpX : d3.curveLinear)(pts) ?? ''
  )
}
/** 同名次的標籤上下錯開 */
const ties = computed(() => {
  const m = new Map<number, Map<string, { k: number; n: number }>>()
  props.periods.forEach((_, p) => m.set(p, tieOffsets(rows.value, p)))
  return m
})
/** 數值模式：同一期的標籤依位置避開重疊（間距 13px） */
const dodged = computed(() => {
  const out = new Map<string, number>()
  if (props.display !== 'value') return out
  const groups = new Map<number, { key: string; y: number }[]>()
  for (const r of rows.value) {
    for (const p of [firstIdx(r), lastIdx(r)]) {
      const yy = p >= 0 ? pointY(r, p) : null
      if (yy === null) continue
      const g = groups.get(p) ?? []
      if (!g.some((x) => x.key === `${r.name}@${p}`)) g.push({ key: `${r.name}@${p}`, y: yy })
      groups.set(p, g)
    }
  }
  for (const g of groups.values()) {
    const ys = dodgeLabels(
      g.map((x) => x.y),
      13,
      plotTop.value - dotR.value,
      plotBottom.value + dotR.value
    )
    g.forEach((x, k) => out.set(x.key, ys[k]))
  }
  return out
})
function labelY(r: BumpRow, p: number): number {
  const base = pointY(r, p) ?? plotTop.value
  if (props.display === 'value') return dodged.value.get(`${r.name}@${p}`) ?? base
  const t = ties.value.get(p)?.get(r.name)
  return t && t.n > 1 ? base + (t.k - (t.n - 1) / 2) * 13 : base
}

// ---- 左右捲動 ----
/** 左邊的名稱連刻度占到哪裡：第一期的圓點前面 */
const namesTo = computed(() => plotLeft.value - dotR.value - 3)
const { view, reveal, jumpTo, startFrom } = useChartScroll(containerRef, {
  width: () => chartWidth.value,
  pinned: () => namesTo.value,
  latest: true,
  columns: { items: () => props.periods, id: (p) => p, mark: () => null, x },
})
/** 固定在左邊的寬度：刻度一直在；名稱只在右邊的名稱捲出去時才寫，不占位置 */
const pinTo = computed(() => (view.value[1] < chartWidth.value - CHANGE ? namesTo.value : TICKS.value))
/** 看得到的第一期 */
const firstSeen = computed(() => {
  const i = props.periods.findIndex((_, p) => x(p) >= view.value[0] + pinTo.value)
  return i < 0 ? props.periods.length - 1 : i
})
/** 名稱排在看得到的第一期的位置：跟旁邊的線對得起來 */
const pinNames = computed(() => {
  if (pinTo.value <= TICKS.value) return []
  const p = firstSeen.value
  const list = rows.value.filter((r) => pointY(r, p) !== null)
  if (props.display === 'rank') return list.map((row) => ({ row, y: labelY(row, p) }))
  const ys = dodgeLabels(
    list.map((r) => pointY(r, p)!),
    13,
    plotTop.value - dotR.value,
    plotBottom.value + dotR.value
  )
  return list.map((row, k) => ({ row, y: ys[k] }))
})
/** 鍵盤的外框畫在哪一期：正在看的那一期，沒有就是看得到的第一個點 */
function ringAt(r: BumpRow): number {
  const at = hoverPoint.value
  if (at?.name === r.name && pointY(r, at.p) !== null) return at.p
  for (let p = firstSeen.value; p < props.periods.length; p++) if (pointY(r, p) !== null) return p
  return firstIdx(r)
}

// ---- 顏色與文字 ----
const colorOf = (r: BumpRow) => r.color ?? (r.index < chartPalette.categorical.length ? chartPalette.categorical[r.index] : chartPalette.other)
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 5, valueExtent.value[1] - valueExtent.value[0]))
const tickText = computed(() => ticksFormat(valueTicks.value, props.valueFormat))
const withUnit = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const changeText = (c: number) => (c > 0 ? ` ▲${c}` : c < 0 ? ` ▼${-c}` : ' =')
/** 變化標示是文字：用文字色（深色模式會變亮），不用填色 */
const changeColor = (c: number) => (c > 0 ? chartTheme.success : c < 0 ? chartTheme.danger : chartTheme.textMuted)
const changeWords = (c: number) => (c > 0 ? i18n.value.bump.up(c) : c < 0 ? i18n.value.bump.down(-c) : i18n.value.bump.same)
function cellText(r: BumpRow, p: number): string {
  const s = i18n.value.bump
  const v = r.values[p]
  return props.valueType === 'value' && v !== null ? `${s.rank(r.ranks[p]!)}（${withUnit(v)}）` : s.rank(r.ranks[p]!)
}
function seriesAria(r: BumpRow): string {
  const s = i18n.value.bump
  const parts = [r.name]
  if (r.first !== null) parts.push(s.fromTo(props.periods[firstIdx(r)], r.first, props.periods[lastIdx(r)], r.last!))
  if (r.change !== null) parts.push(changeWords(r.change))
  if (r.best !== null) parts.push(s.best(r.best))
  return parts.join(s.separator)
}
function pointLines(r: BumpRow, p: number): string[] {
  const s = i18n.value.bump
  const v = r.values[p]
  const lines = [r.name, props.periods[p]]
  if (r.ranks[p] === null) lines.push(s.noData)
  else lines.push(s.rank(r.ranks[p]!))
  if (props.valueType === 'value' && v !== null) lines.push(withUnit(v))
  return lines
}
const shortLabel = computed(() => nameClipper(rows.value.map((r) => r.name), labelW.value - 4, { min: 3 }))
const ariaLabel = computed(() => i18n.value.bump.ariaLabel(props.title || i18n.value.bump.title, rows.value.length, props.periods.length))

// ---- 高亮 ----
// 🔧 滑過、選取的那一條不在這批資料裡時不算，不然其他的一直是灰的
const rowNames = computed(() => rows.value.map((r) => r.name))
const hoverName = useHoverKey(() => rowNames.value)
const hoverPoint = ref<{ name: string; p: number } | null>(null)
const selectedName = usePresent(ref<string | null>(props.selected), () => rowNames.value)
watch(
  () => props.selected,
  (v) => (selectedName.value = v)
)
const focusName = computed(() => hoverName.value ?? selectedName.value)
const emphasis = (r: BumpRow): 'on' | 'off' | 'normal' => (focusName.value === null ? 'normal' : focusName.value === r.name ? 'on' : 'off')
/**
 * 線與點的樣子。✅ 點很多時，高亮的那一條只畫在最上面那一份，底下的跟其他條一樣是淡的：
 * 滑過不同的線時底下不用變，自成一層就不用重畫
 */
const baseLook = (r: BumpRow) => (many.value && emphasis(r) === 'on' ? 'off' : emphasis(r))
const lineColor = (r: BumpRow) => (baseLook(r) === 'off' ? chartPalette.muted : colorOf(r))
const focusView = computed(() => rowViews.value.find((v) => v.r.name === focusName.value) ?? null)
function toggle(r: BumpRow): void {
  selectedName.value = selectedName.value === r.name ? null : r.name
  emit('update:selected', selectedName.value)
  emit('series-click', r)
}
function toggleByName(name: string): void {
  const r = rows.value.find((x) => x.name === name)
  if (r) toggle(r)
}

// ---- 比較兩期 ----
const selectCls =
  'h-7 rounded-md border border-stroke-light bg-surface-primary px-1.5 text-xs text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
/** 檢查並排好兩期（超出範圍或同一期時視為不比較） */
function normalizeCompare(c: readonly [number, number] | null | undefined): [number, number] | null {
  if (!c) return null
  const n = props.periods.length
  const a = Math.round(c[0])
  const b = Math.round(c[1])
  if (!(a >= 0 && b >= 0 && a < n && b < n) || a === b) return null
  return a < b ? [a, b] : [b, a]
}
/** 選的（或外面給的）兩期；期別還沒載入時先留著 */
const comparePicked = ref<readonly [number, number] | null>(props.compare ?? null)
watch(
  () => props.compare?.join(),
  () => (comparePicked.value = props.compare ?? null)
)
const compareLocal = computed(() => normalizeCompare(comparePicked.value))
// 🔧 多了一期（或往前推一期）時跟著同樣的兩期（原本會清掉，或變成比較別的兩期）；有一期不在了才取消
useItemMoves({
  items: () => props.periods,
  id: (p) => p,
  mark: () => null,
  current: () => comparePicked.value ?? [],
  model: { name: 'compare', given: () => props.compare ?? null },
  moved: (move) => {
    const was = comparePicked.value
    if (!was) return
    const [a, b] = move(was)
    if (a === was[0] && b === was[1]) return
    comparePicked.value = a === null || b === null ? null : [a, b]
    emit('update:compare', comparePicked.value && [...comparePicked.value])
  },
})
function setCompare(c: [number, number] | null): void {
  comparePicked.value = normalizeCompare(c)
  emit('update:compare', compareLocal.value ? [...compareLocal.value] : null)
  announcement.value = compareLocal.value ? compareSummary.value : i18n.value.bump.clearCompare
}
/** 選單選一期：另一端還沒選時補上第一期或最後一期 */
function pickPeriod(end: 0 | 1, raw: string): void {
  if (raw === '') {
    setCompare(null)
    return
  }
  const v = Number(raw)
  const n = props.periods.length
  const cur = compareLocal.value ?? [0, n - 1]
  const next: [number, number] = end === 0 ? [v, cur[1]] : [cur[0], v]
  if (next[0] === next[1]) {
    // 兩端同一期：把另一端推到相鄰的期
    if (end === 0) next[1] = v < n - 1 ? v + 1 : v - 1
    else next[0] = v > 0 ? v - 1 : v + 1
  }
  setCompare(next)
  jumpTo(x(v))
}
const movers = computed(() => (compareLocal.value ? compareBumpPeriods(rows.value, compareLocal.value[0], compareLocal.value[1]) : []))
const gainers = computed(() => movers.value.filter((m) => m.change > 0).slice(0, 3))
const decliners = computed(() =>
  movers.value
    .filter((m) => m.change < 0)
    .reverse()
    .slice(0, 3)
)
const moverGroups = computed(() =>
  [
    { key: 'up', label: i18n.value.bump.gainers, items: gainers.value },
    { key: 'down', label: i18n.value.bump.decliners, items: decliners.value },
  ].filter((g) => g.items.length)
)
const compareSummary = computed(() => {
  const c = compareLocal.value
  if (!c) return ''
  const up = movers.value.filter((m) => m.change > 0).length
  const down = movers.value.filter((m) => m.change < 0).length
  return i18n.value.bump.compareSummary(props.periods[c[0]], props.periods[c[1]], up, down)
})
/** 右側標示的名次變化：比較時是兩期之間，否則是首末期 */
function changeOf(r: BumpRow): number | null {
  const c = compareLocal.value
  if (!c) return r.change
  const a = r.ranks[c[0]]
  const b = r.ranks[c[1]]
  return a === null || a === undefined || b === null || b === undefined ? null : a - b
}

/** 點的數量多：見 baseLook。每一點有圓點、名次兩個元素，比其他圖早一點開始 */
const many = computed(() => rows.value.length * props.periods.length > MANY_DOTS / 2)
/** 每一條要畫的東西。✅ 先算好，滑過時不用重算 */
const rowViews = computed(() =>
  rows.value.map((r, i) => {
    const first = firstIdx(r)
    const last = lastIdx(r)
    const wide = roomBetweenDots.value >= nameWidth(r)
    return {
      r,
      key: rowKeys.value[i],
      path: linePath(r),
      dots: r.ranks.flatMap((rank, p) => {
        const py = pointY(r, p)
        return rank === null || py === null ? [] : [{ p, rank, x: x(p), y: py }]
      }),
      label: shortLabel.value(r.name),
      start: r.first !== null && (first === 0 || wide) ? { x: x(first) - dotR.value - 6, y: labelY(r, first) } : null,
      end: r.last !== null && (last === props.periods.length - 1 || wide) ? { x: x(last) + dotR.value + 6, y: labelY(r, last) } : null,
      change: changeOf(r),
      aria: seriesAria(r),
    }
  }),
)

const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const hp = hoverPoint.value
  if (!hp) return null
  const r = rows.value.find((x) => x.name === hp.name)
  const py = r ? pointY(r, hp.p) : null
  if (!r || py === null) return null
  return { lines: pointLines(r, hp.p), style: tooltipPlacement(x(hp.p), py, chartWidth.value, chartHeight.value) }
})

// ---- 鍵盤 ----
const rowEls = new Map<string, SVGGElement>()
function setRowEl(name: string, el: SVGGElement | null): void {
  if (el) rowEls.set(name, el)
  else rowEls.delete(name)
}
const focusKey = ref<string | null>(null)
const kbFocus = ref<string | null>(null)
const tabStop = computed(() => (focusKey.value && rows.value.some((r) => r.name === focusKey.value) ? focusKey.value : (byLast.value[0]?.name ?? null)))
const announcement = ref('')
function onFocus(e: FocusEvent, r: BumpRow): void {
  focusKey.value = r.name
  kbFocus.value = isKeyboardFocus(e) ? r.name : null
  hoverName.value = r.name
  announcement.value = seriesAria(r)
}
function onBlur(): void {
  kbFocus.value = null
  hoverName.value = null
  hoverPoint.value = null
}
function onKey(e: KeyboardEvent, r: BumpRow): void {
  if (isShortcut(e)) return
  const list = byLast.value
  const i = list.findIndex((x) => x.name === r.name)
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const next = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]
    focusKey.value = next.name
    const name = next.name
    void nextTick(() => rowEls.get(name)?.focus())
    return
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    const n = props.periods.length
    const step = e.key === 'ArrowRight' ? 1 : -1
    // 第一次按：往右從看得到的第一期、往左從看得到的最後一期開始
    const p = hoverPoint.value?.name === r.name ? Math.max(0, Math.min(n - 1, hoverPoint.value.p + step)) : startFrom(step > 0 ? 0 : n - 1, n, x)
    hoverPoint.value = { name: r.name, p }
    // 最後一期連右邊的名稱一起看
    reveal(x(p) - dotR.value, p === n - 1 ? chartWidth.value : x(p) + dotR.value)
    announcement.value = pointLines(r, p).join(i18n.value.bump.separator)
    return
  }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    toggle(r)
  } else if (e.key === 'Escape') {
    const hovered = hoverPoint.value !== null
    hoverPoint.value = null
    if (selectedName.value !== null) {
      selectedName.value = null
      emit('update:selected', null)
    } else if (compareLocal.value) {
      // 先取消高亮，再清除比較
      setCompare(null)
    } else if (!hovered) return
    e.preventDefault()
  }
}

defineExpose({
  /** 各序列的名次與變化 */
  rows: () => rows.value,
  /** 比較兩期（同 v-model:compare；null 清除） */
  setCompare,
  /** 目前比較期間的名次變化（進步多到退步多） */
  movers: () => movers.value,
})
</script>

<style scoped>
.bp-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .bp-link:hover {
    text-decoration: underline;
  }
}
.bp-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
/* 捲動時名次換了，名稱滑到新的位置：看得出誰上誰下 */
.bp-pin {
  transition: transform 0.15s ease;
}
@media (prefers-reduced-motion: reduce) {
  .bp-pin {
    transition: none;
  }
}
</style>
