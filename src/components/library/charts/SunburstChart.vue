<template>
  <div class="sunburst-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%', height: '100%' } : { width: `${props.width}px` }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <input
        v-if="props.searchable && layout.arcs.length"
        v-value="query"
        type="search"
        v-bind="AS_TYPED"
        class="order-last ml-auto h-7 w-40 rounded-md border border-stroke-light bg-surface-primary px-2 text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :aria-label="i18n.sunburst.search"
        :placeholder="i18n.sunburst.searchPlaceholder"
        :data-export-ignore="query ? undefined : ''"
        data-sunburst-search
        @input="setQuery(($event.target as HTMLInputElement).value)"
        @keydown.esc="onSearchEscape"
      />
      <!-- 麵包屑：佔的寬度跟內容無關、只有一行（放不下的名稱用「…」），路徑變長時圖才不會往下掉 -->
      <nav v-if="root.height > 1" :aria-label="i18n.sunburst.breadcrumb" class="min-w-0 flex-1 basis-48">
        <ol class="flex items-center gap-1 text-xs">
          <li v-for="(c, i) in crumbs" :key="c.path.join('/')" class="flex min-w-0 items-center gap-1" :class="{ 'shrink-[3]': i < crumbs.length - 1 }">
            <span v-if="i > 0" class="material-symbols-outlined shrink-0 text-sm leading-none text-content-tertiary" aria-hidden="true">chevron_right</span>
            <button
              v-if="i < crumbs.length - 1"
              type="button"
              class="truncate rounded px-1 py-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
              :title="c.name"
              @click="setPath(c.path)"
            >{{ c.name }}</button>
            <span v-else class="truncate px-1 py-1 font-medium text-content-primary" :title="c.name" aria-current="location">{{ c.name }}</span>
          </li>
        </ol>
      </nav>
    </div>

    <div ref="containerRef" class="relative min-h-0 flex-1" :style="props.autoResize ? undefined : { height: `${props.height}px` }">
      <p v-if="!layout.arcs.length" class="flex h-full items-center justify-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.sunburst.empty }}</p>
      <svg v-else :width="effectiveWidth" :height="effectiveHeight" class="block select-none" role="group" :aria-label="ariaLabel" @mouseleave="hoverKey = null">
        <g :transform="`translate(${cx},${cy})`">
          <!-- 中心：目前節點；有上層時點了回上層 -->
          <g
            :role="focus.parent ? 'button' : undefined"
            :tabindex="focus.parent ? 0 : undefined"
            :aria-label="focus.parent ? i18n.sunburst.back(parentName) : undefined"
            :class="focus.parent ? 'cursor-pointer outline-none' : ''"
            @focus="backFocus = isKeyboardFocus($event)"
            @blur="backFocus = false"
            @click="up()"
            @keydown.enter.prevent="up()"
            @keydown.space.prevent="up()"
          >
            <circle :r="Math.max(0, layout.inner - 2)" :style="{ fill: chartTheme.surfaceMuted }" />
            <circle v-if="backFocus && focus.parent" :r="Math.max(0, layout.inner - 5)" fill="none" stroke-width="2" :style="{ stroke: chartTheme.accent }" data-back-ring />
            <text text-anchor="middle" dy="-0.2em" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ fit(focus.data.name, layout.inner * 1.7, 12) }}</text>
            <text text-anchor="middle" dy="1.1em" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ valueText(focus.value ?? 0) }}</text>
            <text v-if="focus.parent" text-anchor="middle" dy="2.4em" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ i18n.sunburst.upShort }}</text>
          </g>

          <g
            v-for="v in arcViews"
            :key="v.a.key"
            :ref="(el) => setArcEl(v.a.key, el as SVGGElement | null)"
            v-memo="[v, v.a.key === activeKey, v.a.key === hotKey, matchKeys.has(v.a.key), arcOpacity(v.a)]"
            role="button"
            :tabindex="v.a.key === activeKey ? 0 : -1"
            :aria-label="v.aria"
            :data-arc="v.a.key"
            :data-match="matchKeys.has(v.a.key) ? '' : undefined"
            class="cursor-pointer outline-none"
            @click.stop="onArcClick(v.a)"
            @mouseenter="hoverKey = v.a.key"
            @focus="activeKey = focusKey = v.a.key; keyboardKey = isKeyboardFocus($event) ? v.a.key : null"
            @blur="focusKey = keyboardKey = null"
            @keydown="onKeydown($event, v.a)"
          >
            <path
              :d="v.d"
              :style="{
                fill: v.fill,
                stroke: hotKey === v.a.key || matchKeys.has(v.a.key) ? chartTheme.text : chartTheme.surface,
                opacity: arcOpacity(v.a),
              }"
              :stroke-width="hotKey === v.a.key || matchKeys.has(v.a.key) ? 2 : 1"
            />
            <text
              v-if="v.label"
              :transform="`translate(${v.label.x},${v.label.y}) rotate(${v.label.rotate})`"
              text-anchor="middle"
              dy="0.32em"
              font-size="11"
              pointer-events="none"
              paint-order="stroke"
              stroke-width="3"
              stroke-linejoin="round"
              :style="{ fill: chartTheme.text, stroke: chartTheme.surface, opacity: arcOpacity(v.a) }"
            >{{ v.a.node.data.name }}</text>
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
    </div>
    <p v-if="layout.arcs.length && !query.trim()" class="text-xs text-content-tertiary" data-export-ignore>{{ i18n.sunburst.hint }}</p>
    <!-- 搜尋結果：點一筆跳到它所在的那一層 -->
    <div v-if="query.trim()" class="flex flex-col gap-1 text-xs" data-match-panel>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 pointer-coarse:gap-y-2">
        <span class="font-medium text-content-primary" data-match-count>{{ matches.length ? i18n.sunburst.matchCount(matches.length) : i18n.sunburst.noMatch(query.trim()) }}</span>
        <button type="button" class="sb-link touch-target" data-export-ignore data-clear-search @click="setQuery('')">{{ i18n.sunburst.clearSearch }}</button>
      </div>
      <ul v-if="matches.length" class="flex flex-col gap-0.5">
        <li v-for="m in matches.slice(0, MAX_MATCHES)" :key="m.path.join('/')">
          <button
            type="button"
            class="flex w-full items-baseline justify-between gap-3 rounded px-1.5 py-0.5 text-left hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
            :aria-label="i18n.sunburst.matchLabel(m.names.join(' / '), valueText(m.value), pctText(m.share))"
            :data-match-row="m.path.join('/')"
            @click="goToMatch(m)"
          >
            <span class="min-w-0 truncate text-content-primary" :title="m.names.join(' / ')">{{ m.names.join(' / ') }}</span>
            <span class="shrink-0 tabular-nums text-content-secondary">{{ valueText(m.value) }} · {{ pctText(m.share) }}</span>
          </button>
        </li>
      </ul>
      <span v-if="matches.length > MAX_MATCHES" class="text-content-tertiary" data-more-matches>{{ i18n.sunburst.moreMatches(matches.length - MAX_MATCHES) }}</span>
    </div>
    <span class="sr-only" aria-live="polite" data-search-announce>{{ searchLive }}</span>

    <ChartHiddenTable>
      <table>
        <caption>{{ crumbs.map((c) => c.name).join(' / ') }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ i18n.sunburst.name }}</th>
            <th scope="col">{{ i18n.sunburst.value }}</th>
            <th scope="col">{{ i18n.sunburst.share }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in focus.children ?? []" :key="nodeKey(c.data)">
            <th scope="row">{{ c.data.name }}</th>
            <td>{{ valueText(c.value ?? 0) }}</td>
            <td>{{ shareText(c, focus) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { AS_TYPED, isImeKey, isShortcut, vValue } from '../shared/typing'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { estimateTextWidth } from './utils/chartText'
import { buildHierarchy, findByPath, nodeKey, pathOf, type TreemapNode } from './utils/treemap'
import { arcCentroid, arcLabel, layoutSunburst, searchSunburst, siblingArc, type SunburstArc, type SunburstMatch } from './utils/sunburst'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'

/**
 * SunburstChart —— 旭日圖
 *
 * 用途：階層的佔比，一次看好幾層 —— 不良類別 → 原因 → 站別、成本 → 科目 → 細項。角度是數量，越外圈越細。
 * 資料格式與 TreemapChart 相同（TreemapNode）。
 *
 * - 點有子節點的弧往下鑽，點中央或麵包屑回上層（v-model:path）
 * - 滑過時標出這一支的路徑（其他淡化），提示顯示佔目前節點與佔上一層的比例
 * - 顏色：最內圈每個節點一個類別色，外圈沿用、越外越淡
 * - 鍵盤：Tab 進入後 ← → 同一圈移動、↑ 往外、↓ 往內，Enter 往下鑽，Esc / Backspace 回上層
 */

interface SunburstChartProps {
  data: TreemapNode
  /** 一次畫幾圈 */
  levels?: number
  /** v-model:path：目前在中央的節點 */
  path?: string[]
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  emptyText?: string
  /** v-model:highlight：搜尋關鍵字；名稱包含它的節點加框，其他淡化，並列出所在位置 */
  highlight?: string
  /** 顯示搜尋框 */
  searchable?: boolean
}

const i18n = useLocale()
const props = withDefaults(defineProps<SunburstChartProps>(), {
  levels: 3,
  path: undefined,
  title: '',
  unit: '',
  valueFormat: null,
  width: 480,
  height: 420,
  autoResize: false,
  debounceDelay: 100,
  emptyText: undefined,
  highlight: '',
  searchable: true,
})

const emit = defineEmits<{
  (e: 'update:path', path: string[]): void
  (e: 'update:highlight', query: string): void
  /** 點一個沒有子節點的弧（或 Enter） */
  (e: 'node-click', node: TreemapNode, path: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth, effectiveHeight } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
useTouchHover(containerRef, { clear: () => (hoverKey.value = keyboardKey.value = null), marks: '[data-arc]' })

// ---- 階層與位置 ----
const root = computed(() => buildHierarchy(props.data))
const innerPath = ref<string[]>(props.path ?? [])
watch(
  () => props.path,
  (p) => (innerPath.value = p ?? [])
)
const focus = computed(() => findByPath(root.value, innerPath.value))
const crumbs = computed(() => focus.value.ancestors().reverse().map((n) => ({ name: n.data.name, path: pathOf(n) })))
const parentName = computed(() => focus.value.parent?.data.name ?? '')
function setPath(p: string[]): void {
  innerPath.value = p
  hoverKey.value = null
  emit('update:path', p)
}
function up(): void {
  if (!focus.value.parent) return
  const from = pathOf(focus.value).join('/')
  setPath(pathOf(focus.value).slice(0, -1))
  // 回到上一層時焦點放在剛剛那一塊
  void nextTick(() => {
    if (arcEls.has(from)) {
      activeKey.value = from
      arcEls.get(from)?.focus()
    }
  })
}

// ---- 版面 ----
const cx = computed(() => effectiveWidth.value / 2)
const cy = computed(() => effectiveHeight.value / 2)
const radius = computed(() => Math.max(20, Math.min(effectiveWidth.value, effectiveHeight.value) / 2 - 6))
const layout = computed(() => layoutSunburst(focus.value, radius.value, Math.max(1, Math.round(props.levels))))
const arcGen = d3
  .arc<SunburstArc>()
  .startAngle((a) => a.a0)
  .endAngle((a) => a.a1)
  .innerRadius((a) => a.r0)
  .outerRadius((a) => a.r1 - 1)
  .padAngle((a) => Math.min(0.006, (a.a1 - a.a0) / 4))
  .padRadius(() => radius.value / 2)
const arcPath = (a: SunburstArc) => arcGen(a) ?? ''
const fit = (text: string, w: number, size: number) => {
  if (estimateTextWidth(text, size) <= w) return text
  let s = text
  while (s.length > 1 && estimateTextWidth(`${s}…`, size) > w) s = s.slice(0, -1)
  return `${s}…`
}
const labelOf = (a: SunburstArc) => arcLabel(a, estimateTextWidth(a.node.data.name, 11))

// ---- 顏色 ----
const topIndex = computed(() => new Map((focus.value.children ?? []).map((c, i) => [nodeKey(c.data), i])))
function fillOf(a: SunburstArc): string {
  if (a.node.data.color) return a.node.data.color
  const i = topIndex.value.get(nodeKey(a.top.data)) ?? 0
  const base = a.top.data.color ?? chartPalette.categorical[i] ?? chartPalette.other
  if (a.depth === 1) return base
  return `color-mix(in srgb, ${base} ${Math.max(30, 82 - (a.depth - 2) * 20)}%, ${chartTheme.surface})`
}

// ---- 文字 ----
const valueText = (v: number) => {
  const s = props.valueFormat ? props.valueFormat(v) : numberText(v)
  return props.unit ? `${s} ${props.unit}` : s
}
const shareText = (n: d3.HierarchyNode<TreemapNode>, of: d3.HierarchyNode<TreemapNode>) => {
  const total = of.value ?? 0
  return total > 0 ? `${d3.format('.1f')(((n.value ?? 0) / total) * 100)}%` : '—'
}
const relPath = (a: SunburstArc) => a.node.ancestors().reverse().slice(focus.value.depth + 1).map((n) => n.data.name)
function arcLabelText(a: SunburstArc): string {
  const parts = [relPath(a).join(' / '), valueText(a.node.value ?? 0), shareText(a.node, focus.value)]
  if (a.node.children?.length) parts.push(i18n.value.sunburst.drillable(a.node.children.length))
  return parts.join(', ')
}
/** ✅ 每一塊的形狀、顏色、文字先算好：滑過時只有深淺在變，沒變的那幾塊跳過 */
const arcViews = computed(() => layout.value.arcs.map((a) => ({ a, d: arcPath(a), fill: fillOf(a), label: labelOf(a), aria: arcLabelText(a) })))

// ---- 互動 ----
const hoverKey = ref<string | null>(null)
const focusKey = ref<string | null>(null)
/** 用鍵盤停著的、從搜尋結果跳過來的：沒有滑過別的時顯示它的提示框 */
const keyboardKey = ref<string | null>(null)
/** 鍵盤停在中心的「回上層」 */
const backFocus = ref(false)
const activeKey = ref<string | null>(null)
const hotKey = computed(() => hoverKey.value ?? keyboardKey.value)
const hotPath = computed(() => {
  const a = layout.value.arcs.find((x) => x.key === hotKey.value)
  if (!a) return null
  return new Set(a.node.ancestors().map((n) => pathOf(n).join('/')))
})
watch(
  () => layout.value.arcs,
  (arcs) => {
    if (!arcs.some((a) => a.key === activeKey.value)) activeKey.value = arcs[0]?.key ?? null
  },
  { immediate: true }
)
const arcEls = new Map<string, SVGGElement>()
function setArcEl(key: string, el: SVGGElement | null): void {
  if (el) arcEls.set(key, el)
  else arcEls.delete(key)
}
function focusArc(key: string, showTip = false): void {
  activeKey.value = key
  void nextTick(() => {
    arcEls.get(key)?.focus()
    if (showTip) keyboardKey.value = key
  })
}
function onArcClick(a: SunburstArc): void {
  if (a.node.children?.length) {
    const hadFocus = focusKey.value !== null
    setPath(pathOf(a.node))
    // 換好一層就移過去。再晚一拍，useKeepFocus 會先把焦點交給中間的「回到上一層」
    const first = layout.value.arcs[0]
    if (hadFocus && first) focusArc(first.key)
  } else emit('node-click', a.node.data, pathOf(a.node))
}
function onKeydown(e: KeyboardEvent, a: SunburstArc): void {
  if (isShortcut(e)) return
  const arcs = layout.value.arcs
  let target: SunburstArc | undefined
  switch (e.key) {
    case 'Enter':
    case ' ':
      e.preventDefault()
      return onArcClick(a)
    case 'Escape':
    case 'Backspace':
      if (!focus.value.parent) return
      e.preventDefault()
      return up()
    case 'ArrowRight':
      target = siblingArc(arcs, a, 1)
      break
    case 'ArrowLeft':
      target = siblingArc(arcs, a, -1)
      break
    case 'ArrowUp':
      target = arcs.find((x) => x.node.parent === a.node)
      break
    case 'ArrowDown':
      target = arcs.find((x) => x.node === a.node.parent)
      break
    default:
      return
  }
  e.preventDefault()
  if (target) focusArc(target.key)
}

const vTip = useTooltipFit()
useKeepFocus()
const tip = computed(() => {
  const a = layout.value.arcs.find((x) => x.key === hotKey.value)
  if (!a) return null
  const s = i18n.value.sunburst
  const lines = [relPath(a).join(' / '), s.valueShare(valueText(a.node.value ?? 0), shareText(a.node, focus.value))]
  if (a.depth > 1) lines.push(s.parentShare(shareText(a.node, a.node.parent!), a.node.parent!.data.name))
  if (a.node.children?.length) lines.push(s.drillable(a.node.children.length))
  const [x, y] = arcCentroid(a)
  return { lines, style: tooltipPlacement(cx.value + x, cy.value + y, effectiveWidth.value, effectiveHeight.value) }
})

// ---- 搜尋 ----
const MAX_MATCHES = 8
const query = ref(props.highlight ?? '')
const searchLive = ref('')
watch(
  () => props.highlight,
  (q) => (query.value = q ?? '')
)
const matches = computed(() => searchSunburst(root.value, query.value))
/** 符合的節點（目前畫出來的弧的 key） */
const matchKeys = computed(() => new Set(matches.value.map((m) => m.path.join('/'))))
/** 符合的節點與它們的祖先：搜尋時這些弧維持不透明 */
const matchTrail = computed(() => {
  const set = new Set<string>()
  for (const m of matches.value) for (let i = 1; i <= m.path.length; i++) set.add(m.path.slice(0, i).join('/'))
  return set
})
function arcOpacity(a: SunburstArc): number {
  if (hotPath.value) return hotPath.value.has(a.key) ? 1 : 0.4
  if (query.value.trim()) return matchTrail.value.has(a.key) ? 1 : 0.25
  return 1
}
const pctText = (r: number) => `${d3.format('.1f')(r * 100)}%`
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
  const n = searchSunburst(root.value, q).length
  searchLive.value = q.trim() ? (n ? i18n.value.sunburst.matchCount(n) : i18n.value.sunburst.noMatch(q.trim())) : ''
}
/** 跳到符合節點所在的那一層（它的上一層放中央，讓它和兄弟節點一起畫出來） */
function goToMatch(m: SunburstMatch): void {
  setPath(m.path.slice(0, -1))
  void nextTick(() => {
    const key = m.path.join('/')
    // 用滑鼠點搜尋結果跳過來的，也顯示它的數值
    if (arcEls.has(key)) focusArc(key, true)
  })
}

const ariaLabel = computed(() =>
  i18n.value.sunburst.ariaLabel(props.title || i18n.value.sunburst.title, crumbs.value.map((c) => c.name).join(' / '), focus.value.children?.length ?? 0, valueText(focus.value.value ?? 0))
)

defineExpose({
  up,
  reset: () => setPath([]),
  drillTo: (path: string[]) => setPath(path),
  /** 搜尋名稱（同 v-model:highlight） */
  search: (q: string) => setQuery(q),
  /** 清除搜尋 */
  clearSearch: () => setQuery(''),
  /** 目前的搜尋結果 */
  matches: () => matches.value,
})
</script>

<style scoped>
.sb-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .sb-link:hover {
    text-decoration: underline;
  }
}

.sb-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
