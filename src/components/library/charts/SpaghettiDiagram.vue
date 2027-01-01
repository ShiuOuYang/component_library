<template>
  <div class="spaghetti-diagram flex flex-col gap-3 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div v-if="props.title || hasBaseline" class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <div v-if="hasBaseline" class="ml-auto inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.viewLabel">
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

    <p v-for="w in warnings" :key="w" role="alert" class="rounded-md bg-warning-subtle px-3 py-1.5 text-xs text-warning-on-subtle" data-warning>{{ w }}</p>

    <!-- 前後比較的摘要 -->
    <div v-if="view === 'compare' && comparison" class="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-md bg-surface-secondary px-3 py-2 text-sm" data-comparison>
      <strong :style="{ color: comparison.distanceSaved >= 0 ? chartTheme.success : chartTheme.danger }" data-reduction>{{ reductionText }}</strong>
      <span class="text-content-secondary">{{ t.trips }} <span class="tabular-nums text-content-primary">{{ t.change(String(comparison.before.trips), String(comparison.after.trips)) }}</span></span>
      <span class="text-content-secondary">{{ t.crossings }} <span class="tabular-nums text-content-primary">{{ t.change(String(comparison.before.crossings.length), String(comparison.after.crossings.length)) }}</span></span>
      <span class="text-content-secondary">{{ t.repeated }} <span class="tabular-nums text-content-primary">{{ t.change(String(comparison.before.repeated.length), String(comparison.after.repeated.length)) }}</span></span>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!ready" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <div v-else class="grid gap-4" :class="sideBySide ? 'grid-cols-2' : 'grid-cols-1'">
        <figure v-for="scene in shownScenes" :key="scene.key" class="relative m-0 flex flex-col gap-1.5" :data-scene="scene.key">
          <figcaption class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs text-content-secondary" data-stats>
            <span v-if="hasBaseline" class="font-semibold text-content-primary">{{ t.views[scene.key] }}</span>
            <span>{{ t.totalDistance }} <strong class="tabular-nums text-content-primary" data-total>{{ dist(scene.summary.totalDistance) }}</strong></span>
            <span>{{ t.trips }} <strong class="tabular-nums text-content-primary">{{ scene.summary.trips }}</strong></span>
            <span>{{ t.perTrip }} <strong class="tabular-nums text-content-primary">{{ dist(scene.summary.perTrip) }}</strong></span>
            <span>{{ t.crossings }} <strong class="tabular-nums" :style="{ color: scene.summary.crossings.length ? chartTheme.danger : chartTheme.text }" data-crossings>{{ scene.summary.crossings.length }}</strong></span>
            <span>{{ t.repeated }} <strong class="tabular-nums text-content-primary">{{ scene.summary.repeated.length }}</strong></span>
          </figcaption>
          <div class="relative">
          <svg
            :width="panelW"
            :height="plotH"
            class="sd-svg block rounded-md border border-stroke-light"
            role="img"
            tabindex="0"
            :aria-label="scene.aria"
            :aria-description="t.keyHint"
            :style="{ background: chartTheme.surface }"
            @keydown="onKeydown($event, scene)"
            @blur="clearHover"
            @mouseleave="clearHover"
          >
            <!-- 區域 -->
            <g aria-hidden="true">
              <g v-for="(z, i) in props.zones" :key="`z${i}`">
                <rect :x="px(z.x)" :y="py(z.y)" :width="z.w * k" :height="z.h * k" rx="3" :style="{ fill: chartTheme.surfaceMuted, stroke: chartTheme.grid }" stroke-dasharray="4 3" />
                <text v-if="scene.names.zones[i]" :x="scene.names.zones[i]!.x" :y="scene.names.zones[i]!.y" :text-anchor="scene.names.zones[i]!.anchor" font-size="10" :style="{ fill: chartTheme.textMuted }" data-zone-name>{{ z.label }}</text>
              </g>
            </g>
            <!-- 路線 -->
            <g fill="none" stroke-linecap="round" stroke-linejoin="round">
              <g
                v-for="l in scene.lines"
                :key="l.key"
                :opacity="lineDim(l) ? 0.12 : 0.9"
                :data-line="l.key"
                :data-trips="l.trips"
              >
                <path :d="l.d" :stroke="l.color" :stroke-width="isHoverLine(scene, l) ? l.width + 2 : l.width" />
                <path v-if="l.arrow" :d="l.arrow" :fill="l.color" stroke="none" />
                <!-- 滑鼠感應：比線寬一些 -->
                <path
                  :d="l.d"
                  stroke="transparent"
                  :stroke-width="Math.max(12, l.width + 8)"
                  pointer-events="stroke"
                  class="cursor-pointer"
                  data-line-hit
                  @mouseenter="setHover({ scene: scene.key, kind: 'line', key: l.key })"
                  @click="toggleRoute(l.routeId)"
                />
              </g>
            </g>
            <!-- 交叉 -->
            <g v-if="props.showCrossings" aria-hidden="true" class="cursor-help">
              <circle
                v-for="(c, i) in scene.summary.crossings"
                :key="`c${i}`"
                :cx="px(c.x)"
                :cy="py(c.y)"
                r="6"
                fill="transparent"
                stroke-width="2"
                :style="{ stroke: chartPalette.critical }"
                data-crossing
                @mouseenter="setHover({ scene: scene.key, kind: 'crossing', key: String(i) })"
              />
            </g>
            <!-- 站點 -->
            <g aria-hidden="true">
              <g
                v-for="(s, i) in scene.stations"
                :key="s.id"
                :data-station="s.id"
                :data-selected="selStation === s.id || undefined"
                class="cursor-pointer"
                @mouseenter="setHover({ scene: scene.key, kind: 'station', key: s.id })"
                @click="toggleStation(s.id)"
              >
                <rect
                  :x="px(s.x - (s.w ?? 2) / 2)"
                  :y="py(s.y - (s.h ?? 1.4) / 2)"
                  :width="(s.w ?? 2) * k"
                  :height="(s.h ?? 1.4) * k"
                  rx="3"
                  :style="{ fill: chartTheme.surface, stroke: selStation === s.id || isHoverStation(scene, s.id) ? chartPalette.primary : chartTheme.text }"
                  :stroke-width="selStation === s.id ? 2.5 : isHoverStation(scene, s.id) ? 2 : 1.25"
                />
                <!-- 名稱完整顯示（小方框放不下時會超出框外，壓到別的名稱時移到方框旁邊），加底色描邊避免被路線干擾 -->
                <text v-if="scene.names.stations[i]" :x="scene.names.stations[i]!.x" :y="scene.names.stations[i]!.y" :text-anchor="scene.names.stations[i]!.anchor" font-size="11" font-weight="600" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }">{{ stationText(s) }}</text>
              </g>
            </g>
            <!-- 比例尺 -->
            <g aria-hidden="true" :transform="`translate(10, ${plotH - 12})`">
              <line x1="0" :x2="scaleBar.m * k" y1="0" y2="0" stroke-width="2" :style="{ stroke: chartTheme.text }" />
              <line x1="0" x2="0" y1="-4" y2="4" :style="{ stroke: chartTheme.text }" />
              <line :x1="scaleBar.m * k" :x2="scaleBar.m * k" y1="-4" y2="4" :style="{ stroke: chartTheme.text }" />
              <text :x="scaleBar.m * k + 6" y="0" dy="0.35em" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.distance(String(scaleBar.m), props.unit) }}</text>
            </g>
          </svg>
          <slot v-if="hover && hover.scene === scene.key" name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
            <div
              v-if="tooltipData && props.enableTooltip"
              v-tip
              class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
              role="tooltip"
              :style="tooltipStyle"
              data-tooltip
              data-export-ignore
            >
              <div v-for="(line, i) in tooltipData.lines" :key="i" :class="i === 0 ? 'font-semibold text-content-primary' : 'tabular-nums text-content-secondary'">{{ line }}</div>
            </div>
          </slot>
          </div>
        </figure>
      </div>
    </div>

    <template v-if="ready">
      <!-- 圖例（可點選標示單一路線） -->
      <ul class="flex flex-wrap gap-2" data-legend>
        <li v-for="r in legend" :key="r.id">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :class="focusRoute === r.id ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default text-content-primary hover:bg-surface-tertiary'"
            :aria-pressed="focusRoute === r.id"
            :aria-label="t.highlight(r.label)"
            :data-route="r.id"
            @click="toggleRoute(r.id)"
          >
            <span class="inline-block h-1 w-4 rounded-full" :style="{ background: r.color }" aria-hidden="true"></span>
            {{ r.label }}
          </button>
        </li>
      </ul>

      <!-- 已選站點：進出的路段 -->
      <div v-if="stationPanel" class="rounded-md border border-stroke-light bg-surface-primary text-content-primary px-3 py-2 text-xs" data-station-panel>
        <div class="mb-1 flex flex-wrap items-baseline gap-x-3">
          <span class="font-semibold text-content-primary">{{ stationPanel.label }}</span>
          <span class="tabular-nums text-content-secondary" data-station-visits>{{ t.visits(stationPanel.flows.visits, stationPanel.flows.edges.length) }}</span>
          <button type="button" class="sd-link ml-auto touch-target" data-export-ignore data-close-station @click="setStation(null)">{{ t.close }}</button>
        </div>
        <p v-if="!stationPanel.flows.edges.length" class="text-content-tertiary">{{ t.noFlows }}</p>
        <ol v-else class="flex flex-col gap-0.5 text-content-secondary">
          <li v-for="e in stationPanel.flows.edges" :key="e.other" class="tabular-nums" :data-flow="e.other">
            {{ t.flowLine(labelOf(mainScene, e.other), e.trips, dist(e.length), e.routes.map(routeLabel).join(t.sep)) }}
          </li>
        </ol>
      </div>

      <div v-if="view !== 'compare'" class="grid gap-3" :class="{ 'grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]': totalW >= 640 }">
        <div v-scroll-region.pin="t.routeTable" class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          <table class="w-full whitespace-nowrap border-collapse text-xs" data-routes>
            <thead>
              <tr class="border-b border-stroke-default text-content-secondary">
                <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.route }}</th>
                <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.perTripLength }}</th>
                <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.count }}</th>
                <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.total }}</th>
                <th scope="col" class="w-1/4 px-2 py-1"><span class="sr-only">%</span></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="r in mainScene.summary.routes"
                :key="r.id"
                class="border-b border-stroke-light"
                :class="focusRoute === r.id ? 'bg-accent-subtle' : ''"
                :data-route-row="r.id"
                :data-selected="focusRoute === r.id || undefined"
              >
                <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary" :class="{ 'bg-accent-subtle': focusRoute === r.id }">
                  <span class="mr-1.5 inline-block h-1 w-3 rounded-full align-middle" :style="{ background: colorOf(r.id) }" aria-hidden="true"></span>
                  <button type="button" class="sd-row-pick touch-target" :aria-pressed="focusRoute === r.id" :data-pick-route="r.id" @click="toggleRoute(r.id)">{{ r.label }}</button>
                </th>
                <td class="px-2 py-1 text-right tabular-nums text-content-primary">{{ dist(r.length) }}</td>
                <td class="px-2 py-1 text-right tabular-nums text-content-primary">{{ r.count }}</td>
                <td class="px-2 py-1 text-right font-semibold tabular-nums text-content-primary">{{ dist(r.total) }}</td>
                <td class="px-2 py-1">
                  <span class="block h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
                    <span class="block h-full rounded-full" :style="{ width: `${mainScene.summary.totalDistance ? (r.total / mainScene.summary.totalDistance) * 100 : 0}%`, background: colorOf(r.id) }"></span>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="mainScene.summary.repeated.length" data-busiest>
          <h4 class="mb-1 text-xs font-semibold text-content-primary">{{ t.busiest }}</h4>
          <ol class="flex flex-col gap-0.5 text-xs text-content-secondary">
            <li
              v-for="e in mainScene.summary.repeated.slice(0, 5)"
              :key="`${e.a}-${e.b}`"
              class="tabular-nums"
              :class="selStation && (e.a === selStation || e.b === selStation) ? 'font-semibold text-content-primary' : ''"
            >
              {{ t.edgeLine(labelOf(mainScene, e.a), labelOf(mainScene, e.b), e.trips, dist(e.length)) }}
            </li>
          </ol>
        </div>
      </div>

      <!-- 選到的路線、站點：寫在最下面，點圖、圖例或表格時都不會往下跳 -->
      <p v-if="selRouteLabel || selStationLabel" class="flex items-center gap-1 text-xs text-content-primary" data-selected-text>
        {{ t.selectedText([selRouteLabel, selStationLabel].filter(Boolean).join(t.sep)) }}
        <button type="button" class="sd-link touch-target" data-export-ignore data-clear-selection @click="clearAll">{{ t.clear }}</button>
      </p>
    </template>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { placeLabels, textBox, type TextSpot } from './utils/labelPlacement'
