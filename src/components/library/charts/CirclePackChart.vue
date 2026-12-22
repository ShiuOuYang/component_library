<template>
  <div ref="containerRef" class="circle-pack-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <!-- 麵包屑：目前所在的層級，點擊回到那一層 -->
      <div class="flex flex-wrap items-center gap-2">
      <input
        v-if="props.searchable"
        type="search"
        :value="query"
        class="order-last ml-auto h-7 w-40 rounded-md border border-stroke-light bg-surface-primary px-2 text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :aria-label="t.search"
        :placeholder="t.searchPlaceholder"
        data-pack-search
        @input="setQuery(($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="matches.length && goToMatch(matches[0])"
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
            @click="zoomToNode(c.id)"
          >{{ c.name }}</button>
          <span v-else class="truncate px-1 py-1 font-semibold text-content-primary" :title="c.name" aria-current="location" :data-crumb="ci">{{ c.name }}</span>
        </template>
      </nav>
      </div>

      <div class="relative self-center" :style="{ width: `${diameter}px` }">
        <svg
          ref="svgRef"
          :width="diameter"
          :height="diameter"
          class="cp-svg block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <!-- 背景：點一下回上一層 -->
          <rect :width="diameter" :height="diameter" fill="transparent" data-background @click="zoomOut" />
          <g aria-hidden="true">
            <circle
              v-for="n in drawn"
              :key="n.id"
              :cx="sx(n.x)"
              :cy="sy(n.y)"
              :r="n.r * k"
              :style="circleStyle(n)"
              :stroke-width="n.id === activeId ? 2 : matchIds.has(n.id) ? 2.5 : matchHolders.has(n.id) ? 2 : 1"
              :stroke-dasharray="matchHolders.has(n.id) ? '5 3' : undefined"
              class="cursor-pointer"
              :data-node="n.id"
              :data-depth="n.depth"
              :data-match="matchIds.has(n.id) ? '' : undefined"
              :data-match-inside="matchHolders.has(n.id) ? '' : undefined"
              @mouseenter="onEnter(n, $event)"
              @mousemove="onEnter(n, $event)"
              @click.stop="onNodeClick(n, $event)"
            />
          </g>
          <!-- 標籤：焦點的子節點，圓夠大才寫 -->
          <g aria-hidden="true" class="pointer-events-none">
            <template v-for="n in labeled" :key="`l${n.id}`">
              <text
                :x="sx(n.x)"
                :y="sy(n.y) - (n.r * k > 30 ? 6 : 0)"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="11"
                :font-weight="n.id === activeId ? 600 : 500"
                :style="{ fill: chartTheme.text }"
                :data-label="n.id"
              >{{ fitLabel(n.name, n.r * k) }}</text>
              <text
                v-if="n.r * k > 30"
                :x="sx(n.x)"
                :y="sy(n.y) + 9"
                text-anchor="middle"
                dominant-baseline="central"
                font-size="10"
                class="tabular-nums"
                :style="{ fill: chartTheme.textMuted }"
              >{{ fmt(n.value) }}</text>
            </template>
          </g>
        </svg>

        <div
          v-if="tooltipVisible && tooltipData"
          class="pointer-events-none absolute z-10 min-w-40 max-w-64 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          :style="tooltipStyle"
          data-export-ignore
        >
          <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
            <div v-if="props.enableTooltip" role="tooltip" data-tooltip>
              <p v-if="tooltipData.path.length > 1" class="truncate text-content-tertiary">{{ tooltipData.path.slice(0, -1).join(' › ') }}</p>
              <p class="font-semibold text-content-primary">{{ tooltipData.name }}</p>
              <p class="tabular-nums text-content-primary" data-tooltip-value>{{ valueText(tooltipData.value) }}</p>
              <p v-if="tooltipData.depth > 1" class="tabular-nums text-content-secondary">{{ t.ofParent(pct(tooltipData.share)) }}{{ t.separator }}{{ t.ofAll(pct(tooltipData.rootShare)) }}</p>
              <p v-else-if="tooltipData.depth === 1" class="tabular-nums text-content-secondary">{{ t.ofAll(pct(tooltipData.rootShare)) }}</p>
              <p v-if="tooltipData.children" class="text-content-tertiary">{{ t.drillHint(tooltipData.children) }}</p>
            </div>
          </slot>
        </div>
        <p class="sr-only" aria-live="polite">{{ liveText }}</p>
      </div>

      <div v-if="query.trim()" class="flex flex-col gap-1.5 text-xs" data-match-panel>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-content-secondary" data-match-count>{{ matches.length ? t.matchCount(matches.length) : t.noMatch(query.trim()) }}</span>
          <button type="button" class="cp-link" data-clear-search @click="setQuery('')">{{ t.clearSearch }}</button>
        </div>
        <div v-if="matches.length" class="flex flex-wrap gap-1.5">
          <button
            v-for="m in matches.slice(0, MAX_MATCHES)"
            :key="m.id"
            type="button"
            class="flex max-w-full items-center gap-1 rounded-full border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-secondary"
            :aria-label="t.matchLabel(m.path.join(' › '), valueText(m.value), pct(m.rootShare))"
            :data-match-row="m.id"
            @click="goToMatch(m)"
          >
            <span v-if="m.path.length > 1" class="truncate text-content-tertiary" aria-hidden="true">{{ m.path.slice(0, -1).join(' › ') }} ›</span>
            <span class="font-medium text-content-primary">{{ m.name }}</span>
            <span class="tabular-nums" aria-hidden="true">{{ valueText(m.value) }}</span>
          </button>
          <span v-if="matches.length > MAX_MATCHES" class="self-center text-content-tertiary" data-more-matches>{{ t.moreMatches(matches.length - MAX_MATCHES) }}</span>
        </div>
      </div>

      <!-- 給螢幕閱讀器：焦點的子節點 -->
      <div class="sr-only">
        <table>
          <caption>{{ t.tableCaption(focusNode?.name || rootName) }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.item }}</th>
              <th scope="col">{{ t.value }}</th>
              <th scope="col">{{ t.share }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="n in focusChildren" :key="`r${n.id}`">
              <th scope="row">{{ n.name }}</th>
              <td>{{ valueText(n.value) }}</td>
              <td>{{ pct(n.share) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { findPackNode, packLabelFit, packLayout, packView, searchPack, type CirclePackDatum, type PackNode } from './utils/circlePack'
import { usePrefersReducedMotion } from '../shared/useMediaQuery'
import { useLocale } from '../shared/config'

/**
 * CirclePackChart —— 圓堆積圖
 *
 * 階層資料（廠 → 線 → 站、事業部 → 產品線 → 料號）每個節點是一個圓，子節點裝在父節點裡，
 * 最內層圓的面積和數值成正比。點一個圓就「鑽進去」放大到那一層，麵包屑隨時回到上層。
 *
 * - 第一層各一個顏色，往下沿用同一色、越深層越實
 * - 滑過任何圓看路徑、數值、佔上一層與佔全部的比例
 * - 點有子節點的圓放大（v-model:focus-path）；點葉子發 node-click；點空白或目前焦點回上一層
 * - 鍵盤：Tab 進圖後 ← → 在同層切換、Enter 放大或選取、Esc / Backspace 回上一層
 * - searchable：搜尋整棵樹的名稱（v-model:highlight），符合的圓加粗框、其他淡化，點結果放大到它所在的那一層
 */

export interface CirclePackNodeEvent {
  name: string
  /** 從第一層到自己的名稱 */
  path: string[]
  depth: number
  value: number
  /** 佔上一層的比例（0～1） */
  share: number
  /** 佔全部的比例（0～1） */
  rootShare: number
  /** 子節點數；葉子為 0 */
  children: number
}

export interface CirclePackChartProps {
  data: CirclePackDatum | null
  /** 目前放大的節點路徑（v-model:focus-path）；[] = 全部 */
  focusPath?: string[]
  /** 第一層顏色（依名稱）；沒給的用預設色盤 */
  colors?: Record<string, string>
  /** 父圓與子圓之間的間隔（px） */
  padding?: number
  /** 直徑上限（px）；autoResize 時不超過容器寬度 */
  size?: number
  /** 半徑小於這個值（px）不寫標籤 */
  labelMinRadius?: number
  /** 放大動畫毫秒（使用者設定減少動態時不播） */
  duration?: number
  /** 搜尋關鍵字（v-model:highlight） */
  highlight?: string
  /** 顯示搜尋框 */
  searchable?: boolean
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.circlePack)

const props = withDefaults(defineProps<CirclePackChartProps>(), {
  focusPath: () => [],
  colors: () => ({}),
  padding: 3,
  size: 480,
  labelMinRadius: 16,
  duration: 450,
  highlight: '',
  searchable: true,
  width: 520,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'node-click', node: CirclePackNodeEvent): void
  (e: 'node-hover', node: CirclePackNodeEvent | null): void
  (e: 'update:focusPath', path: string[]): void
  (e: 'update:highlight', query: string): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover })
const reduceMotion = usePrefersReducedMotion()

/** 圖可以用的高度：在 ChptChartFrame 裡配合外框（放大檢視時跟著變大），其他地方就是 size */
const room = useFrameHeight(props, { prop: 'size', min: () => 160, drawn: (): number => diameter.value })
const diameter = computed(() => Math.max(160, Math.min(room.value, effectiveWidth.value)))
/** 版面一律用固定邊長計算，畫的時候再縮放，尺寸改變時焦點不會跑掉 */
const LAYOUT = 1000
const nodes = computed(() => packLayout(props.data, LAYOUT, (props.padding * LAYOUT) / diameter.value))
const byId = computed(() => new Map(nodes.value.map((n) => [n.id, n])))
const root = computed(() => nodes.value[0])
const hasData = computed(() => !!root.value)
const rootName = computed(() => props.data?.name || t.value.title)

// === 焦點與視窗 ===
const focusId = ref<string | null>(null)
const focusNode = computed(() => (focusId.value ? byId.value.get(focusId.value) : undefined) ?? root.value)
function syncFocusFromProp(): void {
  const n = findPackNode(nodes.value, props.focusPath)
  focusId.value = n?.id ?? null
}
syncFocusFromProp()

const view = ref<[number, number, number]>(root.value ? packView(focusNode.value!) : [LAYOUT / 2, LAYOUT / 2, LAYOUT])
const k = computed(() => diameter.value / view.value[2])
const sx = (x: number) => (x - view.value[0]) * k.value + diameter.value / 2
const sy = (y: number) => (y - view.value[1]) * k.value + diameter.value / 2

let raf = 0
function animateTo(target: [number, number, number]): void {
  if (raf) cancelAnimationFrame(raf)
  const dur = reduceMotion.value || typeof requestAnimationFrame === 'undefined' ? 0 : props.duration
  if (dur <= 0) {
    view.value = target
    return
  }
  const interp = d3.interpolateZoom(view.value, target)
  const start = performance.now()
  const total = Math.max(dur, interp.duration * 0.6 > dur * 2 ? dur * 2 : dur)
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / total)
    view.value = interp(d3.easeCubicInOut(p)) as [number, number, number]
    raf = p < 1 ? requestAnimationFrame(step) : 0
  }
  raf = requestAnimationFrame(step)
}
onUnmounted(() => {
  if (raf) cancelAnimationFrame(raf)
})

