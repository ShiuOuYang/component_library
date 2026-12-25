<template>
  <div class="line-balance-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <!-- 標題與摘要 -->
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <template v-if="loads.length">
        <span v-if="taktValue" class="tabular-nums text-content-secondary" data-takt-label>{{ i18n.lineBalance.takt(fmt(taktValue)) }}</span>
        <span class="tabular-nums" :style="{ color: overTaktSet.size ? chartTheme.danger : chartTheme.text }">
          {{ i18n.lineBalance.bottleneck(bottleneckName, fmt(summary.bottleneck)) }}
        </span>
        <span v-if="summary.balanceRate !== null" class="tabular-nums text-content-secondary">{{ i18n.lineBalance.balanceRate(pct(summary.balanceRate)) }}</span>
        <span class="tabular-nums text-content-secondary">{{ i18n.lineBalance.totalWork(fmt(summary.totalWork)) }}</span>
        <span class="tabular-nums text-content-secondary">{{
          summary.minOperators === null ? i18n.lineBalance.operators(summary.operators) : i18n.lineBalance.operatorsMin(summary.operators, summary.minOperators)
        }}</span>
        <!-- 0 站也寫：拖曳節拍線時這一列才不會忽長忽短，把圖推上推下 -->
        <span v-if="taktValue" class="tabular-nums" :class="overTaktSet.size ? 'font-medium text-danger' : 'text-content-secondary'" data-over-takt>{{ i18n.lineBalance.overTakt(overTaktSet.size) }}</span>
      </template>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!loads.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.lineBalance.empty }}</p>
      <svg
        v-else
        ref="svgRef"
        :width="effectiveWidth"
        :height="effectiveHeight"
        class="block select-none"
        :class="{ 'touch-pan-y touch-pinch-zoom': props.draggable }"
        role="group"
        :aria-label="ariaLabel"
        @mouseleave="hoverId = null"
      >
        <!-- y 軸格線 -->
        <g>
          <g v-for="t in yTicks" :key="t">
            <line :x1="M.left" :x2="effectiveWidth - M.right" :y1="y(t)" :y2="y(t)" :style="{ stroke: chartTheme.grid }" />
            <text :x="M.left - 6" :y="y(t)" dy="0.32em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ yTickText(t) }}</text>
          </g>
          <text v-if="props.unit" :x="M.left - 6" :y="M.top - 8" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ props.unit }}</text>
        </g>

        <!-- 拖曳時的目標欄 -->
        <rect
          v-if="drag && drag.moved && dropStation"
          :x="(x(dropStation) ?? 0) - x.step() * x.paddingInner() / 2"
          :y="M.top"
          :width="x.step()"
          :height="plotH"
          :style="{ fill: `color-mix(in srgb, ${chartPalette.primary} 10%, transparent)` }"
          data-export-ignore
        />

        <!-- 各站 -->
        <g v-for="(l, k) in loads" :key="l.station.id">
          <g
            v-for="seg in segments(l)"
            :key="seg.el.id"
            :ref="(el) => setSegEl(seg.el.id, el as SVGGElement | null)"
            role="button"
            :tabindex="seg.el.id === activeId ? 0 : -1"
            :aria-label="segLabel(seg.el, l)"
            :aria-pressed="props.draggable ? grabbedId === seg.el.id : undefined"
            :data-element="seg.el.id"
            class="outline-none"
            :class="props.draggable ? (drag ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-pointer'"
            @pointerdown="segDrag.onPointerdown"
            @mouseenter="hoverId = seg.el.id"
            @focus="activeId = seg.el.id; focusId = isKeyboardFocus($event) ? seg.el.id : null"
            @blur="focusId = null"
            @keydown="onKeydown($event, seg.el)"
            @click="onSegClick(seg.el)"
          >
            <rect
              :x="x(l.station.id)"
              :y="seg.y"
              :width="x.bandwidth()"
              :height="Math.max(0, seg.h)"
              :style="{
                fill: colorOf(seg.el),
                stroke: isHot(seg.el.id) ? chartTheme.text : chartTheme.surface,
                opacity: drag && drag.id !== seg.el.id && drag.moved ? 0.75 : 1,
              }"
              :stroke-width="isHot(seg.el.id) ? 2 : 1"
              :stroke-dasharray="grabbedId === seg.el.id ? '4 2' : undefined"
            />
          </g>
          <!-- 方塊上的縮短文字：放在按鈕外面、對輔助科技隱藏（完整名稱在按鈕的 aria-label） -->
          <g aria-hidden="true" pointer-events="none">
            <template v-for="seg in segments(l)" :key="seg.el.id">
              <text
                v-if="seg.h >= 16 && segNames.get(seg.el.id)"
                :x="(x(l.station.id) ?? 0) + x.bandwidth() / 2"
                :y="seg.y + seg.h / 2"
                dy="0.32em"
                text-anchor="middle"
                font-size="11"
                pointer-events="none"
                paint-order="stroke"
                stroke-width="3"
                stroke-linejoin="round"
                :style="{ fill: chartTheme.text, stroke: chartTheme.surface }"
              >{{ segNames.get(seg.el.id) }}</text>
            </template>
          </g>
          <!-- 週期 -->
          <text
            :x="(x(l.station.id) ?? 0) + x.bandwidth() / 2"
            :y="y(l.cycle) - 6"
            text-anchor="middle"
            font-size="12"
            font-weight="600"
            :style="{ fill: overTaktSet.has(l.station.id) ? chartTheme.danger : chartTheme.text }"
          >{{ fmt(l.cycle) }}</text>
          <!-- 站名（斜著寫時人數接在後面） -->
          <text
            v-if="names.texts[k]"
            v-bind="bandNameAttrs(names.tilted, (x(l.station.id) ?? 0) + x.bandwidth() / 2, M.top + plotH, 16)"
            font-size="12"
            :font-weight="l.station.id === summary.bottleneckId ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            data-station-name
          ><title v-if="names.full[k]">{{ names.full[k] }}</title>{{ names.texts[k] }}</text>
          <text
            v-if="l.operators > 1 && !names.tilted"
            :x="(x(l.station.id) ?? 0) + x.bandwidth() / 2"
            :y="M.top + plotH + 31"
            text-anchor="middle"
            font-size="11"
            :style="{ fill: chartTheme.textMuted }"
          >{{ i18n.lineBalance.operatorsShort(l.operators) }}</text>
        </g>

        <!-- 平均 -->
        <g v-if="props.showAverage && summary.average !== null">
          <line :x1="M.left" :x2="effectiveWidth - M.right" :y1="y(summary.average)" :y2="y(summary.average)" stroke-dasharray="2 3" :style="{ stroke: chartTheme.textMuted }" />
        </g>
        <!-- 節拍 -->
        <g v-if="taktValue">
          <line :x1="M.left" :x2="effectiveWidth - M.right" :y1="y(taktValue)" :y2="y(taktValue)" stroke-width="2" stroke-dasharray="6 4" :style="{ stroke: chartPalette.critical }" />
          <text
            :x="effectiveWidth - M.right"
            :y="y(taktValue) - 5"
            text-anchor="end"
            font-size="11"
            font-weight="600"
            paint-order="stroke"
            stroke-width="3"
            stroke-linejoin="round"
            :style="{ fill: chartPalette.critical, stroke: chartTheme.surface }"
          >{{ i18n.lineBalance.takt(fmt(taktValue)) }}</text>
          <!-- 可拖曳的節拍線：透明的粗線好抓，右端一個握把；鍵盤用方向鍵 -->
          <g
            v-if="props.draggableTakt"
            class="lb-takt-handle"
            :class="{ 'is-dragging': taktDrag }"
            role="slider"
            tabindex="0"
            :aria-label="i18n.lineBalance.taktHandle"
            :aria-valuemin="taktMin"
            :aria-valuemax="taktMax"
            :aria-valuenow="taktValue"
            :aria-valuetext="i18n.lineBalance.taktValue(withUnit(taktValue), summary.overTakt.length)"
            data-takt-handle
            @pointerdown.stop="onTaktPointerDown"
            @touchmove.prevent
            @keydown="onTaktKeydown"
          >
            <line :x1="M.left" :x2="effectiveWidth - M.right" :y1="y(taktValue)" :y2="y(taktValue)" stroke="transparent" class="lb-takt-grab" />
            <circle :cx="M.left + 6" :cy="y(taktValue)" r="6" stroke-width="2" :style="{ fill: chartTheme.surface, stroke: chartPalette.critical }" />
          </g>
        </g>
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

    <!-- 圖例 -->
    <div v-if="kindList.length || props.showAverage" class="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <span v-for="k in kindList" :key="k.key" class="inline-flex items-center gap-1">
        <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: k.color }" aria-hidden="true"></span>{{ k.label }}
      </span>
      <span v-if="props.showAverage && summary.average !== null" class="inline-flex items-center gap-1 tabular-nums">
        <span class="inline-block w-4 border-t-2 border-dotted" :style="{ borderColor: chartTheme.textMuted }" aria-hidden="true"></span>{{ i18n.lineBalance.average(fmt(summary.average)) }}
      </span>
    </div>
    <p v-if="props.draggable && loads.length" class="text-xs text-content-tertiary" data-export-ignore>{{ i18n.lineBalance.hint }}</p>

    <!-- 拖過節拍線：原本的節拍與還原 -->
    <p v-if="taktChanged" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2">
      <span data-takt-from>{{ i18n.lineBalance.taktFrom(withUnit(originTakt as number)) }}</span>
      <button type="button" class="lb-link touch-target" data-export-ignore data-takt-reset @click="resetTakt">{{ i18n.lineBalance.taktReset }}</button>
    </p>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
    <span class="sr-only" aria-live="polite" data-takt-announce>{{ taktLive }}</span>
    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.lineBalance.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.lineBalance.station }}</th>
            <th scope="col">{{ i18n.lineBalance.operatorsCol }}</th>
            <th scope="col">{{ i18n.lineBalance.load }}</th>
            <th scope="col">{{ i18n.lineBalance.cycle }}</th>
            <th v-if="taktValue" scope="col">{{ i18n.lineBalance.status }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in loads" :key="l.station.id">
            <th scope="row">{{ l.station.name }}</th>
            <td>{{ l.operators }}</td>
            <td>{{ fmt(l.load) }}</td>
            <td>{{ fmt(l.cycle) }}</td>
            <td v-if="taktValue">{{ overTaktSet.has(l.station.id) ? i18n.lineBalance.over : i18n.lineBalance.ok }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { bandNameAttrs, bandNames, axisRoom } from './utils/axisLabels'
import { insideNames } from './utils/chartText'
import { lineBalanceMax, lineBalanceSummary, moveElement, stationLoads, type LbElement, type LbStation, type LbStationLoad } from './utils/lineBalance'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * LineBalanceChart —— 線平衡圖（山積圖 / Yamazumi）
 *
 * 用途：找瓶頸站、算平衡率、試排作業元素。每站一根堆疊長條（每段是一個作業元素，依分類上色），
 * 疊上節拍時間（takt）線，超過的站標紅。上方摘要：瓶頸、平衡率、總工時、理論最少人數。
 *
 * - 多人站：週期 = 工時 / 人數（長條高度是週期）
 * - draggable：拖曳作業元素到別站，即時重新堆疊；送出 v-model:elements 與 move
 * - 鍵盤：Tab 進入後方向鍵在作業元素間移動；draggable 時 Enter / 空白鍵拿起、← → 換站、再按 Enter 放下（Esc 取消）
 * - 附隱藏的資料表（各站人數、工時、週期、是否超過節拍）
 */

export interface LineBalanceKind {
  key: string
  label: string
  color?: string
}

interface LineBalanceChartProps {
  stations: LbStation[]
  /** 作業元素（v-model:elements） */
  elements: LbElement[]
  /** 節拍時間；null 不畫 */
  takt?: number | null
  /** 節拍線可拖曳（或鍵盤方向鍵）調整，v-model:takt；用來試算換節拍後哪些站會超過、要幾個人 */
  draggableTakt?: boolean
  /** 拖曳或方向鍵的最小調整量（Shift／PageUp／PageDown 為 10 倍） */
  taktStep?: number
  /** 作業分類（顏色與圖例），例如加工 / 搬運 / 等待 */
  kinds?: LineBalanceKind[]
  /** 時間單位（軸與提示） */
  unit?: string
  /** 可以拖曳作業元素到別站 */
  draggable?: boolean
  /** 畫平均週期線（依人數加權） */
  showAverage?: boolean
  title?: string
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
}

const i18n = useLocale()
const props = withDefaults(defineProps<LineBalanceChartProps>(), {
  takt: null,
  draggableTakt: false,
  taktStep: 1,
  kinds: () => [],
  unit: 's',
  draggable: false,
  showAverage: false,
  title: '',
  width: 720,
  height: 360,
  autoResize: false,
  debounceDelay: 100,
  valueFormat: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:elements', elements: LbElement[]): void
  /** 拖曳或用鍵盤調整節拍線（v-model:takt） */
  (e: 'update:takt', takt: number): void
  /** 作業元素換站 */
  (e: 'move', detail: { element: LbElement; from: string; to: string; elements: LbElement[] }): void
  (e: 'element-click', element: LbElement, station: LbStation): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: () => (hoverId.value = null), marks: '[data-element]' })

// ---- 節拍（可拖曳時本地先改，放開才 emit） ----
const taktLocal = ref<number | null>(props.takt)
/** 使用者調整前的節拍（v-model 時父層的值會跟著變，所以另外記住，「還原」用） */
const originTakt = ref<number | null>(props.takt)
/** 最後一次 emit 的值：prop 變成它代表是 v-model 回寫，不是外部換了節拍 */
let lastEmittedTakt: number | null = null
watch(
  () => props.takt,
  (v) => {
    taktLocal.value = v
    if (v !== lastEmittedTakt) originTakt.value = v
  }
)
const taktValue = computed(() => taktLocal.value)
const taktChanged = computed(() => props.draggableTakt && originTakt.value !== null && taktLocal.value !== null && Math.abs(taktLocal.value - originTakt.value) > 1e-9)
const taktLive = ref('')
/** 拖曳中把 y 軸上限凍住，避免軸跟著節拍線一起跑 */
const frozenYMax = ref<number | null>(null)
const taktDrag = ref(false)

// ---- 資料（拖曳中用預覽的排列） ----
const drag = ref<{ id: string; moved: boolean } | null>(null)
const dropStation = ref<string | null>(null)
const grabbedId = ref<string | null>(null)
const grabStation = ref<string | null>(null)
const previewElements = computed(() => {
  const id = drag.value?.moved ? drag.value.id : grabbedId.value
  const to = drag.value?.moved ? dropStation.value : grabStation.value
  if (!id || !to) return props.elements
  const cur = props.elements.find((e) => e.id === id)
  return cur && cur.station !== to ? moveElement(props.elements, id, to) : props.elements
})
const loads = computed(() => stationLoads(props.stations, previewElements.value))
const summary = computed(() => lineBalanceSummary(loads.value, taktValue.value))
const overTaktSet = computed(() => new Set(summary.value.overTakt))
const bottleneckName = computed(() => props.stations.find((s) => s.id === summary.value.bottleneckId)?.name ?? '')

// ---- 版面 ----
const MY = { top: 22 }
/** 左邊照最長的刻度留。刻度有幾個要看圖高，圖高又要看站名斜不斜（跟寬度有關），所以用最多的個數來量 */
const M = computed(() => {
  const ticks = yNice.value.ticks(tickCount(effectiveHeight.value - MY.top))
  return { ...MY, right: 12, left: axisRoom([...ticks.map(ticksFormat(ticks, props.valueFormat)), props.unit], 11, { min: 44, max: effectiveWidth.value * 0.35 }) }
})
const tickCount = (h: number) => Math.max(2, Math.floor(h / 50))
const x = computed(() =>
  d3
    .scaleBand<string>()
    .domain(props.stations.map((s) => s.id))
    .range([M.value.left, Math.max(M.value.left + 10, effectiveWidth.value - M.value.right)])
    .paddingInner(0.3)
    .paddingOuter(0.2)
)
/** 方塊上寫的作業名稱 */
const segNames = computed(() => {
  const texts = insideNames(previewElements.value.map((el) => el.name), x.value.bandwidth() - 4, 11)
  return new Map(previewElements.value.map((el, i) => [el.id, texts[i]]))
})
/** 站名：放不下時斜著寫，人數接在站名後面 */
const names = computed(() => {
  const opts = { fontSize: 12, left: 0, chartHeight: effectiveHeight.value, flat: 40 }
  const items = loads.value.map((l) => ({ at: (x.value(l.station.id) ?? 0) + x.value.bandwidth() / 2, text: l.station.name, width: x.value.step() }))
  const flat = bandNames(items, opts)
  if (!flat.tilted) return flat
  return bandNames(items.map((it, i) => (loads.value[i].operators > 1 ? { ...it, text: `${it.text} ${i18n.value.lineBalance.operatorsShort(loads.value[i].operators)}` } : it)), opts)
})
const plotH = computed(() => Math.max(10, effectiveHeight.value - MY.top - names.value.height))
const yMax = computed(() => frozenYMax.value ?? lineBalanceMax(loads.value, taktValue.value))
const yNice = computed(() => d3.scaleLinear().domain([0, yMax.value]).nice())
const y = computed(() => yNice.value.copy().range([MY.top + plotH.value, MY.top]))
const yTicks = computed(() => y.value.ticks(tickCount(plotH.value)))

function segments(l: LbStationLoad) {
  let acc = 0
  return l.elements.map((el) => {
    const v = Math.max(0, el.time) / l.operators
    const y1 = y.value(acc)
    acc += v
    const y0 = y.value(acc)
    return { el, y: y0, h: y1 - y0 }
  })
}

// ---- 顏色與文字 ----
const kindList = computed(() => props.kinds.map((k, i) => ({ ...k, color: k.color ?? chartPalette.categorical[i] ?? chartPalette.other })))
const kindMap = computed(() => new Map(kindList.value.map((k) => [k.key, k])))
const colorOf = (el: LbElement) => (el.kind && kindList.value.length ? kindMap.value.get(el.kind)?.color ?? chartPalette.other : chartPalette.primary)
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 4))
const yTickText = computed(() => ticksFormat(yTicks.value, props.valueFormat))
const pct = (r: number) => `${d3.format('.1f')(r * 100)}%`
const withUnit = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const stationOf = (id: string) => props.stations.find((s) => s.id === id)!
const kindLabel = (el: LbElement) => (el.kind ? kindMap.value.get(el.kind)?.label ?? el.kind : '')
function segLabel(el: LbElement, l: LbStationLoad): string {
  return i18n.value.lineBalance.segLabel(el.name, withUnit(el.time), l.station.name, kindLabel(el))
}

