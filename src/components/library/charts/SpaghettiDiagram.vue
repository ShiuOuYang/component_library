<template>
  <div class="spaghetti-diagram flex flex-col gap-3" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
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
      <div v-else class="flex flex-wrap gap-4">
        <figure v-for="scene in shownScenes" :key="scene.key" class="m-0 flex flex-col gap-1.5" :style="{ width: `${panelW}px` }" :data-scene="scene.key">
          <figcaption class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs text-content-secondary" data-stats>
            <span v-if="hasBaseline" class="font-semibold text-content-primary">{{ t.views[scene.key] }}</span>
            <span>{{ t.totalDistance }} <strong class="tabular-nums text-content-primary" data-total>{{ dist(scene.summary.totalDistance) }}</strong></span>
            <span>{{ t.trips }} <strong class="tabular-nums text-content-primary">{{ scene.summary.trips }}</strong></span>
            <span>{{ t.perTrip }} <strong class="tabular-nums text-content-primary">{{ dist(scene.summary.perTrip) }}</strong></span>
            <span>{{ t.crossings }} <strong class="tabular-nums" :style="{ color: scene.summary.crossings.length ? chartTheme.danger : chartTheme.text }" data-crossings>{{ scene.summary.crossings.length }}</strong></span>
            <span>{{ t.repeated }} <strong class="tabular-nums text-content-primary">{{ scene.summary.repeated.length }}</strong></span>
          </figcaption>
          <svg :width="panelW" :height="plotH" class="block rounded-md border border-stroke-light" role="img" :aria-label="scene.aria" :style="{ background: chartTheme.surface }">
            <!-- 區域 -->
            <g aria-hidden="true">
              <g v-for="(z, i) in props.zones" :key="`z${i}`">
                <rect :x="px(z.x)" :y="py(z.y)" :width="z.w * k" :height="z.h * k" rx="3" :style="{ fill: chartTheme.surfaceMuted, stroke: chartTheme.grid }" stroke-dasharray="4 3" />
                <text :x="px(z.x) + 4" :y="py(z.y) + 12" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ z.label }}</text>
              </g>
            </g>
            <!-- 路線 -->
            <g fill="none" stroke-linecap="round" stroke-linejoin="round">
              <g
                v-for="l in scene.lines"
                :key="l.key"
                :opacity="focusRoute && focusRoute !== l.routeId ? 0.12 : 0.9"
                :data-line="l.key"
                :data-trips="l.trips"
              >
                <path :d="l.d" :stroke="l.color" :stroke-width="l.width" />
                <path v-if="l.arrow" :d="l.arrow" :fill="l.color" stroke="none" />
              </g>
            </g>
            <!-- 交叉 -->
            <g v-if="props.showCrossings" aria-hidden="true">
              <circle v-for="(c, i) in scene.summary.crossings" :key="`c${i}`" :cx="px(c.x)" :cy="py(c.y)" r="6" fill="none" stroke-width="2" :style="{ stroke: chartPalette.critical }" data-crossing />
            </g>
            <!-- 站點 -->
            <g aria-hidden="true">
              <g v-for="s in scene.stations" :key="s.id" :data-station="s.id">
                <rect
                  :x="px(s.x - (s.w ?? 2) / 2)"
                  :y="py(s.y - (s.h ?? 1.4) / 2)"
                  :width="(s.w ?? 2) * k"
                  :height="(s.h ?? 1.4) * k"
                  rx="3"
                  :style="{ fill: chartTheme.surface, stroke: chartTheme.text }"
                  stroke-width="1.25"
                />
                <!-- 名稱完整顯示（小方框放不下時會超出框外），加底色描邊避免被路線干擾 -->
                <text :x="px(s.x)" :y="py(s.y)" dy="0.35em" text-anchor="middle" font-size="11" font-weight="600" paint-order="stroke" stroke-width="3" stroke-linejoin="round" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }">{{ clipText(s.label, 120) }}</text>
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
            @click="focusRoute = focusRoute === r.id ? null : r.id"
          >
            <span class="inline-block h-1 w-4 rounded-full" :style="{ background: r.color }" aria-hidden="true"></span>
            {{ r.label }}
          </button>
        </li>
      </ul>

      <div v-if="view !== 'compare'" class="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-xs" data-routes>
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
              <tr v-for="r in mainScene.summary.routes" :key="r.id" class="border-b border-stroke-light" :data-route-row="r.id">
                <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary">
                  <span class="mr-1.5 inline-block h-1 w-3 rounded-full align-middle" :style="{ background: colorOf(r.id) }" aria-hidden="true"></span>{{ r.label }}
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
            <li v-for="e in mainScene.summary.repeated.slice(0, 5)" :key="`${e.a}-${e.b}`" class="tabular-nums">
              {{ t.edgeLine(labelOf(mainScene, e.a), labelOf(mainScene, e.b), e.trips, dist(e.length)) }}
            </li>
          </ol>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { compareSpaghetti, obstaclesFor, segmentPath, summarizeSpaghetti, type SpaghettiMetric, type SpaghettiRoute, type SpaghettiStation, type SpaghettiSummary } from './utils/spaghetti'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * SpaghettiDiagram —— 動線圖（人員 / 物料在廠區內的移動路線）
 *
 * 站點畫在平面圖上，每條路線依序連起來；同一段走越多趟線越粗，箭頭標方向，紅圈是動線交叉。
 * 上方是總移動距離、趟數、平均每趟、交叉與重複路段；給了改善前的路線（baseline）就能切換改善前 / 後並排比較。
 */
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
  width: 760,
  height: 420,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:view', view: 'after' | 'before' | 'compare'): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props as unknown as { width: number; height: number; autoResize: boolean; debounceDelay: number }, (s) => emit('chart-resize', s))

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
const routeOrder = computed(() => {
  const ids: string[] = []
  for (const r of [...props.routes, ...(props.baseline ?? [])]) if (!ids.includes(r.id)) ids.push(r.id)
  return ids
})
const colorOf = (id: string) => {
  const r = props.routes.find((x) => x.id === id) ?? props.baseline?.find((x) => x.id === id)
  return r?.color ?? chartPalette.categorical[routeOrder.value.indexOf(id) % chartPalette.categorical.length]
}
const legend = computed(() => routeOrder.value.map((id) => ({ id, label: (props.routes.find((r) => r.id === id) ?? props.baseline!.find((r) => r.id === id))!.label, color: colorOf(id) })))
const focusRoute = ref<string | null>(null)

