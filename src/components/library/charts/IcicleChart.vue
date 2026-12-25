<template>
  <div ref="containerRef" class="icicle-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <!-- 麵包屑：目前所在的層級，點擊回到那一層 -->
      <div class="flex flex-wrap items-center gap-2">
      <input
        v-if="props.searchable"
        type="search"
        v-bind="AS_TYPED"
        v-value="query"
        class="order-last ml-auto h-7 w-40 rounded-md border border-stroke-light bg-surface-primary px-2 text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :aria-label="t.search"
        :placeholder="t.searchPlaceholder"
        :data-export-ignore="query ? undefined : ''"
        data-icicle-search
        @input="setQuery(($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="!isImeKey($event) && matches.length && goToMatch(matches[0])"
        @keydown.esc="onSearchEscape"
      />
      <!-- 佔的寬度跟內容無關、只有一行（放不下的名稱用「…」），路徑變長時圖才不會往下掉 -->
      <nav :aria-label="t.breadcrumb" class="flex min-w-0 flex-1 basis-48 items-center gap-1 text-xs" data-breadcrumb>
        <template v-for="(c, ci) in crumbs" :key="c.id">
          <span v-if="ci > 0" aria-hidden="true" class="text-content-tertiary">›</span>
          <button
            v-if="ci < crumbs.length - 1"
            type="button"
            class="shrink-[3] truncate rounded px-1 py-1 text-accent hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
            :title="c.name"
            :data-crumb="ci"
            @click="zoomToId(c.id)"
          >{{ c.name }}</button>
          <span v-else class="truncate px-1 py-1 font-semibold text-content-primary" :title="c.name" aria-current="location" :data-crumb="ci">{{ c.name }}</span>
        </template>
      </nav>
      </div>

      <div class="relative">
        <svg
          ref="svgRef"
          :width="svgWidth"
          :height="svgHeight"
          class="ic-svg block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <g>
            <g
              v-for="c in cells"
              :key="c.node.id"
              class="cursor-pointer"
              :style="{ opacity: c.dim ? 0.45 : 1 }"
              :data-node="c.node.id"
              :data-depth="c.node.depth"
              :data-focus="c.node.id === focusNode?.id ? '' : undefined"
              :data-match="c.match ? '' : undefined"
              @mouseenter="onEnter(c.node, $event)"
              @mousemove="onEnter(c.node, $event)"
              @click="onNodeClick(c.node)"
            >
              <rect
                :x="c.x"
                :y="c.y"
                :width="c.w"
                :height="c.h"
                rx="2"
                :style="{ fill: c.fill, stroke: c.active ? chartTheme.text : c.match ? chartTheme.accent : 'none' }"
                :fill-opacity="c.opacity"
                :stroke-width="c.active || c.match ? 2 : 0"
                data-cell
              />
              <text v-if="c.label" :x="c.x + 5" :y="c.y + 13" font-size="11" font-weight="600" class="ic-label pointer-events-none" :style="{ fill: chartTheme.text, stroke: chartTheme.surface }" data-label>{{ c.label }}</text>
              <text v-if="c.sub" :x="c.x + 5" :y="c.y + 27" font-size="10" class="ic-label pointer-events-none tabular-nums" :style="{ fill: chartTheme.textMuted, stroke: chartTheme.surface }" data-sub>{{ c.sub }}</text>
            </g>
          </g>
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div
            v-if="tooltipVisible && tooltipData && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 max-w-64 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div v-if="tooltipData.path.length > 1" class="truncate text-content-tertiary">{{ tooltipData.path.slice(0, -1).join(' › ') }}</div>
            <div class="font-medium text-content-primary">{{ tooltipData.name || rootName }}</div>
            <div class="tabular-nums text-content-primary">{{ withUnit(fmt(tooltipData.value)) }}</div>
            <div v-if="tooltipData.depth > 0" class="tabular-nums text-content-secondary">
              {{ t.ofParent(pct(tooltipData.share)) }}<template v-if="tooltipData.depth > 1">{{ t.separator }}{{ t.ofAll(pct(tooltipData.rootShare)) }}</template>
            </div>
            <div v-if="tooltipData.childIds.length && tooltipData.id !== focusNode?.id" class="text-content-tertiary">{{ t.drillHint(tooltipData.childIds.length) }}</div>
            <div v-else-if="tooltipData.id === focusNode?.id && tooltipData.parentId" class="text-content-tertiary">{{ t.upHint }}</div>
          </div>
        </slot>
      </div>

      <div v-if="query.trim()" class="flex flex-col gap-1.5 text-xs" data-match-panel>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-content-secondary" data-match-count>{{ matches.length ? t.matchCount(matches.length) : t.noMatch(query.trim()) }}</span>
          <button type="button" class="ic-link touch-target" data-export-ignore data-clear-search @click="setQuery('')">{{ t.clearSearch }}</button>
        </div>
        <div v-if="matches.length" class="flex flex-wrap gap-1.5 pointer-coarse:gap-y-2">
          <button
            v-for="m in matches.slice(0, MAX_MATCHES)"
            :key="m.id"
            type="button"
            class="flex max-w-full items-center gap-1 rounded-full border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-secondary touch-target"
            :aria-label="t.matchLabel(pathText(m), withUnit(fmt(m.value)), pct(m.rootShare))"
            :data-match-row="m.id"
            @click="goToMatch(m)"
          >
            <span v-if="m.path.length > 1" class="truncate text-content-tertiary" :title="m.path.join(' › ')" aria-hidden="true">{{ m.path.slice(0, -1).join(' › ') }} ›</span>
            <span class="font-medium text-content-primary">{{ m.name }}</span>
            <span class="tabular-nums" aria-hidden="true">{{ withUnit(fmt(m.value)) }}</span>
          </button>
          <span v-if="matches.length > MAX_MATCHES" class="self-center text-content-tertiary" data-more-matches>{{ t.moreMatches(matches.length - MAX_MATCHES) }}</span>
        </div>
      </div>
    </template>

    <ChartHiddenTable>
      <table v-if="focusNode">
        <caption>{{ t.tableCaption(focusNode.name || rootName) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th scope="col">{{ t.value }}</th>
            <th scope="col">{{ t.share }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="ch in focusChildren" :key="ch.id">
            <th scope="row">{{ ch.name }}</th>
            <td>{{ withUnit(fmt(ch.value)) }}</td>
            <td>{{ pct(ch.share) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { AS_TYPED, isImeKey, isShortcut, vValue } from '../shared/typing'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { findIcicleNode, icicleLayout, icicleStep, icicleView, lerpView, searchIcicle, type IcicleDatum, type IcicleMove, type IcicleNode, type IcicleView } from './utils/icicle'
import { numberText } from './utils/numberText'
import { usePrefersReducedMotion } from '../shared/useMediaQuery'
import { useLocale } from '../shared/config'
import { clipNames } from '../shared/textClip'

/**
 * IcicleChart —— 冰柱圖（可點擊往下鑽的階層分解）
 *
 * 每一層是一欄、由左往右拆開，矩形高度和數值成正比：
 * 廠 → 線 → 站的停機分鐘、事業部 → 產品 → 料號的營收、不良類別 → 原因 → 細項。
 * 和旭日圖相比，長方形的長度比扇形角度好比較，名稱也比較放得下。
 *
 * - 點有子層的矩形放大到那一層（它佔滿整個高度、移到最左欄），點最左欄或麵包屑回上層；可 v-model:focus-path
 * - 一次最多顯示 levels 欄，更深的層級放大後才出現；窄螢幕最多兩欄。最左的焦點欄只佔半欄寬
 * - 滑過矩形強調它的祖先與子孫、看 tooltip（上層路徑、數值、佔上一層 / 佔全部）
 * - 鍵盤：Tab 進入後 ← → 往上一層 / 往下一層、↑ ↓ 同一欄上下移動、Enter 放大、Esc 回上一層；
 *   附隱藏的資料表（目前焦點的組成）給螢幕閱讀器
 * - searchable：搜尋整棵樹的名稱（v-model:highlight），符合的加框、其他淡化，點結果跳到它所在的那一層
 */

export interface IcicleChartProps {
  data: IcicleDatum | null
  /** 目前放大的路徑（不含根），例如 ['A 廠', '2 線']；可 v-model:focus-path */
  focusPath?: string[]
  /** 一次最多顯示幾欄（含最左的焦點欄） */
  levels?: number
  /** 第一層的類別色；不給時用圖表預設色 */
  colors?: string[] | null
  /** 放大動畫長度（毫秒）；使用者設定減少動態時不播放 */
  duration?: number
  /** 搜尋關鍵字（v-model:highlight） */
  highlight?: string
  /** 顯示搜尋框 */
  searchable?: boolean
  width?: number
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
const t = computed(() => i18n.value.icicle)

const props = withDefaults(defineProps<IcicleChartProps>(), {
  focusPath: () => [],
  levels: 3,
  colors: null,
  duration: 450,
  highlight: '',
  searchable: true,
  width: 640,
  height: 360,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'node-click', node: IcicleNode): void
  (e: 'node-hover', node: IcicleNode | null): void
  (e: 'update:focusPath', path: string[]): void
  (e: 'update:highlight', query: string): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-node]' })
const reduceMotion = usePrefersReducedMotion()

// === 資料 ===
const nodes = computed(() => icicleLayout(props.data))
const byId = computed(() => new Map(nodes.value.map((n) => [n.id, n])))
const root = computed(() => nodes.value[0])
const hasData = computed(() => !!root.value)
const rootName = computed(() => props.data?.name || t.value.all)
const topIndex = computed(() => new Map((root.value?.childIds ?? []).map((id, i) => [byId.value.get(id)?.name ?? '', i])))

// === 版面 ===
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const svgHeight = useFrameHeight(props, { natural: () => Math.max(120, props.height), min: () => 120 })
const narrow = computed(() => svgWidth.value < 420)
const levelCount = computed(() => (narrow.value ? Math.min(2, props.levels) : props.levels))

// === 焦點與視窗 ===
/** 放大到哪一個：記路徑，不在這批資料裡時退到還在的上一層，資料回來時還是它 */
const innerPath = ref<readonly string[]>(props.focusPath)
const focusNode = computed(() => findIcicleNode(nodes.value, innerPath.value))

const fallbackView: IcicleView = { v0: 0, v1: 1, d0: 0, cols: 1 }
const view = ref<IcicleView>(focusNode.value ? icicleView(focusNode.value, levelCount.value) : fallbackView)

let raf = 0
function animateTo(target: IcicleView): void {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  const dur = reduceMotion.value || typeof requestAnimationFrame === 'undefined' ? 0 : props.duration
  if (dur <= 0) {
    view.value = target
    return
  }
  const from = { ...view.value }
  const start = performance.now()
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / dur)
    view.value = lerpView(from, target, d3.easeCubicInOut(p))
    raf = p < 1 ? requestAnimationFrame(step) : 0
  }
  raf = requestAnimationFrame(step)
}
onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf)
})

function setFocus(n: IcicleNode): void {
  const changed = n.id !== focusNode.value?.id
  innerPath.value = n.path
  animateTo(icicleView(n, levelCount.value))
  if (!changed) return
  emit('update:focusPath', [...n.path])
  liveText.value = t.value.focusText(n.name || rootName.value, n.childIds.length)
}
function zoomToId(id: string): void {
  const n = byId.value.get(id)
  if (n) setFocus(n)
}
function zoomOut(): boolean {
  const f = focusNode.value
  const p = f?.parentId ? byId.value.get(f.parentId) : undefined
  if (!p) return false
  setFocus(p)
  return true
}

watch(
  () => props.focusPath,
  (path) => {
    const from = focusNode.value?.id
    innerPath.value = path
    const n = focusNode.value
    if (n && n.id !== from) animateTo(icicleView(n, levelCount.value))
  },
)
watch(nodes, () => {
  const n = focusNode.value
  // 🔧 正在放大時改成往新的位置走，不然最後停在舊資料的位置；其他時候直接對準
  if (n && raf) animateTo(icicleView(n, levelCount.value))
  else view.value = n ? icicleView(n, levelCount.value) : fallbackView
  if (activeId.value && !byId.value.has(activeId.value)) {
    clearHover()
    activeId.value = null
  }
})
// 寬度跨過窄螢幕門檻時欄數會變
watch(levelCount, () => {
  if (focusNode.value) view.value = icicleView(focusNode.value, levelCount.value)
})

const crumbs = computed(() => {
  const f = focusNode.value
  if (!f || !root.value) return []
  const out = [{ id: root.value.id, name: rootName.value }]
  f.path.forEach((_, i) => {
    const n = findIcicleNode(nodes.value, f.path.slice(0, i + 1))
    if (n && n.depth === i + 1) out.push({ id: n.id, name: n.name })
  })
  return out
})
const focusChildren = computed(() => (focusNode.value?.childIds ?? []).map((id) => byId.value.get(id)).filter((n): n is IcicleNode => !!n))

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pctFormat = d3.format('.1%')
const pct = (v: number) => pctFormat(v)

// === 顏色 ===
function colorOf(n: IcicleNode): string {
  if (n.depth === 0) return chartPalette.other
  const palette = props.colors?.length ? props.colors : chartPalette.categorical
  const i = topIndex.value.get(n.top) ?? 0
  return i < palette.length ? palette[i] : chartPalette.other
}
const depthOpacity = (d: number) => (d === 0 ? 0.35 : Math.max(0.4, 0.92 - (d - 1) * 0.18))

// === 互動狀態 ===
const activeId = ref<string | null>(null)
const tooltipVisible = ref(false)
const pointer = ref<{ x: number; y: number } | null>(null)
const liveText = ref('')
const activeNode = computed(() => (activeId.value ? byId.value.get(activeId.value) : undefined))

/** 是否在 a 的祖先或子孫路徑上 */
function related(n: IcicleNode, a: IcicleNode): boolean {
  if (n.depth <= a.depth) return a.v0 >= n.v0 - 1e-12 && a.v1 <= n.v1 + 1e-12
  return n.v0 >= a.v0 - 1e-12 && n.v1 <= a.v1 + 1e-12
}

// === 搜尋 ===
const MAX_MATCHES = 8
const svgRef = ref<SVGSVGElement | null>(null)
const query = ref(props.highlight ?? '')
watch(
  () => props.highlight,
  (v) => (query.value = v ?? ''),
)
const matches = computed(() => searchIcicle(nodes.value, query.value))
const matchIds = computed(() => new Set(matches.value.map((m) => m.id)))
/** 符合的節點與它們的祖先、子孫：搜尋時不淡化 */
const matchRelated = computed(() => {
  const out = new Set<string>()
  if (!matches.value.length) return out
  for (const n of nodes.value) if (matches.value.some((m) => related(n, m))) out.add(n.id)
  return out
})
const pathText = (n: IcicleNode) => n.path.join(' › ')
/** 有字才清掉；空的時候放行，外面的對話框才關得掉 */
function onSearchEscape(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (!query.value) return
  event.preventDefault()
  event.stopPropagation()
  setQuery('')
}
function setQuery(q: string): void {
  if (q === query.value) return
  query.value = q
  emit('update:highlight', q)
  const s = q.trim()
  if (s) liveText.value = matches.value.length ? t.value.matchCount(matches.value.length) : t.value.noMatch(s)
}
/** 跳到符合的節點：放大到它的上一層（它就在第二欄），並顯示它的 tooltip */
function goToMatch(n: IcicleNode): void {
  const parent = n.parentId ? byId.value.get(n.parentId) : undefined
  setFocus(levelCount.value >= 2 && parent ? parent : n)
  svgRef.value?.focus()
  activate(n, null)
}

const cells = computed(() => {
  const v = view.value
  const span = Math.max(1e-9, v.v1 - v.v0)
  // 最左的焦點欄只是「目前在哪」的提示，寬度給一半，把空間留給往下拆的欄
  const unit = svgWidth.value / Math.max(0.5, v.cols - 0.5)
  const xAt = (c: number) => (c <= 1 ? c * 0.5 * unit : (c - 0.5) * unit)
  const H = svgHeight.value
  const act = tooltipVisible.value ? activeNode.value : undefined
  const out = []
  for (const n of nodes.value) {
    const col = n.depth - v.d0
    if (col <= -1 || col >= v.cols) continue
    if (n.v1 <= v.v0 + 1e-12 || n.v0 >= v.v1 - 1e-12) continue
    const x = xAt(col)
    const y0 = ((n.v0 - v.v0) / span) * H
    const y1 = ((n.v1 - v.v0) / span) * H
    const h = Math.max(0, y1 - y0 - 1)
    const w = Math.max(0, xAt(col + 1) - x - 2)
    if (h < 0.5 || x + w <= 0) continue
    const name = n.name || rootName.value
    const fits = h >= 15 && w >= 34
    const valueText = withUnit(fmt(n.value))
    const sub = fits && h >= 32 && estimateTextWidth(valueText, 10) <= w - 10 ? valueText : ''
    out.push({
      node: n,
      x,
      y: y0,
      w,
      h,
      fill: colorOf(n),
      opacity: depthOpacity(n.depth),
      dim: act ? !related(n, act) : matches.value.length > 0 && !matchRelated.value.has(n.id),
      match: matchIds.value.has(n.id),
      active: !!act && act.id === n.id,
      label: fits ? name : '',
      sub,
    })
  }
  // 同一欄的名稱一起截短，前面都一樣的才分得出來
  for (const column of d3.group(out.filter((c) => c.label), (c) => c.node.depth).values())
    clipNames(column.map((c) => c.label), column.map((c) => c.w - 10), { size: 11 }).forEach((text, i) => (column[i].label = text))
  return out
})

const tooltipData = computed<IcicleNode | null>(() => (tooltipVisible.value ? activeNode.value ?? null : null))
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const p = pointer.value
  if (p) return tooltipPlacement(p.x, p.y, svgWidth.value, svgHeight.value)
  const c = cells.value.find((x) => x.node.id === activeId.value)
  return c ? tooltipPlacement(c.x + c.w / 2, c.y + c.h / 2, svgWidth.value, svgHeight.value) : {}
})