import { tooltipPlacement } from './utils/tooltipPlacement'
import {
  compareSpaghetti,
  obstaclesFor,
  segmentPath,
  stationFlows,
  summarizeSpaghetti,
  type SpaghettiMetric,
  type SpaghettiRoute,
  type SpaghettiStation,
  type SpaghettiSummary,
} from './utils/spaghetti'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { maxOf, minOf } from './utils/extent'

/**
 * SpaghettiDiagram —— 動線圖（人員 / 物料在廠區內的移動路線）
 *
 * 站點畫在平面圖上，每條路線依序連起來；同一段走越多趟線越粗，箭頭標方向，紅圈是動線交叉。
 * 上方是總移動距離、趟數、平均每趟、交叉與重複路段；給了改善前的路線（baseline）就能切換改善前 / 後並排比較。
 *
 * 互動：滑過路段看趟數與距離、滑過站點看進出趟數、滑過紅圈看是哪兩條路線交叉；
 * 點路段（或圖例、路線表）選取路線，點站點列出它的進出路段。鍵盤 ←→ 逐站、↑↓ 切換路線、Enter 選取站點、Esc 清除。
 */

/** tooltip slot 的資料 */
export interface SpaghettiTooltip {
  kind: 'line' | 'station' | 'crossing'
  /** 改善後（after）或改善前（before）的圖 */
  scene: 'after' | 'before'
  /** 顯示用的幾行文字 */
  lines: string[]
}

