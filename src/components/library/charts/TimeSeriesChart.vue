<template>
  <div class="time-series-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <div v-if="hasData && (smoothChoices.length || limitLines.length)" class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <span v-if="smoothChoices.length" class="inline-flex items-center gap-1.5">
        {{ t.smooth }}
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="t.smooth" data-smooth-switch>
          <button
            v-for="o in smoothChoices"
            :key="o"
            type="button"
            class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
            :aria-pressed="smoothState === o"
            :data-smooth-option="o"
            @click="setSmooth(o)"
          >{{ o > 1 ? o : t.smoothOff }}</button>
        </span>
      </span>
      <span v-if="limitLines.length" class="inline-flex items-center gap-1 tabular-nums" data-breaches>
        <span :class="breaches.length ? 'text-danger' : ''">{{ t.outText(breaches.length) }}</span>
        <template v-if="breaches.length">
          <button type="button" class="ts-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.prevOut" data-export-ignore data-prev-out @click="jumpOut(-1)">‹</button>
          <button type="button" class="ts-link touch-target pointer-coarse:min-w-control-xs" :aria-label="t.nextOut" data-export-ignore data-next-out @click="jumpOut(1)">›</button>
        </template>
      </span>
    </div>

    <div ref="containerRef" class="relative" :style="{ height: `${chartH}px` }">
      <!-- 疊在圖上：放大後圖才不會往下掉 -->
      <button
        v-if="zoomed"
        type="button"
        class="absolute right-2 top-0 z-20 rounded-md border border-stroke-light bg-surface-primary/80 px-2.5 py-1 text-xs text-content-secondary shadow-sm backdrop-blur hover:bg-surface-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
        data-export-ignore
        data-zoom-reset
        @click="resetZoom()"
      >{{ t.resetZoom }}</button>
      <p v-if="!hasData" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <template v-else>
        <svg
          :width="svgW"
          :height="chartH"
          class="ts-svg block touch-pan-y touch-pinch-zoom"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
        >
          <defs>
            <clipPath :id="clipId"><rect x="0" y="-4" :width="plotW" :height="plotH + 8" /></clipPath>
          </defs>
          <g :transform="`translate(${M.l},${M.t})`">
            <!-- 格線與刻度 -->
            <g aria-hidden="true">
              <line v-for="tk in yTicks" :key="`gy${tk}`" x1="0" :x2="plotW" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
              <text v-for="tk in yTicks" :key="`ty${tk}`" x="-8" :y="sy(tk)" dy="0.32em" text-anchor="end" class="text-[11px] tabular-nums" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
              <line x1="0" :x2="plotW" :y1="plotH" :y2="plotH" :style="{ stroke: chartTheme.axis }" />
              <text v-for="tk in xTicks" :key="`tx${tk}`" :x="sx(tk)" :y="plotH + 16" text-anchor="middle" class="text-[11px] tabular-nums" :style="{ fill: chartTheme.textMuted }">{{ xTickText(tk) }}</text>
              <text v-if="yAxisTitle" :transform="`translate(${-M.l + 12},${plotH / 2}) rotate(-90)`" text-anchor="middle" class="text-xs" :style="{ fill: chartTheme.text }">{{ yAxisTitle }}</text>
            </g>

            <!-- ✅ 資料多時自成一層：滑過只動十字線，線與面積不用跟著重畫（一層要占顯示記憶體，資料少時不用） -->
            <g :clip-path="`url(#${clipId})`" :class="{ 'will-change-transform': many }">
              <rect
                v-if="rangePx"
                :x="rangePx.x"
                y="0"
                :width="rangePx.w"
                :height="plotH"
                :style="{ fill: chartTheme.accent, fillOpacity: 0.1, stroke: chartTheme.accent }"
                aria-hidden="true"
                data-range-band
              />
              <!-- 事件標記（x） -->
              <g v-for="(m, mi) in xMarkersShown" :key="`m${mi}`" aria-hidden="true" data-x-marker>
                <line :x1="sx(m.x)" :x2="sx(m.x)" :y1="0" :y2="plotH" stroke-dasharray="2 3" :style="{ stroke: m.color ?? chartTheme.textMuted }" />
                <text :x="sx(m.x) + 4" y="10" class="text-[10px]" :style="{ fill: m.color ?? chartTheme.textMuted }">{{ m.label }}</text>
              </g>
              <!-- 面積 -->
              <g v-if="props.mode !== 'line'" aria-hidden="true">
                <path
                  v-for="(b, si) in bands"
                  v-show="!isHidden(si)"
                  :key="`a${b.name}`"
                  :d="areaPaths[si]"
                  :style="{ fill: colorOf(si) }"
                  :fill-opacity="seriesDim(si) ? 0.06 : props.mode === 'area' ? 0.14 : 0.55"
                  :data-area="b.name"
                />
              </g>
              <!-- 線 -->
              <g aria-hidden="true">
                <path
                  v-for="(b, si) in bands"
                  v-show="!isHidden(si)"
                  :key="`l${b.name}`"
                  :d="linePaths[si]"
                  fill="none"
                  :style="{ stroke: colorOf(si) }"
                  :stroke-width="smoothBands.length ? 1 : activeSeries === si ? 3 : 2"
                  :stroke-opacity="seriesDim(si) ? 0.2 : smoothBands.length ? 0.45 : 1"
                  stroke-linejoin="round"
                  stroke-linecap="round"
                  :data-line="b.name"
                />
              </g>
              <!-- 移動平均 -->
              <g v-if="smoothBands.length" aria-hidden="true">
                <path
                  v-for="(b, si) in smoothBands"
                  v-show="!isHidden(si)"
                  :key="`s${b.name}`"
                  :d="smoothPaths[si]"
                  fill="none"
                  :style="{ stroke: colorOf(si) }"
                  :stroke-width="activeSeries === si ? 3.5 : 2.5"
                  :stroke-opacity="seriesDim(si) ? 0.2 : 1"
                  stroke-linejoin="round"
                  stroke-linecap="round"
                  :data-smooth="b.name"
                />
              </g>
              <!-- 資料點（點少時） -->
              <g v-if="pointsShown" aria-hidden="true">
                <template v-for="(b, si) in bands" :key="`p${b.name}`">
                  <path
                    v-if="!isHidden(si) && visibleIdx.length > MANY_DOTS"
                    :d="pointPaths[si]"
                    fill="none"
                    stroke-width="5"
                    stroke-linecap="round"
                    :style="{ stroke: colorOf(si) }"
                    :stroke-opacity="seriesDim(si) ? 0.2 : smoothBands.length ? 0.45 : 1"
                    data-points
                  />
                  <template v-else-if="!isHidden(si)">
                    <circle
                      v-for="k in visibleIdx"
                      v-show="b.y1[k] !== null"
                      :key="k"
                      :cx="sx(xs[k])"
                      :cy="sy(b.y1[k] ?? 0)"
                      r="2.5"
                      :style="{ fill: colorOf(si), stroke: chartTheme.surface }"
                      stroke-width="1"
                      :opacity="seriesDim(si) ? 0.2 : smoothBands.length ? 0.45 : 1"
                    />
                  </template>
                </template>
              </g>
            </g>

            <!-- 界限與超出的點 -->
            <g v-for="l in limitMarks" :key="l.key" aria-hidden="true" data-limit>
              <line x1="0" :x2="plotW" :y1="l.y" :y2="l.y" stroke-dasharray="5 4" stroke-width="1.5" :style="{ stroke: chartTheme.danger }" />
              <text :x="limitLabelLeft ? 4 : plotW - 4" :y="l.labelY" :text-anchor="limitLabelLeft ? 'start' : 'end'" class="text-[10px]" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.danger, stroke: chartTheme.surface }">{{ l.text }}</text>
            </g>
            <g v-if="breaches.length > MANY_DOTS" class="will-change-transform" aria-hidden="true" pointer-events="none">
              <path
                v-for="b in breachPaths"
                :key="b.series"
                :d="b.d"
                fill="none"
                stroke-width="5"
                stroke-linecap="round"
                :style="{ stroke: chartTheme.danger, opacity: seriesDim(b.series) ? 0.2 : 1 }"
                data-out-many
              />
            </g>
            <g v-else aria-hidden="true" pointer-events="none">
              <circle
                v-for="b in breaches"
                :key="`${b.series}-${b.index}`"
                :cx="sx(xs[b.index])"
                :cy="Math.min(plotH, Math.max(0, sy(bands[b.series].raw[b.index] ?? 0)))"
                r="4.5"
                fill="none"
                stroke-width="1.75"
                :style="{ stroke: chartTheme.danger, opacity: seriesDim(b.series) ? 0.2 : 1 }"
                data-out
              />
            </g>

            <!-- 參考線（y） -->
            <g v-for="(r, ri) in props.referenceLines" :key="`r${ri}`" aria-hidden="true" data-reference>
              <line x1="0" :x2="plotW" :y1="sy(r.value)" :y2="sy(r.value)" stroke-dasharray="5 4" stroke-width="1.5" :style="{ stroke: r.color ?? chartTheme.danger }" />
              <text :x="plotW - 4" :y="sy(r.value) - 4" text-anchor="end" class="text-[10px]" :style="{ fill: r.color ?? chartTheme.danger }">{{ r.label || fmtY(r.value) }}</text>
            </g>

            <!-- 十字線 -->
            <g v-if="hoverK >= 0" aria-hidden="true" pointer-events="none" data-crosshair>
              <line :x1="sx(xs[hoverK])" :x2="sx(xs[hoverK])" y1="0" :y2="plotH" :style="{ stroke: chartTheme.textMuted }" />
              <template v-for="(b, si) in bands" :key="`h${b.name}`">
                <circle
                  v-if="!isHidden(si) && b.y1[hoverK] !== null"
                  :cx="sx(xs[hoverK])"
                  :cy="sy(b.y1[hoverK] ?? 0)"
                  :r="activeSeries === si ? 5.5 : 4"
                  :style="{ fill: colorOf(si), stroke: chartTheme.surface }"
                  stroke-width="1.5"
                  :data-hover-dot="b.name"
                />
              </template>
            </g>

            <!-- 框選縮放 -->
            <rect
              v-if="brush"
              :x="Math.min(brush.a, brush.b)"
              y="0"
              :width="Math.abs(brush.b - brush.a)"
              :height="plotH"
              :style="{ fill: chartTheme.accent, fillOpacity: 0.12, stroke: chartTheme.accent }"
              stroke-dasharray="4 3"
              aria-hidden="true"
              data-brush
            />
            <!-- 滑鼠層 -->
            <rect
              x="0"
              y="0"
              :width="plotW"
              :height="plotH"
              fill="transparent"
              :class="draggable ? 'cursor-crosshair' : 'cursor-default'"
              aria-hidden="true"
              data-overlay
              @pointerdown="onPointerdown"
              @pointermove="onTouchMove"
              @mousemove="onMove"
              @mouseleave="onLeave"
              @click="onClick"
            />
          </g>
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
          <div
            v-if="tooltipData && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div class="font-medium text-content-primary">{{ xText(tooltipData.x) }}</div>
            <div
              v-for="v in tooltipRows"
              :key="v.series"
              class="flex items-center gap-1.5 tabular-nums"
              :class="activeSeries >= 0 && v.index !== activeSeries ? 'opacity-50' : ''"
              data-tooltip-row
            >
              <span class="inline-block size-2 rounded-full" :style="{ background: v.color }" aria-hidden="true"></span>
              <span class="text-content-secondary">{{ v.series }}</span>
              <span class="ml-auto pl-3 text-content-primary">{{ v.value === null ? '—' : fmtY(v.value) }}</span>
              <span v-if="v.smooth !== null" class="text-content-tertiary" data-tooltip-smooth>{{ t.smoothed(fmtMean(v.smooth)) }}</span>
              <span v-if="props.mode === 'percent' && v.value !== null" class="text-content-tertiary">{{ pct(v.share) }}</span>
            </div>
            <div v-if="stacked" class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums" data-tooltip-total>
              <span class="text-content-secondary">{{ t.total }}</span>
              <span class="ml-auto pl-3 font-medium text-content-primary">{{ fmtY(tooltipData.total) }}</span>
            </div>
          </div>
        </slot>
      </template>
    </div>
    <!-- 選一段的彙總 -->
    <div v-if="hasData && props.rangeSelectable" class="flex flex-wrap items-center gap-1.5 text-xs text-content-secondary pointer-coarse:gap-y-2" data-range>
      <template v-if="rangeView">
        <span class="font-medium tabular-nums text-content-primary" data-range-text>{{ rangeView.text }}</span>
        <button v-if="rangeView.zoomable" type="button" class="ts-link touch-target" data-export-ignore data-zoom-range @click="zoomToRange">{{ t.zoomRange }}</button>
        <button type="button" class="ts-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
        <span v-for="r in rangeView.rows" :key="r.series" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums" :data-range-series="r.series">
          <span class="inline-block size-2 shrink-0 rounded-full" :style="{ background: r.color }" aria-hidden="true"></span>{{ r.text }}
        </span>
      </template>
      <span v-else class="py-0.5" data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <!-- 圖例：點了顯示 / 隱藏，滑過突顯 -->
    <div v-if="hasData && props.series.length > 1" class="flex flex-wrap justify-center gap-1 text-xs text-content-secondary pointer-coarse:gap-y-2" role="group" :aria-label="i18n.chart.legendToggle" data-legend>
      <button
        v-for="(s, si) in props.series"
        :key="s.name"
        type="button"
        class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus touch-target"
        :class="isHidden(si) ? 'line-through opacity-60' : ''"
        :aria-pressed="!isHidden(si)"
        :title="isHidden(si) ? i18n.chart.show(s.name) : i18n.chart.hide(s.name)"
        :data-legend-item="si"
        @click="toggleSeries(si)"
        @mouseenter="legendFocus = si"
        @mouseleave="legendFocus = -1"
        @focus="legendFocus = si"
        @blur="legendFocus = -1"
      >
        <span class="inline-block h-0.5 w-3 rounded" :style="{ background: colorOf(si) }" aria-hidden="true"></span>{{ s.name }}
      </button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.x }}</th>
            <th v-for="(s, si) in props.series" v-show="!isHidden(si)" :key="s.name" scope="col">{{ s.name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="k in tableIdx" :key="xs[k]">
            <th scope="row">{{ xText(xs[k]) }}</th>
            <td v-for="(b, si) in bands" v-show="!isHidden(si)" :key="b.name">{{ b.raw[k] === null ? '—' : fmtY(b.raw[k] ?? 0) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTableRows } from './composables/useTableRows'
import { timeTickFormat } from './utils/timeTicks'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  isTimeX,
  limitBreaches,
  movingAverage,
  nearestIndex,
  normalizeSeries,
  spanStats,
  stackBands,
  toXNumber,
  xTotals,
  xUnion,
  yExtent,
  zoomSlice,
  type TimeSeriesBand,
  type TimeSeriesInput,
  type TimeSeriesLimits,
  type TimeSeriesMode,
  type TimeSeriesX,
} from './utils/timeSeries'
import { axisRoom } from './utils/axisLabels'
import { countTicks, numberText, spanDecimals, ticksFormat } from './utils/numberText'
import { slideTo, zoomFactor, zoomSpan } from './utils/keyZoom'
import { MANY_DOTS, dotPath, lineRows } from './utils/thin'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * TimeSeriesChart —— 時間序列圖（折線 / 面積 / 堆疊）
 *
 * 多條線隨時間變化：各線產量、各站稼動率、溫溼度。x 可以是時間（Date 或 ISO 字串）或數字。
 *
 * - mode：line 折線、area 半透明面積、stack 堆疊（看總量與組成）、percent 百分比堆疊（只看組成）
 * - 滑過任何位置：垂直十字線對齊最近的時間點，tooltip 列出所有線的值（依值排序）與堆疊合計
 * - 拖曳框選一段時間放大（zoomable），「重設縮放」還原；zoom-change 事件
 * - 圖例：點了顯示 / 隱藏（v-model:hidden-series，至少留一條），滑過或聚焦只亮那一條
 * - range-selectable：拖曳改為選一段（v-model:range），列出每條線在這段的平均與其他時間的差別，可再放大；鍵盤 Shift + ← →
 * - smooth：移動平均（v-model:smooth，smooth-options 給切換鈕），原始線變細變淡
 * - limits：標出超出界限的點並計數，‹ › 或 n / p 逐一跳過去
 * - 參考線（目標、上限）與事件標記（換線、保養）
 * - 鍵盤：Tab 進圖後 ← → 逐點、Home / End、↑ ↓ 切換突顯的線、Enter 選取、Esc 取消；目前的值會念出
 * - 附隱藏的資料表給螢幕閱讀器
 */

export interface TimeSeriesReference {
  value: number
  label?: string
  color?: string
}

export interface TimeSeriesMarker {
  x: TimeSeriesX
  label?: string
  color?: string
}

/** 滑過或鍵盤所在的時間點 */
export interface TimeSeriesHover {
  x: number
  index: number
  /** 顯示中各線在這個點的原值 */
  values: { series: string; color: string; value: number | null }[]
  /** 顯示中各線正值的合計 */
  total: number
}

export interface TimeSeriesPointEvent {
  series: string
  x: number
  y: number | null
  index: number
}

export interface TimeSeriesChartProps {
  series: TimeSeriesInput[]
  mode?: TimeSeriesMode
  /** 線的形狀：linear 直線、monotone 平滑（不會超過資料）、step 階梯 */
  curve?: 'linear' | 'monotone' | 'step'
  /** 資料點：auto 每條線 40 點以內才畫 */
  showPoints?: 'auto' | 'always' | 'never'
  /** 隱藏的線（v-model:hidden-series） */
  hiddenSeries?: string[]
  /** 拖曳框選放大 */
  zoomable?: boolean
  /** 拖曳改為選一段（不直接放大） */
  rangeSelectable?: boolean
  /** 選取的一段（v-model:range） */
  range?: [TimeSeriesX, TimeSeriesX] | null
  /** 移動平均的點數；0 或 1 不平均（v-model:smooth）。只用在折線與面積 */
  smooth?: number
  /** 可以切換的移動平均點數，例如 [0, 7, 14]；空陣列時不顯示切換 */
  smoothOptions?: number[]
  /** 上下限：標出超出的點。只用在折線與面積 */
  limits?: TimeSeriesLimits | null
  referenceLines?: TimeSeriesReference[]
  xMarkers?: TimeSeriesMarker[]
  /** y 範圍；不給時依資料（percent 模式固定 0～100%） */
  yDomain?: [number, number] | null
  yLabel?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** x 的格式；不給時時間用 d3 的多尺度格式、數字用千分位 */
  xFormat?: ((x: number) => string) | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.timeSeries)

const props = withDefaults(defineProps<TimeSeriesChartProps>(), {
  mode: 'line',
  curve: 'linear',
  showPoints: 'auto',
  hiddenSeries: () => [],
  zoomable: true,
  rangeSelectable: false,
  range: null,
  smooth: 0,
  smoothOptions: () => [],
  limits: null,
  referenceLines: () => [],
  xMarkers: () => [],
  yDomain: null,
  yLabel: '',
  unit: '',
  valueFormat: null,
  xFormat: null,
  width: 640,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-click', point: TimeSeriesPointEvent): void
  (e: 'hover-change', hover: TimeSeriesHover | null): void
  (e: 'update:hiddenSeries', names: string[]): void
  (e: 'update:range', range: [number, number] | null): void
  (e: 'update:smooth', window: number): void
  (e: 'zoom-change', domain: [number, number] | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
/** 在 ChptChartFrame 裡配合外框的高度 */
const chartH = useFrameHeight(props)
const clipId = `ts-clip-${useId()}`

// === 資料 ===
// ✅ 一次讀完：資料放在 ref 裡時，分成兩個計算，每個點就要多登記一次依賴
const input = computed(() => ({ time: isTimeX(props.series), lines: normalizeSeries(props.series) }))
const timeX = computed(() => input.value.time)
const norm = computed(() => input.value.lines)
const xs = computed(() => xUnion(norm.value))
const hidden = ref<string[]>([...props.hiddenSeries])
watch(
  () => props.hiddenSeries,
  (v) => (hidden.value = [...v]),
)
const hiddenSet = computed(() => new Set(hidden.value))
const isHidden = (si: number) => hiddenSet.value.has(props.series[si]?.name)
const isHiddenName = (name: string) => hiddenSet.value.has(name)
const visibleCount = computed(() => props.series.filter((_, si) => !isHidden(si)).length)
function toggleSeries(si: number): void {
  const name = props.series[si].name
  if (isHidden(si)) hidden.value = hidden.value.filter((n) => n !== name)
  // 🔧 至少留一條
  else if (visibleCount.value > 1) hidden.value = [...hidden.value, name]
  else return
  emit('update:hiddenSeries', [...hidden.value])
}
const bands = computed(() => stackBands(norm.value, xs.value, props.mode, hiddenSet.value))
const totals = computed(() => xTotals(bands.value, xs.value))
const stacked = computed(() => props.mode === 'stack' || props.mode === 'percent')
const hasData = computed(() => xs.value.length > 0 && norm.value.some((s) => s.points.some((p) => p.y !== null)))

/** 折線、面積畫的是原值；堆疊後的線不能平均、也不能和界限比 */
const plain = computed(() => props.mode === 'line' || props.mode === 'area')

// === 縮放 ===
const zoomDomain = ref<[number, number] | null>(null)
const zoomed = computed(() => zoomDomain.value !== null)
const slice = computed(() => zoomSlice(xs.value, zoomDomain.value) ?? [0, Math.max(0, xs.value.length - 1)])
const visibleIdx = computed(() => {
  const [a, b] = slice.value
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, k) => a + k)
})
function setZoom(domain: [number, number] | null): void {
  zoomDomain.value = domain
  emit('zoom-change', domain && [domain[0], domain[1]])
}
function resetZoom(): void {
  if (zoomDomain.value) setZoom(null)
}
// 🔧 資料換了，舊的縮放範圍可能沒有資料
watch(xs, () => {
  // 重新載入時先清空的那一下不算
  if (!xs.value.length) return
  if (zoomDomain.value && !zoomSlice(xs.value, zoomDomain.value)) resetZoom()
})

// === 移動平均 ===
const smoothState = ref(props.smooth)
watch(
  () => props.smooth,
  (v) => {
    smoothState.value = v
  },
)
const smoothChoices = computed(() => (plain.value ? props.smoothOptions : []))
const smoothBands = computed<TimeSeriesBand[]>(() =>
  plain.value && smoothState.value > 1
    ? bands.value.map((b) => {
        const y = movingAverage(b.raw, smoothState.value)
        return { ...b, y1: isHiddenName(b.name) ? y.map(() => null) : y }
      })
    : [],
)
function setSmooth(n: number): void {
  if (n === smoothState.value) return
  smoothState.value = n
  emit('update:smooth', n)
  liveText.value = t.value.smoothSet(n)
}

// === 界限 ===
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const limitLines = computed(() => {
  if (!plain.value) return []
  const { upper, lower } = props.limits ?? {}
  return [
    ...(isNum(upper) ? [{ key: 'upper', value: upper, text: t.value.upper(fmtY(upper)) }] : []),
    ...(isNum(lower) ? [{ key: 'lower', value: lower, text: t.value.lower(fmtY(lower)) }] : []),
  ]
})
/** 上限的文字在線上方、下限在線下方（太靠底時也放上方）；自訂的 y 範圍沒涵蓋到的不畫 */
const limitMarks = computed(() =>
  limitLines.value
    .map((l) => ({ ...l, y: sy(l.value) }))
    .filter((l) => l.y >= 0 && l.y <= plotH.value)
    .map((l) => ({ ...l, labelY: l.key === 'upper' || l.y + 14 > plotH.value ? l.y - 4 : l.y + 12 })),
)
/** 界限的文字放右邊；右邊有超出的點、左邊沒有時改放左邊，不要互相蓋住 */
const limitLabelLeft = computed(() => {
  const at = breaches.value.map((b) => sx(xs.value[b.index]))
  return at.some((x) => x > plotW.value - 80) && !at.some((x) => x < 80)
})
/** 顯示中的線、放大範圍內超出界限的點 */
const breaches = computed(() =>
  limitLines.value.length
    ? limitBreaches(bands.value, props.limits).filter((b) => !isHidden(b.series) && xs.value[b.index] >= xDomain.value[0] && xs.value[b.index] <= xDomain.value[1])
    : [],
)
/** 超出的點太多時，每條線合成一條路徑 */
const breachPaths = computed(() =>
  bands.value.map((b, series) => {
    const at = breaches.value.filter((p) => p.series === series).map((p) => p.index)
    return { series, d: dotPath(at.map((k) => sx(xs.value[k])), at.map((k) => Math.min(plotH.value, Math.max(0, sy(b.raw[k] ?? 0))))) }
  }),
)
/** 跳到下一個（1）或上一個（−1）超出界限的點 */
function jumpOut(dir: 1 | -1): void {
  const list = breaches.value
  if (!list.length) return
  const at = list.findIndex((b) => b.index === hoverK.value && b.series === activeSeriesKb.value)
  let next: number
  if (at >= 0) next = (at + dir + list.length) % list.length
  else if (hoverK.value < 0) next = dir > 0 ? 0 : list.length - 1
  else {
    const after = list.findIndex((b) => b.index > hoverK.value)
    next = dir > 0 ? Math.max(0, after) : ((after < 0 ? list.length : after) - 1 + list.length) % list.length
  }
  activeSeriesKb.value = list[next].series
  hoverK.value = -1
  showK(list[next].index)
}

// === 選一段 ===
const toRange = (v: [TimeSeriesX, TimeSeriesX] | null): [number, number] | null => {
  if (!v) return null
  const [a, b] = v.map(toXNumber)
  return Number.isFinite(a) && Number.isFinite(b) ? [Math.min(a, b), Math.max(a, b)] : null
}
const rangeLocal = ref<[number, number] | null>(toRange(props.range))
// 比內容：行內寫的陣列每次重繪都是新的，不要蓋掉使用者選的
watch(
  () => JSON.stringify(toRange(props.range)),
  () => (rangeLocal.value = toRange(props.range)),
)
const rangeSel = computed(() => (props.rangeSelectable ? rangeLocal.value : null))
const rangeStats = computed(() => {
  const r = rangeSel.value
  if (!r) return []
  return spanStats(xs.value, bands.value.filter((b) => !isHiddenName(b.name)), r)
})
const rangeView = computed(() => {
  const r = rangeSel.value
  if (!r) return null
  const n = xs.value.filter((x) => x >= r[0] && x <= r[1]).length
  const z = zoomDomain.value
  return {
    text: t.value.rangeText(xText(r[0]), xText(r[1]), n),
    zoomable: props.zoomable && n > 1 && !(z && z[0] === r[0] && z[1] === r[1]),
    rows: rangeStats.value.map((s) => {
      // 兩個平均取一樣的小數位，差距用顯示的數字相減，看起來才對得上
      const round = (v: number) => Number(v.toFixed(meanDigits(Math.max(Math.abs(s.mean), Math.abs(s.rest ?? 0)))))
      const mean = round(s.mean)
      const rest = round(s.rest ?? 0)
      const d = round(mean - rest)
      return {
        series: s.series,
        color: colorOf(props.series.findIndex((x) => x.name === s.series)),
        text: s.rest === null ? t.value.rangeMean(s.series, fmtY(mean)) : t.value.rangeCompare(s.series, fmtY(mean), fmtNum(rest), `${d < 0 ? '−' : d > 0 ? '+' : ''}${fmtNum(Math.abs(d))}`),
      }
    }),
  }
})
const rangePx = computed(() => {
  const r = rangeSel.value
  const z = zoomDomain.value
  // 整張圖都在選取範圍裡時，底色沒有意義
  if (!r || (z && z[0] >= r[0] && z[1] <= r[1])) return null
  const w = sx(r[1]) - sx(r[0])
  // 只選到一點時也看得到
  return w >= 2 ? { x: sx(r[0]), w } : { x: sx(r[0]) - 1, w: 2 }
})
function setRange(v: [TimeSeriesX, TimeSeriesX] | null): void {
  const next = toRange(v)
  if (JSON.stringify(next) === JSON.stringify(rangeLocal.value)) return
  rangeLocal.value = next
  emit('update:range', next)
  const view = rangeView.value
  liveText.value = view ? `${view.text}${t.value.colon}${view.rows.map((r) => r.text).join(t.value.separator)}` : t.value.rangeCleared
}
function zoomToRange(): void {
  const r = rangeSel.value
  if (r && r[0] !== r[1]) setZoom([r[0], r[1]])
}

// === 版面 ===
const svgW = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const yAxisTitle = computed(() => t.value.axisTitle(props.yLabel, props.unit))
const MY = { t: 12, b: 26 }
/** 左邊照最長的刻度留 */
const M = computed(() => ({ ...MY, r: 16, l: (yAxisTitle.value ? 24 : 0) + axisRoom(yTicks.value.map(yTickText), 11, { min: 44, beside: 12, max: svgW.value * 0.3 }) }))
const plotW = computed(() => Math.max(40, svgW.value - M.value.l - M.value.r))
const plotH = computed(() => Math.max(40, chartH.value - MY.t - MY.b))
const xDomain = computed<[number, number]>(() => {
  if (zoomDomain.value) return zoomDomain.value[0] <= zoomDomain.value[1] ? zoomDomain.value : [zoomDomain.value[1], zoomDomain.value[0]]
  const a = xs.value[0] ?? 0
  const b = xs.value[xs.value.length - 1] ?? 1
  return a === b ? [a - 1, b + 1] : [a, b]
})
/** 畫面裡的第一點與最後一點。slice 兩端各多帶的那一點只是讓線畫到邊界外，看不到，不能停在上面 */
const inView = computed<[number, number]>(() => {
  const [a, b] = slice.value
  const [x0, x1] = xDomain.value
  return [xs.value[a] < x0 ? a + 1 : a, xs.value[b] > x1 ? b - 1 : b]
})
// 時間用 UTC 刻度（刻度落在整點、整天），數字用線性；兩者的 domain 都吃毫秒數字
const sxScale = computed(() => ((timeX.value ? d3.scaleUtc() : d3.scaleLinear()) as unknown as d3.ScaleLinear<number, number>).domain(xDomain.value).range([0, plotW.value]))
const sx = (x: number) => sxScale.value(x)
const refValues = computed(() => [...props.referenceLines.map((r) => r.value), ...limitLines.value.map((l) => l.value)])
const syScale = computed(() => {
  const s = d3
    .scaleLinear()
    .domain(props.yDomain ?? yExtent(bands.value, props.mode, props.mode === 'percent' ? [] : refValues.value))
    .range([plotH.value, 0])
  return props.yDomain || props.mode === 'percent' ? s : s.nice()
})
const sy = (y: number) => syScale.value(y)
const xTicks = computed(() => countTicks(sxScale.value.ticks(Math.max(2, Math.floor(plotW.value / 90))).map(Number), () => xs.value.every(Number.isInteger)))
const yTicks = computed(() =>
  countTicks(syScale.value.ticks(Math.max(2, Math.floor(plotH.value / 45))), () => props.mode !== 'percent' && bands.value.every((b) => b.raw.every((v) => v === null || Number.isInteger(v))))
)
const xMarkersShown = computed(() => props.xMarkers.map((m) => ({ ...m, x: toXNumber(m.x) })).filter((m) => Number.isFinite(m.x) && m.x >= xDomain.value[0] && m.x <= xDomain.value[1]))

const curveFn = computed(() => (props.curve === 'monotone' ? d3.curveMonotoneX : props.curve === 'step' ? d3.curveStepAfter : d3.curveLinear))
// ✅ 十萬個點的線全部畫要幾十秒：一欄像素留幾個就夠，滑過時也不重算
const idxPx = computed(() => Float64Array.from(visibleIdx.value, (k) => sx(xs.value[k])))
const edgePx = (edge: readonly (number | null)[]) => Float64Array.from(visibleIdx.value, (k) => (edge[k] === null ? NaN : sy(edge[k] ?? 0)))
const drawnIdx = (...edges: (readonly (number | null)[])[]) => lineRows(idxPx.value, ...edges.map(edgePx)).map((i) => visibleIdx.value[i])
const linePaths = computed(() => bands.value.map(linePath))
const areaPaths = computed(() => (props.mode === 'line' ? [] : bands.value.map(areaPath)))
const smoothPaths = computed(() => smoothBands.value.map(linePath))
const pointPaths = computed(() => bands.value.map((b) => dotPath(idxPx.value, edgePx(b.y1))))
function linePath(b: TimeSeriesBand): string {
  return (
    d3
      .line<number>()
      .defined((k) => b.y1[k] !== null)
      .x((k) => sx(xs.value[k]))
      .y((k) => sy(b.y1[k] ?? 0))
      .curve(curveFn.value)(drawnIdx(b.y1)) ?? ''
  )
}
function areaPath(b: TimeSeriesBand): string {
  return (
    d3
      .area<number>()
      .defined((k) => b.y1[k] !== null)
      .x((k) => sx(xs.value[k]))
      .y0((k) => sy(b.y0[k] ?? 0))
      .y1((k) => sy(b.y1[k] ?? 0))
      .curve(curveFn.value)(drawnIdx(b.y1, b.y0)) ?? ''
  )
}
/** 資料多：見 template 裡分層的說明 */
const many = computed(() => bands.value.length * visibleIdx.value.length > MANY_DOTS)
const pointsShown = computed(() => props.showPoints === 'always' || (props.showPoints === 'auto' && visibleIdx.value.length <= 40))
const colorOf = (si: number) => props.series[si]?.color ?? chartPalette.categorical[si % chartPalette.categorical.length]

// === 文字 ===
/** 資料的範圍：很窄時（10,000.1～10,000.4）多留幾位小數 */
const valueSpan = computed(() => {
  const [lo, hi] = props.yDomain ?? yExtent(bands.value, props.mode, [])
  return props.mode === 'percent' ? 0 : Math.abs(hi - lo)
})
const fmtNum = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, valueSpan.value))
const fmtY = (v: number) => (props.unit ? `${fmtNum(v)} ${props.unit}` : fmtNum(v))
/** 平均值的小數位：四位有效數字就夠；一千以上捨入到整數，不要把個位數也捨掉（範圍很窄時還是要留） */
const meanDigits = (v: number) => (v ? Math.min(20, Math.max(0, 3 - Math.floor(Math.log10(Math.abs(v))), spanDecimals(valueSpan.value))) : 0)
const fmtMean = (v: number) => fmtY(Number(v.toFixed(meanDigits(v))))
const pct = (v: number) => d3.format('.1~%')(v)
const yTickFormat = computed(() => (props.mode === 'percent' ? d3.format('.0%') : ticksFormat(yTicks.value, props.valueFormat)))
const yTickText = (v: number) => yTickFormat.value(v)
const timeFormat = d3.utcFormat('%Y-%m-%d %H:%M')
function xText(x: number): string {
  if (props.xFormat) return props.xFormat(x)
  if (!timeX.value) return numberText(x, 6, xDomain.value[1] - xDomain.value[0], 6)
  const d = new Date(x)
  // 整天的時間點不顯示時分
  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 ? d3.utcFormat('%Y-%m-%d')(d) : timeFormat(d)
}
// 🔧 原本用 d3 的預設：中文畫面裡也是「08 AM」「Wed 02」
const timeTick = computed(() => timeTickFormat(i18n.value, true))
const xNumberTick = computed(() => ticksFormat(xTicks.value))
const xTickText = (x: number) => (props.xFormat ? props.xFormat(x) : timeX.value ? timeTick.value(new Date(x)) : xNumberTick.value(x))
const ariaLabel = computed(() => {
  const names = props.series.filter((_, si) => !isHidden(si)).map((s) => s.name)
  const a = xs.value[0]
  const b = xs.value[xs.value.length - 1]
  return `${t.value.summary(props.title || t.value.title, names.join(t.value.separator), a === undefined ? '' : xText(a), b === undefined ? '' : xText(b))}${t.value.keyHint}${props.zoomable && xs.value.length > 2 ? i18n.value.chart.clauseSeparator + i18n.value.chart.zoomKeys : ''}${breaches.value.length ? t.value.outKeyHint : ''}${props.rangeSelectable ? t.value.rangeKeyHint : ''}`
})
/** 資料表：縮放時列出範圍內的 */
const { list: tableIdx, note: tableNote } = useTableRows(() => visibleIdx.value.slice(inView.value[0] - slice.value[0], inView.value[1] - slice.value[0] + 1))

// === 互動 ===
const hoverK = ref(-1)
/** 鍵盤選的、滑過圖例的那一條：記名稱，序列增減或換了順序還是同一條；沒有時是 -1 */
function seriesCursor() {
  const cursor = useItemCursor(() => props.series.map((s) => s.name))
  return computed({ get: () => cursor.value ?? -1, set: (si) => (cursor.value = si < 0 ? null : si) })
}
const activeSeriesKb = seriesCursor()
const legendFocus = seriesCursor()
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
const activeSeries = computed(() => (legendFocus.value >= 0 ? legendFocus.value : activeSeriesKb.value))
const seriesDim = (si: number) => activeSeries.value >= 0 && activeSeries.value !== si

function hoverAt(k: number): TimeSeriesHover | null {
  const x = xs.value[k]
  if (x === undefined) return null
  return {
    x,
    index: k,
    values: bands.value.flatMap((b, si) => (isHidden(si) ? [] : [{ series: b.name, color: colorOf(si), value: b.raw[k] }])),
    total: totals.value[k],
  }
}
const tooltipData = computed(() => (hoverK.value >= 0 ? hoverAt(hoverK.value) : null))
const smoothOf = (name: string, k: number) => {
  const v = smoothBands.value.find((b) => b.name === name)?.y1[k]
  return isNum(v) ? v : null
}
/** tooltip 的列：堆疊時依堆疊順序由上到下，否則依值由大到小 */
const tooltipRows = computed(() => {
  const d = tooltipData.value
  if (!d) return []
  const rows = d.values.map((v) => ({ ...v, index: props.series.findIndex((s) => s.name === v.series), smooth: smoothOf(v.series, d.index), share: d.total ? Math.max(0, v.value ?? 0) / d.total : 0 }))
  return stacked.value ? rows.reverse() : rows.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, svgW.value, chartH.value))

function setHover(k: number, pos?: { x: number; y: number }): void {
  const changed = k !== hoverK.value
  hoverK.value = k
  if (pos) tipPos.value = pos
  if (!changed) return
  const h = k >= 0 ? hoverAt(k) : null
  emit('hover-change', h)
  if (h) {
    const parts = (activeSeriesKb.value >= 0 ? h.values.filter((v) => v.series === props.series[activeSeriesKb.value]?.name) : h.values).map((v) =>
      t.value.valueText(v.series, v.value === null ? '—' : fmtY(v.value)),
    )
    liveText.value = `${xText(h.x)}${t.value.colon}${parts.join(t.value.separator)}`
  }
}
function clearHover(): void {
  activeSeriesKb.value = -1
  brush.value = null
  setHover(-1)
}

// --- 滑鼠：十字線、框選縮放、點擊 ---
const brush = ref<{ a: number; b: number } | null>(null)
const draggable = computed(() => props.zoomable || props.rangeSelectable)
/** Shift + ← → 選一段的起點；游標移動、按其他鍵後重新計算 */
let rangeAnchor: number | null = null
const localX = (e: MouseEvent) => {
  const r = (e.currentTarget as Element).getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}
function kAtPixel(px: number): number {
  const x = sxScale.value.invert(px) as unknown as number | Date
  const k = nearestIndex(xs.value, x instanceof Date ? x.getTime() : x)
  // 只對應到縮放範圍內的點
  const [a, b] = inView.value
  return Math.min(b, Math.max(a, k))
}
const { onPointerdown, consumeClick } = usePointerDrag<{ x: number; left: number }>({
  threshold: 5,
  start: (e) => {
    if (!draggable.value) return null
    const { x } = localX(e)
    return { x, left: e.clientX - x }
  },
  move: (e, { x, left }) => {
    brush.value = { a: x, b: Math.min(plotW.value, Math.max(0, e.clientX - left)) }
    setHover(-1)
  },
  end: () => {
    const b = brush.value
    brush.value = null
    // 幾乎只有上下動：不算拖曳
    if (!b || Math.abs(b.b - b.a) <= 6) return false
    applyDrag(b)
  },
  cancel: () => (brush.value = null),
})
/** 拖曳的結果：選一段範圍，或放大到那一段 */
function applyDrag(b: { a: number; b: number }): void {
  if (props.rangeSelectable) {
    setRange([xs.value[kAtPixel(Math.min(b.a, b.b))], xs.value[kAtPixel(Math.max(b.a, b.b))]])
    return
  }
  const toNum = (v: number | Date) => (v instanceof Date ? v.getTime() : v)
  const x0 = toNum(sxScale.value.invert(Math.min(b.a, b.b)) as unknown as number | Date)
  const x1 = toNum(sxScale.value.invert(Math.max(b.a, b.b)) as unknown as number | Date)
  // 🔧 框裡至少要有兩個點，不然放大後只剩一點
  if (hasTwo([x0, x1])) setZoom([x0, x1])
}
const hasTwo = ([x0, x1]: readonly [number, number]) => xs.value.filter((x) => x >= x0 && x <= x1).length >= 2
function onMove(e: MouseEvent): void {
  if (brush.value) return
  const p = localX(e)
  const k = kAtPixel(p.x)
  rangeAnchor = null
  setHover(k, { x: sx(xs.value[k]) + M.value.l, y: p.y + M.value.t })
}
function onClick(e: MouseEvent): void {
  if (consumeClick()) return
  const p = localX(e)
  // 點最靠近游標的那條線
  const k = kAtPixel(p.x)
  const si = nearestSeriesAt(k, p.y)
  if (si >= 0) emitPoint(si, k)
}
const { onPointermove: onTouchMove } = useTouchHover(containerRef, {
  clear: () => {
    clearHover()
    legendFocus.value = -1
  },
  // 可以拖曳選範圍時，左右滑就是選範圍
  follow: (e) => {
    if (!draggable.value) onMove(e)
  },
  marks: '[data-overlay]',
  data: () => props.series,
})
function onLeave(): void {
  if (!brush.value) setHover(-1)
}
/** 某個時間點上，y 離游標最近的線 */
function nearestSeriesAt(k: number, pyPx: number): number {
  let best = -1
  let bestD = Infinity
  bands.value.forEach((b, si) => {
    if (isHidden(si) || b.y1[k] === null) return
    const d = Math.abs(sy(b.y1[k] ?? 0) - pyPx)
    if (d < bestD) [best, bestD] = [si, d]
  })
  return best
}
function emitPoint(si: number, k: number): void {
  const b = bands.value[si]
  if (!b || xs.value[k] === undefined) return
  emit('point-click', { series: b.name, x: xs.value[k], y: b.raw[k], index: k })
}

// --- 鍵盤 ---
function showK(k: number): void {
  const si = activeSeriesKb.value
  const b = si >= 0 ? bands.value[si] : null
  const y = b && b.y1[k] !== null ? sy(b.y1[k] ?? 0) : plotH.value / 3
  setHover(k, { x: sx(xs.value[k]) + M.value.l, y: y + M.value.t })
}
/** 停在第 k 點；它在放大的範圍外面時，畫面移到剛好看得到它 */
function goTo(k: number): void {
  if (zoomed.value && (k < inView.value[0] || k > inView.value[1])) {
    const span = xDomain.value
    setZoom(slideTo(span, xs.value[k], xs.value[k], fullX(), (span[1] - span[0]) * 0.04))
  }
  showK(k)
}
const fullX = (): [number, number] => [xs.value[0], xs.value[xs.value.length - 1]]
/** 以目前的點（沒有時用中間）為中心縮放；裡面至少要有兩個點 */
function zoomBy(factor: number): void {
  const k = hoverK.value
  const span = xDomain.value
  const next = zoomSpan(span, k < 0 ? (span[0] + span[1]) / 2 : xs.value[k], factor, fullX())
  if (next ? !hasTwo(next) : !zoomed.value) return
  setZoom(next)
  if (k >= 0) showK(k)
  const l = i18n.value.chart
  liveText.value = next ? l.zoomedTo(xText(xs.value[inView.value[0]]), xText(xs.value[inView.value[1]])) : l.zoomedOut
}
function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const [a, b] = inView.value
  const last = xs.value.length - 1
  if (last < 0) return
  let k = hoverK.value
  if (props.rangeSelectable && e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault()
    const right = e.key === 'ArrowRight'
    if (k < 0) {
      k = right ? a : b
      rangeAnchor = null
    }
    rangeAnchor ??= k
    k = Math.min(last, Math.max(0, k + (right ? 1 : -1)))
    goTo(k)
    setRange([xs.value[rangeAnchor], xs.value[k]])
    return
  }
  if (e.key !== 'Shift') rangeAnchor = null
  if ((e.key === 'n' || e.key === 'p') && breaches.value.length) {
    e.preventDefault()
    jumpOut(e.key === 'n' ? 1 : -1)
    return
  }
  const factor = props.zoomable ? zoomFactor(e.key) : null
  if (factor !== null) {
    e.preventDefault()
    zoomBy(factor)
    return
  }
  if (e.key === 'ArrowRight') k = k < 0 ? a : Math.min(last, k + 1)
  else if (e.key === 'ArrowLeft') k = k < 0 ? b : Math.max(0, k - 1)
  else if (e.key === 'Home') k = 0
  else if (e.key === 'End') k = last
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    // -1（全部）→ 第一條 → … → 最後一條 → -1，跳過隱藏的線
    const order = [-1, ...props.series.map((_, si) => si).filter((si) => !isHidden(si))]
    const pos = Math.max(0, order.indexOf(activeSeriesKb.value))
    activeSeriesKb.value = order[(pos + (e.key === 'ArrowDown' ? 1 : order.length - 1)) % order.length]
    if (k < 0) k = a
    e.preventDefault()
    hoverK.value = -1
    showK(k)
    return
  } else if ((e.key === 'Enter' || e.key === ' ') && k >= 0) {
    e.preventDefault()
    const si = activeSeriesKb.value >= 0 ? activeSeriesKb.value : bands.value.findIndex((bd, i) => !isHidden(i) && bd.raw[k] !== null)
    if (si >= 0) emitPoint(si, k)
    return
  } else if (e.key === 'Escape') {
    if (hoverK.value < 0 && !brush.value) {
      if (rangeSel.value) setRange(null)
      else if (zoomed.value) resetZoom()
      else return
    }
    e.preventDefault()
    clearHover()
    return
  } else return
  e.preventDefault()
  goTo(k)
}
// 🔧 資料、縮放改變時十字線的索引可能超出範圍
watch([xs, inView], () => {
  const [a, b] = inView.value
  if (hoverK.value >= 0 && (hoverK.value < a || hoverK.value > b || hoverK.value >= xs.value.length)) setHover(-1)
})
watch(hidden, () => {
  if (activeSeriesKb.value >= 0 && isHidden(activeSeriesKb.value)) activeSeriesKb.value = -1
})

defineExpose({
  /** 取消縮放 */
  resetZoom,
  /** 選一段（null 取消） */
  setRange,
  /** 選取的一段裡每條線的平均與其他時間的平均 */
  rangeSummary: () => rangeStats.value,
  /** 設定移動平均的點數（0 關閉） */
  setSmooth,
  /** 超出界限的點 */
  outOfLimits: () => breaches.value.map((b) => ({ series: bands.value[b.series].name, x: xs.value[b.index], y: bands.value[b.series].raw[b.index], index: b.index })),
  jumpOut,
  /** 目前的縮放範圍（null = 全部） */
  zoomDomain: () => zoomDomain.value,
  /** 隱藏的線 */
  hiddenSeries: () => [...hidden.value],
  /** 對齊後的 x 與各線的上下緣 */
  bands: () => ({ xs: xs.value, bands: bands.value }),
})
</script>

<style scoped>
.ts-svg {
  outline: none;
}

.ts-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.ts-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .ts-link:hover {
    text-decoration: underline;
  }
}

.ts-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
