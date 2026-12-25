<template>
  <div ref="containerRef" class="polar-area-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <div class="relative self-center">
        <svg
          :width="svgW"
          :height="svgH"
          class="pa-svg block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <g :transform="`translate(${svgW / 2},${svgH / 2})`">
            <!-- 刻度圈 -->
            <g v-if="props.showGrid" aria-hidden="true">
              <circle v-for="tk in ticks" :key="`g${tk}`" :r="rOf(tk)" fill="none" :style="{ stroke: chartTheme.grid }" data-grid />
              <line
                v-for="(_, i) in sectors"
                :key="`sp${i}`"
                :x1="0"
                :y1="0"
                :x2="pt(angles(i).a0, outer).x"
                :y2="pt(angles(i).a0, outer).y"
                :style="{ stroke: chartTheme.grid }"
              />
            </g>

            <!-- 扇形（依組往外堆疊） -->
            <g aria-hidden="true">
              <g
                v-for="(s, i) in sectors"
                :key="s.label"
                :opacity="sectorOpacity(i)"
                class="transition-opacity"
                :data-sector="i"
                :data-in-range="rangeSet.has(i) ? '' : undefined"
              >
                <path
                  v-for="p in s.parts"
                  :key="p.group"
                  :d="arcPath(i, rOf(p.start), rOf(p.end))"
                  :style="{ fill: colorOfGroup(p.group), stroke: chartTheme.surface }"
                  stroke-width="1"
                  :data-part="`${i}|${p.group}`"
                />
              </g>
            </g>

            <!-- 選取的連續區段：外緣一段弧 -->
            <path v-if="rangeBand" :d="rangeBand" :style="{ fill: chartTheme.accent }" aria-hidden="true" data-range-band />
            <!-- 平均線 -->
            <g v-if="props.showAverage && average > 0" aria-hidden="true" data-average>
              <circle :r="rOf(average)" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.25" stroke-dasharray="4 3" />
              <text :x="averageLeft ? -4 : 4" :y="averageY" :text-anchor="averageLeft ? 'end' : 'start'" class="pa-ring-label text-[10px]" :style="{ fill: chartTheme.text }">{{ t.average }} {{ averageText }}</text>
            </g>

            <!-- 刻度數字（正上方） -->
            <g v-if="props.showGrid" aria-hidden="true">
              <text v-for="tk in ticks" :key="`t${tk}`" :x="3" :y="-rOf(tk) + 11" class="pa-ring-label text-[10px] tabular-nums" :style="{ fill: chartTheme.textMuted }">{{ tickText(tk) }}</text>
            </g>

            <!-- 外圈標籤 -->
            <g aria-hidden="true">
              <text
                v-for="lb in labels"
                :key="names[lb.i]"
                :x="lb.x"
                :y="lb.y"
                text-anchor="middle"
                dominant-baseline="central"
                class="text-[11px]"
                :style="{ fill: active === lb.i ? chartTheme.text : chartTheme.textMuted, fontWeight: active === lb.i ? 600 : 400 }"
                :data-label="lb.i"
              ><title v-if="lb.full">{{ lb.full }}</title>{{ lb.text }}</text>
            </g>

            <!-- 滑鼠目標：整個楔形（數值小的扇形也指得到） -->
            <g aria-hidden="true" data-hits>
              <path
                v-for="(s, i) in sectors"
                :key="s.label"
                :d="arcPath(i, inner, outer + 6)"
                fill="transparent"
                class="cursor-pointer"
                :data-hit="i"
                @mouseenter="onPointer(i, $event)"
                @mousemove="onPointer(i, $event)"
                @click="onHitClick(i, $event)"
              />
            </g>
          </g>
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div
            v-if="tooltipVisible && tooltipData && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 min-w-32 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div class="font-medium text-content-primary">{{ tooltipData.label }}</div>
            <div class="tabular-nums text-content-primary">
              {{ valueText(tooltipData.total) }}<span class="ml-1.5 text-content-secondary">{{ t.ofAll(pct(tooltipData.share)) }}</span>
            </div>
            <template v-if="grouped">
              <div v-for="p in tooltipData.parts" :key="p.group" class="flex items-center gap-1.5 tabular-nums" data-tooltip-row>
                <span class="inline-block size-2 rounded-sm" :style="{ background: colorOfGroup(p.group) }" aria-hidden="true"></span>
                <span class="text-content-secondary">{{ p.group }}</span>
                <span class="ml-auto pl-3 text-content-primary">{{ fmt(p.value) }}</span>
              </div>
            </template>
          </div>
        </slot>
      </div>
      <p class="sr-only" aria-live="polite">{{ liveText }}</p>

      <div v-if="props.selectable" class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-content-secondary pointer-coarse:gap-y-2" data-range-panel>
        <template v-if="rangeSummary">
          <span class="font-medium text-content-primary" data-range-label>{{ t.rangeLabel(rangeSummary.from, rangeSummary.to, rangeSummary.count) }}</span>
          <span class="tabular-nums" data-range-stats>{{ rangeStatsText }}</span>
          <button type="button" class="pa-link touch-target" data-export-ignore data-clear-range @click="setRange(null)">{{ t.clearRange }}</button>
        </template>
        <span v-else class="text-content-tertiary" data-export-ignore data-range-hint>{{ t.rangeHint }}</span>
      </div>

      <div v-if="grouped" class="flex flex-wrap justify-center gap-1 text-xs text-content-secondary pointer-coarse:gap-y-2" role="group" :aria-label="i18n.chart.legendToggle" data-legend>
        <button
          v-for="(g, gi) in allGroups"
          :key="g"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus touch-target"
          :class="isHidden(g) ? 'line-through opacity-60' : ''"
          :aria-pressed="!isHidden(g)"
          :title="isHidden(g) ? i18n.chart.show(g) : i18n.chart.hide(g)"
          :data-legend-item="gi"
          @click="toggleGroup(g)"
        >
          <span class="inline-block size-2.5 rounded-sm" :style="{ background: isHidden(g) ? 'transparent' : colorOfGroup(g), boxShadow: `inset 0 0 0 1.5px ${colorOfGroup(g)}` }" aria-hidden="true"></span>{{ g }}
        </button>
      </div>

      <ChartHiddenTable>
        <table>
          <caption>{{ props.title || t.title }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t.sector }}</th>
              <th v-for="g in visibleGroups" :key="g" scope="col">{{ g }}</th>
              <th scope="col">{{ t.total }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in sectors" :key="s.label">
              <th scope="row">{{ s.label }}</th>
              <td v-for="g in visibleGroups" :key="g">{{ fmt(s.parts.find((p) => p.group === g)?.value ?? 0) }}</td>
              <td>{{ valueText(s.total) }}</td>
            </tr>
          </tbody>
        </table>
      </ChartHiddenTable>
    </template>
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
import { useItemMoves } from './composables/useFollowItem'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { ringLabels, ringSide } from './utils/ringLabels'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { moveSpan } from './utils/trackItems'
import {
  polarAngles,
  polarAreaSectors,
  polarLabelStep,
  polarRadius,
  polarRangeIndices,
  polarTicks,
  summarizePolarRange,
  type PolarAreaDatum,
  type PolarAreaPart,
  type PolarAreaRange,
  type PolarAreaScale,
} from './utils/polarArea'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'

/**
 * PolarAreaChart —— 玫瑰圖（極座標面積圖）
 *
 * 每個區段的角度一樣大，數值決定往外伸多遠。適合有循環的類別：一天 24 小時、一週 7 天、一年 12 個月 ——
 * 哪個時段特別多一眼看出來，而且頭尾相接（23 時旁邊就是 0 時）。
 *
 * - 半徑預設用平方根刻度：面積與數值成正比，大的區段不會被誇大（scale="linear" 可改線性）
 * - 資料有 group 時同一區段依組往外堆疊；圖例是切換按鈕（v-model:hidden-groups），至少留一組
 * - 滑過區段顯示 tooltip；鍵盤 Tab 進圖後可用方向鍵逐段查看，Enter 發 sector-click
 * - show-average 畫一圈虛線：各區段合計的平均，看出哪些時段高於平常
 * - selectable：點一段選取，Shift + 點（或 Shift + 方向鍵）選取連續區間，可以跨過頭尾（22 時 → 5 時）；
 *   圖下方顯示這段的合計、佔比與平均（v-model:range）
 */

export interface PolarAreaSectorEvent {
  label: string
  index: number
  /** 顯示中各組的合計 */
  total: number
  /** 佔全部區段合計的比例（0～1） */
  share: number
  parts: PolarAreaPart[]
}

export interface PolarAreaChartProps {
  data: PolarAreaDatum[]
  /** 區段順序（例如 0～23 時）；資料沒有的區段也會畫出空白 */
  order?: string[]
  /** 組別順序（由內往外堆疊） */
  groupOrder?: string[]
  /** 組別顏色（依名稱）；沒給的用預設色盤 */
  colors?: Record<string, string>
  /** 隱藏的組（v-model:hidden-groups） */
  hiddenGroups?: string[]
  /** 半徑刻度：sqrt 面積對應數值（建議）、linear 半徑對應數值 */
  scale?: PolarAreaScale
  /** 內圈半徑佔外圈的比例（0～0.6），中間留空 */
  innerRadius?: number
  /** 第一個區段的起始角度（度，0 = 正上方、順時針） */
  startAngle?: number
  /** 圖的直徑上限（px）；autoResize 時不超過容器寬度 */
  size?: number
  /** 刻度圈與數字 */
  showGrid?: boolean
  /** 平均線（各區段合計的平均） */
  showAverage?: boolean
  /** 可以選取連續的區段 */
  selectable?: boolean
  /** 選取的區間 [起, 迄]（索引，順時針，迄小於起時跨過頭尾）；v-model:range */
  range?: PolarAreaRange | null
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
const t = computed(() => i18n.value.polarArea)

const props = withDefaults(defineProps<PolarAreaChartProps>(), {
  order: () => [],
  groupOrder: () => [],
  colors: () => ({}),
  hiddenGroups: () => [],
  scale: 'sqrt',
  innerRadius: 0.1,
  startAngle: 0,
  size: 360,
  showGrid: true,
  showAverage: false,
  selectable: false,
  range: null,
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
  (e: 'sector-click', sector: PolarAreaSectorEvent): void
  (e: 'sector-hover', sector: PolarAreaSectorEvent | null): void
  (e: 'update:hiddenGroups', names: string[]): void
  (e: 'update:range', range: PolarAreaRange | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-hit]' })

// === 顯示 / 隱藏的組 ===
const hidden = ref<string[]>([...props.hiddenGroups])
watch(
  () => props.hiddenGroups,
  (v) => (hidden.value = [...v]),
)
const isHidden = (g: string) => hidden.value.includes(g)

// === 資料 ===
const all = computed(() => polarAreaSectors(props.data, { order: props.order, groupOrder: props.groupOrder }))
const allGroups = computed(() => all.value.groups)
/** 有沒有分組：任何一筆有 group 就算 */
const grouped = computed(() => props.data.some((d) => d.group !== undefined && d.group !== ''))
const result = computed(() => polarAreaSectors(props.data, { order: props.order, groupOrder: props.groupOrder, hidden: hidden.value }))
const sectors = computed(() => result.value.sectors)
const visibleGroups = computed(() => allGroups.value.filter((g) => !isHidden(g)))
const grand = computed(() => sectors.value.reduce((a, s) => a + s.total, 0))
const average = computed(() => (sectors.value.length ? grand.value / sectors.value.length : 0))
const hasData = computed(() => sectors.value.length > 0 && all.value.max > 0)

function toggleGroup(g: string): void {
  if (isHidden(g)) hidden.value = hidden.value.filter((n) => n !== g)
  // 🔧 至少留一組，不然圖會整個空掉
  else if (visibleGroups.value.length > 1) hidden.value = [...hidden.value, g]
  else return
  emit('update:hiddenGroups', [...hidden.value])
}

// === 版面 ===
/** 圖可以用的高度：在 ChptChartFrame 裡配合外框（放大檢視時跟著變大），其他地方就是 size */
const room = useFrameHeight(props, { prop: 'size', min: () => 160, drawn: (): number => svgH.value })
const diameter = computed(() => Math.max(160, Math.min(room.value, effectiveWidth.value)))
/** 圓的上下留給一行名稱 */
const LABEL_BAND = 30
/** 區段名稱離圓多遠；可選取時往外讓出選取弧的位置 */
const labelGap = computed(() => (props.selectable ? 7 : 1))
const names = computed(() => sectors.value.map((s) => s.label))
/** 🔧 兩側的名稱照最長的留（原本固定 30px，超過三個字就被切掉）；太長的截短 */
const outer = computed(() =>
  Math.max(40, Math.min(diameter.value / 2 - LABEL_BAND, effectiveWidth.value / 2 - ringSide(names.value, 11, { min: LABEL_BAND, beside: labelGap.value + 2, width: effectiveWidth.value }))),
)
const svgH = computed(() => Math.min(diameter.value, (outer.value + LABEL_BAND) * 2))
/** 圖比容器窄時，兩側空著的地方拿來寫名稱 */
const svgW = computed(() => Math.max(svgH.value, Math.min(effectiveWidth.value, 2 * (outer.value + ringSide(names.value, 11, { min: LABEL_BAND, beside: labelGap.value + 2, width: Infinity })))))
const inner = computed(() => outer.value * Math.min(0.6, Math.max(0, props.innerRadius)))
/** 刻度最大值：取「好讀」的上限，讓最外圈剛好是刻度 */
const ticks = computed(() => polarTicks(result.value.max || 1, 3))
const domainMax = computed(() => Math.max(result.value.max, ticks.value[ticks.value.length - 1] ?? 0) || 1)
const rOf = (v: number) => polarRadius(v, domainMax.value, inner.value, outer.value, props.scale)
/** 平均的文字寫在虛線的外側 */
const averageY = computed(() => -rOf(average.value) - 4)
/** 🔧 平均的文字會壓到刻度數字時改寫在左邊（原本把那個刻度拿掉） */
const averageLeft = computed(() => props.showGrid && ticks.value.some((tk) => Math.abs(-rOf(tk) + 11 - averageY.value) < 10))
const startRad = computed(() => (props.startAngle * Math.PI) / 180)
const angles = (i: number) => polarAngles(i, sectors.value.length, startRad.value)
/** 角度 0 = 正上方、順時針 → 畫面座標 */
const pt = (a: number, r: number) => ({ x: Math.sin(a) * r, y: -Math.cos(a) * r })
const arcGen = d3.arc<{ innerRadius: number; outerRadius: number; startAngle: number; endAngle: number }>()
function arcPath(i: number, r0: number, r1: number): string {
  const { a0, a1 } = angles(i)
  // 區段之間留一點縫，相鄰同色時分得出來
  const pad = sectors.value.length > 1 ? Math.min(0.01, (a1 - a0) * 0.04) : 0
  return arcGen({ innerRadius: r0, outerRadius: Math.max(r0, r1), startAngle: a0 + pad, endAngle: a1 - pad }) ?? ''
}

/** 區段名稱：扇形很窄時隔幾個標一個；放不下的截短，滑到的一定標 */
const labels = computed(() => {
  const offset = labelGap.value + 11
  return ringLabels(names.value, {
    angle: (i) => angles(i).mid,
    radius: outer.value + labelGap.value - 1,
    offset: 12,
    half: svgW.value / 2,
    fontSize: 11,
    every: polarLabelStep(names.value.length, outer.value + offset),
    front: active.value,
  })
})

const colorOfGroup = (g: string) => {
  if (props.colors[g]) return props.colors[g]
  if (!grouped.value) return chartPalette.primary
  const gi = allGroups.value.indexOf(g)
  return chartPalette.categorical[(gi < 0 ? 0 : gi) % chartPalette.categorical.length]
}

// === 文字 ===
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v))
const tickText = computed(() => ticksFormat(ticks.value, props.valueFormat))
const pct = (share: number) => d3.format('.1~%')(share)
/** 平均常常除不盡：小數留到三、四位有效數字就好 */
const meanText = (v: number, digits: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, digits))
const averageText = computed(() => meanText(average.value, 4))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const valueText = (v: number) => withUnit(fmt(v))
const peak = computed(() => sectors.value.reduce<(typeof sectors.value)[number] | null>((m, s) => (!m || s.total > m.total ? s : m), null))
const ariaLabel = computed(() => {
  const p = peak.value
  return `${t.value.summary(props.title || t.value.title, sectors.value.length, p?.label ?? '', p ? valueText(p.total) : '')}${t.value.keyHint}`
})

// === 互動 ===
const cursor = useItemCursor(() => names.value, clearHover, () => (pointer.value = null))
const active = computed(() => cursor.value ?? -1)
const tooltipVisible = ref(false)
/** 滑鼠的位置；鍵盤移動時（或資料更新後那一段換了位置）放在區段外緣 */
const pointer = ref<{ x: number; y: number } | null>(null)
const tipPos = computed(() => pointer.value ?? sectorEdge(active.value))
const liveText = ref('')
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, svgW.value, svgH.value))

