<template>
  <div class="upset-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span>{{ props.mode === 'exclusive' ? i18n.upset.modeExclusive : i18n.upset.modeInclusive }}</span>
    </div>
    <div v-if="props.filterable && setList.length" class="flex flex-wrap items-center gap-1.5 text-xs pointer-coarse:gap-y-2" role="group" :aria-label="i18n.upset.filter" :data-export-ignore="filterActive ? undefined : ''" data-set-filter-bar>
      <span class="text-content-secondary">{{ i18n.upset.filter }}</span>
      <button
        v-for="s in setList"
        :key="`f${s.name}`"
        type="button"
        class="relative rounded-full border px-3 py-0.5 transition-colors touch-target"
        :class="
          filterState(s.name) === 'include'
            ? 'border-accent bg-accent-subtle text-accent-on-subtle font-medium'
            : filterState(s.name) === 'exclude'
              ? 'border-stroke-light text-content-tertiary line-through'
              : 'border-stroke-light text-content-secondary hover:bg-surface-secondary'
        "
        :aria-label="i18n.upset.filterChipAria(s.name, filterStateLabel(s.name))"
        :data-set-chip="s.name"
        :data-state="filterState(s.name) ?? 'any'"
        @click="cycleFilter(s.name)"
      >
        <!-- 符號放在留白裡：切換時按鈕不會變寬，把其他按鈕擠到下一列 -->
        <span v-if="filterState(s.name)" class="absolute left-1" aria-hidden="true">{{ filterState(s.name) === 'include' ? '+' : '\u2212' }}</span>{{ s.name }}
      </button>
      <span class="text-content-tertiary" data-export-ignore data-filter-hint>{{ i18n.upset.filterHint }}</span>
    </div>
    <div ref="containerRef" v-scroll-region.hint class="chart-scroller relative grid grid-cols-1 overflow-x-auto" :style="{ minHeight: `${chartHeight}px`, scrollPaddingLeft: `${matrixX - SETBAR}px` }">
      <p v-if="!cols.length && !filterActive" class="flex items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.upset.empty }}</p>
      <svg v-else :width="svgWidth" :height="chartHeight" class="block max-w-none" role="group" :aria-label="ariaLabel" @mouseleave="onLeave">
        <!-- 交集長條 -->
        <g aria-hidden="true">
          <line v-for="tk in barTicks" :key="`g${tk}`" :x1="matrixX" :x2="matrixX + cols.length * cellW" :y1="barY(tk)" :y2="barY(tk)" :style="{ stroke: chartTheme.grid }" />
          <text v-for="(tk, i) in axisTicks" :key="`t${i}`" :x="matrixX - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.text }}</text>
        </g>

        <!-- 集合列的底色與名稱、集合大小 -->
        <g
          v-for="(s, r) in setList"
          :key="`s${s.name}`"
          :role="setClickable ? 'button' : undefined"
          :tabindex="setClickable ? (r === setStop ? 0 : -1) : undefined"
          :aria-label="setClickable ? setAria(s) : undefined"
          class="cursor-pointer outline-none"
          :data-set="s.name"
          :data-filter="filterState(s.name) ?? undefined"
          @mouseenter="onSetEnter(r)"
          @focus="onSetFocus($event, r)"
          @blur="onSetBlur"
          @keydown="onSetKey($event, r)"
          @click="onSetClick(s)"
        >
          <rect :x="0" :y="rowY(r) - ROW / 2" :width="matrixX + cols.length * cellW" :height="ROW" :style="{ fill: r % 2 === 0 ? chartTheme.surfaceMuted : 'transparent', opacity: hoverSet === r ? 1 : 0.7 }" />
          <rect
            :x="SETBAR - setBarLen(s.size)"
            :y="rowY(r) - 7"
            :width="setBarLen(s.size)"
            height="14"
            rx="2"
            :style="{ fill: hoverSet === r ? chartTheme.accent : barColor, opacity: dimSet(r) ? 0.35 : 1 }"
            data-setbar
          />
          <text :x="SETBAR - setBarLen(s.size) - 4" :y="rowY(r)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ fmt(s.size) }}</text>
          <text
            :x="SETBAR + 8"
            :y="rowY(r)"
            dy="0.35em"
            font-size="12"
            :text-decoration="filterState(s.name) === 'exclude' ? 'line-through' : undefined"
            :style="nameStyle(s, r)"
          >
            {{ shortLabel(s.name) }}
          </text>
          <rect v-if="kbSet === r" :x="1" :y="rowY(r) - ROW / 2 + 1" :width="matrixX - 3" :height="ROW - 2" rx="3" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" data-set-ring />
        </g>

        <!-- 每個組合：長條 + 矩陣的點 -->
        <g
          v-for="(c, i) in cols"
          :key="c.key"
          :ref="(el) => setColEl(i, el as SVGGElement | null)"
          role="button"
          :tabindex="i === tabStop ? 0 : -1"
          :aria-label="comboAria(c)"
          :aria-pressed="selectedKey === c.key"
          class="cursor-pointer outline-none"
          :data-combo="c.sets.join('+') || '∅'"
          :style="{ opacity: dimCol(i, c) ? 0.3 : 1 }"
          @mouseenter="onColEnter(i)"
          @focus="onFocus($event, i)"
          @blur="onBlur"
          @keydown="onKey($event, i)"
          @click="toggle(c)"
        >
          <rect :x="colX(i) - cellW / 2" :y="TOP - 14" :width="cellW" :height="matrixBottom - TOP + 14" :style="{ fill: selectedKey === c.key ? chartTheme.accent : hoverCol === i ? chartTheme.grid : 'transparent', opacity: selectedKey === c.key ? 0.12 : 0.6 }" />
          <rect v-if="kbFocus === i" :x="colX(i) - cellW / 2 + 1" :y="TOP - 13" :width="cellW - 2" :height="matrixBottom - TOP + 12" rx="3" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" />
          <rect :x="colX(i) - barW / 2" :y="barY(c.count)" :width="barW" :height="Math.max(1, barY(0) - barY(c.count))" rx="2" :style="{ fill: selectedKey === c.key || hoverCol === i ? chartTheme.accent : barColor }" data-bar />
          <text :x="colX(i)" :y="barY(c.count) - 4" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.text }">{{ fmt(c.count) }}</text>
          <line
            v-if="c.degree > 1"
            :x1="colX(i)"
            :x2="colX(i)"
            :y1="rowY(minRow(c))"
            :y2="rowY(maxRow(c))"
            stroke-width="2.5"
            :style="{ stroke: selectedKey === c.key || hoverCol === i ? chartTheme.accent : chartTheme.text }"
          />
          <circle
            v-for="(s, r) in setList"
            :key="s.name"
            :cx="colX(i)"
            :cy="rowY(r)"
            :r="dotR"
            :style="{ fill: member(c, s.name) ? (selectedKey === c.key || hoverCol === i ? chartTheme.accent : chartTheme.text) : chartTheme.grid }"
            :data-dot="member(c, s.name) ? 'on' : 'off'"
          />
        </g>
      </svg>
      <!-- 左右捲動：集合大小先捲走，名稱停在左邊 -->
      <ChartAxisPin v-if="view[0] > 1" :ticks="axisTicks" :from="SETBAR" :to="matrixX" :content-width="svgWidth" :height="chartHeight" @mouseleave="onLeave">
        <g v-for="(s, r) in setList" :key="s.name" class="cursor-pointer" :data-pin-set="s.name" @mouseenter="onSetEnter(r)" @click="onSetClick(s)">
          <rect :x="SETBAR" :y="rowY(r) - ROW / 2" :width="matrixX - SETBAR" :height="ROW" :style="{ fill: r % 2 === 0 ? chartTheme.surfaceMuted : 'transparent', opacity: hoverSet === r ? 1 : 0.7 }" />
          <text :x="SETBAR + 8" :y="rowY(r)" dy="0.35em" font-size="12" :text-decoration="filterState(s.name) === 'exclude' ? 'line-through' : undefined" :style="nameStyle(s, r)">{{ shortLabel(s.name) }}</text>
          <rect v-if="kbSet === r" :x="SETBAR + 1" :y="rowY(r) - ROW / 2 + 1" :width="matrixX - SETBAR - 3" :height="ROW - 2" rx="3" fill="none" :style="{ stroke: chartTheme.accent }" stroke-width="2" />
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
    <!-- 篩選結果放在圖下方：點圖上的集合名稱時，圖不會往下掉 -->
    <p v-if="filterActive || filtered.hidden" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-content-secondary">
      <span v-if="filterActive" class="inline-flex flex-wrap items-center gap-1 pointer-coarse:gap-y-2">
        <span data-filter-summary>{{ filterSummaryText }}</span>
        <button type="button" class="up-link touch-target" data-export-ignore data-clear-filter @click="setSetFilter({})">{{ i18n.upset.clearFilter }}</button>
      </span>
      <span v-if="filtered.hidden" data-hidden>{{ i18n.upset.hidden(filtered.hidden) }}</span>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.upset.title }}</caption>
        <thead>
          <tr><th scope="col">{{ i18n.upset.colCombo }}</th><th scope="col">{{ i18n.upset.colDegree }}</th><th scope="col">{{ i18n.upset.count }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="c in cols" :key="c.key"><th scope="row">{{ comboName(c) }}</th><td>{{ c.degree }}</td><td>{{ fmtCount(c.count) }}</td></tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartAxisPin from './ChartAxisPin.vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useChartScroll } from './composables/useChartScroll'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { axisRoom } from './utils/axisLabels'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  buildUpset,
  cycleSetFilter,
  filterCombos,
  filterCombosBySets,
  sortCombos,
  upsetCombos,
  upsetFilterItems,
  type UpsetCombo,
  type UpsetItemInput,
  type UpsetSet,
  type UpsetSetFilter,
  type UpsetSetInput,
  type UpsetSort,
} from './utils/upset'
import { wholeTicks } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * UpSetChart —— 集合交集圖
 *
 * 用途：哪些缺陷 / 警報 / 不良原因常常一起出現 —— 三個以上的集合用文氏圖畫不清楚，UpSet 把每一種組合排成一欄：
 * 上方長條是這個組合的數量，下方矩陣的實心點表示包含哪些集合；左側是每個集合的總數。
 *
 * - mode：exclusive 剛好是這幾個（加起來等於總數）、inclusive 至少有這幾個
 * - sort 依數量 / 組合大小 / 集合順序；minCount、degree 範圍、limit 篩選
 * - 滑過組合看數量與比例、滑過集合高亮包含它的組合；點一欄選取（v-model:selected），送出該組合的項目
 * - 鍵盤：Tab 進入後 ←→ 移動、Enter 選取、Esc 取消；附隱藏的資料表
 * - filterable：集合篩選（v-model:setFilter），每個集合切換必須包含 / 排除 / 不限，只留符合的組合並算出符合的項目數
 */