export interface SpaghettiZone {
  label: string
  /** 左上角與大小（公尺） */
  x: number
  y: number
  w: number
  h: number
}

export interface SpaghettiDiagramProps {
  stations: SpaghettiStation[]
  /** 目前（改善後）的路線 */
  routes: SpaghettiRoute[]
  /** 改善前的路線；給了才有前後比較 */
  baseline?: SpaghettiRoute[] | null
  /** 改善前的站點配置（布置有變動時）；不給時與 stations 相同 */
  baselineStations?: SpaghettiStation[] | null
  /** 背景區域（倉庫、產線…） */
  zones?: SpaghettiZone[]
  /** 廠區範圍（公尺）；不給時依站點與區域決定 */
  floor?: { width: number; depth: number } | null
  /** 距離：直線或沿走道的直角距離 */
  metric?: SpaghettiMetric
  /** 顯示哪個（v-model:view） */
  view?: 'after' | 'before' | 'compare'
  unit?: string
  showCrossings?: boolean
  /** 已選的路線 id（v-model:selectedRoute） */
  selectedRoute?: string | null
  /** 已選的站點 id（v-model:selectedStation）：只亮出進出它的路段並列出明細 */
  selectedStation?: string | null
  enableTooltip?: boolean
  width?: number
  /** 圖的最大高度 */
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.spaghetti)