// ---- 提示 ----
const hoverId = ref<string | null>(null)
const focusId = ref<string | null>(null)
const activeId = ref<string | null>(null)
watch(
  () => props.elements,
  (els) => {
    if (!els.some((e) => e.id === activeId.value)) activeId.value = els.find((e) => props.stations.some((s) => s.id === e.station))?.id ?? null
  },
  { immediate: true }
)
const isHot = (id: string) => hoverId.value === id || focusId.value === id || grabbedId.value === id || drag.value?.id === id
const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  if (drag.value?.moved) return null
  const id = hoverId.value ?? focusId.value
  if (!id) return null
  for (const l of loads.value) {
    const seg = segments(l).find((s) => s.el.id === id)
    if (!seg) continue
    const lb = i18n.value.lineBalance
    const lines = [seg.el.name, withUnit(seg.el.time)]
    const k = kindLabel(seg.el)
    if (k) lines.push(k)
    lines.push(lb.stationLine(l.station.name, withUnit(l.cycle)))
    const cx = (x.value(l.station.id) ?? 0) + x.value.bandwidth()
    return { lines, style: tooltipPlacement(cx, seg.y, effectiveWidth.value, effectiveHeight.value) }
  }
  return null
})

const ariaLabel = computed(() =>
  i18n.value.lineBalance.ariaLabel(
    props.title || i18n.value.lineBalance.title,
    loads.value.length,
    bottleneckName.value,
    summary.value.balanceRate === null ? '—' : pct(summary.value.balanceRate)
  )
)