interface UpSetChartProps {
  /** 每個項目屬於哪些集合 */
  items?: UpsetItemInput[]
  /** 或：每個集合有哪些項目 */
  sets?: UpsetSetInput[]
  mode?: 'exclusive' | 'inclusive'
  sort?: UpsetSort
  /** 集合（列）的順序：依大小或照輸入 */
  setOrder?: 'size' | 'input'
  /** 數量少於它的組合不顯示 */
  minCount?: number
  minDegree?: number
  maxDegree?: number
  /** 最多顯示幾欄 */
  limit?: number
  /** 顯示「不屬於任何集合」 */
  includeEmpty?: boolean
  /** 選取的組合鍵（v-model:selected） */
  selected?: string | null
  /** 顯示集合篩選列（點集合切換必須包含 / 排除 / 不限） */
  filterable?: boolean
  /** 集合篩選（v-model:setFilter）：{ 集合名稱: 'include' | 'exclude' } */
  setFilter?: UpsetSetFilter
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  /** 上方長條區高度 */
  barHeight?: number
  title?: string
  /** 數量單位（例如「片」） */
  unit?: string
  color?: string | null
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
}

const i18n = useLocale()
const props = withDefaults(defineProps<UpSetChartProps>(), {
  items: () => [],
  sets: () => [],
  mode: 'exclusive',
  sort: 'count',
  setOrder: 'size',
  minCount: 1,
  minDegree: 0,
  maxDegree: Infinity,
  limit: 30,
  includeEmpty: false,
  selected: null,
  filterable: false,
  setFilter: () => ({}),
  width: 720,
  autoResize: false,
  debounceDelay: 100,
  barHeight: 150,
  title: '',
  unit: '',
  color: null,
  valueFormat: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:selected', key: string | null): void
  (e: 'update:setFilter', filter: UpsetSetFilter): void
  (e: 'combo-click', combo: UpsetCombo): void
  (e: 'set-click', set: UpsetSet): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: onLeave, marks: '[data-set], [data-pin-set], [data-combo]' })