function nodeText(n: IcicleNode): string {
  return t.value.nodeText(n.name || rootName.value, withUnit(fmt(n.value)), n.depth ? pct(n.share) : '')
}

function activate(n: IcicleNode, at: { x: number; y: number } | null): void {
  pointer.value = at
  if (activeId.value === n.id && tooltipVisible.value) return
  activeId.value = n.id
  tooltipVisible.value = true
  liveText.value = nodeText(n)
  emit('node-hover', n)
}
function onEnter(n: IcicleNode, event: MouseEvent): void {
  const svg = (event.currentTarget as Element | null)?.closest('svg')
  const r = svg?.getBoundingClientRect()
  activate(n, r ? { x: event.clientX - r.left, y: event.clientY - r.top } : null)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('node-hover', null)
}

function onNodeClick(n: IcicleNode): void {
  emit('node-click', n)
  if (n.id === focusNode.value?.id) zoomOut()
  else if (n.childIds.length) setFocus(n)
}

/** 鍵盤只在畫面上看得到的欄裡移動 */
function visibleCol(n: IcicleNode): boolean {
  const f = focusNode.value
  return !!f && n.depth >= f.depth && n.depth < f.depth + levelCount.value
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const f = focusNode.value
  if (!f) return
  const cur = tooltipVisible.value && activeNode.value && visibleCol(activeNode.value) ? activeNode.value : null
  const k = event.key
  const moves: Record<string, IcicleMove> = { ArrowLeft: 'parent', ArrowRight: 'child', ArrowUp: 'prev', ArrowDown: 'next' }
  if (k in moves || k === 'Home') {
    event.preventDefault()
    if (!cur || k === 'Home') {
      activate(f, null)
      return
    }
    if (k === 'ArrowLeft' && cur.id === f.id) {
      if (zoomOut() && focusNode.value) activate(focusNode.value, null)
      return
    }
    const next = icicleStep(nodes.value, cur, moves[k], f)
    if (visibleCol(next)) activate(next, null)
    return
  }
  if ((k === 'Enter' || k === ' ') && cur) {
    event.preventDefault()
    onNodeClick(cur)
    return
  }
  if (k === 'Escape' || k === 'Backspace') {
    if (zoomOut()) event.preventDefault()
    else if (tooltipVisible.value) {
      if (k === 'Escape') event.preventDefault()
      clearHover()
    }
  }
}

