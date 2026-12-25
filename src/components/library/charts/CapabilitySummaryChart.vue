<template>
  <div class="capability-summary-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <!-- 等級的數量，點一下只看那一級（可複選） -->
      <ul class="flex flex-wrap gap-1.5 pointer-coarse:gap-y-2" :aria-label="t.filterLabel" data-counts>
        <li v-for="lv in shownLevels" :key="lv">
          <button type="button" class="cap-badge touch-target" :class="[BADGE, LEVEL_BADGE[lv]]" :aria-pressed="activeLevels.includes(lv)" :data-count="lv" @click="toggleLevel(lv)">{{ t.levels[lv] }} {{ t.count(counts[lv]) }}</button>
        </li>
      </ul>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <input
          v-if="props.searchable && rows.length"
          type="search"
          v-bind="AS_TYPED"
          v-value="queryLocal"
          class="h-7 w-40 rounded-md border border-stroke-light bg-surface-primary px-2 text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :aria-label="t.search"
          :placeholder="t.searchPlaceholder"
          :data-export-ignore="queryLocal ? undefined : ''"
          data-cap-search
          @input="setQuery(($event.target as HTMLInputElement).value)"
          @keydown.esc="onSearchEscape"
        />
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.indexLabel">
          <button v-for="k in INDEXES" :key="k" type="button" :class="SEG" :aria-pressed="indexKind === k" :data-index="k" @click="setIndex(k)">{{ k === 'cpk' ? 'Cpk' : 'Ppk' }}</button>
        </div>
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.sortLabel">
          <button v-for="s in SORTS" :key="s" type="button" :class="SEG" :aria-pressed="sortKind === s" :data-sort="s" @click="setSort(s)">{{ t.sorts[s] }}</button>
        </div>
      </div>
    </div>

    <div v-if="filtering" class="flex flex-wrap items-center gap-2 text-xs text-content-secondary" data-filter-info>
      <span class="tabular-nums" aria-live="polite">{{ sorted.length ? t.shown(sorted.length, rows.length) : t.noMatch }}</span>
      <button type="button" class="cap-link touch-target" data-export-ignore data-clear-filter @click="clearFilter">{{ t.clearFilter }}</button>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!rows.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg v-else-if="sorted.length" :width="svgWidth" :height="svgHeight" class="block" role="group" :aria-label="`${props.title || t.title}. ${t.hint}`" @keydown="onKey">
        <!-- 分級底色與門檻（深色模式的 subtle 色比較濃，底色再淡一點才不會蓋過資料點）-->
        <g aria-hidden="true">
          <rect v-for="z in zones" :key="z.level" class="opacity-50 dark:opacity-30" :x="z.x" :y="M.t" :width="z.w" :height="plotH" :style="{ fill: role(LEVEL_ZONE[z.level]) }" />
          <template v-for="tk in ticks" :key="tk">
            <line :x1="sx(tk)" :x2="sx(tk)" :y1="M.t" :y2="M.t + plotH" :style="{ stroke: chartTheme.grid }" />
            <text :x="sx(tk)" :y="M.t + plotH + 14" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ fmt(tk) }}</text>
          </template>
          <template v-for="th in thresholdMarks" :key="`th${th.value}`">
            <line :x1="sx(th.value)" :x2="sx(th.value)" :y1="M.t - 4" :y2="M.t + plotH" stroke-dasharray="4 3" :style="{ stroke: chartTheme.text }" stroke-opacity="0.55" />
            <text v-if="th.label" :x="sx(th.value)" :y="M.t - 7" text-anchor="middle" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }">{{ th.value }}</text>
          </template>
          <text :x="M.l + plotW / 2" :y="svgHeight - 2" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">
            {{ indexName }} · {{ t.ci(pct0(props.confidence)) }}<template v-if="props.showOther"> · {{ t.both }}</template>
          </text>
        </g>

        <g
          v-for="(r, i) in sorted"
          :key="r.char.id"
          class="cap-row cursor-pointer outline-none"
          role="button"
          :tabindex="r.char.id === focusId ? 0 : -1"
          :aria-pressed="r.char.id === selectedId"
          :aria-label="rowAria(r)"
          :data-char="r.char.id"
          :data-level="r.level"
          @click="select(r.char.id)"
          @focus="focusId = r.char.id"
        >
          <rect class="cap-hit" x="0" :y="rowY(i)" :width="svgWidth" :height="rowH" :style="{ fill: r.char.id === selectedId ? role('accent') : 'transparent' }" :fill-opacity="r.char.id === selectedId ? 0.14 : 0" />
          <rect v-if="r.char.id === selectedId" x="0" :y="rowY(i)" width="3" :height="rowH" :style="{ fill: role('accent') }" aria-hidden="true" data-selected-bar />
          <text :x="M.l - 8" :y="rowY(i) + rowH / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }" aria-hidden="true">{{ shortName(r) }}<title v-if="shortName(r) !== rowName(r)">{{ rowName(r) }}</title></text>{{ ' ' }}
          <template v-if="r.value !== null">
            <line v-if="r.lo !== null" :x1="sx(r.lo)" :x2="sx(r.hi!)" :y1="rowY(i) + rowH / 2" :y2="rowY(i) + rowH / 2" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
            <path v-if="props.showOther && other(r) !== null" :d="diamond(sx(other(r)!), rowY(i) + rowH / 2)" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" data-other />
            <circle :cx="sx(r.value)" :cy="rowY(i) + rowH / 2" r="5" :style="{ fill: role(LEVEL_FILL[r.level]), stroke: chartTheme.surface }" stroke-width="1.5" aria-hidden="true" />
            <text :x="svgWidth - 6" :y="rowY(i) + rowH / 2" dy="0.35em" text-anchor="end" font-size="11" font-weight="600" class="tabular-nums" :style="{ fill: role(LEVEL_TEXT[r.level]) }" aria-hidden="true">{{ fmt(r.value) }}</text>
          </template>
          <text v-else :x="M.l + 4" :y="rowY(i) + rowH / 2" dy="0.35em" font-size="11" :style="{ fill: chartTheme.textMuted }" aria-hidden="true">{{ t.levels.na }}</text>
        </g>
      </svg>
    </div>
    <p v-if="rows.length" class="text-xs text-content-tertiary" data-export-ignore>{{ t.hint }}</p>

    <!-- 點選的特性：分布 -->
    <section v-if="selectedRow" class="rounded-lg border border-stroke-light bg-surface-primary p-3" :aria-label="t.detail(selectedRow.char.label)" data-detail>
      <div class="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h4 class="text-sm font-semibold text-content-primary">{{ t.detail(selectedRow.char.label) }}</h4>
        <span class="text-xs text-content-secondary">{{ t.spec(specText(selectedRow.char.lsl), specText(selectedRow.char.usl)) }}</span>
        <span class="text-xs text-content-secondary" data-ppm>{{ t.ppmExpected(ppm(selectedRow.result.ppmExpected.total)) }}</span>
        <button type="button" class="ml-auto inline-flex size-7 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus" :aria-label="t.close" data-export-ignore data-close @click="select(null)">
          <span class="material-symbols-outlined text-lg" aria-hidden="true">close</span>
        </button>
        <span v-if="gapText" class="basis-full text-xs text-content-primary" data-gap>{{ gapText }}</span>
      </div>
      <CapabilityHistogram
        :key="selectedRow.char.id"
        :data="selectedRow.char.values"
        :lsl="selectedRow.char.lsl ?? null"
        :usl="selectedRow.char.usl ?? null"
        :subgroup-size="selectedRow.char.subgroupSize ?? 1"
        :cpk-thresholds="[props.thresholds[0], props.thresholds[1]]"
        :height="300"
        :auto-resize="true"
        stats-position="bottom"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { AS_TYPED, isImeKey, isShortcut, vValue } from '../shared/typing'
