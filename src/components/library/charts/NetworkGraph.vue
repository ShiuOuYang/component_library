<template>
  <div class="network-graph flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 群組圖例：點一下隱藏 / 顯示 -->
      <div v-if="graph.groups.length > 1" class="flex flex-wrap gap-1 pointer-coarse:gap-y-2" role="group" :aria-label="i18n.network.legend">
        <button
          v-for="g in graph.groups"
          :key="g"
          type="button"
          class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :class="hiddenGroups.has(g) ? 'border-stroke-light text-content-tertiary line-through' : 'border-stroke-default text-content-secondary'"
          :aria-pressed="!hiddenGroups.has(g)"
          @click="toggleGroup(g)"
        >
          <span class="h-2.5 w-2.5 rounded-full" :style="{ background: groupColor(g), opacity: hiddenGroups.has(g) ? 0.35 : 1 }" aria-hidden="true" />
          {{ g }}
        </button>
      </div>
      <div class="ml-auto inline-flex items-center gap-1">
        <input
          v-if="props.searchable && graph.nodes.length"
          v-value="query"
          type="search"
          v-bind="AS_TYPED"
          class="h-7 w-36 rounded-md border border-stroke-light bg-surface-primary px-2 text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :aria-label="i18n.network.search"
          :placeholder="i18n.network.searchPlaceholder"
          :data-export-ignore="query ? undefined : ''"
          data-network-search
          @input="setQuery(($event.target as HTMLInputElement).value)"
          @keydown.enter.prevent="!isImeKey($event) && matches[0] && goToMatch(matches[0])"
          @keydown.esc="onSearchEscape"
        />
        <!-- 打開後依序點起點、終點，不用按住 Shift（手指也能用） -->
        <button
          v-if="graph.links.length"
          type="button"
          :class="iconBtn"
          class="aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle"
          :aria-pressed="finding"
          :aria-label="i18n.network.findPath"
          :title="i18n.network.findPath"
          data-export-ignore
          data-find-path
          @click="toggleFinding"
        >
          <span class="material-symbols-outlined text-base" aria-hidden="true">route</span>
        </button>
        <button v-for="b in zoomButtons" :key="b.icon" type="button" :class="iconBtn" :aria-label="b.label" data-export-ignore @click="b.run()">
          <span class="material-symbols-outlined text-base" aria-hidden="true">{{ b.icon }}</span>
        </button>
      </div>
    </div>

    <div
      ref="containerRef"
      class="relative min-h-0 flex-1 overflow-hidden rounded-md border border-stroke-light"
      :style="props.autoResize ? undefined : { height: `${props.height}px` }"
    >
      <p v-if="!graph.nodes.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">
        {{ props.emptyText ?? i18n.network.empty }}
      </p>
      <template v-else>
        <canvas
          v-if="useCanvas"
          ref="canvasRef"
          class="block touch-pinch-zoom"
          :class="[dragging ? 'cursor-grabbing' : hoverId ? 'cursor-pointer' : 'cursor-grab', { 'touch-pan-y': !userView }]"
          :style="{ width: `${viewW}px`, height: `${viewH}px` }"
          role="img"
          :aria-label="ariaLabel"
          @pointerdown="onPointerdown"
          @mousemove="onCanvasHover"
          @mouseleave="hoverId = null"
          @dblclick="onCanvasDblClick"
          @wheel="onWheel"
        />
        <svg
          v-else
          :width="viewW"
          :height="viewH"
          class="block touch-pinch-zoom select-none"
          :class="[dragging ? 'cursor-grabbing' : 'cursor-grab', { 'touch-pan-y': !userView }]"
          role="group"
          :aria-label="svgLabel"
          @pointerdown="onPointerdown"
          @wheel="onWheel"
        >
          <defs v-if="props.directed">
            <marker :id="`${uid}-arrow`" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
              <path d="M0,0 L10,5 L0,10 z" :style="{ fill: chartTheme.textMuted }" />
            </marker>
          </defs>
          <g :transform="`translate(${view.x},${view.y}) scale(${view.k})`">
            <g fill="none" stroke-linecap="round">
              <line
                v-for="l in shownLinks"
                :key="`l${l.index}`"
                v-bind="linkCoords(l)"
                :style="{ stroke: linkActive(l) ? chartTheme.text : chartTheme.axis, strokeWidth: linkStroke(l) / view.k, opacity: linkOpacity(l) }"
                :marker-end="props.directed ? `url(#${uid}-arrow)` : undefined"
                data-link
              />
            </g>
            <!-- 名稱與小節點周圍的範圍：指到、點到跟節點一樣；畫在節點下面，不擋住別的節點 -->
            <g aria-hidden="true" fill="transparent">
              <circle
                v-for="n in smallNodes"
                :key="n.id"
                :cx="n.x"
                :cy="n.y"
                :r="12 / view.k"
                class="block cursor-pointer touch-none"
                :data-hit-of="n.id"
                @pointerdown.stop="onPointerdown"
                @touchmove.prevent
                @mouseenter="hoverId = n.id"
                @mouseleave="hoverId = null"
                @click="onNodeClick($event, n)"
                @dblclick="unpin(n)"
              />
              <rect
                v-for="b in labelBoxes"
                :key="b.node.id"
                :x="b.x"
                :y="b.y"
                :width="b.w"
                :height="b.h"
                class="cursor-pointer"
                :data-label-of="b.node.id"
                @pointerdown.stop="onPointerdown"
                @mouseenter="hoverId = b.node.id"
                @mouseleave="hoverId = null"
                @click="onNodeClick($event, b.node)"
                @dblclick="unpin(b.node)"
              />
            </g>
            <g
              v-for="n in shownNodes"
              :key="n.id"
              :ref="(el) => setNodeEl(n.id, el as SVGGElement | null)"
              :transform="`translate(${n.x},${n.y})`"
              role="button"
              :tabindex="n.id === tabStop ? 0 : -1"
              :aria-label="nodeAria(n)"
              :aria-pressed="selectedId === n.id"
              class="block cursor-pointer touch-none outline-none"
              :data-node="n.id"
              :data-match="matchIds.has(n.id) ? '' : undefined"
              :style="{ opacity: nodeOpacity(n) }"
              @pointerdown.stop="onPointerdown"
              @touchmove.prevent
              @mouseenter="hoverId = n.id"
              @mouseleave="hoverId = null"
              @focus="onNodeFocus($event, n)"
              @blur="onNodeBlur"
              @keydown="onNodeKey($event, n)"
              @click="onNodeClick($event, n)"
              @dblclick="unpin(n)"
            >
              <circle
                v-if="selectedId === n.id || keyboardFocus === n.id || pathSet?.has(n.id) || matchIds.has(n.id)"
                :r="radius(n) + 4 / view.k"
                fill="none"
                :style="{ stroke: chartTheme.accent, strokeWidth: 2 / view.k }"
              />
              <circle :r="radius(n)" :style="{ fill: nodeColor(n), stroke: chartTheme.surface, strokeWidth: 1.5 / view.k }" />
              <circle v-if="n.fx != null" :r="2 / view.k" :style="{ fill: chartTheme.surface }" data-pin />
              <text
                v-if="labelShown(n)"
                :y="labelY(n)"
                text-anchor="middle"
                :font-size="LABEL_SIZE / view.k"
                pointer-events="none"
                :style="{ fill: chartTheme.text, paintOrder: 'stroke', stroke: chartTheme.surface, strokeWidth: 3 / view.k, strokeLinejoin: 'round' }"
              >
                {{ labelText(n) }}
              </text>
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
      </template>
    </div>
    <p v-if="pathInfo" class="text-xs text-content-secondary" data-path>{{ pathInfo }}</p>
    <p v-else-if="finding" class="text-xs text-content-secondary" data-export-ignore data-path-hint>{{ findHint }}</p>

    <!-- 搜尋結果：點一筆選取並移到畫面中央 -->
    <div v-if="query.trim()" class="flex flex-col gap-1 text-xs" data-match-panel>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 pointer-coarse:gap-y-2">
        <span class="font-medium text-content-primary" data-match-count>{{ matches.length ? i18n.network.matchCount(matches.length) : i18n.network.noMatch(query.trim()) }}</span>
        <button type="button" class="ng-link touch-target" data-export-ignore data-clear-search @click="setQuery('')">{{ i18n.network.clearSearch }}</button>
      </div>
      <ul v-if="matches.length" class="flex flex-wrap gap-1 pointer-coarse:gap-y-2">
        <li v-for="m in matches.slice(0, MAX_MATCHES)" :key="m.id">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
            :aria-pressed="selectedId === m.id"
            :aria-label="i18n.network.matchLabel(m.label, matchDetail(m))"
            :data-match-row="m.id"
            @click="goToMatch(m)"
          >
            <span class="h-2 w-2 shrink-0 rounded-full" :style="{ background: groupColor(m.group ?? '') }" aria-hidden="true" />
            <span class="text-content-primary">{{ m.label }}</span>
            <span class="tabular-nums text-content-tertiary">{{ i18n.network.degree(m.degree) }}</span>
          </button>
        </li>
      </ul>
      <span v-if="matches.length > MAX_MATCHES" class="text-content-tertiary" data-more-matches>{{ i18n.network.moreMatches(matches.length - MAX_MATCHES) }}</span>
    </div>

    <!-- 給螢幕閱讀器的資料表：每一條連線 -->
    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.network.title }}{{ tableNote }}</caption>
        <thead>
          <tr><th scope="col">{{ i18n.network.source }}</th><th scope="col">{{ i18n.network.target }}</th><th scope="col">{{ i18n.network.weight }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="l in tableRows" :key="`t${l.index}`"><td>{{ l.source.label }}</td><td>{{ l.target.label }}</td><td>{{ fmt(l.value) }}</td></tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { zoomFactor } from './utils/keyZoom'
import { AS_TYPED, isImeKey, isShortcut, vValue } from '../shared/typing'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTableRows } from './composables/useTableRows'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { resolveCanvasColor, wheelModifierPressed, type WheelZoomModifier } from './utils/largeData'
import {
  buildNetwork,
  createNetworkSimulation,
  fitTransform,
  networkBounds,
  placeLabels,
  searchNetwork,
  shortestPath,
  trimSegment,
  type NetworkGraphData,
  type NetworkLink,
  type NetworkLinkInput,
  type NetworkNode,
  type NetworkNodeInput,
} from './utils/network'
import { clipNames } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'

