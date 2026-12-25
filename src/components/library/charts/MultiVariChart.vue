<template>
  <div class="multi-vari-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="data.dominant" data-dominant>
        {{ t.dominant(nameOf(data.dominant), fmtPct(data.sources.find((s) => s.source === data.dominant)!.pct)) }}
      </span>
      <button v-if="widest" type="button" class="mv-link tabular-nums touch-target" data-widest @click="pickWidest">
        {{ t.widest(posLabel(widest), fmt(widest.cell.max - widest.cell.min)) }}
      </button>
    </div>

    <!-- 變異來源（平方和占比） -->
    <div v-if="props.showSummary && data.all.n" class="flex flex-wrap items-center gap-2 text-xs" :aria-label="t.sourcesTitle" role="list" data-sources>
      <span
        v-for="s in data.sources"
        :key="s.source"
        role="listitem"
        class="inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-0.5"
        :class="s.source === data.dominant ? 'border-accent bg-accent-subtle text-accent-on-subtle font-semibold' : 'border-stroke-light text-content-secondary'"
        :data-source="s.source"
      >
        <span class="min-w-0 break-words">{{ nameOf(s.source) }}</span>
        <span class="inline-block h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <span class="block h-full rounded-full" :style="{ width: `${s.pct}%`, background: s.source === data.dominant ? chartTheme.accent : chartTheme.textMuted }" />
        </span>
        <span class="tabular-nums">{{ fmtPct(s.pct) }}</span>
      </span>
    </div>

    <!-- 最內層圖例 -->
    <div v-if="data.innerLevels.length" class="flex flex-wrap items-center gap-2 text-xs" data-legend>
      <span class="text-content-secondary">{{ nameOf(innerFactor!) }}</span>
      <button
        v-for="(lv, k) in data.innerLevels"
        :key="lv"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 touch-target"
        :class="pinnedInner === lv ? 'border-stroke-focus bg-surface-secondary text-content-primary' : 'border-stroke-light text-content-secondary hover:bg-surface-secondary'"
        :aria-pressed="pinnedInner === lv"
        :data-inner="lv"
        @click="setPinned(pinnedInner === lv ? null : lv)"
        @mouseenter="hoverInner = lv"
        @mouseleave="hoverInner = null"
      >
        <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: innerColor(k) }" aria-hidden="true" />
        {{ lv }}
      </button>
    </div>

    <div ref="containerRef" v-scroll-region.hint class="chart-scroller relative grid grid-cols-1 overflow-x-auto" :style="{ minHeight: `${svgHeight}px` }">
      <p v-if="!positions.length" class="flex items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg
        v-else
        :width="svgWidth"
        :height="svgHeight"
        class="block max-w-none rounded outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        role="slider"
        tabindex="0"
        :aria-label="ariaLabel + (props.selectable ? t.selectHint : '')"
        :aria-valuemin="1"
        :aria-valuemax="positions.length"
        :aria-valuenow="kbPos + 1"
        :aria-valuetext="posText(kbPos)"
        @keydown="onKey"
        @focus="onFocus"
        @blur="onLeave"
        @mouseleave="onLeave"
      >
        <!-- 區塊底色與標題 -->
        <g v-for="(pn, i) in data.panels" :key="`p${i}`" aria-hidden="true">
          <rect :x="panelX(i)" :y="M.t" :width="panelWidth(i)" :height="plotBottom - M.t" :style="{ fill: i % 2 === 0 ? chartTheme.surfaceMuted : 'transparent' }" />
          <text v-if="pn.level !== null" :x="panelX(i) + panelWidth(i) / 2" :y="M.t - 8" text-anchor="middle" font-size="11" font-weight="600" :style="{ fill: chartTheme.text }">{{ panelNames[i] }}</text>
        </g>
        <!-- y 軸 -->
        <g aria-hidden="true">
          <line v-for="tk in yTicks" :key="tk" :x1="M.l" :x2="svgWidth - M.r" :y1="y(tk)" :y2="y(tk)" :style="{ stroke: chartTheme.grid }" />
        </g>
        <g aria-hidden="true">
          <text v-for="(tk, i) in axisTicks" :key="i" :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.text }}</text>
        </g>
        <!-- 規格線 -->
        <g aria-hidden="true">
          <template v-for="sp in specs" :key="sp.key">
            <line :x1="M.l" :x2="svgWidth - M.r" :y1="y(sp.v)" :y2="y(sp.v)" stroke-dasharray="5 3" :style="{ stroke: sp.color }" :data-spec="sp.key" />
            <text :x="svgWidth - M.r + 4" :y="y(sp.v)" dy="0.35em" font-size="9" :style="{ fill: sp.color }">{{ specText(sp) }}</text>
          </template>
        </g>

        <g v-for="(pn, i) in data.panels" :key="`d${i}`">
          <!-- 區塊平均 -->
          <line
            v-if="pn.level !== null"
            :x1="panelX(i) + 4"
            :x2="panelX(i) + panelWidth(i) - 4"
            :y1="y(pn.cell.mean)"
            :y2="y(pn.cell.mean)"
            stroke-dasharray="2 3"
            stroke-width="1.5"
            :style="{ stroke: chartTheme.textMuted }"
            aria-hidden="true"
            data-panel-mean
          />
          <!-- 位置平均連線 -->
          <path :d="meanPath(i)" fill="none" stroke-width="2" :style="{ stroke: chartTheme.text }" aria-hidden="true" data-mean-line />
        </g>
        <!-- 每個位置。攤成一層：v-memo 放在巢狀的 v-for 裡沒有作用 -->
        <g
          v-for="{ ps, i, j } in drawnMarks"
          :key="ps.cell.key"
          v-memo="[ps, selIndex(ps), activePos === flatIndex(i, j) && (kbFocus ? 'kb' : 'on'), marksKey]"
          :data-pos="ps.cell.path.join('/')"
          :data-selected="selIndex(ps) >= 0 || undefined"
          class="cursor-pointer"
          @mouseenter="onPos(flatIndex(i, j))"
          @click="onPosClick(ps)"
        >
          <rect
            :x="posX(i, j) - bandW / 2"
            :y="M.t"
            :width="bandW"
            :height="plotBottom - M.t"
            :style="{ fill: activePos === flatIndex(i, j) || selIndex(ps) >= 0 ? chartTheme.accent : 'transparent', opacity: selIndex(ps) >= 0 ? 0.16 : 0.08 }"
          />
          <text
            v-if="selIndex(ps) >= 0"
            :x="posX(i, j)"
            :y="M.t + 12"
            text-anchor="middle"
            font-size="10"
            font-weight="700"
            :style="{ fill: chartTheme.accent }"
            aria-hidden="true"
            data-selected-mark
          >{{ selIndex(ps) === 0 ? 'A' : 'B' }}</text>
          <rect v-if="kbFocus && activePos === flatIndex(i, j)" :x="posX(i, j) - bandW / 2 + 1" :y="M.t + 1" :width="bandW - 2" :height="plotBottom - M.t - 2" rx="3" fill="none" stroke-width="2" :style="{ stroke: chartTheme.accent }" />
          <!-- 個別量測值 -->
          <template v-if="props.showPoints">
            <circle
              v-for="(pt, k) in pointsOf(ps)"
              :key="k"
              :cx="pt.x"
              :cy="y(pt.v)"
              r="2"
              :style="{ fill: pt.color, opacity: dimInner(pt.inner) ? 0.08 : 0.35 }"
            />
          </template>
          <!-- 最內層平均：連成一條線 -->
          <template v-if="ps.inner.length">
            <path :d="innerPath(i, j, ps)" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.axis }" />
            <circle
              v-for="c in ps.inner"
              :key="c.key"
              :cx="innerX(i, j, c.path[c.path.length - 1])"
              :cy="y(c.mean)"
              :r="4"
              :style="{ fill: innerColor(innerIdx(c.path[c.path.length - 1])), stroke: chartTheme.surface, opacity: dimInner(c.path[c.path.length - 1]) ? 0.2 : 1 }"
              stroke-width="1.5"
              :data-inner-mean="c.path.join('/')"
            />
          </template>
          <!-- 位置平均 -->
          <rect :x="posX(i, j) - 4.5" :y="y(ps.cell.mean) - 4.5" width="9" height="9" :transform="`rotate(45 ${posX(i, j)} ${y(ps.cell.mean)})`" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" data-pos-mean />
          <text :x="posX(i, j)" :y="plotBottom + 14" text-anchor="middle" font-size="10" :style="{ fill: activePos === flatIndex(i, j) ? chartTheme.text : chartTheme.textMuted, fontWeight: activePos === flatIndex(i, j) ? 600 : 400 }" aria-hidden="true">{{ posNames[flatIndex(i, j)] }}</text>
        </g>
        <text :x="M.l + (svgWidth - M.l - M.r) / 2" :y="svgHeight - 4" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" aria-hidden="true">{{ nameOf(posFactor!) }}</text>
      </svg>
      <ChartAxisPin v-if="view[0] > 1" :ticks="axisTicks" :to="M.l" :content-width="svgWidth" :height="svgHeight" />

      <div
        v-if="tip"
        v-tip
        class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
        :style="tip.style"
        data-export-ignore
        data-tip
        role="tooltip"
        data-tooltip
      >
        <div v-for="(line, k) in tip.lines" :key="k" :class="k === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
      </div>
    </div>

    <!-- 選取比較 -->
    <div
      v-if="selPositions.length"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-stroke-light px-3 py-2 text-xs text-content-secondary pointer-coarse:gap-y-2"
      data-compare
    >
      <template v-if="comparison">
        <span class="font-medium text-content-primary" data-compare-title>{{ t.compareTitle(posLabel(selPositions[0]), posLabel(selPositions[1])) }}</span>
        <span class="tabular-nums" data-compare-mean>{{ t.meanDiff(fmtSigned(comparison.meanDiff)) }}</span>
        <span class="tabular-nums" data-compare-range>{{ t.rangeShift(fmt(comparison.rangeA), fmt(comparison.rangeB)) }}</span>
        <span
          v-for="r in comparison.inner"
          :key="r.level"
          class="inline-flex items-center gap-1 tabular-nums"
          :data-compare-inner="r.level"
        >
          <span class="inline-block h-2 w-2 rounded-full" :style="{ background: innerColor(innerIdx(r.level)) }" aria-hidden="true" />
          {{ t.innerDiff(r.level, r.diff === null ? '—' : fmtSigned(r.diff)) }}
        </span>
      </template>
      <span v-else data-export-ignore data-compare-hint>{{ t.pickAnother(posLabel(selPositions[0])) }}</span>
      <button type="button" class="mv-link touch-target" data-export-ignore data-clear-selection @click="clearSelection">{{ t.clear }}</button>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}{{ tableNote }}</caption>
        <thead>
          <tr>
            <th v-for="f in data.factors" :key="f" scope="col">{{ nameOf(f) }}</th>
            <th scope="col">n</th>
            <th scope="col">{{ t.mean }}</th>
            <th scope="col">{{ t.range }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in tableRows" :key="c.key">
            <td v-for="(p, k) in c.path" :key="k">{{ p }}</td>
            <td>{{ c.n }}</td>
            <td>{{ fmt(c.mean) }}</td>
            <td>{{ fmt(c.max - c.min) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartAxisPin from './ChartAxisPin.vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useChartScroll } from './composables/useChartScroll'
import { useDrawnRange } from './composables/useDrawnRange'
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useHoverKey, usePresent } from './composables/usePresent'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  buildMultiVari,
  compareMultiVariPositions,
  multiVariPositionId,
  multiVariPositions,
  widestMultiVariPosition,
  type MVCell,
  type MVPosition,
} from './utils/multiVari'
import { axisRoom } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { clipNames } from '../shared/textClip'
import { isShortcut } from '../shared/typing'

/**
 * MultiVariChart —— 多變異圖
 *
 * 把變異拆成兩到三層因子來看：例如「日期 → 機台 → 模穴」。最外層是並排的區塊、中間層是 x 位置、
 * 最內層在同一位置錯開並連成一條線；菱形是位置平均、虛線是區塊平均。
 * 一眼看出變異主要來自位置內（模穴之間）、位置間（機台之間）還是時間（日期之間），上方並列出各來源的平方和占比。
 */

export interface MultiVariChartProps {
  data: Record<string, unknown>[]
  /** 量測值欄位 */
  value?: string
  /** 因子欄位，由外到內（1～3 個） */
  factors: string[]
  /** 因子的顯示名稱 */
  factorLabels?: Record<string, string>
  levelOrder?: 'appearance' | 'natural'
  /** 畫出個別量測值 */
  showPoints?: boolean
  /** 顯示變異來源占比 */
  showSummary?: boolean
  lsl?: number | null
  usl?: number | null
  target?: number | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((v: number) => string) | null
  emptyText?: string
  /** 選取的位置（v-model:selected；水準以 / 串接，最多兩個，保留最後選的兩個） */
  selected?: string[] | null
  /** 點位置或按 Enter 可選取比較 */
  selectable?: boolean
  /** 標示的最內層水準（v-model:innerLevel） */
  innerLevel?: string | null
  /** 顯示「全距最大」的位置捷徑 */
  showWidest?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.multiVari)
const props = withDefaults(defineProps<MultiVariChartProps>(), {
  value: 'value',
  factorLabels: () => ({}),
  levelOrder: 'appearance',
  showPoints: true,
  showSummary: true,
  lsl: null,
  usl: null,
  target: null,
  width: 760,
  height: 320,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  emptyText: undefined,
  selected: null,
  selectable: true,
  innerLevel: null,
  showWidest: true,
})

const emit = defineEmits<{
  (e: 'chart-resize', size: { width: number; height: number }): void
  (e: 'position-click', position: MVPosition): void
  (e: 'update:selected', ids: string[]): void
  (e: 'update:innerLevel', level: string | null): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, {
  clear: () => {
    onLeave()
    hoverInner.value = null
  },
  marks: '[data-pos]',
})
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 180 })