const props = withDefaults(defineProps<SpaghettiDiagramProps>(), {
  baseline: null,
  baselineStations: null,
  zones: () => [],
  floor: null,
  metric: 'euclidean',
  view: undefined,
  unit: 'm',
  showCrossings: true,
  selectedRoute: null,
  selectedStation: null,
  enableTooltip: true,
  width: 760,
  height: 420,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:view', view: 'after' | 'before' | 'compare'): void
  (e: 'update:selectedRoute', id: string | null): void
  (e: 'update:selectedStation', id: string | null): void
  /** 點路段（或圖例、路線表）時的路線 */
  (e: 'route-click', route: SpaghettiRoute): void
  /** 點站點 */
  (e: 'station-click', station: SpaghettiStation): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-line-hit], [data-crossing], [data-station]' })

const VIEWS = ['after', 'before', 'compare'] as const
type View = (typeof VIEWS)[number]
const hasBaseline = computed(() => !!props.baseline?.length)
const innerView = ref<View>('after')
const view = computed<View>(() => (hasBaseline.value ? (props.view ?? innerView.value) : 'after'))
function setView(v: View) {
  innerView.value = v
  emit('update:view', v)
}

const beforeStations = computed(() => props.baselineStations ?? props.stations)
const ready = computed(() => props.stations.length > 0)

// ---- 顏色：改善前後同一條路線同一個顏色 ----
const routeStyles = computed(() => {
  const out = new Map<string, { id: string; label: string; color: string }>()
  for (const { id, label, color } of [...props.routes, ...(props.baseline ?? [])])
    if (!out.has(id)) out.set(id, { id, label, color: color ?? chartPalette.categorical[out.size % chartPalette.categorical.length] })
  return out
})
const routeOrder = computed(() => [...routeStyles.value.keys()])
const colorOf = (id: string) => routeStyles.value.get(id)!.color
const legend = computed(() => [...routeStyles.value.values()])
// 🔧 選取的路線、站點不在這批資料裡時不算，不然其他路線一直是淡的
const focusRoute = usePresent(ref<string | null>(props.selectedRoute), () => routeOrder.value)
watch(
  () => props.selectedRoute,
  (v) => (focusRoute.value = v),
)

// ---- 版面：前後共用同一個比例 ----
const bounds = computed(() => {
  if (props.floor) return { x0: 0, y0: 0, x1: props.floor.width, y1: props.floor.depth }
  const all = [...props.stations, ...(hasBaseline.value ? beforeStations.value : [])]
  const xs = [...all.flatMap((s) => [s.x - (s.w ?? 2) / 2, s.x + (s.w ?? 2) / 2]), ...props.zones.flatMap((z) => [z.x, z.x + z.w])]
  const ys = [...all.flatMap((s) => [s.y - (s.h ?? 1.4) / 2, s.y + (s.h ?? 1.4) / 2]), ...props.zones.flatMap((z) => [z.y, z.y + z.h])]
  if (!xs.length) return { x0: 0, y0: 0, x1: 10, y1: 10 }
  return { x0: minOf(xs) - 1, y0: minOf(ys) - 1, x1: maxOf(xs) + 1, y1: maxOf(ys) + 2 }
})
const totalW = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 改善前後並排（窄的時候上下疊） */
const sideBySide = computed(() => view.value === 'compare' && totalW.value >= 640)
const panelW = computed(() => (sideBySide.value ? (totalW.value - 16) / 2 : totalW.value))
const PAD = 8
/** 改善前後放不下一排時上下排 */
const sceneRows = computed(() => (view.value === 'compare' && !sideBySide.value ? 2 : 1))
/** 平面圖可用的總高：在 ChptChartFrame 裡配合外框；等比例縮放，不一定用得完 */
const plotArea = useFrameHeight(props, {
  natural: () => props.height * sceneRows.value,
  min: () => 200 * sceneRows.value,
  drawn: (): number => plotH.value * sceneRows.value,
})
const k = computed(() => {
  const b = bounds.value
  return Math.min((panelW.value - PAD * 2) / (b.x1 - b.x0 || 1), (plotArea.value / sceneRows.value - PAD * 2) / (b.y1 - b.y0 || 1))
})
const plotH = computed(() => (bounds.value.y1 - bounds.value.y0) * k.value + PAD * 2)
const px = (x: number) => PAD + (x - bounds.value.x0) * k.value
const py = (y: number) => PAD + (y - bounds.value.y0) * k.value
const scaleBar = computed(() => {
  const target = 80 / k.value
  const m = [1, 2, 5, 10, 20, 50, 100, 200].find((v) => v >= target * 0.6) ?? 500
  return { m }
})

// ---- 場景 ----
interface Scene {
  key: 'after' | 'before'
  stations: SpaghettiStation[]
  summary: SpaghettiSummary
  lines: { key: string; routeId: string; a: string; b: string; length: number; d: string; color: string; width: number; trips: number; arrow: string; forward: boolean; backward: boolean; mid: { x: number; y: number } }[]
  names: { stations: (TextSpot | null)[]; zones: (TextSpot | null)[] }
  aria: string
}
const shortStation = computed(() => nameClipper([...props.stations, ...beforeStations.value].map((s) => s.label), 120, { size: 11 }))
const stationText = (s: SpaghettiStation) => shortStation.value(s.label)
/** 比例尺的文字與長度占的位置 */
const scaleBox = computed(() => ({ left: 10, right: textBox(t.value.distance(String(scaleBar.value.m), props.unit), { x: 16 + scaleBar.value.m * k.value, y: 0, anchor: 'start' }, 10).right, top: plotH.value - 18, bottom: plotH.value }))
/** 名稱寫哪裡：站名先寫在方框上，壓到別的字時改到框下、框上、右邊、左邊；區域名稱再挑四個角裡沒有字的 */
function placeNames(stations: readonly SpaghettiStation[]): Scene['names'] {
  const within = { left: 2, right: panelW.value - 2, top: 1, bottom: plotH.value - 1 }
  const boxes = stations.map((s) => {
    const [w, h] = [((s.w ?? 2) * k.value) / 2, ((s.h ?? 1.4) * k.value) / 2]
    return { left: px(s.x) - w, right: px(s.x) + w, top: py(s.y) - h, bottom: py(s.y) + h }
  })
  const spots = placeLabels(
    stations.map((s, i) => {
      const [cx, cy, b] = [px(s.x), py(s.y), boxes[i]]
      return {
        text: stationText(s),
        spots: [
          { x: cx, y: cy + 4, anchor: 'middle' },
          { x: cx, y: b.bottom + 12, anchor: 'middle' },
          { x: cx, y: b.top - 4, anchor: 'middle' },
          { x: b.right + 4, y: cy + 4, anchor: 'start' },
          { x: b.left - 4, y: cy + 4, anchor: 'end' },
        ],
      }
    }),
    { fontSize: 11, within, taken: [scaleBox.value], gap: 5 },
  )
  const taken = [scaleBox.value, ...spots.flatMap((at, i) => (at ? [textBox(stationText(stations[i]), at, 11)] : []))]
  const zones = placeLabels(
    props.zones.map((z) => {
      const [x0, y0, x1, y1] = [px(z.x) + 4, py(z.y) + 12, px(z.x + z.w) - 4, py(z.y + z.h) - 5]
      return {
        text: z.label,
        spots: [
          { x: x0, y: y0, anchor: 'start' },
          { x: x1, y: y0, anchor: 'end' },
          { x: x0, y: y1, anchor: 'start' },
          { x: x1, y: y1, anchor: 'end' },
        ],
      }
    }),
    { fontSize: 10, taken, marks: boxes },
  )
  return { stations: spots, zones }
}
function buildScene(key: 'after' | 'before', stations: SpaghettiStation[], routes: SpaghettiRoute[]): Scene {
  const summary = summarizeSpaghetti(stations, routes, props.metric)
  // ✅ 每一段都要看它會不會穿過別的站：先抄一份，資料放在 ref 裡時才不用每次都經過響應式代理
  const flat = stations.map((s) => ({ ...s }))
  const byId = new Map(flat.map((s) => [s.id, s]))
  const lines: Scene['lines'] = []
  for (const e of summary.edges) {
    const n = e.routes.length
    const path = segmentPath(byId.get(e.a)!, byId.get(e.b)!, props.metric, obstaclesFor(flat, e.a, e.b))
    e.routes.forEach((rid, idx) => {
      const segs = summary.segments.filter((s) => s.routeId === rid && ((s.from === e.a && s.to === e.b) || (s.from === e.b && s.to === e.a)))
      const trips = segs.reduce((sum, s) => sum + s.count, 0)
      const o = (idx - (n - 1) / 2) * 4
      const pts = path.map((p) => ({ x: px(p.x), y: py(p.y) }))
      let shifted: { x: number; y: number }[]
      if (pts.length === 3) {
        // 直角：橫向那段往下偏、直向那段往右偏（轉角可能先橫或先直）
        const firstHorizontal = pts[0].y === pts[1].y
        shifted = firstHorizontal
          ? [
              { x: pts[0].x, y: pts[0].y + o },
              { x: pts[1].x + o, y: pts[1].y + o },
              { x: pts[2].x + o, y: pts[2].y },
            ]
          : [
              { x: pts[0].x + o, y: pts[0].y },
              { x: pts[1].x + o, y: pts[1].y + o },
              { x: pts[2].x, y: pts[2].y + o },
            ]
      } else {
        const len = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1
        const nx = -(pts[1].y - pts[0].y) / len
        const ny = (pts[1].x - pts[0].x) / len
        shifted = pts.map((p) => ({ x: p.x + nx * o, y: p.y + ny * o }))
      }
      // 方向：只走單一方向時在最長的一段中間畫箭頭
      const forward = segs.some((s) => s.from === e.a)
      const backward = segs.some((s) => s.from === e.b)
      let arrow = ''
      if (forward !== backward) {
        const seq = forward ? shifted : [...shifted].reverse()
        let best = 1
        for (let i = 2; i < seq.length; i++) if (Math.hypot(seq[i].x - seq[i - 1].x, seq[i].y - seq[i - 1].y) > Math.hypot(seq[best].x - seq[best - 1].x, seq[best].y - seq[best - 1].y)) best = i
        const p0 = seq[best - 1]
        const p1 = seq[best]
        const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x)
        const mx = (p0.x + p1.x) / 2
        const my = (p0.y + p1.y) / 2
        const sz = 5
        arrow = `M${mx + Math.cos(ang) * sz},${my + Math.sin(ang) * sz} L${mx + Math.cos(ang + 2.5) * sz},${my + Math.sin(ang + 2.5) * sz} L${mx + Math.cos(ang - 2.5) * sz},${my + Math.sin(ang - 2.5) * sz} Z`
      }
      const midIdx = Math.floor((shifted.length - 1) / 2)
      const m0 = shifted[midIdx]
      const m1 = shifted[midIdx + 1] ?? m0
      lines.push({
        key: `${rid}:${e.a}-${e.b}`,
        routeId: rid,
        a: e.a,
        b: e.b,
        length: e.length,
        forward,
        backward,
        mid: { x: (m0.x + m1.x) / 2, y: (m0.y + m1.y) / 2 },
        d: `M${shifted.map((p) => `${p.x},${p.y}`).join(' L')}`,
        color: colorOf(rid),
        width: 1.5 + Math.min(5, Math.log2(Math.max(1, trips)) * 1.2),
        trips,
        arrow,
      })
    })
  }
  const aria = t.value.ariaLabel(props.title || t.value.title, routes.length, dist(summary.totalDistance), summary.crossings.length)
  return { key, stations, summary, lines, names: placeNames(flat), aria }
}
const afterScene = computed(() => buildScene('after', props.stations, props.routes))
const beforeScene = computed(() => (hasBaseline.value ? buildScene('before', beforeStations.value, props.baseline!) : null))
const shownScenes = computed(() => (view.value === 'compare' ? [beforeScene.value!, afterScene.value] : view.value === 'before' ? [beforeScene.value!] : [afterScene.value]))
const mainScene = computed(() => (view.value === 'before' ? beforeScene.value! : afterScene.value))
const comparison = computed(() => (hasBaseline.value ? compareSpaghetti(beforeStations.value, props.baseline!, props.routes, props.metric, props.stations) : null))
const labelOf = (scene: Scene, id: string) => scene.stations.find((s) => s.id === id)?.label ?? id

