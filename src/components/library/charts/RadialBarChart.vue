<template>
  <div ref="containerRef" class="radial-bar-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="summary.withTarget" class="inline-flex items-center gap-1" :style="{ color: goodCount === summary.withTarget ? chartTheme.success : chartTheme.textMuted }" data-met>
        <span aria-hidden="true">{{ goodCount === summary.withTarget ? '✓' : '◎' }}</span>{{ goodText }}
      </span>
      <span v-if="paceValue !== null && summary.withTarget" class="tabular-nums" data-pace>{{ t.paceNow(pct(paceValue)) }}</span>
      <span v-if="props.filterable && statusChips.length" role="group" :aria-label="t.filterLabel" class="inline-flex flex-wrap gap-1 pointer-coarse:gap-y-2" data-status-filter>
        <button
          v-for="c in statusChips"
          :key="c.status"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
          :aria-pressed="filterActive === c.status"
          :data-status-chip="c.status"
          @click="setStatusFilter(filterActive === c.status ? null : c.status)"
        >
          <span aria-hidden="true">{{ STATUS_ICON[c.status] }}</span>{{ statusLabel(c.status) }}
          <span class="tabular-nums">{{ c.count }}</span>
        </button>
      </span>
    </div>

    <p v-if="!items.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative self-center">
      <svg
        :width="diameter"
        :height="svgH"
        class="rb-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g :transform="`translate(${diameter / 2},${cy})`">
          <g
            v-for="r in rings"
            :key="keys[r.item.index]"
            class="cursor-pointer"
            :style="{ opacity: r.dim ? 0.35 : 1 }"
            :data-ring="r.item.name"
            :data-status="r.item.status"
            :data-selected="r.selected ? '' : undefined"
            @mouseenter="show(r.item.index)"
            @click="toggleSelect(r.item.index)"
          >
            <path :d="r.track" :style="{ fill: chartTheme.surfaceMuted, stroke: chartTheme.grid }" stroke-width="1" data-track />
            <path v-if="r.bar" :d="r.bar" :style="{ fill: r.color, stroke: r.strong ? chartTheme.text : 'none' }" :stroke-width="r.strong ? 1.5 : 0" data-bar />
            <line
              v-if="r.tick"
              :x1="r.tick.x1"
              :y1="r.tick.y1"
              :x2="r.tick.x2"
              :y2="r.tick.y2"
              stroke-width="2"
              stroke-linecap="round"
              :style="{ stroke: chartTheme.text }"
              data-target
            />
            <!-- 此刻應有的位置（時間進度） -->
            <line
              v-if="r.paceTick"
              :x1="r.paceTick.x1"
              :y1="r.paceTick.y1"
              :x2="r.paceTick.x2"
              :y2="r.paceTick.y2"
              stroke-width="2"
              stroke-dasharray="3 2"
              :style="{ stroke: chartTheme.textMuted }"
              data-pace-tick
            />
            <text
              v-if="r.label"
              :x="-8"
              :y="r.labelY"
              dy="0.35em"
              text-anchor="end"
              font-size="11"
              :font-weight="r.strong ? 600 : 400"
              class="rb-label"
              :style="{ fill: chartTheme.text, stroke: chartTheme.surface }"
              data-label
            >{{ r.label }}</text>
          </g>
        </g>
      </svg>

      <!-- 中央：滑過時顯示那一圈，否則顯示總結 -->
      <div class="pointer-events-none absolute inset-x-0 flex flex-col items-center text-center" :style="centerStyle" aria-hidden="true" data-center>
        <span class="text-lg font-semibold leading-tight text-content-primary tabular-nums">{{ center.value }}</span>
        <span class="max-w-full truncate text-xs text-content-secondary">{{ center.label }}</span>
      </div>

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
          <div class="tabular-nums text-content-primary">
            {{ withUnit(fmt(tooltipData.value)) }}<template v-if="tooltipData.target !== null"> / {{ withUnit(fmt(tooltipData.target)) }}</template>
          </div>
          <div v-if="tooltipData.ratio !== null" class="font-medium" :style="{ color: statusTextColor(tooltipData) }">
            <span aria-hidden="true">{{ statusIcon(tooltipData) }} </span>{{ t.ofTarget(pct(tooltipData.ratio)) }}{{ t.separator }}{{ statusText(tooltipData) }}
          </div>
        </div>
      </slot>
    </div>

    <!-- 名稱沒放在圈上（整圈或起點不在 12 點鐘）時改用圖例 -->
    <ul v-if="items.length && !showLabels" class="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs pointer-coarse:gap-y-2" data-legend>
      <li v-for="r in rings" :key="keys[r.item.index]">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded px-1 py-0.5 text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :class="{ 'font-semibold text-content-primary': r.strong }"
          :style="{ opacity: r.dim ? 0.5 : 1 }"
          :aria-pressed="r.selected"
          :data-legend-item="r.item.name"
          @mouseenter="show(r.item.index)"
          @mouseleave="clearHover"
          @focus="show(r.item.index)"
          @blur="clearHover"
          @click="toggleSelect(r.item.index)"
        >
          <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: r.color }" aria-hidden="true" />{{ r.item.name }}
          <span class="tabular-nums text-content-tertiary">{{ r.item.ratio !== null ? pct(r.item.ratio) : withUnit(fmt(r.item.value)) }}</span>
        </button>
      </li>
    </ul>

    <div v-if="props.detail && items.length" class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" data-detail-panel>
      <template v-if="selectedItem">
        <span class="font-medium text-content-primary" data-detail-name>{{ selectedItem.name }}</span>
        <span v-for="(line, i) in detailLines" :key="i" class="tabular-nums" data-detail-line>{{ line }}</span>
        <button type="button" class="rb-link touch-target" data-export-ignore data-clear-selected @click="setSelected(null)">{{ t.clearSelected }}</button>
      </template>
      <span v-else class="text-content-tertiary" data-export-ignore data-detail-hint>{{ t.detailHint }}</span>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th scope="col">{{ t.value }}</th>
            <th scope="col">{{ t.target }}</th>
            <th scope="col">{{ t.status }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="it in items" :key="keys[it.index]">
            <th scope="row">{{ it.name }}</th>
            <td>{{ withUnit(fmt(it.value)) }}</td>
            <td>{{ it.target === null ? '—' : withUnit(fmt(it.target)) }}</td>
            <td>{{ it.ratio === null ? '—' : `${pct(it.ratio)}${t.separator}${statusText(it)}` }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  radialItems,
  radialMax,
  radialPace,
  radialSummary,
  ringLayout,
  valueAngle,
  type RadialBarDatum,
  type RadialBarItem,
  type RadialBarStatus,
} from './utils/radialBar'
import { numberText } from './utils/numberText'
import { uniqueKeys } from './utils/trackItems'
import { usePrefersReducedMotion } from '../shared/useMediaQuery'
import { useLocale } from '../shared/config'
import { clipNames } from '../shared/textClip'
import { isShortcut } from '../shared/typing'

/**
 * RadialBarChart —— 環形長條圖（達成率圈）
 *
 * 每個項目一圈，沿圓周畫到「數值 / 最大值」的位置，目標畫成刻度。
 * 看板上「各線今日產量達成」「各課本月訓練完成率」這種 3～8 項、要一眼看出誰達標的情境。
 * 項目多或要精確比較時請改用水平長條圖或子彈圖。
 *
 * - 有目標時依達成率上色：達標（綠）、接近（≥ warnRatio，黃）、未達（紅），並附符號與文字，不只靠顏色
 * - 預設畫 270°，名稱與數值放在左上的缺口裡；中央顯示達標項目數，滑過時換成那一圈
 * - 滑過看 tooltip（數值 / 目標、達成率），點擊選取（v-model:selected）；detail 在圖下方列出與目標的差距
 * - pace（時間進度 0～1）：班中看板用。畫出「此刻應有」的虛線刻度，狀態改成有沒有跟上進度，並估算結束時的數值
 * - filterable：依狀態篩選（v-model:status-filter），只突顯落後的圈
 * - 鍵盤：Tab 進入後 ↑ ↓ 由外而內逐圈（有篩選時只走符合的）、Home / End、Enter 選取、
 *   Esc 依序關閉提示、取消篩選、清除選取；附隱藏的資料表給螢幕閱讀器
 * - 掛載時每圈從 0 長出來（使用者設定減少動態時不播放）
 */

export type RadialBarFilterStatus = Exclude<RadialBarStatus, 'none'>

export interface RadialBarChartProps {
  data: RadialBarDatum[]
  /** 一整圈代表的數值；不給時取數值與目標的最大值（百分比請給 100） */
  max?: number | null
  /** 起始角度（度，0 = 12 點鐘、順時針） */
  startAngle?: number
  /** 一整圈畫幾度；起點在 12 點鐘且小於等於 300 時，名稱放在左上的缺口裡 */
  sweep?: number
  /** 最內圈的內半徑佔外半徑的比例（中央留給總結文字） */
  innerRatio?: number
  /** 圈與圈之間的間隔（px） */
  ringGap?: number
  /** desc：最大的在最外圈；none：照資料順序 */
  sort?: 'desc' | 'none'
  /** 達成率低於這個值算未達、介於這個值與 1 之間算接近 */
  warnRatio?: number
  /** status：依達成狀態上色（有目標時）；category：每圈一個類別色 */
  colorMode?: 'status' | 'category'
  /** 選取的項目名稱（可 v-model:selected） */
  selected?: string | null
  /** 在圖下方列出選取項目與目標的差距 */
  detail?: boolean
  /** 時間進度（0～1，例如班次過了 60% 給 0.6）；給了就用「此刻應有的數值」判定狀態 */
  pace?: number | null
  /** 顯示狀態篩選按鈕 */
  filterable?: boolean
  /** 篩選的狀態（可 v-model:status-filter） */
  statusFilter?: RadialBarFilterStatus | null
  /** 直徑上限（px） */
  size?: number
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  /** 長出來的動畫（毫秒） */
  duration?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.radialBar)

const props = withDefaults(defineProps<RadialBarChartProps>(), {
  max: null,
  startAngle: 0,
  sweep: 270,
  innerRatio: 0.35,
  ringGap: 4,
  sort: 'none',
  warnRatio: 0.9,
  colorMode: 'status',
  selected: null,
  detail: false,
  pace: null,
  filterable: false,
  statusFilter: null,
  size: 320,
  width: 360,
  autoResize: false,
  debounceDelay: 100,
  duration: 600,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'item-click', item: RadialBarItem): void
  (e: 'item-hover', item: RadialBarItem | null): void
  (e: 'update:selected', name: string | null): void
  (e: 'update:statusFilter', status: RadialBarFilterStatus | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-ring]' })
const reduceMotion = usePrefersReducedMotion()

// === 資料 ===
const items = computed(() => radialItems(props.data, { warnRatio: props.warnRatio, sort: props.sort, pace: props.pace }))
const paceValue = computed(() => radialPace(props.pace))
const maxValue = computed(() => radialMax(items.value, props.max))
const summary = computed(() => radialSummary(items.value))
/** 達標（有時間進度時為跟上進度）的項目數 */
const goodCount = computed(() => items.value.filter((it) => it.status === 'good').length)

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctFormat = d3.format('.0%')
const pct = (v: number) => pctFormat(v)
const STATUS_ICON: Record<RadialBarStatus, string> = { good: '✓', warning: '!', critical: '✕', none: '' }
/** 有時間進度時狀態說的是「有沒有跟上」，不是「達標了沒」 */
function statusLabel(s: RadialBarStatus): string {
  const paced = paceValue.value !== null
  if (s === 'good') return paced ? t.value.onPace : t.value.met
  if (s === 'warning') return paced ? t.value.slightlyBehind : t.value.near
  if (s === 'critical') return paced ? t.value.behind : t.value.below
  return ''
}
const statusText = (it: RadialBarItem) => statusLabel(it.status)
const statusIcon = (it: RadialBarItem) => STATUS_ICON[it.status]
function statusTextColor(it: RadialBarItem): string {
  if (it.status === 'good') return chartTheme.success
  if (it.status === 'warning') return chartTheme.warning
  if (it.status === 'critical') return chartTheme.danger
  return chartTheme.textMuted
}

const goodText = computed(() => (paceValue.value === null ? t.value.metCount : t.value.paceCount)(goodCount.value, summary.value.withTarget))

// === 顏色 ===
function ringColor(it: RadialBarItem, i: number): string {
  if (it.color) return it.color
  if (props.colorMode === 'status' && it.status !== 'none') {
    return it.status === 'good' ? chartPalette.good : it.status === 'warning' ? chartPalette.warning : chartPalette.critical
  }
  return props.colorMode === 'category' ? chartPalette.categorical[i % chartPalette.categorical.length] : chartPalette.primary
}

// === 版面 ===
/** 在 ChptChartFrame 裡可以用的高度；0 為不配合外框，直徑就是 size */
const room = useFrameHeight(props, { prop: 'size', natural: () => 0, drawn: (): number => svgH.value })
/** 高度 → 直徑：半圓只用到上半部，同樣的高度可以畫得更大 */
const diameterFor = (height: number) => ((height - PAD * 2 - 2) / Math.max(0.5, vExtent.value.bottom - vExtent.value.top) + 4) * 2
const diameter = computed(() => Math.max(160, Math.min(room.value ? diameterFor(room.value) : props.size, effectiveWidth.value)))
const rad = (deg: number) => (deg * Math.PI) / 180
const start = computed(() => rad(props.startAngle))
const sweepRad = computed(() => rad(Math.min(360, Math.max(30, props.sweep))))
/** 名稱放在 12 點鐘左側的缺口：起點要在 12 點鐘、而且留了缺口 */
const showLabels = computed(() => props.sweep <= 300 && ((props.startAngle % 360) + 360) % 360 === 0)
/** 圈的外半徑（四周留 4px） */
const R = computed(() => diameter.value / 2 - 4)
const geometry = computed(() => ringLayout(items.value.length, R.value, props.innerRatio, props.ringGap))
/**
 * 依圈實際涵蓋的角度裁掉用不到的上下空白（例如半圓只要上半部）
 * @description 取起訖角度與中間經過的 0°／90°／180°／270°，算出外框在圓心上下的範圍（圓心本身一定包含，中央文字要用）
 */
const vExtent = computed(() => {
  const a0 = start.value
  const a1 = a0 + sweepRad.value
  const angles = [a0, a1]
  for (let k = Math.ceil(a0 / (Math.PI / 2)); k * (Math.PI / 2) <= a1; k++) angles.push(k * (Math.PI / 2))
  let top = 0
  let bottom = 0
  for (const a of angles) {
    const y = -Math.cos(a)
    top = Math.min(top, y)
    bottom = Math.max(bottom, y)
  }
  return { top, bottom }
})
/** 下方幾乎沒有圈（例如上半圓）時，中央文字放在圓心上方 */
const centerAbove = computed(() => vExtent.value.bottom * R.value < 24)
const PAD = 4
const cy = computed(() => -vExtent.value.top * R.value + PAD)
const svgH = computed(() => Math.ceil(cy.value + Math.max(vExtent.value.bottom * R.value, centerAbove.value ? 2 : 0) + PAD))
const centerStyle = computed(() => ({
  top: `${cy.value}px`,
  transform: centerAbove.value ? 'translateY(-100%)' : 'translateY(-50%)',
  padding: `0 ${diameter.value * 0.32}px`,
}))

/** 長出來的動畫進度（0～1） */
const grow = ref(1)
let raf = 0
function playGrow(): void {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  if (reduceMotion.value || props.duration <= 0 || typeof requestAnimationFrame === 'undefined') {
    grow.value = 1
    return
  }
  grow.value = 0
  const t0 = performance.now()
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / props.duration)
    grow.value = d3.easeCubicOut(p)
    raf = p < 1 ? requestAnimationFrame(step) : 0
  }
  raf = requestAnimationFrame(step)
}
onMounted(playGrow)
onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf)
})

