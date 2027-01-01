<template>
  <div class="metric-tree-chart flex flex-col gap-2 sr-only-parent">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 v-if="props.title" :id="`${uid}-title`" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <p v-if="worst" class="text-xs text-content-secondary" data-worst-summary>
        {{ t.worstSummary(worst.label, pct(worst.variancePct!)) }}
      </p>
      <div v-if="resolved && hasChildren" class="ml-auto flex gap-1">
        <ChptButton size="xs" color="secondary" is-outline icon="unfold_more" data-export-ignore data-expand-all @click="expandAll">{{ t.expandAll }}</ChptButton>
        <ChptButton size="xs" color="secondary" is-outline icon="unfold_less" data-export-ignore data-collapse-all @click="collapseAll">{{ t.collapseAll }}</ChptButton>
      </div>
    </div>

    <p v-if="!resolved" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else v-scroll-region.hint class="chart-scroller grid grid-cols-1 overflow-auto rounded-lg border border-stroke-light bg-surface-secondary text-content-primary p-3">
      <div class="relative" :style="{ width: `${size.w}px`, height: `${size.h}px` }" role="tree" :aria-labelledby="props.title ? `${uid}-title` : undefined" :aria-label="props.title ? undefined : t.title" @keydown="onKeydown">
        <!-- 連線與運算子 -->
        <svg :width="size.w" :height="size.h" class="pointer-events-none absolute inset-0" aria-hidden="true">
          <g v-for="l in links" :key="l.key">
            <path :d="l.d" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.axis }" />
          </g>
          <g v-for="o in opMarks" :key="o.key" data-op-mark>
            <circle :cx="o.x" :cy="o.y" r="10" :style="{ fill: chartTheme.surface, stroke: chartTheme.axis }" stroke-width="1.5" />
            <text :x="o.x" :y="o.y" dy="0.35em" text-anchor="middle" font-size="13" font-weight="700" :style="{ fill: chartTheme.text }">{{ o.op }}</text>
          </g>
        </svg>

        <!-- 節點 -->
        <button
          v-for="p in placed"
          :key="p.node.id"
          :ref="(el) => setNodeEl(p.node.id, el as HTMLElement | null)"
          type="button"
          role="treeitem"
          :aria-level="p.node.depth + 1"
          :aria-expanded="p.node.children.length ? expanded.has(p.node.id) : undefined"
          :aria-selected="selectedId === p.node.id"
          :aria-label="nodeAria(p.node)"
          :tabindex="focusId === p.node.id ? 0 : -1"
          class="metric-node absolute flex flex-col justify-between overflow-hidden rounded-lg border border-l-4 bg-surface-primary px-2.5 py-1.5 text-left shadow-sm transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="[selectedId === p.node.id ? 'border-stroke-focus' : 'border-stroke-light', worst?.id === p.node.id ? 'ring-2 ring-danger' : '']"
          :style="{ left: `${p.x}px`, top: `${p.y}px`, width: `${NODE_W}px`, height: `${NODE_H}px`, borderLeftColor: statusColor(p.node.status) }"
          :data-node="p.node.id"
          :data-status="p.node.status"
          @click="onNodeClick(p.node)"
          @focus="focusId = p.node.id"
        >
          <!-- 各段之間留空白（flex 裡不佔位置）：名稱以「營收 1,229 萬元，目標…」開頭（WCAG 2.5.3），沒有空白「OEE79.9%」會黏在一起 -->
          <span class="flex w-full items-center gap-1">
            <span class="min-w-0 flex-1 truncate text-xs font-medium text-content-secondary" :title="p.node.label">{{ p.node.label }}</span>{{ ' ' }}
            <ChptIcon v-if="p.node.children.length" :size="16" color="current" class="shrink-0 text-content-tertiary" aria-hidden="true">
              {{ expanded.has(p.node.id) ? 'chevron_left' : 'chevron_right' }}
            </ChptIcon>
          </span>{{ ' ' }}
          <span class="flex items-baseline gap-1">
            <span class="text-base font-semibold tabular-nums text-content-primary" data-value>{{ p.node.value === null ? '—' : fmt(p.node.value, p.node) }}</span>
            <span v-if="p.node.computedValue" class="text-[10px] text-content-tertiary">{{ t.computed }}</span>
            <span v-if="isSimulated(p.node)" class="mt-sim-tag text-[10px] font-semibold" data-simulated>{{ t.simTag }}</span>
          </span>{{ ' ' }}
          <span class="flex w-full items-center gap-1 text-[11px] tabular-nums">
            <span class="min-w-0 truncate text-content-tertiary">{{ p.node.target === null ? t.noTarget : t.target(fmt(p.node.target, p.node)) }}</span>{{ ' ' }}
            <span v-if="p.node.variancePct !== null" class="ml-auto shrink-0 font-semibold" :style="{ color: statusText(p.node.status) }" data-variance>{{ pct(p.node.variancePct) }}</span>
          </span>
        </button>
      </div>
    </div>
    <div v-if="simActive && simSummary" class="flex flex-wrap items-center gap-2 rounded-md border border-stroke-light bg-surface-secondary text-content-primary px-3 py-1.5 text-xs" data-sim-banner>
      <span class="font-medium text-content-primary tabular-nums">{{ simSummary }}</span>
      <button type="button" class="mt-link ml-auto touch-target" data-export-ignore data-sim-clear @click="clearOverrides">{{ t.simClear }}</button>
    </div>

    <div v-if="selectedNode" class="rounded-lg border border-stroke-light bg-surface-primary text-content-primary px-3 py-2 text-xs" data-metric-detail>
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1 pointer-coarse:gap-y-2">
        <span class="font-semibold text-content-primary" data-detail-title>{{ selectedNode.label }}</span>
        <span class="tabular-nums text-content-secondary" data-detail-text>{{ detailText }}</span>
        <button type="button" class="mt-link ml-auto touch-target" data-export-ignore data-close-detail @click="setSelected(null)">{{ t.closeDetail }}</button>
      </div>
      <div v-if="props.simulatable && selectedNode.value !== null" class="mt-2 flex flex-wrap items-center gap-2" data-sim-controls>
        <label :for="`${uid}-sim`" class="text-content-secondary">{{ t.simLabel }}</label>
        <input
          :id="`${uid}-sim`"
          :key="selectedNode.id"
          type="number"
          :inputmode="(selectedNode.value ?? 0) < 0 ? undefined : 'decimal'"
          step="any"
          v-value.lazy="simInputValue"
          class="w-28 rounded border border-stroke-medium bg-surface-primary px-2 py-0.5 tabular-nums text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-sim-input
          @change="onSimInput"
        />
        <ChptButton v-for="s in SIM_STEPS" :key="s" size="xs" color="secondary" is-outline data-export-ignore :data-sim-step="s" @click="stepSim(s)">{{ pct(s) }}</ChptButton>
        <button v-if="selectedOverridden" type="button" class="mt-link touch-target" data-export-ignore data-sim-reset @click="setOverride(selectedNode.id, null)">{{ t.simReset }}</button>
      </div>
    </div>

    <ul v-if="resolved" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
      <li v-for="s in LEGEND" :key="s" class="inline-flex items-center gap-1">
        <span class="inline-block h-3 w-1 rounded-sm" :style="{ background: statusColor(s) }" aria-hidden="true"></span>{{ t.status[s] }}
      </li>
      <li class="text-content-tertiary">{{ t.hint(pct(props.tolerance, false)) }}<span data-export-ignore>{{ t.expandHint }}</span></li>
    </ul>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import { isShortcut, vValue } from '../shared/typing'