const warnings = computed(() =>
  shownScenes.value.flatMap((s) => s.summary.routes.filter((r) => r.missing.length).map((r) => t.value.missing(r.label, r.missing.join(', ')))),
)

// ---- 文字 ----
const dist = (v: number) => t.value.distance(numberText(v, 3), props.unit)
const reductionText = computed(() => {
  const c = comparison.value!
  if (c.distanceReduction === null) return ''
  const pct = d3.format('.0%')(Math.abs(c.distanceReduction))
  return c.distanceSaved >= 0 ? t.value.reduction(pct, dist(c.distanceSaved)) : t.value.increase(pct, dist(-c.distanceSaved))
})

// ---- 互動：滑過、選取、鍵盤 ----
interface HoverTarget {
  scene: 'after' | 'before'
  kind: 'line' | 'station' | 'crossing'
  key: string
}
const hover = shallowRef<HoverTarget | null>(null)
const selStation = usePresent(ref<string | null>(props.selectedStation), () => sceneStations.value.map((s) => s.id))
watch(
  () => props.selectedStation,
  (v) => (selStation.value = v),
)
const lastAction = ref('')
const routeById = (id: string) => props.routes.find((r) => r.id === id) ?? props.baseline?.find((r) => r.id === id) ?? null
const routeLabel = (id: string) => routeById(id)?.label ?? id
const selRouteLabel = computed(() => (focusRoute.value && routeOrder.value.includes(focusRoute.value) ? routeLabel(focusRoute.value) : ''))
const sceneStations = computed(() => [...props.stations, ...(hasBaseline.value ? beforeStations.value : [])])
const selStationLabel = computed(() => (selStation.value ? (sceneStations.value.find((s) => s.id === selStation.value)?.label ?? '') : ''))

