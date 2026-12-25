<template>
  <div class="sankey-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!layout.links.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">
        {{ props.emptyText ?? i18n.sankey.empty }}
      </p>
      <svg
        v-else
        :width="effectiveWidth"
        :height="chartHeight"
        class="block overflow-visible"
        role="group"
        :aria-label="props.title || i18n.sankey.title"
        @mouseleave="activeAt = null"
      >
        <g :transform="`translate(${MARGIN.left},${MARGIN.top})`">
          <!-- 連線：中心線 + 線寬 = 流量 -->
          <g fill="none">
            <path
              v-for="l in layout.links"
              :key="linkKeys[l.index]"
              :d="sankeyLinkPath(l)"
              :style="{ stroke: linkStroke(l), strokeWidth: Math.max(1, l.width), strokeOpacity: linkOpacity(l) }"
              class="sankey-link"
              :class="clickable ? 'cursor-pointer' : ''"
              :data-link="`${l.source.id}->${l.target.id}`"
              :data-highlighted="highlighted && highlighted.links.has(l) ? '' : undefined"
              @mouseenter="activeAt = { kind: 'link', source: l.source.id, target: l.target.id }"
              @click="emitLink(l)"
            />
            <!-- 鍵盤停著的連線：畫在節點與名稱底下，才不會蓋住名稱 -->
            <g v-if="focusedLink" class="pointer-events-none" data-link-ring>
              <path :d="sankeyLinkPath(focusedLink)" :style="{ stroke: chartTheme.accent, strokeWidth: Math.max(1, focusedLink.width) + 6 }" />
              <path :d="sankeyLinkPath(focusedLink)" :style="{ stroke: chartTheme.surface, strokeWidth: Math.max(1, focusedLink.width) + 2 }" />
              <path :d="sankeyLinkPath(focusedLink)" :style="{ stroke: linkStroke(focusedLink), strokeWidth: Math.max(1, focusedLink.width), strokeOpacity: 0.65 }" />
            </g>
          </g>
          <!-- 節點 -->
          <g
            v-for="n in layout.nodes"
            :key="n.id"
            :ref="(el) => setNodeEl(n.id, el as SVGGElement | null)"
            role="button"
            :tabindex="n.id === tabStop ? 0 : -1"
            :aria-label="nodeLabel(n)"
            :aria-pressed="props.selectable ? pinnedId === n.id : undefined"
            class="outline-none"
            :class="clickable || props.selectable ? 'cursor-pointer' : ''"
            :data-node="n.id"
            :data-selected="pinnedId === n.id ? '' : undefined"
            @mouseenter="activeAt = { kind: 'node', id: n.id }"
            @focus="onNodeFocus($event, n)"
            @blur="onNodeBlur"
            @keydown="onNodeKeydown($event, n)"
            @click="onNodeClick(n)"
          >
            <rect
              :x="n.x0"
              :y="n.y0"
              :width="n.x1 - n.x0"
              :height="Math.max(1, n.y1 - n.y0)"
              rx="2"
              :style="{ fill: nodeColor(n), opacity: nodeOpacity(n) }"
            />
            <rect
              v-if="pinnedId === n.id"
              :x="n.x0 - 2"
              :y="n.y0 - 2"
              :width="n.x1 - n.x0 + 4"
              :height="Math.max(1, n.y1 - n.y0) + 4"
              rx="3"
              fill="none"
              :style="{ stroke: chartTheme.text }"
              stroke-width="1.5"
              data-pinned-ring
            />
            <rect
              v-if="keyboardFocus === n.id"
              :x="n.x0 - 3"
              :y="n.y0 - 3"
              :width="n.x1 - n.x0 + 6"
              :height="Math.max(1, n.y1 - n.y0) + 6"
              rx="4"
              fill="none"
              :style="{ stroke: chartTheme.accent }"
              stroke-width="2"
            />
            <text
              v-if="labels.get(n.id)"
              :transform="`translate(${labels.get(n.id)!.x}, ${labels.get(n.id)!.y})${labels.get(n.id)!.vertical ? ' rotate(-90)' : ''}`"
              dy="0.35em"
              :text-anchor="labels.get(n.id)!.anchor"
              font-size="12"
              class="select-none"
              :style="{ fill: chartTheme.text, opacity: nodeOpacity(n), paintOrder: 'stroke', stroke: chartTheme.surface, strokeWidth: 3, strokeLinejoin: 'round' }"
            >
              {{ labels.get(n.id)!.text }}<tspan v-if="labels.get(n.id)!.withValue" :style="{ fill: chartTheme.textMuted }" font-size="11">{{ ` ${fmtValue(n.value)}` }}</tspan>
            </text>
          </g>
          <!-- 讓鍵盤停在連線上：Tab 先到節點、再到連線，所以另外疊一層在後面；看不見，也不擋滑鼠 -->
          <g fill="none" stroke="transparent" class="pointer-events-none">
            <path
              v-for="l in layout.links"
              :key="linkKeys[l.index]"
              :ref="(el) => setLinkEl(linkKeys[l.index], el as SVGPathElement | null)"
              :d="sankeyLinkPath(l)"
              :stroke-width="Math.max(1, l.width)"
              :role="linkRole"
              :tabindex="linkKeys[l.index] === linkStop ? 0 : -1"
              :aria-label="linkLines(l).join(', ')"
              class="outline-none"
              :data-link-stop="linkKeys[l.index]"
              @focus="onLinkFocus($event, l)"
              @blur="onLinkBlur"
              @keydown="onLinkKeydown($event, l)"
              @click="emitLink(l)"
            />
          </g>
        </g>
      </svg>

      <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tip">
        <div
          v-if="tip"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
          :style="tip.style"
          role="tooltip"
          data-tooltip
          data-export-ignore
        >
          <div v-for="(line, i) in tip.lines" :key="i" :class="i === 0 ? 'font-medium' : 'text-content-secondary'">{{ line }}</div>
        </div>
      </slot>
    </div>
    <!-- 追蹤中的節點：上下游摘要 -->
    <p v-if="pinnedNode" class="text-xs leading-5 tabular-nums text-content-secondary" data-trace-summary>
      <span>{{ traceText }}</span>
      <button
        type="button"
        class="ml-1 rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-export-ignore data-clear-selection
        @click="setSelected(null)"
      >{{ i18n.sankey.clear }}</button>
    </p>

    <!-- 給螢幕閱讀器的資料表：每一條流向 -->
    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || i18n.sankey.title }}</caption>
        <thead>
          <tr><th scope="col">{{ i18n.sankey.source }}</th><th scope="col">{{ i18n.sankey.target }}</th><th scope="col">{{ i18n.sankey.value }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="l in layout.links" :key="`t${l.index}`"><td>{{ l.source.label }}</td><td>{{ l.target.label }}</td><td>{{ fmtValue(l.value) }}</td></tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, watch } from 'vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { sankeyLabels, sankeyLayout, sankeyLinkPath, type SankeyLink, type SankeyLinkInput, type SankeyNode, type SankeyNodeInput } from './utils/sankey'