function setFocus(n: PackNode, announce = true): void {
  const changed = n.id !== focusNode.value?.id
  focusId.value = n.id
  animateTo(packView(n))
  if (!changed) return
  emit('update:focusPath', [...n.path])
  if (announce) liveText.value = t.value.focusText(n.name || rootName.value, n.childIds.length)
}
function zoomToNode(id: string): void {
  const n = byId.value.get(id)
  if (n) setFocus(n)
}
function zoomOut(): void {
  const f = focusNode.value
  if (!f?.parentId) return
  const p = byId.value.get(f.parentId)
  if (p) {
    setFocus(p)
    active.value = f.id
  }
}

watch(
  () => props.focusPath,
  (path) => {
    const n = findPackNode(nodes.value, path)
    if (n && n.id !== focusNode.value?.id) {
      focusId.value = n.id
      animateTo(packView(n))
    }
  },
)
watch(nodes, () => {
  // 資料更新：焦點退回仍存在的祖先，視窗直接跳過去
  const n = findPackNode(nodes.value, focusNode.value?.path ?? props.focusPath)
  focusId.value = n?.id ?? null
  if (n) view.value = packView(n)
  if (active.value && !byId.value.has(active.value)) clearHover()
})

const crumbs = computed(() => {
  const f = focusNode.value
  if (!f) return []
  const out = [{ id: root.value!.id, name: rootName.value }]
  f.path.forEach((_, i) => {
    const n = findPackNode(nodes.value, f.path.slice(0, i + 1))
    if (n) out.push({ id: n.id, name: n.name })
  })
  return out
})

