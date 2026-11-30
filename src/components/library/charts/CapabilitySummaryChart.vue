<template>
  <div class="capability-summary-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <ul class="flex flex-wrap gap-1.5" data-counts>
        <li v-for="lv in LEVELS" v-show="counts[lv]" :key="lv" :class="[BADGE, LEVEL_BADGE[lv]]" :data-count="lv">{{ t.levels[lv] }} {{ t.count(counts[lv]) }}</li>
      </ul>
      <div class="ml-auto flex flex-wrap items-center gap-2">
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.indexLabel">
          <button v-for="k in INDEXES" :key="k" type="button" :class="SEG" :aria-pressed="indexKind === k" :data-index="k" @click="setIndex(k)">{{ k === 'cpk' ? 'Cpk' : 'Ppk' }}</button>
        </div>
        <div class="inline-flex overflow-hidden rounded-md border border-stroke-default" role="group" :aria-label="t.sortLabel">
          <button v-for="s in SORTS" :key="s" type="button" :class="SEG" :aria-pressed="sortKind === s" :data-sort="s" @click="setSort(s)">{{ t.sorts[s] }}</button>
        </div>
      </div>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!rows.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg v-else :width="svgWidth" :height="svgHeight" class="block" role="group" :aria-label="`${props.title || t.title}. ${t.hint}`" @keydown="onKey">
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
          <rect class="cap-hit" x="0" :y="rowY(i)" :width="svgWidth" :height="ROW" :style="{ fill: r.char.id === selectedId ? role('accent') : 'transparent' }" :fill-opacity="r.char.id === selectedId ? 0.14 : 0" />
          <rect v-if="r.char.id === selectedId" x="0" :y="rowY(i)" width="3" :height="ROW" :style="{ fill: role('accent') }" aria-hidden="true" data-selected-bar />
          <text :x="M.l - 8" :y="rowY(i) + ROW / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }" aria-hidden="true">{{ clipText(rowName(r), M.l - 12) }}</text>
          <template v-if="r.value !== null">
            <line v-if="r.lo !== null" :x1="sx(r.lo)" :x2="sx(r.hi!)" :y1="rowY(i) + ROW / 2" :y2="rowY(i) + ROW / 2" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
            <path v-if="props.showOther && other(r) !== null" :d="diamond(sx(other(r)!), rowY(i) + ROW / 2)" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" data-other />
            <circle :cx="sx(r.value)" :cy="rowY(i) + ROW / 2" r="5" :style="{ fill: role(LEVEL_FILL[r.level]), stroke: chartTheme.surface }" stroke-width="1.5" aria-hidden="true" />
            <text :x="svgWidth - 6" :y="rowY(i) + ROW / 2" dy="0.35em" text-anchor="end" font-size="11" font-weight="600" class="tabular-nums" :style="{ fill: role(LEVEL_TEXT[r.level]) }" aria-hidden="true">{{ fmt(r.value) }}</text>
          </template>
          <text v-else :x="M.l + 4" :y="rowY(i) + ROW / 2" dy="0.35em" font-size="11" :style="{ fill: chartTheme.textMuted }" aria-hidden="true">{{ t.levels.na }}</text>
        </g>
      </svg>
    </div>
    <p v-if="rows.length" class="text-xs text-content-tertiary">{{ t.hint }}</p>

    <!-- 點選的特性：分布 -->
    <section v-if="selectedRow" class="rounded-lg border border-stroke-light bg-surface-primary p-3" :aria-label="t.detail(selectedRow.char.label)" data-detail>
      <div class="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h4 class="text-sm font-semibold text-content-primary">{{ t.detail(selectedRow.char.label) }}</h4>
        <span class="text-xs text-content-secondary">{{ t.spec(specText(selectedRow.char.lsl), specText(selectedRow.char.usl)) }}</span>
        <span class="text-xs text-content-secondary" data-ppm>{{ t.ppmExpected(ppm(selectedRow.result.ppmExpected.total)) }}</span>
        <button type="button" class="ml-auto inline-flex size-7 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus" :aria-label="t.close" data-close @click="select(null)">
          <span class="material-symbols-outlined text-lg" aria-hidden="true">close</span>
        </button>
      </div>
      <CapabilityHistogram
        :key="selectedRow.char.id"
        :data="selectedRow.char.values"
        :lsl="selectedRow.char.lsl ?? null"
        :usl="selectedRow.char.usl ?? null"
        :subgroup-size="selectedRow.char.subgroupSize ?? 1"
        :cpk-thresholds="[props.thresholds[0], props.thresholds[1]]"
        :height="260"
        :auto-resize="true"
        stats-position="bottom"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import * as d3 from 'd3'
import CapabilityHistogram from './CapabilityHistogram.vue'
import { chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { capabilityCounts, summarizeCapability, type CapabilityChar, type CapabilityIndexKind, type CapabilityLevel, type CapabilityRow } from './utils/capabilitySummary'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * CapabilitySummaryChart —— 多特性製程能力總覽
 *
 * 幾十個量測特性的 Cpk（或 Ppk）一次看完：每列一個特性，點是指標、橫線是信賴區間，空心菱形是另一個指標；
 * 底色依門檻（預設 1.0 / 1.33 / 1.67）分成不足 / 勉強 / 可接受 / 充足。預設能力最差的排最前面。點選一列看分布（CapabilityHistogram）。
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
  (e: 'update:selected', id: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
// 高度依列數決定，只用到寬度
const { effectiveWidth } = useAutoResize(containerRef, props as unknown as { width: number; height: number; autoResize: boolean; debounceDelay: number }, (s) => emit('chart-resize', s))

const role = (name: string) => `rgb(var(--t-${name}))`
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium tabular-nums'
const SEG =
  'h-7 px-2.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus bg-surface-primary text-content-secondary hover:bg-surface-secondary aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle'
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
const byValue = (a: CapabilityRow, b: CapabilityRow) => (a.value ?? Infinity) - (b.value ?? Infinity)
const sorted = computed(() => {
  const list = [...rows.value]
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
const svgWidth = computed(() => Math.max(effectiveWidth.value, 320))
const M = computed(() => ({ l: Math.min(200, Math.max(90, ...sorted.value.map((r) => 16 + rowName(r).length * 11))), r: 48, t: 22, b: 34 }))
const plotW = computed(() => svgWidth.value - M.value.l - M.value.r)
const plotH = computed(() => sorted.value.length * ROW)
const svgHeight = computed(() => M.value.t + plotH.value + M.value.b)
const rowY = (i: number) => M.value.t + i * ROW
const domain = computed<[number, number]>(() => {
  const vals = rows.value.flatMap((r) => [r.lo, r.hi, r.value, props.showOther ? other(r) : null]).filter((v): v is number => v !== null)
  const lo = Math.min(0, ...vals)
  const hi = Math.max(props.thresholds[2] * 1.25, ...vals)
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
const ppm = (v: number) => d3.format(v >= 100 ? ',.0f' : '.3~g')(v)
function rowAria(r: CapabilityRow): string {
  if (r.value === null) return t.value.rowNa(r.char.label, t.value.levels.na)
  return t.value.rowLabel(r.char.label, indexName.value, fmt(r.value), r.lo !== null ? fmt(r.lo) : '—', r.hi !== null ? fmt(r.hi) : '—', t.value.levels[r.level])
}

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
})
</script>

<style scoped>
.cap-row:focus-visible .cap-hit {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 2;
}
</style>