// ---- 版面：前後共用同一個比例 ----
const bounds = computed(() => {
  if (props.floor) return { x0: 0, y0: 0, x1: props.floor.width, y1: props.floor.depth }
  const all = [...props.stations, ...(hasBaseline.value ? beforeStations.value : [])]
  const xs = [...all.flatMap((s) => [s.x - (s.w ?? 2) / 2, s.x + (s.w ?? 2) / 2]), ...props.zones.flatMap((z) => [z.x, z.x + z.w])]
  const ys = [...all.flatMap((s) => [s.y - (s.h ?? 1.4) / 2, s.y + (s.h ?? 1.4) / 2]), ...props.zones.flatMap((z) => [z.y, z.y + z.h])]
  if (!xs.length) return { x0: 0, y0: 0, x1: 10, y1: 10 }
  return { x0: Math.min(...xs) - 1, y0: Math.min(...ys) - 1, x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 2 }
})
const totalW = computed(() => Math.max(effectiveWidth.value, 280))
const panelW = computed(() => (view.value === 'compare' && totalW.value >= 640 ? (totalW.value - 16) / 2 : totalW.value))
const PAD = 8
const k = computed(() => {
  const b = bounds.value
  return Math.min((panelW.value - PAD * 2) / (b.x1 - b.x0 || 1), (props.height - PAD * 2) / (b.y1 - b.y0 || 1))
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
  lines: { key: string; routeId: string; d: string; color: string; width: number; trips: number; arrow: string }[]
  aria: string
}
function buildScene(key: 'after' | 'before', stations: SpaghettiStation[], routes: SpaghettiRoute[]): Scene {
  const summary = summarizeSpaghetti(stations, routes, props.metric)
  const byId = new Map(stations.map((s) => [s.id, s]))
  const lines: Scene['lines'] = []
  for (const e of summary.edges) {
    const a = byId.get(e.a)!
    const b = byId.get(e.b)!
    const n = e.routes.length
    e.routes.forEach((rid, idx) => {
      const segs = summary.segments.filter((s) => s.routeId === rid && ((s.from === e.a && s.to === e.b) || (s.from === e.b && s.to === e.a)))
      const trips = segs.reduce((sum, s) => sum + s.count, 0)
      const o = (idx - (n - 1) / 2) * 4
      const pts = segmentPath(a, b, props.metric, obstaclesFor(stations, e.a, e.b)).map((p) => ({ x: px(p.x), y: py(p.y) }))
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
      lines.push({
        key: `${rid}:${e.a}-${e.b}`,
        routeId: rid,
        d: `M${shifted.map((p) => `${p.x},${p.y}`).join(' L')}`,
        color: colorOf(rid),
        width: 1.5 + Math.min(5, Math.log2(Math.max(1, trips)) * 1.2),
        trips,
        arrow,
      })
    })
  }
  const aria = t.value.ariaLabel(props.title || t.value.title, routes.length, dist(summary.totalDistance), summary.crossings.length)
  return { key, stations, summary, lines, aria }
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
const dist = (v: number) => t.value.distance(d3.format(v >= 100 ? ',.0f' : '.3~g')(v), props.unit)
const reductionText = computed(() => {
  const c = comparison.value!
  if (c.distanceReduction === null) return ''
  const pct = d3.format('.0%')(Math.abs(c.distanceReduction))
  return c.distanceSaved >= 0 ? t.value.reduction(pct, dist(c.distanceSaved)) : t.value.increase(pct, dist(-c.distanceSaved))
})

defineExpose({
  /** 目前（改善後）的統計 */
  summary: () => afterScene.value.summary,
  /** 改善前後比較（沒有 baseline 時為 null） */
  comparison: () => comparison.value,
})
</script>
