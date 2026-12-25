<template>
  <div class="dumbbell-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span class="inline-flex items-center gap-1" data-legend="before">
        <svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4" :style="{ fill: chartTheme.surface, stroke: beforeColor, strokeWidth: 2 }" /></svg>
        {{ beforeName }}
      </span>
      <span class="inline-flex items-center gap-1" data-legend="after">
        <svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" :style="{ fill: props.direction === 'none' ? chartPalette.primary : chartTheme.textMuted }" /></svg>
        {{ afterName }}
      </span>
      <span v-if="props.direction !== 'none' && rows.length" class="inline-flex flex-wrap items-center gap-1 pointer-coarse:gap-y-2" data-summary>
        <!-- 點一下只看這一類（v-model:statusFilter），再點一次恢復 -->
        <button
          v-for="c in statusChips"
          :key="c.status"
          type="button"
          class="db-chip inline-flex items-center gap-0.5 rounded px-1 touch-target"
          :class="statusSel === c.status ? 'bg-accent-subtle' : ''"
          :style="{ color: c.color }"
          :aria-pressed="statusSel === c.status"
          :title="i18n.dumbbell.filterHint"
          :data-status-filter="c.status"
          @click="setStatusFilter(statusSel === c.status ? null : c.status)"
        >
          <span aria-hidden="true">{{ c.icon }}</span>{{ c.label }} {{ c.count }}
        </button>
      </span>
    </div>

    <div ref="containerRef" class="relative" :style="{ height: `${chartHeight}px` }">
      <p v-if="!rows.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.dumbbell.empty }}</p>
      <svg v-else :width="chartWidth" :height="chartHeight" class="block overflow-visible" role="group" :aria-label="ariaLabel" @mouseleave="hover = null">
        <!-- ===== 啞鈴 ===== -->
        <template v-if="props.mode === 'dumbbell'">
          <g aria-hidden="true">
            <g v-for="t in ticks" :key="`t${t}`">
              <line :x1="x(t)" :x2="x(t)" :y1="M.top" :y2="chartHeight - M.bottom" :style="{ stroke: chartTheme.grid }" />
              <text :x="x(t)" :y="chartHeight - M.bottom + 14" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ tickText(t) }}</text>
            </g>
            <text v-if="showChangeCol" :x="chartWidth - 4" :y="M.top - 8" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ i18n.dumbbell.change }}</text>
          </g>
          <!--
            每列的按鈕只放列名與圖形；數值與變化欄放在緊跟著的 g（aria-hidden、不攔滑鼠，點下去落在按鈕的整列底色上）：
            它們若在按鈕裡，可見文字會變成「錫膏印刷 1,850 620 −1,230」，跟無障礙名稱的順序對不上（WCAG 2.5.3）
          -->
          <template v-for="(r, i) in sorted" :key="sortedKeys[i]">
          <g
            :ref="(el) => setRowEl(i, el as SVGGElement | null)"
            role="button"
            :tabindex="i === tabStop ? 0 : -1"
            :aria-label="rowAria(r)"
            :aria-pressed="props.selectable ? isSel(r) : undefined"
            class="cursor-pointer outline-none"
            :data-row="r.label"
            :data-selected="isSel(r) || undefined"
            :style="{ opacity: dim(i) ? 0.35 : 1 }"
            @mouseenter="hover = i"
            @focus="onFocus($event, i)"
            @blur="onBlur"
            @keydown="onKey($event, i)"
            @click="emitClick(r)"
          >
            <rect :x="0" :y="rowY(i) - rowH / 2" :width="chartWidth" :height="rowH" :style="{ fill: hover === i || isSel(r) ? chartTheme.surfaceMuted : 'transparent' }" />
            <rect v-if="isSel(r)" :x="0" :y="rowY(i) - rowH / 2 + 3" width="3" :height="Math.max(2, rowH - 6)" rx="1.5" :style="{ fill: chartTheme.accent }" data-selected-mark />
            <rect v-if="kbFocus === i" :x="1" :y="rowY(i) - rowH / 2 + 1" :width="chartWidth - 2" :height="rowH - 2" rx="3" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" />
            <text :x="M.left - 10" :y="rowY(i)" dy="0.35em" text-anchor="end" font-size="12" :style="{ fill: chartTheme.text }">{{ shortLabel(r.label) }}</text>
            <line
              v-if="r.before !== null && r.after !== null"
              :x1="x(r.before)"
              :x2="x(r.after)"
              :y1="rowY(i)"
              :y2="rowY(i)"
              stroke-width="3"
              stroke-linecap="round"
              :style="{ stroke: lineColor(r), strokeOpacity: 0.55 }"
              data-bar
            />
            <circle v-if="r.before !== null" :cx="x(r.before)" :cy="rowY(i)" r="5" :style="{ fill: chartTheme.surface, stroke: beforeColor, strokeWidth: 2 }" data-before />
            <circle v-if="r.after !== null" :cx="x(r.after)" :cy="rowY(i)" r="6" :style="{ fill: afterColor(r), stroke: chartTheme.surface, strokeWidth: 1.5 }" data-after />
          </g>
          <g aria-hidden="true" pointer-events="none" :data-row-values="r.label" :style="{ opacity: dim(i) ? 0.35 : 1 }">
            <template v-if="props.showValues">
              <text v-if="valuePos(r, 'before', i)" v-bind="valuePos(r, 'before', i)" font-size="11" :style="{ fill: chartTheme.textMuted }" data-value>{{ fmt(r.before!) }}</text>
              <text v-if="valuePos(r, 'after', i)" v-bind="valuePos(r, 'after', i)" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }" data-value>{{ fmt(r.after!) }}</text>
            </template>
            <text v-if="showChangeCol" :x="chartWidth - 4" :y="rowY(i)" dy="0.35em" text-anchor="end" font-size="11" font-weight="600" :style="{ fill: statusColor(r) }" data-change>
              {{ changeText(r) }}
            </text>
          </g>
          </template>
          <g v-if="props.reference !== null" aria-hidden="true">
            <line :x1="x(props.reference)" :x2="x(props.reference)" :y1="M.top - 4" :y2="chartHeight - M.bottom" stroke-dasharray="4 3" :style="{ stroke: chartTheme.danger }" data-reference />
            <text :x="x(props.reference)" :y="M.top - 8" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.danger }">{{ props.referenceLabel || fmt(props.reference) }}</text>
          </g>
        </template>

        <!-- ===== 斜率 ===== -->
        <template v-else>
          <g aria-hidden="true">
            <line v-for="sx in [slopeX0, slopeX1]" :key="sx" :x1="sx" :x2="sx" :y1="M.top" :y2="chartHeight - M.bottom" :style="{ stroke: chartTheme.axis }" />
            <!-- 兩條軸靠得近時，兩個名稱各往外寫 -->
            <text :x="slopeX0 + (slopeHeadsApart ? 0 : 5)" :y="M.top - 10" :text-anchor="slopeHeadsApart ? 'middle' : 'end'" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ beforeName }}</text>
            <text :x="slopeX1 - (slopeHeadsApart ? 0 : 5)" :y="M.top - 10" :text-anchor="slopeHeadsApart ? 'middle' : 'start'" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ afterName }}</text>
            <line
              v-if="props.reference !== null"
              :x1="slopeX0"
              :x2="slopeX1"
              :y1="y(props.reference)"
              :y2="y(props.reference)"
              stroke-dasharray="4 3"
              :style="{ stroke: chartTheme.danger }"
              data-reference
            />
          </g>
          <!-- 兩側的名稱與數值放在緊跟著的 g（aria-hidden，滑鼠照樣可點），理由同上 -->
          <template v-for="(r, i) in sorted" :key="sortedKeys[i]">
          <g
            :ref="(el) => setRowEl(i, el as SVGGElement | null)"
            role="button"
            :tabindex="i === tabStop ? 0 : -1"
            :aria-label="rowAria(r)"
            :aria-pressed="props.selectable ? isSel(r) : undefined"
            class="cursor-pointer outline-none"
            :data-row="r.label"
            :data-selected="isSel(r) || undefined"
            :style="{ opacity: dim(i) ? 0.2 : 1 }"
            @mouseenter="hover = i"
            @focus="onFocus($event, i)"
            @blur="onBlur"
            @keydown="onKey($event, i)"
            @click="emitClick(r)"
          >
            <line
              v-if="r.before !== null && r.after !== null"
              :x1="slopeX0"
              :x2="slopeX1"
              :y1="y(r.before)"
              :y2="y(r.after)"
              :stroke-width="hover === i || kbFocus === i || isSel(r) ? 3.5 : 2"
              :style="{ stroke: lineColor(r) }"
              data-bar
            />
            <!-- 讓細線也好點 -->
            <line v-if="r.before !== null && r.after !== null" :x1="slopeX0" :x2="slopeX1" :y1="y(r.before)" :y2="y(r.after)" stroke-width="12" stroke="transparent" />
            <circle v-if="r.before !== null" :cx="slopeX0" :cy="y(r.before)" r="4" :style="{ fill: chartTheme.surface, stroke: beforeColor, strokeWidth: 2 }" data-before />
            <circle v-if="r.after !== null" :cx="slopeX1" :cy="y(r.after)" r="5" :style="{ fill: afterColor(r) }" data-after />
          </g>
          <g aria-hidden="true" class="cursor-pointer" :data-row-values="r.label" :style="{ opacity: dim(i) ? 0.2 : 1 }" @mouseenter="hover = i" @click="emitClick(r)">
            <text v-if="r.before !== null" :x="slopeX0 - 8" :y="slopeLabels.left[i]" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }">
              {{ shortLabel(r.label) }} <tspan v-if="props.showValues" :style="{ fill: chartTheme.textMuted }">{{ fmt(r.before) }}</tspan>
            </text>
            <text v-if="r.after !== null" :x="slopeX1 + 8" :y="slopeLabels.right[i]" dy="0.35em" text-anchor="start" font-size="11" :style="{ fill: chartTheme.text }">
              <tspan v-if="props.showValues" font-weight="600">{{ fmt(r.after) }}</tspan> {{ shortLabel(r.label) }}
            </text>
          </g>
          </template>
        </template>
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
    </div>

    <!-- 選取列的合計：前後合計、變化與平均變化 -->
    <div
      v-if="selRows.length && selSummary"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-stroke-light bg-surface-secondary px-3 py-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-selection-summary
    >
      <span class="font-semibold text-content-primary" data-selection-count>{{ i18n.dumbbell.selectedCount(selRows.length) }}</span>
      <template v-if="selSummary.compared">
        <span data-selection-before>{{ i18n.dumbbell.sum(beforeName, withUnit(fmt(selSummary.beforeSum))) }}</span>
        <span data-selection-after>{{ i18n.dumbbell.sum(afterName, withUnit(fmt(selSummary.afterSum))) }}</span>
        <span data-selection-delta>
          {{ i18n.dumbbell.change }}
          <strong :style="{ color: deltaColor(selSummary.delta) }">{{ withUnit(signedNum(selSummary.delta)) }}</strong>
          <template v-if="selSummary.pct !== null">（{{ signed(d3.format('.1f')(selSummary.pct * 100), selSummary.pct) }}%）</template>
        </span>
        <span v-if="selSummary.compared > 1 && selSummary.meanDelta !== null" data-selection-mean>
          {{ i18n.dumbbell.meanChange }} <strong class="text-content-primary">{{ withUnit(signedNum(selSummary.meanDelta)) }}</strong>
        </span>
      </template>
      <button type="button" class="db-link ml-auto touch-target" data-export-ignore data-clear-selection @click="clearSelection">{{ i18n.dumbbell.clear }}</button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.dumbbell.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.dumbbell.item }}</th>
            <th scope="col">{{ beforeName }}</th>
            <th scope="col">{{ afterName }}</th>
            <th scope="col">{{ i18n.dumbbell.change }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in sorted" :key="sortedKeys[i]">
            <th scope="row">{{ r.label }}</th>
            <td>{{ valueText(r.before) }}</td>
            <td>{{ valueText(r.after) }}</td>
            <td>{{ changeText(r) }} {{ statusText(r) }}</td>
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
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { estimateTextWidth } from './utils/chartText'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { axisRoom } from './utils/axisLabels'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { uniqueKeys } from './utils/trackItems'
import {
  dodgeLabels,
  dumbbellDomain,
  dumbbellRows,
  dumbbellSelectionSummary,
  dumbbellSummary,
  sortDumbbellRows,
  type DumbbellDatum,
  type DumbbellDirection,
  type DumbbellRow,
  type DumbbellSort,
} from './utils/dumbbell'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'

/**
 * DumbbellChart —— 啞鈴圖 / 斜率圖
 *
 * 用途：每個項目「前 vs 後」—— 改善前後的不良率、上月與本月的產能、目標與實際、兩條線的同一指標。
 * 一列兩個點（空心 = 前、實心 = 後），中間的線就是變化；依 direction 判斷變好（綠 ▲）或變差（紅 ▼），
 * 右側列出變化量。mode = 'slope' 改成斜率圖：左右兩條軸，每個項目一條線，看排名與趨勢交錯。
 *
 * - sort 依變化量（改善最多的在上）、變化幅度、前值、後值或名稱排序
 * - 滑過 / 鍵盤焦點：tooltip 顯示前、後、變化量與百分比，其他列淡化
 * - 鍵盤：Tab 進入後 ↑↓ 移動、Home / End、Enter 等同點擊；附隱藏的資料表給螢幕閱讀器
 */

interface DumbbellChartProps {
  data: DumbbellDatum[]
  /** 圖例與斜率圖軸上的名稱 */
  beforeLabel?: string
  afterLabel?: string
  /** 越大越好 / 越小越好 / 不判斷好壞 */
  direction?: DumbbellDirection
  /** 變化量的絕對值 ≤ 它視為持平 */
  tolerance?: number
  sort?: DumbbellSort
  /** 排序方向：true = 由大到小（change 為改善最多的在上） */
  sortDescending?: boolean
  mode?: 'dumbbell' | 'slope'
  width?: number
  /** 高度；0 = 依列數自動（啞鈴圖每列 rowHeight） */
  height?: number
  rowHeight?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** 顯示數值 */
  showValues?: boolean
  /** 右側變化欄：數值、百分比或不顯示（只用於啞鈴圖） */
  showChange?: 'value' | 'percent' | 'none'
  /** 參考線（例如目標值） */
  reference?: number | null
  referenceLabel?: string
  /** 數值範圍；不給時依資料（與參考線） */
  domain?: [number, number] | null
  /** 範圍包含 0 */
  includeZero?: boolean
  emptyText?: string
  /** 已選的項目名稱（v-model:selected，可複選） */
  selected?: string[]
  /** 點擊或 Enter 時切換選取；false 時只觸發 item-click */
  selectable?: boolean
  /** 只強調某一類（v-model:statusFilter）：改善 / 變差 / 持平 */
  statusFilter?: 'better' | 'worse' | 'same' | null
}

const i18n = useLocale()
const props = withDefaults(defineProps<DumbbellChartProps>(), {
  beforeLabel: '',
  afterLabel: '',
  direction: 'higher',
  tolerance: 0,
  sort: 'none',
  sortDescending: true,
  mode: 'dumbbell',
  width: 640,
  height: 0,
  rowHeight: 28,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  showValues: true,
  showChange: 'value',
  reference: null,
  referenceLabel: '',
  domain: null,
  includeZero: false,
  emptyText: undefined,
  selected: () => [],
  selectable: true,
  statusFilter: null,
})

const emit = defineEmits<{
  (e: 'item-click', row: DumbbellRow): void
  (e: 'update:selected', labels: string[]): void
  (e: 'update:statusFilter', status: 'better' | 'worse' | 'same' | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: () => (hover.value = null), marks: '[data-row], [data-row-values]' })
const beforeName = computed(() => props.beforeLabel || i18n.value.dumbbell.before)
const afterName = computed(() => props.afterLabel || i18n.value.dumbbell.after)

// ---- 資料 ----
const rows = computed(() => dumbbellRows(props.data, props.direction, props.tolerance))
const sorted = computed(() => sortDumbbellRows(rows.value, props.sort, props.direction, props.sortDescending))
const summary = computed(() => dumbbellSummary(rows.value))

// ---- 尺寸 ----
const chartWidth = computed(() => Math.max(160, effectiveWidth.value))
const showChangeCol = computed(() => props.mode === 'dumbbell' && props.showChange !== 'none')
/** 斜率圖兩側的字：名稱 + 數值 */
const SLOPE_FONT = 11
/** 斜率圖的數值最寬多少（含與名稱的間隔） */
const slopeValueW = computed(() => (props.showValues ? Math.ceil(d3.max(sorted.value.flatMap((r) => [r.before, r.after]), (v) => (v === null ? 0 : estimateTextWidth(fmt(v), SLOPE_FONT))) ?? 0) + 6 : 0))
/** 名稱欄寬：依最長的名稱估計，最多佔 35%；斜率圖兩側都有名稱與數值，中間的線至少留兩成寬 */
const labelW = computed(() => {
  if (props.mode === 'slope') {
    const longest = d3.max(sorted.value, (r) => estimateTextWidth(r.label, SLOPE_FONT)) ?? 0
    return Math.max(24, Math.min(Math.ceil(longest) + 2, chartWidth.value * 0.39 - 16 - slopeValueW.value))
  }
  return Math.min(chartWidth.value * 0.35, axisRoom(sorted.value.map((r) => r.label), 12, { min: 48, beside: 8 }))
})
const M = computed(() =>
  props.mode === 'dumbbell'
    ? { top: 22, bottom: 22, left: labelW.value + 10, right: showChangeCol.value ? 64 : 20 }
    : { top: 28, bottom: 12, left: 8, right: 8 }
)
const rowsHeight = (rowHeight: number) => M.value.top + M.value.bottom + Math.max(1, sorted.value.length) * rowHeight
const autoHeight = computed(() => (props.mode === 'dumbbell' ? rowsHeight(props.rowHeight) : Math.max(220, sorted.value.length * 18 + 60)))
/** 在 ChptChartFrame 裡配合外框：斜率圖撐滿；啞鈴圖每列加高或縮一點，最多兩倍 */
const chartHeight = useFrameHeight(props, {
  prop: ['height', 'rowHeight'],
  natural: () => (props.height > 0 ? props.height : autoHeight.value),
  min: () => (props.mode === 'dumbbell' ? rowsHeight(Math.min(props.rowHeight, 20)) : Math.max(180, sorted.value.length * 14 + 40)),
  max: () => (props.mode === 'dumbbell' ? rowsHeight(props.rowHeight * 2) : Infinity),
})

// ---- 比例尺 ----
const dom = computed<[number, number]>(() => {
  if (props.domain) return props.domain
  const extra = [...(props.reference !== null ? [props.reference] : []), ...(props.includeZero ? [0] : [])]
  return dumbbellDomain(rows.value, extra)
})
const xScale = computed(() => d3.scaleLinear().domain(dom.value).range([M.value.left, chartWidth.value - M.value.right]).nice())
const x = (v: number) => xScale.value(v)
const ticks = computed(() =>
  countTicks(xScale.value.ticks(Math.max(2, Math.floor((chartWidth.value - M.value.left - M.value.right) / 80))), () =>
    rows.value.every((r) => [r.before, r.after].every((v) => v === null || Number.isInteger(v)))
  )
)
const rowH = computed(() => (chartHeight.value - M.value.top - M.value.bottom) / Math.max(1, sorted.value.length))
const rowY = (i: number) => M.value.top + rowH.value * (i + 0.5)

const slopeX0 = computed(() => M.value.left + labelW.value + slopeValueW.value + 8)
const slopeX1 = computed(() => chartWidth.value - M.value.right - labelW.value - slopeValueW.value - 8)
const slopeHeadsApart = computed(() => (estimateTextWidth(beforeName.value, 12) + estimateTextWidth(afterName.value, 12)) / 2 + 8 <= slopeX1.value - slopeX0.value)
const yScale = computed(() => d3.scaleLinear().domain(dom.value).range([chartHeight.value - M.value.bottom - 6, M.value.top + 6]))
const y = (v: number) => yScale.value(v)
const slopeLabels = computed(() => {
  const top = M.value.top
  const bottom = chartHeight.value - M.value.bottom
  const side = (key: 'before' | 'after') => {
    const pos = sorted.value.map((r) => (r[key] === null ? NaN : y(r[key]!)))
    const valid = pos.map((p, i) => ({ p, i })).filter((o) => !Number.isNaN(o.p))
    const dodged = dodgeLabels(
      valid.map((o) => o.p),
      13,
      top,
      bottom
    )
    const out: number[] = new Array(pos.length).fill(0)
    valid.forEach((o, k) => (out[o.i] = dodged[k]))
    return out
  }
  return { left: side('before'), right: side('after') }
})

// ---- 顏色與文字 ----
const beforeColor = computed(() => chartTheme.textMuted)
function statusColor(r: DumbbellRow): string {
  if (r.status === 'better') return chartPalette.good
  if (r.status === 'worse') return chartPalette.critical
  return chartTheme.textMuted
}
const lineColor = (r: DumbbellRow) => (r.status === 'neutral' ? r.color ?? chartPalette.primary : statusColor(r))
const afterColor = (r: DumbbellRow) => r.color ?? (r.status === 'neutral' ? chartPalette.primary : statusColor(r))
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, dom.value[1] - dom.value[0]))
const tickText = computed(() => ticksFormat(ticks.value, props.valueFormat))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const valueText = (v: number | null) => (v === null ? i18n.value.dumbbell.noValue : withUnit(fmt(v)))
const signed = (s: string, v: number) => (v > 0 ? `+${s}` : s)
function pctText(r: DumbbellRow): string {
  return r.pct === null ? '' : `${signed(d3.format('.1f')(r.pct * 100), r.pct)}%`
}
function changeText(r: DumbbellRow): string {
  if (r.delta === null) return i18n.value.dumbbell.noValue
  const icon = r.status === 'better' ? '▲' : r.status === 'worse' ? '▼' : ''
  const body = props.showChange === 'percent' ? pctText(r) || signed(fmt(r.delta), r.delta) : signed(fmt(r.delta), r.delta)
  return `${icon}${body}`
}
function statusText(r: DumbbellRow): string {
  const s = i18n.value.dumbbell
  return r.status === 'better' ? s.better : r.status === 'worse' ? s.worse : r.status === 'same' ? s.same : ''
}
/** 值的位置：前值放在遠離後值的一側；會壓到名稱欄或變化欄時不顯示（tooltip 仍有） */
function valuePos(r: DumbbellRow, which: 'before' | 'after', i: number) {
  const v = r[which]
  if (v === null) return null
  const other = which === 'before' ? r.after : r.before
  const left = other === null ? which === 'before' : which === 'before' ? v <= other : v < other
  const tx = x(v) + (left ? -9 : 9)
  const w = fmt(v).length * 6.5
  if (left ? tx - w < M.value.left - 4 : tx + w > chartWidth.value - M.value.right + 4) return null
  return { x: tx, y: rowY(i), dy: '0.35em', 'text-anchor': left ? 'end' : 'start' }
}
const shortLabel = computed(() => {
  const names = rows.value.map((r) => r.label)
  return props.mode === 'slope' ? nameClipper(names, labelW.value, { size: SLOPE_FONT }) : nameClipper(names, labelW.value - 4, { min: 3 })
})
function tipLines(r: DumbbellRow): string[] {
  const s = i18n.value.dumbbell
  const lines = [r.label, s.pair(beforeName.value, valueText(r.before)), s.pair(afterName.value, valueText(r.after))]
  if (r.delta !== null) lines.push(s.pair(s.change, [withUnit(signed(fmt(r.delta), r.delta)), pctText(r) && `(${pctText(r)})`, statusText(r)].filter(Boolean).join(' ')))
  return lines
}
const rowAria = (r: DumbbellRow) => tipLines(r).join(i18n.value.dumbbell.separator)
const ariaLabel = computed(() => {
  const s = i18n.value.dumbbell
  const sum = summary.value
  return s.ariaLabel(props.title || s.title, rows.value.length, props.direction === 'none' ? '' : s.summary(sum.better, sum.worse, sum.same))
})

