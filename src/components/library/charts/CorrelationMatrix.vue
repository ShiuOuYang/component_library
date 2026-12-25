<template>
  <div ref="rootRef" class="correlation-matrix flex flex-col gap-2">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <template v-if="props.showControls">
        <ChptSegmented :model-value="method" :options="methodOptions" :aria-label="i18n.correlation.method" size="xs" @update:model-value="(v) => setMethod(v as CorrelationMethod)" />
        <ChptSwitch :model-value="clustered" :label="i18n.correlation.cluster" size="sm" @update:model-value="setClustered" />
      </template>
    </div>

    <p v-if="props.fields.length < 2 || !props.data.length" class="rounded-md border border-dashed border-stroke-default p-6 text-center text-sm text-content-tertiary">
      {{ props.emptyText ?? i18n.correlation.empty }}
    </p>
    <div v-else v-scroll-region.hint.pin class="chart-scroller cm-scroller relative grid grid-cols-1 justify-items-start overflow-x-auto">
      <table class="border-separate" style="border-spacing: 2px" role="grid" :aria-label="props.title || i18n.correlation.title" @keydown="onKeydown">
        <thead>
          <tr>
            <td></td>
            <th
              v-for="(c, j) in ordered"
              :key="c.key"
              scope="col"
              class="align-bottom text-xs font-medium"
              :class="j === active.col ? 'text-content-primary' : 'text-content-secondary'"
              :style="{ width: `${cell}px` }"
            >
              <!-- 滑鼠捷徑：鍵盤在對角線的格子按 Enter 有同樣效果，不多佔 Tab 停留點 -->
              <button
                type="button"
                tabindex="-1"
                class="mx-auto block max-h-32 overflow-hidden text-ellipsis whitespace-nowrap rounded py-1 hover:bg-surface-tertiary pointer-coarse:px-1"
                :class="{ 'font-semibold text-accent': c.key === focusKey }"
                style="writing-mode: vertical-rl"
                :title="i18n.correlation.focusOn(c.label)"
                :aria-pressed="c.key === focusKey"
                :data-focus-col="c.key"
                @click="setFocusField(c.key === focusKey ? null : c.key)"
              >{{ c.label }}</button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(rowF, i) in ordered" :key="rowF.key">
            <th
              scope="row"
              class="whitespace-nowrap pr-2 text-right text-xs font-medium"
              :class="i === active.row ? 'text-content-primary' : 'text-content-secondary'"
            >
              <button
                type="button"
                tabindex="-1"
                class="rounded px-1 hover:bg-surface-tertiary touch-target"
                :class="{ 'font-semibold text-accent': rowF.key === focusKey }"
                :title="i18n.correlation.focusOn(rowF.label)"
                :aria-pressed="rowF.key === focusKey"
                :data-focus-row="rowF.key"
                @click="setFocusField(rowF.key === focusKey ? null : rowF.key)"
              >{{ rowF.label }}</button>
            </th>
            <td
              v-for="(colF, j) in ordered"
              :key="colF.key"
              :ref="(el) => setCellEl(i, j, el as HTMLElement | null)"
              role="gridcell"
              :tabindex="visibleCell(i, j) ? (i === active.row && j === active.col ? 0 : -1) : undefined"
              :aria-label="visibleCell(i, j) ? cellLabel(i, j) : undefined"
              :aria-selected="visibleCell(i, j) ? isSelected(i, j) : undefined"
              class="rounded-sm p-0 text-center align-middle text-[11px] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :class="visibleCell(i, j) ? 'cursor-pointer' : ''"
              :style="cellStyle(i, j)"
              @click="visibleCell(i, j) && select(i, j)"
              @mouseenter="visibleCell(i, j) && (hover = { row: i, col: j })"
              @mouseleave="hover = null"
              @focus="active = { row: i, col: j }"
            >
              <span v-if="visibleCell(i, j) && props.showValues && cell >= 30 && i !== j" :style="{ color: textColor(i, j) }">{{ rText(at(i, j).r) }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 色階與目前這一格的說明 -->
    <div v-if="props.fields.length >= 2 && props.data.length" class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-content-secondary">
      <span class="flex items-center gap-1.5">
        −1
        <span class="h-2.5 w-28 rounded-sm" :style="{ background: gradient }" aria-hidden="true"></span>
        +1
      </span>
      <span v-if="props.alpha > 0" class="text-content-tertiary">{{ i18n.correlation.faded(props.alpha) }}</span>
      <span class="min-w-0 basis-full text-content-primary sm:basis-auto" aria-live="polite">{{ detail }}</span>
    </div>

    <!-- 排行：相關性最強的配對，或與聚焦參數最相關的 -->
    <div v-if="rankingVisible" class="flex flex-col gap-1.5 text-xs" data-ranking>
      <div class="flex flex-wrap items-center gap-x-2">
        <span class="font-medium text-content-primary" aria-live="polite" data-ranking-title>{{ focusName ? i18n.correlation.pairsOf(focusName) : i18n.correlation.topPairs }}</span>
        <button v-if="focusName" type="button" class="cm-link touch-target" data-export-ignore data-clear-focus @click="setFocusField(null)">{{ i18n.correlation.clearFocus }}</button>
      </div>
      <p v-if="!ranking.length" class="text-content-tertiary" data-ranking-empty>{{ i18n.correlation.noPairs(props.alpha) }}</p>
      <ol v-else class="flex flex-wrap gap-1.5 pointer-coarse:gap-y-2">
        <li v-for="q in ranking" :key="`${props.fields[q.i].key}|${props.fields[q.j].key}`">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-full border border-stroke-light px-2 py-0.5 text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
            :aria-pressed="isPair(q)"
            :data-pair="`${props.fields[q.i].key}|${props.fields[q.j].key}`"
            @click="selectPair(q)"
          >
            <span class="inline-block size-2 rounded-full" :style="{ background: q.r < 0 ? negColor : posColor }" aria-hidden="true"></span>
            {{ focusName ? props.fields[q.j].label : `${props.fields[q.i].label} × ${props.fields[q.j].label}` }}
            <span class="tabular-nums">{{ q.r.toFixed(2).replace('-', '−') }}</span>
          </button>
        </li>
      </ol>
    </div>

    <!-- 點一格：兩個參數的散佈圖 -->
    <div v-if="props.showScatter && pair" class="rounded-md border border-stroke-light p-2">
      <div class="mb-1 flex items-center justify-between gap-2">
        <span class="text-xs font-medium text-content-primary">{{ i18n.correlation.pair(pair.x.label, pair.y.label) }}</span>
        <button
          type="button"
          class="rounded px-1.5 py-0.5 text-xs text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          data-export-ignore
          @click="pairKeys = null"
        >{{ i18n.correlation.closePair }}</button>
      </div>
      <div :style="{ height: `${props.scatterHeight}px` }">
        <ScatterChart :data="pairPoints" :x-label="pair.x.label" :y-label="pair.y.label" regression="all" :show-legend="false" :auto-resize="true" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ScatterChart from './ScatterChart.vue'
import ChptSegmented from '../ui/ChptSegmented.vue'
import ChptSwitch from '../ui/ChptSwitch.vue'
import { chartTheme } from './chartTheme'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTouchHover } from './composables/useTouchHover'
import { axisRoom } from './utils/axisLabels'
import { clusterOrder, correlationMatrix, correlationPairs, toNum, type CorrelationMethod, type CorrelationPair } from './utils/correlation'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'