/**
 * NetworkGraph —— 關係圖（力導向網路圖）
 *
 * 用途：設備與子系統的相依關係、物料共用、人員協作、警報之間的關聯。節點大小 = 數值（或連線數）、
 * 線寬 = 權重、顏色 = 群組（同群組會聚在一起）。
 *
 * - 滑過 / 點選節點：高亮它與相鄰節點、其他淡化；點選後 Shift + 點另一個節點，或打開「找最短路徑」依序點兩個節點：顯示兩者間最短路徑
 * - 拖曳節點：鄰居跟著調整，放開後釘住（雙擊放開）；拖曳空白處平移、Ctrl + 滾輪縮放、按鈕放大縮小與全覽
 * - 點圖例隱藏某個群組；節點多時（canvasThreshold）改用 Canvas 繪製
 * - 鍵盤：Tab 進入後方向鍵依連線數順序移動、Enter 選取、Escape 取消、Alt + 方向鍵搬動節點（加 Shift 一次多搬一點）、
 *   Delete 放開釘住的節點；放大後走到畫面外的節點，畫面會跟過去。附隱藏的資料表給螢幕閱讀器
 */

interface NetworkGraphProps {
  nodes: NetworkNodeInput[]
  links: NetworkLinkInput[]
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 有方向（畫箭頭；重複連線依方向分開合併） */
  directed?: boolean
  /** 節點大小依據：auto = 有 value 用 value，否則用連線數 */
  sizeBy?: 'auto' | 'value' | 'degree' | 'none'
  /** 節點半徑範圍 [最小, 最大] */
  nodeSize?: [number, number]
  /** 線寬範圍 [最小, 最大] */
  linkWidth?: [number, number]
  /** 名稱：auto = 大節點、放大或高亮時顯示 */
  labels?: 'auto' | 'always' | 'never'
  /** 群組顏色（沒給的用類別色） */
  groupColors?: Record<string, string>
  /** 同群組聚集的力道（0 不聚集） */
  groupPull?: number
  /** 連線基本長度 */
  linkDistance?: number
  /** 版面計算次數 */
  iterations?: number
  /** 節點數超過時改用 Canvas */
  canvasThreshold?: number
  /** 選取的節點（v-model:selected） */
  selected?: string | null
  /** 滾輪縮放要按住的鍵 */
  wheelZoomModifier?: WheelZoomModifier
  /** v-model:highlight：搜尋關鍵字；名稱（或 id）包含它的節點加框、其他淡化，下方列出結果 */
  highlight?: string
  /** 顯示搜尋框 */
  searchable?: boolean
  /** 數值格式 */
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
}