// ---- 互動 ----
/** 資料裡每一筆的 key */
const keys = computed(() => uniqueKeys(props.data.map((d) => d.label)))
const sortedKeys = computed(() => sorted.value.map((r) => keys.value[r.index]))
const hover = useItemCursor(() => sortedKeys.value)
const kbFocus = useItemCursor(() => sortedKeys.value)
const focusIndex = useItemCursor(() => sortedKeys.value)
const tabStop = computed(() => focusIndex.value ?? 0)
// ---- 選取與篩選 ----
// 🔧 選取的列不在這批資料裡時不算，不然其他列一直是淡的
const selLocal = usePresent(ref<string[]>([...props.selected]), () => sorted.value.map((r) => r.label))
watch(
  () => props.selected,
  (v) => (selLocal.value = [...v])
)
const statusSel = ref(props.statusFilter)
watch(
  () => props.statusFilter,
  (v) => (statusSel.value = v)
)
const selSet = computed(() => new Set(selLocal.value))
const isSel = (r: DumbbellRow) => selSet.value.has(r.label)
const selRows = computed(() => sorted.value.filter(isSel))
const selSummary = computed(() => (selRows.value.length ? dumbbellSelectionSummary(selRows.value) : null))
function setSelected(labels: string[]): void {
  selLocal.value = labels
  emit('update:selected', [...labels])
}
function clearSelection(): void {
  if (!selLocal.value.length) return
  setSelected([])
  announcement.value = i18n.value.dumbbell.cleared
}
function setStatusFilter(s: 'better' | 'worse' | 'same' | null): void {
  statusSel.value = s
  emit('update:statusFilter', s)
  const d = i18n.value.dumbbell
  announcement.value = s ? d.filterOn(d[s]) : d.filterOff
}
const statusChips = computed(() => {
  const d = i18n.value.dumbbell
  const sum = summary.value
  const chips = [
    { status: 'better' as const, icon: '▲', label: d.better, count: sum.better, color: chartTheme.success },
    { status: 'worse' as const, icon: '▼', label: d.worse, count: sum.worse, color: chartTheme.danger },
    { status: 'same' as const, icon: '=', label: d.same, count: sum.same, color: undefined as string | undefined },
  ]
  return chips.filter((c) => c.status !== 'same' || c.count)
})
/** 淡化：滑過時只亮那一列；否則依篩選的類別；再否則依選取 */
function dim(i: number): boolean {
  if (hover.value !== null) return hover.value !== i
  const r = sorted.value[i]
  if (!r) return false
  if (statusSel.value) return r.status !== statusSel.value
  if (selLocal.value.length) return !isSel(r)
  return false
}
const signedNum = (v: number) => signed(fmt(v), v)
function deltaColor(v: number): string {
  if (props.direction === 'none' || v === 0) return chartTheme.text
  return (v > 0) === (props.direction === 'higher') ? chartPalette.good : chartPalette.critical
}
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const i = hover.value
  const r = i === null ? undefined : sorted.value[i]
  if (!r) return null
  let px: number
  let py: number
  if (props.mode === 'dumbbell') {
    px = x(Math.max(r.before ?? -Infinity, r.after ?? -Infinity))
    py = rowY(i!)
  } else {
    px = (slopeX0.value + slopeX1.value) / 2
    py = y(((r.before ?? r.after!) + (r.after ?? r.before!)) / 2)
  }
  return { lines: tipLines(r), style: tooltipPlacement(px, py, chartWidth.value, chartHeight.value) }
})
const announcement = ref('')
const rowEls = new Map<number, SVGGElement>()
function setRowEl(i: number, el: SVGGElement | null): void {
  if (el) rowEls.set(i, el)
  else rowEls.delete(i)
}
function onFocus(e: FocusEvent, i: number): void {
  focusIndex.value = i
  kbFocus.value = isKeyboardFocus(e) ? i : null
  hover.value = i
  announcement.value = rowAria(sorted.value[i])
}
function onBlur(): void {
  kbFocus.value = null
  hover.value = null
}
function onKey(e: KeyboardEvent, i: number): void {
  if (isShortcut(e)) return
  const n = sorted.value.length
  let next: number | null = null
  if (e.key === 'ArrowDown') next = Math.min(n - 1, i + 1)
  else if (e.key === 'ArrowUp') next = Math.max(0, i - 1)
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emitClick(sorted.value[i])
    return
  } else if (e.key === 'Escape') {
    // 分層：先收 tooltip，再清除選取，最後取消類別篩選
    if (hover.value !== null) hover.value = null
    else if (selLocal.value.length) clearSelection()
    else if (statusSel.value) setStatusFilter(null)
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  focusIndex.value = next
  void nextTick(() => rowEls.get(next!)?.focus())
}
function emitClick(r: DumbbellRow): void {
  emit('item-click', r)
  if (!props.selectable) return
  const on = !isSel(r)
  setSelected(on ? [...selLocal.value, r.label] : selLocal.value.filter((l) => l !== r.label))
  announcement.value = i18n.value.dumbbell.selectedText(r.label, on)
}

defineExpose({
  /** 排序後的列（含變化量與好壞） */
  rows: () => sorted.value,
  /** 改善 / 變差 / 持平的數量與平均變化 */
  summary: () => summary.value,
  /** 用程式設定選取（略過不存在的項目） */
  select: (labels: string[]) => setSelected(labels.filter((l) => rows.value.some((r) => r.label === l))),
  /** 目前選取的列（依顯示順序） */
  selection: () => selRows.value,
  /** 選取列的前後合計與變化（沒有選取時為 null） */
  selectionSummary: () => selSummary.value,
})
</script>

<style scoped>
.db-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .db-link:hover {
    text-decoration: underline;
  }
}
@media (hover: hover) and (pointer: fine) {
  .db-chip:hover {
    text-decoration: underline;
  }
}
.db-link:focus-visible,
.db-chip:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