import * as d3 from 'd3'
import ChptButton from '../ui/ChptButton.vue'
import ChptIcon from '../ui/ChptIcon.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useKeepFocus } from './composables/useKeepFocus'
import { resolveMetricTree, simulateMetricTree, visibleMetrics, worstMetric, type MetricNode, type MetricStatus, type ResolvedMetric } from './utils/metricTree'
import { numberText, tidyNumber } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { maxOf } from './utils/extent'

/**
 * MetricTreeChart —— 指標樹（KPI 拆解）
 *
 * 由左往右把一個指標拆成驅動因子：營收 = 單價 × 數量、OEE = 稼動率 × 性能 × 良率…。每個節點顯示實績、目標與差異率，
 * 左邊色條表示好 / 壞 / 持平（依 higherIsBetter 與容許範圍）；上層沒給值時由子節點依運算子算出來。
 * 差異最不利的葉節點會框起來並列在標題旁，直接指出「問題出在哪」。
 * 鍵盤照 WAI-ARIA tree：↑ ↓ 移動、→ 展開 / 進到第一個子節點、← 收合 / 回到上層、Home / End、Enter 選取並切換展開。
 */
export interface MetricTreeChartProps {
  data: MetricNode | null
  /** 差異率在這個範圍內算持平（0.02 = ±2%） */
  tolerance?: number
  /** 一開始展開到第幾層（0 = 只有根） */
  expandDepth?: number
  /** 框出差異最不利的葉節點，並自動展開到它 */
  highlightWorst?: boolean
  /** 數值格式（預設 4 位有效數字 + 單位） */
  valueFormat?: (v: number, node: ResolvedMetric) => string
  title?: string
  emptyText?: string
  /** v-model:selected：選取的節點 id */
  selected?: string | null
  /** v-model:overrides：模擬值（節點 id → 值）；上層依運算子重算 */
  overrides?: Record<string, number> | null
  /** 選取節點時可輸入模擬值（what-if） */
  simulatable?: boolean
}