import * as d3 from 'd3'
import CapabilityHistogram from './CapabilityHistogram.vue'
import { chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useFrameRows } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { nameClipper } from '../shared/textClip'
import { estimateTextWidth } from './utils/chartText'
import { capabilityCounts, capabilityGap, summarizeCapability, type CapabilityChar, type CapabilityIndexKind, type CapabilityLevel, type CapabilityRow } from './utils/capabilitySummary'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { SEGMENT_BUTTON as SEG } from '../shared/toggleClasses'
import { maxOf, minOf } from './utils/extent'

/**
 * CapabilitySummaryChart —— 多特性製程能力總覽
 *
 * 幾十個量測特性的 Cpk（或 Ppk）一次看完：每列一個特性，點是指標、橫線是信賴區間，空心菱形是另一個指標；
 * 底色依門檻（預設 1.0 / 1.33 / 1.67）分成不足 / 勉強 / 可接受 / 充足。預設能力最差的排最前面。點選一列看分布（CapabilityHistogram），並說明離「可接受」的門檻
 * 還差多少：把平均移到中心就夠，還是標準差要再降多少。點上方的等級或搜尋可以只看一部分特性，座標軸不變。
 */
export interface CapabilitySummaryChartProps {
  characteristics: CapabilityChar[]
  /** 主要指標（v-model:index） */
  index?: CapabilityIndexKind
  /** 排序（v-model:sort） */
  sort?: 'worst' | 'name' | 'group'
  /** 分級門檻 [不足 / 勉強, 勉強 / 可接受, 可接受 / 充足] */
  thresholds?: [number, number, number]
  /** 信賴區間的信心水準 */
  confidence?: number
  /** 同時畫出另一個指標（空心菱形） */
  showOther?: boolean
  /** 只看這些等級（v-model:levels）；空陣列為全部 */
  levels?: CapabilityLevel[]
  /** 顯示搜尋框 */
  searchable?: boolean
  /** 搜尋特性名稱、代號或分組（v-model:query），只留下符合的列 */
  query?: string
  /** 點選的特性（v-model:selected） */
  selected?: string | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.capSummary)