// ---- 互動：點擊、拖曳 ----
function onSegClick(el: LbElement): void {
  if (!segDrag.consumeClick()) emit('element-click', el, stationOf(el.station))
}
function stationAt(px: number): string | null {
  const sc = x.value
  const ids = sc.domain()
  if (!ids.length) return null
  const i = Math.floor((px - sc.range()[0] - sc.step() * sc.paddingOuter() + (sc.step() * sc.paddingInner()) / 2) / sc.step())
  return ids[Math.max(0, Math.min(ids.length - 1, i))]
}
function localX(e: PointerEvent): number {
  const r = svgRef.value!.getBoundingClientRect()
  return e.clientX - r.left
}
function clearDrag(): void {
  drag.value = null
  dropStation.value = null
}
const segDrag = usePointerDrag<LbElement>({
  start: (e) => {
    const id = (e.currentTarget as Element).getAttribute('data-element')
    const el = props.draggable ? props.elements.find((x) => x.id === id) : undefined
    if (!el) return null
    drag.value = { id: el.id, moved: false }
    return el
  },
  move: (e, el) => {
    drag.value = { id: el.id, moved: true }
    hoverId.value = null
    dropStation.value = stationAt(localX(e))
  },
  end: (e, el) => {
    const to = stationAt(localX(e))
    clearDrag()
    if (to && to !== el.station) commitMove(el.id, to)
  },
  press: clearDrag,
  cancel: clearDrag,
})
function commitMove(id: string, to: string): void {
  const el = props.elements.find((e) => e.id === id)
  if (!el || el.station === to) return
  const next = moveElement(props.elements, id, to)
  emit('update:elements', next)
  emit('move', { element: next.find((e) => e.id === id)!, from: el.station, to, elements: next })
  announcement.value = i18n.value.lineBalance.moved(el.name, stationOf(to).name)
}

