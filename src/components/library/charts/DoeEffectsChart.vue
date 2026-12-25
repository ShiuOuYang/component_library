<template>
  <div class="doe-effects-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <div class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.viewLabel">
        <button
          v-for="v in VIEWS"
          :key="v"
          type="button"
          class="h-7 px-2.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="view === v ? 'bg-accent-subtle text-accent-on-subtle' : 'bg-surface-primary text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="view === v"
          :data-view="v"
          @click="setView(v)"
        >
          {{ t.views[v] }}
        </button>
      </div>
    </div>

    <p v-if="invalidText" class="rounded-md bg-warning-subtle px-3 py-2 text-xs text-warning-on-subtle" role="alert" data-invalid>{{ invalidText }}</p>
    <template v-if="ready">
      <!-- 因子對照與分析方法 -->
      <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
        <span v-for="(f, i) in props.factors" :key="f" class="tabular-nums">
          <strong class="text-content-primary">{{ factorLetter(i) }}</strong> {{ t.factorLegend(nameOf(f), levelText(i, 0), levelText(i, 1)) }}
        </span>
      </div>
      <p class="text-xs text-content-secondary" data-method>
        {{ methodText }}
        <span v-if="significant.length" class="ml-1 font-medium" :style="{ color: chartTheme.text }">{{ t.significant(significant.map(termText).join(t.listSep)) }}</span>
        <span v-else-if="analysis.method !== 'none'" class="ml-1">{{ t.noneSignificant }}</span>
      </p>
    </template>

    <div ref="containerRef" v-scroll-region class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
      <p v-if="!ready" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>

      <!-- 標準化效果柏拉圖 -->
      <svg
        v-else-if="view === 'pareto'"
        :width="svgWidth"
        :height="svgHeight"
        class="doe-svg block max-w-none"
        role="img"
        tabindex="0"
        :aria-label="paretoLabel + t.keyHint"
        data-chart="pareto"
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g aria-hidden="true">
          <template v-for="tk in paretoTicks" :key="tk">
            <line :x1="px(tk)" :x2="px(tk)" :y1="PM.t" :y2="svgHeight - PM.b" :style="{ stroke: chartTheme.grid }" />
            <text :x="px(tk)" :y="svgHeight - PM.b + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ paretoTickText(tk) }}</text>
          </template>
          <text :x="(PM.l + svgWidth - PM.r) / 2" :y="svgHeight - 4" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ hasT ? t.axisT : t.axisEffect }}</text>
        </g>
        <g
          v-for="(e, i) in sortedEffects"
          :key="e.term.key"
          class="cursor-pointer"
          :data-term="e.term.key"
          :data-significant="e.significant || undefined"
          :data-selected="e.term.key === selKey || undefined"
          :opacity="dimTerm(e.term.key) ? 0.4 : 1"
          @mouseenter="showTerm(e.term.key)"
          @click="clickTerm(e.term.key)"
        >
          <rect
            :x="0"
            :y="rowY(i)"
            :width="svgWidth"
            :height="rowH"
            :style="{ fill: e.term.key === selKey ? chartPalette.primary : chartTheme.text }"
            :fill-opacity="e.term.key === selKey ? 0.1 : hoverKey === e.term.key ? 0.05 : 0"
            data-row-bg
          />
          <text :x="PM.l - 8" :y="rowY(i) + rowH / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text, fontWeight: e.significant ? 600 : 400 }" aria-hidden="true">{{ e.term.key }}{{ e.term.factors.length === 1 ? ` ${factorNames[e.term.factors[0]]}` : '' }}</text>
          <rect :x="PM.l" :y="rowY(i) + 4" :width="Math.max(1, px(barValue(e)) - PM.l)" :height="rowH - 8" rx="2" :style="{ fill: e.significant ? chartPalette.primary : chartPalette.deemphasis }" />
          <text :x="valueX(e)" :y="rowY(i) + rowH / 2" dy="0.35em" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true">{{ signed(e.effect) }}</text>
        </g>
        <g v-if="hasT" aria-hidden="true" data-tcrit>
          <line :x1="px(analysis.tCrit)" :x2="px(analysis.tCrit)" :y1="PM.t - 6" :y2="svgHeight - PM.b" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" />
          <text :x="px(analysis.tCrit)" :y="PM.t - 9" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.danger }">{{ fmtNum(analysis.tCrit) }}</text>
        </g>
      </svg>

      <!-- 主效果圖 -->
      <svg
        v-else-if="view === 'main'"
        :width="svgWidth"
        :height="svgHeight"
        class="doe-svg block max-w-none"
        role="img"
        tabindex="0"
        :aria-label="mainLabel + t.keyHint"
        data-chart="main"
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g aria-hidden="true">
          <template v-for="tk in meanTicks" :key="tk">
            <line :x1="MM.l" :x2="svgWidth - MM.r" :y1="my(tk)" :y2="my(tk)" :style="{ stroke: chartTheme.grid }" />
            <text :x="MM.l - 6" :y="my(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ meanTickText(tk) }}</text>
          </template>
          <text v-if="props.unit" :x="MM.l - 6" :y="MM.t - 10" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
          <line :x1="MM.l" :x2="svgWidth - MM.r" :y1="my(analysis.mean)" :y2="my(analysis.mean)" stroke-dasharray="4 3" :style="{ stroke: chartTheme.textMuted }" />
        </g>
        <g
          v-for="(m, i) in mains"
          :key="i"
          class="cursor-pointer"
          :data-factor="i"
          :data-selected="mainKey(i) === selKey || undefined"
          :opacity="dimTerm(mainKey(i)) ? 0.4 : 1"
          aria-hidden="true"
          @mouseenter="showTerm(mainKey(i))"
          @click="clickTerm(mainKey(i))"
        >
          <rect :x="panelX(i)" :y="MM.t" :width="panelW" :height="svgHeight - MM.t - MM.b" :style="{ fill: chartTheme.surfaceMuted }" :fill-opacity="i % 2 === 0 ? 1 : 0" />
          <rect
            v-if="panelMark(mainKey(i))"
            :x="panelX(i) + 1"
            :y="MM.t + 1"
            :width="panelW - 2"
            :height="svgHeight - MM.t - MM.b - 2"
            fill="none"
            :style="{ stroke: chartPalette.primary }"
            :stroke-width="panelMark(mainKey(i)) === 'selected' ? 2 : 1"
            :stroke-dasharray="panelMark(mainKey(i)) === 'related' ? '4 3' : undefined"
            data-panel-mark
          />
          <text :x="panelX(i) + panelW / 2" :y="MM.t - 8" text-anchor="middle" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }">{{ factorLetter(i) }} {{ panelNames[i] }}</text>
          <line :x1="lowX(i)" :x2="highX(i)" :y1="my(m.low)" :y2="my(m.high)" stroke-width="2" :style="{ stroke: isMainSignificant(i) ? chartPalette.primary : chartPalette.deemphasis }" />
          <circle :cx="lowX(i)" :cy="my(m.low)" r="4" :style="{ fill: isMainSignificant(i) ? chartPalette.primary : chartPalette.deemphasis }" />
          <circle :cx="highX(i)" :cy="my(m.high)" r="4" :style="{ fill: isMainSignificant(i) ? chartPalette.primary : chartPalette.deemphasis }" />
          <text :x="lowX(i)" :y="svgHeight - MM.b + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ levelNames[i][0] }}</text>
          <text :x="highX(i)" :y="svgHeight - MM.b + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ levelNames[i][1] }}</text>
        </g>
      </svg>

      <!-- 交互作用圖 -->
      <svg
        v-else
        :width="svgWidth"
        :height="interHeight"
        class="doe-svg block max-w-none"
        role="img"
        tabindex="0"
        :aria-label="interLabel + t.keyHint"
        data-chart="interaction"
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g
          v-for="(p, pi) in pairs"
          :key="`${p.a}-${p.b}`"
          class="cursor-pointer"
          :data-pair="pairKey(p)"
          :data-selected="pairKey(p) === selKey || undefined"
          :opacity="dimTerm(pairKey(p)) ? 0.4 : 1"
          aria-hidden="true"
          @mouseenter="showTerm(pairKey(p))"
          @click="clickTerm(pairKey(p))"
        >
          <rect :x="ipx(pi)" :y="ipy(pi)" :width="iW" :height="iH" :style="{ fill: chartTheme.surfaceMuted }" />
          <rect
            v-if="panelMark(pairKey(p))"
            :x="ipx(pi) + 1"
            :y="ipy(pi) + 1"
            :width="iW - 2"
            :height="iH - 2"
            fill="none"
            :style="{ stroke: chartPalette.primary }"
            :stroke-width="panelMark(pairKey(p)) === 'selected' ? 2 : 1"
            :stroke-dasharray="panelMark(pairKey(p)) === 'related' ? '4 3' : undefined"
            data-panel-mark
          />
          <text :x="ipx(pi) + iW / 2" :y="ipy(pi) + 14" text-anchor="middle" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }">
            {{ factorLetter(p.a) }}{{ factorLetter(p.b) }}{{ isInterSignificant(p.a, p.b) ? ' *' : '' }}
          </text>
          <template v-for="(line, li) in p.means" :key="li">
            <line
              :x1="ipx(pi) + 24"
              :x2="ipx(pi) + iW - 24"
              :y1="iy(pi, line[0])"
              :y2="iy(pi, line[1])"
              stroke-width="2"
              :stroke-dasharray="li === 0 ? '5 3' : undefined"
              :style="{ stroke: chartPalette.categorical[li] }"
            />
            <circle :cx="ipx(pi) + 24" :cy="iy(pi, line[0])" r="3" :style="{ fill: chartPalette.categorical[li] }" />
            <circle :cx="ipx(pi) + iW - 24" :cy="iy(pi, line[1])" r="3" :style="{ fill: chartPalette.categorical[li] }" />
          </template>
          <text :x="ipx(pi) + 24" :y="ipy(pi) + iH - 6" text-anchor="middle" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ factorLetter(p.a) }}−</text>
          <text :x="ipx(pi) + iW - 24" :y="ipy(pi) + iH - 6" text-anchor="middle" font-size="9" :style="{ fill: chartTheme.textMuted }">{{ factorLetter(p.a) }}+</text>
          <text :x="ipx(pi) + iW - 6" :y="ipy(pi) + 14" text-anchor="end" font-size="9" :style="{ fill: chartPalette.categorical[0] }">{{ factorLetter(p.b) }}− - -</text>
          <text :x="ipx(pi) + iW - 6" :y="ipy(pi) + 26" text-anchor="end" font-size="9" :style="{ fill: chartPalette.categorical[1] }">{{ factorLetter(p.b) }}+ —</text>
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
          <div class="font-semibold text-content-primary">{{ termText(tooltipData.effect) }}</div>
          <div class="tabular-nums text-content-secondary">{{ t.effectLine(signed(tooltipData.effect.effect), signed(tooltipData.effect.coef)) }}</div>
          <div v-if="Number.isFinite(tooltipData.effect.t)" class="tabular-nums" :style="{ color: tooltipData.effect.significant ? chartTheme.text : chartTheme.textMuted }">
            {{ t.tLine(fmtNum(Math.abs(tooltipData.effect.t)), tooltipData.effect.significant ? t.yes : t.no) }}
          </div>
          <!-- 交互作用有四個平均：排成兩欄（左 A−、右 A+），提示框才不會太高 -->
          <div class="grid gap-x-3 tabular-nums text-content-secondary" :class="tooltipData.means.length > 2 ? 'grid-cols-2' : ''">
            <div v-for="(line, li) in tooltipData.means" :key="li">{{ line }}</div>
          </div>
        </div>
      </slot>
    </div>
    <p v-if="selectedEffect" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selectedTerm(termText(selectedEffect)) }}
      <button type="button" class="doe-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
    </p>
    <p v-if="ready && view === 'interaction'" class="text-xs text-content-tertiary">{{ t.interactionHint }}</p>

    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
    <ChartHiddenTable v-if="ready">
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr><th scope="col">{{ t.term }}</th><th scope="col">{{ t.effect }}</th><th scope="col">{{ t.coef }}</th><th scope="col">{{ t.axisT }}</th><th scope="col">{{ t.significantCol }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="e in sortedEffects" :key="e.term.key">
            <th scope="row">{{ termText(e) }}</th>
            <td>{{ signed(e.effect) }}</td>
            <td>{{ signed(e.coef) }}</td>
            <td>{{ Number.isFinite(e.t) ? fmtNum(e.t) : '—' }}</td>
            <td>{{ e.significant ? t.yes : t.no }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { analyzeDoe, codeDesign, factorLetter, interactionMeans, mainEffectMeans, type DoeEffect } from './utils/doe'
import { estimateTextWidth } from './utils/chartText'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { axisRoom } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { clipNames } from '../shared/textClip'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * DoeEffectsChart —— 實驗設計（2^k 因子實驗）效果圖
 *
 * 三種圖：標準化效果柏拉圖（哪些因子與交互作用顯著，虛線是 t 臨界值）、主效果圖（每個因子低 / 高水準的平均）、
 * 交互作用圖（兩條線不平行就是有交互作用）。有重複實驗時用組內變異判斷顯著，沒有重複時用 Lenth 法。
 */
export interface DoeEffectsChartProps {
  /** 每一列一次實驗（runs） */
  data: Record<string, unknown>[]
  /** 因子欄位（2～6 個；每個剛好兩個水準） */
  factors: string[]
  /** 反應值欄位 */
  response: string
  /** 因子顯示名稱 */
  factorLabels?: Record<string, string>
  /** 指定各因子的 [低, 高] 水準（不給時用出現的兩個值，數字由小到大） */
  levels?: Record<string, [unknown, unknown]>
  /** 分析到幾階交互作用（2 或 3） */
  maxOrder?: number
  /** 顯示哪張圖（v-model:view） */
  view?: 'pareto' | 'main' | 'interaction'
  width?: number
  /** 主效果圖高度（柏拉圖與交互作用圖依項目數自動決定） */
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((v: number) => string) | null
  /** 選取的項目（'A'、'AB'…，v-model:selected）；三張圖同步強調 */
  selected?: string | null
  enableTooltip?: boolean
  emptyText?: string
}

export interface DoeTooltip {
  effect: DoeEffect
  /** 主效果：低、高水準平均；交互作用：四種組合的平均 */
  means: string[]
}

const i18n = useLocale()
const t = computed(() => i18n.value.doe)

const props = withDefaults(defineProps<DoeEffectsChartProps>(), {
  factorLabels: () => ({}),
  levels: () => ({}),
  maxOrder: 2,
  view: undefined,
  width: 760,
  height: 280,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  selected: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:view', view: 'pareto' | 'main' | 'interaction'): void
  (e: 'term-hover', effect: DoeEffect | null): void
  (e: 'term-click', effect: DoeEffect): void
  (e: 'update:selected', key: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-term], [data-factor], [data-pair]' })

const VIEWS = ['pareto', 'main', 'interaction'] as const
type View = (typeof VIEWS)[number]
const innerView = ref<View>('pareto')
const view = computed<View>(() => props.view ?? innerView.value)
function setView(v: View) {
  innerView.value = v
  emit('update:view', v)
  clearHover()
}

// ---- 分析 ----
const k = computed(() => props.factors.length)
const design = computed(() => codeDesign(props.data, props.factors, props.response, props.levels))
const ready = computed(() => k.value >= 1 && design.value.runs.length >= 2)
const analysis = computed(() => analyzeDoe(design.value.runs, k.value, Math.min(3, Math.max(1, props.maxOrder))))
const sortedEffects = computed(() => [...analysis.value.effects].sort((a, b) => Math.abs(barValue(b)) - Math.abs(barValue(a))))
const significant = computed(() => sortedEffects.value.filter((e) => e.significant))
const hasT = computed(() => analysis.value.method !== 'none')
const mains = computed(() => mainEffectMeans(design.value.runs, k.value))
const pairs = computed(() => {
  const out: { a: number; b: number; means: [[number, number], [number, number]] }[] = []
  for (let a = 0; a < k.value; a++) for (let b = a + 1; b < k.value; b++) out.push({ a, b, means: interactionMeans(design.value.runs, a, b) })
  return out
})
const invalidText = computed(() =>
  design.value.invalidFactors.length ? t.value.invalidFactors(design.value.invalidFactors.map((i) => nameOf(props.factors[i])).join(t.value.listSep)) : '',
)

const nameOf = (f: string) => props.factorLabels[f] ?? f
const levelText = (i: number, side: 0 | 1) => String(design.value.levels[i]?.[side] ?? '')
/** 項目名稱：主效果附因子名稱，交互作用只用字母 */
const termText = (e: DoeEffect) => (e.term.factors.length === 1 ? `${e.term.key} ${nameOf(props.factors[e.term.factors[0]])}` : e.term.key)
const isMainSignificant = (i: number) => analysis.value.effects.some((e) => e.significant && e.term.factors.length === 1 && e.term.factors[0] === i)
const isInterSignificant = (a: number, b: number) => analysis.value.effects.some((e) => e.significant && e.term.factors.length === 2 && e.term.factors[0] === a && e.term.factors[1] === b)
const barValue = (e: DoeEffect) => Math.abs(hasT.value ? e.t : e.effect)

// ---- 格式 ----
const fmt = (v: number) => {
  if (!Number.isFinite(v)) return '—'
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 3, meanSpan.value, Math.abs(v) >= 100 ? 1 : 0)
}
const fmtNum = (v: number) => numberText(v, 3)
const signed = (v: number) => (v > 0 ? `+${fmt(v)}` : fmt(v))
const methodText = computed(() => {
  const a = analysis.value
  if (a.method === 'replicates') return t.value.methodReplicates(a.n, fmtNum(a.df), fmtNum(a.tCrit))
  if (a.method === 'lenth') return t.value.methodLenth(fmt(a.se), fmtNum(a.df), fmtNum(a.tCrit))
  return t.value.methodNone
})

// ---- 柏拉圖 ----
const ROW = 26
const PM = computed(() => ({ l: axisRoom(sortedEffects.value.map(termText), 11, { min: 90, beside: 12, max: Math.min(180, svgWidth.value * 0.4) }), r: 56, t: 20, b: 32 }))
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const paretoRowsHeight = (rowHeight: number) => PM.value.t + PM.value.b + Math.max(1, sortedEffects.value.length) * rowHeight
/** 圖的高度：在 ChptChartFrame 裡配合外框。柏拉圖由項目數決定，每列加高或縮一點，最多兩倍 */
const svgHeight = useFrameHeight(props, {
  natural: () => (view.value === 'pareto' ? paretoRowsHeight(ROW) : props.height),
  min: () => (view.value === 'pareto' ? paretoRowsHeight(19) : 160),
  max: () => (view.value === 'pareto' ? paretoRowsHeight(ROW * 2) : Infinity),
})
const rowH = computed(() => (view.value === 'pareto' ? (svgHeight.value - PM.value.t - PM.value.b) / Math.max(1, sortedEffects.value.length) : ROW))
const rowY = (i: number) => PM.value.t + i * rowH.value
const paretoMax = computed(() => maxOf(sortedEffects.value.map(barValue), Math.max(hasT.value ? analysis.value.tCrit * 1.15 : 0, 1e-9)))
const paretoScale = computed(() => d3.scaleLinear().domain([0, paretoMax.value]).range([PM.value.l, svgWidth.value - PM.value.r]).nice())
const px = (v: number) => paretoScale.value(v)
const paretoTicks = computed(() => paretoScale.value.ticks(5))
const paretoTickText = computed(() => ticksFormat(paretoTicks.value))
/** 數值寫在長條右邊；會被臨界線穿過時寫到線的右邊 */
function valueX(e: DoeEffect): number {
  const x = px(barValue(e)) + 4
  const line = hasT.value ? px(analysis.value.tCrit) : -Infinity
  return x - 2 < line && x + estimateTextWidth(signed(e.effect), 10) + 2 > line ? line + 4 : x
}

// ---- 主效果 ----
const MMY = { t: 26, b: 24 }
/** 左邊照最長的刻度留 */
const MM = computed(() => ({ ...MMY, r: 12, l: axisRoom([...meanTicks.value.map(meanTickText.value), props.unit], 10, { min: 52, max: svgWidth.value * 0.35 }) }))
const panelW = computed(() => (svgWidth.value - MM.value.l - MM.value.r) / Math.max(1, k.value))
/** 每個因子低、高兩個水準的名稱 */
const levelNames = computed(() => props.factors.map((_f, i) => clipNames([levelText(i, 0), levelText(i, 1)], panelW.value / 2 - 6, { size: 10 })))
/** 因子名稱：主效應圖寫在每一格上面、柏拉圖寫在代號後面 */
const panelNames = computed(() => clipNames(props.factors.map(nameOf), panelW.value - 20, { size: 11 }))
const factorNames = computed(() => clipNames(props.factors.map(nameOf), PM.value.l - 12 - estimateTextWidth('A ', 11), { size: 11 }))
const panelX = (i: number) => MM.value.l + i * panelW.value
const lowX = (i: number) => panelX(i) + panelW.value * 0.25
const highX = (i: number) => panelX(i) + panelW.value * 0.75
const meanScale = computed(() => {
  const vals = mains.value.flatMap((m) => [m.low, m.high]).concat(pairs.value.flatMap((p) => p.means.flat()), [analysis.value.mean]).filter(Number.isFinite)
  const [lo, hi] = d3.extent(vals) as [number, number]
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.1
  return d3.scaleLinear().domain([lo - pad, hi + pad]).nice()
})
const myScale = computed(() => meanScale.value.copy().range([svgHeight.value - MMY.b, MMY.t]))
const my = (v: number) => myScale.value(v)
const meanTicks = computed(() => myScale.value.ticks(5))
const meanTickText = computed(() => ticksFormat(meanTicks.value, props.valueFormat))
/** 各水準平均的範圍：很窄時數值多留幾位小數 */
const meanSpan = computed(() => {
  const [lo, hi] = meanScale.value.domain()
  return hi - lo
})

// ---- 交互作用（小圖排成格子，共用 y 範圍） ----
const iCols = computed(() => Math.max(1, Math.min(3, pairs.value.length, Math.floor(svgWidth.value / 200))))
const iW = computed(() => (svgWidth.value - (iCols.value - 1) * 10) / iCols.value)
const iH = 150
const interHeight = computed(() => Math.max(1, Math.ceil(pairs.value.length / iCols.value)) * (iH + 10))
const ipx = (pi: number) => (pi % iCols.value) * (iW.value + 10)
const ipy = (pi: number) => Math.floor(pi / iCols.value) * (iH + 10)
const iy = (pi: number, v: number) => {
  const [d0, d1] = meanScale.value.domain()
  const top = ipy(pi) + 32
  const bottom = ipy(pi) + iH - 18
  return bottom - ((v - d0) / (d1 - d0 || 1)) * (bottom - top)
}

// ---- 報讀 ----
const paretoLabel = computed(() => `${props.title || t.value.title}: ${t.value.views.pareto}. ${methodText.value}. ${significant.value.length ? t.value.significant(significant.value.map(termText).join(t.value.listSep)) : t.value.noneSignificant}`)
const mainLabel = computed(() =>
  `${t.value.views.main}: ` + mains.value.map((m, i) => t.value.mainItem(`${factorLetter(i)} ${nameOf(props.factors[i])}`, fmt(m.low), fmt(m.high))).join(t.value.listSep),
)
const interLabel = computed(() => `${t.value.views.interaction}. ${t.value.interactionHint}`)

// ---- 選取與游標 ----
const effectByKey = computed(() => new Map(analysis.value.effects.map((e) => [e.term.key, e])))
const mainKey = (i: number) => factorLetter(i)
const pairKey = (p: { a: number; b: number }) => `${factorLetter(p.a)}${factorLetter(p.b)}`
const selState = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    selState.value = v
  },
)
const selKey = computed(() => (selState.value !== null && effectByKey.value.has(selState.value) ? selState.value : null))
const selectedEffect = computed(() => (selKey.value ? effectByKey.value.get(selKey.value) ?? null : null))
/** 有選取時，其他項目變淡；選主效果時相關的交互作用（含該因子）不變淡 */
function related(key: string): boolean {
  const sel = selectedEffect.value
  const e = effectByKey.value.get(key)
  if (!sel || !e) return false
  return e.term.factors.some((f) => sel.term.factors.includes(f))
}
const dimTerm = (key: string) => selKey.value !== null && key !== selKey.value && !related(key)
/** 主效果、交互作用小圖的外框：選取的實線，相關的虛線 */
function panelMark(key: string): 'selected' | 'related' | null {
  if (selKey.value === null) return hoverKey.value === key ? 'related' : null
  if (key === selKey.value) return 'selected'
  return related(key) ? 'related' : null
}
const liveText = ref('')
function setSelected(key: string | null): void {
  selState.value = key
  emit('update:selected', key)
  const e = key ? effectByKey.value.get(key) : undefined
  liveText.value = e ? t.value.selectedTerm(termText(e)) : t.value.cleared
}
function clickTerm(key: string): void {
  const e = effectByKey.value.get(key)
  if (!e) return
  emit('term-click', e)
  setSelected(selKey.value === key ? null : key)
}

const hoverKey = ref<string | null>(null)
const hoverEffect = computed(() => (hoverKey.value ? effectByKey.value.get(hoverKey.value) ?? null : null))
const tooltipVisible = computed(() => hoverEffect.value !== null)
function meanLines(e: DoeEffect): string[] {
  const fs = e.term.factors
  if (fs.length === 1) {
    const m = mains.value[fs[0]]
    if (!m) return []
    return [t.value.levelMean(levelText(fs[0], 0), fmt(m.low)), t.value.levelMean(levelText(fs[0], 1), fmt(m.high))]
  }
  if (fs.length === 2) {
    const p = pairs.value.find((x) => x.a === fs[0] && x.b === fs[1])
    if (!p) return []
    const [la, lb] = [factorLetter(fs[0]), factorLetter(fs[1])]
    // means[bSide][aSide]
    return [0, 1].flatMap((bs) => [0, 1].map((as) => t.value.cellMean(`${la}${as ? '+' : '−'}`, `${lb}${bs ? '+' : '−'}`, fmt(p.means[bs][as]))))
  }
  return []
}
const tooltipData = computed<DoeTooltip | null>(() => (hoverEffect.value ? { effect: hoverEffect.value, means: meanLines(hoverEffect.value) } : null))
const vTip = useTooltipFit()
/** 提示框的錨點：柏拉圖是長條末端，主效果與交互作用是小圖的右上角 */
const tooltipStyle = computed(() => {
  const e = hoverEffect.value
  if (!e) return {}
  if (view.value === 'pareto') {
    const i = sortedEffects.value.indexOf(e)
    return tooltipPlacement(px(barValue(e)), rowY(i) + rowH.value / 2, svgWidth.value, svgHeight.value)
  }
  if (view.value === 'main') {
    const i = e.term.factors[0]
    return tooltipPlacement(panelX(i) + panelW.value * 0.75, MM.value.t + 20, svgWidth.value, svgHeight.value)
  }
  const pi = pairs.value.findIndex((p) => pairKey(p) === e.term.key)
  return tooltipPlacement(ipx(Math.max(0, pi)) + iW.value - 20, ipy(Math.max(0, pi)) + 30, svgWidth.value, interHeight.value)
})
function showTerm(key: string): void {
  if (hoverKey.value === key) return
  const e = effectByKey.value.get(key)
  if (!e) return
  hoverKey.value = key
  liveText.value = t.value.termItem(termText(e), signed(e.effect), e.significant ? t.value.yes : t.value.no)
  emit('term-hover', e)
}
function clearHover(): void {
  if (hoverKey.value === null) return
  hoverKey.value = null
  emit('term-hover', null)
}
// 那一項不在了（換了因子、資料清空）：放掉，不然資料回來時提示框會自己打開
watch(
  () => hoverKey.value !== null && !hoverEffect.value,
  (gone) => gone && clearHover()
)

// ---- 鍵盤：柏拉圖上下、主效果與交互作用左右，Enter 選取，Esc 分層清除 ----
const navKeys = computed(() => {
  if (view.value === 'pareto') return sortedEffects.value.map((e) => e.term.key)
  if (view.value === 'main') return mains.value.map((_, i) => mainKey(i))
  return pairs.value.map(pairKey)
})
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const keys = navKeys.value.filter((k) => effectByKey.value.has(k))
  if (!keys.length) return
  const k = event.key
  const vertical = view.value === 'pareto'
  const next = vertical ? 'ArrowDown' : 'ArrowRight'
  const prev = vertical ? 'ArrowUp' : 'ArrowLeft'
  if (k === next || k === prev || k === 'Home' || k === 'End') {
    event.preventDefault()
    const pos = hoverKey.value ? keys.indexOf(hoverKey.value) : selKey.value ? keys.indexOf(selKey.value) : -1
    let i: number
    if (k === 'Home') i = 0
    else if (k === 'End') i = keys.length - 1
    else if (pos < 0) i = k === next ? 0 : keys.length - 1
    else i = Math.min(keys.length - 1, Math.max(0, pos + (k === next ? 1 : -1)))
    showTerm(keys[i])
    return
  }
  if ((k === 'Enter' || k === ' ') && hoverKey.value) {
    event.preventDefault()
    clickTerm(hoverKey.value)
    return
  }
  if (k === 'Escape') {
    if (hoverKey.value) clearHover()
    else if (selKey.value) setSelected(null)
    else return
    event.preventDefault()
  }
}

defineExpose({
  /** 分析結果（效果、t 值、顯著性、方法） */
  analysis: () => analysis.value,
  /** 指定項目的效果（'A'、'AB'…）；沒有時為 null */
  effect: (key: string) => effectByKey.value.get(key) ?? null,
})
</script>

<style scoped>
.doe-svg {
  outline: none;
}

.doe-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.doe-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .doe-link:hover {
    text-decoration: underline;
  }
}

.doe-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
}
</style>
