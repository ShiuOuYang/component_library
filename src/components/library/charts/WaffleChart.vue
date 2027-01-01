<template>
  <div ref="containerRef" class="waffle-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!result.total" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="flex gap-4" :class="stacked ? 'flex-col' : 'flex-row flex-wrap items-start'">
      <div class="relative shrink-0">
        <svg
          :width="gridW"
          :height="gridH"
          class="wf-plot block"
          role="img"
          :aria-label="ariaLabel"
          :aria-description="t.keyHint"
          tabindex="0"
          data-plot
          @mouseleave="clearHover"
          @blur="clearHover"
          @keydown="onKeydown"
        >
          <rect
            v-for="c in cellViews"
            :key="`${c.k}|${keys[c.owner]}`"
            :x="c.x"
            :y="c.y"
            :width="cell"
            :height="cell"
            :rx="props.cellRadius"
            :style="{ fill: c.fill, stroke: c.stroke }"
            :stroke-width="c.stroke === 'none' ? 0 : 1"
            :opacity="cellOpacity(c.owner)"
            :class="c.owner >= 0 ? 'cursor-pointer' : ''"
            :data-cell="c.k"
            :data-owner="c.owner"
            aria-hidden="true"
            @mouseenter="onCellEnter(c.owner, c.k)"
            @click="c.owner >= 0 && onItemClick(c.owner)"
          />
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div
            v-if="tooltipVisible && tooltipData && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div class="font-medium text-content-primary">{{ itemLabel(tooltipData) }}</div>
            <div class="tabular-nums text-content-primary">{{ valueText(tooltipData) }}<span class="ml-1.5 text-content-secondary">{{ pct(tooltipData.share) }}</span></div>
            <div class="text-content-tertiary">{{ t.cells(tooltipData.cells, cellCount) }}</div>
            <div v-if="tooltipRank" class="text-content-tertiary" data-tooltip-rank>{{ tooltipRank }}</div>
          </div>
        </slot>
      </div>

      <div class="flex min-w-0 flex-col gap-2">
        <div v-if="headlineItem" class="flex items-baseline gap-2" data-headline>
          <span class="text-3xl font-semibold tabular-nums text-content-primary">{{ pct(headlineItem.share) }}</span>
          <span class="text-sm text-content-secondary">{{ itemLabel(headlineItem) }}</span>
        </div>
        <ul class="flex flex-col gap-0.5 text-xs" :aria-label="t.legend" data-legend>
          <li v-for="(it, i) in result.items" :key="keys[i]">
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus touch-target"
              :class="[highlight === i ? 'bg-surface-secondary' : '', isSel(i) ? 'bg-accent-subtle' : '']"
              :aria-pressed="props.selectable && !it.remainder ? isSel(i) : undefined"
              :data-selected="isSel(i) || undefined"
              :data-legend-item="i"
              @mouseenter="setHighlight(i)"
              @mouseleave="setHighlight(null)"
              @focus="setHighlight(i)"
              @blur="setHighlight(null)"
              @click="onItemClick(i)"
            >
              <span class="inline-block size-3 shrink-0 rounded-sm" :style="{ background: colorOf(i), boxShadow: it.remainder ? `inset 0 0 0 1px ${chartTheme.border}` : undefined }" aria-hidden="true"></span>
              <span class="min-w-0 flex-1 truncate text-content-primary" :title="itemLabel(it)">{{ itemLabel(it) }}</span>
              <span class="tabular-nums text-content-secondary">{{ valueText(it) }}</span>
              <span class="w-12 text-right font-medium tabular-nums text-content-primary">{{ pct(it.share) }}</span>
            </button>
          </li>
        </ul>
        <div v-if="selectionSummary" class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-md bg-surface-secondary text-content-primary px-2 py-1 text-xs pointer-coarse:gap-y-2" data-selection-summary>
          <span class="font-medium tabular-nums text-content-primary" data-selection-total>{{ t.selectedTotal(selectionSummary.items.length, valueOf(selectionSummary.value), pct(selectionSummary.share)) }}</span>
          <span class="text-content-tertiary">{{ t.cells(selectionSummary.cells, cellCount) }}</span>
          <button type="button" class="wf-link ml-auto touch-target" data-export-ignore data-clear-selection @click="clearSelection">{{ t.clear }}</button>
        </div>
        <p v-if="result.overflow" class="text-xs" :style="{ color: chartTheme.warning }" data-overflow>
          <span aria-hidden="true">⚠ </span>{{ t.overflow(fmt(result.total)) }}
        </p>
      </div>
    </div>

    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th scope="col">{{ t.value }}</th>
            <th scope="col">{{ t.share }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(it, i) in result.items" :key="keys[i]">
            <th scope="row">{{ itemLabel(it) }}</th>
            <td>{{ valueText(it) }}</td>
            <td>{{ pct(it.share) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { uniqueKeys } from './utils/trackItems'
import { waffleCellOwners, waffleCellPosition, waffleItems, type WaffleDatum, type WaffleDirection, type WaffleItem } from './utils/waffle'
import { numberText } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * WaffleChart —— 格子圖
 *
 * 一張 10 × 10 的格子 = 100%，每一類佔幾格就塗幾格。比圓餅圖容易數、小比例也看得清楚
 * （100 件裡 3 件報廢就是 3 格）。給 total 時代表目標：沒塗滿的格子是還沒達成的部分（例如當日產量 vs 目標）。
 *
 * - 格數用最大餘數法分配，總和剛好等於格數；有值但不到半格的類別至少給 1 格
 * - 圖例是按鈕：滑過或鍵盤 Tab 到一類時，格子裡只亮那一類、念出數值與比例；點擊（或 Enter）發 item-click
 * - 滑過格子顯示 tooltip；附隱藏的資料表給螢幕閱讀器
 * - 點格子或圖例選取類別（可複選，v-model:selected），顯示選取類別的合計與比例（例如報廢 + 重工共佔多少）
 * - 格子區可 Tab 聚焦：← → 逐類、Home / End、Enter 選取、Esc 依序清除
 */

export interface WaffleChartProps {
  data: WaffleDatum[]
  /** 目標總數；大於資料加總時，多出來的格子是「剩餘」 */
  total?: number | null
  /** 剩餘那一類的名稱 */
  remainderLabel?: string
  rows?: number
  cols?: number
  /** 填格順序：row 由左到右逐列、column 由上到下逐欄 */
  direction?: WaffleDirection
  /** 格子區的邊長上限（px）；autoResize 時不超過容器寬度 */
  size?: number
  cellGap?: number
  cellRadius?: number
  /** 圖例上方顯示第一類的比例（大字），適合「達成率」 */
  showHeadline?: boolean
  /** 圖例放在格子下方（窄版面）；預設放在右側、放不下時自動換行 */
  legendBelow?: boolean
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  unit?: string
  valueFormat?: ((value: number) => string) | null
  enableTooltip?: boolean
  emptyText?: string
  /** 選取的類別名稱（可複選；v-model:selected）；剩餘那一類不能選 */
  selected?: string[] | null
  /** 點格子或圖例時切換選取；關閉後只發 item-click */
  selectable?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.waffle)

const props = withDefaults(defineProps<WaffleChartProps>(), {
  total: null,
  remainderLabel: '',
  rows: 10,
  cols: 10,
  direction: 'row',
  size: 220,
  cellGap: 3,
  cellRadius: 2,
  showHeadline: false,
  legendBelow: false,
  width: 480,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  enableTooltip: true,
  emptyText: undefined,
  selected: null,
  selectable: true,
})

const emit = defineEmits<{
  (e: 'item-click', item: WaffleItem): void
  (e: 'item-hover', item: WaffleItem | null): void
  (e: 'update:selected', labels: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-cell]' })

// === 資料 ===
const rowsN = computed(() => Math.max(1, Math.floor(props.rows)))
const colsN = computed(() => Math.max(1, Math.floor(props.cols)))
const cellCount = computed(() => rowsN.value * colsN.value)
const result = computed(() => waffleItems(props.data, { total: props.total, cells: cellCount.value, remainderLabel: props.remainderLabel }))
const owners = computed(() => waffleCellOwners(result.value.items, cellCount.value))
const headlineItem = computed(() => (props.showHeadline ? result.value.items.find((it) => !it.remainder) ?? null : null))

// === 版面 ===
const LEGEND_W = 200
/** 格子邊長：寬、高都要放得下 */
function cellFor(side: number): number {
  const g = props.cellGap
  const byW = (side - g * (colsN.value - 1)) / colsN.value
  const byH = (side - g * (rowsN.value - 1)) / rowsN.value
  return Math.max(2, Math.min(byW, byH))
}
const spanOf = (count: number, size: number) => count * size + (count - 1) * props.cellGap
/**
 * 容器放不下格子 + 圖例時改成上下排
 * @description 照 size 決定，不看配合外框後的大小：圖例移到下面會讓格子變小，變小又放得下，會在兩種排法之間跳來跳去
 */
const stacked = computed(
  () => props.legendBelow || effectiveWidth.value < spanOf(colsN.value, cellFor(Math.max(60, Math.min(props.size, effectiveWidth.value)))) + LEGEND_W,
)
/** 圖可以用的高度：在 ChptChartFrame 裡配合外框（放大檢視時跟著變大），其他地方就是 size */
const room = useFrameHeight(props, { prop: 'size', drawn: (): number => gridH.value })
const cell = computed(() => cellFor(Math.max(60, Math.min(room.value, effectiveWidth.value - (stacked.value ? 0 : LEGEND_W)))))
const gridW = computed(() => spanOf(colsN.value, cell.value))
const gridH = computed(() => spanOf(rowsN.value, cell.value))

const colorOf = (i: number) => {
  const it = result.value.items[i]
  if (!it) return 'transparent'
  if (it.color) return it.color
  return it.remainder ? chartTheme.surfaceMuted : chartPalette.categorical[i % chartPalette.categorical.length]
}
const cellViews = computed(() =>
  owners.value.map((owner, k) => {
    const { row, col } = waffleCellPosition(k, rowsN.value, colsN.value, props.direction)
    const it = owner >= 0 ? result.value.items[owner] : undefined
    return {
      k,
      owner,
      x: col * (cell.value + props.cellGap),
      y: row * (cell.value + props.cellGap),
      fill: owner >= 0 ? colorOf(owner) : 'transparent',
      // 剩餘與空格畫外框，深淺主題都看得到
      stroke: !it || it.remainder ? chartTheme.border : 'none',
    }
  }),
)

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const pct = (share: number) => d3.format('.1~%')(share)
const itemLabel = (it: WaffleItem) => (it.remainder ? it.label || t.value.remainder : it.label)
const valueOf = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const valueText = (it: WaffleItem) => valueOf(it.value)
const itemText = (it: WaffleItem) => t.value.itemText(itemLabel(it), valueText(it), pct(it.share))
const ariaLabel = computed(() => t.value.summary(props.title || t.value.title, result.value.items.map(itemText).join(t.value.separator)))

// === 互動 ===
/** 每一類的 key；剩餘的沒有名稱 */
const keys = computed(() => uniqueKeys(result.value.items.map((it) => (it.remainder ? null : it.label))))
const highlight = useItemCursor(() => keys.value, () => {
  tooltipVisible.value = false
  emit('item-hover', null)
})
const tooltipVisible = ref(false)
/** 指到的那一格 */
const tipCell = ref<number | null>(null)
/** 提示框放在指到的那一格；鍵盤移動時（或資料更新後那一格換成別類）放在這一類的第一格 */
const tipPos = computed(() => {
  const at = tipCell.value !== null && owners.value[tipCell.value] === highlight.value ? tipCell.value : owners.value.indexOf(highlight.value ?? -1)
  if (at < 0) return { x: gridW.value / 2, y: gridH.value / 2 }
  const { row, col } = waffleCellPosition(at, rowsN.value, colsN.value, props.direction)
  return { x: col * (cell.value + props.cellGap) + cell.value / 2, y: row * (cell.value + props.cellGap) + cell.value / 2 }
})
const liveText = ref('')
const tooltipData = computed<WaffleItem | null>(() => (tooltipVisible.value && highlight.value !== null ? result.value.items[highlight.value] ?? null : null))
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, gridW.value, gridH.value))

function setHighlight(i: number | null, withTooltip = false): void {
  const changed = i !== highlight.value
  highlight.value = i
  tooltipVisible.value = withTooltip && i !== null
  if (!changed) return
  const it = i === null ? null : result.value.items[i] ?? null
  if (it) liveText.value = itemText(it)
  emit('item-hover', it)
}
function onCellEnter(owner: number, k: number): void {
  if (owner < 0) {
    clearHover()
    return
  }
  tipCell.value = k
  setHighlight(owner, true)
}
function clearHover(): void {
  setHighlight(null)
}
function emitItem(i: number): void {
  const it = result.value.items[i]
  if (it) emit('item-click', it)
}

// === 選取（可複選） ===
/** 選取的類別；這批資料裡沒有的不算，但記著 */
const sel = usePresent(ref<string[]>([...(props.selected ?? [])]), () => result.value.items.flatMap((it) => (it.remainder ? [] : [it.label])))
watch(
  () => props.selected,
  (v) => {
    sel.value = [...(v ?? [])]
  },
)
const selSet = computed(() => new Set(sel.value))
function isSel(i: number): boolean {
  const it = result.value.items[i]
  return !!it && !it.remainder && selSet.value.has(it.label)
}
/** 選取類別的合計 */
const selectionSummary = computed(() => {
  const its = result.value.items.filter((it) => !it.remainder && selSet.value.has(it.label))
  if (!its.length) return null
  return {
    items: its,
    value: its.reduce((a, it) => a + it.value, 0),
    share: its.reduce((a, it) => a + it.share, 0),
    cells: its.reduce((a, it) => a + it.cells, 0),
  }
})
function setSelected(labels: string[]): void {
  const next = [...new Set(labels)]
  sel.value = next
  emit('update:selected', next)
  const sum = selectionSummary.value
  liveText.value = sum ? t.value.selectedTotal(sum.items.length, valueOf(sum.value), pct(sum.share)) : t.value.cleared
}
function toggleSelect(i: number): void {
  const it = result.value.items[i]
  if (!it || it.remainder || !props.selectable) return
  setSelected(selSet.value.has(it.label) ? sel.value.filter((l) => l !== it.label) : [...sel.value, it.label])
}
function clearSelection(): void {
  if (!sel.value.length) return
  setSelected([])
}
function onItemClick(i: number): void {
  emitItem(i)
  toggleSelect(i)
}
/** 滑過時只亮那一類；有選取時其他類淡化 */
function cellOpacity(owner: number): number {
  if (highlight.value !== null) return owner === highlight.value ? 1 : 0.22
  if (selectionSummary.value) return isSel(owner) ? 1 : 0.3
  return 1
}

/** 提示框：比例排第幾（剩餘不排） */
const tooltipRank = computed(() => {
  const it = tooltipData.value
  if (!it || it.remainder) return ''
  const ranked = result.value.items.filter((x) => !x.remainder).sort((a, b) => b.value - a.value)
  if (ranked.length < 2) return ''
  return t.value.rank(ranked.indexOf(it) + 1, ranked.length)
})

// === 鍵盤 ===
function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  const n = result.value.items.length
  if (!n) return
  const cur = highlight.value
  let next: number | null = null
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = cur === null ? 0 : Math.min(n - 1, cur + 1)
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = cur === null ? 0 : Math.max(0, cur - 1)
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    if (cur === null) return
    e.preventDefault()
    onItemClick(cur)
    return
  } else if (e.key === 'Escape') {
    if (cur !== null) clearHover()
    else if (sel.value.length) clearSelection()
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  tipCell.value = null
  setHighlight(next, true)
}

defineExpose({
  /** 選取類別（名稱陣列；空陣列清除） */
  select: (labels: string[]) => setSelected(labels),
  /** 選取類別的合計（沒有選取時為 null） */
  selection: () => selectionSummary.value,
  /** 各類的格數與比例（含剩餘） */
  items: () => result.value.items,
  /** 計算比例用的總數 */
  total: () => result.value.total,
})
</script>

<style scoped>
.wf-plot:focus {
  outline: none;
}

.wf-plot:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 3px;
  border-radius: 2px;
}

.wf-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .wf-link:hover {
    text-decoration: underline;
  }
}

.wf-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