/** 焦點底下最多畫兩層；太小的圓不畫 */
const drawn = computed(() => {
  const f = focusNode.value
  if (!f) return []
  const prefix = f.path
  return nodes.value.filter((n) => {
    if (n.r * k.value < 0.8) return false
    if (n.depth > f.depth + 2) return false
    // 焦點以外的分支（放大後在畫面外）
    for (let i = 0; i < prefix.length && i < n.path.length; i++) if (n.path[i] !== prefix[i]) return false
    return true
  })
})
const focusChildren = computed(() => (focusNode.value?.childIds ?? []).map((id) => byId.value.get(id)).filter((n): n is PackNode => !!n))
const labeled = computed(() => focusChildren.value.filter((n) => n.r * k.value >= props.labelMinRadius))
const fitLabel = (name: string, radius: number) => packLabelFit(name, radius)

// === 顏色 ===
const tops = computed(() => nodes.value.filter((n) => n.depth === 1).map((n) => n.name))
function hueOf(n: PackNode): string {
  if (!n.top) return chartTheme.grid
  if (props.colors[n.top]) return props.colors[n.top]
  const i = tops.value.indexOf(n.top)
  return chartPalette.categorical[(i < 0 ? 0 : i) % chartPalette.categorical.length]
}
const maxDepth = computed(() => nodes.value.reduce((m, n) => Math.max(m, n.depth), 0))
function circleStyle(n: PackNode): Record<string, string | number> {
  if (n.depth === 0) return { fill: chartTheme.surfaceMuted, stroke: chartTheme.grid, fillOpacity: 1 }
  const leaf = n.childIds.length === 0
  const hue = hueOf(n)
  const depthT = maxDepth.value > 1 ? (n.depth - 1) / (maxDepth.value - 1) : 1
  const isActive = n.id === activeId.value
  const isMatch = matchIds.value.has(n.id)
  const isHolder = matchHolders.value.has(n.id)
  // ✅ 搜尋時：跟符合節點無關的圓淡化
  const fade = matches.value.length > 0 && !matchRelated.value.has(n.id) ? 0.3 : 1
  return {
    fill: hue,
    fillOpacity: (leaf ? (isActive ? 0.95 : 0.72) : 0.12 + 0.18 * depthT + (isActive ? 0.12 : 0)) * fade,
    stroke: isActive ? chartTheme.text : isMatch || isHolder ? chartTheme.accent : hue,
    strokeOpacity: (isMatch || isHolder ? 1 : leaf ? 0.9 : 0.6) * fade,
  }
}