// ---- 資料 ----
const data = computed(() => buildUpset({ items: props.items, sets: props.sets }, props.setOrder))
const setList = computed(() => data.value.sets)
// ✅ 集合篩選：只保留資料裡有的集合
const filterLocal = ref<UpsetSetFilter>({ ...props.setFilter })
watch(
  () => props.setFilter,
  (v) => (filterLocal.value = { ...(v ?? {}) })
)
const activeFilter = computed<UpsetSetFilter>(() => {
  const names = new Set(setList.value.map((s) => s.name))
  const out: UpsetSetFilter = {}
  for (const [k, v] of Object.entries(filterLocal.value)) if (names.has(k) && (v === 'include' || v === 'exclude')) out[k] = v
  return out
})
const filterActive = computed(() => Object.keys(activeFilter.value).length > 0)
const filtered = computed(() =>
  filterCombos(sortCombos(filterCombosBySets(upsetCombos(data.value, props.mode), activeFilter.value), props.sort, setList.value), {
    minCount: props.minCount,
    minDegree: props.minDegree,
    maxDegree: props.maxDegree,
    limit: props.limit,
    includeEmpty: props.includeEmpty,
  })
)
const cols = computed(() => filtered.value.combos)
const member = (c: UpsetCombo, name: string) => c.sets.includes(name)
const rowOf = computed(() => new Map(setList.value.map((s, i) => [s.name, i])))
const minRow = (c: UpsetCombo) => minOf(c.sets.map((s) => rowOf.value.get(s)!))
const maxRow = (c: UpsetCombo) => maxOf(c.sets.map((s) => rowOf.value.get(s)!))

