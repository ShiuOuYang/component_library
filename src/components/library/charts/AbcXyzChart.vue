<template>
  <div ref="containerRef" class="abc-xyz-chart flex flex-col gap-3 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <dl v-if="result.rows.length" class="flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.items }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ num(result.rows.length) }}</dd></div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.total }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ money(result.total) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.classA }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary" data-a-summary>{{ t.classASummary(pct(countShare('A')), pct(valueShare('A'))) }}</dd>
        </div>
      </dl>
      <input
        v-if="props.searchable && result.rows.length"
        type="search"
        v-bind="AS_TYPED"
        v-value="query"
        class="ml-auto h-7 w-40 rounded-md border border-stroke-light bg-surface-primary px-2 text-xs text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :aria-label="t.search"
        :placeholder="t.searchPlaceholder"
        :data-export-ignore="query ? undefined : ''"
        data-abc-search
        @input="setQuery(($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="!isImeKey($event) && matches.length && pick(matches[0])"
        @keydown.esc="onSearchEscape"
      />
    </div>

    <!-- 搜尋結果：在哪一格、多少金額 -->
    <div v-if="query.trim() && result.rows.length" class="flex flex-wrap items-center gap-1.5 text-xs pointer-coarse:gap-y-2" data-match-panel>
      <span class="text-content-secondary" data-match-count>{{ matches.length ? t.matchCount(num(matches.length)) : t.noMatch(query.trim()) }}</span>
      <button type="button" class="abc-link touch-target" data-export-ignore data-clear-search @click="setQuery('')">{{ t.clearSearch }}</button>
      <button
        v-for="m in matches.slice(0, MAX_MATCHES)"
        :key="m.id"
        type="button"
        class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
        :aria-pressed="m.id === pickedId"
        :data-match-row="m.id"
        @click="pick(m)"
      >
        <span class="font-semibold">{{ m.abc }}{{ m.xyz }}</span>
        <span class="truncate" :title="m.name">{{ m.name }}</span>
        <span class="tabular-nums">{{ money(m.value) }}</span>
      </button>
      <span v-if="matches.length > MAX_MATCHES" class="text-content-tertiary" data-more-matches>{{ t.more(num(matches.length - MAX_MATCHES)) }}</span>
    </div>

    <!-- 門檻 -->
    <div v-if="!props.readonly && result.rows.length" class="flex flex-wrap items-end gap-2" data-thresholds>
      <div class="w-28"><ChptInputNumber :model-value="Math.round(th.abc[0] * 100)" size="sm" :label="t.thA" unit="%" :min="1" :max="98" full-width @update:model-value="(v) => setAbc(0, v)" /></div>
      <div class="w-28"><ChptInputNumber :model-value="Math.round(th.abc[1] * 100)" size="sm" :label="t.thB" unit="%" :min="2" :max="99" full-width @update:model-value="(v) => setAbc(1, v)" /></div>
      <div class="w-28"><ChptInputNumber :model-value="th.xyz[0]" size="sm" :label="t.thX" :min="0.05" :max="5" :step="0.05" :precision="2" full-width @update:model-value="(v) => setXyz(0, v)" /></div>
      <div class="w-28"><ChptInputNumber :model-value="th.xyz[1]" size="sm" :label="t.thY" :min="0.1" :max="10" :step="0.05" :precision="2" full-width @update:model-value="(v) => setXyz(1, v)" /></div>
    </div>

    <p v-if="!result.rows.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <!-- 比手機還窄、放不下矩陣時在這裡左右捲動，不要被外層切掉 -->
    <div v-else v-scroll-region.hint class="chart-scroller grid grid-cols-1 overflow-x-auto" data-plots>
      <div class="flex min-w-0 flex-wrap items-start gap-4">
        <!-- 3 × 3 矩陣 -->
        <svg :width="gridW" :height="GRID_H" class="block max-w-none shrink-0" role="group" :aria-label="t.matrixLabel" data-matrix>
          <g aria-hidden="true">
            <text v-for="(x, j) in XYZ_CLASSES" :key="x" :x="G.l + (j + 0.5) * cellW" :y="14" text-anchor="middle" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ t.xyzName(x) }}</text>
            <text v-for="(x, j) in XYZ_CLASSES" :key="`s${x}`" :x="G.l + (j + 0.5) * cellW" :y="28" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ xyzRange(j) }}</text>
            <template v-for="(a, i) in ABC_CLASSES" :key="a">
              <text :x="G.l - 8" :y="G.t + i * CELL + CELL / 2 - 6" text-anchor="end" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ t.abcName(a) }}</text>
              <text :x="G.l - 8" :y="G.t + i * CELL + CELL / 2 + 9" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ abcRange(i) }}</text>
            </template>
          </g>
          <g
            v-for="(c, k) in result.cells"
            :key="c.abc + c.xyz"
            class="abc-cell outline-none"
            role="button"
            tabindex="0"
            :aria-pressed="current === c.abc + c.xyz"
            :aria-label="cellAria(c)"
            :data-cell="c.abc + c.xyz"
            @click="select(c)"
            @keydown.enter.prevent="select(c)"
            @keydown.space.prevent="select(c)"
            @keydown.esc="onCellEscape"
          >
            <title>{{ cellAria(c) }}</title>
            <rect
              class="abc-rect"
              :x="G.l + (k % 3) * cellW + 2"
              :y="G.t + Math.floor(k / 3) * CELL + 2"
              :width="cellW - 4"
              :height="CELL - 4"
              rx="6"
              :style="{ fill: cellColor(c), stroke: current === c.abc + c.xyz ? chartTheme.text : cellColor(c) }"
              :fill-opacity="current && current !== c.abc + c.xyz ? 0.08 : 0.22"
              :stroke-width="current === c.abc + c.xyz ? 2.5 : 1"
            />
            <!-- 文字之間留空白：格子的名稱要以「AX 10 項 37%」開頭（WCAG 2.5.3），沒有空白會黏成「AX10」 -->
            <g pointer-events="none" aria-hidden="true">
              <text :x="G.l + ((k % 3) + 0.5) * cellW" :y="G.t + Math.floor(k / 3) * CELL + 30" text-anchor="middle" font-size="15" font-weight="700" :style="{ fill: chartTheme.text }">{{ c.abc }}{{ c.xyz }}</text>{{ ' ' }}
              <text :x="G.l + ((k % 3) + 0.5) * cellW" :y="G.t + Math.floor(k / 3) * CELL + 49" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }">{{ t.count(num(c.count)) }}</text>{{ ' ' }}
              <text :x="G.l + ((k % 3) + 0.5) * cellW" :y="G.t + Math.floor(k / 3) * CELL + 65" text-anchor="middle" font-size="11" font-weight="600" :style="{ fill: chartTheme.textMuted }" data-cell-share>{{ pct(c.share) }}</text>
            </g>
          </g>
        </svg>

        <!-- 柏拉圖 -->
        <svg :width="paretoW" :height="GRID_H" class="block min-w-0" role="img" :aria-label="paretoAria" data-pareto>
          <g aria-hidden="true">
            <line v-for="tk in yTicks" :key="tk" :x1="P.l" :x2="paretoW - P.r" :y1="sy(tk)" :y2="sy(tk)" :style="{ stroke: chartTheme.grid }" />
            <text v-for="tk in yTicks" :key="`l${tk}`" :x="P.l - 6" :y="sy(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ yTickText(tk) }}</text>
            <text v-for="p in [0, 0.25, 0.5, 0.75, 1]" :key="`r${p}`" :x="paretoW - P.r + 6" :y="sc(p)" dy="0.35em" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ pct(p) }}</text>
            <rect
              v-for="r in result.rows"
              :key="r.id"
              :x="sx(r.rank)"
              :y="sy(r.value)"
              :width="Math.max(0.5, bandW)"
              :height="Math.max(0, sy(0) - sy(r.value))"
              :style="{ fill: abcColor(r.abc) }"
              :fill-opacity="barOn(r) ? 1 : 0.2"
              :data-bar="r.id"
            >
              <title>{{ rowTitle(r) }}</title>
            </rect>
            <!-- 搜尋到的與點選的料號：長條可能只有一兩個像素寬，上方加三角形標出位置 -->
            <path
              v-for="r in markedRows"
              :key="`m${r.id}`"
              :d="markPath(r)"
              :style="{ fill: r.id === pickedId ? chartTheme.accent : chartTheme.text }"
              :data-mark="r.id"
            />
            <!-- 門檻 -->
            <template v-for="(p, i) in th.abc" :key="`th${i}`">
              <line :x1="P.l" :x2="paretoW - P.r" :y1="sc(p)" :y2="sc(p)" stroke-dasharray="4 3" :style="{ stroke: chartTheme.textMuted }" />
              <text :x="paretoW - P.r - 4" :y="sc(p) - 4" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.thLine(ABC_CLASSES[i], pct(p)) }}</text>
            </template>
            <path :d="cumPath" fill="none" stroke-width="2" :style="{ stroke: chartTheme.text }" data-cum-line />
            <line :x1="P.l" :x2="paretoW - P.r" :y1="sy(0)" :y2="sy(0)" :style="{ stroke: chartTheme.axis }" />
            <text :x="P.l" :y="GRID_H - 8" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.paretoAxis }}</text>
          </g>
        </svg>
      </div>
    </div>

    <ul v-if="result.rows.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
      <li v-for="a in ABC_CLASSES" :key="a" class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :style="{ background: abcColor(a) }" aria-hidden="true"></span>{{ t.abcName(a) }}</li>
      <li class="inline-flex items-center gap-1"><span class="inline-block h-0.5 w-4" :style="{ background: chartTheme.text }" aria-hidden="true"></span>{{ t.cumulative }}</li>
      <li class="text-content-tertiary" data-export-ignore>{{ t.hint }}</li>
    </ul>

    <!-- 選取的格子 -->
    <div v-if="selectedCell" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-detail>
      <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span class="text-sm font-semibold text-content-primary">{{ t.cellTitle(selectedCell.abc + selectedCell.xyz, num(selectedCell.count), pct(selectedCell.share)) }}</span>
        <span class="text-xs text-content-secondary" data-strategy>{{ t.strategy[selectedCell.abc + selectedCell.xyz] }}</span>
      </div>
      <p v-if="!selectedRows.length" class="text-xs text-content-tertiary">{{ t.noItems }}</p>
      <div v-else v-scroll-region.hint.pin class="chart-scroller relative grid grid-cols-1 overflow-x-auto">
        <table class="w-full text-xs tabular-nums">
          <thead>
            <tr class="text-left text-content-secondary">
              <template v-for="c in columns" :key="c.key">
                <th scope="col" class="whitespace-nowrap py-1 pr-3 font-medium" :class="{ 'text-right': c.key !== 'name' }" :aria-sort="sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined">
                  <button type="button" class="abc-sort relative touch-target" :title="t.sortBy(c.label)" :data-sort-col="c.key" @click="toggleSort(c.key)">
                    <!-- 箭頭放在欄位右邊的留白裡：換一欄排序時欄寬不變 -->
                    {{ c.label }}<span v-if="sort.key === c.key" class="absolute left-full top-1/2 -translate-y-1/2 text-[9px] leading-none" aria-hidden="true">{{ sort.dir === 'asc' ? '▲' : '▼' }}</span>
                  </button>
                </th>
                <!-- 占比跟金額的順序一樣，不另外排序 -->
                <th v-if="c.key === 'value'" scope="col" class="whitespace-nowrap py-1 pr-3 text-right font-medium">{{ t.colShare }}</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in listedRows"
              :key="r.id"
              class="border-t border-stroke-light"
              :class="r.id === pickedId ? 'bg-accent-subtle text-accent-on-subtle' : 'text-content-primary'"
              :data-row="r.id"
              :data-picked="r.id === pickedId ? '' : undefined"
            >
              <!-- 短的名稱一行放得下，長的才折行 -->
              <th scope="row" class="min-w-24 py-1 pr-3 text-left font-normal" :class="{ 'bg-accent-subtle': r.id === pickedId }">
                <button type="button" class="abc-item touch-target" :aria-pressed="r.id === pickedId" @click="toggleItem(r)">{{ r.name }}</button>
              </th>
              <td class="py-1 pr-3 text-right">{{ money(r.value) }}</td>
              <td class="py-1 pr-3 text-right">{{ pct(r.share) }}</td>
              <td class="py-1 pr-3 text-right">{{ num(r.mean) }}</td>
              <td class="py-1 pr-3 text-right">{{ cvText(r.cv) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-if="selectedRows.length > listedRows.length" class="mt-1 text-xs text-content-tertiary" data-more>{{ t.more(num(selectedRows.length - listedRows.length)) }}</p>
      </div>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AS_TYPED, isImeKey, vValue } from '../shared/typing'
import * as d3 from 'd3'
import ChptInputNumber from '../ui/ChptInputNumber.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import {
  ABC_CLASSES,
  DEFAULT_ABC_XYZ_THRESHOLDS,
  XYZ_CLASSES,
  abcXyz,
  searchAbcXyz,
  sortAbcXyzRows,
  type AbcClass,
  type AbcXyzCell,
  type AbcXyzItem,
  type AbcXyzRow,
  type AbcXyzSort,
  type AbcXyzSortKey,
  type AbcXyzThresholds,
} from './utils/abcXyz'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'

