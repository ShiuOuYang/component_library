<template>
  <div class="swimlane flex flex-col gap-2 text-sm">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 v-if="props.title" class="text-base font-semibold text-content-primary">
        {{ props.title }}
      </h3>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1" data-summary>
        <span class="text-content-secondary"
          >{{ t.swimlane.total }}
          <strong class="tabular-nums text-content-primary" data-total>{{
            t.swimlane.duration(totals.total)
          }}</strong></span
        >
        <span v-if="longest.path.length" class="text-content-secondary">
          {{ t.swimlane.longest }}
          <strong class="tabular-nums text-content-primary" data-longest>{{
            t.swimlane.duration(longest.minutes)
          }}</strong>
          <span class="text-xs">{{ t.swimlane.longestPath(longest.path.length) }}</span>
        </span>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <button
          v-if="longest.path.length"
          type="button"
          class="rounded-full border px-3 py-1 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="
            highlight
              ? 'border-accent bg-accent-subtle text-accent-on-subtle'
              : 'border-stroke-default text-content-secondary hover:bg-surface-tertiary'
          "
          :aria-pressed="highlight"
          data-toggle-longest
          @click="toggleHighlight()"
        >
          {{ t.swimlane.showLongest }}
        </button>
        <ChptButton
          v-if="props.exportable"
          size="xs"
          color="secondary"
          is-outline
          icon="download"
          data-export
          @click="download()"
          >{{ t.swimlane.exportPng }}</ChptButton
        >
      </div>
    </div>

    <p
      v-if="!layout.placed.size"
      class="rounded-lg border border-stroke-light py-8 text-center text-content-tertiary"
    >
      {{ t.swimlane.empty }}
    </p>
    <div v-else class="overflow-x-auto rounded-lg border border-stroke-light bg-surface-primary text-content-primary">
      <!-- 匯出用：w-max 讓這層是整張圖的寬度（外層捲動也不會被裁掉） -->
      <div ref="exportRef" class="w-max bg-surface-primary">
        <svg
          ref="svgRef"
          :width="size.width"
          :height="size.height"
          :viewBox="`0 0 ${size.width} ${size.height}`"
          role="group"
          :aria-label="t.swimlane.ariaLabel(layout.placed.size, props.lanes.length)"
          :aria-describedby="`${uid}-hint`"
          class="block"
          @keydown="onKey"
        >
          <defs>
            <marker
              :id="`${uid}-arrow`"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="9"
              markerHeight="9"
              markerUnits="userSpaceOnUse"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" :fill="role('content-tertiary')" />
            </marker>
            <marker
              :id="`${uid}-arrow-hl`"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="9"
              markerHeight="9"
              markerUnits="userSpaceOnUse"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" :fill="role('accent')" />
            </marker>
          </defs>

          <!-- 泳道 -->
          <g v-for="(lane, i) in props.lanes" :key="lane.id" :data-lane="lane.id">
            <rect
              :x="0"
              :y="i * LANE_H"
              :width="size.width"
              :height="LANE_H"
              :fill="role(i % 2 ? 'surface-secondary' : 'surface-primary')"
            />
            <rect
              :x="0"
              :y="i * LANE_H"
              :width="HEADER_W"
              :height="LANE_H"
              :fill="role('surface-tertiary')"
            />
            <line
              :x1="0"
              :x2="size.width"
              :y1="(i + 1) * LANE_H"
              :y2="(i + 1) * LANE_H"
              :stroke="role('stroke-light')"
            />
            <text
              :x="12"
              :y="i * LANE_H + LANE_H / 2 - (laneLines(lane.label).length - 1) * 8"
              :fill="role('content-primary')"
              font-size="13"
              font-weight="600"
              dominant-baseline="middle"
            >
              <tspan v-for="(ln, li) in laneLines(lane.label)" :key="li" :x="12" :dy="li ? 16 : 0">
                {{ ln }}
              </tspan>
            </text>
            <text
              v-if="totals.byLane[lane.id]"
              :x="12"
              :y="(i + 1) * LANE_H - 12"
              :fill="role('content-secondary')"
              font-size="11"
              data-lane-total
            >
              {{ t.swimlane.duration(totals.byLane[lane.id]) }}
            </text>
          </g>
          <line
            :x1="HEADER_W"
            :x2="HEADER_W"
            :y1="0"
            :y2="size.height"
            :stroke="role('stroke-default')"
          />

          <!-- 連線 -->
          <g fill="none" aria-hidden="true">
            <g
              v-for="e in routed"
              :key="e.index"
              :data-edge="`${e.edge.from}-${e.edge.to}`"
              :data-back="e.back || undefined"
            >
              <path
                :d="e.d"
                :stroke="role(e.hl ? 'accent' : 'content-tertiary')"
                :stroke-width="e.hl ? 2.25 : 1.5"
                :stroke-dasharray="e.back ? '5 4' : undefined"
                :marker-end="`url(#${uid}-${e.hl ? 'arrow-hl' : 'arrow'})`"
              />
              <text
                v-if="e.text"
                :x="e.lx"
                :y="e.ly"
                :fill="role(e.hl ? 'accent' : 'content-secondary')"
                font-size="11"
                :text-anchor="e.anchor"
                :stroke="role('surface-primary')"
                stroke-width="3"
                paint-order="stroke"
              >
                {{ e.text }}
              </text>
            </g>
          </g>

          <!-- 節點 -->
          <g
            v-for="n in nodeViews"
            :key="n.id"
            class="swim-node cursor-pointer outline-none"
            :tabindex="n.id === focusId ? 0 : -1"
            role="button"
            :aria-pressed="n.id === selectedId"
            :aria-label="n.aria"
            :data-node="n.id"
            :data-type="n.type"
            :data-longest="n.onPath || undefined"
            @click="select(n.id)"
            @focus="focusId = n.id"
          >
            <path
              class="swim-shape"
              :d="n.shape"
              :fill="role(n.fill)"
              :stroke="
                role(n.id === selectedId ? 'accent' : highlight && n.onPath ? 'accent' : n.stroke)
              "
              :stroke-width="n.id === selectedId ? 2.5 : highlight && n.onPath ? 2 : 1.25"
            />
            <text
              :x="n.cx"
              :y="n.ty"
              text-anchor="middle"
              :fill="role(n.text)"
              font-size="12.5"
              font-weight="600"
            >
              <tspan v-for="(ln, li) in n.lines" :key="li" :x="n.cx" :dy="li ? 15 : 0">
                {{ ln }}
              </tspan>
            </text>
            <text
              v-if="n.meta"
              :x="n.cx"
              :y="n.my"
              text-anchor="middle"
              :fill="role(n.muted)"
              font-size="10.5"
            >
              {{ n.meta }}
            </text>
          </g>
        </svg>
      </div>
    </div>
    <p :id="`${uid}-hint`" class="text-xs text-content-tertiary">{{ t.swimlane.hint }}</p>
    <div
      v-if="selectedView"
      class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2"
      aria-live="polite"
      data-detail
    >
      <p class="font-semibold text-content-primary">{{ selectedView.node.label }}</p>
      <p class="text-xs text-content-secondary">
        {{ t.swimlane.types[selectedView.node.type ?? 'step'] }} ·
        {{ laneLabel(selectedView.node.lane)
        }}<template v-if="selectedView.node.owner">
          · {{ t.swimlane.owner(selectedView.node.owner) }}</template
        ><template v-if="selectedView.node.minutes">
          · {{ t.swimlane.duration(selectedView.node.minutes) }}</template
        >
      </p>
      <p v-if="selectedView.node.description" class="mt-1 text-content-primary">
        {{ selectedView.node.description }}
      </p>
      <p v-if="selectedView.next.length" class="mt-1 text-xs text-content-secondary">
        {{ t.swimlane.next(selectedView.next) }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSwimlane 泳道流程圖 —— 跨部門 / 角色的作業流程（SOP、異常處理、簽核流程）。
 *
 * 每條泳道是一個部門或角色；節點有開始 / 步驟 / 判斷 / 文件 / 結束五種形狀，可標負責人與作業時間。
 * 欄位依流程先後自動排列（回頭的連線，例如重工、退回，以虛線繞到下方）；上方是總作業時間與最長路徑，
 * 可標示最長路徑。方向鍵在節點間移動（← → 沿著流程、↑ ↓ 換泳道），可匯出 PNG。
 */
import { computed, ref, useId, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import { useLocale } from '../shared/config'
import { downloadBlob } from '../shared/download'
import { exportChart } from '../charts/utils/chartExport'
import {
  layoutSwimlane,
  swimLongestPath,
  swimTotals,
  type SwimEdge,
  type SwimLane,
  type SwimNode,
  type SwimNodeType,
} from '../shared/swimlane'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isShortcut } from '../shared/typing'

export interface ChptSwimlaneProps {
  lanes: SwimLane[]
  nodes: SwimNode[]
  edges?: SwimEdge[]
  /** 選取的節點 id（v-model:selected） */
  selected?: string | null
  /** 標示最長路徑（v-model:highlight-longest） */
  highlightLongest?: boolean
  title?: string
  /** 顯示匯出 PNG 按鈕 */
  exportable?: boolean
  /** 匯出檔名（不含副檔名） */
  exportName?: string
}

const props = withDefaults(defineProps<ChptSwimlaneProps>(), {
  edges: () => [],
  selected: undefined,
  highlightLongest: undefined,
  title: '',
  exportable: true,
  exportName: 'swimlane',
})

const emit = defineEmits<{
  'update:selected': [id: string | null]
  'update:highlightLongest': [value: boolean]
  /** 點選或按 Enter 選取節點 */
  select: [node: SwimNode]
}>()

const t = useLocale()
useKeepFocus()
const uid = useId()
const role = (name: string) => `rgb(var(--t-${name}))`

const HEADER_W = 120
const COL_W = 176
const LANE_H = 120
const NODE_W = 136
const NODE_H = 60
const PAD = 16

const layout = computed(() => layoutSwimlane(props.lanes, props.nodes, props.edges))
const totals = computed(() => swimTotals(props.lanes, props.nodes))
const longest = computed(() => swimLongestPath(layout.value))
const onPath = computed(() => new Set(longest.value.path))
const size = computed(() => ({
  width: HEADER_W + PAD * 2 + Math.max(1, layout.value.cols) * COL_W,
  height: Math.max(1, props.lanes.length) * LANE_H,
}))
const laneLabel = (id: string) => props.lanes.find((l) => l.id === id)?.label ?? id

const innerHighlight = ref(false)
const highlight = computed(() => props.highlightLongest ?? innerHighlight.value)
function toggleHighlight() {
  innerHighlight.value = !highlight.value
  emit('update:highlightLongest', innerHighlight.value)
}

// ---- 文字換行（估算寬度：全形 1、半形 0.55） ----
function wrap(text: string, units: number, maxLines: number): string[] {
  const lines: string[] = []
  let cur = ''
  let w = 0
  for (const ch of text) {
    const cw = ch.charCodeAt(0) <= 0xff ? 0.55 : 1
    if (w + cw > units && cur) {
      lines.push(cur)
      cur = ''
      w = 0
      if (lines.length === maxLines) break
    }
    cur += ch
    w += cw
  }
  if (lines.length < maxLines && cur) lines.push(cur)
  else if (cur || lines.join('').length < text.length)
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`
  return lines
}
const laneLines = (label: string) => wrap(label, 7.5, 3)

// ---- 節點 ----
const centerOf = (id: string) => {
  const p = layout.value.placed.get(id)!
  return { cx: HEADER_W + PAD + p.col * COL_W + COL_W / 2, cy: p.row * LANE_H + LANE_H / 2 - 6, p }
}
const halfW = (type: SwimNodeType) => (type === 'decision' ? NODE_W / 2 + 4 : NODE_W / 2)
const halfH = (type: SwimNodeType) => (type === 'decision' ? NODE_H / 2 + 10 : NODE_H / 2)

const STYLE: Record<SwimNodeType, { fill: string; stroke: string; text: string; muted: string }> = {
  start: {
    fill: 'success-subtle',
    stroke: 'success-solid',
    text: 'success-on-subtle',
    muted: 'success-on-subtle',
  },
  end: {
    fill: 'surface-tertiary',
    stroke: 'stroke-dark',
    text: 'content-primary',
    muted: 'content-secondary',
  },
  step: {
    fill: 'surface-primary',
    stroke: 'stroke-dark',
    text: 'content-primary',
    muted: 'content-secondary',
  },
  decision: {
    fill: 'warning-subtle',
    stroke: 'warning-solid',
    text: 'warning-on-subtle',
    muted: 'warning-on-subtle',
  },
  document: {
    fill: 'info-subtle',
    stroke: 'info-solid',
    text: 'info-on-subtle',
    muted: 'info-on-subtle',
  },
}

function shapePath(type: SwimNodeType, cx: number, cy: number): string {
  const w = halfW(type)
  const h = halfH(type)
  const x0 = cx - w
  const x1 = cx + w
  const y0 = cy - h
  const y1 = cy + h
  if (type === 'decision') return `M${cx},${y0} L${x1},${cy} L${cx},${y1} L${x0},${cy} Z`
  if (type === 'start' || type === 'end')
    return `M${x0 + h},${y0} H${x1 - h} A${h},${h} 0 0 1 ${x1 - h},${y1} H${x0 + h} A${h},${h} 0 0 1 ${x0 + h},${y0} Z`
  if (type === 'document') {
    const q = (x1 - x0) / 4
    return `M${x0},${y0} H${x1} V${y1 - 4} Q${x1 - q},${y1 - 12} ${cx},${y1 - 4} T${x0},${y1 - 4} Z`
  }
  const r = 6
  return `M${x0 + r},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - r} Q${x1},${y1} ${x1 - r},${y1} H${x0 + r} Q${x0},${y1} ${x0},${y1 - r} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} Z`
}

const nodeViews = computed(() =>
  [...layout.value.placed.values()]
    .sort((a, b) => a.col - b.col || a.row - b.row)
    .map(({ node }) => {
      const type = node.type ?? 'step'
      const { cx, cy } = centerOf(node.id)
      const meta = [node.owner, node.minutes ? t.value.swimlane.duration(node.minutes) : '']
        .filter(Boolean)
        .join(' · ')
      const units = type === 'decision' ? 6.5 : 9.5
      const lines = wrap(node.label, units, meta ? (type === 'decision' ? 1 : 2) : 2)
      const block = (lines.length - 1) * 15 + (meta ? 14 : 0)
      const ty = cy - block / 2 + 4
      // 名稱照節點上看得到的順序：步驟名稱 →（類型、泳道，括號內）→ 負責人 → 時間，
      // 語音操作照著念才點得到（WCAG 2.5.3）；「負責：」前綴不在畫面上，所以不加
      const aria = [
        t.value.swimlane.nodeLabel(node.label, t.value.swimlane.types[type], laneLabel(node.lane)),
        node.owner ?? '',
        node.minutes ? t.value.swimlane.duration(node.minutes) : '',
        highlight.value && onPath.value.has(node.id) ? t.value.swimlane.onLongest : '',
      ]
        .filter(Boolean)
        .join('，')
      return {
        id: node.id,
        type,
        cx,
        ty,
        my: ty + (lines.length - 1) * 15 + 15,
        lines,
        meta,
        aria,
        onPath: onPath.value.has(node.id),
        shape: shapePath(type, cx, cy),
        ...STYLE[type],
      }
    })
)

// ---- 連線 ----
const routed = computed(() => {
  const placed = layout.value.placed
  const occupied = new Set([...placed.values()].map((p) => `${p.row}:${p.col}`))
  const sel = selectedId.value
  const pathEdges = new Set<string>()
  const path = longest.value.path
  for (let i = 1; i < path.length; i++) pathEdges.add(`${path[i - 1]}>${path[i]}`)
  // 判斷節點有多條往前的分支時：泳道最接近的一條從右側出去，其餘從上 / 下頂點出去，避免重疊
  const sideExit = new Set<number>()
  const byFrom = new Map<string, typeof layout.value.edges>()
  for (const e of layout.value.edges) {
    if (e.back) continue
    if (!byFrom.has(e.edge.from)) byFrom.set(e.edge.from, [])
    byFrom.get(e.edge.from)!.push(e)
  }
  for (const [from, list] of byFrom) {
    const p = placed.get(from)!
    if ((p.node.type ?? 'step') !== 'decision' || list.length < 2) continue
    const dist = (e: (typeof list)[number]) => Math.abs(placed.get(e.edge.to)!.row - p.row)
    const main = [...list].sort((x, y) => dist(x) - dist(y))[0]
    for (const e of list) if (e !== main && dist(e) > 0) sideExit.add(e.index)
  }
  return layout.value.edges.map((e) => {
    const a = centerOf(e.edge.from)
    const b = centerOf(e.edge.to)
    const ta = a.p.node.type ?? 'step'
    const tb = b.p.node.type ?? 'step'
    const hl =
      (!!sel && (e.edge.from === sel || e.edge.to === sel)) ||
      (highlight.value && pathEdges.has(`${e.edge.from}>${e.edge.to}`))
    let d: string
    let lx: number
    let ly: number
    let anchor: 'start' | 'middle' = 'start'
    if (e.back) {
      // 回頭：從下方繞回（兩條泳道中較下面那條的底部）
      const yb = Math.max(a.p.row, b.p.row) * LANE_H + LANE_H - 8
      const sy = a.cy + halfH(ta)
      const ty = b.cy + halfH(tb)
      d = `M${a.cx},${sy} V${yb} H${b.cx} V${ty + 2}`
      lx = (a.cx + b.cx) / 2
      ly = yb - 4
      anchor = 'middle'
    } else if (sideExit.has(e.index)) {
      // 判斷的次要分支：從上 / 下頂點垂直出去，再水平接到目標
      const down = b.cy > a.cy
      const sy = a.cy + (down ? halfH(ta) : -halfH(ta))
      const tx = b.cx - halfW(tb)
      d = `M${a.cx},${sy} V${b.cy} H${tx - 2}`
      lx = a.cx + 6
      ly = sy + (down ? 14 : -6)
    } else {
      // 往前的連線一定在後面的欄（版面保證 col(to) > col(from)）
      const sx = a.cx + halfW(ta)
      const tx = b.cx - halfW(tb)
      const gap = (COL_W - NODE_W) / 2
      if (a.p.row === b.p.row) {
        let blocked = false
        for (let c = a.p.col + 1; c < b.p.col; c++)
          if (occupied.has(`${a.p.row}:${c}`)) blocked = true
        if (blocked) {
          // 中間有其他節點：從上方跨過
          const yt = a.p.row * LANE_H + 10
          d = `M${a.cx},${a.cy - halfH(ta)} V${yt} H${b.cx} V${b.cy - halfH(tb) - 2}`
          lx = a.cx + 6
          ly = yt + 12
        } else {
          d = `M${sx},${a.cy} H${tx - 2}`
          lx = sx + 6
          ly = a.cy - 6
        }
      } else {
        // 跨泳道：在來源那一側的空隙轉彎；來源泳道後面有節點擋住時改在目標前轉彎
        let srcBlocked = false
        for (let c = a.p.col + 1; c < b.p.col; c++)
          if (occupied.has(`${a.p.row}:${c}`)) srcBlocked = true
        const mx = srcBlocked ? tx - gap : sx + gap
        d = `M${sx},${a.cy} H${mx} V${b.cy} H${tx - 2}`
        lx = sx + 4
        ly = a.cy - 6
      }
    }
    return {
      ...e,
      d,
      hl,
      text: e.edge.label ?? (e.back ? t.value.swimlane.loopBack : ''),
      lx,
      ly,
      anchor,
    }
  })
})

// ---- 選取與鍵盤 ----
const innerSelected = ref<string | null>(null)
const selectedId = computed(() =>
  props.selected !== undefined ? props.selected : innerSelected.value
)
const focusId = ref<string | null>(null)
watch(
  nodeViews,
  (views) => {
    if (!views.some((v) => v.id === focusId.value))
      focusId.value =
        selectedId.value && views.some((v) => v.id === selectedId.value)
          ? selectedId.value
          : (views[0]?.id ?? null)
  },
  { immediate: true }
)
function select(id: string) {
  const node = layout.value.placed.get(id)?.node
  if (!node) return
  innerSelected.value = id
  focusId.value = id
  emit('update:selected', id)
  emit('select', node)
}
const selectedView = computed(() => {
  const id = selectedId.value
  const p = id ? layout.value.placed.get(id) : undefined
  if (!p) return null
  const next = layout.value.edges
    .filter((e) => e.edge.from === id)
    .map((e) => layout.value.placed.get(e.edge.to)!.node.label)
  return { node: p.node, next }
})

const svgRef = ref<SVGSVGElement | null>(null)
const exportRef = ref<HTMLElement | null>(null)
function focusNode(id: string) {
  focusId.value = id
  const el = svgRef.value?.querySelector<SVGGElement>(`[data-node="${CSS.escape(id)}"]`)
  el?.focus()
}
function neighbor(id: string, key: string): string | null {
  const placed = layout.value.placed
  const me = placed.get(id)!
  const all = [...placed.values()]
  const nearestIn = (cands: typeof all) =>
    cands.sort((a, b) => Math.abs(a.col - me.col) - Math.abs(b.col - me.col) || a.col - b.col)[0]
      ?.node.id ?? null
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const right = key === 'ArrowRight'
    const linked = layout.value.edges
      .filter((e) => !e.back && (right ? e.edge.from === id : e.edge.to === id))
      .map((e) => (right ? e.edge.to : e.edge.from))
    if (linked.length) return linked[0]
    return nearestIn(
      all.filter((p) => p.row === me.row && (right ? p.col > me.col : p.col < me.col))
    )
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const dir = key === 'ArrowDown' ? 1 : -1
    for (let r = me.row + dir; r >= 0 && r < props.lanes.length; r += dir) {
      const hit = nearestIn(all.filter((p) => p.row === r))
      if (hit) return hit
    }
    return null
  }
  const ordered = [...nodeViews.value]
  if (key === 'Home') return ordered[0]?.id ?? null
  if (key === 'End') return ordered[ordered.length - 1]?.id ?? null
  return null
}
function onKey(e: KeyboardEvent) {
  // 停著的節點不見了時焦點在整張圖上：不是從哪個節點按的，useKeepFocus 會走到旁邊的
  const id = (e.target as Element).closest('[data-node]')?.getAttribute('data-node')
  if (isShortcut(e) || !id || !layout.value.placed.has(id)) return
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    select(id)
    return
  }
  const next = neighbor(id, e.key)
  if (
    next === null &&
    !['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)
  )
    return
  e.preventDefault()
  if (next) focusNode(next)
}

// ---- 匯出 ----
async function exportPng(): Promise<Blob | null> {
  if (!exportRef.value) return null
  return exportChart(exportRef.value, 'png')
}
async function download() {
  const blob = await exportPng()
  if (blob) downloadBlob(blob, `${props.exportName}.png`)
}

defineExpose({
  /** 匯出 PNG（整張圖，不受捲動影響） */
  exportPng,
  /** 版面（每個節點的欄、泳道） */
  layout: () => layout.value,
  /** 最長路徑 */
  longestPath: () => longest.value,
  /** 把鍵盤焦點移到節點 */
  focusNode,
})
</script>

<style scoped>
.swim-node:focus-visible .swim-shape {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 3;
}
</style>