function setHover(h: HoverTarget | null): void {
  const prev = hover.value
  if (prev && h && prev.scene === h.scene && prev.kind === h.kind && prev.key === h.key) return
  hover.value = h
}
function clearHover(): void {
  hover.value = null
}
function setRoute(id: string | null): void {
  if (focusRoute.value === id) return
  focusRoute.value = id
  emit('update:selectedRoute', id)
  lastAction.value = id === null ? t.value.cleared : t.value.selectedText(routeLabel(id))
}
function toggleRoute(id: string): void {
  const r = routeById(id)
  if (r) emit('route-click', r)
  setRoute(focusRoute.value === id ? null : id)
}
function setStation(id: string | null): void {
  if (selStation.value === id) return
  selStation.value = id
  emit('update:selectedStation', id)
  lastAction.value = id === null ? t.value.cleared : t.value.selectedText(selStationLabel.value)
}
function toggleStation(id: string): void {
  const s = sceneStations.value.find((x) => x.id === id)
  if (s) emit('station-click', s)
  setStation(selStation.value === id ? null : id)
}
function clearAll(): void {
  setRoute(null)
  setStation(null)
}
const lineDim = (l: Scene['lines'][number]) => (!!focusRoute.value && focusRoute.value !== l.routeId) || (!!selStation.value && l.a !== selStation.value && l.b !== selStation.value)
const isHoverLine = (scene: Scene, l: Scene['lines'][number]) => !!hover.value && hover.value.scene === scene.key && hover.value.kind === 'line' && hover.value.key === l.key
const isHoverStation = (scene: Scene, id: string) => !!hover.value && hover.value.scene === scene.key && hover.value.kind === 'station' && hover.value.key === id