import { numberText } from './utils/numberText'
import { uniqueKeys } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * SankeyChart —— 流向圖（桑基圖）
 *
 * 用途：數量「從哪裡流到哪裡」—— 投入在各站之間的流向與損失、不良品的處置去向（重工 / 報廢 / 讓步放行）、
 * 物料從倉庫到各線。線寬就是數量，一眼看出大宗流向與漏掉的部分。
 *
 * - 欄依流向自動排（最長路徑），垂直位置來回調整減少交叉；有循環的連線會被略過（cycle 事件回報）
 * - 滑過節點：高亮經過它的所有上下游流向；滑過連線：高亮它與它的上下游
 * - tooltip 顯示數量與佔來源流出的比例
 * - selectable：點節點「追蹤」它的上下游（v-model:selected），圖下方寫出源頭與終點數、流入流出與未流出的損失；再點一次或按清除取消
 * - tooltip 另列「未流出」（流入大於流出的差，例如報廢）與連線佔目標流入的比例；可用 tooltip 插槽自訂
 * - 鍵盤：Tab 進入後 ↑↓ 同一欄、←→ 沿最大流量到上下游，Enter 等同點擊（selectable 時切換追蹤），Esc 先關提示再取消追蹤；目前的節點以 aria-live 念出。
 *   再按一次 Tab 到連線，方向鍵一樣是同一段的上一條、下一條與上下游最大的那一條
 * - 附一份隱藏的資料表給螢幕閱讀器（每一條流向）
 */

