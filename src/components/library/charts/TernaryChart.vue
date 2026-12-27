<template>
  <div ref="containerRef" class="ternary-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 圖例：點擊隱藏 / 顯示群組，滑過強調該群組。排在統計文字前面，文字改變換行時圖例不會移位 -->
      <ul v-if="allGroups.length > 1" class="flex flex-wrap gap-x-1 gap-y-1 text-xs pointer-coarse:gap-y-2" :aria-label="t.legend" data-legend>
        <li v-for="g in legend" :key="g.key">
          <button
            type="button"
            class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
            :class="g.hidden ? 'text-content-tertiary line-through' : 'text-content-secondary'"
            :aria-pressed="!g.hidden"
            :data-group="g.key"
            @click="toggleGroup(g.key)"
            @mouseenter="legendHover = g.hidden ? null : g.key"
            @mouseleave="legendHover = null"
            @focus="legendHover = g.hidden ? null : g.key"
            @blur="legendHover = null"
          >
            <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: g.hidden ? 'transparent' : g.color, border: `1.5px solid ${g.color}` }" aria-hidden="true" />{{ g.label }}
          </button>
        </li>
      </ul>
      <component
        :is="props.zoneSelectable ? 'button' : 'span'"
        v-for="(z, i) in zoneViews"
        :key="z.key"
        :type="props.zoneSelectable ? 'button' : undefined"
        class="inline-flex items-center gap-1 tabular-nums"
        :class="props.zoneSelectable ? 'rounded px-1.5 py-0.5 pointer-coarse:py-1 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle' : ''"
        :aria-pressed="props.zoneSelectable ? zoneIndex === i : undefined"
        data-zone-count
        @click="props.zoneSelectable && setZone(zoneIndex === i ? null : i)"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: z.color, opacity: 0.5 }" aria-hidden="true" />{{ t.zoneCount(z.label, z.count, points.length) }}
      </component>
    </div>
    <p v-if="zoneText" class="text-xs tabular-nums text-content-primary" data-zone-text>
      {{ zoneText }}
      <button type="button" class="tc-link touch-target" data-export-ignore data-clear-zone @click="setZone(null)">{{ t.clearZone }}</button>
    </p>
    <p v-if="targetText" class="flex items-center gap-1.5 text-xs tabular-nums text-content-secondary" data-target-text>
      <svg width="12" height="12" class="shrink-0" aria-hidden="true"><path d="M6,0V12M0,6H12" :style="{ stroke: chartTheme.text }" stroke-width="1.5" /><circle cx="6" cy="6" r="3.5" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.5" /></svg>
      {{ targetText }}
    </p>
    <ul v-if="pathTexts.length" class="flex flex-wrap gap-1.5 text-xs" data-path-texts>
      <li v-for="p in pathTexts" :key="p.group" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-path-text="p.group">
        <span class="inline-block h-0.5 w-3" :style="{ background: p.color }" aria-hidden="true" />{{ p.text }}
      </li>
    </ul>


    <p v-if="!points.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="tc-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g :transform="`translate(${origin.x},${origin.y})`">
          <!-- 區域（某成分 ≥ 門檻）；名稱與落點數寫在標題列，避免壓到點 -->
          <g aria-hidden="true">
            <polygon
              v-for="z in zoneViews"
              :key="z.key"
              :points="z.polygon"
              :style="{ fill: z.color }"
              fill-opacity="0.12"
              :data-zone="z.key"
            />
          </g>

          <!-- 格線與刻度 -->
          <g aria-hidden="true">
            <line
              v-for="g in gridLines"
              :key="g.key"
              :x1="g.x1"
              :y1="g.y1"
              :x2="g.x2"
              :y2="g.y2"
              :style="{ stroke: chartTheme.grid }"
              stroke-width="1"
            />
            <text
              v-for="g in gridLines"
              :key="`t-${g.key}`"
              :x="g.tx"
              :y="g.ty"
              :text-anchor="g.anchor"
              dy="0.35em"
              font-size="10"
              :style="{ fill: chartTheme.textMuted }"
              :opacity="tickHidden(g.axis, g.v) ? 0 : 1"
              :data-tick="g.axis"
            >{{ g.label }}</text>
            <polygon :points="frame" fill="none" :style="{ stroke: chartTheme.axis }" stroke-width="1.25" />
            <text :x="side / 2" :y="-12" text-anchor="middle" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-vertex="a">{{ axisName('a') }}</text>
            <text :x="-4" :y="triH + 34" text-anchor="start" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-vertex="b">{{ axisName('b') }}</text>
            <text :x="side + 4" :y="triH + 34" text-anchor="end" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-vertex="c">{{ axisName('c') }}</text>
          </g>

          <!-- 依資料順序連成的路徑；箭頭在最後一段 -->
          <g v-if="props.showPath" aria-hidden="true" fill="none">
            <g v-for="p in pathViews" :key="p.group" :style="{ stroke: p.color, opacity: p.dim ? 0.15 : 0.8 }" :data-path="p.group">
              <path :d="p.d" stroke-width="1.5" stroke-linejoin="round" />
              <path v-if="p.arrow" :d="p.arrow" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" data-path-arrow />
            </g>
          </g>

          <!-- 目標；滑過一點時連一條線過去 -->
          <g v-if="targetView" aria-hidden="true" fill="none" :style="{ stroke: chartTheme.text }" data-target>
            <line v-if="tooltipData && cur !== null" :x1="positions[cur].x" :y1="positions[cur].y" :x2="targetView.x" :y2="targetView.y" stroke-width="1.5" data-target-line />
            <path :d="`M${targetView.x},${targetView.y - 10}v20M${targetView.x - 10},${targetView.y}h20`" stroke-width="1.75" />
            <circle :cx="targetView.x" :cy="targetView.y" r="6" stroke-width="1.75" />
          </g>

          <!-- 滑過時：從點沿三條格線走到刻度邊，讀出三個佔比 -->
          <g v-if="guides" aria-hidden="true" data-guides>
            <g v-for="gd in guides" :key="gd.axis">
              <line :x1="gd.x1" :y1="gd.y1" :x2="gd.x2" :y2="gd.y2" :style="{ stroke: chartTheme.text }" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 3" />
              <text
                :x="gd.tx"
                :y="gd.ty"
                :text-anchor="gd.anchor"
                dy="0.35em"
                font-size="10"
                font-weight="600"
                :style="{ fill: chartTheme.text, paintOrder: 'stroke', stroke: chartTheme.surface }"
                stroke-width="3"
                :data-guide="gd.axis"
              >{{ gd.label }}</text>
            </g>
          </g>

          <!-- 點很多時合成路徑、自己一層（滑過時不用重畫），用座標找指到哪一點；滑過、選取的另外畫 -->
          <g v-if="many">
            <g class="will-change-transform" pointer-events="none">
              <path
                v-for="l in layers"
                :key="l.key"
                :d="l.d"
                fill="none"
                :stroke-width="dotR * 2"
                stroke-linecap="round"
                :style="{ stroke: l.color }"
                :stroke-opacity="l.dim ? 0.2 : 0.9"
                data-dots
              />
            </g>
            <circle
              v-for="pv in marked"
              :key="pv.p.index"
              :cx="pv.x"
              :cy="pv.y"
              :r="pv.strong ? props.pointRadius + 2 : props.pointRadius"
              :style="{ fill: pv.color, stroke: chartTheme.text }"
              stroke-width="2"
              pointer-events="none"
              :data-marked="pv.p.key"
            />
            <rect :x="-12" :y="-12" :width="side + 24" :height="triH + 24" fill="transparent" :class="{ 'cursor-pointer': cur !== null }" data-hit @mousemove="onPlotMove" @click="onPlotClick" />
          </g>
          <!-- 點 -->
          <g v-else>
            <g
              v-for="(pv, i) in pointViews"
              :key="keys[i]"
              class="cursor-pointer"
              :data-point="pv.p.key"
              :data-selected="pv.selected ? '' : undefined"
              @mouseenter="show(i)"
              @click="toggleSelect(i)"
            >
              <circle :cx="pv.x" :cy="pv.y" :r="props.pointRadius + 5" fill="transparent" data-hit />
              <circle
                :cx="pv.x"
                :cy="pv.y"
                :r="pv.strong ? props.pointRadius + 2 : props.pointRadius"
                :style="{ fill: pv.color, stroke: pv.strong || pv.selected ? chartTheme.text : chartTheme.surface, opacity: pv.dim ? 0.2 : 0.9 }"
                :stroke-width="pv.strong || pv.selected ? 2 : 1.25"
              />
            </g>
          </g>

          <!-- 各群組平均 -->
          <g v-if="props.showMeans" aria-hidden="true">
            <path
              v-for="m in meanViews"
              :key="m.group"
              :d="`M${m.x},${m.y - 7}L${m.x + 7},${m.y}L${m.x},${m.y + 7}L${m.x - 7},${m.y}Z`"
              :style="{ fill: chartTheme.surface, stroke: m.color, opacity: m.dim ? 0.25 : 1 }"
              stroke-width="2.5"
              :data-mean="m.group"
            />
          </g>
        </g>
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
          <div class="mb-0.5 flex items-center gap-1.5 font-medium text-content-primary">
            <span class="inline-block h-2 w-2 rounded-full" :style="{ background: colorOfGroup(tooltipData.group) }" aria-hidden="true" />
            {{ tooltipData.label }}
            <span v-if="tooltipData.group" class="font-normal text-content-tertiary">{{ tooltipData.group }}</span>
          </div>
          <div v-for="ax in AXES" :key="ax" class="flex gap-3 tabular-nums text-content-secondary">
            <span>{{ axisName(ax) }}</span>
            <span class="ml-auto font-semibold text-content-primary">{{ pct(tooltipData[ax]) }}</span>
            <span class="w-14 text-right">{{ withUnit(fmt(tooltipData.raw[ax])) }}</span>
            <span v-if="targetShares" class="w-14 text-right text-content-primary" :data-target-diff="ax">{{ signedPct(tooltipData[ax] - targetShares[ax]) }}</span>
          </div>
          <div class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums text-content-secondary">
            <span>{{ t.total }}</span><span class="ml-auto">{{ withUnit(fmt(tooltipData.total)) }}</span>
          </div>
          <div v-if="targetShares" class="flex gap-3 tabular-nums text-content-secondary" data-target-distance>
            <span>{{ t.targetDiff(targetName) }}</span><span class="ml-auto">{{ t.distance(pct(ternaryDistance(tooltipData, targetShares))) }}</span>
          </div>
          <div v-for="z in tooltipZones" :key="z.key" class="tabular-nums" :style="{ color: z.color }">{{ t.inZone(z.label) }}</div>
        </div>
      </slot>
    </div>
    <p v-if="selPoint" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(selPoint.label) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th v-if="props.groupField" scope="col">{{ t.group }}</th>
            <th v-for="ax in AXES" :key="ax" scope="col">{{ axisName(ax) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in tableRows" :key="p.index">
            <th scope="row">{{ p.label }}</th>
            <td v-if="props.groupField">{{ p.group }}</td>
            <td v-for="ax in AXES" :key="ax">{{ pct(p[ax]) }}</td>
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
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useHoverKey } from './composables/usePresent'
import { estimateTextWidth } from './utils/chartText'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  ternaryDistance,
  ternaryGridLine,
  ternaryGroups,
  ternaryGuideEnd,
  ternaryMeans,
  ternaryNearest,
  ternaryNormalize,
  ternaryPaths,
  ternaryPoints,
  ternaryStep,
  ternaryTicks,
  ternaryXY,
  ternaryZone,
  ternaryZoneGroups,
  type TernaryAxis,
  type TernaryMove,
  type TernaryPoint,
  type TernaryShares,
} from './utils/ternary'
import { nearestPointIndex } from './utils/largeData'
import { numberText } from './utils/numberText'
import { MANY_DOTS, dotLayers, dotRadius } from './utils/thin'
import { uniqueKeys } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * TernaryChart —— 三元圖
 *
 * 三個成分加起來是 100% 時，用等邊三角形裡的一個點表示一筆資料：越靠近哪個頂點，那個成分越多。
 * 適合看各機台的運轉 / 待機 / 停機時間比例、三種不良原因的佔比、配方三成分。
 *
 * - 可畫區域（某成分 ≥ 門檻，例如「運轉 ≥ 85%」），標題列顯示落在區域裡的點數
 * - 滑過一點：畫出三條讀數輔助線到刻度邊，提示框列出三個佔比與原始數值
 * - zone-selectable：點標題列的區域只看落在裡面的點，並列出各群組有幾點（v-model:zone）
 * - target：標出目標組成，列出最接近與最遠的點，滑過時寫出每個成分差多少
 * - show-path：同一群組依資料順序連起來，看組成隨時間往哪邊移動
 * - 圖例點擊隱藏 / 顯示群組（v-model:hidden-groups），滑過圖例強調該群組；可畫各群組平均
 * - 點一下選取（v-model:selected）；鍵盤：Tab 進入後方向鍵往該方向找最近的點、Home / End、Enter 選取、Esc 關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