const props = withDefaults(defineProps<MetricTreeChartProps>(), {
  tolerance: 0.02,
  expandDepth: 1,
  highlightWorst: true,
  valueFormat: undefined,
  title: '',
  emptyText: undefined,
  selected: null,
  overrides: null,
  simulatable: true,
})

const emit = defineEmits<{
  /** 選取節點 */
  (e: 'select', node: ResolvedMetric): void
  /** 展開 / 收合 */
  (e: 'toggle', id: string, expanded: boolean): void
  /** 選取改變（null 為取消） */
  (e: 'update:selected', id: string | null): void
  /** 模擬值改變 */
  (e: 'update:overrides', overrides: Record<string, number>): void
}>()

const i18n = useLocale()
useKeepFocus()
const t = computed(() => i18n.value.metricTree)
const uid = useId()
const LEGEND: MetricStatus[] = ['good', 'neutral', 'bad']

// ---- 模擬值（what-if） ----
const overridesLocal = ref<Record<string, number>>({ ...(props.overrides ?? {}) })
watch(
  () => props.overrides,
  (o) => (overridesLocal.value = { ...(o ?? {}) }),
)
const simActive = computed(() => Object.keys(overridesLocal.value).length > 0)
/** 實績（沒有模擬） */
const baseResolved = computed(() => (props.data ? resolveMetricTree(props.data, props.tolerance) : null))
/** 畫面上的樹：有模擬值時套用 */
const resolved = computed(() => (baseResolved.value && simActive.value ? simulateMetricTree(baseResolved.value, overridesLocal.value, props.tolerance) : baseResolved.value))
const baseValues = computed(() => {
  const m = new Map<string, number | null>()
  const walk = (n: ResolvedMetric) => {
    m.set(n.id, n.value)
    n.children.forEach(walk)
  }
  if (baseResolved.value) walk(baseResolved.value)
  return m
})
const worst = computed(() => (props.highlightWorst && resolved.value ? worstMetric(resolved.value) : null))
const hasChildren = computed(() => !!resolved.value?.children.length)