// === 格式 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const valueText = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const pct = (share: number) => d3.format('.1~%')(share)

function nodeEvent(n: PackNode | undefined): CirclePackNodeEvent | null {
  if (!n) return null
  return { name: n.depth === 0 ? rootName.value : n.name, path: [...n.path], depth: n.depth, value: n.value, share: n.share, rootShare: n.rootShare, children: n.childIds.length }
}

const ariaLabel = computed(() => {
  const top = byId.value.get(root.value?.childIds[0] ?? '')
  return `${t.value.summary(props.title || rootName.value, tops.value.length, top?.name ?? '', top ? valueText(top.value) : '', root.value ? valueText(root.value.value) : '')}${t.value.keyHint}`
})

// === 滑過與 tooltip ===
const active = ref<string | null>(null)
const activeId = computed(() => active.value)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
const tooltipData = computed(() => (tooltipVisible.value && active.value ? nodeEvent(byId.value.get(active.value)) : null))
/**
 * 窄圖（手機）時左右都放不下提示框：改成水平置中、夾在圖內，放在點的上方或下方
 */
function narrowPlacement(x: number, y: number, w: number, h: number, boxW: number): Record<string, string | undefined> {
  const bw = Math.min(boxW, w)
  const left = Math.max(0, Math.min(w - bw, x - bw / 2))
  const below = y < h / 2
  return { left: `${left}px`, top: below ? `${y + 16}px` : undefined, bottom: below ? undefined : `${h - y + 16}px`, maxWidth: `${w}px` }
}
const tooltipStyle = computed(() =>
  diameter.value < 400
    ? narrowPlacement(tipPos.value.x, tipPos.value.y, diameter.value, diameter.value, 200)
    : tooltipPlacement(tipPos.value.x, tipPos.value.y, diameter.value, diameter.value, 200, 100),
)