interface SankeyChartProps {
  nodes: SankeyNodeInput[]
  links: SankeyLinkInput[]
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 單位（tooltip 與數值後面） */
  unit?: string
  valueFormat?: ((value: number) => string) | null
  nodeWidth?: number
  nodePadding?: number
  /** justify：終點都放最後一欄；left：每個節點放最早能放的欄 */
  align?: 'justify' | 'left'
  /** 連線顏色：跟來源、跟目標、或一律中性灰 */
  linkColor?: 'source' | 'target' | 'neutral'
  /** 節點名稱後面顯示數量 */
  showValues?: boolean
  /** 點節點追蹤上下游（固定高亮） */
  selectable?: boolean
  /** 追蹤中的節點 id（v-model:selected） */
  selected?: string | null
  emptyText?: string
}

/** tooltip 插槽的資料 */
export interface SankeyTooltip {
  kind: 'node' | 'link'
  /** 節點 id，或連線的「來源 id->目標 id」 */
  id: string
  lines: string[]
  value: number
  /** 節點：流入大於流出的差；連線：null */
  loss: number | null
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<SankeyChartProps>(), {
  width: 720,
  height: 360,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  nodeWidth: 14,
  nodePadding: 14,
  align: 'justify',
  linkColor: 'source',
  showValues: true,
  selectable: false,
  selected: null,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'node-click', node: { id: string; label: string; value: number }): void
  (e: 'link-click', link: { source: string; target: string; value: number }): void
  /** 因為形成循環而無法畫出的連線 */
  (e: 'cycle', links: SankeyLinkInput[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
  (e: 'update:selected', id: string | null): void
}>()

const instance = getCurrentInstance()
const clickable = computed(() => !!(instance?.vnode.props?.onNodeClick || instance?.vnode.props?.onLinkClick))

const MARGIN = { top: 6, right: 4, bottom: 6, left: 4 }
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: () => (activeAt.value = null), marks: '[data-link], [data-node]' })
const chartHeight = computed(() => Math.max(40, effectiveHeight.value))

const layout = computed(() => {
  const res = sankeyLayout(props.nodes, props.links, {
    width: Math.max(10, effectiveWidth.value - MARGIN.left - MARGIN.right),
    height: Math.max(10, chartHeight.value - MARGIN.top - MARGIN.bottom),
    nodeWidth: props.nodeWidth,
    nodePadding: props.nodePadding,
    align: props.align,
  })
  if (res.cycles.length) void nextTick(() => emit('cycle', res.cycles))
  return res
})
const linkKeys = computed(() => uniqueKeys(layout.value.links.map((l) => `${l.source.id}->${l.target.id}`)))

// ---- 顏色 ----
const nodeColor = (n: SankeyNode) => n.color ?? chartPalette.categorical[n.index % chartPalette.categorical.length]
function linkStroke(l: SankeyLink): string {
  if (props.linkColor === 'neutral') return chartPalette.other
  return nodeColor(props.linkColor === 'target' ? l.target : l.source)
}