// ---- 版面 ----
const TOP = 22
const ROW = 24
const SETBAR = 72
// 窄的時候名稱最多占四成，不然看不到幾個組合
const labelW = computed(() => axisRoom(setList.value.map((s) => s.name), 12, { min: 48, beside: 8, max: Math.min(160, effectiveWidth.value * 0.4) }))
const matrixX = computed(() => SETBAR + labelW.value + 12)
const cellW = computed(() => {
  const avail = effectiveWidth.value - matrixX.value - 8
  return Math.max(18, Math.min(40, avail / Math.max(1, cols.value.length)))
})
const svgWidth = computed(() => Math.max(effectiveWidth.value, matrixX.value + cols.value.length * cellW.value + 8))
const barW = computed(() => Math.max(8, cellW.value * 0.62))
const dotR = computed(() => Math.min(6, cellW.value * 0.22))
/** 上方長條圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 barHeight */
const barsH = useFrameHeight(props, { prop: 'barHeight', min: () => Math.min(props.barHeight, 80) })
const matrixTop = computed(() => TOP + barsH.value + 10)
const rowY = (r: number) => matrixTop.value + ROW * r + ROW / 2
const matrixBottom = computed(() => matrixTop.value + ROW * setList.value.length)
const chartHeight = computed(() => matrixBottom.value + 8)
const colX = (i: number) => matrixX.value + i * cellW.value + cellW.value / 2
const { view, jumpTo } = useChartScroll(containerRef, {
  width: () => svgWidth.value,
  pinned: () => matrixX.value - SETBAR,
  initial: () => comboX(selectedKey.value),
})
/** 某個組合的中心；不在畫面上時為 null */
function comboX(key: string | null): number | null {
  const i = key === null ? -1 : cols.value.findIndex((c) => c.key === key)
  return i < 0 ? null : colX(i)
}

const maxCount = computed(() => d3.max(cols.value, (c) => c.count) ?? 1)
const barScale = computed(() => d3.scaleLinear().domain([0, maxCount.value]).nice(4).range([TOP + barsH.value, TOP]))
const barY = (v: number) => barScale.value(v)
/** 筆數只標整數：最高的一條只有一兩筆時，d3 會切到 0.5 */
const barTicks = computed(() => wholeTicks(barScale.value.ticks(4)))
const maxSet = computed(() => d3.max(setList.value, (s) => s.size) ?? 1)
const setBarLen = (size: number) => (maxSet.value ? (size / maxSet.value) * (SETBAR - 26) : 0)
const barColor = computed(() => props.color ?? chartPalette.primary)

// ---- 文字 ----
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : d3.format(',~d')(v))
const fmtCount = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const pct = (v: number) => (data.value.total ? `${d3.format('.1f')((v / data.value.total) * 100)}%` : '')
const comboName = (c: UpsetCombo) => (c.degree ? c.sets.join(i18n.value.upset.joiner) : i18n.value.upset.none)
const comboAria = (c: UpsetCombo) =>
  i18n.value.upset.comboAria(comboName(c), props.mode === 'exclusive', fmtCount(c.count), pct(c.count))