const selectedName = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => (selectedName.value = v),
)
const selectedItem = computed(() => (selectedName.value === null ? undefined : items.value.find((x) => x.name === selectedName.value)))

// === 狀態篩選 ===
const filterLocal = ref<RadialBarFilterStatus | null>(props.statusFilter)
watch(
  () => props.statusFilter,
  (v) => (filterLocal.value = v),
)
const statusChips = computed(() =>
  (['critical', 'warning', 'good'] as const).map((status) => ({ status, count: items.value.filter((it) => it.status === status).length })).filter((c) => c.count > 0),
)
/** 沒有任何一圈是這個狀態時當作沒篩選，不然整張圖都變淡 */
const filterActive = computed(() => (props.filterable && statusChips.value.some((c) => c.status === filterLocal.value) ? filterLocal.value : null))

/** 資料裡每一筆的 key */
const keys = computed(() => uniqueKeys(props.data.map((d) => d.name)))
const active = useItemCursor(() => keys.value, clearHover)
const tooltipVisible = ref(false)
const liveText = ref('')

const rings = computed(() => {
  const arc = d3.arc<{ innerRadius: number; outerRadius: number; startAngle: number; endAngle: number }>().cornerRadius(3)
  const act = tooltipVisible.value ? active.value : null
  const sel = selectedItem.value ? selectedName.value : null
  const filter = filterActive.value
  /** 某個數值在圈上的刻度線 */
  const tickAt = (value: number, g: { inner: number; outer: number }) => {
    const ta = valueAngle(value, maxValue.value, start.value, sweepRad.value)
    const sx = Math.sin(ta)
    const sy = -Math.cos(ta)
    return { x1: sx * (g.inner - 2), y1: sy * (g.inner - 2), x2: sx * (g.outer + 2), y2: sy * (g.outer + 2) }
  }
  // 名稱在左上缺口往左排，可用到外圈邊緣
  const labels = clipNames(items.value.map((it) => `${it.name} ${it.ratio !== null ? pct(it.ratio) : fmt(it.value)}`), Math.max(24, R.value - 14), { size: 11, min: 3 })
  return items.value.map((it, i) => {
    const g = geometry.value[i]
    const a0 = start.value
    const a1 = valueAngle(it.value, maxValue.value, a0, sweepRad.value)
    const end = a0 + (a1 - a0) * grow.value
    const isAct = act === it.index
    const isSel = sel !== null && sel === it.name
    const track = arc({ innerRadius: g.inner, outerRadius: g.outer, startAngle: a0, endAngle: a0 + sweepRad.value }) ?? ''
    const bar = end > a0 + 1e-4 ? arc({ innerRadius: g.inner, outerRadius: g.outer, startAngle: a0, endAngle: end }) ?? '' : ''
    const tick = it.target !== null && it.target <= maxValue.value ? tickAt(it.target, g) : null
    // 時間進度到 100% 時跟目標重疊，不重複畫
    const paceTick = it.expected !== undefined && it.target !== null && it.expected < it.target && it.expected <= maxValue.value ? tickAt(it.expected, g) : null
    const mid = (g.inner + g.outer) / 2
    return {
      item: it,
      track,
      bar,
      tick,
      paceTick,
      color: ringColor(it, i),
      labelY: -mid,
      label: showLabels.value && g.outer - g.inner >= 9 ? labels[i] : '',
      strong: isAct || isSel,
      selected: isSel,
      dim: act !== null ? !isAct : filter !== null ? it.status !== filter : sel !== null && !isSel,
      mid,
      a1,
    }
  })
})

