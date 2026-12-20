<template>
  <div ref="containerRef" class="waffle-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!result.total" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="flex gap-4" :class="stacked ? 'flex-col' : 'flex-row flex-wrap items-start'">
      <div class="relative shrink-0">
        <svg
          :width="gridW"
          :height="gridH"
          class="block"
          role="img"
          :aria-label="ariaLabel"
          data-plot
          @mouseleave="clearHover"
        >
          <rect
            v-for="c in cellViews"
            :key="c.k"
            :x="c.x"
            :y="c.y"
            :width="cell"
            :height="cell"
            :rx="props.cellRadius"
            :style="{ fill: c.fill, stroke: c.stroke }"
            :stroke-width="c.stroke === 'none' ? 0 : 1"
            :opacity="highlight !== null && c.owner !== highlight ? 0.22 : 1"
            :class="c.owner >= 0 ? 'cursor-pointer' : ''"
            :data-cell="c.k"
            :data-owner="c.owner"
            aria-hidden="true"
            @mouseenter="onCellEnter(c.owner, c.x + cell / 2, c.y + cell / 2)"
            @click="c.owner >= 0 && emitItem(c.owner)"
          />
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div
            v-if="tooltipVisible && tooltipData && props.enableTooltip"
            class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div class="font-medium text-content-primary">{{ itemLabel(tooltipData) }}</div>
            <div class="tabular-nums text-content-primary">{{ valueText(tooltipData) }}<span class="ml-1.5 text-content-secondary">{{ pct(tooltipData.share) }}</span></div>
            <div class="text-content-tertiary">{{ t.cells(tooltipData.cells, cellCount) }}</div>
          </div>
        </slot>
      </div>

      <div class="flex min-w-0 flex-col gap-2">
        <div v-if="headlineItem" class="flex items-baseline gap-2" data-headline>
          <span class="text-3xl font-semibold tabular-nums text-content-primary">{{ pct(headlineItem.share) }}</span>
          <span class="text-sm text-content-secondary">{{ itemLabel(headlineItem) }}</span>
        </div>
        <ul class="flex flex-col gap-0.5 text-xs" :aria-label="t.legend" data-legend>
          <li v-for="(it, i) in result.items" :key="`${it.index}-${it.label}`">
            <button
              type="button"
              class="flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus"
              :class="highlight === i ? 'bg-surface-secondary' : ''"
              :data-legend-item="i"
              @mouseenter="setHighlight(i)"
              @mouseleave="setHighlight(null)"
              @focus="setHighlight(i)"
              @blur="setHighlight(null)"
              @click="emitItem(i)"
            >
              <span class="inline-block size-3 shrink-0 rounded-sm" :style="{ background: colorOf(i), boxShadow: it.remainder ? `inset 0 0 0 1px ${chartTheme.border}` : undefined }" aria-hidden="true"></span>
              <span class="min-w-0 flex-1 truncate text-content-primary">{{ itemLabel(it) }}</span>
              <span class="tabular-nums text-content-secondary">{{ valueText(it) }}</span>
              <span class="w-12 text-right font-medium tabular-nums text-content-primary">{{ pct(it.share) }}</span>
            </button>
          </li>
        </ul>
        <p v-if="result.overflow" class="text-xs" :style="{ color: chartTheme.warning }" data-overflow>
          <span aria-hidden="true">⚠ </span>{{ t.overflow(fmt(result.total)) }}
        </p>
      </div>
    </div>

    <div class="sr-only">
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
          <tr v-for="it in result.items" :key="`${it.index}-${it.label}`">
            <th scope="row">{{ itemLabel(it) }}</th>
            <td>{{ valueText(it) }}</td>
            <td>{{ pct(it.share) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { waffleCellOwners, waffleCellPosition, waffleItems, type WaffleDatum, type WaffleDirection, type WaffleItem } from './utils/waffle'
import { useLocale } from '../shared/config'

/**
 * WaffleChart —— 格子圖
 *
 * 一張 10 × 10 的格子 = 100%，每一類佔幾格就塗幾格。比圓餅圖容易數、小比例也看得清楚
 * （100 件裡 3 件報廢就是 3 格）。給 total 時代表目標：沒塗滿的格子是還沒達成的部分（例如當日產量 vs 目標）。
 *
 * - 格數用最大餘數法分配，總和剛好等於格數；有值但不到半格的類別至少給 1 格
 * - 圖例是按鈕：滑過或鍵盤 Tab 到一類時，格子裡只亮那一類、念出數值與比例；點擊（或 Enter）發 item-click
 * - 滑過格子顯示 tooltip；附隱藏的資料表給螢幕閱讀器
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
})

const emit = defineEmits<{
  (e: 'item-click', item: WaffleItem): void
  (e: 'item-hover', item: WaffleItem | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

// === 資料 ===
const rowsN = computed(() => Math.max(1, Math.floor(props.rows)))
const colsN = computed(() => Math.max(1, Math.floor(props.cols)))
const cellCount = computed(() => rowsN.value * colsN.value)
const result = computed(() => waffleItems(props.data, { total: props.total, cells: cellCount.value, remainderLabel: props.remainderLabel }))
const owners = computed(() => waffleCellOwners(result.value.items, cellCount.value))
const headlineItem = computed(() => (props.showHeadline ? result.value.items.find((it) => !it.remainder) ?? null : null))

// === 版面 ===
const side = computed(() => Math.max(60, Math.min(props.size, effectiveWidth.value)))
/** 格子邊長：寬、高都要放得下 */
const cell = computed(() => {
  const g = props.cellGap
  const byW = (side.value - g * (colsN.value - 1)) / colsN.value
  const byH = (side.value - g * (rowsN.value - 1)) / rowsN.value
  return Math.max(2, Math.min(byW, byH))
})
const gridW = computed(() => colsN.value * cell.value + (colsN.value - 1) * props.cellGap)
const gridH = computed(() => rowsN.value * cell.value + (rowsN.value - 1) * props.cellGap)
/** 容器放不下格子 + 圖例時改成上下排 */
const stacked = computed(() => props.legendBelow || effectiveWidth.value < gridW.value + 200)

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
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const pct = (share: number) => d3.format('.1~%')(share)
const itemLabel = (it: WaffleItem) => (it.remainder ? it.label || t.value.remainder : it.label)
const valueText = (it: WaffleItem) => (props.unit ? `${fmt(it.value)} ${props.unit}` : fmt(it.value))
const itemText = (it: WaffleItem) => t.value.itemText(itemLabel(it), valueText(it), pct(it.share))
const ariaLabel = computed(() => t.value.summary(props.title || t.value.title, result.value.items.map(itemText).join(t.value.separator)))

// === 互動 ===
const highlight = ref<number | null>(null)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
const tooltipData = computed<WaffleItem | null>(() => (tooltipVisible.value && highlight.value !== null ? result.value.items[highlight.value] ?? null : null))
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, gridW.value, gridH.value, 160, 70))

function setHighlight(i: number | null, withTooltip = false): void {
  const changed = i !== highlight.value
  highlight.value = i
  tooltipVisible.value = withTooltip && i !== null
  if (!changed) return
  const it = i === null ? null : result.value.items[i] ?? null
  if (it) liveText.value = itemText(it)
  emit('item-hover', it)
}
function onCellEnter(owner: number, x: number, y: number): void {
  if (owner < 0) {
    clearHover()
    return
  }
  tipPos.value = { x, y }
  setHighlight(owner, true)
}
function clearHover(): void {
  setHighlight(null)
}
function emitItem(i: number): void {
  const it = result.value.items[i]
  if (it) emit('item-click', it)
}
// 🔧 資料變少時索引可能超出
watch(result, (r) => {
  if (highlight.value !== null && !r.items[highlight.value]) setHighlight(null)
})

defineExpose({
  /** 各類的格數與比例（含剩餘） */
  items: () => result.value.items,
  /** 計算比例用的總數 */
  total: () => result.value.total,
})
</script>