const shortLabel = computed(() => nameClipper(setList.value.map((s) => s.name), labelW.value - 4, { min: 3 }))
const filterState = (name: string) => activeFilter.value[name] ?? null
const filterStateLabel = (name: string) => {
  const st = filterState(name)
  const s = i18n.value.upset
  return st === 'include' ? s.filterInclude : st === 'exclude' ? s.filterExclude : s.filterAny
}
const nameStyle = (s: UpsetSet, r: number) => ({
  fill: filterState(s.name) === 'include' ? chartTheme.accent : filterState(s.name) === 'exclude' ? chartTheme.textMuted : chartTheme.text,
  fontWeight: hoverSet.value === r || filterState(s.name) === 'include' ? 600 : 400,
})
/** 上方長條的刻度：原圖與捲動時固定在左邊的那一份共用（標題寫在上面，y 是文字的中間） */
const axisTicks = computed(() => [...barTicks.value.map((v) => ({ y: barY(v), text: fmt(v) })), { y: TOP - 13, text: i18n.value.upset.count }])
const filterItems = computed(() => (filterActive.value ? upsetFilterItems(data.value, activeFilter.value) : []))
const filterSummaryText = computed(() =>
  i18n.value.upset.filterSummary(cols.value.length, fmtCount(filterItems.value.length), pct(filterItems.value.length) || '0%')
)
const ariaLabel = computed(() => i18n.value.upset.ariaLabel(props.title || i18n.value.upset.title, setList.value.length, cols.value.length))

// ---- 互動 ----
const colKeys = computed(() => cols.value.map((c) => c.key))
const hoverCol = useItemCursor(() => colKeys.value)
const hoverSet = useItemCursor(() => setList.value.map((s) => s.name))
const heldKey = ref<string | null>(props.selected)
/** 選取的組合；圖上沒有時不算，但記著 */
const selectedKey = usePresent(heldKey, () => colKeys.value)
watch(
  () => props.selected,
  (v) => {
    if (v === heldKey.value) return
    heldKey.value = v
    const at = comboX(v)
    if (at !== null) jumpTo(at)
  }
)
const dimCol = (i: number, c: UpsetCombo) => {
  if (hoverSet.value !== null) return !member(c, setList.value[hoverSet.value].name)
  return hoverCol.value !== null && hoverCol.value !== i
}
const dimSet = (r: number) => {
  const i = hoverCol.value
  if (i === null) return false
  return !member(cols.value[i], setList.value[r].name)
}
function onLeave(): void {
  hoverCol.value = null
  hoverSet.value = null
}
function onSetEnter(r: number): void {
  hoverSet.value = r
  hoverCol.value = null
}
function onColEnter(i: number): void {
  hoverCol.value = i
  hoverSet.value = null
}
function toggle(c: UpsetCombo): void {
  selectedKey.value = selectedKey.value === c.key ? null : c.key
  emit('update:selected', selectedKey.value)
  emit('combo-click', c)
}
/** 設定集合篩選；選取的組合不在畫面上時一併取消選取 */
function setSetFilter(f: UpsetSetFilter | null): void {
  filterLocal.value = { ...(f ?? {}) }
  emit('update:setFilter', { ...filterLocal.value })
  void nextTick(() => {
    if (heldKey.value !== null && selectedKey.value === null) {
      heldKey.value = null
      emit('update:selected', null)
    }
    announcement.value = filterActive.value ? filterSummaryText.value : i18n.value.upset.clearFilter
  })
}
function cycleFilter(name: string): void {
  setSetFilter(cycleSetFilter(activeFilter.value, name))
}
function onSetClick(s: UpsetSet): void {
  emit('set-click', s)
  if (props.filterable) cycleFilter(s.name)
}
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const s = i18n.value.upset
  if (hoverCol.value !== null && cols.value[hoverCol.value]) {
    const c = cols.value[hoverCol.value]
    const lines = [comboName(c), props.mode === 'exclusive' ? s.onlyThese : s.atLeastThese, `${fmtCount(c.count)}（${pct(c.count)}）`]
    return { lines, style: tooltipPlacement(colX(hoverCol.value), barY(c.count), svgWidth.value, chartHeight.value) }
  }
  if (hoverSet.value !== null) {
    const st = setList.value[hoverSet.value]
    return { lines: [st.name, s.setSize, `${fmtCount(st.size)}（${pct(st.size)}）`], style: tooltipPlacement(Math.max(SETBAR, view.value[0]) + labelW.value, rowY(hoverSet.value), svgWidth.value, chartHeight.value) }
  }
  return null
})

