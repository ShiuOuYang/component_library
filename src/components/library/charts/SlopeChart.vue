<template>
  <div ref="containerRef" class="slope-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <div v-if="items.length" class="flex flex-wrap items-center gap-1 pointer-coarse:gap-y-2" role="group" :aria-label="t.legend" data-legend>
        <button
          v-for="d in legendDirs"
          :key="d.key"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :class="d.hidden ? 'text-content-tertiary line-through' : 'text-content-primary'"
          :aria-pressed="!d.hidden"
          :title="t.toggle(d.label)"
          :data-dir="d.key"
          @click="toggleDir(d.key)"
        >
          <span class="inline-block h-0.5 w-3 rounded-full" :style="{ background: d.color, opacity: d.hidden ? 0.3 : 1 }" aria-hidden="true"></span>
          <span aria-hidden="true">{{ d.icon }}</span>{{ d.label }} {{ d.count }}
        </button>
      </div>
    </div>

    <p v-if="!items.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="sl-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 兩條直軸與欄名 -->
        <g aria-hidden="true">
          <line :x1="xL" :x2="xL" :y1="M.t - 4" :y2="svgHeight - M.b" :style="{ stroke: chartTheme.axis }" />
          <line :x1="xR" :x2="xR" :y1="M.t - 4" :y2="svgHeight - M.b" :style="{ stroke: chartTheme.axis }" />
          <text :x="xL" :y="14" text-anchor="middle" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-heading="from">{{ fromText }}</text>
          <text :x="xR" :y="14" text-anchor="middle" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-heading="to">{{ toText }}</text>
        </g>

        <!-- 線 -->
        <g>
          <g
            v-for="v in views"
            :key="keys[v.item.index]"
            class="cursor-pointer"
            :style="{ opacity: v.opacity }"
            :data-item="v.item.name"
            :data-direction="v.item.direction"
            :data-tone="v.item.tone"
            :data-selected="v.selected ? '' : undefined"
            @mouseenter="show(v.item.index)"
            @click="toggleSelect(v.item.index)"
          >
            <line :x1="xL" :y1="v.y0" :x2="xR" :y2="v.y1" :stroke-width="v.strong ? 3 : 1.75" stroke-linecap="round" :style="{ stroke: v.color }" data-line />
            <circle :cx="xL" :cy="v.y0" :r="v.strong ? 4.5 : 3.5" :style="{ fill: v.color, stroke: chartTheme.surface }" stroke-width="1" />
            <circle :cx="xR" :cy="v.y1" :r="v.strong ? 4.5 : 3.5" :style="{ fill: v.color, stroke: chartTheme.surface }" stroke-width="1" />
            <!-- 標籤被推開時畫一小段引線 -->
            <path v-if="Math.abs(v.ly0 - v.y0) > 3" :d="`M${xL - 5},${v.y0}L${xL - 11},${v.ly0}`" fill="none" :style="{ stroke: chartTheme.grid }" aria-hidden="true" />
            <path v-if="Math.abs(v.ly1 - v.y1) > 3" :d="`M${xR + 5},${v.y1}L${xR + 11},${v.ly1}`" fill="none" :style="{ stroke: chartTheme.grid }" aria-hidden="true" />
            <text
              :x="xL - 13"
              :y="v.ly0"
              dy="0.35em"
              text-anchor="end"
              font-size="11"
              :font-weight="v.strong ? 600 : 400"
              :style="{ fill: chartTheme.text }"
              data-label-from
            >{{ v.leftText }}</text>
            <text
              :x="xR + 13"
              :y="v.ly1"
              dy="0.35em"
              text-anchor="start"
              font-size="11"
              :font-weight="v.strong ? 600 : 400"
              :style="{ fill: chartTheme.text }"
              data-label-to
            >{{ v.rightText }}<tspan v-if="v.deltaText" :style="{ fill: v.deltaColor }" data-delta>{{ ` ${v.deltaText}` }}</tspan></text>
            <!-- 加寬的感應區，細線也好滑到 -->
            <line :x1="xL" :y1="v.y0" :x2="xR" :y2="v.y1" stroke="transparent" stroke-width="12" data-hit />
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
          <div class="font-medium text-content-primary">{{ tooltipData.name }}</div>
          <div class="tabular-nums text-content-secondary">
            {{ fromText }} {{ withUnit(fmt(tooltipData.from)) }} → {{ toText }} {{ withUnit(fmt(tooltipData.to)) }}
          </div>
          <div class="tabular-nums font-medium" :style="{ color: toneColor(tooltipData) }">
            <span aria-hidden="true">{{ dirIcon(tooltipData.direction) }} </span>{{ changeText(tooltipData) }}<template v-if="tooltipData.tone !== 'neutral'">{{ t.separator }}{{ toneText(tooltipData) }}</template>
          </div>
        </div>
      </slot>
    </div>
    <p v-if="selectedSet.size" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <span v-if="selectedSet.size" class="inline-flex items-center gap-1" data-selected-text>
        {{ t.selected(selectedSet.size) }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          data-export-ignore data-clear-selection
          @click="setSelected([])"
        >{{ t.clear }}</button>
      </span>
      <span v-if="selStats && selStats.count > 1" class="tabular-nums" data-selection-stats>
        {{ t.selectionMean(withUnit(fmt(selStats.fromMean)), withUnit(fmt(selStats.toMean)), statsChange) }}
      </span>
    </p>

    <div v-if="props.showMovers && items.length" class="flex flex-col gap-1 text-xs" data-movers>
      <span v-if="!movers.gains.length && !movers.losses.length" class="text-content-tertiary" data-no-movers>{{ t.noMovers }}</span>
      <template v-for="g in moverGroups" :key="g.key">
        <div v-if="g.items.length" class="flex flex-wrap items-center gap-1.5 pointer-coarse:gap-y-2" role="group" :aria-label="g.label" :data-mover-group="g.key">
          <span class="w-20 shrink-0 text-content-secondary">{{ g.label }}</span>
          <button
            v-for="it in g.items"
            :key="keys[it.index]"
            type="button"
            class="flex items-center gap-1 rounded-full border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary hover:bg-surface-secondary aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
            :aria-pressed="selectedSet.has(it.name)"
            :aria-label="t.moverAria(it.name, changeText(it))"
            :data-mover="it.name"
            @click="toggleSelect(it.index)"
          >
            <span class="font-medium text-content-primary">{{ it.name }}</span>
            <span :style="{ color: toneColor(it) }" aria-hidden="true">{{ dirIcon(it.direction) }} {{ withUnit(signed(it.delta)) }}</span>
          </button>
        </div>
      </template>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th scope="col">{{ fromText }}</th>
            <th scope="col">{{ toText }}</th>
            <th scope="col">{{ t.change }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="it in items" :key="keys[it.index]">
            <th scope="row">{{ it.name }}</th>
            <td>{{ withUnit(fmt(it.from)) }}</td>
            <td>{{ withUnit(fmt(it.to)) }}</td>
            <td>{{ changeText(it) }}<template v-if="it.tone !== 'neutral'">{{ t.separator }}{{ toneText(it) }}</template></td>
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
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { slopeDomain, slopeItems, slopeMovers, slopeSelectionStats, slopeSummary, spreadLabels, type SlopeDatum, type SlopeDirection, type SlopeItem } from './utils/slope'
import { numberText } from './utils/numberText'
import { uniqueKeys } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { clipNames } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * SlopeChart —— 斜率圖
 *
 * 每個項目在「前期」「本期」兩條直軸上各一點，連成一條線：一眼看出誰進步、誰退步、排名怎麼換。
 * 適合比較兩個時間點（上月 vs 本月良率、改善前 vs 改善後 Cycle Time、去年 vs 今年各廠能耗）。
 *
 * - higherIsBetter 決定好壞顏色（改善 / 惡化），null 時只看方向；變化在 flatThreshold 以內算持平
 * - 兩側標籤擠在一起時自動上下推開，並畫引線指回原本的點
 * - 上方圖例可隱藏「上升 / 下降 / 持平」其中幾類，剩下的標籤會重新排開
 * - 滑過線看 tooltip（前後值、變化量、變化比例），點擊選取（可複選，v-model:selected）
 * - 鍵盤：Tab 進入後 ↑ ↓ 依本期位置逐項移動、Home / End、Enter 選取、Esc 先關閉 tooltip 再清除選取；附隱藏的資料表給螢幕閱讀器
 * - 隱藏的方向可 v-model:hiddenDirections；showMovers 列出改善 / 惡化最多的項目；選取兩項以上時顯示前後平均
 */

export interface SlopeChartProps {
  data: SlopeDatum[]
  /** 左側欄名；不給時用「前期」 */
  fromLabel?: string
  /** 右側欄名；不給時用「本期」 */
  toLabel?: string
  /** true：上升是改善；false：下降是改善（不良率、工時）；null：不分好壞 */
  higherIsBetter?: boolean | null
  /** 變化量的絕對值小於等於這個值時算持平 */
  flatThreshold?: number
  /** 右側標籤後面附上變化：pct 比例、abs 變化量、none 不附（寬度小於 480px 時不附，tooltip 裡有） */
  deltaLabel?: 'pct' | 'abs' | 'none'
  /** 數值範圍；不給時依資料 */
  domain?: [number, number] | null
  /** 標籤之間最小的垂直距離（px） */
  labelGap?: number
  /** 選取的項目名稱（可 v-model:selected） */
  selected?: string[]
  /** 隱藏的變化方向（可 v-model:hiddenDirections） */
  hiddenDirections?: SlopeDirection[]
  /** 圖下方列出改善 / 惡化（不分好壞時為上升 / 下降）最多的項目 */
  showMovers?: boolean
  /** 每一組列出幾項 */
  moverCount?: number
  width?: number
  /** 高度；0 = 依項目數自動 */
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.slope)

const props = withDefaults(defineProps<SlopeChartProps>(), {
  fromLabel: '',
  toLabel: '',
  higherIsBetter: true,
  flatThreshold: 0,
  deltaLabel: 'none',
  domain: null,
  labelGap: 16,
  selected: () => [],
  hiddenDirections: () => [],
  showMovers: false,
  moverCount: 3,
  width: 560,
  height: 0,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'item-click', item: SlopeItem): void
  (e: 'item-hover', item: SlopeItem | null): void
  (e: 'update:selected', names: string[]): void
  (e: 'update:hiddenDirections', directions: SlopeDirection[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string[]>(() => props.selected, (v) => emit('update:selected', v), 'selected')

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-item]' })

// === 資料 ===
const items = computed(() => slopeItems(props.data, { higherIsBetter: props.higherIsBetter, flatThreshold: props.flatThreshold }))
const summary = computed(() => slopeSummary(items.value))
const hiddenDirs = ref(new Set<SlopeDirection>(props.hiddenDirections))
watch(
  () => props.hiddenDirections,
  (v) => (hiddenDirs.value = new Set(v ?? [])),
)
const shown = computed(() => items.value.filter((it) => !hiddenDirs.value.has(it.direction)))
const fromText = computed(() => props.fromLabel || t.value.from)
const toText = computed(() => props.toLabel || t.value.to)

// === 文字 ===
/** 全部數值的範圍：很窄時多留幾位小數 */
const valueSpan = computed(() => {
  const [lo, hi] = d3.extent(items.value.flatMap((it) => [it.from, it.to]))
  return lo === undefined ? 0 : hi - lo
})
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, valueSpan.value))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctFormat = d3.format('+.1%')
const signed = (v: number) => (v > 0 ? `+${fmt(v)}` : fmt(v))
const dirIcon = (d: SlopeDirection) => (d === 'up' ? '▲' : d === 'down' ? '▼' : '■')
const dirText = (d: SlopeDirection) => t.value[d]
function changeText(it: SlopeItem): string {
  if (it.direction === 'flat' && it.delta === 0) return t.value.flat
  const abs = withUnit(signed(it.delta))
  return it.pct === null ? abs : t.value.withPct(abs, pctFormat(it.pct))
}
const toneText = (it: SlopeItem) => (it.tone === 'better' ? t.value.better : it.tone === 'worse' ? t.value.worse : dirText(it.direction))
function deltaShort(it: SlopeItem): string {
  if (props.deltaLabel === 'none') return ''
  if (props.deltaLabel === 'pct') return it.pct === null ? '' : pctFormat(it.pct)
  return signed(it.delta)
}

// === 顏色 ===
function lineColor(it: SlopeItem): string {
  if (it.direction === 'flat') return chartPalette.deemphasis
  if (it.tone === 'better') return chartPalette.good
  if (it.tone === 'worse') return chartPalette.critical
  return it.color ?? chartPalette.categorical[it.index % chartPalette.categorical.length]
}
function toneColor(it: SlopeItem): string {
  if (it.tone === 'better') return chartTheme.success
  if (it.tone === 'worse') return chartTheme.danger
  return chartTheme.textMuted
}
function dirColor(d: SlopeDirection): string {
  if (d === 'flat' || props.higherIsBetter === null) return chartPalette.deemphasis
  return (d === 'up') === props.higherIsBetter ? chartPalette.good : chartPalette.critical
}
const legendDirs = computed(() =>
  (['up', 'down', 'flat'] as SlopeDirection[])
    .filter((d) => summary.value[d] > 0)
    .map((d) => ({
      key: d,
      label: props.higherIsBetter === null || d === 'flat' ? dirText(d) : `${dirText(d)}${t.value.paren((d === 'up') === props.higherIsBetter ? t.value.better : t.value.worse)}`,
      icon: dirIcon(d),
      count: summary.value[d],
      color: dirColor(d),
      hidden: hiddenDirs.value.has(d),
    })),
)
function toggleDir(d: SlopeDirection): void {
  const next = new Set(hiddenDirs.value)
  if (next.has(d)) next.delete(d)
  else next.add(d)
  hiddenDirs.value = next
  clearHover()
  emit('update:hiddenDirections', (['up', 'down', 'flat'] as SlopeDirection[]).filter((x) => next.has(x)))
}

// === 變化最大與選取平均 ===
const movers = computed(() => slopeMovers(shown.value, props.moverCount))
const moverGroups = computed(() => {
  const neutral = props.higherIsBetter === null
  return [
    { key: 'gains', label: neutral ? t.value.upMost : t.value.gainers, items: movers.value.gains },
    { key: 'losses', label: neutral ? t.value.downMost : t.value.decliners, items: movers.value.losses },
  ]
})
const selStats = computed(() => slopeSelectionStats(items.value, picked.value))
const statsChange = computed(() => {
  const s = selStats.value
  if (!s) return ''
  const abs = withUnit(signed(s.delta))
  return s.pct === null ? abs : t.value.withPct(abs, pctFormat(s.pct))
})

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const narrow = computed(() => svgWidth.value < 480)
const maxLabelW = computed(() => Math.floor(svgWidth.value * (narrow.value ? 0.34 : 0.3)))
const longestName = computed(() => d3.max(items.value, (it) => estimateTextWidth(it.name, 11)) ?? 0)
const longestValue = computed(() => d3.max(items.value, (it) => Math.max(estimateTextWidth(fmt(it.from), 11), estimateTextWidth(fmt(it.to), 11))) ?? 0)
/** 窄版不附變化（tooltip 裡有） */
const showDelta = computed(() => !narrow.value && props.deltaLabel !== 'none')
const longestDelta = computed(() => d3.max(items.value, (it) => estimateTextWidth(deltaShort(it), 11)) ?? 0)
/** 左側：寬時「名稱 值」，窄時只放值 */
const leftW = computed(() => Math.min(maxLabelW.value, narrow.value ? longestValue.value : longestName.value + 6 + longestValue.value) + 14)
/** 窄版左側只放值，右側可以多用一點空間（至少留 100px 給線） */
const rightMax = computed(() => (narrow.value ? Math.max(60, svgWidth.value - leftW.value - 100) : maxLabelW.value))
const rightW = computed(() => Math.min(rightMax.value, longestValue.value + 6 + longestName.value + (showDelta.value && longestDelta.value ? longestDelta.value + 6 : 0)) + 14)
const M = computed(() => ({ l: leftW.value, r: rightW.value, t: 30, b: 12 }))
const xL = computed(() => M.value.l)
const xR = computed(() => svgWidth.value - M.value.r)
/** 沒有指定 height 時：每條線的標籤都要錯得開 */
const autoHeight = computed(() => M.value.t + M.value.b + 12 + items.value.length * props.labelGap)
const svgHeight = useFrameHeight(props, {
  natural: () => props.height || Math.max(240, autoHeight.value),
  min: () => (props.height ? 160 : Math.max(160, autoHeight.value)),
})
const dom = computed<[number, number]>(() => props.domain ?? slopeDomain(items.value))
const y = computed(() => d3.scaleLinear().domain(dom.value).range([svgHeight.value - M.value.b - 6, M.value.t + 6]))

/** 名稱裁到放得下；beside 是每一個旁邊還寫了什麼（值與變化） */
const fitNames = (list: readonly SlopeItem[], max: number, beside: (it: SlopeItem) => string[]) =>
  clipNames(
    list.map((it) => it.name),
    list.map((it) => Math.max(24, max - 20 - d3.sum(beside(it), (s, i) => estimateTextWidth(s, 11) + (i ? 6 : 0)))),
    { size: 11, min: 3 },
  )

/** 選取的項目，只算資料裡有的：整批換掉之後已經不在的，不寫在下面、也不讓其他的變淡 */
const selectedSet = computed(() => {
  const names = new Set(items.value.map((it) => it.name))
  return new Set(picked.value.filter((name) => names.has(name)))
})
/** 資料裡每一筆的 key */
const keys = computed(() => uniqueKeys(props.data.map((d) => d.name)))
const active = useItemCursor(() => keys.value, clearHover)
const tooltipVisible = ref(false)
const liveText = ref('')

const views = computed(() => {
  const list = shown.value
  const ys0 = list.map((it) => y.value(it.from))
  const ys1 = list.map((it) => y.value(it.to))
  const lo = M.value.t + 2
  const hi = svgHeight.value - M.value.b
  const ly0 = spreadLabels(ys0, props.labelGap, lo, hi)
  const ly1 = spreadLabels(ys1, props.labelGap, lo, hi)
  // 選取的被圖例收起來時，其他的照常畫
  const anySel = list.some((it) => selectedSet.value.has(it.name))
  const act = tooltipVisible.value ? active.value : null
  const deltaOf = (it: SlopeItem) => (showDelta.value ? deltaShort(it) : '')
  const leftNames = fitNames(list, maxLabelW.value, (it) => [fmt(it.from)])
  const rightNames = fitNames(list, rightMax.value, (it) => [fmt(it.to), deltaOf(it)].filter(Boolean))
  return list.map((it, i) => {
    const sel = selectedSet.value.has(it.name)
    const isAct = act === it.index
    const valL = fmt(it.from)
    const valR = fmt(it.to)
    const delta = deltaOf(it)
    let opacity = 1
    if (act !== null && !isAct) opacity = sel ? 0.6 : 0.2
    else if (act === null && anySel && !sel) opacity = 0.25
    return {
      item: it,
      y0: ys0[i],
      y1: ys1[i],
      ly0: ly0[i],
      ly1: ly1[i],
      color: lineColor(it),
      selected: sel,
      strong: sel || isAct,
      opacity,
      leftText: narrow.value ? valL : `${leftNames[i]} ${valL}`,
      rightText: `${valR} ${rightNames[i]}`,
      deltaText: delta,
      deltaColor: toneColor(it),
    }
  })
})

/** 鍵盤順序：依右側標籤由上到下 */
const keyOrder = computed(() => [...views.value].sort((a, b) => a.ly1 - b.ly1 || a.item.index - b.item.index).map((v) => v.item.index))

// === 互動 ===
const activeView = computed(() => (active.value === null ? undefined : views.value.find((v) => v.item.index === active.value)))
const tooltipData = computed<SlopeItem | null>(() => (tooltipVisible.value ? activeView.value?.item ?? null : null))
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const v = activeView.value
  if (!v) return {}
  return tooltipPlacement((xL.value + xR.value) / 2, (v.y0 + v.y1) / 2, svgWidth.value, svgHeight.value)
})

