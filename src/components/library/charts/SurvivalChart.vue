<template>
  <div class="survival-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點一組強調 -->
      <button
        v-for="gv in groupViews"
        :key="gv.group.key"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1 tabular-nums hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        :class="gv.selected ? 'font-semibold text-content-primary' : ''"
        :style="{ opacity: gv.dim ? 0.5 : 1 }"
        :aria-pressed="gv.selected"
        :data-legend="gv.group.key"
        @click="toggleSelect(gv.index)"
      >
        <span class="inline-block h-0.5 w-3.5" :style="{ background: gv.color }" />
        {{ legendText(gv.group) }}
      </button>
      <span v-if="logRankText" class="tabular-nums" data-log-rank>{{ logRankText }}</span>
      <span v-if="props.lifeSelectable && groups.length" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.lifeLevel" data-life-switch>
        <button
          v-for="v in lifeOptions"
          :key="v"
          type="button"
          class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
          :aria-pressed="life === v"
          :title="t.lifeLevelTitle(`${levelPct(v)}%`)"
          :data-life="v"
          @click="setLife(v)"
        >{{ levelName(v) }}</button>
      </span>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!groups.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="sv-svg block touch-pan-y touch-pinch-zoom"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 軸與格線 -->
        <g aria-hidden="true">
          <g v-for="tk in yTicks" :key="tk.v">
            <line :x1="M.l" :x2="M.l + plotW" :y1="tk.y" :y2="tk.y" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }" data-y-tick>{{ tk.label }}</text>
          </g>
          <g v-for="tk in xTicks" :key="tk.v">
            <text :x="tk.x" :y="M.t + plotH + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
          <line :x1="M.l" :x2="M.l + plotW" :y1="M.t + plotH" :y2="M.t + plotH" :style="{ stroke: chartTheme.axis }" shape-rendering="crispEdges" />
          <text :x="M.l + plotW" :y="M.t + plotH + 29" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.timeLabel || t.time }}</text>
        </g>

        <!-- 觀察中數量 -->
        <g v-if="props.showAtRisk" aria-hidden="true" data-at-risk>
          <text :x="0" :y="riskY(-1)" dy="0.35em" font-size="10" font-weight="600" :style="{ fill: chartTheme.textMuted }">{{ t.atRiskTitle }}</text>
          <g v-for="(gv, gi) in groupViews" :key="`rk-${gv.group.key}`" :opacity="gv.dim ? 0.4 : 1" :data-risk-row="gv.group.key">
            <text v-if="gv.group.key" :x="0" :y="riskY(gi)" dy="0.35em" font-size="10" :style="{ fill: gv.color }">{{ shortGroup(labelText(gv.group.key)) }}</text>
            <text v-for="tk in xTicks" :key="tk.v" :x="tk.x" :y="riskY(gi)" dy="0.35em" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.text }">{{ numberAtRisk(gv.group, tk.v) }}</text>
          </g>
        </g>

        <!-- 信賴帶 -->
        <template v-if="props.showConfidence">
          <path
            v-for="gv in groupViews"
            :key="`ci-${gv.group.key}`"
            :d="gv.band"
            :style="{ fill: gv.color }"
            :fill-opacity="gv.dim ? 0.04 : 0.12"
            pointer-events="none"
            :data-band="gv.group.key"
          />
        </template>

        <!-- 壽命水準（預設中位，50%）虛線 -->
        <g v-if="props.showMedian" aria-hidden="true">
          <template v-for="gv in groupViews" :key="`md-${gv.group.key}`">
            <path
              v-if="gv.medianX !== null"
              :d="`M${M.l},${yOf(1 - life)}H${gv.medianX}V${M.t + plotH}`"
              fill="none"
              :style="{ stroke: gv.color }"
              stroke-width="1"
              stroke-dasharray="3 3"
              :stroke-opacity="gv.dim ? 0.25 : 0.8"
              :data-median="gv.group.key"
            />
          </template>
        </g>

        <!-- 存活曲線（階梯） -->
        <g fill="none" pointer-events="none">
          <path
            v-for="gv in groupViews"
            :key="`line-${gv.group.key}`"
            :d="gv.line"
            :style="{ stroke: gv.color }"
            :stroke-width="gv.selected ? 2.75 : 2"
            :stroke-opacity="gv.dim ? 0.3 : 1"
            :data-curve="gv.group.key"
          />
        </g>

        <!-- 設限：曲線上的短直線 -->
        <g v-if="props.showCensored" pointer-events="none" aria-hidden="true">
          <template v-for="gv in groupViews" :key="`cs-${gv.group.key}`">
            <path v-if="gv.manyCensors" :d="gv.manyCensors" fill="none" :style="{ stroke: gv.color }" stroke-width="1.5" :stroke-opacity="gv.dim ? 0.3 : 1" data-censors />
            <line
              v-for="(c, ci) in gv.censors"
              :key="ci"
              :x1="c.x"
              :x2="c.x"
              :y1="c.y - 4"
              :y2="c.y + 4"
              :style="{ stroke: gv.color }"
              stroke-width="1.5"
              :stroke-opacity="gv.dim ? 0.3 : 1"
              data-censor
            />
          </template>
        </g>

        <!-- 固定的時間線 -->
        <g v-if="probeX !== null" pointer-events="none" data-probe-line>
          <line :x1="probeX" :x2="probeX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.text }" stroke-width="1.5" />
          <template v-for="gv in groupViews" :key="`pd-${gv.group.key}`">
            <circle v-if="gv.probeY !== null" :cx="probeX" :cy="gv.probeY" r="3.5" :style="{ fill: gv.color, stroke: chartTheme.surface }" stroke-width="1.5" />
          </template>
        </g>
        <!-- 滑鼠十字線 -->
        <line v-if="hoverX !== null" :x1="hoverX" :x2="hoverX" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.textMuted }" stroke-width="1" stroke-dasharray="2 2" pointer-events="none" data-crosshair />

        <rect :x="M.l" :y="M.t" :width="plotW" :height="plotH" fill="transparent" class="cursor-crosshair" data-hit @mousemove="onMove" @pointermove="onTouchMove" @click="onClick" />
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
        <div
          v-if="tooltipVisible && tooltipData && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-semibold text-content-primary">{{ t.atTime(timeText(tooltipData.time)) }}</div>
          <div v-for="r in tooltipData.rows" :key="r.key" class="tabular-nums" :style="{ color: r.color }">
            <span v-if="r.key" class="mr-1">{{ labelText(r.key) }}</span>{{ pct(r.survival) }}
            <span class="text-content-tertiary">[{{ pct(r.lower) }}, {{ pct(r.upper) }}]{{ t.separator }}{{ t.atRisk(r.atRisk) }}</span>
          </div>
        </div>
      </slot>
    </div>

    <!-- 探針的讀數：寫在下面，點了之後圖不會往下跳 -->
    <p v-if="probe !== null" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-probe-text>
      {{ probeText }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-probe
        @click="setProbe(null)"
      >{{ t.clear }}</button>
    </p>

    <!-- 選一組後與其他組兩兩比較 -->
    <div v-if="comparison" class="flex flex-col gap-1 text-xs text-content-secondary" data-comparison>
      <p class="font-medium text-content-primary">{{ t.comparisonTitle(selName) }}</p>
      <ul class="flex flex-wrap gap-1.5">
        <li v-for="c in comparison.items" :key="c.key" class="inline-flex items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-compare-item="c.key">
          <span class="inline-block h-2 w-2 shrink-0 rounded-sm" :style="{ background: c.color }" aria-hidden="true" />{{ c.text }}
        </li>
      </ul>
      <p>{{ t.comparisonNote(timeText(comparison.tau), alphaText) }}</p>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.groupHeader }}</th>
            <th scope="col">{{ t.nHeader }}</th>
            <th scope="col">{{ t.eventsHeader }}</th>
            <th scope="col">{{ t.censoredHeader }}</th>
            <th scope="col">{{ t.medianHeader }}</th>
            <th v-if="life !== 0.5" scope="col">{{ levelName(life) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in groups" :key="g.key">
            <th scope="row">{{ g.key ? labelText(g.key) : t.all }}</th>
            <td>{{ g.n }}</td>
            <td>{{ g.events }}</td>
            <td>{{ g.n - g.events }}</td>
            <td>{{ g.median === null ? t.notReached : timeText(g.median) }}</td>
            <td v-if="life !== 0.5">{{ lifeText(g) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { compareSurvival, logRank, numberAtRisk, stepAt, survivalAt, survivalGroups, survivalQuantile, type SurvivalGroup } from './utils/survival'
import { MANY_DOTS, dotPath, lineRows } from './utils/thin'
import { estimateTextWidth } from './utils/chartText'
import { tickX } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { nameClipper } from '../shared/textClip'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * SurvivalChart —— 存活曲線（Kaplan–Meier）
 *
 * 每筆一個個體（設備、零件、批次）：觀察時間與結果（故障或還沒壞就結束觀察 = 設限）。
 * 曲線是「撐過 t 的比例」，能正確處理還沒壞的個體 —— 直接平均故障時間會低估壽命。比較不同供應商、機型、製程條件的壽命。
 *
 * - 階梯曲線加信賴帶（Greenwood 變異數、log-log 轉換）；設限畫成曲線上的短直線；50% 虛線標出中位壽命
 * - 兩組以上時標題列寫出 log-rank 檢定的 p 值
 * - 滑過顯示十字線與各組在該時間的存活比例、信賴區間、仍在觀察的數量；點一下固定時間線（v-model:probe-time）
 * - 點圖例強調一組（v-model:selected）；鍵盤 ← → 逐個事件時間、↑ ↓ 換組、Enter 固定時間線、Esc 依序關閉
 * - life-selectable：切換壽命水準（v-model:life-level），例如 B10 是 10% 已故障的時間
 * - show-at-risk：圖下列出各時間仍在觀察的數量，尾端數量少時曲線不可靠
 * - show-comparison：強調一組後，與其他各組比較平均壽命差與兩兩檢定
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

/** 提示框的資料 */
export interface SurvivalTooltip {
  time: number
  rows: Array<{ key: string; color: string; survival: number; lower: number; upper: number; atRisk: number }>
}

export interface SurvivalChartProps {
  /** 每筆一個個體，例如 { unit: 'P-001', hours: 1840, failed: true, supplier: 'A' } */
  data: Record<string, unknown>[]
  timeField?: string
  /** 事件欄位：true / 1 / 'failure' 等視為故障，其餘視為設限 */
  eventField?: string
  /** 分組欄位；空字串時全部一組 */
  groupField?: string
  /** 組的順序 */
  groups?: string[]
  /** 信賴水準 */
  confidence?: number
  showConfidence?: boolean
  /** 畫出設限的位置 */
  showCensored?: boolean
  /** 虛線標出壽命水準（預設中位壽命） */
  showMedian?: boolean
  /** 壽命水準：已故障的比例（v-model:life-level）；0.5 是中位壽命、0.1 是 B10 */
  lifeLevel?: number
  /** 標題列顯示壽命水準切換 */
  lifeSelectable?: boolean
  /** 可切換的壽命水準 */
  lifeLevels?: number[]
  /** 圖下列出各組仍在觀察的數量 */
  showAtRisk?: boolean
  /** 強調一組後，與其他各組兩兩比較（要綁定 v-model:selected） */
  showComparison?: boolean
  /** 強調的組（v-model:selected） */
  selected?: string | null
  /** 固定的時間線（v-model:probe-time） */
  probeTime?: number | null
  /** 時間軸範圍；不給時 0 到最長的觀察時間 */
  timeDomain?: [number, number] | null
  colors?: string[] | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 時間軸名稱 */
  timeLabel?: string
  /** 時間單位（例如「小時」） */
  timeUnit?: string
  timeFormat?: ((value: number) => string) | null
  labelFormat?: ((label: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.survival)

const props = withDefaults(defineProps<SurvivalChartProps>(), {
  timeField: 'time',
  eventField: 'event',
  groupField: '',
  groups: () => [],
  confidence: 0.95,
  showConfidence: true,
  showCensored: true,
  showMedian: true,
  lifeLevel: 0.5,
  lifeSelectable: false,
  lifeLevels: () => [0.1, 0.25, 0.5],
  showAtRisk: false,
  showComparison: false,
  selected: null,
  probeTime: null,
  timeDomain: null,
  colors: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  timeLabel: '',
  timeUnit: '',
  timeFormat: null,
  labelFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'time-hover', time: number | null): void
  (e: 'group-click', group: SurvivalGroup): void
  (e: 'update:selected', key: string | null): void
  (e: 'update:probeTime', time: number | null): void
  (e: 'update:lifeLevel', level: number): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const { onPointermove: onTouchMove } = useTouchHover(containerRef, { clear: clearHover, follow: onMove, marks: '[data-hit]', data: () => props.data })

// === 資料 ===
const groups = computed(() =>
  survivalGroups(props.data, {
    timeField: props.timeField,
    eventField: props.eventField,
    groupField: props.groupField || undefined,
    groups: props.groups,
    confidence: props.confidence,
  })
)
const test = computed(() => logRank(groups.value))
/** 每組的最後觀察時間（曲線畫到這裡） */
const lastTime = (g: SurvivalGroup) => g.records.reduce((m, r) => Math.max(m, r.time), 0)
/** 所有事件與設限的時間（鍵盤逐點移動用） */
const stepTimes = computed(() => [...new Set(groups.value.flatMap((g) => g.records.map((r) => r.time)))].sort((a, b) => a - b))

// === 文字 ===
const timeText = (v: number) => {
  const s = props.timeFormat ? props.timeFormat(v) : numberText(v, 4, xDomain.value[1] - xDomain.value[0])
  return props.timeUnit ? `${s} ${props.timeUnit}` : s
}
const labelText = (k: string) => (props.labelFormat ? props.labelFormat(k) : k)
const pct = (v: number) => `${(v * 100).toFixed(v > 0 && v < 0.1 ? 1 : 0)}%`
const groupName = (g: SurvivalGroup) => (g.key ? labelText(g.key) : t.value.all)
const pText = (p: number) => (p < 0.001 ? '< 0.001' : `= ${p.toFixed(3)}`)

// === 壽命水準 ===
const validLevel = (v: number) => (v > 0 && v < 1 ? v : 0.5)
const lifeLocal = ref(props.lifeLevel)
watch(
  () => props.lifeLevel,
  (v) => (lifeLocal.value = v)
)
const life = computed(() => validLevel(lifeLocal.value))
const lifeOptions = computed(() => [...new Set(props.lifeLevels.filter((v) => v > 0 && v < 1))].sort((a, b) => a - b))
const levelPct = (v: number) => Number((v * 100).toFixed(1))
const levelName = (v: number) => `B${levelPct(v)}`
const lifeOf = (g: SurvivalGroup) => (life.value === 0.5 ? g.median : survivalQuantile(g.steps, 1 - life.value))
function lifeText(g: SurvivalGroup): string {
  const v = lifeOf(g)
  if (v !== null) return timeText(v)
  return life.value === 0.5 ? t.value.notReached : t.value.notReachedAt(`${levelPct(1 - life.value)}%`)
}
function setLife(v: number): void {
  if (v === lifeLocal.value) return
  lifeLocal.value = v
  emit('update:lifeLevel', v)
  liveText.value = groups.value.map(legendText).join(t.value.listSeparator)
}

function legendText(g: SurvivalGroup): string {
  return life.value === 0.5 ? t.value.legend(groupName(g), g.n, lifeText(g)) : t.value.legendLife(groupName(g), g.n, levelName(life.value), lifeText(g))
}
const logRankText = computed(() => {
  const r = test.value
  return r ? t.value.logRank(pText(r.p), r.p < 1 - props.confidence) : ''
})

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = computed(() => Math.max(160, effectiveHeight.value))
/** 觀察中數量表：標題一列、每組一列 */
const RISK_ROW = 14
const riskH = computed(() => (props.showAtRisk ? (groups.value.length + 1) * RISK_ROW + 6 : 0))
const M = computed(() => {
  // 組名放在數字左邊，最多讓出 90px
  const names = props.showAtRisk ? Math.min(90, maxOf(groups.value.map((g) => estimateTextWidth(labelText(g.key), 10)), 0)) + 18 : 0
  return { l: Math.max(40, names), r: 14, t: 10, b: 34 + riskH.value }
})
const shortGroup = computed(() => nameClipper(groups.value.map((g) => labelText(g.key)), M.value.l - 16, { size: 10 }))
const riskY = (row: number) => M.value.t + plotH.value + 34 + 6 + (row + 1) * RISK_ROW + RISK_ROW / 2
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(10, svgHeight.value - M.value.t - M.value.b))
const xDomain = computed<[number, number]>(() => {
  if (props.timeDomain) return props.timeDomain
  const max = maxOf(groups.value.map(lastTime), 0)
  return [0, max > 0 ? max : 1]
})
const xScale = computed(() => d3.scaleLinear().domain(xDomain.value).range([M.value.l, M.value.l + plotW.value]))
const yOf = (s: number) => M.value.t + (1 - s) * plotH.value
const yTicks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((v) => ({ v, y: Math.round(yOf(v)) + 0.5, label: `${v * 100}%` })))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 80)))
  const ticks = xScale.value.ticks(n)
  const text = ticksFormat(ticks, props.timeFormat)
  return ticks.map((v) => ({ v, x: tickX(xScale.value(v), text(v), 10, svgWidth.value), label: text(v) }))
})