// === 中央 ===
const activeRing = computed(() => (active.value === null ? undefined : rings.value.find((r) => r.item.index === active.value)))
const center = computed(() => {
  const r = tooltipVisible.value ? activeRing.value : undefined
  const it = r?.item ?? selectedItem.value
  if (it) return { value: it.ratio !== null ? pct(it.ratio) : withUnit(fmt(it.value)), label: it.name }
  const f = filterActive.value
  if (f) return { value: String(statusChips.value.find((c) => c.status === f)?.count ?? 0), label: statusLabel(f) }
  const s = summary.value
  if (s.withTarget) return { value: `${goodCount.value} / ${s.withTarget}`, label: paceValue.value === null ? t.value.metLabel : t.value.onPace }
  const total = items.value.reduce((a, x) => a + x.value, 0)
  // 🔧 指定了滿圈數值（例如百分比）時加總沒有意義，改顯示平均
  if (props.max !== null && props.max > 0) return { value: withUnit(fmt(total / Math.max(1, items.value.length))), label: t.value.average }
  return { value: withUnit(fmt(total)), label: t.value.total }
})

// === 互動 ===
const tooltipData = computed<RadialBarItem | null>(() => (tooltipVisible.value ? activeRing.value?.item ?? null : null))
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const r = activeRing.value
  if (!r) return {}
  // 提示框放在這一圈數值末端附近
  const x = diameter.value / 2 + Math.sin(r.a1) * r.mid
  const y = cy.value - Math.cos(r.a1) * r.mid
  return tooltipPlacement(x, y, diameter.value, svgH.value)
})