const props = withDefaults(defineProps<CapabilitySummaryChartProps>(), {
  index: undefined,
  sort: undefined,
  thresholds: () => [1, 1.33, 1.67],
  confidence: 0.95,
  showOther: true,
  levels: () => [],
  searchable: true,
  query: '',
  selected: undefined,
  width: 760,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:index', v: CapabilityIndexKind): void
  (e: 'update:sort', v: 'worst' | 'name' | 'group'): void
  (e: 'update:levels', levels: CapabilityLevel[]): void
  (e: 'update:query', query: string): void
  (e: 'update:selected', id: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
useKeepFocus()
// 高度依列數決定，只用到寬度
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

const role = (name: string) => `rgb(var(--t-${name}))`
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium tabular-nums'
const LEVELS: CapabilityLevel[] = ['incapable', 'marginal', 'acceptable', 'capable', 'na']
const LEVEL_FILL: Record<CapabilityLevel, string> = { capable: 'success-solid', acceptable: 'info-solid', marginal: 'warning-solid', incapable: 'danger-solid', na: 'stroke-dark' }
const LEVEL_TEXT: Record<CapabilityLevel, string> = { capable: 'success', acceptable: 'info', marginal: 'warning', incapable: 'danger', na: 'content-secondary' }
const LEVEL_ZONE: Record<Exclude<CapabilityLevel, 'na'>, string> = { capable: 'success-subtle', acceptable: 'info-subtle', marginal: 'warning-subtle', incapable: 'danger-subtle' }
const LEVEL_BADGE: Record<CapabilityLevel, string> = {
  capable: 'bg-success-subtle text-success-on-subtle',
  acceptable: 'bg-info-subtle text-info-on-subtle',
  marginal: 'bg-warning-subtle text-warning-on-subtle',
  incapable: 'bg-danger-subtle text-danger-on-subtle',
  na: 'bg-surface-tertiary text-content-secondary',
}
const INDEXES: CapabilityIndexKind[] = ['cpk', 'ppk']
const SORTS = ['worst', 'name', 'group'] as const

const innerIndex = ref<CapabilityIndexKind>('cpk')
const indexKind = computed(() => props.index ?? innerIndex.value)
function setIndex(k: CapabilityIndexKind) {
  innerIndex.value = k
  emit('update:index', k)
}
const indexName = computed(() => (indexKind.value === 'cpk' ? 'Cpk' : 'Ppk'))
const innerSort = ref<'worst' | 'name' | 'group'>('worst')
const sortKind = computed(() => props.sort ?? innerSort.value)
function setSort(s: 'worst' | 'name' | 'group') {
  innerSort.value = s
  emit('update:sort', s)
}

const rows = computed(() => summarizeCapability(props.characteristics, { index: indexKind.value, confidence: props.confidence, thresholds: props.thresholds }))
const counts = computed(() => capabilityCounts(rows.value))

// ---- 篩選 ----
const levelsLocal = ref<CapabilityLevel[]>([...props.levels])
watch(
  () => props.levels,
  (v) => (levelsLocal.value = [...v]),
)
const queryLocal = ref(props.query)
watch(
  () => props.query,
  (v) => (queryLocal.value = v),
)
/** 有特性的等級。🔧 原本每一級都放，沒有的用 v-show 藏：資料換了之後，藏的還是藏著、變成 0 的還留著（見 tests/shared/deadDirectives.spec.ts） */
const shownLevels = computed(() => LEVELS.filter((lv) => counts.value[lv] > 0))
/** 沒有任何特性的等級不算（按鈕也看不到），不然會整張空白又找不到怎麼取消 */
const activeLevels = computed(() => shownLevels.value.filter((lv) => levelsLocal.value.includes(lv)))
const filtering = computed(() => activeLevels.value.length > 0 || queryLocal.value.trim() !== '')
const filtered = computed(() => {
  const q = queryLocal.value.trim().toLowerCase()
  const lv = activeLevels.value
  return rows.value.filter((r) => (!lv.length || lv.includes(r.level)) && (!q || [r.char.label, r.char.id, r.char.group ?? ''].some((s) => s.toLowerCase().includes(q))))
})
function setLevels(next: CapabilityLevel[]) {
  levelsLocal.value = next
  emit('update:levels', [...next])
}
function toggleLevel(lv: CapabilityLevel) {
  const on = activeLevels.value
  setLevels(on.includes(lv) ? on.filter((x) => x !== lv) : LEVELS.filter((x) => x === lv || on.includes(x)))
}
/** 有字才清掉；空的時候放行，外面的對話框才關得掉 */
function onSearchEscape(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (!queryLocal.value) return
  event.preventDefault()
  event.stopPropagation()
  setQuery('')
}
function setQuery(q: string) {
  if (q === queryLocal.value) return
  queryLocal.value = q
  emit('update:query', q)
}
function clearFilter() {
  if (levelsLocal.value.length) setLevels([])
  setQuery('')
}

const byValue = (a: CapabilityRow, b: CapabilityRow) => (a.value ?? Infinity) - (b.value ?? Infinity)
const sorted = computed(() => {
  const list = [...filtered.value]
  if (sortKind.value === 'worst') return list.sort(byValue)
  if (sortKind.value === 'name') return list.sort((a, b) => a.char.label.localeCompare(b.char.label, undefined, { numeric: true }))
  return list.sort((a, b) => (a.char.group ?? '').localeCompare(b.char.group ?? '', undefined, { numeric: true }) || byValue(a, b))
})
const other = (r: CapabilityRow) => {
  const v = indexKind.value === 'cpk' ? r.result.ppk : r.result.cpk
  return v !== null && Number.isFinite(v) && r.result.n >= 2 ? v : null
}
const rowName = (r: CapabilityRow) => (sortKind.value === 'group' && r.char.group ? `${r.char.group} · ${r.char.label}` : r.char.label)

// ---- 版面 ----
const ROW = 24
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
/** 名稱欄照最長的名稱，最多佔四成（窄畫面留位置給圖） */
const M = computed(() => {
  const widest = sorted.value.reduce((m, r) => Math.max(m, estimateTextWidth(rowName(r), 11)), 0)
  return { l: Math.round(Math.min(200, svgWidth.value * 0.4, widest + 16)), r: 48, t: 22, b: 34 }
})
const clipRow = computed(() => nameClipper(sorted.value.map(rowName), M.value.l - 12, { size: 11 }))
const shortName = (r: CapabilityRow) => clipRow.value(rowName(r))
const plotW = computed(() => svgWidth.value - M.value.l - M.value.r)
/** 每列的高度：在 ChptChartFrame 裡配合外框加高或縮一點 */
const rowH = useFrameRows(props, { rowHeight: () => ROW, rows: () => sorted.value.length, extra: () => M.value.t + M.value.b })
const plotH = computed(() => sorted.value.length * rowH.value)
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const rowY = (i: number) => M.value.t + i * rowH.value
const domain = computed<[number, number]>(() => {
  const vals = rows.value.flatMap((r) => [r.lo, r.hi, r.value, props.showOther ? other(r) : null]).filter((v): v is number => v !== null)
  const lo = minOf(vals, 0)
  const hi = maxOf(vals, props.thresholds[2] * 1.25)
  return [lo, hi]
})
const xScale = computed(() => d3.scaleLinear().domain(domain.value).range([M.value.l, M.value.l + plotW.value]).nice())
const sx = (v: number) => xScale.value(v)
const ticks = computed(() => xScale.value.ticks(Math.max(3, Math.floor(plotW.value / 80))))
const zones = computed(() => {
  const [d0, d1] = xScale.value.domain()
  const [t0, t1, t2] = props.thresholds
  const bands: [Exclude<CapabilityLevel, 'na'>, number, number][] = [
    ['incapable', d0, t0],
    ['marginal', t0, t1],
    ['acceptable', t1, t2],
    ['capable', t2, d1],
  ]
  return bands
    .map(([level, a, b]) => ({ level, a: Math.max(a, d0), b: Math.min(b, d1) }))
    .filter((z) => z.b > z.a)
    .map((z) => ({ level: z.level, x: sx(z.a), w: sx(z.b) - sx(z.a) }))
})
// 門檻標籤：太靠近前一個時不畫文字（窄螢幕上 1 / 1.33 / 1.67 會疊在一起），虛線照畫
const thresholdMarks = computed(() => {
  let last = -Infinity
  return props.thresholds.map((value) => {
    const x = sx(value)
    const label = x - last >= 26
    if (label) last = x
    return { value, label }
  })
})
const diamond = (cx: number, cy: number) => `M${cx},${cy - 5} L${cx + 5},${cy} L${cx},${cy + 5} L${cx - 5},${cy} Z`

// ---- 文字 ----
const fmt = (v: number) => d3.format('.2f')(v)
const pct0 = (v: number) => d3.format('.0%')(v)
const specText = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '—')
const ppm = (v: number) => numberText(v, 3)
function rowAria(r: CapabilityRow): string {
  if (r.value === null) return t.value.rowNa(r.char.label, t.value.levels.na)
  return t.value.rowLabel(rowName(r), indexName.value, fmt(r.value), r.lo !== null ? fmt(r.lo) : '—', r.hi !== null ? fmt(r.hi) : '—', t.value.levels[r.level])
}

/** 離「可接受」門檻還差多少、怎麼補 */
const gapText = computed(() => {
  const r = selectedRow.value
  const g = r ? capabilityGap(r, props.thresholds[1], indexKind.value) : null
  if (!g) return ''
  const sig = (v: number) => numberText(v, 3)
  const shift = g.shift === null ? '' : `${g.shift > 0 ? '+' : ''}${sig(g.shift)}`
  const drop = g.sigmaNeeded === null ? '' : pct0(1 - g.sigmaNeeded / g.sigma)
  const target = String(g.target)
  if (g.action === 'met') return t.value.gapMet(indexName.value, target)
  if (g.action === 'center') return t.value.gapCenter(shift, indexName.value, fmt(g.centered ?? 0))
  if (g.action === 'both') return t.value.gapBoth(shift, fmt(g.centered ?? 0), sig(g.sigmaNeeded ?? 0), drop, target)
  if (g.action === 'sigma') return t.value.gapSigma(sig(g.sigma), sig(g.sigmaNeeded ?? 0), drop, target)
  return t.value.gapOutside
})

// ---- 選取與鍵盤 ----
const innerSelected = ref<string | null>(null)
const selectedId = computed(() => (props.selected !== undefined ? props.selected : innerSelected.value))
const selectedRow = computed(() => rows.value.find((r) => r.char.id === selectedId.value) ?? null)
const focusIdRaw = ref<string | null>(null)
const focusId = computed({
  get: () => (sorted.value.some((r) => r.char.id === focusIdRaw.value) ? focusIdRaw.value : (sorted.value[0]?.char.id ?? null)),
  set: (v) => (focusIdRaw.value = v),
})
function select(id: string | null) {
  const next = id !== null && id === selectedId.value ? null : id
  innerSelected.value = next
  emit('update:selected', next)
}
function onKey(e: KeyboardEvent) {
  if (isShortcut(e)) return
  const i = sorted.value.findIndex((r) => r.char.id === focusId.value)
  if (i < 0) return
  let j = i
  if (e.key === 'ArrowDown') j = Math.min(sorted.value.length - 1, i + 1)
  else if (e.key === 'ArrowUp') j = Math.max(0, i - 1)
  else if (e.key === 'Home') j = 0
  else if (e.key === 'End') j = sorted.value.length - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    select(sorted.value[i].char.id)
    return
  } else if (e.key === 'Escape' && selectedRow.value) {
    e.preventDefault()
    select(null)
    return
  } else return
  e.preventDefault()
  focusId.value = sorted.value[j].char.id
  void nextTick(() => containerRef.value?.querySelector<SVGGElement>(`[data-char="${CSS.escape(sorted.value[j].char.id)}"]`)?.focus())
}

defineExpose({
  /** 每個特性的計算結果 */
  rows: () => rows.value,
  /** 各等級的數量 */
  counts: () => counts.value,
  /** 只看這些等級；空陣列為全部 */
  setLevels,
  /** 清除等級篩選與搜尋 */
  clearFilter,
})
</script>

<style scoped>
.cap-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .cap-link:hover {
    text-decoration: underline;
  }
}

.cap-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

@media (hover: hover) and (pointer: fine) {
  .cap-badge:hover {
    text-decoration: underline;
  }
}
.cap-badge[aria-pressed='true'] {
  box-shadow: inset 0 0 0 1.5px currentColor;
}
.cap-badge:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.cap-row:focus-visible .cap-hit {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}
</style>