function sectorEvent(i: number): PolarAreaSectorEvent | null {
  const s = sectors.value[i]
  if (!s) return null
  return { label: s.label, index: s.index, total: s.total, share: grand.value ? s.total / grand.value : 0, parts: s.parts.map((p) => ({ ...p })) }
}
const tooltipData = computed(() => (tooltipVisible.value && active.value >= 0 ? sectorEvent(active.value) : null))

function show(i: number, at: { x: number; y: number } | null): void {
  const changed = i !== active.value
  cursor.value = i
  tooltipVisible.value = true
  pointer.value = at
  if (!changed) return
  const ev = sectorEvent(i)
  if (ev) liveText.value = t.value.sectorText(ev.label, valueText(ev.total), pct(ev.share))
  emit('sector-hover', ev)
}
function onPointer(i: number, event: MouseEvent): void {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  show(i, { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) })
}
function sectorEdge(i: number): { x: number; y: number } {
  const p = pt(angles(i).mid, Math.max(rOf(sectors.value[i]?.total ?? 0), inner.value + 8))
  return { x: svgW.value / 2 + p.x, y: svgH.value / 2 + p.y }
}
function showAtSector(i: number): void {
  if (sectors.value[i]) show(i, null)
}
function emitClick(i: number): void {
  const ev = sectorEvent(i)
  if (ev) emit('sector-click', ev)
}