function itemText(it: SlopeItem): string {
  const sel = selectedSet.value.has(it.name) ? `${t.value.separator}${t.value.isSelected}` : ''
  return `${t.value.itemText(it.name, withUnit(fmt(it.from)), withUnit(fmt(it.to)), changeText(it), it.tone === 'neutral' ? '' : toneText(it))}${sel}`
}

function show(index: number): void {
  const it = items.value.find((x) => x.index === index)
  if (!it) return
  if (active.value === index && tooltipVisible.value) return
  active.value = index
  tooltipVisible.value = true
  liveText.value = itemText(it)
  emit('item-hover', it)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('item-hover', null)
}
// 🔧 資料或篩選改變時，目前的項目可能不在了
watch(shown, () => {
  if (active.value !== null && !shown.value.some((it) => it.index === active.value)) {
    clearHover()
    active.value = null
  }
})

function setSelected(names: string[]): void {
  picked.value = names
  liveText.value = names.length ? t.value.selected(names.length) : t.value.cleared
}
function toggleSelect(index: number): void {
  const it = items.value.find((x) => x.index === index)
  if (!it) return
  emit('item-click', it)
  const was = selectedSet.value.has(it.name)
  picked.value = was ? picked.value.filter((n) => n !== it.name) : [...picked.value, it.name]
  liveText.value = `${it.name}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const order = keyOrder.value
  if (!order.length) return
  const cur = tooltipVisible.value && active.value !== null ? order.indexOf(active.value) : -1
  const k = event.key
  let next: number | null = null
  if (k === 'ArrowDown' || k === 'ArrowRight') next = cur < 0 ? 0 : Math.min(order.length - 1, cur + 1)
  else if (k === 'ArrowUp' || k === 'ArrowLeft') next = cur < 0 ? 0 : Math.max(0, cur - 1)
  else if (k === 'Home') next = 0
  else if (k === 'End') next = order.length - 1
  else if ((k === 'Enter' || k === ' ') && cur >= 0) {
    event.preventDefault()
    toggleSelect(order[cur])
    return
  } else if (k === 'Escape') {
    // 🔧 分層：先關閉 tooltip，再清除選取
    if (tooltipVisible.value) clearHover()
    else if (selectedSet.value.size) setSelected([])
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  show(order[next])
}

const ariaLabel = computed(() => {
  const s = summary.value
  return `${t.value.summary(props.title || t.value.title, items.value.length, s.up, s.down, s.flat)}${t.value.keyHint}`
})

defineExpose({
  /** 整理後的項目（含變化量、方向、好壞） */
  items: () => items.value,
  /** 上升 / 下降 / 持平的數量與變化最大的項目 */
  summary: () => summary.value,
  /** 改善 / 惡化（或上升 / 下降）最多的項目（依目前顯示的方向） */
  movers: () => movers.value,
  /** 選取項目的前後平均（沒有選取時為 null） */
  selectionStats: () => selStats.value,
})
</script>

<style scoped>
.sl-svg {
  overflow: visible;
  outline: none;
}

.sl-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