// ---- 鍵盤 ----
const colEls = new Map<number, SVGGElement>()
function setColEl(i: number, el: SVGGElement | null): void {
  if (el) colEls.set(i, el)
  else colEls.delete(i)
}
const focusIndex = useItemCursor(() => colKeys.value)
const kbFocus = useItemCursor(() => colKeys.value)
const tabStop = computed(() => focusIndex.value ?? 0)
const announcement = ref('')
function onFocus(e: FocusEvent, i: number): void {
  focusIndex.value = i
  kbFocus.value = isKeyboardFocus(e) ? i : null
  hoverCol.value = i
  hoverSet.value = null
  announcement.value = comboAria(cols.value[i])
}
function onBlur(): void {
  kbFocus.value = null
  hoverCol.value = null
}
function onKey(e: KeyboardEvent, i: number): void {
  if (isShortcut(e)) return
  const n = cols.value.length
  let next: number | null = null
  if (e.key === 'ArrowRight') next = Math.min(n - 1, i + 1)
  else if (e.key === 'ArrowLeft') next = Math.max(0, i - 1)
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    toggle(cols.value[i])
    return
  } else if (e.key === 'Escape') {
    // 🔧 分層：先取消選取，再清除集合篩選
    if (selectedKey.value !== null) {
      selectedKey.value = null
      emit('update:selected', null)
    } else if (filterActive.value) setSetFilter({})
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  focusIndex.value = next
  void nextTick(() => colEls.get(next!)?.focus())
}

// 集合列：有人聽 set-click 時才停得到（只是要篩選的話，上方已經有按鈕）
const instance = getCurrentInstance()
const setClickable = computed(() => !!instance?.vnode.props?.onSetClick)
const setNames = computed(() => setList.value.map((s) => s.name))
const setFocus = useItemCursor(() => setNames.value)
const kbSet = useItemCursor(() => setNames.value)
const setStop = computed(() => setFocus.value ?? 0)
const setAria = (s: UpsetSet) => {
  const name = props.filterable ? i18n.value.upset.filterChipAria(s.name, filterStateLabel(s.name)) : s.name
  return i18n.value.chart.titled(name, `${i18n.value.upset.setSize} ${fmtCount(s.size)}, ${pct(s.size)}`)
}
function onSetFocus(e: FocusEvent, r: number): void {
  setFocus.value = r
  kbSet.value = isKeyboardFocus(e) ? r : null
  onSetEnter(r)
}
function onSetBlur(): void {
  kbSet.value = null
  hoverSet.value = null
}
function onSetKey(e: KeyboardEvent, r: number): void {
  if (isShortcut(e)) return
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    onSetClick(setList.value[r])
    return
  }
  if (e.key === 'Escape') {
    // 先收提示，再跟組合一樣取消選取、清除篩選
    if (hoverSet.value === null) return onKey(e, r)
    e.preventDefault()
    hoverSet.value = null
    return
  }
  const last = setList.value.length - 1
  const to = { ArrowUp: r - 1, ArrowDown: r + 1, Home: 0, End: last }[e.key]
  if (to === undefined) return
  e.preventDefault()
  setFocus.value = Math.max(0, Math.min(last, to))
  const svg = (e.currentTarget as SVGElement).ownerSVGElement
  void nextTick(() => svg?.querySelector<SVGElement>('[data-set][tabindex="0"]')?.focus())
}

defineExpose({
  /** 目前顯示的組合（排序、篩選後） */
  combos: () => cols.value,
  /** 集合與大小 */
  sets: () => setList.value,
  /** 選取組合的項目 */
  selectedItems: () => cols.value.find((c) => c.key === selectedKey.value)?.items ?? [],
  /** 設定或清除集合篩選 */
  setSetFilter,
  /** 符合集合篩選的項目（沒有篩選時為空陣列） */
  filteredItems: () => filterItems.value,
})
</script>

<style scoped>
.up-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .up-link:hover {
    text-decoration: underline;
  }
}
.up-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