// ---- 資料 ----
const data = computed(() => buildMultiVari(props.data, { value: props.value, factors: props.factors, levelOrder: props.levelOrder }))
const positions = computed(() => multiVariPositions(data.value))
const L = computed(() => data.value.factors.length)
const innerFactor = computed(() => (L.value >= 2 ? data.value.factors[L.value - 1] : null))
const posFactor = computed(() => (L.value === 1 ? data.value.factors[0] : data.value.factors[L.value - 2]))
const leafCells = computed<MVCell[]>(() => (L.value >= 2 ? positions.value.flatMap((p) => p.inner) : positions.value.map((p) => p.cell)))
const nameOf = (f: string) => (f === 'within' ? t.value.within : (props.factorLabels[f] ?? f))
const innerIdx = (lv: string) => data.value.innerLevels.indexOf(lv)
const innerColor = (k: number) => (k < 8 ? chartPalette.categorical[k] : chartPalette.other)

// ---- 版面 ----
// 有規格線時右側留空間放標籤（不壓到資料點）；上方留給區塊名稱與單位
const MY = computed(() => ({ t: props.unit || (data.value.panels.length && data.value.panels[0].level !== null) ? 24 : 12, b: 34 }))
/** 左邊照最長的刻度、右邊照最長的規格留 */
const M = computed(() => ({
  ...MY.value,
  l: axisRoom([...yTicks.value.map(yTickText.value), props.unit], 10, { min: 52, max: effectiveWidth.value * 0.35 }),
  r: specs.value.length ? axisRoom(specs.value.map(specText), 9, { min: 60, beside: 8, max: effectiveWidth.value * 0.35 }) : 12,
}))
const plotBottom = computed(() => svgHeight.value - MY.value.b)
const PANEL_GAP = 8
const minBand = computed(() => Math.max(28, data.value.innerLevels.length * 10 + 12))
const nPos = computed(() => positions.value.length || 1)
const svgWidth = computed(() => {
  const need = M.value.l + M.value.r + nPos.value * minBand.value + PANEL_GAP * Math.max(0, data.value.panels.length - 1)
  return Math.max(effectiveWidth.value, need)
})
const innerW = computed(() => svgWidth.value - M.value.l - M.value.r - PANEL_GAP * Math.max(0, data.value.panels.length - 1))
/** 每個位置一樣寬；區塊寬度依位置數 */
const bandW = computed(() => innerW.value / nPos.value)
const panelStart = computed(() => {
  const out: number[] = []
  let x = M.value.l
  for (const p of data.value.panels) {
    out.push(x)
    x += p.positions.length * bandW.value + PANEL_GAP
  }
  return out
})
const panelX = (i: number) => panelStart.value[i]
const panelWidth = (i: number) => bandW.value * data.value.panels[i].positions.length
const posX = (i: number, j: number) => panelX(i) + (j + 0.5) * bandW.value
const panelNames = computed(() => clipNames(data.value.panels.map((p) => p.level ?? ''), data.value.panels.map((_p, i) => panelWidth(i) - 4), { size: 11 }))
const posNames = computed(() => clipNames(positions.value.map((p) => p.level), bandW.value - 4, { size: 10 }))
const spread = computed(() => Math.min(bandW.value * 0.62, Math.max(0, data.value.innerLevels.length - 1) * 14))
function innerX(i: number, j: number, lv: string): number {
  const m = data.value.innerLevels.length
  if (m <= 1) return posX(i, j)
  return posX(i, j) - spread.value / 2 + (spread.value * innerIdx(lv)) / (m - 1)
}
/** 每個位置在第幾個區塊、是裡面的第幾個 */
const spots = computed(() => new Map(data.value.panels.flatMap((pn, i) => pn.positions.map((ps, j) => [ps, [i, j]] as [MVPosition, [number, number]]))))
const panelFirst = computed(() => d3.cumsum(data.value.panels, (p) => p.positions.length))
const flatIndex = (i: number, j: number) => (i ? panelFirst.value[i - 1] : 0) + j