// ---- 鍵盤 ----
const announcement = ref('')
const segEls = new Map<string, SVGGElement>()
function setSegEl(id: string, el: SVGGElement | null): void {
  if (el) segEls.set(id, el)
  else segEls.delete(id)
}
function focusSeg(id: string): void {
  activeId.value = id
  void nextTick(() => segEls.get(id)?.focus())
}
function onKeydown(e: KeyboardEvent, el: LbElement): void {
  if (isShortcut(e)) return
  const stIds = props.stations.map((s) => s.id)
  // 拿起中：← → 換站、Enter / 空白放下、Esc 取消
  if (grabbedId.value === el.id) {
    const cur = stIds.indexOf(grabStation.value!)
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const next = stIds[Math.max(0, Math.min(stIds.length - 1, cur + (e.key === 'ArrowLeft' ? -1 : 1)))]
      grabStation.value = next
      announcement.value = i18n.value.lineBalance.grabMove(el.name, stationOf(next).name)
      focusSeg(el.id)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const to = grabStation.value!
      grabbedId.value = null
      grabStation.value = null
      commitMove(el.id, to)
      focusSeg(el.id)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      grabbedId.value = null
      grabStation.value = null
      announcement.value = i18n.value.lineBalance.cancelled
      focusSeg(el.id)
    }
    return
  }
  if ((e.key === 'Enter' || e.key === ' ') && props.draggable) {
    e.preventDefault()
    grabbedId.value = el.id
    grabStation.value = el.station
    announcement.value = i18n.value.lineBalance.grabbed(el.name)
    return
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    emit('element-click', el, stationOf(el.station))
    return
  }
  // 方向鍵：↑↓ 同站上下、← → 鄰站
  const l = loads.value.find((x) => x.station.id === el.station)!
  const i = l.elements.findIndex((x) => x.id === el.id)
  let target: LbElement | undefined
  if (e.key === 'ArrowUp') target = l.elements[i + 1]
  else if (e.key === 'ArrowDown') target = l.elements[i - 1]
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const dir = e.key === 'ArrowLeft' ? -1 : 1
    let si = stIds.indexOf(el.station) + dir
    while (si >= 0 && si < stIds.length) {
      const els = loads.value[si].elements
      if (els.length) {
        target = els[Math.min(i, els.length - 1)]
        break
      }
      si += dir
    }
  } else return
  e.preventDefault()
  if (target) focusSeg(target.id)
}