// ---- 高亮：經過滑過的節點 / 連線的所有上下游流向 ----
type Active = { kind: 'node'; node: SankeyNode } | { kind: 'link'; link: SankeyLink } | null
/** 滑過或聚焦的節點、連線。🔧 記編號：節點與連線物件在資料更新、改變大小後都會重建，記物件的話高亮與提示的數字會停在舊的 */
const activeAt = ref<{ kind: 'node'; id: string } | { kind: 'link'; source: string; target: string } | null>(null)
const active = computed<Active>(() => {
  const a = activeAt.value
  if (!a) return null
  if (a.kind === 'node') {
    const node = layout.value.nodes.find((n) => n.id === a.id)
    return node ? { kind: 'node', node } : null
  }
  const link = layout.value.links.find((l) => l.source.id === a.source && l.target.id === a.target)
  return link ? { kind: 'link', link } : null
})
// 資料更新後那個節點或連線不在了
watch(
  () => activeAt.value !== null && !active.value,
  (gone) => {
    if (gone) activeAt.value = null
  },
  { flush: 'post' }
)
// 追蹤中的節點：跟著 v-model:selected，沒綁 v-model 時也能自己切換
const pinnedId = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => {
    pinnedId.value = v
  }
)
const pinnedNode = computed(() => (props.selectable && pinnedId.value !== null ? (layout.value.nodes.find((n) => n.id === pinnedId.value) ?? null) : null))
/** 從節點往上 / 往下走過的所有節點與連線 */
function trace(start: SankeyNode, dir: 'up' | 'down', links: Set<SankeyLink>, nodes: Set<SankeyNode>): void {
  nodes.add(start)
  for (const l of dir === 'up' ? start.incoming : start.outgoing) {
    if (links.has(l)) continue
    links.add(l)
    trace(dir === 'up' ? l.source : l.target, dir, links, nodes)
  }
}
const highlighted = computed(() => {
  const a: Active = active.value ?? (pinnedNode.value ? { kind: 'node', node: pinnedNode.value } : null)
  if (!a) return null
  const links = new Set<SankeyLink>()
  const nodes = new Set<SankeyNode>()
  const up = (n: SankeyNode) => {
    nodes.add(n)
    for (const l of n.incoming) {
      if (links.has(l)) continue
      links.add(l)
      up(l.source)
    }
  }
  const down = (n: SankeyNode) => {
    nodes.add(n)
    for (const l of n.outgoing) {
      if (links.has(l)) continue
      links.add(l)
      down(l.target)
    }
  }
  if (a.kind === 'node') {
    up(a.node)
    down(a.node)
  } else {
    links.add(a.link)
    up(a.link.source)
    down(a.link.target)
  }
  return { links, nodes }
})
const linkOpacity = (l: SankeyLink) => (!highlighted.value ? 0.38 : highlighted.value.links.has(l) ? 0.65 : 0.08)
const nodeOpacity = (n: SankeyNode) => (!highlighted.value || highlighted.value.nodes.has(n) ? 1 : 0.35)
/** 欄距夠寬才在名稱後面接數量 */
const narrow = computed(() => {
  const ns = layout.value.nodes
  const xs = [...new Set(ns.map((n) => n.x0))].sort((a, b) => a - b)
  return xs.length > 1 && xs[1] - xs[0] < 180
})
const labels = computed(() =>
  sankeyLabels(layout.value.nodes, {
    width: Math.max(10, effectiveWidth.value - MARGIN.left - MARGIN.right),
    columns: layout.value.columns,
    value: props.showValues && !narrow.value ? (n) => fmtValue(n.value) : undefined,
  })
)

// ---- 文字 ----
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const fmtValue = (v: number) => `${fmt(v)}${props.unit ? ` ${props.unit}` : ''}`
const outTotal = (n: SankeyNode) => n.outgoing.reduce((s, l) => s + l.value, 0)
const inTotal = (n: SankeyNode) => n.incoming.reduce((s, l) => s + l.value, 0)
const share = (l: SankeyLink) => {
  const total = outTotal(l.source)
  return total ? `${((l.value / total) * 100).toFixed(1)}%` : ''
}
const pct = (v: number) => `${(v * 100).toFixed(1)}%`
/** 流入大於流出的差（中間站的損失，例如報廢）；不是中間站或沒有損失時為 null */
function lossOf(n: SankeyNode): number | null {
  if (!n.incoming.length || !n.outgoing.length) return null
  const d = inTotal(n) - outTotal(n)
  return d > inTotal(n) * 1e-9 ? d : null
}
function nodeLines(n: SankeyNode): string[] {
  const lines = [n.label]
  if (n.incoming.length) lines.push(i18n.value.sankey.inflow(fmtValue(inTotal(n))))
  if (n.outgoing.length) lines.push(i18n.value.sankey.outflow(fmtValue(outTotal(n))))
  const loss = lossOf(n)
  if (loss !== null) lines.push(i18n.value.sankey.loss(fmtValue(loss), pct(loss / inTotal(n))))
  return lines
}
function linkLines(l: SankeyLink): string[] {
  const lines = [`${l.source.label} → ${l.target.label}`, fmtValue(l.value), i18n.value.sankey.share(l.source.label, share(l))]
  const into = inTotal(l.target)
  // 目標不只一個來源時才有意義
  if (l.target.incoming.length > 1 && into > 0) lines.push(i18n.value.sankey.targetShare(l.target.label, pct(l.value / into)))
  return lines
}
// 節點旁有顯示數量時，名稱照畫面的順序以「名稱 數量」開頭（WCAG 2.5.3：語音操作照著念才點得到），再接流入 / 流出
const nodeLabel = (n: SankeyNode) => {
  const [first, ...rest] = nodeLines(n)
  return [labels.value.get(n.id)?.withValue ? `${first} ${fmtValue(n.value)}` : first, ...rest].join(', ')
}