const specs = computed(() => {
  const out: { key: string; v: number; label: string; color: string }[] = []
  if (props.usl !== null && Number.isFinite(props.usl)) out.push({ key: 'usl', v: props.usl, label: t.value.usl, color: chartTheme.danger })
  if (props.target !== null && Number.isFinite(props.target)) out.push({ key: 'target', v: props.target, label: t.value.target, color: chartTheme.accent })
  if (props.lsl !== null && Number.isFinite(props.lsl)) out.push({ key: 'lsl', v: props.lsl, label: t.value.lsl, color: chartTheme.danger })
  return out
})
const yScale = computed(() => {
  const vals = props.showPoints ? positions.value.flatMap((p) => p.cell.values) : leafCells.value.map((c) => c.mean)
  const all = [...vals, ...specs.value.map((s) => s.v)]
  let lo = d3.min(all) ?? 0
  let hi = d3.max(all) ?? 1
  if (lo === hi) {
    lo -= Math.abs(lo) * 0.05 || 1
    hi += Math.abs(hi) * 0.05 || 1
  }
  const pad = (hi - lo) * 0.06
  return d3.scaleLinear().domain([lo - pad, hi + pad]).nice(5).range([plotBottom.value, MY.value.t + 4])
})
const y = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))

function meanPath(i: number): string {
  const pn = data.value.panels[i]
  return d3.line()(pn.positions.map((p, j) => [posX(i, j), y(p.cell.mean)])) ?? ''
}
function innerPath(i: number, j: number, ps: MVPosition): string {
  return d3.line()(ps.inner.map((c) => [innerX(i, j, c.path[c.path.length - 1]), y(c.mean)])) ?? ''
}
function pointsOf(ps: MVPosition) {
  const [i, j] = spots.value.get(ps)!
  if (!ps.inner.length) return ps.cell.values.map((v) => ({ v, x: posX(i, j), color: chartTheme.textMuted, inner: null as string | null }))
  return ps.inner.flatMap((c) => {
    const lv = c.path[c.path.length - 1]
    return c.values.map((v) => ({ v, x: innerX(i, j, lv), color: innerColor(innerIdx(lv)), inner: lv as string | null }))
  })
}