const i18n = useLocale()
const props = withDefaults(defineProps<NetworkGraphProps>(), {
  width: 720,
  height: 440,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  directed: false,
  sizeBy: 'auto',
  nodeSize: () => [4, 16],
  linkWidth: () => [1, 6],
  labels: 'auto',
  groupColors: () => ({}),
  groupPull: 0.08,
  linkDistance: 50,
  iterations: 300,
  canvasThreshold: 400,
  selected: null,
  wheelZoomModifier: 'ctrl',
  highlight: '',
  searchable: true,
  valueFormat: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'node-click', node: { id: string; label: string; group: string | null; value: number; degree: number }): void
  (e: 'update:selected', id: string | null): void
  /** 搜尋關鍵字改變（輸入、清除、Esc） */
  (e: 'update:highlight', query: string): void
  /** Shift + 點選找到的最短路徑（不連通時為 null） */
  (e: 'path', path: string[] | null): void
  /** 端點不存在、自己連自己而略過的連線 */
  (e: 'dropped-links', links: NetworkLinkInput[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const uid = useId()
const iconBtn =
  'inline-flex h-7 w-7 items-center justify-center rounded-md border border-stroke-default bg-surface-primary text-content-secondary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const containerRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: () => (hoverId.value = null), marks: '[data-node], [data-label-of], canvas', data: () => [props.nodes, props.links] })
/** 外框 border 各 1px */
/** 上下（左右）的框線。🔧 autoResize 量到的已經不含框線，再扣的話容器沒有固定高度時會越縮越小 */
const border = computed(() => (props.autoResize ? 0 : 2))
const viewW = computed(() => Math.max(40, effectiveWidth.value - border.value))
const viewH = computed(() => Math.max(40, effectiveHeight.value - border.value))

// ---- 資料與版面 ----
const graph = shallowRef(buildNetwork([], []))
/** 位置改變時 +1（d3 直接改節點物件，Vue 看不到） */
const version = ref(0)
let sim: d3.Simulation<NetworkNode, NetworkLink> | null = null

const sizeMode = computed(() => (props.sizeBy !== 'auto' ? props.sizeBy : props.nodes.some((n) => Number.isFinite(n.value)) ? 'value' : 'degree'))
const radiusScale = computed(() => {
  const g = graph.value
  const metric = (n: NetworkNode) => (sizeMode.value === 'value' ? n.value : n.degree)
  const max = d3.max(g.nodes, metric) ?? 0
  const [r0, r1] = props.nodeSize
  if (sizeMode.value === 'none' || !(max > 0)) return () => (r0 + r1) / 2.5
  const s = d3.scaleSqrt().domain([0, max]).range([r0, r1])
  return (n: NetworkNode) => s(metric(n))
})
const radius = (n: NetworkNode) => radiusScale.value(n)

/** 上一次排好的節點位置（資料一時是空的不算） */
let placed = new Map<string, NetworkNode>()
/** 上一次排版時的設定、有哪些節點與連線 */
let built = { config: '', parts: new Set<string>() }
const linkKey = (l: NetworkLink) => [l.source.id, l.target.id].sort().join('\u0000')

function rebuild(): void {
  sim?.stop()
  const g = buildNetwork(props.nodes, props.links, props.directed)
  graph.value = g
  if (g.dropped.length) void nextTick(() => emit('dropped-links', g.dropped))
  // 重新載入時常常先清空：位置與畫面都留著，回來時才接得上
  if (!g.nodes.length) return
  sim = createNetworkSimulation(g, { width: viewW.value, height: viewH.value, radius: radiusScale.value, linkDistance: props.linkDistance, groupPull: props.groupPull })
  const config = JSON.stringify([viewW.value, viewH.value, props.directed, props.linkDistance, props.groupPull, props.sizeBy, props.nodeSize])
  const parts = new Set([...g.nodes.map((n) => n.id), ...g.links.map(linkKey)])
  // 保留舊位置與釘住的節點
  const fresh: NetworkNode[] = []
  const kept: NetworkNode[] = []
  for (const n of g.nodes) {
    const o = placed.get(n.id)
    if (o) Object.assign(n, { x: o.x, y: o.y, vx: o.vx, vy: o.vy, fx: o.fx, fy: o.fy })
    ;(o ? kept : fresh).push(n)
  }
  const changed = [...parts].filter((p) => !built.parts.has(p)).length + [...built.parts].filter((p) => !parts.has(p)).length
  const anew = kept.length <= g.nodes.length / 2
  const resettle = config !== built.config || changed > parts.size / 4
  if (anew) sim.alpha(1).tick(props.iterations)
  else if (resettle) sim.alpha(0.3).tick(Math.min(60, props.iterations))
  // 🔧 資料定時更新時不重排（原本數值一變、甚至內容完全一樣，整張圖都會挪動）：只多了幾個時，讓新的自己找位置
  else if (fresh.length) settleFresh(sim, g, kept, fresh)
  // 使用者還沒自己平移 / 縮放：重排後都重新全覽（例如 autoResize 量到實際大小後）
  if (!userView.value && (anew || resettle || changed)) fit()
  placed = g.byId
  built = { config, parts }
  checkPath(g)
  version.value++
}
/** 原本的節點不動，新的從相連的節點旁邊開始找位置 */
function settleFresh(s: NonNullable<typeof sim>, g: NetworkGraphData, kept: NetworkNode[], fresh: NetworkNode[]): void {
  const pins = kept.map((n) => ({ n, fx: n.fx, fy: n.fy }))
  for (const n of kept) Object.assign(n, { fx: n.x, fy: n.y })
  for (const n of fresh) {
    const near = kept.filter((k) => g.neighbors.get(n.id)!.has(k.id))
    if (near.length) Object.assign(n, { x: d3.mean(near, (k) => k.x)! + radius(n), y: d3.mean(near, (k) => k.y)! + radius(n) })
  }
  s.alpha(1).tick(Math.min(120, props.iterations))
  for (const { n, fx, fy } of pins) Object.assign(n, { fx, fy, vx: 0, vy: 0 })
}
/** 高亮的路徑斷了（少了節點或連線），或原本沒有路徑：重找一次 */
function checkPath(g: NetworkGraphData): void {
  const p = pathIds.value
  if (!pathEnds.value || p?.every((id, i) => (i ? g.neighbors.get(p[i - 1])?.has(id) : g.byId.has(id)))) return
  const found = shortestPath(g, ...pathEnds.value)
  if (!p && !found) return
  pathIds.value = found
  emit('path', found)
}
onBeforeUnmount(() => sim?.stop())

// ---- 顯示 ----
const hiddenGroups = ref(new Set<string>())
function toggleGroup(g: string): void {
  const next = new Set(hiddenGroups.value)
  if (next.has(g)) next.delete(g)
  else next.add(g)
  hiddenGroups.value = next
}
const visible = (n: NetworkNode) => n.group === null || !hiddenGroups.value.has(n.group)
const shownNodes = computed(() => {
  void version.value
  // 大的先畫、小的疊在上面（才點得到）
  return graph.value.nodes.filter(visible).sort((a, b) => radius(b) - radius(a))
})
const shownLinks = computed(() => {
  void version.value
  return graph.value.links.filter((l) => visible(l.source) && visible(l.target))
})
const useCanvas = computed(() => graph.value.nodes.length > props.canvasThreshold)

function groupColor(g: string): string {
  const i = graph.value.groups.indexOf(g)
  return props.groupColors[g] ?? (i < chartPalette.categorical.length ? chartPalette.categorical[i] : chartPalette.other)
}
const nodeColor = (n: NetworkNode) => n.color ?? (n.group !== null ? groupColor(n.group) : chartPalette.primary)
const maxLinkValue = computed(() => d3.max(graph.value.links, (l) => l.value) ?? 1)
function linkStroke(l: NetworkLink): number {
  const [w0, w1] = props.linkWidth
  const min = d3.min(graph.value.links, (x) => x.value) ?? 0
  if (maxLinkValue.value === min) return (w0 + w1) / 4 + w0 / 2
  return w0 + ((w1 - w0) * l.value) / maxLinkValue.value
}
function linkCoords(l: NetworkLink) {
  const [x1, y1, x2, y2] = props.directed ? trimSegment(l.source.x, l.source.y, l.target.x, l.target.y, radius(l.source), radius(l.target) + 1) : [l.source.x, l.source.y, l.target.x, l.target.y]
  return { x1, y1, x2, y2 }
}

// ---- 高亮：滑過 > 鍵盤焦點 > 選取；路徑另外標 ----
const hoverId = ref<string | null>(null)
// 滑到的節點不在了（資料更新）
watch(
  () => hoverId.value !== null && !graph.value.byId.has(hoverId.value),
  (gone) => {
    if (gone) hoverId.value = null
  },
  { flush: 'post' }
)
/** 選取的節點；這批資料裡沒有時不算，但記著 */
const selectedId = usePresent(ref<string | null>(props.selected), () => [...graph.value.byId.keys()])
watch(
  () => props.selected,
  (v) => (selectedId.value = v)
)
// ---- 搜尋 ----
const MAX_MATCHES = 12
const query = ref(props.highlight ?? '')
watch(
  () => props.highlight,
  (q) => (query.value = q ?? '')
)
const searching = computed(() => !!query.value.trim())
const matches = computed(() => searchNetwork(shownNodes.value, query.value))
const matchIds = computed(() => new Set(matches.value.map((n) => n.id)))
const matchDetail = (n: NetworkNode) =>
  [...(n.group !== null ? [i18n.value.network.group(n.group)] : []), i18n.value.network.degree(n.degree)].join(i18n.value.network.separator)
/** 有字才清掉；空的時候放行，外面的對話框才關得掉 */
function onSearchEscape(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (!query.value) return
  event.preventDefault()
  event.stopPropagation()
  setQuery('')
}
function setQuery(q: string): void {
  query.value = q
  emit('update:highlight', q)
  void nextTick(() => {
    const t = q.trim()
    announcement.value = t ? (matches.value.length ? i18n.value.network.matchCount(matches.value.length) : i18n.value.network.noMatch(t)) : ''
  })
}
/** 選取節點並把畫面移到它（縮放倍率不變） */
function centerOn(n: NetworkNode): void {
  userView.value = true
  const k = view.value.k
  view.value = { k, x: viewW.value / 2 - n.x * k, y: viewH.value / 2 - n.y * k }
}
function goToMatch(n: NetworkNode): void {
  if (selectedId.value !== n.id) select(n.id)
  centerOn(n)
  kbId.value = n.id
  announcement.value = nodeAria(n)
}

const pathIds = ref<string[] | null>(null)
/** 找的是哪兩個節點之間的路徑 */
const pathEnds = shallowRef<[string, string] | null>(null)
function findPath(from: string, to: string): string[] | null {
  pathEnds.value = [from, to]
  pathIds.value = shortestPath(graph.value, from, to)
  return pathIds.value
}
const pathSet = computed(() => (pathIds.value ? new Set(pathIds.value) : null))
const pathLinks = computed(() => {
  const p = pathIds.value
  if (!p) return null
  const keys = new Set<string>()
  for (let i = 1; i < p.length; i++) keys.add([p[i - 1], p[i]].sort().join('\u0000'))
  return keys
})
const focusId = computed(() => hoverId.value ?? selectedId.value)
const focusSet = computed(() => {
  const id = focusId.value
  if (!id || !graph.value.byId.has(id)) return null
  return new Set([id, ...graph.value.neighbors.get(id)!])
})
function linkActive(l: NetworkLink): boolean {
  if (pathLinks.value) return pathLinks.value.has(linkKey(l))
  const id = focusId.value
  return !!id && (l.source.id === id || l.target.id === id)
}
function linkOpacity(l: NetworkLink): number {
  if (pathLinks.value) return pathLinks.value.has(linkKey(l)) ? 0.9 : 0.06
  if (!focusSet.value && searching.value) return matchIds.value.has(l.source.id) || matchIds.value.has(l.target.id) ? 0.45 : 0.06
  if (!focusSet.value) return 0.45
  return linkActive(l) ? 0.85 : 0.06
}
function nodeOpacity(n: NetworkNode): number {
  if (pathSet.value) return pathSet.value.has(n.id) ? 1 : 0.2
  if (!focusSet.value && searching.value) return matchIds.value.has(n.id) ? 1 : 0.2
  return !focusSet.value || focusSet.value.has(n.id) ? 1 : 0.2
}
const LABEL_SIZE = 11
/** 沒有滑到、選取時，縮放 k 倍夠不夠大、要不要寫名稱 */
const labelledAt = (n: NetworkNode, k: number) => props.labels === 'always' || (props.labels === 'auto' && (radius(n) * k >= 9 || k >= 1.6))
/** 名稱最寬 max 時每個節點寫什麼：前面都一樣的名稱，截短後仍分得出是哪一個 */
const clippedLabels = computed(() => {
  const nodes = graph.value.nodes
  const done = new Map<number, Map<string, string>>()
  // ✅ 同樣寬只算一次；節點移動時不重算
  return (max: number) => {
    let found = done.get(max)
    if (!found) {
      const texts = clipNames(nodes.map((n) => n.label), max, { size: LABEL_SIZE })
      done.set(max, (found = new Map(nodes.map((n, i) => [n.id, texts[i]]))))
    }
    return found
  }
})
/** 🔧 名稱最寬 96px（放大時多一點，每 0.25 倍一級），太長的會蓋住旁邊的節點；滑到的、選取的寫完整 */
const labelAt = (n: NetworkNode, k: number, share = 1) => clippedLabels.value(96 * Math.max(1, Math.floor(k * 4) / 4) * share).get(n.id) ?? n.label
const zoomK = computed(() => view.value.k)
/** 🔧 名稱互相壓到時大的節點優先，其他的改寫在節點上面、寫短一點，還是放不下就先不寫（放大後就寫得下了） */
const roomyLabels = computed(() => {
  const k = zoomK.value
  const texts = (n: NetworkNode) =>
    [1, 0.7, 0.5, 0.35].map((share) => {
      const text = labelAt(n, k, share)
      return { text, w: estimateTextWidth(text, LABEL_SIZE) + 4 }
    })
  return placeLabels(
    shownNodes.value.map((n) => ({ id: n.id, x: n.x * k, y: n.y * k, r: radius(n) * k, texts: labelledAt(n, k) ? texts(n) : [] })),
    LABEL_SIZE + 2
  )
})
function labelShown(n: NetworkNode): boolean {
  if (props.labels === 'never') return false
  return props.labels === 'always' || roomyLabels.value.has(n.id) || !!focusSet.value?.has(n.id) || !!pathSet.value?.has(n.id) || matchIds.value.has(n.id)
}
const labelText = (n: NetworkNode) => (n.id === hoverId.value || n.id === selectedId.value || n.id === keyboardFocus.value ? n.label : (roomyLabels.value.get(n.id)?.text ?? labelAt(n, zoomK.value)))
/** 名稱的基線離節點中心多高（圖上的單位） */
const labelY = (n: NetworkNode) => (roomyLabels.value.get(n.id)?.above ? -(radius(n) + 4 / zoomK.value) : radius(n) + LABEL_SIZE / zoomK.value)
/** 名稱占的範圍（圖上的單位）。滑到時名稱會寫完整，範圍不跟著變大，才指得到旁邊的節點 */
const labelBoxes = computed(() =>
  shownNodes.value.flatMap((node) => {
    const spot = roomyLabels.value.get(node.id)
    if (!spot) return []
    const [w, h] = [estimateTextWidth(spot.text, LABEL_SIZE) + 4, LABEL_SIZE + 2].map((px) => px / zoomK.value)
    return [{ node, w, h, x: node.x - w / 2, y: spot.above ? node.y - radius(node) - h : node.y + radius(node) }]
  }),
)

/** 畫出來直徑不到 24px 的節點：按得到的範圍補到 24px（WCAG 2.5.8） */
const smallNodes = computed(() => shownNodes.value.filter((n) => radius(n) * zoomK.value < 12))

// ---- 文字 ----
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
function nodeLines(n: NetworkNode): string[] {
  const s = i18n.value.network
  const lines = [n.label]
  if (n.group !== null) lines.push(s.group(n.group))
  lines.push(s.degree(n.degree))
  if (sizeMode.value === 'value') lines.push(s.value(fmt(n.value)))
  return lines
}
const nodeAria = (n: NetworkNode) => [...nodeLines(n), ...(n.fx != null ? [i18n.value.network.pinned] : [])].join(i18n.value.network.separator)
const ariaLabel = computed(() => i18n.value.network.ariaLabel(props.title || i18n.value.network.title, graph.value.nodes.length, graph.value.links.length))
/** 節點可以用鍵盤走的那一種（沒有太多節點） */
const svgLabel = computed(() => ariaLabel.value + i18n.value.chart.clauseSeparator + i18n.value.chart.zoomKeys)
const vTip = useTooltipFit()
/** 給螢幕閱讀器的表格 */
const { list: tableRows, note: tableNote } = useTableRows(() => graph.value.links)
useKeepFocus()
const tip = computed(() => {
  void version.value
  const id = hoverId.value
  const n = id ? graph.value.byId.get(id) : undefined
  if (!n || dragging.value) return null
  const v = view.value
  return { lines: nodeLines(n), style: tooltipPlacement(v.x + n.x * v.k + radius(n) * v.k, v.y + n.y * v.k, viewW.value, viewH.value) }
})
const pathInfo = computed(() => {
  const p = pathIds.value
  const s = i18n.value.network
  // 🔧 沒有路徑時畫面上原本什麼都沒有，像是沒點到
  if (!p) return pathEnds.value?.every((id) => graph.value.byId.has(id)) ? s.noPath : ''
  return s.pathText(p.map((id) => graph.value.byId.get(id)?.label ?? id).join(' → '), p.length - 1)
})

// ---- 縮放與平移 ----
const view = ref({ k: 1, x: 0, y: 0 })
/** 使用者自己平移或縮放過（之後重新排版不自動全覽） */
const userView = ref(false)
function fit(): void {
  userView.value = false
  const nodes = graph.value.nodes.filter(visible)
  const fitted = (half?: (n: NetworkNode) => number) => fitTransform(networkBounds(nodes, radius, half), viewW.value, viewH.value)
  let v = fitted()
  // 🔧 名稱比節點寬：最外面的節點要連名稱一起留位置。名稱的大小不跟著縮放，所以縮小後再算一次（四次就收斂）
  for (let i = 0; i < 4; i++) {
    const k = v.k
    v = fitted((n) => (labelledAt(n, k) ? (estimateTextWidth(labelAt(n, k), LABEL_SIZE) / 2 - 20) / k : 0))
  }
  view.value = v
}
function zoomBy(factor: number, cx = viewW.value / 2, cy = viewH.value / 2): void {
  const v = view.value
  userView.value = true
  const k = Math.max(0.1, Math.min(8, v.k * factor))
  const r = k / v.k
  view.value = { k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }
}
const zoomButtons = computed(() => [
  { icon: 'add', label: i18n.value.network.zoomIn, run: () => zoomBy(1.3) },
  { icon: 'remove', label: i18n.value.network.zoomOut, run: () => zoomBy(1 / 1.3) },
  { icon: 'fit_screen', label: i18n.value.network.fit, run: fit },
])
function localPoint(e: { clientX: number; clientY: number }): [number, number] {
  const r = (canvasRef.value ?? containerRef.value)?.getBoundingClientRect()
  return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)]
}
const toGraph = (px: number, py: number): [number, number] => [(px - view.value.x) / view.value.k, (py - view.value.y) / view.value.k]
function onWheel(e: WheelEvent): void {
  if (!wheelModifierPressed(e, props.wheelZoomModifier)) return
  e.preventDefault()
  const [px, py] = localPoint(e)
  zoomBy(Math.exp(-e.deltaY * 0.002), px, py)
}

// ---- 拖曳：節點（鄰居跟著動、放開後釘住）或空白處（平移） ----
type Pan = { kind: 'pan'; x: number; y: number; view: { k: number; x: number; y: number }; user: boolean }
/** before：所有節點原本的位置（拖一個，鄰居也會被拉走）。記編號：拖到一半資料更新時節點物件會換掉 */
type NodeDrag = { kind: 'node'; id: string; before: Map<string, Partial<NetworkNode>> }
const dragging = ref(false)
const { onPointerdown, consumeClick } = usePointerDrag<Pan | NodeDrag>({
  start: (e) => {
    const { node: id, labelOf, hitOf } = (e.currentTarget as SVGElement).dataset
    const node = useCanvas.value ? nodeAt(...localPoint(e)) : graph.value.byId.get(id ?? labelOf ?? hitOf ?? '')
    if (!node) return { kind: 'pan', x: e.clientX, y: e.clientY, view: view.value, user: userView.value }
    return { kind: 'node', id: node.id, before: new Map(graph.value.nodes.map(({ id, x, y, vx, vy, fx, fy }) => [id, { x, y, vx, vy, fx, fy }])) }
  },
  move: (e, d) => {
    dragging.value = true
    if (d.kind === 'pan') {
      userView.value = true
      view.value = { ...view.value, x: d.view.x + e.clientX - d.x, y: d.view.y + e.clientY - d.y }
      return
    }
    const node = graph.value.byId.get(d.id)
    if (!node) return
    place(node, ...toGraph(...localPoint(e)))
  },
  end: () => {
    dragging.value = false
  },
  // Canvas 沒有節點元素可以收 click
  press: (e, d) => {
    if (!useCanvas.value) return
    const node = d.kind === 'node' ? graph.value.byId.get(d.id) : null
    if (node) activate(node, e.shiftKey)
    else if (d.kind === 'pan') select(null)
  },
  cancel: (d) => {
    dragging.value = false
    if (d.kind === 'pan') {
      view.value = d.view
      userView.value = d.user
    } else {
      for (const n of graph.value.nodes) Object.assign(n, d.before.get(n.id))
      version.value++
    }
  },
})
/** 把節點放到這裡並釘住，鄰居跟著動 */
function place(n: NetworkNode, x: number, y: number): void {
  Object.assign(n, { x, y, fx: x, fy: y })
  sim?.alpha(0.25).tick(3)
  version.value++
}
function unpin(n: NetworkNode): void {
  n.fx = null
  n.fy = null
  sim?.alpha(0.3).tick(30)
  version.value++
}

// ---- 選取與路徑 ----
function select(id: string | null): void {
  selectedId.value = id
  pathIds.value = pathEnds.value = null
  emit('update:selected', id)
}
/** 找最短路徑：打開時點節點就等於按住 Shift 點 */
const finding = ref(false)
/** 下一步要點什麼 */
const findHint = computed(() => {
  const from = selectedId.value === null ? undefined : graph.value.byId.get(selectedId.value)
  return from ? i18n.value.network.pathEnd(from.label) : i18n.value.network.pathStart
})
function toggleFinding(): void {
  finding.value = !finding.value
  if (finding.value) announcement.value = pathInfo.value || findHint.value
}
function activate(n: NetworkNode, shift: boolean): void {
  if ((shift || finding.value) && selectedId.value && selectedId.value !== n.id) {
    emit('path', findPath(selectedId.value, n.id))
    announcement.value = pathInfo.value
    return
  }
  select(selectedId.value === n.id ? null : n.id)
  if (finding.value) announcement.value = findHint.value
  emit('node-click', { id: n.id, label: n.label, group: n.group, value: n.value, degree: n.degree })
}
function onNodeClick(e: MouseEvent, n: NetworkNode): void {
  if (consumeClick()) return
  activate(n, e.shiftKey)
}

// ---- Canvas（大量節點） ----
function nodeAt(px: number, py: number): NetworkNode | null {
  const [gx, gy] = toGraph(px, py)
  let best: NetworkNode | null = null
  let bestD = Infinity
  for (const n of shownNodes.value) {
    const d = Math.hypot(n.x - gx, n.y - gy)
    if (d <= Math.max(radius(n) + 3 / view.value.k, 12 / view.value.k) && d < bestD) {
      best = n
      bestD = d
    }
  }
  return best ?? labelBoxes.value.find((b) => gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h)?.node ?? null
}
function onCanvasHover(e: MouseEvent): void {
  if (dragging.value) return
  hoverId.value = nodeAt(...localPoint(e))?.id ?? null
}
function onCanvasDblClick(e: MouseEvent): void {
  const n = nodeAt(...localPoint(e))
  if (n) unpin(n)
}
const themeTick = ref(0)
let themeObserver: MutationObserver | null = null
function draw(): void {
  const canvas = canvasRef.value
  if (!useCanvas.value || !canvas) return
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const w = viewW.value
  const h = viewH.value
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const cache = new Map<string, string>()
  const resolve = (c: string) => cache.get(c) ?? (cache.set(c, resolveCanvasColor(c, containerRef.value)), cache.get(c)!)
  const v = view.value
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.translate(v.x, v.y)
  ctx.scale(v.k, v.k)
  ctx.lineCap = 'round'
  for (const l of shownLinks.value) {
    ctx.globalAlpha = linkOpacity(l)
    ctx.strokeStyle = resolve(linkActive(l) ? chartTheme.text : chartTheme.axis)
    ctx.lineWidth = linkStroke(l) / v.k
    ctx.beginPath()
    ctx.moveTo(l.source.x, l.source.y)
    ctx.lineTo(l.target.x, l.target.y)
    ctx.stroke()
  }
  for (const n of shownNodes.value) {
    ctx.globalAlpha = nodeOpacity(n)
    ctx.fillStyle = resolve(nodeColor(n))
    ctx.beginPath()
    ctx.arc(n.x, n.y, radius(n), 0, Math.PI * 2)
    ctx.fill()
    if (selectedId.value === n.id || pathSet.value?.has(n.id) || matchIds.value.has(n.id)) {
      ctx.strokeStyle = resolve(chartTheme.accent)
      ctx.lineWidth = 2 / v.k
      ctx.beginPath()
      ctx.arc(n.x, n.y, radius(n) + 4 / v.k, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = resolve(chartTheme.text)
  ctx.textAlign = 'center'
  ctx.font = `${LABEL_SIZE / v.k}px sans-serif`
  for (const n of shownNodes.value) if (labelShown(n)) ctx.fillText(labelText(n), n.x, n.y + labelY(n))
}
watch([useCanvas, shownNodes, shownLinks, view, hoverId, selectedId, pathIds, matchIds, themeTick, viewW, viewH], () => nextTick(draw), { flush: 'post' })
onMounted(() => {
  nextTick(draw)
  if (typeof MutationObserver !== 'undefined') themeObserver = new MutationObserver(() => themeTick.value++)
  themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
})
onBeforeUnmount(() => themeObserver?.disconnect())

// ---- 鍵盤：方向鍵依連線數順序移動（同數量依名稱） ----
const nodeEls = new Map<string, SVGGElement>()
function setNodeEl(id: string, el: SVGGElement | null): void {
  if (el) nodeEls.set(id, el)
  else nodeEls.delete(id)
}
const order = computed(() => [...shownNodes.value].sort((a, b) => b.degree - a.degree || a.label.localeCompare(b.label)))
const kbId = ref<string | null>(null)
const keyboardFocus = ref<string | null>(null)
const announcement = ref('')
const tabStop = computed(() => (kbId.value && order.value.some((n) => n.id === kbId.value) ? kbId.value : (order.value[0]?.id ?? null)))
/** 放大、平移之後，用鍵盤走到畫面外的節點：移進畫面 */
function keepInView(n: NetworkNode): void {
  if (!userView.value) return
  const { k, x, y } = view.value
  // 連下面的名稱一起看得到
  const pad = radius(n) * k + 20
  const shift = (at: number, size: number) => (at < pad ? pad - at : at > size - pad ? size - pad - at : 0)
  const dx = shift(n.x * k + x, viewW.value)
  const dy = shift(n.y * k + y, viewH.value)
  if (dx || dy) view.value = { k, x: x + dx, y: y + dy }
}
function onNodeFocus(e: FocusEvent, n: NetworkNode): void {
  kbId.value = n.id
  keyboardFocus.value = isKeyboardFocus(e) ? n.id : null
  if (keyboardFocus.value) keepInView(n)
  hoverId.value = n.id
  const nbs = [...graph.value.neighbors.get(n.id)!].map((id) => graph.value.byId.get(id)!.label)
  announcement.value = `${nodeAria(n)}${i18n.value.network.separator}${i18n.value.network.neighbors(nbs.join(i18n.value.network.listSeparator))}`
}
function onNodeBlur(): void {
  keyboardFocus.value = null
  hoverId.value = null
}
const MOVES: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
/** Alt + 方向鍵：跟拖曳一樣搬動節點並釘住；不會搬到畫面外面 */
function nudge(n: NetworkNode, [dx, dy]: [number, number], px: number): void {
  const step = px / view.value.k
  const [x0, y0] = toGraph(0, 0)
  const [x1, y1] = toGraph(viewW.value, viewH.value)
  const r = radius(n) + 6 / view.value.k
  const go = (at: number, by: number, lo: number, hi: number) => (by < 0 ? Math.min(at, Math.max(lo + r, at + by)) : by > 0 ? Math.max(at, Math.min(hi - r, at + by)) : at)
  place(n, go(n.x, dx * step, x0, x1), go(n.y, dy * step, y0, y1))
  announcement.value = nodeAria(n)
}
function onNodeKey(e: KeyboardEvent, n: NetworkNode): void {
  if (e.altKey && !e.ctrlKey && !e.metaKey && MOVES[e.key]) {
    e.preventDefault()
    nudge(n, MOVES[e.key], e.shiftKey ? 50 : 10)
    return
  }
  if (isShortcut(e)) return
  const zoom = zoomFactor(e.key)
  if (zoom !== null) {
    e.preventDefault()
    // 以這個節點為中心：縮放後它還在原來的位置
    if (Number.isFinite(zoom)) zoomBy(1 / zoom, n.x * view.value.k + view.value.x, n.y * view.value.k + view.value.y)
    else fit()
    announcement.value = Number.isFinite(zoom) ? `${Math.round(view.value.k * 100)}%` : i18n.value.chart.zoomedOut
    return
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && n.fx != null) {
    e.preventDefault()
    unpin(n)
    announcement.value = nodeAria(n)
    return
  }
  const list = order.value
  const i = list.indexOf(n)
  let next: NetworkNode | undefined
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = list[i + 1]
  else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = list[i - 1]
  else if (e.key === 'Home') next = list[0]
  else if (e.key === 'End') next = list[list.length - 1]
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    activate(n, e.shiftKey)
    return
  } else if (e.key === 'Escape') {
    if (selectedId.value !== null || pathEnds.value) select(null)
    else if (finding.value) finding.value = false
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  if (!next) return
  kbId.value = next.id
  const id = next.id
  void nextTick(() => nodeEls.get(id)?.focus())
}

// 🔧 每個欄位都讀過，直接改某個節點的名稱、數值也會更新（原本要換一個新的陣列）
const nodeRows = computed(() => props.nodes.map((n) => ({ ...n })))
const linkRows = computed(() => props.links.map((l) => ({ ...l })))
// 宣告都完成後才第一次排版（rebuild 會用到上面的 view、hiddenGroups）
watch([nodeRows, linkRows, () => props.directed, viewW, viewH, () => props.linkDistance, () => props.groupPull, () => props.sizeBy, () => props.nodeSize], rebuild, {
  immediate: true,
})

defineExpose({
  /** 縮放到看得到全部節點 */
  fit,
  /** 放大（> 1）或縮小（< 1） */
  zoomBy,
  /** 兩個節點間最短路徑並高亮；不連通時回傳 null */
  showPath: findPath,
  /** 重新排版（清掉釘住的位置） */
  relayout: () => {
    placed = new Map()
    rebuild()
  },
  /** 目前的節點與連線（含位置） */
  graph: () => graph.value,
  /** 目前的縮放與位移（畫面座標 = 節點座標 × k + x / y） */
  view: () => view.value,
  /** 搜尋名稱（同 v-model:highlight） */
  search: (q: string) => setQuery(q),
  /** 清除搜尋 */
  clearSearch: () => setQuery(''),
  /** 目前的搜尋結果 */
  matches: () => matches.value,
  /** 選取某個節點並移到畫面中央 */
  focusNode: (id: string) => {
    const n = graph.value.byId.get(id)
    if (n) goToMatch(n)
  },
})
</script>

<style scoped>
.ng-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .ng-link:hover {
    text-decoration: underline;
  }
}
.ng-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