export interface TernaryZoneDef {
  /** 哪個成分 */
  axis: TernaryAxis
  /** 門檻（0–1）：該成分 ≥ 門檻的區域 */
  min: number
  label?: string
  /** 顏色語意：good 綠、warning 黃、critical 紅 */
  tone?: 'good' | 'warning' | 'critical'
}

export interface TernaryChartProps {
  /** 每筆一個點，例如 { machine: 'CNC-01', run: 620, idle: 80, down: 20 } */
  data: Record<string, unknown>[]
  aField?: string
  bField?: string
  cField?: string
  /** 三個成分的名稱（頂點與提示框）；不給時用欄位名 */
  aLabel?: string
  bLabel?: string
  cLabel?: string
  /** 點的名稱欄位 */
  labelField?: string
  /** 群組欄位（依群組上色與篩選） */
  groupField?: string
  /** 群組顏色 */
  groupColors?: Record<string, string>
  /** 隱藏的群組（可 v-model:hidden-groups） */
  hiddenGroups?: string[]
  /** 區域 */
  zones?: TernaryZoneDef[]
  /** 可點標題列的區域篩選 */
  zoneSelectable?: boolean
  /** 篩選的區域（zones 的索引，v-model:zone）；需要 zoneSelectable */
  zone?: number | null
  /** 目標組成；可以是佔比或原始數值 */
  target?: TernaryShares | null
  targetLabel?: string
  /** 同一群組依資料順序連線 */
  showPath?: boolean
  /** 格線間距（0–1） */
  gridStep?: number
  /** 畫出各群組的平均組成 */
  showMeans?: boolean
  pointRadius?: number
  /** 選取的點（labelField 的值；可 v-model:selected） */
  selected?: string | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 原始數值的單位 */
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** 佔比的小數位數 */
  percentDigits?: number
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.ternary)