// ---- 文字 ----
const fmt = (v: number) => {
  const [lo, hi] = yScale.value.domain()
  return props.valueFormat ? props.valueFormat(v) : numberText(v, 4, hi - lo)
}
const yTickText = computed(() => ticksFormat(yTicks.value, props.valueFormat))
const specText = (sp: { label: string; v: number }) => `${sp.label} ${fmt(sp.v)}`
/** 左邊的刻度：原圖與捲動時固定在左邊的那一份共用（單位寫在上面，y 是文字的中間） */
const axisTicks = computed(() => [...yTicks.value.map((v) => ({ y: y(v), text: yTickText.value(v) })), ...(props.unit ? [{ y: M.value.t - 11.5, text: props.unit }] : [])])
const fmtPct = (v: number) => `${d3.format('.1f')(v)}%`
const fmtSigned = (v: number) => (v > 0 ? `+${fmt(v)}` : fmt(v))
const posLabel = (p: MVPosition) => p.cell.path.join(' / ')
const ariaLabel = computed(() => {
  const d = data.value.dominant
  return t.value.ariaLabel(props.title || t.value.title, positions.value.length, d ? nameOf(d) : '')
})
function posLines(idx: number): string[] {
  const p = positions.value[idx]
  if (!p) return []
  const s = t.value
  const lines = [p.cell.path.join(' / '), s.stats(p.cell.n, fmt(p.cell.mean), fmt(p.cell.max - p.cell.min))]
  for (const c of p.inner) lines.push(s.innerLine(c.path[c.path.length - 1], fmt(c.mean), c.n))
  return lines
}
const posText = (idx: number) => posLines(idx).join(t.value.sep)