// ---- 展開狀態 ----
const expanded = ref(new Set<string>())
/** 使用者自己收起來的 */
let closed = new Set<string>()
/** 上一份資料裡有下層的節點 */
let parents: string[] = []
/** 每個節點最後是開著還是收著；一時不見的（先清空再填回來）也記著 */
const wasOpen = new Map<string, boolean>()
/** 第一次照 expandDepth 展開；🔧 之後資料更新時，展開、收合過的維持原樣（原本每次更新都重來一遍） */
function initExpanded() {
  const root = resolved.value
  if (!root) return
  for (const id of parents) wasOpen.set(id, expanded.value.has(id))
  const now = all().filter((n) => n.children.length)
  parents = now.map((n) => n.id)
  const set = new Set(now.filter((n) => wasOpen.get(n.id) ?? n.depth < props.expandDepth).map((n) => n.id))
  // 展開到最不利的節點（使用者自己收起來的不再打開）
  if (worst.value) {
    const path: string[] = []
    const find = (n: ResolvedMetric): boolean => {
      if (n.id === worst.value!.id) return true
      for (const c of n.children) {
        if (find(c)) {
          path.push(n.id)
          return true
        }
      }
      return false
    }
    find(root)
    path.forEach((id) => closed.has(id) || set.add(id))
  }
  expanded.value = set
}
watch(() => props.data, initExpanded, { immediate: true })

function setExpanded(id: string, open: boolean) {
  const next = new Set(expanded.value)
  if (open) next.add(id)
  else next.delete(id)
  expanded.value = next
  if (open) closed.delete(id)
  else closed.add(id)
  emit('toggle', id, open)
}
function all(): ResolvedMetric[] {
  const out: ResolvedMetric[] = []
  const walk = (n: ResolvedMetric) => {
    out.push(n)
    n.children.forEach(walk)
  }
  if (resolved.value) walk(resolved.value)
  return out
}
function expandAll() {
  expanded.value = new Set(all().filter((n) => n.children.length).map((n) => n.id))
  closed = new Set()
  announcement.value = t.value.expandedAll
}
function collapseAll() {
  closed = new Set(all().map((n) => n.id))
  expanded.value = new Set()
  if (resolved.value) focusId.value = resolved.value.id
  announcement.value = t.value.collapsedAll
}

// ---- 版面 ----
const NODE_W = 180
const NODE_H = 80
const H_GAP = 40
const V_GAP = 12

interface Placed {
  node: ResolvedMetric
  x: number
  y: number
}
const layout = computed(() => {
  const root = resolved.value
  const placed: Placed[] = []
  if (!root) return { placed, w: 0, h: 0 }
  let row = 0
  // 葉節點（或收合的節點）依序往下排，上層置中在子節點之間
  const place = (n: ResolvedMetric): number => {
    const kids = expanded.value.has(n.id) ? n.children : []
    let cy: number
    if (!kids.length) {
      cy = row * (NODE_H + V_GAP) + NODE_H / 2
      row++
    } else {
      const ys = kids.map(place)
      cy = (ys[0] + ys[ys.length - 1]) / 2
    }
    placed.push({ node: n, x: n.depth * (NODE_W + H_GAP), y: cy - NODE_H / 2 })
    return cy
  }
  place(root)
  const order = new Map(visibleMetrics(root, expanded.value).map((n, i) => [n.id, i]))
  placed.sort((a, b) => order.get(a.node.id)! - order.get(b.node.id)!)
  const maxDepth = maxOf(placed.map((p) => p.node.depth))
  return { placed, w: (maxDepth + 1) * NODE_W + maxDepth * H_GAP, h: row * (NODE_H + V_GAP) - V_GAP }
})
const placed = computed(() => layout.value.placed)
const size = computed(() => ({ w: layout.value.w, h: layout.value.h }))
const posOf = computed(() => new Map(placed.value.map((p) => [p.node.id, p])))