// === 連續區段選取 ===
const rangeLocal = ref<PolarAreaRange | null>(props.range ? [...props.range] : null)
watch(
  () => props.range,
  (v) => (rangeLocal.value = v ? [...v] : null),
)
// 資料更新後區段換了位置（最近 24 小時往前推、重新排過）：跟著同樣的區段
useItemMoves({
  items: () => sectors.value,
  id: (s) => s.label,
  mark: () => null,
  current: () => rangeLocal.value ?? [],
  model: { name: 'range', given: () => props.range },
  moved: (move, before, after) => {
    const was = rangeLocal.value
    const chosen = polarRangeIndices(was, before.length)
    // 給的位置本來就超出範圍（資料還沒到齊）：先留著
    if (!was || !chosen.length) return
    const next = moveSpan(move, chosen, before.length, after.length, true)
    if (next?.[0] === was[0] && next[1] === was[1]) return
    rangeLocal.value = next
    emit('update:range', next && [...next])
  },
})
/** 索引超出目前的區段時當作沒選 */
const rangeIndices = computed(() => (props.selectable ? polarRangeIndices(rangeLocal.value, sectors.value.length) : []))
const rangeSet = computed(() => new Set(rangeIndices.value))
const rangeSummary = computed(() => (rangeIndices.value.length ? summarizePolarRange(sectors.value, rangeLocal.value) : null))
const rangeStatsText = computed(() => {
  const s = rangeSummary.value
  if (!s) return ''
  const base = t.value.rangeStats(valueText(s.total), pct(s.share), withUnit(meanText(s.mean, 3)))
  // 選了全部時就是整體平均，不用比
  if (s.vsAverage === null || s.count === sectors.value.length) return base
  const d = pct(Math.abs(s.vsAverage))
  const vs = Math.abs(s.vsAverage) < 0.0005 ? t.value.sameAverage : s.vsAverage > 0 ? t.value.aboveAverage(d) : t.value.belowAverage(d)
  return `${base} · ${vs}`
})
const rangeBand = computed(() => {
  const idx = rangeIndices.value
  if (!idx.length) return ''
  const a0 = angles(idx[0]).a0
  const step = (Math.PI * 2) / sectors.value.length
  return arcGen({ innerRadius: outer.value + 1, outerRadius: outer.value + 4, startAngle: a0, endAngle: a0 + step * idx.length }) ?? ''
})
function sectorOpacity(i: number): number {
  if (active.value >= 0) return active.value === i ? 1 : rangeSet.value.has(i) ? 0.6 : 0.35
  return rangeSet.value.size && !rangeSet.value.has(i) ? 0.35 : 1
}
function setRange(range: PolarAreaRange | null): void {
  const next = polarRangeIndices(range, sectors.value.length).length ? range : null
  const cur = rangeLocal.value
  if (next === cur || (next && cur && next[0] === cur[0] && next[1] === cur[1])) return
  rangeLocal.value = next ? [...next] : null
  emit('update:range', next ? [...next] : null)
  const s = rangeSummary.value
  liveText.value = s ? `${t.value.rangeLabel(s.from, s.to, s.count)} ${rangeStatsText.value}` : t.value.rangeHint
}
/** 點一段：選取或取消；extend 時從原本的起點順時針延伸到這一段 */
function selectSector(i: number, extend: boolean): void {
  if (!props.selectable) return
  const cur = rangeIndices.value
  if (extend && cur.length) setRange([cur[0], i])
  else setRange(cur.length === 1 && cur[0] === i ? null : [i, i])
}
function onHitClick(i: number, event: MouseEvent): void {
  emitClick(i)
  selectSector(i, event.shiftKey)
}