// ---- 左右捲動 ----
/** 第 idx 個位置的中心 */
const flatX = (idx: number) => posX(...spots.value.get(positions.value[idx])!)
const { view, reveal, jumpTo, startFrom } = useChartScroll(containerRef, {
  width: () => svgWidth.value,
  pinned: () => M.value.l,
  initial: () => (selPositions.value.length ? flatX(positions.value.indexOf(selPositions.value[0])) : null),
  columns: { items: () => positions.value, id: (p) => p.cell.key, mark: () => null, x: flatX },
})
const drawn = useDrawnRange({ view, width: () => svgWidth.value, frame: () => effectiveWidth.value, count: () => positions.value.length, x: flatX })
/** 每個區塊裡要畫哪幾個位置：很寬的圖只畫看得到的那一段 */
const drawnMarks = computed(() =>
  data.value.panels.flatMap((pn, i) => pn.positions.map((ps, j) => ({ ps, i, j })).filter(({ j }) => flatIndex(i, j) >= drawn.value[0] && flatIndex(i, j) < drawn.value[1])),
)

// ---- 互動 ----
const hoverInner = useHoverKey(() => data.value.innerLevels)
const pinnedInner = ref<string | null>(props.innerLevel)
watch(
  () => props.innerLevel,
  (v) => (pinnedInner.value = v),
)
function setPinned(lv: string | null): void {
  pinnedInner.value = lv
  emit('update:innerLevel', lv)
}
const shownInner = usePresent(pinnedInner, () => data.value.innerLevels)
const activeInner = computed(() => hoverInner.value ?? shownInner.value)
const dimInner = (lv: string | null) => activeInner.value !== null && lv !== null && lv !== activeInner.value