const sceneOf = (key: 'after' | 'before') => (key === 'before' ? beforeScene.value : afterScene.value)
const tooltipInfo = computed<{ data: SpaghettiTooltip; x: number; y: number } | null>(() => {
  const h = hover.value
  const scene = h ? sceneOf(h.scene) : null
  if (!h || !scene) return null
  const s = t.value
  if (h.kind === 'line') {
    const l = scene.lines.find((x) => x.key === h.key)
    if (!l) return null
    const from = labelOf(scene, l.forward || !l.backward ? l.a : l.b)
    const to = labelOf(scene, l.forward || !l.backward ? l.b : l.a)
    const lines = [routeLabel(l.routeId), l.forward && l.backward ? s.bothWays(from, to) : s.oneWay(from, to), s.segmentStats(l.trips, dist(l.length), dist(l.trips * l.length))]
    return { data: { kind: 'line', scene: h.scene, lines }, x: l.mid.x, y: l.mid.y }
  }
  if (h.kind === 'station') {
    const st = scene.stations.find((x) => x.id === h.key)
    if (!st) return null
    const f = stationFlows(scene.summary, st.id)
    const lines = [st.label, s.visits(f.visits, f.edges.length)]
    if (f.routes.length) lines.push(f.routes.map(routeLabel).join(s.sep))
    return { data: { kind: 'station', scene: h.scene, lines }, x: px(st.x), y: py(st.y) }
  }
  const c = scene.summary.crossings[Number(h.key)]
  if (!c) return null
  const seg = (x: [string, string, string]) => s.crossingSegment(routeLabel(x[0]), labelOf(scene, x[1]), labelOf(scene, x[2]))
  return { data: { kind: 'crossing', scene: h.scene, lines: [s.crossingTitle, seg(c.segments[0]), seg(c.segments[1])] }, x: px(c.x), y: py(c.y) }
})
const tooltipData = computed(() => tooltipInfo.value?.data ?? null)
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const i = tooltipInfo.value
  if (!i) return {}
  return tooltipPlacement(i.x, i.y, panelW.value, plotH.value)
})
const liveText = computed(() => (tooltipData.value ? tooltipData.value.lines.join(t.value.sep) : lastAction.value))