const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const a = active.value
  if (!a) return null
  const w = effectiveWidth.value
  const h = chartHeight.value
  if (a.kind === 'node') {
    const n = a.node
    // 最後一欄的提示框在節點左側（右邊沒有空間）
    const x = MARGIN.left + (n.column < layout.value.columns - 1 || layout.value.columns === 1 ? n.x1 : n.x0)
    const y = MARGIN.top + (n.y0 + n.y1) / 2
    return { lines: nodeLines(n), style: tooltipPlacement(x, y, w, h) }
  }
  const l = a.link
  const x = MARGIN.left + (l.source.x1 + l.target.x0) / 2
  const y = MARGIN.top + (l.y0 + l.y1) / 2
  return { lines: linkLines(l), style: tooltipPlacement(x, y, w, h) }
})

const tooltipData = computed<SankeyTooltip | null>(() => {
  const a = active.value
  if (!a) return null
  if (a.kind === 'node') return { kind: 'node', id: a.node.id, lines: nodeLines(a.node), value: a.node.value, loss: lossOf(a.node) }
  return { kind: 'link', id: `${a.link.source.id}->${a.link.target.id}`, lines: linkLines(a.link), value: a.link.value, loss: null }
})

// ---- 追蹤 ----
const traceText = computed(() => {
  const n = pinnedNode.value
  if (!n) return ''
  const upNodes = new Set<SankeyNode>()
  const downNodes = new Set<SankeyNode>()
  trace(n, 'up', new Set(), upNodes)
  trace(n, 'down', new Set(), downNodes)
  const sources = [...upNodes].filter((x) => x !== n && !x.incoming.length).length
  const sinks = [...downNodes].filter((x) => x !== n && !x.outgoing.length).length
  const sep = i18n.value.sankey.separator
  return [i18n.value.sankey.trace(n.label, sources, sinks), ...nodeLines(n).slice(1)].join(sep)
})
function setSelected(id: string | null): void {
  pinnedId.value = id
  emit('update:selected', id)
  announcement.value = id === null ? i18n.value.sankey.cleared : traceText.value
}
function toggleTrace(n: SankeyNode): void {
  if (!props.selectable) return
  setSelected(pinnedId.value === n.id ? null : n.id)
}
function onNodeClick(n: SankeyNode): void {
  emitNode(n)
  toggleTrace(n)
}

function emitNode(n: SankeyNode): void {
  emit('node-click', { id: n.id, label: n.label, value: n.value })
}
function emitLink(l: SankeyLink): void {
  emit('link-click', { source: l.source.id, target: l.target.id, value: l.value })
}

// ---- 鍵盤 ----
const nodeEls = new Map<string, SVGGElement>()
function setNodeEl(id: string, el: SVGGElement | null): void {
  if (el) nodeEls.set(id, el)
  else nodeEls.delete(id)
}
const focusId = ref<string | null>(null)
const keyboardFocus = ref<string | null>(null)
const announcement = ref('')
const firstNodeId = computed(() => [...layout.value.nodes].sort((a, b) => a.column - b.column || a.y0 - b.y0)[0]?.id ?? null)
// Tab 停駐點：目前的節點還在就留著，否則是第一欄最上面的
const tabStop = computed(() => (focusId.value && layout.value.nodes.some((n) => n.id === focusId.value) ? focusId.value : firstNodeId.value))