/**
 * AbcXyzChart —— ABC / XYZ 庫存分析
 *
 * 左邊 3 × 3 矩陣：列是 ABC（金額累計占比），欄是 XYZ（需求變異係數），每格顯示料號數與金額占比；點一格列出該格料號與建議策略。
 * 右邊柏拉圖：料號依金額排序的長條（依 ABC 上色）與累計占比曲線，虛線是 A / B 門檻。門檻可以直接調整（v-model:thresholds）。
 * 搜尋料號（v-model:highlight）會列出它在哪一格、在柏拉圖上標出位置；明細可依欄位排序，點料號在柏拉圖上標出它。
 */
export interface AbcXyzChartProps {
  items: AbcXyzItem[]
  /** 門檻（v-model:thresholds） */
  thresholds?: Partial<AbcXyzThresholds>
  /** 選取的格子，例如 'AX'（v-model:selected） */
  selected?: string | null
  /** 金額格式（預設千分位） */
  valueFormat?: (v: number) => string
  /** 顯示搜尋框 */
  searchable?: boolean
  /** 搜尋的文字（v-model:highlight） */
  highlight?: string
  /** 選取格子後明細最多列幾項 */
  listLimit?: number
  /** 不顯示門檻輸入 */
  readonly?: boolean
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.abcXyz)

