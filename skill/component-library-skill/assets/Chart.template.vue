<!--
  模板：新的圖表從這一份開始。一列一個項目的小圖，真的能用；CI 把它放進正式圖表共用的測試裡一起跑
  （鍵盤、手機、窄畫面、資料定時更新、放進外框、匯出圖片…），所以照著寫這些就都有了。

  1. 複製成 src/components/library/charts/你的名稱Chart.vue，把 XxxChart、xxx- 全部換掉
  2. 要改的是「資料」「版面」兩段和 <svg> 裡面的圖形。「滑過、選取、鍵盤」通常不用動，只要換成「一個項目」是什麼
  3. 「模板：」開頭的註解看完刪掉
  4. 匯出、文字、測試資料、文件頁還要補哪些：SKILL.md 的「新增一個圖表」。拖曳、縮放、捲動、大量資料：references/chart-patterns.md
-->
<template>
  <div
    ref="containerRef"
    class="xxx-chart flex flex-col gap-2 sr-only-parent"
    :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }"
  >
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
    <p v-if="!rows.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.chart.noData }}</p>

    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="xxx-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <!-- 模板：顏色用 chartTheme、chartPalette，寫在 :style。寫成 fill="…" 屬性讀不到主題色，會變成黑色 -->
        <g v-for="tick in ticks" :key="tick.value" aria-hidden="true">
          <line :x1="tick.x" :x2="tick.x" :y1="margin.top" :y2="svgHeight - margin.bottom" :style="{ stroke: chartTheme.grid }" shape-rendering="crispEdges" />
          <text :x="tick.x" :y="margin.top - 6" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tick.label }}</text>
        </g>

        <!-- 模板：key 用名稱，不用第幾個。資料定時更新、重新排序後，提示框與選取才會跟著同一個項目 -->
        <g
          v-for="(bar, i) in bars"
          :key="bar.key"
          class="cursor-pointer"
          :style="{ opacity: selectedKey !== null && !bar.selected && active !== i ? 0.4 : 1 }"
          :data-row="bar.key"
          :data-selected="bar.selected ? '' : undefined"
          @mouseenter="show(i)"
          @click="toggle(i)"
        >
          <!-- 整列都滑得到、點得到，不用剛好對準長條 -->
          <rect x="0" :y="bar.y" :width="svgWidth" :height="rowH" :style="{ fill: bar.selected || active === i ? chartTheme.surfaceMuted : 'transparent' }" />
          <text
            :x="margin.left - 8"
            :y="bar.y + rowH / 2"
            dy="0.35em"
            text-anchor="end"
            font-size="11"
            :font-weight="bar.selected || active === i ? 600 : 400"
            :style="{ fill: chartTheme.text }"
          >{{ bar.name }}</text>
          <rect :x="bar.x" :y="bar.y + rowH * 0.2" :width="bar.width" :height="rowH * 0.6" rx="2" :style="{ fill: chartPalette.primary }" data-bar />
          <text :x="svgWidth - 4" :y="bar.y + rowH / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.textMuted }">{{ bar.text }}</text>
        </g>
      </svg>

      <!-- 模板：掛 v-tip 就會照實際大小擺，不跑出畫面、不擋住指到的地方 -->
      <slot name="tooltip" :tooltip-data="current" :tooltip-visible="!!current">
        <div
          v-if="current && props.enableTooltip"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
          role="tooltip"
          :style="tooltipStyle"
          data-tooltip
          data-export-ignore
        >
          <div class="font-medium text-content-primary">{{ current.label }}</div>
          <div class="tabular-nums text-content-secondary">{{ textOf(current.value) }}</div>
        </div>
      </slot>
    </div>

    <!-- 模板：螢幕閱讀器看的是這張表，圖上的數字都要在裡面 -->
    <ChartHiddenTable>
      <table>
        <caption>{{ props.title || t.title }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th scope="col">{{ t.value }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key">
            <th scope="row">{{ row.label }}</th>
            <td>{{ textOf(row.value) }}</td>
          </tr>
        </tbody>
      </table>
    </ChartHiddenTable>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import * as d3 from 'd3'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useFrameRows } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { usePresent } from './composables/usePresent'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { estimateTextWidth } from './utils/chartText'
import { countTicks, numberText, ticksFormat } from './utils/numberText'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { uniqueKeys } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { nameClipper } from '../shared/textClip'
import { isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * XxxChart — 一句話說明看得出什麼（這一行會出現在元件清單）
 *
 * 什麼資料適合用、跟相近的圖差在哪裡。
 */

export interface XxxChartRow {
  /** 同名的後面會加編號，不會重複 */
  key: string
  label: string
  /** 沒有資料是 null，不當成 0 */
  value: number | null
  /** 傳進來的那一筆 */
  datum: Record<string, unknown>
}

export interface XxxChartProps {
  /** 一列一筆，例如 { label: 'SMT-1', value: 132 } */
  data: Record<string, unknown>[]
  /** 名稱、數值在哪個欄位：資料長什麼樣子由使用端決定，不用先轉換 */
  labelField?: string
  valueField?: string
  /** 選取的項目（可 v-model:selected） */
  selected?: string | null
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** 每列的高度（px）；放在 ChptChartFrame 裡時會配合外框加高或縮一點 */
  rowHeight?: number
  width?: number
  /** 跟著容器的寬度 */
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  enableTooltip?: boolean
  emptyText?: string
}

const props = withDefaults(defineProps<XxxChartProps>(), {
  labelField: 'label',
  valueField: 'value',
  selected: null,
  unit: '',
  valueFormat: null,
  rowHeight: 28,
  width: 640,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:selected', key: string | null): void
  (e: 'row-click', row: XxxChartRow): void
  /** 滑過、鍵盤移到的那一列；離開是 null */
  (e: 'row-hover', row: XxxChartRow | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const i18n = useLocale()
// 模板：文字先跟別的圖借，模板才跑得起來。新圖表在 shared/locale.ts（型別、中文）與 shared/locales/enUS.ts（英文）
// 各加一段 xxx，這裡改成 const t = computed(() => i18n.value.xxx)
const t = computed(() => ({ ...i18n.value.radialBar, ...i18n.value.horizontalBar }))

// === 資料 ===
// 模板：計算超過這幾行就搬到 utils/xxx.ts 寫成純函式，測試不用掛元件
const rows = computed<XxxChartRow[]>(() => {
  const labels = props.data.map((datum) => String(datum[props.labelField] ?? ''))
  const keys = uniqueKeys(labels)
  return props.data.map((datum, i) => {
    const value = datum[props.valueField]
    return { key: keys[i], label: labels[i], value: typeof value === 'number' && Number.isFinite(value) ? value : null, datum }
  })
})
const keys = computed(() => rows.value.map((row) => row.key))
const domain = computed<[number, number]>(() => {
  const low = Math.min(0, d3.min(rows.value, (row) => row.value ?? 0) ?? 0)
  const high = Math.max(0, d3.max(rows.value, (row) => row.value ?? 0) ?? 0)
  return low === high ? [0, 1] : [low, high]
})
/** 模板：數字一律用 numberText、ticksFormat 寫。d3 的 .3s、~g 會把 12,345 寫成 12.3k、把 0.5 寫成 500m */
function textOf(value: number | null): string {
  if (value === null) return '—'
  const text = props.valueFormat ? props.valueFormat(value) : numberText(value, 6, domain.value[1] - domain.value[0])
  return props.unit ? `${text} ${props.unit}` : text
}

// === 版面 ===
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (size) => emit('chart-resize', size))
const svgWidth = computed(() => Math.max(MIN_CHART_WIDTH, effectiveWidth.value))
const labelWidth = computed(() => Math.min(svgWidth.value * 0.3, (d3.max(rows.value, (row) => estimateTextWidth(row.label, 11)) ?? 0) + 6))
const margin = computed(() => ({
  top: 22,
  right: (d3.max(rows.value, (row) => estimateTextWidth(textOf(row.value), 11)) ?? 0) + 16,
  bottom: 6,
  left: labelWidth.value + 14,
}))
const rowH = useFrameRows(props, {
  rowHeight: () => Math.max(18, props.rowHeight),
  rows: () => rows.value.length,
  extra: () => margin.value.top + margin.value.bottom,
})
const svgHeight = computed(() => margin.value.top + rows.value.length * rowH.value + margin.value.bottom)
const plotWidth = computed(() => Math.max(10, svgWidth.value - margin.value.left - margin.value.right))
const x = computed(() => d3.scaleLinear(domain.value, [margin.value.left, margin.value.left + plotWidth.value]))
const ticks = computed(() => {
  const count = Math.max(2, Math.min(8, Math.floor(plotWidth.value / 70)))
  const values = countTicks(x.value.ticks(count), () => rows.value.every((row) => Number.isInteger(row.value ?? 0)))
  const text = ticksFormat(values, props.valueFormat)
  return values.map((value) => ({ value, x: Math.round(x.value(value)) + 0.5, label: text(value) }))
})
// ✅ 滑過哪一列不放進來算：滑鼠每動一下，不用整張圖重算一次
const bars = computed(() => {
  const short = nameClipper(rows.value.map((row) => row.label), labelWidth.value, { size: 11 })
  const zero = x.value(0)
  return rows.value.map((row, i) => {
    const end = x.value(row.value ?? 0)
    return {
      key: row.key,
      name: short(row.label),
      text: textOf(row.value),
      y: margin.value.top + i * rowH.value,
      x: Math.min(zero, end),
      end,
      width: Math.abs(end - zero),
      selected: row.key === selectedKey.value,
    }
  })
})

// === 滑過、選取、鍵盤 ===
// 模板：沒寫 v-model:selected 時元件自己記著；資料換了一批、選取的不在裡面，就當作沒有選
const selectedKey = usePresent(useOwnValue<string | null>(() => props.selected, (key) => emit('update:selected', key), 'selected'), () => keys.value)
/** 滑過、鍵盤停著、手指點開的那一列；資料更新後還是同一個項目，不在了就收起來 */
const active = useItemCursor(() => keys.value, () => emit('row-hover', null))
const current = computed(() => (active.value === null ? null : (rows.value[active.value] ?? null)))
/** 螢幕閱讀器唸的 */
const liveText = ref('')
const ariaLabel = computed(() => `${i18n.value.chart.titled(props.title || t.value.title, i18n.value.chart.items(rows.value.length))}${t.value.keyHint}`)

const vTip = useTooltipFit()
const tooltipStyle = computed(() => {
  const bar = active.value === null ? undefined : bars.value[active.value]
  return bar && tooltipPlacement(bar.end, bar.y + rowH.value / 2, svgWidth.value, svgHeight.value)
})
// 模板：手機上點一下看、點圖以外的地方收起來。marks 是會開提示框的元素
useTouchHover(containerRef, { clear: clearHover, marks: '[data-row]' })

function show(i: number): void {
  const row = rows.value[i]
  if (!row || active.value === i) return
  active.value = i
  liveText.value = t.value.rowText(row.label, textOf(row.value))
  emit('row-hover', row)
}
function clearHover(): void {
  if (active.value === null) return
  active.value = null
  emit('row-hover', null)
}
function toggle(i: number): void {
  const row = rows.value[i]
  const off = selectedKey.value === row.key
  selectedKey.value = off ? null : row.key
  liveText.value = `${row.label}${t.value.separator}${off ? t.value.unselected : t.value.isSelected}`
  emit('row-click', row)
}
function onKeydown(event: KeyboardEvent): void {
  // 模板：Ctrl+C、Alt+← 是瀏覽器的，不攔
  if (isShortcut(event)) return
  const last = rows.value.length - 1
  const at = active.value
  const to = { ArrowUp: (at ?? 1) - 1, ArrowDown: (at ?? -1) + 1, Home: 0, End: last }[event.key]
  if (to !== undefined) show(Math.min(last, Math.max(0, to)))
  else if ((event.key === 'Enter' || event.key === ' ') && at !== null) toggle(at)
  // 模板：有東西可以收才用掉 Esc，不然放在對話框裡時關不掉對話框
  else if (event.key === 'Escape' && at !== null) clearHover()
  else return
  event.preventDefault()
}
</script>

<style scoped>
.xxx-svg {
  overflow: visible;
  outline: none;
}

.xxx-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