const links = computed(() =>
  placed.value.flatMap((p) => {
    if (!expanded.value.has(p.node.id)) return []
    const x0 = p.x + NODE_W
    const y0 = p.y + NODE_H / 2
    const mx = x0 + H_GAP / 2
    return p.node.children.map((c) => {
      const q = posOf.value.get(c.id)!
      const y1 = q.y + NODE_H / 2
      return { key: `${p.node.id}-${c.id}`, d: `M${x0},${y0}H${mx}V${y1}H${q.x}` }
    })
  }),
)
const opMarks = computed(() =>
  placed.value.flatMap((p) => (p.node.op && expanded.value.has(p.node.id) && p.node.children.length > 1 ? [{ key: p.node.id, op: p.node.op, x: p.x + NODE_W + H_GAP / 2, y: p.y + NODE_H / 2 }] : [])),
)

// ---- 文字與顏色 ----
const fmt = (v: number, n: ResolvedMetric) => (props.valueFormat ? props.valueFormat(v, n) : `${numberText(v, 4)}${n.unit ? ` ${n.unit}` : ''}`)
const pct = (v: number, signed = true) => (signed ? d3.format('+.1%')(v) : d3.format('.1~%')(v))
const statusColor = (s: MetricStatus) => (s === 'good' ? chartPalette.good : s === 'bad' ? chartPalette.critical : chartTheme.axis)
const statusText = (s: MetricStatus) => (s === 'good' ? chartTheme.success : s === 'bad' ? chartTheme.danger : chartTheme.textMuted)
const nodeAria = (n: ResolvedMetric) =>
  t.value.nodeLabel(
    n.label,
    n.value === null ? '—' : fmt(n.value, n),
    n.target === null ? t.value.noTarget : t.value.target(fmt(n.target, n)),
    n.variancePct === null ? '' : pct(n.variancePct),
    t.value.status[n.status],
    n.op && n.children.length ? t.value.ops[n.op] : '',
  )

// ---- 選取與鍵盤 ----
const selectedId = ref<string | null>(props.selected ?? null)
watch(
  () => props.selected,
  (id) => (selectedId.value = id ?? null),
)
function setSelected(id: string | null) {
  if (selectedId.value === id) return
  selectedId.value = id
  emit('update:selected', id)
}
const focusId = ref<string | null>(null)
watch(
  resolved,
  (r) => {
    if (!r || !posOf.value.has(focusId.value ?? '')) focusId.value = r?.id ?? null
  },
  { immediate: true },
)
const announcement = ref('')
const nodeEls = new Map<string, HTMLElement>()
const setNodeEl = (id: string, el: HTMLElement | null) => (el ? nodeEls.set(id, el) : nodeEls.delete(id))

function onNodeClick(n: ResolvedMetric) {
  setSelected(n.id)
  focusId.value = n.id
  emit('select', n)
  if (n.children.length) {
    const open = !expanded.value.has(n.id)
    setExpanded(n.id, open)
    announcement.value = open ? t.value.expanded(n.label) : t.value.collapsed(n.label)
  }
}

async function focusNode(id: string) {
  focusId.value = id
  await nextTick()
  nodeEls.get(id)?.focus()
}

function parentOf(id: string): ResolvedMetric | null {
  return all().find((n) => n.children.some((c) => c.id === id)) ?? null
}