const props = withDefaults(defineProps<AbcXyzChartProps>(), {
  thresholds: () => ({}),
  selected: null,
  valueFormat: undefined,
  searchable: true,
  highlight: '',
  listLimit: 50,
  readonly: false,
  width: 860,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:thresholds', thresholds: AbcXyzThresholds): void
  (e: 'update:selected', cell: string | null): void
  (e: 'update:highlight', query: string): void
  (e: 'item-click', row: AbcXyzRow): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
useKeepFocus()
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// ---- 門檻 ----
const th = ref<AbcXyzThresholds>({ ...DEFAULT_ABC_XYZ_THRESHOLDS, ...props.thresholds })
watch(
  () => props.thresholds,
  (v) => (th.value = { ...DEFAULT_ABC_XYZ_THRESHOLDS, ...v }),
  { deep: true },
)
const round2 = (v: number) => Math.round(v * 100) / 100
function setAbc(i: 0 | 1, v: number | null) {
  if (v === null) return
  const abc: [number, number] = [...th.value.abc]
  abc[i] = Math.min(99, Math.max(1, Math.round(v))) / 100
  // A 門檻一定小於 B 門檻：調一邊時推另一邊
  if (abc[0] >= abc[1]) {
    if (i === 0) abc[1] = Math.min(0.99, round2(abc[0] + 0.01))
    else abc[0] = Math.max(0.01, round2(abc[1] - 0.01))
  }
  commit({ ...th.value, abc })
}
function setXyz(i: 0 | 1, v: number | null) {
  if (v === null) return
  const xyz: [number, number] = [...th.value.xyz]
  xyz[i] = Math.max(0.01, round2(v))
  if (xyz[0] >= xyz[1]) {
    if (i === 0) xyz[1] = round2(xyz[0] + 0.05)
    else xyz[0] = Math.max(0.01, round2(xyz[1] - 0.05))
  }
  commit({ ...th.value, xyz })
}
function commit(next: AbcXyzThresholds) {
  th.value = next
  emit('update:thresholds', next)
}

const result = computed(() => abcXyz(props.items, th.value))

// ---- 選取 ----
const current = ref<string | null>(props.selected)
watch(
  () => props.selected,
  (v) => (current.value = v),
)
const selectedCell = computed(() => result.value.cells.find((c) => c.abc + c.xyz === current.value) ?? null)
const selectedRows = computed(() => (selectedCell.value ? result.value.rows.filter((r) => r.abc + r.xyz === current.value) : []))
const announcement = ref('')
function select(c: AbcXyzCell) {
  const key = c.abc + c.xyz
  current.value = current.value === key ? null : key
  emit('update:selected', current.value)
  announcement.value = current.value ? t.value.cellTitle(key, num(c.count), pct(c.share)) : t.value.cleared
}
function onCellEscape(event: KeyboardEvent): void {
  if (!selectedCell.value) return
  event.preventDefault()
  select(selectedCell.value)
}

// ---- 搜尋與點選料號 ----
const MAX_MATCHES = 8
const query = ref(props.highlight)
watch(
  () => props.highlight,
  (v) => (query.value = v),
)
const matches = computed(() => searchAbcXyz(result.value.rows, query.value))
const matchIds = computed(() => new Set(matches.value.map((r) => r.id)))
/** 有字才清掉；空的時候放行，外面的對話框才關得掉 */
function onSearchEscape(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (!query.value) return
  event.preventDefault()
  event.stopPropagation()
  setQuery('')
}
function setQuery(q: string) {
  if (q === query.value) return
  query.value = q
  emit('update:highlight', q)
  if (q.trim()) announcement.value = matches.value.length ? t.value.matchCount(num(matches.value.length)) : t.value.noMatch(q.trim())
}
const pickedRaw = ref<string | null>(null)
/** 點選的料號；換了格子或資料裡沒有了就不算 */
const pickedId = computed(() => (selectedRows.value.some((r) => r.id === pickedRaw.value) ? pickedRaw.value : null))
/** 搜尋結果點一筆：選取它所在的格子，並標出它 */
function pick(r: AbcXyzRow) {
  const key = r.abc + r.xyz
  if (current.value !== key) {
    current.value = key
    emit('update:selected', key)
  }
  pickedRaw.value = r.id
  announcement.value = rowTitle(r)
  emit('item-click', r)
}
function toggleItem(r: AbcXyzRow) {
  if (pickedId.value === r.id) pickedRaw.value = null
  else pick(r)
}

// ---- 明細排序 ----
const sort = ref<AbcXyzSort>({ key: 'value', dir: 'desc' })
const columns = computed<{ key: AbcXyzSortKey; label: string }[]>(() => [
  { key: 'name', label: t.value.colItem },
  { key: 'value', label: t.value.colValue },
  { key: 'mean', label: t.value.colMean },
  { key: 'cv', label: t.value.colCv },
])
function toggleSort(key: AbcXyzSortKey) {
  const cur = sort.value
  // 名稱先由小到大，數字先由大到小
  sort.value = cur.key === key ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' ? 'asc' : 'desc' }
}
const listedRows = computed(() => {
  const rows = sortAbcXyzRows(selectedRows.value, sort.value)
  const head = rows.slice(0, props.listLimit)
  // 點選的料號排在上限之外時補在最後，不然從搜尋跳過來會找不到它
  const picked = rows.find((r) => r.id === pickedId.value)
  return picked && !head.includes(picked) ? [...head, picked] : head
})

// ---- 柏拉圖上的標示 ----
const barOn = (r: AbcXyzRow) => (matchIds.value.size ? matchIds.value.has(r.id) || r.id === pickedId.value : !current.value || current.value === r.abc + r.xyz)
const markedRows = computed(() => result.value.rows.filter((r) => matchIds.value.has(r.id) || r.id === pickedId.value))
function markPath(r: AbcXyzRow): string {
  const x = sx(r.rank) + bandW.value / 2
  // 最高的長條頂到圖的上緣時往下讓一點，三角形才不會被裁掉
  const y = Math.max(8, sy(r.value) - 2)
  return `M${x - 4},${y - 7}L${x + 4},${y - 7}L${x},${y}Z`
}

// ---- 文字 ----
const rowTitle = (r: AbcXyzRow) => t.value.barTitle(r.name, money(r.value), pct(r.cumShare), `${r.abc}${r.xyz}`)
const num = (v: number) => numberText(v, 4)
const money = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 2))
const pct = (v: number) => d3.format('.0%')(v)
const cvText = (cv: number) => (Number.isFinite(cv) ? d3.format('.2f')(cv) : '—')
const countShare = (a: AbcClass) => result.value.rows.filter((r) => r.abc === a).length / result.value.rows.length
const valueShare = (a: AbcClass) => result.value.cells.filter((c) => c.abc === a).reduce((s, c) => s + c.share, 0)
const abcRange = (i: number) => (i === 0 ? t.value.upTo(pct(th.value.abc[0])) : i === 1 ? t.value.upTo(pct(th.value.abc[1])) : t.value.rest)
const xyzRange = (j: number) => (j === 0 ? t.value.cvAtMost(th.value.xyz[0]) : j === 1 ? t.value.cvAtMost(th.value.xyz[1]) : t.value.cvAbove(th.value.xyz[1]))
const cellAria = (c: AbcXyzCell) => t.value.cellLabel(c.abc + c.xyz, num(c.count), pct(c.share), t.value.strategy[c.abc + c.xyz])
const paretoAria = computed(() => t.value.paretoLabel(num(result.value.rows.length), pct(countShare('A')), pct(valueShare('A'))))