function onNodeFocus(event: FocusEvent, n: SankeyNode): void {
  focusId.value = n.id
  keyboardFocus.value = isKeyboardFocus(event) ? n.id : null
  activeAt.value = { kind: 'node', id: n.id }
  announcement.value = nodeLabel(n)
}
/** 焦點離開節點時收起 tooltip（不然鍵盤使用者離開圖表後 tooltip 還留在畫面上） */
function onNodeBlur(): void {
  keyboardFocus.value = null
  if (activeAt.value?.kind === 'node') activeAt.value = null
}
function onNodeKeydown(event: KeyboardEvent, n: SankeyNode): void {
  if (isShortcut(event)) return
  const col = layout.value.nodes.filter((x) => x.column === n.column).sort((a, b) => a.y0 - b.y0)
  const i = col.indexOf(n)
  let next: SankeyNode | undefined
  if (event.key === 'ArrowUp') next = col[i - 1]
  else if (event.key === 'ArrowDown') next = col[i + 1]
  else if (event.key === 'ArrowRight') next = [...n.outgoing].sort((a, b) => b.value - a.value)[0]?.target
  else if (event.key === 'ArrowLeft') next = [...n.incoming].sort((a, b) => b.value - a.value)[0]?.source
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    onNodeClick(n)
    return
  } else if (event.key === 'Escape') {
    // 先關提示框，再按一次取消追蹤
    if (active.value) activeAt.value = null
    else if (pinnedNode.value) setSelected(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  if (!next) return
  focusId.value = next.id
  const id = next.id
  void nextTick(() => nodeEls.get(id)?.focus())
}

// 連線
const linkEls = new Map<string, SVGPathElement>()
function setLinkEl(key: string, el: SVGPathElement | null): void {
  if (el) linkEls.set(key, el)
  else linkEls.delete(key)
}
/** 停在哪一條、是不是用鍵盤移過來的（畫焦點框） */
const linkAt = ref<string | null>(null)
const keyboardLink = ref<string | null>(null)
const linkOf = (key: string | null): SankeyLink | null => (key === null ? null : (layout.value.links.find((l) => linkKeys.value[l.index] === key) ?? null))
const focusedLink = computed(() => linkOf(keyboardLink.value))
/** 從同一欄出發的連線，由上到下 */
const linksFrom = (column: number) => layout.value.links.filter((l) => l.source.column === column).sort((a, b) => a.y0 - b.y0)
const linkStop = computed(() => (linkOf(linkAt.value) ? linkAt.value : linkKeys.value[linksFrom(0)[0]?.index]))
/** 沒有人聽 link-click：停在上面只是看數量與比例 */
const linkRole = computed(() => (instance?.vnode.props?.onLinkClick ? 'button' : 'img'))

function onLinkFocus(event: FocusEvent, l: SankeyLink): void {
  linkAt.value = linkKeys.value[l.index]
  keyboardLink.value = isKeyboardFocus(event) ? linkAt.value : null
  activeAt.value = { kind: 'link', source: l.source.id, target: l.target.id }
}
function onLinkBlur(): void {
  keyboardLink.value = null
  if (activeAt.value?.kind === 'link') activeAt.value = null
}
function onLinkKeydown(event: KeyboardEvent, l: SankeyLink): void {
  if (isShortcut(event)) return
  const k = event.key
  if (k === 'Enter' || k === ' ') {
    event.preventDefault()
    emitLink(l)
    return
  }
  if (k === 'Escape') {
    if (active.value) activeAt.value = null
    else if (pinnedNode.value) setSelected(null)
    else return
    event.preventDefault()
    return
  }
  const beside = linksFrom(l.source.column)
  const largest = (list: SankeyLink[]) => [...list].sort((a, b) => b.value - a.value)[0]
  const moves: Record<string, () => SankeyLink | undefined> = {
    ArrowUp: () => beside[beside.indexOf(l) - 1],
    ArrowDown: () => beside[beside.indexOf(l) + 1],
    ArrowLeft: () => largest(l.source.incoming),
    ArrowRight: () => largest(l.target.outgoing),
    Home: () => beside[0],
    End: () => beside[beside.length - 1],
  }
  if (!moves[k]) return
  event.preventDefault()
  const next = moves[k]()
  if (!next) return
  const key = linkKeys.value[next.index]
  linkAt.value = key
  void nextTick(() => linkEls.get(key)?.focus())
}

defineExpose({
  /** 目前的版面（節點與連線的位置），自訂繪製或測試用 */
  layout: () => layout.value,
})
</script>