const props = withDefaults(defineProps<TernaryChartProps>(), {
  aField: 'a',
  bField: 'b',
  cField: 'c',
  aLabel: '',
  bLabel: '',
  cLabel: '',
  labelField: 'label',
  groupField: '',
  groupColors: () => ({}),
  hiddenGroups: () => [],
  zones: () => [],
  zoneSelectable: false,
  zone: null,
  target: null,
  targetLabel: '',
  showPath: false,
  gridStep: 0.2,
  showMeans: false,
  pointRadius: 5,
  selected: null,
  width: 480,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  percentDigits: 0,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-click', point: TernaryPoint): void
  (e: 'point-hover', point: TernaryPoint | null): void
  (e: 'update:selected', label: string | null): void
  (e: 'update:hiddenGroups', groups: string[]): void
  (e: 'update:zone', index: number | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前隱藏的組；沒綁 v-model:hidden-groups 時自己記著 */
const hiddenKeys = useOwnValue<string[]>(() => props.hiddenGroups, (v) => emit('update:hiddenGroups', v), 'hiddenGroups')
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
const AXES: TernaryAxis[] = ['a', 'b', 'c']

// === 資料 ===
const allGroups = computed(() => ternaryGroups(props.data, props.groupField || undefined))
const hidden = computed(() => new Set(hiddenKeys.value))
const colorOfGroup = (g: string) => {
  if (props.groupColors[g]) return props.groupColors[g]
  const i = allGroups.value.indexOf(g)
  return i < 0 || allGroups.value.length <= 1 ? chartPalette.primary : chartPalette.categorical[i % chartPalette.categorical.length]
}
const legend = computed(() => allGroups.value.map((g) => ({ key: g, label: g || '—', color: colorOfGroup(g), hidden: hidden.value.has(g) })))
const points = computed(() =>
  ternaryPoints(props.data, {
    aField: props.aField,
    bField: props.bField,
    cField: props.cField,
    labelField: props.labelField,
    groupField: props.groupField || undefined,
    hidden: hiddenKeys.value,
  })
)

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pct = (v: number) => `${(v * 100).toFixed(Math.max(0, props.percentDigits))}%`
const axisName = (ax: TernaryAxis) => {
  const label = ax === 'a' ? props.aLabel : ax === 'b' ? props.bLabel : props.cLabel
  return label || (ax === 'a' ? props.aField : ax === 'b' ? props.bField : props.cField)
}

// === 版面 ===
const M = { l: 34, r: 34, t: 28, b: 44 }
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 在 ChptChartFrame 裡可以用的高度；0 為不配合外框 */
const room = useFrameHeight(props, { natural: () => 0, min: () => 220, drawn: (): number => svgHeight.value })
/** 三角形邊長：平常太寬時置中、不無限放大；在外框裡以高度為限 */
const side = computed(() => Math.min(room.value ? ((room.value - M.t - M.b) * 2) / Math.sqrt(3) : 560, svgWidth.value - M.l - M.r))
const triH = computed(() => (side.value * Math.sqrt(3)) / 2)
const svgHeight = computed(() => M.t + triH.value + M.b)
const origin = computed(() => ({ x: M.l + (svgWidth.value - M.l - M.r - side.value) / 2, y: M.t }))
const xy = (s: TernaryShares) => ternaryXY(s, side.value)
const frame = computed(() => [xy({ a: 1, b: 0, c: 0 }), xy({ a: 0, b: 1, c: 0 }), xy({ a: 0, b: 0, c: 1 })].map((p) => `${p.x},${p.y}`).join(' '))

/** 刻度文字往三角形外推：左邊往左上、底邊往下、右邊往右上 */
const OUT: Record<TernaryAxis, { dx: number; dy: number; anchor: string }> = {
  a: { dx: -7, dy: -4, anchor: 'end' },
  b: { dx: 0, dy: 12, anchor: 'middle' },
  c: { dx: 7, dy: -4, anchor: 'start' },
}
/** 刻度太密時隔幾個寫一個（格線照畫） */
const tickEvery = computed(() => {
  const ticks = ternaryTicks(props.gridStep)
  const widest = d3.max(ticks, (v) => estimateTextWidth(pct(v), 10)) ?? 0
  return Math.max(1, Math.ceil((widest + 4) / (side.value / (ticks.length + 1))))
})
const gridLines = computed(() => {
  const out: Array<{ key: string; axis: TernaryAxis; v: number; x1: number; y1: number; x2: number; y2: number; tx: number; ty: number; anchor: string; label: string }> = []
  for (const axis of AXES) {
    for (const [i, v] of ternaryTicks(props.gridStep).entries()) {
      const [p0, p1] = ternaryGridLine(axis, v)
      const a = xy(p0)
      const b = xy(p1)
      out.push({ key: `${axis}${v}`, axis, v, x1: a.x, y1: a.y, x2: b.x, y2: b.y, tx: a.x + OUT[axis].dx, ty: a.y + OUT[axis].dy, anchor: OUT[axis].anchor, label: (i + 1) % tickEvery.value === 0 ? pct(v) : '' })
    }
  }
  return out
})

const toneColor = (tone: TernaryZoneDef['tone']) => (tone === 'good' ? chartPalette.good : tone === 'critical' ? chartPalette.critical : chartPalette.warning)
const zoneViews = computed(() =>
  props.zones.map((z, i) => {
    const corners = ternaryZone(z.axis, z.min).map(xy)
    return {
      key: `${z.axis}-${i}`,
      def: z,
      color: toneColor(z.tone),
      label: z.label || t.value.zoneDefault(axisName(z.axis), pct(z.min)),
      polygon: corners.map((p) => `${p.x},${p.y}`).join(' '),
      count: points.value.filter((p) => p[z.axis] >= z.min).length,
    }
  })
)

// === 篩選區域 ===
const zoneState = ref<number | null>(props.zone)
watch(
  () => props.zone,
  (v) => (zoneState.value = v),
)
const zoneIndex = computed(() => (props.zoneSelectable && zoneState.value !== null && zoneViews.value[zoneState.value] ? zoneState.value : null))
const zoneView = computed(() => (zoneIndex.value === null ? null : zoneViews.value[zoneIndex.value]))
const zoneText = computed(() => {
  const z = zoneView.value
  if (!z) return ''
  const groups = ternaryZoneGroups(points.value, z.def)
  const inside = points.value.filter((p) => p[z.def.axis] >= z.def.min)
  // 沒有分群時列出名稱（太多時只寫筆數）
  const parts =
    groups.length > 1 ? groups.map((g) => t.value.groupShare(g.group || '—', g.count, g.total)) : inside.length && inside.length <= 8 ? inside.map((p) => p.label) : [t.value.groupShare('', inside.length, points.value.length).trim()]
  return t.value.zoneGroups(z.label, parts.join(t.value.listSeparator))
})
function setZone(i: number | null): void {
  if (i === zoneState.value) return
  zoneState.value = i
  emit('update:zone', i)
  liveText.value = zoneText.value || t.value.zoneCleared
}

// === 目標 ===
const signedPct = (v: number) => {
  const s = (Math.abs(v) * 100).toFixed(Math.max(0, props.percentDigits))
  return Number(s) === 0 ? '±0%' : `${v > 0 ? '+' : '−'}${s}%`
}
const targetShares = computed(() => (props.target ? ternaryNormalize(props.target.a, props.target.b, props.target.c) : null))
const targetName = computed(() => props.targetLabel || t.value.target)
const targetView = computed(() => (targetShares.value ? xy(targetShares.value) : null))
const nearest = computed(() => (targetShares.value ? ternaryNearest(points.value, targetShares.value) : []))
const targetText = computed(() => {
  const l = nearest.value
  if (!l.length) return ''
  const a = l[0]
  const b = l[l.length - 1]
  return l.length === 1 ? t.value.targetSingle(a.point.label, pct(a.distance)) : t.value.targetText(a.point.label, pct(a.distance), b.point.label, pct(b.distance))
})

// === 路徑 ===
const paths = computed(() => (props.showPath ? ternaryPaths(points.value) : []))
const pathViews = computed(() =>
  paths.value.map((p) => {
    const l = p.points.map((q) => xy(q))
    const [u, v] = [l[l.length - 2], l[l.length - 1]]
    const len = Math.hypot(v.x - u.x, v.y - u.y)
    let arrow = ''
    // 箭頭停在點的外緣；最後兩點疊在一起時不畫
    if (len > props.pointRadius + 6) {
      const ux = (v.x - u.x) / len
      const uy = (v.y - u.y) / len
      const tx = v.x - ux * (props.pointRadius + 2)
      const ty = v.y - uy * (props.pointRadius + 2)
      const wing = (s: number) => `${tx - ux * 6 + s * uy * 4},${ty - uy * 6 - s * ux * 4}`
      arrow = `M${wing(1)}L${tx},${ty}L${wing(-1)}`
    }
    return { group: p.group, color: colorOfGroup(p.group), d: `M${l.map((q) => `${q.x},${q.y}`).join('L')}`, arrow, dim: legendHover.value !== null && legendHover.value !== p.group }
  }),
)
const pathTexts = computed(() =>
  paths.value.map((p) => ({
    group: p.group,
    color: colorOfGroup(p.group),
    text: t.value.path(p.group, p.points[0].label, p.points[p.points.length - 1].label, AXES.map((ax) => `${axisName(ax)} ${signedPct(p.diff[ax])}`).join(t.value.listSeparator)),
  })),
)

// === 互動狀態 ===
const keys = computed(() => uniqueKeys(points.value.map((p) => p.key)))
const active = useItemCursor(() => keys.value, clearHover)
const tooltipVisible = ref(false)
const legendHover = useHoverKey(() => allGroups.value)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selPoint = computed(() => (picked.value === null ? null : (points.value.find((p) => p.key === String(picked.value)) ?? null)))

const positions = computed(() => points.value.map((p) => xy(p)))
/** 圖例滑過別組、不在選的區域裡、選了別的點 */
const dimmed = (p: TernaryPoint) => (legendHover.value !== null ? p.group !== legendHover.value : (!!zoneView.value && p[zoneView.value.def.axis] < zoneView.value.def.min) || (!!selPoint.value && selPoint.value.index !== p.index))
const viewOf = (p: TernaryPoint, i: number) => {
  const strong = cur.value === i
  return { p, ...positions.value[i], color: colorOfGroup(p.group), selected: selPoint.value?.index === p.index, strong, dim: dimmed(p) && (legendHover.value !== null || !strong) }
}
const pointViews = computed(() => points.value.map(viewOf))

/** 點太多：合成路徑來畫 */
const many = computed(() => points.value.length > MANY_DOTS)
const dotR = computed(() => dotRadius(points.value.length, props.pointRadius))
const at = computed(() => ({ px: Float64Array.from(positions.value, (p) => p.x), py: Float64Array.from(positions.value, (p) => p.y) }))
const layers = computed(() => (many.value ? dotLayers(at.value.px, at.value.py, (i) => ({ color: colorOfGroup(points.value[i].group), dim: dimmed(points.value[i]) }), { r: dotR.value }) : []))
const marked = computed(() => {
  const i = selPoint.value ? points.value.indexOf(selPoint.value) : null
  return [...new Set([i, cur.value])].flatMap((k) => (k === null || !points.value[k] ? [] : [viewOf(points.value[k], k)]))
})
useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    legendHover.value = null
  },
  marks: '[data-point], [data-hit]',
  data: () => many.value && points.value,
})
const meanViews = computed(() =>
  ternaryMeans(points.value).map((m) => ({ ...m, ...xy(m), color: colorOfGroup(m.group), dim: legendHover.value !== null && m.group !== legendHover.value }))
)