function itemText(it: RadialBarItem): string {
  return t.value.itemText(it.name, withUnit(fmt(it.value)), it.target === null ? '' : withUnit(fmt(it.target)), it.ratio === null ? '' : pct(it.ratio), statusText(it))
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
watch(items, () => {
  if (active.value !== null && !items.value.some((x) => x.index === active.value)) {
    clearHover()
    active.value = null
  }
})
function toggleSelect(index: number): void {
  const it = items.value.find((x) => x.index === index)
  if (!it) return
  emit('item-click', it)
  setSelected(selectedName.value === it.name ? null : it.name)
}
function setSelected(name: string | null): void {
  const prev = selectedName.value
  if (prev === name) return
  selectedName.value = name
  emit('update:selected', name)
  const detail = props.detail && name !== null ? detailLines.value.join(t.value.separator) : ''
  liveText.value = [name ?? prev ?? '', name === null ? t.value.unselected : t.value.isSelected, detail].filter(Boolean).join(t.value.separator)
}
function setStatusFilter(status: RadialBarFilterStatus | null): void {
  if (filterLocal.value === status) return
  filterLocal.value = status
  emit('update:statusFilter', status)
  const c = statusChips.value.find((x) => x.status === status)
  liveText.value = c ? `${statusLabel(c.status)} ${c.count}` : goodText.value
}

// === 選取項目的差距 ===
const detailLines = computed<string[]>(() => {
  const it = selectedItem.value
  if (!it) return []
  const val = (v: number) => withUnit(fmt(v))
  // 估算值不用太細：大數取整數，小數（良率、百分比）留三位有效數字
  const est = (v: number) => (Math.abs(v) >= 100 ? Math.round(v) : Number(v.toPrecision(3)))
  if (it.target === null) return [val(it.value)]
  const gap = it.value - it.target
  const lines = [`${val(it.value)} / ${val(it.target)}`, gap === 0 ? t.value.onTarget : gap > 0 ? t.value.overBy(val(gap)) : t.value.shortBy(val(-gap))]
  // 時間還沒走完才有「此刻應有」與預估
  if (it.expected !== undefined && it.forecast !== undefined && it.expected < it.target) {
    const lag = est(it.value - it.expected)
    const expected = t.value.expectedNow(val(est(it.expected)))
    lines.push(lag === 0 ? expected : `${expected}${t.value.separator}${lag > 0 ? t.value.aheadBy(val(lag)) : t.value.behindBy(val(-lag))}`)
    lines.push(t.value.forecast(val(est(it.forecast)), pct(it.forecast / it.target)))
  }
  return lines
})

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const filter = filterActive.value
  const list = filter ? items.value.filter((x) => x.status === filter) : items.value
  if (!list.length) return
  const cur = tooltipVisible.value && active.value !== null ? list.findIndex((x) => x.index === active.value) : -1
  const k = event.key
  let next: number
  if (k === 'ArrowDown' || k === 'ArrowRight') next = cur < 0 ? 0 : Math.min(list.length - 1, cur + 1)
  else if (k === 'ArrowUp' || k === 'ArrowLeft') next = cur < 0 ? 0 : Math.max(0, cur - 1)
  else if (k === 'Home') next = 0
  else if (k === 'End') next = list.length - 1
  else if ((k === 'Enter' || k === ' ') && cur >= 0) {
    event.preventDefault()
    toggleSelect(list[cur].index)
    return
  } else if (k === 'Escape') {
    // 分層：提示 → 篩選 → 選取
    if (tooltipVisible.value) clearHover()
    else if (filterActive.value) setStatusFilter(null)
    else if (selectedItem.value) setSelected(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  show(list[next].index)
}

const ariaLabel = computed(() => {
  const s = summary.value
  return `${t.value.summary(props.title || t.value.title, items.value.length, s.met, s.withTarget)}${paceValue.value !== null && s.withTarget ? `${t.value.separator}${t.value.paceNow(pct(paceValue.value))}${t.value.separator}${goodText.value}` : ''}${t.value.keyHint}`
})

defineExpose({
  /** 整理後的項目（含達成率與狀態） */
  items: () => items.value,
  /** 重新播放長出來的動畫 */
  replay: playGrow,
  /** 選取某一項（null 清除） */
  setSelected,
  /** 依狀態篩選（null 取消） */
  setStatusFilter,
})
</script>

<style scoped>
.rb-svg {
  overflow: visible;
  outline: none;
}

.rb-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 50%;
}

.rb-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .rb-link:hover {
    text-decoration: underline;
  }
}

.rb-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.rb-label {
  paint-order: stroke;
  stroke-width: 3px;
  stroke-linejoin: round;
}
</style>