function show(n: PackNode, x: number, y: number): void {
  const changed = n.id !== active.value
  active.value = n.id
  tooltipVisible.value = true
  tipPos.value = { x, y }
  if (!changed) return
  const ev = nodeEvent(n)
  if (ev) {
    liveText.value = t.value.nodeText(ev.name, valueText(ev.value), pct(ev.share))
    emit('node-hover', ev)
  }
}
function onEnter(n: PackNode, event: MouseEvent): void {
  // 根不顯示提示（就是整張圖）
  if (n.depth === 0) {
    clearHover()
    return
  }
  const rect = (event.currentTarget as SVGElement).ownerSVGElement?.getBoundingClientRect()
  show(n, event.clientX - (rect?.left ?? 0), event.clientY - (rect?.top ?? 0))
}
function clearHover(): void {
  if (!active.value && !tooltipVisible.value) return
  active.value = null
  tooltipVisible.value = false
  emit('node-hover', null)
}
function activate(n: PackNode): void {
  if (n.id === focusNode.value?.id) {
    zoomOut()
    return
  }
  if (n.childIds.length) {
    // 點到孫子層時，先放大到焦點的直接子層那一個
    const f = focusNode.value
    const target = f && n.depth > f.depth + 1 ? findPackNode(nodes.value, n.path.slice(0, f.depth + 1)) : n
    if (target) setFocus(target)
    return
  }
  const ev = nodeEvent(n)
  if (ev) emit('node-click', ev)
}
function onNodeClick(n: PackNode, event: MouseEvent): void {
  if (n.depth === 0) {
    zoomOut()
    return
  }
  // 觸控沒有 hover：點一下也顯示提示
  const rect = (event.currentTarget as SVGElement).ownerSVGElement?.getBoundingClientRect()
  if (n.childIds.length === 0) show(n, event.clientX - (rect?.left ?? 0), event.clientY - (rect?.top ?? 0))
  activate(n)
}