const guides = computed(() => {
  if (cur.value === null) return null
  const p = points.value[cur.value]
  if (!p) return null
  const from = xy(p)
  return AXES.map((axis) => {
    const to = xy(ternaryGuideEnd(p, axis))
    return { axis, x1: from.x, y1: from.y, x2: to.x, y2: to.y, tx: to.x + OUT[axis].dx, ty: to.y + OUT[axis].dy, anchor: OUT[axis].anchor, label: pct(p[axis]) }
  })
})

const tooltipData = computed(() => (cur.value === null ? null : (points.value[cur.value] ?? null)))
/** 🔧 滑過時，和讀數輔助線數值太接近的刻度文字先藏起來，避免疊字 */
const tickHidden = (axis: TernaryAxis, v: number) => {
  const p = guides.value ? tooltipData.value : null
  return !!p && Math.abs(p[axis] - v) < Math.max(0.05, props.gridStep * 0.45)
}
const tooltipZones = computed(() => {
  const p = tooltipData.value
  return p ? zoneViews.value.filter((z) => p[z.def.axis] >= z.def.min) : []
})
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => points.value)
useKeepFocus()
const tooltipStyle = computed(() => {
  if (cur.value === null) return {}
  const pos = positions.value[cur.value]
  if (!pos) return {}
  return tooltipPlacement(pos.x + origin.value.x, pos.y + origin.value.y, svgWidth.value, svgHeight.value)
})