const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
const colorOf = (i: number) => palette.value[i] ?? chartPalette.other

/** 撐過 t 的比例與信賴區間、仍在觀察的數量 */
function stateAt(g: SurvivalGroup, time: number): { survival: number; lower: number; upper: number; atRisk: number } {
  const st = stepAt(g.steps, time)!
  return { survival: st.survival, lower: st.lower, upper: st.upper, atRisk: numberAtRisk(g, time) }
}

// === 互動狀態 ===
const hoverTime = ref<number | null>(null)
const tooltipVisible = ref(false)
const liveText = ref('')
const internalProbe = ref<number | null>(props.probeTime)
watch(
  () => props.probeTime,
  (v) => {
    internalProbe.value = v
  }
)
const probe = computed(() => (internalProbe.value !== null && Number.isFinite(internalProbe.value) && groups.value.length ? internalProbe.value : null))
const selIndex = computed(() => {
  if (picked.value === null) return null
  const i = groups.value.findIndex((g) => g.key === String(picked.value))
  return i < 0 ? null : i
})

// === 與其他組比較 ===
const alphaText = computed(() => String(Number((1 - props.confidence).toFixed(4))))
const selName = computed(() => (selIndex.value === null ? '' : groupName(groups.value[selIndex.value])))
const comparison = computed(() => {
  if (!props.showComparison || selIndex.value === null) return null
  const r = compareSurvival(groups.value, groups.value[selIndex.value].key)
  if (!r) return null
  return {
    tau: r.tau,
    items: r.items.map((c) => {
      const i = groups.value.findIndex((g) => g.key === c.key)
      const abs = timeText(Math.abs(c.diff))
      const text = t.value.comparisonDiff(groupName(groups.value[i]), abs === timeText(0) ? abs : `${c.diff > 0 ? '+' : '−'}${abs}`)
      return { ...c, color: colorOf(i), text: c.p === null ? text : `${text}${t.value.separator}${t.value.comparisonP(pText(c.p), c.p < 1 - props.confidence)}` }
    }),
  }
})