const stationPanel = computed(() => {
  const id = selStation.value
  if (!id || view.value === 'compare') return null
  const st = mainScene.value.stations.find((x) => x.id === id)
  if (!st) return null
  return { label: st.label, flows: stationFlows(mainScene.value.summary, id) }
})

function onKeydown(e: KeyboardEvent, scene: Scene): void {
  if (isShortcut(e)) return
  const list = scene.stations
  if (!list.length) return
  const curIdx = hover.value?.scene === scene.key && hover.value.kind === 'station' ? list.findIndex((x) => x.id === hover.value!.key) : list.findIndex((x) => x.id === selStation.value)
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    const n = list.length
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : curIdx < 0 ? 0 : (curIdx + (e.key === 'ArrowRight' ? 1 : -1) + n) % n
    setHover({ scene: scene.key, kind: 'station', key: list[next].id })
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const ids = legend.value.map((r) => r.id)
    if (!ids.length) return
    const cur = focusRoute.value ? ids.indexOf(focusRoute.value) : -1
    const next = cur < 0 ? (e.key === 'ArrowDown' ? 0 : ids.length - 1) : (cur + (e.key === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length
    setRoute(ids[next])
    return
  }
  if (e.key === 'Enter' || e.key === ' ') {
    if (curIdx < 0 || hover.value?.kind !== 'station') return
    e.preventDefault()
    toggleStation(list[curIdx].id)
    return
  }
  if (e.key === 'Escape') {
    if (hover.value) clearHover()
    else if (selStation.value) setStation(null)
    else if (focusRoute.value) setRoute(null)
    else return
    e.preventDefault()
  }
}
watch([afterScene, beforeScene], () => {
  if (hover.value && !tooltipInfo.value) hover.value = null
})

defineExpose({
  /** 某個站點（改善後）的進出路段與趟數 */
  stationFlows: (id: string) => stationFlows(afterScene.value.summary, id),
  /** 目前（改善後）的統計 */
  summary: () => afterScene.value.summary,
  /** 改善前後比較（沒有 baseline 時為 null） */
  comparison: () => comparison.value,
})
</script>

<style scoped>
.sd-svg:focus {
  outline: none;
}
.sd-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
}
.sd-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .sd-link:hover,
  .sd-row-pick:hover {
    text-decoration: underline;
  }
}
.sd-row-pick {
  color: inherit;
  font-weight: inherit;
  text-align: left;
}
.sd-link:focus-visible,
.sd-row-pick:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
  border-radius: 2px;
}
</style>