/**
 * CorrelationMatrix —— 相關矩陣
 *
 * 用途：找出哪些參數彼此相關、哪些跟良率有關 —— 先看全貌，再點一格看兩個參數的散佈圖。
 *   - Pearson（線性）或 Spearman（等級，對離群值較穩）；成對完整（只用兩個值都有的資料）
 *   - 發散色階：負相關一色、正相關一色，越深越強；不顯著（p ≥ alpha）的格子淡化
 *   - 依相關性排序（聚類）：相關的參數排在一起，區塊一目了然
 *   - 點一格（或 Enter）在下方畫這兩個參數的散佈圖與迴歸線
 *   - 點參數名稱（或在對角線的格子按 Enter）聚焦一個參數：其他格子淡化，下方由強到弱列出與它相關的參數，
 *     直接回答「哪些參數跟良率有關」
 *   - 鍵盤：方向鍵在格子間移動、Home / End 到列頭尾、Esc 先關散佈圖再取消聚焦
 */

interface CorrelationField {
  key: string
  label: string
}

interface CorrelationMatrixProps {
  data: Record<string, unknown>[]
  fields: CorrelationField[]
  title?: string
  /** v-model:method */
  method?: CorrelationMethod
  /** v-model:clustered：依相關性排序 */
  clustered?: boolean
  /** 只畫下三角（不重複） */
  triangle?: 'full' | 'lower'
  /** 顯著水準；p ≥ alpha 的格子淡化（0 為不淡化） */
  alpha?: number
  showValues?: boolean
  showControls?: boolean
  /** 點一格時在下方畫散佈圖 */
  showScatter?: boolean
  scatterHeight?: number
  /** v-model:focus-field：聚焦的參數（key） */
  focusField?: string | null
  /** 沒有聚焦時也列出相關性最強的配對 */
  showRanking?: boolean
  /** 排行最多列幾對 */
  rankingCount?: number
  /** 負 / 正相關的顏色（任何 CSS 顏色） */
  colors?: { negative?: string; positive?: string }
  /** 格子的最大 / 最小邊長（px） */
  maxCell?: number
  minCell?: number
  emptyText?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<CorrelationMatrixProps>(), {
  title: '',
  method: 'pearson',
  clustered: false,
  triangle: 'full',
  alpha: 0.05,
  showValues: true,
  showControls: true,
  showScatter: true,
  scatterHeight: 260,
  focusField: null,
  showRanking: false,
  rankingCount: 8,
  colors: () => ({}),
  maxCell: 56,
  minCell: 22,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:method', value: CorrelationMethod): void
  (e: 'update:clustered', value: boolean): void
  (e: 'update:focusField', key: string | null): void
  (e: 'cell-click', payload: { x: string; y: string; r: number | null; n: number; p: number | null }): void
}>()

// ---- 設定 ----
const method = ref<CorrelationMethod>(props.method)
const clustered = ref(props.clustered)
watch(
  () => props.method,
  (v) => (method.value = v)
)
watch(
  () => props.clustered,
  (v) => (clustered.value = v)
)
function setMethod(v: CorrelationMethod): void {
  method.value = v
  emit('update:method', v)
}
function setClustered(v: boolean): void {
  clustered.value = v
  emit('update:clustered', v)
}
const methodOptions = computed(() => [
  { label: i18n.value.correlation.pearson, value: 'pearson' },
  { label: i18n.value.correlation.spearman, value: 'spearman' },
])

// ---- 計算 ----
const matrix = computed(() =>
  correlationMatrix(
    props.data,
    props.fields.map((f) => f.key),
    method.value
  )
)
const orderIdx = computed(() => (clustered.value ? clusterOrder(matrix.value) : props.fields.map((_, i) => i)))
const ordered = computed(() => orderIdx.value.map((i) => props.fields[i]))
const at = (i: number, j: number) => matrix.value[orderIdx.value[i]][orderIdx.value[j]]
const visibleCell = (i: number, j: number) => props.triangle === 'full' || j <= i

// ---- 聚焦一個參數 ----
const focusLocal = ref<string | null>(props.focusField)
watch(
  () => props.focusField,
  (v) => (focusLocal.value = v)
)
/** 聚焦的參數不在 fields 裡時當作沒聚焦 */
const focusIdx = computed(() => (focusLocal.value === null ? -1 : props.fields.findIndex((f) => f.key === focusLocal.value)))
const focusKey = computed(() => (focusIdx.value < 0 ? null : props.fields[focusIdx.value].key))
const focusName = computed(() => (focusIdx.value < 0 ? '' : props.fields[focusIdx.value].label))
function setFocusField(key: string | null): void {
  if (focusLocal.value === key) return
  focusLocal.value = key
  emit('update:focusField', key)
}
const rankingVisible = computed(() => props.fields.length >= 2 && props.data.length > 0 && (props.showRanking || focusIdx.value >= 0))
const ranking = computed(() =>
  rankingVisible.value ? correlationPairs(matrix.value, { focus: focusIdx.value < 0 ? null : focusIdx.value, alpha: props.alpha }).slice(0, Math.max(1, props.rankingCount)) : []
)
/** 有聚焦時，跟它無關的格子 */
const offFocus = (i: number, j: number) => focusIdx.value >= 0 && orderIdx.value[i] !== focusIdx.value && orderIdx.value[j] !== focusIdx.value

// ---- 版面：格子大小跟著寬度 ----
const rootRef = ref<HTMLElement | null>(null)
useKeepFocus()
useTouchHover(rootRef, { clear: () => (hover.value = null), marks: 'td' })
const width = ref(640)
let observer: ResizeObserver | null = null
onMounted(() => {
  if (rootRef.value?.clientWidth) width.value = rootRef.value.clientWidth
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    observer = new ResizeObserver(() => rootRef.value?.clientWidth && (width.value = rootRef.value.clientWidth))
    observer.observe(rootRef.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
const GAP = 2
const count = computed(() => Math.max(1, props.fields.length))
/** 寬度放得下的格子大小，不超過 limit */
function cellWithin(limit: number): number {
  const labelW = axisRoom(props.fields.map((f) => f.label), 12, { min: 42, beside: 12, max: 140 })
  return Math.round(Math.max(props.minCell, Math.min(limit, (width.value - labelW - GAP * count.value) / count.value)))
}
const rowsHeight = (size: number) => count.value * (size + GAP)
/** 在 ChptChartFrame 裡也配合高度：放不下時縮小（不小於 minCell），有剩時最多放大到 maxCell 的兩倍 */
const gridHeight = useFrameHeight(props, {
  prop: 'maxCell',
  natural: () => rowsHeight(cellWithin(props.maxCell)),
  min: () => rowsHeight(props.minCell),
  max: () => rowsHeight(cellWithin(props.maxCell * 2)),
  drawn: (): number => rowsHeight(cell.value),
})
const cell = computed((): number => Math.floor(gridHeight.value / count.value) - GAP)

// ---- 顏色 ----
const negColor = computed(() => props.colors.negative ?? 'rgb(var(--t-chart-1))')
const posColor = computed(() => props.colors.positive ?? 'rgb(var(--t-danger-solid))')
const significant = (i: number, j: number) => {
  const p = at(i, j).p
  return props.alpha <= 0 || (p !== null && p < props.alpha)
}
function cellStyle(i: number, j: number) {
  const base = { width: `${cell.value}px`, height: `${cell.value}px` }
  if (!visibleCell(i, j)) return base
  const r = at(i, j).r
  if (i === j || r === null) return { ...base, background: chartTheme.surfaceMuted }
  return { ...base, background: `color-mix(in srgb, ${r < 0 ? negColor.value : posColor.value} ${cellMix(i, j)}%, ${chartTheme.surfaceMuted})` }
}
/**
 * 底色濃度：|r| 對應 0～60%（上限 60%：淺色主題的底夠淡、深色主題的底夠深，數字一律用主要文字色都清楚）；
 * 不顯著的只用四成濃度。原本是整格 opacity 0.35（連數字一起變淡，對比不到 2.2），
 * 而且 |r| > 0.6 用白字，在中間色階上對比也不夠。
 */
const cellMix = (i: number, j: number) => Math.round(Math.abs(at(i, j).r ?? 0) * 60 * (significant(i, j) ? 1 : 0.4) * (offFocus(i, j) ? 0.2 : 1))
/** 數字的顏色：顯著的用主要文字色，不顯著的用次要文字色（仍有足夠對比） */
const textColor = (i: number, j: number) => (significant(i, j) && !offFocus(i, j) ? chartTheme.text : chartTheme.textMuted)
const gradient = computed(() => `linear-gradient(to right, ${negColor.value}, ${chartTheme.surfaceMuted}, ${posColor.value})`)

// ---- 文字 ----
const rText = (r: number | null) => (r === null ? '' : r.toFixed(2).replace(/^(-?)0\./, '$1.').replace('-', '−'))
function pText(p: number | null): string {
  if (p === null) return '—'
  return p < 0.001 ? '< 0.001' : p.toFixed(3)
}
function cellLabel(i: number, j: number): string {
  const c = at(i, j)
  const a = ordered.value[i].label
  const b = ordered.value[j].label
  if (i === j) return i18n.value.correlation.self(a)
  if (c.r === null) return i18n.value.correlation.noData(a, b, c.n)
  return i18n.value.correlation.cell(a, b, c.r.toFixed(2), c.n, pText(c.p), significant(i, j))
}

// ---- 互動 ----
/** 鍵盤所在的格子。🔧 記欄位：依相關性排列時，資料更新後順序會變，記第幾格的話會跳到別的一對 */
const activeAt = ref<{ row: string; col: string } | null>(null)
const active = computed({
  get: () => {
    const find = (key?: string) => Math.max(0, ordered.value.findIndex((f) => f.key === key))
    const row = find(activeAt.value?.row)
    const col = find(activeAt.value?.col)
    // 只畫一半時，順序對調後改看對角線另一邊的同一對
    return visibleCell(row, col) ? { row, col } : { row: col, col: row }
  },
  set: (v) => {
    const f = ordered.value
    activeAt.value = f[v.row] && f[v.col] ? { row: f[v.row].key, col: f[v.col].key } : null
  },
})
const hover = ref<{ row: number; col: number } | null>(null)
const detail = computed(() => {
  const h = hover.value ?? active.value
  if (!ordered.value[h.row] || !ordered.value[h.col]) return ''
  return cellLabel(h.row, h.col)
})
const cellEls = new Map<string, HTMLElement>()
function setCellEl(i: number, j: number, el: HTMLElement | null): void {
  if (el) cellEls.set(`${i},${j}`, el)
  else cellEls.delete(`${i},${j}`)
}
function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const k = props.fields.length
  let { row, col } = active.value
  if (e.key === 'ArrowRight') col++
  else if (e.key === 'ArrowLeft') col--
  else if (e.key === 'ArrowDown') row++
  else if (e.key === 'ArrowUp') row--
  else if (e.key === 'Home') col = 0
  else if (e.key === 'End') col = props.triangle === 'lower' ? row : k - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    select(row, col)
    return
  } else if (e.key === 'Escape') {
    // 分層：先關散佈圖，再取消聚焦
    if (pair.value) pairKeys.value = null
    else if (focusKey.value !== null) setFocusField(null)
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  row = Math.max(0, Math.min(k - 1, row))
  col = Math.max(0, Math.min(k - 1, col))
  if (!visibleCell(row, col)) col = row
  active.value = { row, col }
  void nextTick(() => cellEls.get(`${row},${col}`)?.focus())
}

// ---- 散佈圖 ----
/** 打開的一對：記欄位的 key，欄位換了順序、名稱之後還是同一對 */
const pairKeys = ref<{ x: string; y: string } | null>(null)
const pair = computed(() => {
  const x = props.fields.find((f) => f.key === pairKeys.value?.x)
  const y = props.fields.find((f) => f.key === pairKeys.value?.y)
  return x && y ? { x, y } : null
})
const isSelected = (i: number, j: number) => !!pair.value && pair.value.x.key === ordered.value[j].key && pair.value.y.key === ordered.value[i].key
function select(i: number, j: number): void {
  active.value = { row: i, col: j }
  const c = at(i, j)
  emit('cell-click', { x: ordered.value[j].key, y: ordered.value[i].key, r: c.r, n: c.n, p: c.p })
  if (i !== j) pairKeys.value = { x: ordered.value[j].key, y: ordered.value[i].key }
  else setFocusField(ordered.value[i].key === focusKey.value ? null : ordered.value[i].key)
}
/** 點排行的一對：選取對應的格子（下三角時取看得到的那一格） */
function selectPair(q: CorrelationPair): void {
  const a = orderIdx.value.indexOf(q.i)
  const b = orderIdx.value.indexOf(q.j)
  if (visibleCell(a, b)) select(a, b)
  else select(b, a)
}
const isPair = (q: CorrelationPair) => {
  const keys = pair.value ? [pair.value.x.key, pair.value.y.key] : []
  return keys.includes(props.fields[q.i].key) && keys.includes(props.fields[q.j].key)
}
const pairPoints = computed(() => {
  const p = pair.value
  if (!p) return []
  const out: Array<{ x: number; y: number }> = []
  for (const r of props.data) {
    const x = toNum(r[p.x.key])
    const y = toNum(r[p.y.key])
    if (x !== null && y !== null) out.push({ x, y })
  }
  return out
})
// 打開的那一對少了一個欄位
watch(
  () => pairKeys.value !== null && !pair.value,
  (gone) => {
    if (gone) pairKeys.value = null
  },
  { flush: 'post' }
)

defineExpose({
  /** 相關矩陣（依 fields 原本的順序）：[i][j] = { r, n, p } */
  matrix,
  /** 聚焦一個參數（key；null 取消） */
  setFocusField,
  /** 目前排行列出的配對 */
  ranking: () => ranking.value,
})
</script>

<style scoped>
/* 格子之間留 2px：固定的那一欄把縫也蓋住，不然捲過去的顏色會從縫裡露出來 */
.cm-scroller[data-pin-first][data-more-start] tr > :first-child {
  box-shadow: 0 0 0 2px var(--scroll-surface);
}

.cm-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .cm-link:hover {
    text-decoration: underline;
  }
}

.cm-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