const ariaLabel = computed(() => {
  const f = focusNode.value
  if (!f) return ''
  const top = focusChildren.value[0]
  const name = props.title || t.value.title
  return `${t.value.summary(name, f.name || rootName.value, withUnit(fmt(f.value)), focusChildren.value.length, top?.name ?? '', top ? pct(top.share) : '')}${t.value.keyHint}`
})

defineExpose({
  /** 放大到某個路徑（不含根）；找不到時停在最近的祖先 */
  zoomTo: (path: string[]) => {
    const n = findIcicleNode(nodes.value, path)
    if (n) setFocus(n)
  },
  /** 回上一層；已在最上層時回傳 false */
  zoomOut,
  /** 目前焦點的路徑 */
  focusPath: () => [...(focusNode.value?.path ?? [])],
  /** 所有節點（含版面位置） */
  nodes: () => nodes.value,
  /** 搜尋節點名稱 */
  search: (q: string) => setQuery(q),
  /** 清除搜尋 */
  clearSearch: () => setQuery(''),
  /** 符合搜尋的節點（依數值由大到小） */
  matches: () => matches.value,
})
</script>

<style scoped>
.ic-svg {
  outline: none;
}

.ic-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.ic-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .ic-link:hover {
    text-decoration: underline;
  }
}

.ic-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.ic-label {
  paint-order: stroke;
  stroke-width: 3px;
  stroke-linejoin: round;
}
</style>