function onKeydown(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const list = placed.value.map((p) => p.node)
  const i = list.findIndex((n) => n.id === focusId.value)
  const cur = list[i]
  if (!cur) return
  switch (e.key) {
    case 'Escape':
      // 🔧 Esc 先關閉明細（取消選取）
      if (selectedId.value) {
        e.preventDefault()
        setSelected(null)
      }
      return
    case 'ArrowDown':
      e.preventDefault()
      if (i < list.length - 1) focusNode(list[i + 1].id)
      return
    case 'ArrowUp':
      e.preventDefault()
      if (i > 0) focusNode(list[i - 1].id)
      return
    case 'Home':
      e.preventDefault()
      focusNode(list[0].id)
      return
    case 'End':
      e.preventDefault()
      focusNode(list[list.length - 1].id)
      return
    case 'ArrowRight':
      e.preventDefault()
      if (!cur.children.length) return
      if (!expanded.value.has(cur.id)) setExpanded(cur.id, true)
      else focusNode(cur.children[0].id)
      return
    case 'ArrowLeft': {
      e.preventDefault()
      if (cur.children.length && expanded.value.has(cur.id)) return setExpanded(cur.id, false)
      const parent = parentOf(cur.id)
      if (parent) focusNode(parent.id)
      return
    }
  }
}

// ---- 明細與模擬 ----
const SIM_STEPS = [-0.05, 0.05]
const selectedNode = computed(() => (selectedId.value && resolved.value ? (all().find((n) => n.id === selectedId.value) ?? null) : null))
const selectedOverridden = computed(() => !!selectedId.value && selectedId.value in overridesLocal.value)
const detailText = computed(() => {
  const n = selectedNode.value
  if (!n) return ''
  const parts = [n.value === null ? '—' : fmt(n.value, n), n.target === null ? t.value.noTarget : t.value.target(fmt(n.target, n))]
  if (n.variancePct !== null) parts.push(pct(n.variancePct))
  parts.push(t.value.status[n.status])
  return parts.join(' · ')
})
const simInputValue = computed(() => (selectedNode.value?.value == null ? '' : String(tidyNumber(selectedNode.value.value))))
function isSimulated(n: ResolvedMetric): boolean {
  if (!simActive.value) return false
  const base = baseValues.value.get(n.id) ?? null
  if (base === null || n.value === null) return base !== n.value
  return Math.abs(n.value - base) > 1e-9 * Math.max(1, Math.abs(base))
}
const simSummary = computed(() => {
  const root = resolved.value
  const base = baseResolved.value
  if (!root || !base || root.value === null || base.value === null) return ''
  const d = base.value ? (root.value - base.value) / Math.abs(base.value) : 0
  return t.value.simBanner(Object.keys(overridesLocal.value).length, root.label, fmt(base.value, base), fmt(root.value, root), pct(d))
})
function setOverride(id: string, v: number | null) {
  const next = { ...overridesLocal.value }
  const node = all().find((n) => n.id === id)
  if (v === null || !Number.isFinite(v)) delete next[id]
  else next[id] = v
  overridesLocal.value = next
  emit('update:overrides', { ...next })
  if (node) announcement.value = v === null ? t.value.simCleared : t.value.simulated(node.label, fmt(v, node))
}
function clearOverrides() {
  overridesLocal.value = {}
  emit('update:overrides', {})
  announcement.value = t.value.simCleared
}
function onSimInput(e: Event) {
  const raw = (e.target as HTMLInputElement).value
  if (!selectedNode.value || raw === '') return
  const v = Number(raw)
  if (Number.isFinite(v)) setOverride(selectedNode.value.id, v)
}
function stepSim(s: number) {
  const n = selectedNode.value
  if (!n || n.value === null) return
  setOverride(n.id, tidyNumber(n.value * (1 + s)))
}

defineExpose({
  expandAll,
  collapseAll,
  /** 計算後的整棵樹（有模擬值時已套用） */
  resolved: () => resolved.value,
  /** 選取節點；null 取消 */
  select: (id: string | null) => setSelected(id),
  /** 設定或清除（null）某個節點的模擬值 */
  simulate: (id: string, v: number | null) => setOverride(id, v),
  /** 清除全部模擬值 */
  clearSimulation: clearOverrides,
})
</script>

<style scoped>
.mt-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .mt-link:hover {
    text-decoration: underline;
  }
}
.mt-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
.mt-sim-tag {
  color: rgb(var(--t-accent));
}
</style>