const groupViews = computed(() => {
  const x = xScale.value
  const [d0, d1] = xDomain.value
  const clampX = (v: number) => x(Math.max(d0, Math.min(d1, v)))
  return groups.value.map((group, index) => {
    const end = lastTime(group)
    // ✅ 幾萬步的階梯：同一欄像素裡只留頭尾
    const px = group.steps.map((s) => clampX(s.time))
    const steps = lineRows(px, group.steps.map((s) => yOf(s.survival)), group.steps.map((s) => yOf(s.lower)), group.steps.map((s) => yOf(s.upper))).map((i) => group.steps[i])
    // 階梯：每一步畫到下一步的時間，最後一段畫到最後觀察時間
    const pts = steps.map((s, i) => ({ s, next: i + 1 < steps.length ? steps[i + 1].time : end }))
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${clampX(p.s.time)},${yOf(p.s.survival)}H${clampX(p.next)}`).join('')
    const upper = pts.map((p, i) => `${i ? 'L' : 'M'}${clampX(p.s.time)},${yOf(p.s.upper)}H${clampX(p.next)}`).join('')
    const lower = [...pts].reverse().map((p) => `L${clampX(p.next)},${yOf(p.s.lower)}H${clampX(p.s.time)}`).join('')
    const censors = group.records
      .filter((r) => !r.event && r.time >= d0 && r.time <= d1)
      .map((r) => ({ x: x(r.time), y: yOf(survivalAt(group.steps, r.time) ?? 1) }))
    const many = censors.length > MANY_DOTS
    const selected = selIndex.value === index
    const lifeAt = lifeOf(group)
    return {
      group,
      index,
      color: colorOf(index),
      line,
      band: `${upper}${lower}Z`,
      censors: many ? [] : censors,
      manyCensors: many ? dotPath(censors.map((c) => c.x), censors.map((c) => c.y - 4), { mark: 'v8' }) : '',
      medianX: lifeAt !== null && lifeAt <= d1 ? x(lifeAt) : null,
      probeY: probe.value !== null ? yOf(stateAt(group, probe.value).survival) : null,
      selected,
      dim: selIndex.value !== null && !selected,
    }
  })
})

const probeX = computed(() => (probe.value === null ? null : xScale.value(Math.max(xDomain.value[0], Math.min(xDomain.value[1], probe.value)))))
const hoverX = computed(() => (tooltipVisible.value && hoverTime.value !== null ? xScale.value(hoverTime.value) : null))

function rowsAt(time: number): SurvivalTooltip['rows'] {
  return groups.value.map((g, i) => ({ key: g.key, color: colorOf(i), ...stateAt(g, time) }))
}
const tooltipData = computed<SurvivalTooltip | null>(() => (tooltipVisible.value && hoverTime.value !== null ? { time: hoverTime.value, rows: rowsAt(hoverTime.value) } : null))
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d) return {}
  const top = maxOf(d.rows.map((r) => r.survival))
  return tooltipPlacement(xScale.value(d.time), yOf(top), svgWidth.value, svgHeight.value)
})
const probeText = computed(() => {
  const p = probe.value
  if (p === null) return ''
  const parts = rowsAt(p).map((r) => (r.key ? `${labelText(r.key)} ${pct(r.survival)}` : pct(r.survival)))
  return t.value.probe(timeText(p), parts.join(t.value.listSeparator))
})

function timeAt(event: MouseEvent): number {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  const x = event.clientX - (rect?.left ?? 0)
  const [d0, d1] = xDomain.value
  return Math.max(d0, Math.min(d1, xScale.value.invert(x)))
}
function show(time: number): void {
  if (tooltipVisible.value && hoverTime.value === time) return
  hoverTime.value = time
  tooltipVisible.value = true
  liveText.value = `${t.value.atTime(timeText(time))}${t.value.separator}${rowsAt(time)
    .map((r) => (r.key ? `${labelText(r.key)} ${pct(r.survival)}` : pct(r.survival)))
    .join(t.value.listSeparator)}`
  emit('time-hover', time)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('time-hover', null)
}
function onMove(event: MouseEvent): void {
  show(timeAt(event))
}
function onClick(event: MouseEvent): void {
  setProbe(timeAt(event))
}

function setProbe(v: number | null): void {
  internalProbe.value = v
  emit('update:probeTime', v)
  liveText.value = v === null ? t.value.cleared : probeText.value
}
function setSelected(k: string | null): void {
  picked.value = k
}
function toggleSelect(i: number): void {
  const g = groups.value[i]
  if (!g) return
  emit('group-click', g)
  const was = selIndex.value === i
  setSelected(was ? null : g.key)
  liveText.value = was ? t.value.cleared : legendText(g)
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const times = stepTimes.value
  if (!times.length) return
  const k = event.key
  if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const cur = tooltipVisible.value && hoverTime.value !== null ? hoverTime.value : null
    let next: number
    if (k === 'Home') next = times[0]
    else if (k === 'End') next = times[times.length - 1]
    else if (cur === null) next = probe.value ?? (k === 'ArrowLeft' ? times[times.length - 1] : times[0])
    else if (k === 'ArrowRight') next = times.find((v) => v > cur + 1e-9) ?? times[times.length - 1]
    else next = [...times].reverse().find((v) => v < cur - 1e-9) ?? times[0]
    show(next)
    return
  }
  if (k === 'ArrowUp' || k === 'ArrowDown') {
    event.preventDefault()
    const n = groups.value.length
    if (n < 2) return
    const cur = selIndex.value
    const next = cur === null ? (k === 'ArrowDown' ? 0 : n - 1) : (cur + (k === 'ArrowDown' ? 1 : -1) + n) % n
    setSelected(groups.value[next].key)
    liveText.value = legendText(groups.value[next])
    return
  }
  if ((k === 'Enter' || k === ' ') && tooltipVisible.value && hoverTime.value !== null) {
    event.preventDefault()
    setProbe(hoverTime.value)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (probe.value !== null) setProbe(null)
    else if (selIndex.value !== null) {
      setSelected(null)
      liveText.value = t.value.cleared
    } else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const lives = groups.value.map((g) => `${groupName(g)} ${lifeText(g)}`).join(t.value.listSeparator)
  const head = life.value === 0.5 ? t.value.summary(name, groups.value.length, lives) : t.value.summaryLife(name, groups.value.length, levelName(life.value), lives)
  return `${head}${logRankText.value ? `${t.value.separator}${logRankText.value}` : ''}${t.value.keyHint}`
})

defineExpose({
  /** 各組的 Kaplan–Meier 結果 */
  groups: () => groups.value,
  /** log-rank 檢定（少於兩組時為 null） */
  logRank: () => test.value,
  /** 切換壽命水準（已故障的比例） */
  setLifeLevel: setLife,
  /** 強調的組與其他各組的比較；沒有時為 null */
  comparison: () => comparison.value,
})
</script>

<style scoped>
.sv-svg {
  overflow: visible;
  outline: none;
}

.sv-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