/** ✅ 滑過時只重畫換了樣子的位置；這些變了才全部重畫（v-memo 比的是同不同一個） */
const marksKey = computed(() => ({ y: yScale.value, at: panelStart.value, inner: activeInner.value, points: props.showPoints, names: posNames.value }))

// ---- 選取比較 ----
const selLocal = ref<string[]>(props.selected ? [...props.selected] : [])
watch(
  () => props.selected,
  (v) => {
    const next = v ? v.slice(-2) : []
    // 外面改了選取：捲到新選的那一個。自己點的已經在裡面了，不動
    const added = next.find((id) => !selLocal.value.includes(id) && posById.value.has(id))
    selLocal.value = next
    if (added) jumpTo(flatX(positions.value.indexOf(posById.value.get(added)!)))
  },
)
function setSelected(ids: string[]): void {
  const next = ids.slice(-2)
  selLocal.value = next
  emit('update:selected', next)
}
const posById = computed(() => new Map(positions.value.map((p) => [multiVariPositionId(p), p])))
const selPositions = computed(() => selLocal.value.map((id) => posById.value.get(id)).filter((p): p is MVPosition => !!p))
const selIndex = (p: MVPosition) => selPositions.value.indexOf(p)
const comparison = computed(() => (selPositions.value.length === 2 ? compareMultiVariPositions(selPositions.value[0], selPositions.value[1]) : null))
function toggleSelect(p: MVPosition): void {
  if (!props.selectable) return
  const id = multiVariPositionId(p)
  const had = selLocal.value.includes(id)
  setSelected(had ? selLocal.value.filter((x) => x !== id) : [...selLocal.value, id])
  announcement.value = had ? t.value.cleared : t.value.selectedText(posLabel(p))
}
function clearSelection(): void {
  setSelected([])
  announcement.value = t.value.cleared
}
function onPosClick(p: MVPosition): void {
  // 之後按方向鍵從點的位置開始
  kbPos.value = positions.value.indexOf(p)
  emit('position-click', p)
  toggleSelect(p)
}
const widest = computed(() => (props.showWidest && positions.value.length > 1 ? widestMultiVariPosition(positions.value) : null))
function pickWidest(): void {
  const p = widest.value
  if (!p) return
  kbPos.value = positions.value.indexOf(p)
  const id = multiVariPositionId(p)
  if (props.selectable && !selLocal.value.includes(id)) setSelected([...selLocal.value, id])
  jumpTo(flatX(kbPos.value))
  announcement.value = posText(kbPos.value)
}

