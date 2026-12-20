<template>
  <div ref="containerRef" class="chord-diagram flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <div class="relative self-center" :style="{ width: `${diameter}px` }">
        <svg
          :width="diameter"
          :height="diameter"
          class="cd-svg block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <g :transform="`translate(${center},${center})`">
            <!-- 帶子：對象之間的流量 -->
            <g aria-hidden="true" data-ribbons>
              <path
                v-for="(c, ci) in chords"
                :key="`r${c.source.index}-${c.target.index}`"
                :d="ribbonPath(c)"
                :style="{ fill: ribbonColor(c), stroke: ribbonColor(c) }"
                stroke-width="0.5"
                :fill-opacity="ribbonOpacity(ci)"
                :stroke-opacity="ribbonOpacity(ci)"
                class="cursor-pointer"
                :data-ribbon="`${c.source.index}|${c.target.index}`"
                @mouseenter="onRibbonPointer(ci, $event)"
                @mousemove="onRibbonPointer(ci, $event)"
                @click="emitLink(ci)"
              />
            </g>
            <!-- 外圈的弧：每個對象 -->
            <g aria-hidden="true" data-groups>
              <g v-for="g in groups" :key="`g${g.index}`">
                <path
                  :d="arcPath(g)"
                  :style="{ fill: colorOf(g.index), stroke: focusGroup === g.index ? chartTheme.text : chartTheme.surface }"
                  :stroke-width="focusGroup === g.index ? 1.5 : 1"
                  :opacity="focusGroup >= 0 && !related(g.index) ? 0.35 : 1"
                  class="cursor-pointer"
                  :data-group="g.index"
                  @mouseenter="onGroupPointer(g.index, $event)"
                  @mousemove="onGroupPointer(g.index, $event)"
                  @click="onGroupClick(g.index)"
                />
                <text
                  v-bind="labelAttrs(g)"
                  class="cursor-pointer text-[11px]"
                  :style="{ fill: focusGroup === g.index ? chartTheme.text : chartTheme.textMuted, fontWeight: focusGroup === g.index || selectedIndex === g.index ? 600 : 400 }"
                  :data-label="g.index"
                  @mouseenter="onGroupPointer(g.index, $event)"
                  @click="onGroupClick(g.index)"
                >{{ clip(data.names[g.index]) }}<title>{{ data.names[g.index] }}</title></text>
              </g>
            </g>
          </g>
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div
            v-if="tooltipVisible && tooltipData && props.enableTooltip"
            class="pointer-events-none absolute z-10 min-w-36 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <template v-if="tooltipData.kind === 'group'">
              <div class="flex items-center gap-1.5 font-medium text-content-primary">
                <span class="inline-block size-2 rounded-sm" :style="{ background: colorOf(tooltipData.group.index) }" aria-hidden="true"></span>{{ tooltipData.group.name }}
              </div>
              <div class="tabular-nums text-content-primary" data-tooltip-totals>
                {{ t.out }} {{ valueText(tooltipData.group.out) }} · {{ t.in }} {{ valueText(tooltipData.group.in) }}
              </div>
              <div v-if="tooltipData.group.self" class="tabular-nums text-content-secondary">{{ t.self }} {{ valueText(tooltipData.group.self) }}</div>
              <div
                v-for="p in tooltipData.group.partners.slice(0, props.tooltipPartners)"
                :key="p.index"
                class="flex items-center gap-1.5 tabular-nums text-content-secondary"
                data-tooltip-row
              >
                <span class="inline-block size-2 rounded-sm" :style="{ background: colorOf(p.index) }" aria-hidden="true"></span>
                <span>{{ p.name }}</span>
                <span class="ml-auto pl-3 text-content-primary">→ {{ fmt(p.out) }}</span>
                <span class="text-content-primary">← {{ fmt(p.in) }}</span>
              </div>
            </template>
            <template v-else>
              <div class="tabular-nums text-content-primary" data-tooltip-row>{{ t.linkText(tooltipData.link.source, tooltipData.link.target, valueText(tooltipData.link.value)) }}</div>
              <div v-if="tooltipData.link.reverse" class="tabular-nums text-content-secondary" data-tooltip-row>
                {{ t.linkText(tooltipData.link.target, tooltipData.link.source, valueText(tooltipData.link.reverse)) }}
              </div>
            </template>
          </div>
        </slot>
      </div>
      <p class="sr-only" aria-live="polite">{{ liveText }}</p>

      <div class="sr-only">
        <table>
          <caption>{{ props.title || t.title }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.fromTo }}</th>
              <th v-for="n in data.names" :key="n" scope="col">{{ n }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(n, i) in data.names" :key="n">
              <th scope="row">{{ n }}</th>
              <td v-for="(m, j) in data.names" :key="m">{{ fmt(data.matrix[i][j]) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { chordGroupStats, chordMatrix, chordTotal, type ChordGroupStats, type ChordLink } from './utils/chord'
import { useLocale } from '../shared/config'

/**
 * ChordDiagram —— 和弦圖
 *
 * 一組對象（部門、工站、倉庫）彼此之間的往來：外圈每段弧是一個對象（長度 = 總量），弧之間的帶子是流量。
 * 適合「互相往來」的關係 —— 部門之間的支援工時、「發現站 → 責任站」的不良轉嫁、倉庫之間的調撥。
 * 有先後階段的流程請改用流向圖（SankeyChart）。
 *
 * - directed（預設）：帶子是箭頭，顏色跟著來源；false 時每對只畫一條帶子、兩端寬度各代表一個方向
 * - 滑過弧：只亮跟它有往來的帶子，tooltip 列出流出、流入與主要往來對象；滑過帶子看兩個方向的量
 * - 點弧固定聚焦（v-model:selected，再點一次取消）；點帶子發 link-click
 * - 鍵盤 Tab 進圖後：← → 換對象、↑ ↓ 逐條看該對象的帶子，Enter 選取，Esc 取消
 */

export interface ChordLinkEvent {
  source: string
  target: string
  /** source → target */
  value: number
  /** target → source（沒有時為 0） */
  reverse: number
}

export type ChordTooltip = { kind: 'group'; group: ChordGroupStats } | { kind: 'link'; link: ChordLinkEvent }

export interface ChordDiagramProps {
  links: ChordLink[]
  /** 對象順序；資料沒出現的也會畫（量為 0 時只佔間隔） */
  order?: string[]
  /** 依名稱指定顏色；沒給的用預設色盤 */
  colors?: Record<string, string>
  /** 有方向（箭頭帶子） */
  directed?: boolean
  /** 保留自己到自己的量 */
  includeSelf?: boolean
  /** 聚焦的對象（v-model:selected） */
  selected?: string | null
  /** 弧之間的間隔（弧度） */
  padAngle?: number
  /** 圖的直徑上限（px）；autoResize 時不超過容器寬度 */
  size?: number
  /** 弧的厚度（px） */
  arcWidth?: number
  /** tooltip 列出幾個往來對象 */
  tooltipPartners?: number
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
const t = computed(() => i18n.value.chord)

const props = withDefaults(defineProps<ChordDiagramProps>(), {
  order: () => [],
  colors: () => ({}),
  directed: true,
  includeSelf: false,
  selected: null,
  padAngle: 0.04,
  size: 420,
  arcWidth: 14,
  tooltipPartners: 4,
  width: 480,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'group-click', group: ChordGroupStats): void
  (e: 'group-hover', group: ChordGroupStats | null): void
  (e: 'link-click', link: ChordLinkEvent): void
  (e: 'link-hover', link: ChordLinkEvent | null): void
  (e: 'update:selected', name: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const data = computed(() => chordMatrix(props.links, { order: props.order, includeSelf: props.includeSelf }))
const total = computed(() => chordTotal(data.value))
const hasData = computed(() => data.value.names.length > 0 && total.value > 0)
type Chord = d3.Chord
const layout = computed(() => {
  const gen = props.directed ? d3.chordDirected() : d3.chord()
  return gen.padAngle(Math.max(0, props.padAngle)).sortSubgroups(d3.descending)(data.value.matrix)
})
/** 量為 0 的帶子不畫 */
const chords = computed<Chord[]>(() => layout.value.filter((c) => c.source.value > 0 || c.target.value > 0))
const groups = computed(() => layout.value.groups)

// === 版面 ===
const diameter = computed(() => Math.max(200, Math.min(props.size, effectiveWidth.value)))
const center = computed(() => diameter.value / 2)
/** 外圈留給標籤：窄的時候少留一點 */
const labelSpace = computed(() => (diameter.value < 320 ? 44 : 70))
const outer = computed(() => Math.max(40, diameter.value / 2 - labelSpace.value))
const inner = computed(() => Math.max(20, outer.value - props.arcWidth))
const arcGen = computed(() => d3.arc<d3.ChordGroup>().innerRadius(inner.value).outerRadius(outer.value))
const ribbonGen = computed(() => {
  const r = inner.value - 1
  return props.directed ? d3.ribbonArrow<Chord, d3.ChordSubgroup>().radius(r).padAngle(1 / r) : d3.ribbon<Chord, d3.ChordSubgroup>().radius(r)
})
const arcPath = (g: d3.ChordGroup) => arcGen.value(g) ?? ''
const ribbonPath = (c: Chord) => (ribbonGen.value(c) as unknown as string | null) ?? ''
/** 標籤：放在弧外，左半邊靠右對齊 */
function labelAttrs(g: d3.ChordGroup): Record<string, string | number> {
  const a = (g.startAngle + g.endAngle) / 2
  const r = outer.value + 6
  const x = Math.sin(a) * r
  const y = -Math.cos(a) * r
  return { x, y, 'text-anchor': Math.abs(x) < 4 ? 'middle' : x > 0 ? 'start' : 'end', 'dominant-baseline': y < -outer.value * 0.8 ? 'auto' : y > outer.value * 0.8 ? 'hanging' : 'central' }
}
const textW = (s: string) => [...s].reduce((sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 11 : 6.4), 0)
function clip(s: string): string {
  const max = labelSpace.value - 8
  if (textW(s) <= max) return s
  let out = ''
  for (const ch of s) {
    if (textW(`${out}${ch}…`) > max) break
    out += ch
  }
  return `${out}…`
}

const colorOf = (i: number) => {
  const name = data.value.names[i]
  return props.colors[name] ?? chartPalette.categorical[i % chartPalette.categorical.length]
}
/** 有方向時跟著來源；沒方向時跟著量大的那一端 */
const ribbonColor = (c: Chord) => colorOf(props.directed || c.source.value >= c.target.value ? c.source.index : c.target.index)

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const valueText = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const ariaLabel = computed(() => `${t.value.summary(props.title || t.value.title, data.value.names.length, valueText(total.value))}${t.value.keyHint}`)

// === 聚焦（點弧固定） ===
const selectedLocal = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => (selectedLocal.value = v),
)
const selectedIndex = computed(() => (selectedLocal.value === null ? -1 : data.value.names.indexOf(selectedLocal.value)))

// === 互動 ===
const activeGroup = ref(-1)
const activeChord = ref(-1)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
/** 目前突顯的對象：滑過或鍵盤優先，否則是固定的那個 */
const focusGroup = computed(() => (activeGroup.value >= 0 ? activeGroup.value : activeChord.value >= 0 ? -1 : selectedIndex.value))
const touches = (c: Chord, i: number) => c.source.index === i || c.target.index === i
/** 跟聚焦對象有往來（或就是它） */
const related = (i: number) => i === focusGroup.value || chords.value.some((c) => touches(c, focusGroup.value) && touches(c, i))
function ribbonOpacity(ci: number): number {
  if (activeChord.value >= 0) return ci === activeChord.value ? 0.9 : 0.08
  if (focusGroup.value >= 0) return touches(chords.value[ci], focusGroup.value) ? 0.85 : 0.08
  return 0.62
}
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, diameter.value, diameter.value, 200, 140))

const groupStats = (i: number) => chordGroupStats(data.value, i)
function linkEvent(ci: number): ChordLinkEvent | null {
  const c = chords.value[ci]
  if (!c) return null
  const s = c.source.index
  const tg = c.target.index
  const m = data.value.matrix
  return { source: data.value.names[s], target: data.value.names[tg], value: m[s][tg], reverse: s === tg ? 0 : m[tg][s] }
}
const tooltipData = computed<ChordTooltip | null>(() => {
  if (!tooltipVisible.value) return null
  if (activeChord.value >= 0) {
    const link = linkEvent(activeChord.value)
    return link ? { kind: 'link', link } : null
  }
  if (activeGroup.value >= 0) return { kind: 'group', group: groupStats(activeGroup.value) }
  return null
})

function pointerPos(event: MouseEvent): { x: number; y: number } {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
}
function showGroup(i: number, pos: { x: number; y: number }): void {
  const changed = i !== activeGroup.value || activeChord.value >= 0
  activeGroup.value = i
  activeChord.value = -1
  tooltipVisible.value = true
  tipPos.value = pos
  if (!changed) return
  const s = groupStats(i)
  liveText.value = t.value.groupText(s.name, valueText(s.out), valueText(s.in))
  emit('group-hover', s)
}
function showChord(ci: number, pos: { x: number; y: number }): void {
  const changed = ci !== activeChord.value
  activeChord.value = ci
  activeGroup.value = -1
  tooltipVisible.value = true
  tipPos.value = pos
  if (!changed) return
  const l = linkEvent(ci)
  if (!l) return
  liveText.value = l.reverse
    ? `${t.value.linkText(l.source, l.target, valueText(l.value))}${t.value.separator}${t.value.linkText(l.target, l.source, valueText(l.reverse))}`
    : t.value.linkText(l.source, l.target, valueText(l.value))
  emit('link-hover', l)
}
const onGroupPointer = (i: number, event: MouseEvent) => showGroup(i, pointerPos(event))
const onRibbonPointer = (ci: number, event: MouseEvent) => showChord(ci, pointerPos(event))
function clearHover(): void {
  const hadGroup = activeGroup.value >= 0
  const hadChord = activeChord.value >= 0
  activeGroup.value = -1
  activeChord.value = -1
  kbGroup.value = -1
  tooltipVisible.value = false
  if (hadGroup) emit('group-hover', null)
  if (hadChord) emit('link-hover', null)
}
function onGroupClick(i: number): void {
  const name = data.value.names[i]
  selectedLocal.value = selectedLocal.value === name ? null : name
  emit('update:selected', selectedLocal.value)
  emit('group-click', groupStats(i))
}
function emitLink(ci: number): void {
  const l = linkEvent(ci)
  if (l) emit('link-click', l)
}

// === 鍵盤 ===
/** 鍵盤所在的對象（看帶子時也記著，← → 從這裡繼續） */
const kbGroup = ref(-1)
/** 該對象的帶子（依量由大到小） */
function chordsOf(i: number): number[] {
  return chords.value
    .map((c, ci) => ({ c, ci }))
    .filter(({ c }) => touches(c, i))
    .sort((a, b) => b.c.source.value + b.c.target.value - (a.c.source.value + a.c.target.value))
    .map(({ ci }) => ci)
}
function groupAnchor(i: number): { x: number; y: number } {
  const g = groups.value[i]
  const a = (g.startAngle + g.endAngle) / 2
  return { x: center.value + Math.sin(a) * outer.value, y: center.value - Math.cos(a) * outer.value }
}
function chordAnchor(ci: number): { x: number; y: number } {
  const c = chords.value[ci]
  // 帶子在中心附近，放在兩端中點連線的中央
  const mid = (s: d3.ChordSubgroup) => (s.startAngle + s.endAngle) / 2
  const r = inner.value * 0.5
  const a = mid(c.source)
  const b = mid(c.target)
  return { x: center.value + ((Math.sin(a) + Math.sin(b)) / 2) * r, y: center.value - ((Math.cos(a) + Math.cos(b)) / 2) * r }
}
function onKeydown(event: KeyboardEvent): void {
  const n = groups.value.length
  if (!n) return
  const k = event.key
  let gi = kbGroup.value >= 0 ? kbGroup.value : activeGroup.value
  if (k === 'ArrowRight' || k === 'ArrowLeft') {
    gi = gi < 0 ? (k === 'ArrowRight' ? 0 : n - 1) : (gi + (k === 'ArrowRight' ? 1 : n - 1)) % n
    kbGroup.value = gi
    showGroup(gi, groupAnchor(gi))
  } else if (k === 'Home' || k === 'End') {
    gi = k === 'Home' ? 0 : n - 1
    kbGroup.value = gi
    showGroup(gi, groupAnchor(gi))
  } else if (k === 'ArrowDown' || k === 'ArrowUp') {
    if (gi < 0) gi = selectedIndex.value >= 0 ? selectedIndex.value : 0
    kbGroup.value = gi
    // 從弧本身開始：↓ 第一條、↑ 最後一條；到頭再回到弧
    const order = [-1, ...chordsOf(gi)]
    const pos = Math.max(0, order.indexOf(activeChord.value))
    const next = order[(pos + (k === 'ArrowDown' ? 1 : order.length - 1)) % order.length]
    if (next < 0) showGroup(gi, groupAnchor(gi))
    else showChord(next, chordAnchor(next))
  } else if (k === 'Enter' || k === ' ') {
    event.preventDefault()
    if (activeChord.value >= 0) emitLink(activeChord.value)
    else if (gi >= 0) onGroupClick(gi)
    return
  } else if (k === 'Escape') {
    clearHover()
    return
  } else return
  event.preventDefault()
}
// 🔧 資料改變時索引可能不在了
watch(data, () => clearHover())

defineExpose({
  /** 對象名稱與流量矩陣（matrix[i][j] = i → j） */
  matrix: () => data.value,
  /** 某個對象的流入、流出與往來對象 */
  groupStats: (name: string) => {
    const i = data.value.names.indexOf(name)
    return i < 0 ? null : groupStats(i)
  },
})
</script>

<style scoped>
.cd-svg {
  outline: none;
}

.cd-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}

.cd-svg path {
  transition:
    fill-opacity 150ms ease,
    stroke-opacity 150ms ease,
    opacity 150ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .cd-svg path {
    transition: none;
  }
}
</style>