function showAt(n: PackNode): void {
  show(n, sx(n.x), Math.max(8, sy(n.y) - n.r * k.value * 0.4))
}
function onKeydown(event: KeyboardEvent): void {
  const list = focusChildren.value
  if (!list.length && event.key !== 'Escape' && event.key !== 'Backspace') return
  const cur = list.findIndex((n) => n.id === active.value)
  let next = -1
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = cur < 0 ? 0 : (cur + 1) % list.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = cur < 0 ? list.length - 1 : (cur - 1 + list.length) % list.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = list.length - 1
  else if ((event.key === 'Enter' || event.key === ' ') && cur >= 0) {
    event.preventDefault()
    const n = list[cur]
    activate(n)
    // 放大後焦點移到新一層的第一個
    if (n.childIds.length) {
      const first = byId.value.get(n.childIds[0])
      if (first) {
        active.value = null
        showAtAfterZoom(first)
      }
    }
    return
  } else if (event.key === 'Escape' || event.key === 'Backspace') {
    if (!focusNode.value?.parentId) {
      if (event.key === 'Escape' && (active.value || tooltipVisible.value)) event.preventDefault()
      clearHover()
      return
    }
    event.preventDefault()
    const from = focusNode.value
    zoomOut()
    active.value = null
    showAtAfterZoom(from)
    return
  } else return
  event.preventDefault()
  showAt(list[next])
}
/** 放大動畫結束後才知道最終位置：先用目標視窗算一次 */
function showAtAfterZoom(n: PackNode): void {
  const f = focusNode.value
  if (!f) return
  const [vx, vy, vd] = packView(f)
  const kk = diameter.value / vd
  show(n, (n.x - vx) * kk + diameter.value / 2, Math.max(8, (n.y - vy) * kk + diameter.value / 2 - n.r * kk * 0.4))
}

// === 搜尋 ===
const MAX_MATCHES = 8
const svgRef = ref<SVGSVGElement | null>(null)
const query = ref(props.highlight ?? '')
watch(
  () => props.highlight,
  (v) => (query.value = v ?? ''),
)
const matches = computed(() => searchPack(nodes.value, query.value))
const matchIds = computed(() => new Set(matches.value.map((m) => m.id)))
/** 是否為 a 的祖先或子孫（含自己） */
const onBranch = (n: PackNode, a: PackNode) => {
  const [short, long] = n.depth <= a.depth ? [n, a] : [a, n]
  return short.path.every((p, i) => long.path[i] === p)
}
/** 符合的節點與它們的祖先、子孫：搜尋時不淡化 */
const matchRelated = computed(() => {
  const out = new Set<string>()
  if (!matches.value.length) return out
  for (const n of nodes.value) if (matches.value.some((m) => onBranch(n, m))) out.add(n.id)
  return out
})
/** 符合的節點還在沒畫出來的深層時，改標示畫得到的最近一層上層（虛線框），不然圖上看不出在哪裡 */
const matchHolders = computed(() => {
  const out = new Set<string>()
  if (!matches.value.length) return out
  const shown = new Set(drawn.value.map((n) => n.id))
  for (const m of matches.value) {
    let n: PackNode | undefined = m
    while (n && !shown.has(n.id)) n = n.parentId ? byId.value.get(n.parentId) : undefined
    if (n && n.id !== m.id && n.depth > 0 && !matchIds.value.has(n.id)) out.add(n.id)
  }
  return out
})
/** 有字才清掉；空的時候放行，外面的對話框才關得掉 */
function onSearchEscape(event: KeyboardEvent): void {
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
/** 跳到符合的節點：放大到它的上一層，並顯示它的 tooltip */
function goToMatch(n: PackNode): void {
  const parent = n.parentId ? byId.value.get(n.parentId) : undefined
  if (parent) setFocus(parent)
  svgRef.value?.focus()
  active.value = null
  showAtAfterZoom(n)
}

defineExpose({
  /** 搜尋節點名稱 */
  search: (q: string) => setQuery(q),
  /** 清除搜尋 */
  clearSearch: () => setQuery(''),
  /** 符合搜尋的節點（依數值由大到小） */
  matches: () => matches.value,
  /** 放大到某個路徑；[] 回到全部 */
  zoomTo: (path: string[]) => {
    const n = findPackNode(nodes.value, path)
    if (n) setFocus(n)
  },
  /** 回上一層 */
  zoomOut,
  /** 目前焦點的路徑 */
  focusPath: () => [...(focusNode.value?.path ?? [])],
  /** 所有節點（版面座標以 1000 × 1000 計） */
  nodes: () => nodes.value,
})
</script>

<style scoped>
.cp-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

.cp-link:hover {
  text-decoration: underline;
}

.cp-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.cp-svg {
  outline: none;
}

.cp-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 50%;
}
</style>
