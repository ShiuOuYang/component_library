<template>
  <div ref="containerRef" class="dendrogram-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="cut !== null && root" class="inline-flex items-center gap-1 tabular-nums" data-cluster-count>
        <button
          type="button"
          class="dg-step rounded border border-stroke-default px-1.5 leading-4 text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-40 aria-disabled:opacity-40 touch-target pointer-coarse:min-w-control-xs"
          :aria-label="t.fewer"
          v-disabled="clusterList.length <= 1"
          data-export-ignore
          data-clusters-dec
          @click="stepClusters(-1)"
        >−</button>
        <!-- 寬度照最多群時留：連續按 ＋ 時按鈕不會移位 -->
        <span class="text-center font-semibold text-content-primary" :style="{ minWidth: `${Math.ceil(estimateTextWidth(t.clusters(leaves.length), 12))}px` }">{{ t.clusters(clusterList.length) }}</span>
        <button
          type="button"
          class="dg-step rounded border border-stroke-default px-1.5 leading-4 text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-40 aria-disabled:opacity-40 touch-target pointer-coarse:min-w-control-xs"
          :aria-label="t.more"
          v-disabled="clusterList.length >= leaves.length"
          data-export-ignore
          data-clusters-inc
          @click="stepClusters(1)"
        >+</button>
        <span data-cut-text>{{ t.cutAt(fmt(cut)) }}</span>
      </span>
    </div>
    <div v-if="props.methodSwitchable && root" class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-content-secondary" data-methods>
      <span v-for="g in methodGroups" :key="g.key" class="inline-flex items-center gap-1.5">
        {{ g.label }}
        <span class="inline-flex overflow-hidden rounded-md border border-stroke-light" role="group" :aria-label="g.label">
          <button
            v-for="o in g.options"
            :key="o.value"
            type="button"
            class="border-l border-stroke-light px-2 py-0.5 text-content-secondary first:border-l-0 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle pointer-coarse:py-1.5"
            :aria-pressed="g.value === o.value"
            :data-method="o.value"
            @click="o.pick()"
          >{{ o.label }}</button>
        </span>
      </span>
    </div>

    <p v-if="!root" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        ref="svgRef"
        :width="svgWidth"
        :height="svgHeight"
        class="dg-svg block touch-pan-y touch-pinch-zoom select-none"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 距離軸（下方）與格線 -->
        <g aria-hidden="true">
          <g v-for="tk in xTicks" :key="tk.v">
            <line :x1="tk.x" :x2="tk.x" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" stroke-width="1" shape-rendering="crispEdges" />
            <text :x="tk.x" :y="M.t + plotH + 15" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }" data-x-tick>{{ tk.label }}</text>
          </g>
          <text :x="M.l + plotW" :y="M.t + plotH + 29" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ props.distanceLabel || t.distance }}</text>
        </g>
        <!-- 點距離軸設定切線 -->
        <rect
          :x="M.l"
          :y="M.t + plotH"
          :width="plotW"
          :height="M.b"
          class="dg-axis-hit"
          data-cut-axis
          @pointerdown="onCutDown"
        />

        <!-- 各列：色點、名稱（整列可點選） -->
        <g
          v-for="(lv, li) in leafViews"
          :key="lv.leaf.key"
          :data-leaf="lv.leaf.key"
          :data-cluster="lv.leaf.cluster"
          :data-selected="lv.selected ? '' : undefined"
          :style="{ opacity: lv.dim ? 0.4 : 1 }"
          class="cursor-pointer"
          @click="toggleSelect(li)"
        >
          <rect
            :x="0"
            :y="lv.y - rowH / 2"
            :width="M.l"
            :height="rowH"
            :style="{ fill: curLeaf === li || lv.selected ? chartTheme.surfaceMuted : 'transparent' }"
            data-leaf-hit
            @mouseenter="showLeaf(li)"
          />
          <circle :cx="M.l - 8" :cy="lv.y" r="3.5" :style="{ fill: lv.color }" pointer-events="none" />
          <text
            :x="M.l - 16"
            :y="lv.y"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            :font-weight="curLeaf === li || lv.selected ? 600 : 400"
            :style="{ fill: chartTheme.text }"
            pointer-events="none"
            data-leaf-label
          >{{ lv.label }}</text>
        </g>

        <!-- 樹枝：每個合併節點一條「ㄇ」形線 -->
        <g fill="none">
          <g v-for="nv in nodeViews" :key="nv.node.id" :data-node="nv.node.id" :data-highlighted="nv.highlighted ? '' : undefined">
            <path
              :d="nv.d"
              :style="{ stroke: nv.onPath ? chartTheme.text : nv.color, strokeOpacity: nv.dim ? 0.25 : 1 }"
              :stroke-width="nv.onPath || nv.highlighted ? 2.5 : 1.5"
              pointer-events="none"
            />
            <path :d="nv.d" class="dg-branch-hit" @mouseenter="showNode(nv.node)" />
          </g>
        </g>

        <!-- 切線：可拖曳 -->
        <g v-if="cutX !== null" data-cut-line>
          <line :x1="cutX" :x2="cutX" :y1="M.t - 4" :y2="M.t + plotH + 4" :style="{ stroke: chartTheme.danger }" stroke-width="1.5" stroke-dasharray="5 3" pointer-events="none" />
          <line :x1="cutX" :x2="cutX" :y1="M.t - 4" :y2="M.t + plotH + 4" class="dg-cut-grab" @pointerdown="onCutDown" />
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
        <div
          v-if="tooltipVisible && tooltipData && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 max-w-64 rounded-md border border-stroke-light bg-surface-primary text-content-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <template v-if="tooltipData.kind === 'leaf'">
            <div class="font-semibold text-content-primary">{{ labelText(tooltipData.leaf.key) }}</div>
            <div class="tabular-nums" :style="{ color: colorOf(tooltipData.leaf.cluster) }">{{ t.cluster(tooltipData.leaf.cluster) }}</div>
            <div v-if="tooltipData.leaf.nearest" class="tabular-nums text-content-secondary">
              {{ t.nearest(labelText(tooltipData.leaf.nearest.key), fmt(tooltipData.leaf.nearest.distance)) }}
            </div>
            <dl v-if="fieldRows.length" class="dg-tip-fields mt-0.5 border-t border-stroke-light pt-0.5">
              <template v-for="row in fieldRows" :key="row[0]">
                <dt>{{ row[0] }}</dt>
                <dd>{{ row[1] }}</dd>
              </template>
            </dl>
          </template>
          <template v-else>
            <div class="font-semibold text-content-primary">{{ t.members(tooltipData.node.members.length) }}</div>
            <div class="tabular-nums text-content-secondary">{{ t.mergeHeight(fmt(tooltipData.node.height)) }}</div>
            <div class="mt-0.5 text-content-secondary">{{ memberText(tooltipData.node.members) }}</div>
          </template>
        </div>
      </slot>
    </div>
    <p v-if="qualityText" class="flex flex-wrap items-center gap-x-2 text-xs tabular-nums text-content-secondary" data-quality>
      <span>{{ qualityText }}</span>
      <button v-if="suggestion" type="button" class="dg-link touch-target" data-suggest @click="setClusters(suggestion.k)">{{ t.suggest(suggestion.k, suggestion.score.toFixed(2)) }}</button>
      <span v-if="misfitText" class="text-content-primary" data-misfit>{{ misfitText }}</span>
    </p>
    <ul v-if="profileViews.length" class="flex flex-wrap gap-1.5 text-xs" data-profiles>
      <li v-for="p in profileViews" :key="p.cluster" class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary" :data-profile="p.cluster">
        <span class="inline-block h-2 w-2 shrink-0 rounded-full" :style="{ background: colorOf(p.cluster) }" aria-hidden="true" />{{ p.text }}
      </li>
    </ul>
    <p v-if="selLeaf" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
      {{ t.selected(labelText(selLeaf.key), selLeaf.cluster, clusterSize(selLeaf.cluster)) }}
      <button
        type="button"
        class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ t.clear }}</button>
    </p>

    <ChartHiddenTable>
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.itemHeader }}</th>
            <th scope="col">{{ t.clusterHeader }}</th>
            <th scope="col">{{ t.nearestHeader }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="l in leaves" :key="l.key">
            <th scope="row">{{ labelText(l.key) }}</th>
            <td>{{ l.cluster }}</td>
            <td>{{ l.nearest ? `${labelText(l.nearest.key)} (${fmt(l.nearest.distance)})` : '—' }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, toRaw, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { isTouch, useTouchHover } from './composables/useTouchHover'
import { useFrameRows } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { vDisabled } from '../shared/disabled'
import { nameClipper } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import {
  bestClusterCount,
  clusterProfiles,
  clusterQuality,
  clusterTree,
  cutHeightForK,
  cutTree,
  dendroItems,
  dendroNodes,
  itemDistance,
  standardize as standardizeItems,
  type DendroLinkage,
  type DendroMetric,
  type DendroNode,
} from './utils/dendrogram'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * DendrogramChart —— 樹狀分群圖（階層分群）
 *
 * 每個項目一組數值（例如每台機台的溫度、壓力、Cycle Time、不良率），由下而上把最相近的合併成一棵樹：
 * 找出「行為相似的機台」「參數相近的批次」，切在某個距離就分成幾群。
 *
 * - 預設先把每個欄位標準化（單位不同的參數才能一起比）；距離可選歐氏距離或 1 − 相關係數，合併方式可選平均、最遠、最近
 * - clusters 指定群數，或 cutHeight（v-model）指定切的距離；點或拖曳下方距離軸移動切線，標題列的 − ＋ 調整群數
 * - 滑過樹枝看合併距離與成員，滑過一列看所屬群、最相近的項目與原始數值
 * - 點一列選取（v-model:selected），從它到樹根的路徑加粗；鍵盤：↑ ↓ 換列、Enter 選取、＋ − 調整群數、← → 移動切線、Esc 關閉
 * - show-profile：列出每一群哪些欄位偏高或偏低（與全部平均差幾個標準差）
 * - show-quality：分群清楚度（輪廓係數）、建議的群數、比較像別群的項目
 * - method-switchable：切換合併方式與距離（v-model:linkage、v-model:metric），群數不變
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

/** 一個項目（葉節點） */
export interface DendrogramLeaf {
  key: string
  /** 所屬群（1 起算，依畫面由上而下） */
  cluster: number
  /** 最相近的項目與距離 */
  nearest: { key: string; distance: number } | null
  datum: Record<string, unknown>
}

/** 提示框的資料 */
export type DendrogramTooltip = { kind: 'leaf'; leaf: DendrogramLeaf } | { kind: 'node'; node: DendroNode }

export interface DendrogramChartProps {
  /** 每列一個項目，例如 { machine: 'M-01', temp: 182, pressure: 5.1, cycle: 41 } */
  data: Record<string, unknown>[]
  labelField?: string
  /** 數值欄位；空陣列時用第一列所有數值欄位 */
  fields?: string[]
  /** 欄位的顯示名稱（提示框用） */
  fieldLabels?: Record<string, string>
  /** 先把每個欄位標準化成平均 0、標準差 1 */
  standardize?: boolean
  linkage?: DendroLinkage
  metric?: DendroMetric
  /** 顯示合併方式與距離的切換（v-model:linkage、v-model:metric） */
  methodSwitchable?: boolean
  /** 列出每一群的特徵：哪些欄位偏高、偏低 */
  showProfile?: boolean
  /** 列出分群清楚度與建議的群數 */
  showQuality?: boolean
  /** 群數（沒給 cutHeight 時用） */
  clusters?: number | null
  /** 切的距離（v-model:cutHeight）；優先於 clusters */
  cutHeight?: number | null
  /** 選取的項目（v-model:selected） */
  selected?: string | null
  /** 群的顏色；未指定時用類別色 */
  colors?: string[] | null
  rowHeight?: number
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 距離軸名稱 */
  distanceLabel?: string
  /** 距離的格式 */
  valueFormat?: ((value: number) => string) | null
  labelFormat?: ((label: string) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.dendrogram)

const props = withDefaults(defineProps<DendrogramChartProps>(), {
  labelField: 'label',
  fields: () => [],
  fieldLabels: () => ({}),
  standardize: true,
  linkage: 'average',
  metric: 'euclidean',
  methodSwitchable: false,
  showProfile: false,
  showQuality: false,
  clusters: 3,
  cutHeight: null,
  selected: null,
  colors: null,
  rowHeight: 22,
  width: 640,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  distanceLabel: '',
  valueFormat: null,
  labelFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'leaf-hover', leaf: DendrogramLeaf | null): void
  (e: 'leaf-click', leaf: DendrogramLeaf): void
  (e: 'node-hover', node: DendroNode | null): void
  (e: 'update:selected', key: string | null): void
  (e: 'update:cutHeight', value: number): void
  (e: 'update:linkage', linkage: DendroLinkage): void
  (e: 'update:metric', metric: DendroMetric): void
  (e: 'clusters-change', clusters: string[][]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()
/** 目前選取的；沒綁 v-model:selected 時自己記著 */
const picked = useOwnValue<string | null>(() => props.selected, (v) => emit('update:selected', v), 'selected')
useKeepFocus()

const containerRef = ref<HTMLElement | null>(null)
const svgRef = ref<SVGSVGElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-leaf-hit], .dg-branch-hit' })

// === 資料 ===
const fieldList = computed(() => {
  if (props.fields.length) return props.fields
  const first = props.data.find((d) => d && typeof d === 'object')
  if (!first) return []
  return Object.keys(first).filter((k) => k !== props.labelField && typeof first[k] === 'number')
})

/** 項目（重複的名稱只留第一筆） */
const rowsByKey = computed(() => {
  const m = new Map<string, Record<string, unknown>>()
  props.data.forEach((d, i) => {
    if (!d || typeof d !== 'object') return
    const key = String(d[props.labelField] ?? i)
    if (!m.has(key)) m.set(key, d)
  })
  return m
})
const rawItems = computed(() => dendroItems([...rowsByKey.value.values()], props.labelField, fieldList.value))
const items = computed(() => (props.standardize ? standardizeItems(rawItems.value) : rawItems.value))
const linkageState = ref<DendroLinkage>(props.linkage)
const metricState = ref<DendroMetric>(props.metric)
watch(
  () => props.linkage,
  (v) => {
    linkageState.value = v
  },
)
watch(
  () => props.metric,
  (v) => {
    metricState.value = v
  },
)
const root = computed(() => (items.value.length ? clusterTree(items.value, { linkage: linkageState.value, metric: metricState.value }) : null))

/** 每個項目最相近的另一個 */
const nearestOf = computed(() => {
  const list = items.value
  const out = new Map<string, { key: string; distance: number }>()
  list.forEach((a, i) => {
    let best: { key: string; distance: number } | null = null
    list.forEach((b, j) => {
      if (i === j) return
      const d = itemDistance(a.values, b.values, metricState.value)
      if (Number.isFinite(d) && (!best || d < best.distance)) best = { key: b.key, distance: d }
    })
    if (best) out.set(a.key, best)
  })
  return out
})

// === 切線 ===
const internalCut = ref<number | null>(null)
/** 使用者切成幾群：資料更新、換合併方式後維持一樣多群 */
let wantedK = 0
/** 上一棵樹（資料一時是空的不算） */
let lastRoot = root.value
// 🔧 原本資料一更新就回到預設的群數。同樣的高度還是切成一樣多群就不動切線；換成完全不同的項目才回到預設
watch(root, (r) => {
  if (!r) return
  const known = new Set(lastRoot?.members)
  const v = internalCut.value
  if (known.size && !r.members.some((k) => known.has(k))) internalCut.value = null
  else if (v !== null && cutTree(r, Math.min(r.height, v)).length !== wantedK) internalCut.value = cutHeightForK(r, wantedK)
  lastRoot = r
})
const cut = computed<number | null>(() => {
  const r = root.value
  if (!r) return null
  let v: number | null = null
  if (props.cutHeight !== null && Number.isFinite(props.cutHeight)) v = props.cutHeight
  else if (internalCut.value !== null) v = internalCut.value
  else if (props.clusters !== null && props.clusters > 0) v = cutHeightForK(r, props.clusters)
  return v === null ? null : Math.max(0, Math.min(r.height, v))
})
const clusterList = computed(() => (root.value ? (cut.value === null ? [root.value.members] : cutTree(root.value, cut.value)) : []))
const clusterOf = computed(() => {
  const m = new Map<string, number>()
  clusterList.value.forEach((members, i) => members.forEach((k) => m.set(k, i + 1)))
  return m
})
const clusterSize = (c: number) => clusterList.value[c - 1]?.length ?? 0

let lastClustersJson = ''
watch(
  clusterList,
  (list) => {
    const json = JSON.stringify(list)
    if (json === lastClustersJson) return
    lastClustersJson = json
    emit('clusters-change', list.map((m) => [...m]))
  },
  { immediate: true }
)

/** 葉節點（依樹的順序） */
const leaves = computed<DendrogramLeaf[]>(() => {
  const r = root.value
  if (!r) return []
  return r.members.map((key) => ({
    key,
    cluster: clusterOf.value.get(key) ?? 1,
    nearest: nearestOf.value.get(key) ?? null,
    datum: toRaw(rowsByKey.value.get(key) ?? {}),
  }))
})

// === 文字與顏色 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 3))
const labelText = (k: string) => (props.labelFormat ? props.labelFormat(k) : k)
const palette = computed(() => (props.colors?.length ? props.colors : chartPalette.categorical))
/** 群的顏色；超過色數的群用「其他」色（不循環） */
const colorOf = (c: number) => (cut.value === null ? chartPalette.primary : (palette.value[c - 1] ?? chartPalette.other))
function memberText(members: string[]): string {
  const MAX = 8
  const shown = members.slice(0, MAX).map(labelText).join(t.value.listSeparator)
  return members.length > MAX ? `${shown}${t.value.moreMembers(members.length - MAX)}` : shown
}

// === 合併方式、群的特徵與清楚度 ===
/** 換了算法後距離的尺度不同：依原本的群數重新決定切線 */
function changeMethod(apply: () => void): void {
  const k = cut.value === null ? null : clusterList.value.length
  const before = root.value
  apply()
  if (root.value !== before && k !== null) setCut(cutHeightForK(root.value, k))
}
function setLinkage(v: DendroLinkage): void {
  if (v === linkageState.value) return
  changeMethod(() => (linkageState.value = v))
  emit('update:linkage', v)
  announceClusters()
}
function setMetric(v: DendroMetric): void {
  if (v === metricState.value) return
  changeMethod(() => (metricState.value = v))
  emit('update:metric', v)
  announceClusters()
}
const methodGroups = computed(() => {
  const m = t.value
  const link = (value: DendroLinkage, label: string) => ({ value: value as string, label, pick: () => setLinkage(value) })
  const met = (value: DendroMetric, label: string) => ({ value: value as string, label, pick: () => setMetric(value) })
  return [
    { key: 'linkage', label: m.linkage, value: linkageState.value as string, options: [link('average', m.linkageAverage), link('complete', m.linkageComplete), link('single', m.linkageSingle)] },
    { key: 'metric', label: m.metric, value: metricState.value as string, options: [met('euclidean', m.metricEuclidean), met('correlation', m.metricCorrelation)] },
  ]
})

const quality = computed(() => (props.showQuality && cut.value !== null ? clusterQuality(items.value, clusterList.value, metricState.value) : null))
const best = computed(() => (props.showQuality ? bestClusterCount(root.value, items.value, metricState.value) : null))
const qualityText = computed(() => {
  const q = quality.value
  if (!q) return ''
  const level = q.score >= 0.5 ? t.value.qualityClear : q.score >= 0.25 ? t.value.qualityFair : t.value.qualityPoor
  return t.value.quality(q.score.toFixed(2).replace('-', '−'), level)
})
/** 有明顯更清楚的群數才建議 */
const suggestion = computed(() => {
  const b = best.value
  return b && quality.value && b.k !== clusterList.value.length && b.score > quality.value.score + 0.005 ? b : null
})
const misfitText = computed(() => {
  const l = [...(quality.value?.byItem ?? [])].filter(([, v]) => v < 0).map(([k]) => k)
  return l.length ? t.value.misfit(memberText(l)) : ''
})
const profiles = computed(() => (props.showProfile && cut.value !== null ? clusterProfiles(rawItems.value, clusterList.value) : []))
const profileViews = computed(() =>
  profiles.value.map((p) => {
    // 差半個標準差以上才算特徵，最多寫三個
    const parts = p.fields
      .filter((f) => Math.abs(f.z) >= 0.5)
      .slice(0, 3)
      .map((f) => {
        const key = fieldList.value[f.index]
        return `${props.fieldLabels[key] ?? key} ${f.z > 0 ? '+' : '−'}${Math.abs(f.z).toFixed(1)}σ`
      })
    return { cluster: p.cluster, text: t.value.profile(p.cluster, p.size, parts.length ? parts.join(t.value.listSeparator) : t.value.nearMean) }
  }),
)

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點，其他地方就是 rowHeight */
const rowH = useFrameRows(props, {
  rowHeight: () => Math.max(14, props.rowHeight),
  rows: () => leaves.value.length,
  extra: (): number => M.value.t + M.value.b,
})
const labelW = computed(() => {
  const longest = d3.max(leaves.value, (l) => estimateTextWidth(labelText(l.key), 11)) ?? 20
  return Math.min(svgWidth.value * 0.3, longest + 6)
})
const M = computed(() => ({ l: labelW.value + 22, r: 14, t: 8, b: 34 }))
const plotW = computed(() => Math.max(10, svgWidth.value - M.value.l - M.value.r))
const plotH = computed(() => rowH.value * Math.max(1, leaves.value.length))
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const maxH = computed(() => {
  const h = root.value?.height ?? 0
  return h > 0 ? h * 1.04 : 1
})
const xScale = computed(() => d3.scaleLinear().domain([0, maxH.value]).range([M.value.l, M.value.l + plotW.value]))
const xTicks = computed(() => {
  const n = Math.max(2, Math.min(8, Math.floor(plotW.value / 70)))
  const ticks = xScale.value.ticks(n)
  const text = ticksFormat(ticks, props.valueFormat)
  return ticks.map((v) => ({ v, x: Math.round(xScale.value(v)) + 0.5, label: text(v) }))
})
const cutX = computed(() => (cut.value === null ? null : xScale.value(cut.value)))

const leafIndex = computed(() => new Map(leaves.value.map((l, i) => [l.key, i])))
const leafY = (i: number) => M.value.t + (i + 0.5) * rowH.value

// === 互動狀態 ===
/** 樹枝的身分是底下有哪些項目：節點編號照合併的先後排，資料更新後同一個編號可能是別的樹枝 */
const branchKey = (n: DendroNode) => [...n.members].sort().join('\n')
/** 滑過或鍵盤走到的項目、樹枝。🔧 記名稱：記第幾個或節點物件的話，資料更新後會指到別的，或數字停在舊的 */
const hoverAt = ref<{ kind: 'leaf' | 'node'; key: string } | null>(null)
const curLeaf = computed(() => (hoverAt.value?.kind === 'leaf' ? (leafIndex.value.get(hoverAt.value.key) ?? null) : null))
const curNode = computed(() => {
  const h = hoverAt.value
  return h?.kind === 'node' ? (dendroNodes(root.value).find((n) => n.children.length > 0 && branchKey(n) === h.key) ?? null) : null
})
const tooltipVisible = computed(() => curLeaf.value !== null || curNode.value !== null)
const liveText = ref('')
const selLeaf = computed(() => {
  if (picked.value === null) return null
  const i = leafIndex.value.get(String(picked.value))
  return i === undefined ? null : leaves.value[i]
})

/** 選取項目到樹根經過的節點 */
const pathIds = computed(() => {
  const ids = new Set<string>()
  const r = root.value
  const target = selLeaf.value?.key
  if (!r || !target) return ids
  const walk = (n: DendroNode): boolean => {
    if (!n.children.length) return n.id === target
    for (const c of n.children) {
      if (walk(c)) {
        ids.add(n.id)
        return true
      }
    }
    return false
  }
  walk(r)
  return ids
})
/** 滑到的樹枝底下的節點與項目 */
const hoverSubtree = computed(() => {
  const n = curNode.value
  if (!n) return null
  return { ids: new Set(dendroNodes(n).map((x) => x.id)), members: new Set(n.members) }
})

const leafViews = computed(() => {
  const short = nameClipper(leaves.value.map((l) => labelText(l.key)), labelW.value, { size: 11 })
  return leaves.value.map((leaf, i) => {
    const selected = selLeaf.value?.key === leaf.key
    const sub = hoverSubtree.value
    return {
      leaf,
      y: leafY(i),
      label: short(labelText(leaf.key)),
      color: colorOf(leaf.cluster),
      selected,
      dim: sub ? !sub.members.has(leaf.key) : false,
    }
  })
})

const nodeViews = computed(() => {
  const r = root.value
  if (!r) return []
  const x = xScale.value
  const ys = new Map<string, number>()
  const yOf = (n: DendroNode): number => {
    const cached = ys.get(n.id)
    if (cached !== undefined) return cached
    const y = n.children.length ? (yOf(n.children[0]) + yOf(n.children[n.children.length - 1])) / 2 : leafY(leafIndex.value.get(n.id) ?? 0)
    ys.set(n.id, y)
    return y
  }
  const c = cut.value
  const sub = hoverSubtree.value
  return dendroNodes(r)
    .filter((n) => n.children.length)
    .map((n) => {
      const [a, b] = [n.children[0], n.children[n.children.length - 1]]
      const xn = x(n.height)
      const d = `M${x(a.height)},${yOf(a)}H${xn}V${yOf(b)}H${x(b.height)}`
      const below = c !== null && n.height <= c
      return {
        node: n,
        d,
        y: yOf(n),
        color: below ? colorOf(clusterOf.value.get(n.members[0]) ?? 1) : chartTheme.axis,
        onPath: pathIds.value.has(n.id),
        highlighted: !!sub && sub.ids.has(n.id),
        dim: !!sub && !sub.ids.has(n.id),
      }
    })
})

const tooltipData = computed<DendrogramTooltip | null>(() => {
  if (curLeaf.value !== null) {
    const leaf = leaves.value[curLeaf.value]
    return leaf ? { kind: 'leaf', leaf } : null
  }
  if (curNode.value) return { kind: 'node', node: curNode.value }
  return null
})
const fieldRows = computed<[string, string][]>(() => {
  const td = tooltipData.value
  if (!td || td.kind !== 'leaf') return []
  return fieldList.value.slice(0, 8).map((f) => {
    const v = td.leaf.datum[f]
    return [props.fieldLabels[f] ?? f, typeof v === 'number' ? numberText(v, 4) : String(v ?? '—')]
  })
})
const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const td = tooltipData.value
  if (!td) return {}
  if (td.kind === 'leaf') return tooltipPlacement(M.value.l + 4, leafY(curLeaf.value ?? 0), svgWidth.value, svgHeight.value)
  const nv = nodeViews.value.find((v) => v.node.id === td.node.id)
  return tooltipPlacement(xScale.value(td.node.height), nv?.y ?? M.value.t, svgWidth.value, svgHeight.value)
})

function leafLive(leaf: DendrogramLeaf): string {
  const base = t.value.leafText(labelText(leaf.key), leaf.cluster)
  return leaf.nearest ? `${base}${t.value.separator}${t.value.nearest(labelText(leaf.nearest.key), fmt(leaf.nearest.distance))}` : base
}

function showLeaf(i: number): void {
  const leaf = leaves.value[i]
  if (!leaf) return
  if (curLeaf.value === i) return
  hoverAt.value = { kind: 'leaf', key: leaf.key }
  liveText.value = leafLive(leaf)
  emit('leaf-hover', leaf)
}
function showNode(n: DendroNode): void {
  if (curNode.value?.id === n.id) return
  const wasLeaf = curLeaf.value !== null
  hoverAt.value = { kind: 'node', key: branchKey(n) }
  if (wasLeaf) emit('leaf-hover', null)
  emit('node-hover', n)
}
function clearHover(): void {
  const h = hoverAt.value
  if (!h) return
  hoverAt.value = null
  if (h.kind === 'leaf') emit('leaf-hover', null)
  else emit('node-hover', null)
}
// 資料更新後那個項目或樹枝不在了
watch(() => hoverAt.value !== null && !tooltipVisible.value, (gone) => gone && clearHover(), { flush: 'post' })

function setSelected(k: string | null): void {
  picked.value = k
  if (k === null) liveText.value = t.value.cleared
}
function toggleSelect(i: number): void {
  const leaf = leaves.value[i]
  if (!leaf) return
  emit('leaf-click', leaf)
  const was = selLeaf.value?.key === leaf.key
  picked.value = was ? null : leaf.key
  liveText.value = `${labelText(leaf.key)}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}

// === 切線操作 ===
function setCut(v: number): void {
  const r = root.value
  if (!r) return
  const next = Math.max(0, Math.min(r.height, v))
  if (cut.value !== null && Math.abs(next - cut.value) < 1e-12) return
  internalCut.value = next
  wantedK = cutTree(r, next).length
  emit('update:cutHeight', next)
}
function announceClusters(): void {
  // 🔧 綁了 v-model:cut-height 時，外面把新的高度傳回來之後才是現在的群數，不然會念到改之前的
  void nextTick(() => {
    if (cut.value !== null) liveText.value = t.value.clustersLive(clusterList.value.length, fmt(cut.value))
  })
}
function setClusters(k: number): void {
  const r = root.value
  if (!r || !Number.isFinite(k)) return
  setCut(cutHeightForK(r, Math.max(1, Math.min(leaves.value.length, Math.round(k)))))
  announceClusters()
}
function stepClusters(delta: 1 | -1): void {
  const r = root.value
  if (!r) return
  const now = clusterList.value.length
  let k = now + delta
  // 🔧 合併距離一樣時切不出剛好 k 群，切線會停在原地：往下找到真的會變的群數
  while (delta > 0 && k < leaves.value.length && cutTree(r, cutHeightForK(r, k)).length <= now) k++
  setClusters(k)
}

function cutFromEvent(event: MouseEvent): number {
  const rect = svgRef.value?.getBoundingClientRect()
  const x = event.clientX - (rect?.left ?? 0)
  return xScale.value.invert(Math.max(M.value.l, Math.min(M.value.l + plotW.value, x)))
}
const { onPointerdown: onCutDown } = usePointerDrag<{ before: number | null }>({
  threshold: 0,
  start: (event) => {
    const before = cut.value
    // 手指按在軸上可能只是要捲動頁面：等放開或拖動再切
    if (!isTouch(event)) setCut(cutFromEvent(event))
    return { before }
  },
  move: (event) => setCut(cutFromEvent(event)),
  end: announceClusters,
  press: (event) => {
    setCut(cutFromEvent(event))
    announceClusters()
  },
  cancel: ({ before }) => {
    if (before === null) internalCut.value = null
    else setCut(before)
  },
})

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = leaves.value.length
  if (!n) return
  const k = event.key
  if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'Home' || k === 'End') {
    event.preventDefault()
    const c = curLeaf.value
    let next: number
    if (k === 'Home') next = 0
    else if (k === 'End') next = n - 1
    else if (c === null) next = selLeaf.value ? (leafIndex.value.get(selLeaf.value.key) ?? 0) : 0
    else next = Math.min(n - 1, Math.max(0, c + (k === 'ArrowUp' ? -1 : 1)))
    showLeaf(next)
    return
  }
  if ((k === 'Enter' || k === ' ') && curLeaf.value !== null) {
    event.preventDefault()
    toggleSelect(curLeaf.value)
    return
  }
  if (k === '+' || k === '=' || k === '-' || k === '_') {
    event.preventDefault()
    stepClusters(k === '+' || k === '=' ? 1 : -1)
    return
  }
  if ((k === 'ArrowLeft' || k === 'ArrowRight') && cut.value !== null) {
    event.preventDefault()
    setCut(cut.value + (k === 'ArrowRight' ? 1 : -1) * (maxH.value / 40))
    announceClusters()
    return
  }
  if (k === 'Escape') {
    if (tooltipVisible.value) clearHover()
    else if (selLeaf.value) setSelected(null)
    else return
    event.preventDefault()
  }
}

const ariaLabel = computed(() => {
  const name = props.title || t.value.title
  const base = cut.value === null ? t.value.summaryNoCut(name, leaves.value.length) : t.value.summary(name, leaves.value.length, clusterList.value.length, fmt(cut.value))
  return `${base}${t.value.keyHint}`
})

defineExpose({
  /** 分群樹 */
  tree: () => root.value,
  /** 目前的分群（每群是項目名稱的陣列，依畫面由上而下） */
  clusters: () => clusterList.value.map((m) => [...m]),
  /** 目前切的距離 */
  cutHeight: () => cut.value,
  /** 改成幾群 */
  setClusters,
  /** 切換合併方式、距離（群數不變） */
  setLinkage,
  setMetric,
  /** 每一群的特徵 */
  profiles: () => (cut.value === null ? [] : clusterProfiles(rawItems.value, clusterList.value)),
  /** 分群清楚度與每個項目的輪廓係數 */
  quality: () => (cut.value === null ? null : clusterQuality(items.value, clusterList.value, metricState.value)),
})
</script>

<style scoped>
.dg-svg {
  overflow: visible;
  outline: none;
}

.dg-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.dg-axis-hit {
  fill: transparent;
  cursor: ew-resize;
}

.dg-branch-hit {
  stroke: transparent;
  stroke-width: 8px;
  fill: none;
}

.dg-cut-grab {
  stroke: transparent;
  stroke-width: 10px;
  cursor: ew-resize;
}

/* 手指沒有滑鼠準：可以抓的範圍加寬 */
@media (pointer: coarse) {
  .dg-cut-grab {
    stroke-width: 28px;
  }
}

.dg-tip-fields {
  display: grid;
  grid-template-columns: auto auto;
  gap: 0 12px;
  font-variant-numeric: tabular-nums;
}

.dg-tip-fields dt {
  color: rgb(var(--t-content-tertiary));
}

.dg-tip-fields dd {
  text-align: right;
  color: rgb(var(--t-content-primary));
}

.dg-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .dg-link:hover {
    text-decoration: underline;
  }
}

.dg-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