watch(data, (d) => {
  // 🔧 重新載入時先清空的那一下不算
  if (!positions.value.length) return
  if (pinnedInner.value && !d.innerLevels.includes(pinnedInner.value)) setPinned(null)
  const kept = selLocal.value.filter((id) => posById.value.has(id))
  if (kept.length !== selLocal.value.length) setSelected(kept)
})
const posKeys = computed(() => positions.value.map((p) => p.cell.key))
const activePos = useItemCursor(() => posKeys.value)
const kbFocus = ref(false)
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => leafCells.value)
useKeepFocus()
const tip = computed(() => {
  const idx = activePos.value
  if (idx === null || !positions.value[idx]) return null
  const p = positions.value[idx]
  return { lines: posLines(idx), style: tooltipPlacement(flatX(idx), y(p.cell.max), svgWidth.value, svgHeight.value) }
})
function onPos(idx: number): void {
  activePos.value = idx
}
function onLeave(): void {
  activePos.value = null
  kbFocus.value = false
}

// ---- 鍵盤 ----
const kbAt = useItemCursor(() => posKeys.value)
const kbPos = computed({
  get: () => kbAt.value ?? 0,
  set: (idx) => {
    kbAt.value = idx
  },
})
const announcement = ref('')
function selectPos(idx: number): void {
  kbPos.value = Math.max(0, Math.min(positions.value.length - 1, idx))
  activePos.value = kbPos.value
  const at = flatX(kbPos.value)
  // 最後一個連右邊的規格數值一起看
  reveal(at - bandW.value / 2, kbPos.value === positions.value.length - 1 ? svgWidth.value : at + bandW.value / 2)
  announcement.value = posText(kbPos.value)
}
function onFocus(e: FocusEvent): void {
  kbFocus.value = isKeyboardFocus(e)
  // 🔧 用滑鼠、手指點的：提示框已經在點的位置，不要跳到鍵盤停的那一個；點空白處也不要冒出來
  if (kbFocus.value && activePos.value === null) selectPos(startFrom(Math.min(kbPos.value, positions.value.length - 1), positions.value.length, flatX))
}
function onKey(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const n = positions.value.length
  const map: Record<string, number> = { ArrowRight: kbPos.value + 1, ArrowLeft: kbPos.value - 1, Home: 0, End: n - 1 }
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    onPosClick(positions.value[kbPos.value])
    return
  }
  if (e.key === 'Escape') {
    // 分層：先收 tooltip，再清除選取，最後取消標示的水準
    if (activePos.value !== null) activePos.value = null
    else if (selLocal.value.length) clearSelection()
    else if (pinnedInner.value !== null) setPinned(null)
    else return
    e.preventDefault()
    return
  }
  if (!(e.key in map)) return
  e.preventDefault()
  kbFocus.value = true
  selectPos(map[e.key])
}

defineExpose({
  /** 分組結果與各來源的平方和占比 */
  result: () => data.value,
  /** 用程式設定選取的位置（最多兩個，略過不存在的位置） */
  select: (ids: string[]) => setSelected(ids.filter((id) => posById.value.has(id))),
  /** 目前選取的位置（依選取順序） */
  selection: () => selPositions.value,
  /** 選兩個位置時的比較（b 為後選） */
  comparison: () => comparison.value,
  /** 標示某個最內層水準（null 取消） */
  pinInner: (level: string | null) => setPinned(level !== null && data.value.innerLevels.includes(level) ? level : null),
})
</script>

<style scoped>
.mv-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .mv-link:hover {
    text-decoration: underline;
  }
}
.mv-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