function clearHover(): void {
  if (!tooltipVisible.value) return
  cursor.value = null
  tooltipVisible.value = false
  emit('sector-hover', null)
}
function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = sectors.value.length
  if (!n) return
  let i = active.value
  // Shift + ← →：延伸或縮短選取的終點（起點不動）
  if (props.selectable && event.shiftKey && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    event.preventDefault()
    const cur = rangeIndices.value
    if (!cur.length) {
      const start = i < 0 ? 0 : i
      setRange([start, start])
      showAtSector(start)
      return
    }
    const fwd = event.key === 'ArrowRight'
    // 🔧 繞滿一圈或縮到剩一段就停，不然會跳成另一種長度
    if (fwd ? cur.length === n : cur.length === 1) return
    const end = (cur[cur.length - 1] + (fwd ? 1 : n - 1)) % n
    showAtSector(end)
    setRange([cur[0], end])
    return
  }
  // 循環：最後一段的下一段回到第一段（23 時 → 0 時）
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') i = i < 0 ? 0 : (i + 1) % n
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') i = i < 0 ? n - 1 : (i - 1 + n) % n
  else if (event.key === 'Home') i = 0
  else if (event.key === 'End') i = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && i >= 0) {
    event.preventDefault()
    emitClick(i)
    selectSector(i, event.shiftKey)
    return
  } else if (event.key === 'Escape') {
    // 分層：先收掉 tooltip，再清除選取
    if (active.value >= 0) clearHover()
    else if (rangeIndices.value.length) setRange(null)
    else return
    event.preventDefault()
    return
  } else return
  event.preventDefault()
  showAtSector(i)
}

defineExpose({
  /** 各區段的合計與堆疊（只含顯示中的組） */
  sectors: () => sectors.value,
  /** 隱藏的組名 */
  hiddenGroups: () => [...hidden.value],
  /** 設定或清除選取的區間（索引） */
  setRange,
  /** 選取區間的合計、佔比與平均（沒有選取時為 null） */
  rangeSummary: () => rangeSummary.value,
})
</script>

<style scoped>
.pa-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .pa-link:hover {
    text-decoration: underline;
  }
}

.pa-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

.pa-svg {
  outline: none;
}

/* 刻度與平均寫在扇形上面：描一圈底色才看得清楚 */
.pa-ring-label {
  stroke: rgb(var(--t-surface-primary));
  stroke-width: 3;
  stroke-linejoin: round;
  paint-order: stroke;
}

.pa-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