// ---- 顏色 ----
/** 越靠左上（高金額、需求穩定）越好管理 */
const cellColor = (c: AbcXyzCell) => {
  const score = ABC_CLASSES.indexOf(c.abc) + XYZ_CLASSES.indexOf(c.xyz)
  return score <= 1 ? chartPalette.good : score === 2 ? chartPalette.warning : chartPalette.critical
}
const abcColor = (a: AbcClass) => chartPalette.categorical[ABC_CLASSES.indexOf(a)]

// ---- 版面 ----
const CELL = 84
const G = { l: 76, t: 38 }
const GRID_H = G.t + CELL * 3 + 4
/** 矩陣每格的寬度：放得下就是正方形，手機上縮窄（最窄 60）；還是放不下才左右捲 */
const cellW = computed(() => Math.min(CELL, Math.max(60, Math.floor((effectiveWidth.value - G.l - 4) / 3))))
const gridW = computed(() => G.l + cellW.value * 3 + 4)
const P = { l: 44, r: 40, t: 12, b: 28 }
const paretoW = computed(() => {
  const w = Math.max(MIN_CHART_WIDTH, effectiveWidth.value)
  // 寬度夠就並排，不夠就換行（各自佔滿）
  return w >= gridW.value + 16 + 280 ? w - gridW.value - 16 : w
})
const xScale = computed(() =>
  d3
    .scaleBand<number>()
    .domain(result.value.rows.map((r) => r.rank))
    .range([P.l, paretoW.value - P.r])
    .paddingInner(result.value.rows.length > 60 ? 0 : 0.15),
)
const bandW = computed(() => xScale.value.bandwidth())
const sx = (rank: number) => xScale.value(rank) ?? P.l
const yScale = computed(() =>
  d3
    .scaleLinear()
    .domain([0, Math.max(1, d3.max(result.value.rows, (r) => r.value) ?? 1)])
    .nice()
    .range([GRID_H - P.b, P.t]),
)
const sy = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))
const yTickText = computed(() => ticksFormat(yTicks.value, null, true))
const sc = (p: number) => GRID_H - P.b - p * (GRID_H - P.b - P.t)
const cumPath = computed(() => {
  const pts: [number, number][] = [[P.l, sc(0)]]
  for (const r of result.value.rows) pts.push([sx(r.rank) + bandW.value, sc(r.cumShare)])
  return d3.line()(pts) ?? ''
})

defineExpose({
  /** 分類結果 */
  result: () => result.value,
  /** 目前的門檻 */
  thresholds: () => th.value,
  /** 搜尋料號 */
  search: (q: string) => setQuery(q),
  /** 清除搜尋 */
  clearSearch: () => setQuery(''),
  /** 符合搜尋的料號 */
  matches: () => matches.value,
})
</script>

<style scoped>
.abc-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .abc-link:hover {
    text-decoration: underline;
  }
}

.abc-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.abc-sort,
.abc-item {
  border-radius: 0.25rem;
  text-align: inherit;
}
@media (hover: hover) and (pointer: fine) {
  .abc-sort:hover,
  .abc-item:hover {
    text-decoration: underline;
  }
}
.abc-sort:focus-visible,
.abc-item:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.abc-cell {
  cursor: pointer;
}
.abc-cell:focus-visible .abc-rect {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 3;
}
</style>