// ---- 節拍拖曳 ----
const taktMin = computed(() => Math.max(1e-9, props.taktStep))
const taktMax = computed(() => Math.max(taktMin.value, y.value.domain()[1]))
const snapTakt = (v: number) => {
  const step = props.taktStep > 0 ? props.taktStep : 1
  const snapped = Math.round(v / step) * step
  return Math.min(taktMax.value, Math.max(taktMin.value, Number(snapped.toPrecision(12))))
}
function announceTakt(v: number): void {
  const sum = lineBalanceSummary(loads.value, v)
  taktLive.value = i18n.value.lineBalance.taktChanged(withUnit(v), sum.overTakt.length, sum.minOperators ?? 0)
}
/** 設定節拍並 emit update:takt */
function setTakt(v: number): void {
  if (!Number.isFinite(v)) return
  const next = snapTakt(v)
  taktLocal.value = next
  lastEmittedTakt = next
  emit('update:takt', next)
  announceTakt(next)
}
function resetTakt(): void {
  const v = originTakt.value
  if (v === null) return
  taktLocal.value = v
  lastEmittedTakt = v
  emit('update:takt', v)
  announceTakt(v)
}
function taktFromClientY(clientY: number): number {
  const rect = svgRef.value?.getBoundingClientRect()
  return snapTakt(y.value.invert(clientY - (rect?.top ?? 0)))
}
function endTaktDrag(): void {
  taktDrag.value = false
  frozenYMax.value = null
}
const { onPointerdown: onTaktPointerDown } = usePointerDrag<{ before: number }>({
  threshold: 0,
  start: () => {
    if (taktValue.value === null) return null
    frozenYMax.value = yMax.value
    taktDrag.value = true
    return { before: taktValue.value }
  },
  move: (e) => (taktLocal.value = taktFromClientY(e.clientY)),
  end: (e) => {
    // 先用凍結的比例尺換算，再放開
    const v = taktFromClientY(e.clientY)
    endTaktDrag()
    setTakt(v)
  },
  press: endTaktDrag,
  cancel: ({ before }) => {
    endTaktDrag()
    taktLocal.value = before
  },
})
function onTaktKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const cur = taktValue.value
  if (cur === null) return
  const big = props.taktStep * 10
  const step = e.shiftKey ? big : props.taktStep
  let next: number | null = null
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') next = cur + step
  else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') next = cur - step
  else if (e.key === 'PageUp') next = cur + big
  else if (e.key === 'PageDown') next = cur - big
  else if (e.key === 'Home') next = taktMin.value
  else if (e.key === 'End') next = taktMax.value
  if (next === null) return
  e.preventDefault()
  setTakt(next)
}

defineExpose({
  /** 用程式設定節拍（同 v-model:takt） */
  setTakt,
  /** 目前的節拍（拖曳中為預覽值） */
  takt: () => taktLocal.value,
  /** 目前的各站工時與摘要 */
  summary,
  loads,
})
</script>

<style scoped>
.lb-takt-handle {
  cursor: ns-resize;
  outline: none;
  /* SVG 裡的元素要是 block，touch-action 才有效 */
  display: block;
  touch-action: none;
}

.lb-takt-grab {
  stroke-width: 12px;
}

/* 手指沒有滑鼠準：可以抓的範圍加寬 */
@media (pointer: coarse) {
  .lb-takt-grab {
    stroke-width: 28px;
  }
}

.lb-takt-handle:focus-visible circle {
  stroke-width: 3;
  outline: 2px solid rgb(var(--t-stroke-focus));
}

.lb-takt-handle.is-dragging circle {
  stroke-width: 3;
}
@media (hover: hover) and (pointer: fine) {
  .lb-takt-handle:hover circle {
    stroke-width: 3;
  }
}

.lb-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .lb-link:hover {
    text-decoration: underline;
  }
}

.lb-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