function pointText(p: TernaryPoint): string {
  return t.value.pointText(p.label, AXES.map((ax) => `${axisName(ax)} ${pct(p[ax])}`).join(t.value.listSeparator))
}
function show(i: number): void {
  const p = points.value[i]
  if (!p) return
  if (active.value === i && tooltipVisible.value) return
  active.value = i
  tooltipVisible.value = true
  liveText.value = pointText(p)
  emit('point-hover', p)
}
/** 點很多時沒有各自的元素：找游標旁邊的那一點 */
function pointNear(event: MouseEvent): number {
  const box = (event.currentTarget as SVGElement).ownerSVGElement!.getBoundingClientRect()
  return nearestPointIndex(at.value.px, at.value.py, event.clientX - box.left - origin.value.x, event.clientY - box.top - origin.value.y, props.pointRadius + 5)
}
function onPlotMove(event: MouseEvent): void {
  const i = pointNear(event)
  if (i < 0) clearHover()
  else show(i)
}
function onPlotClick(event: MouseEvent): void {
  toggleSelect(pointNear(event))
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('point-hover', null)
}

function setSelected(label: string | null): void {
  picked.value = label
  if (label === null) liveText.value = t.value.cleared
}
function toggleSelect(i: number): void {
  const p = points.value[i]
  if (!p) return
  emit('point-click', p)
  const was = selPoint.value?.index === p.index
  picked.value = was ? null : p.key
  liveText.value = `${p.label}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}
function toggleGroup(key: string): void {
  const next = new Set(hidden.value)
  if (next.has(key)) next.delete(key)
  else {
    if (allGroups.value.length - next.size <= 1) return
    next.add(key)
  }
  legendHover.value = null
  hiddenKeys.value = allGroups.value.filter((g) => next.has(g))
  liveText.value = next.has(key) ? t.value.hiddenText(key) : t.value.shownText(key)
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const l = points.value
  if (!l.length) return
  const moves: Record<string, TernaryMove> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'first', End: 'last' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    if (cur.value === null) {
      const s = selPoint.value ? l.findIndex((p) => p.index === selPoint.value!.index) : -1
      show(s >= 0 ? s : 0)
      return
    }
    show(ternaryStep(positions.value, cur.value, moves[k]))
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value !== null) {
    event.preventDefault()
    toggleSelect(cur.value)
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (zoneIndex.value !== null) setZone(null)
    else if (selPoint.value) setSelected(null)
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => `${t.value.summary(props.title || t.value.title, points.value.length, AXES.map(axisName).join(t.value.listSeparator))}${t.value.keyHint}`)

defineExpose({
  /** 換算成佔比後的點 */
  points: () => points.value,
  /** 各群組的平均組成 */
  means: () => ternaryMeans(points.value),
  /** 篩選某個區域（zones 的索引）；null 取消 */
  setZone,
  /** 依與目標的差距由近到遠 */
  nearest: () => nearest.value,
  /** 各群組的路徑與頭尾差 */
  paths: () => ternaryPaths(points.value),
})
</script>

<style scoped>
.tc-svg {
  overflow: visible;
  outline: none;
}

.tc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.tc-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .tc-link:hover {
    text-decoration: underline;
  }
}

.tc-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
