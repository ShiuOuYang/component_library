<template>
  <div ref="containerRef" class="polar-area-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>

    <p v-if="!hasData" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <div class="relative self-center" :style="{ width: `${diameter}px` }">
        <svg
          :width="diameter"
          :height="diameter"
          class="pa-svg block"
          role="img"
          tabindex="0"
          :aria-label="ariaLabel"
          data-plot
          @keydown="onKeydown"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <g :transform="`translate(${center},${center})`">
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
                :key="`s${i}`"
                :opacity="active >= 0 && active !== i ? 0.35 : 1"
                class="transition-opacity"
                :data-sector="i"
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

            <!-- 平均線 -->
            <g v-if="props.showAverage && average > 0" aria-hidden="true" data-average>
              <circle :r="rOf(average)" fill="none" :style="{ stroke: chartTheme.text }" stroke-width="1.25" stroke-dasharray="4 3" />
              <text :x="4" :y="-rOf(average) - 4" class="text-[10px]" :style="{ fill: chartTheme.textMuted }">{{ t.average }} {{ fmt(average) }}</text>
            </g>

            <!-- 刻度數字（正上方） -->
            <g v-if="props.showGrid" aria-hidden="true">
              <text v-for="tk in ticks" :key="`t${tk}`" :x="3" :y="-rOf(tk) + 11" class="text-[10px] tabular-nums" :style="{ fill: chartTheme.textMuted }">{{ fmt(tk) }}</text>
            </g>

            <!-- 外圈標籤 -->
            <g aria-hidden="true">
              <template v-for="(s, i) in sectors" :key="`l${i}`">
                <text
                  v-if="i % labelStep === 0 || active === i"
                  :x="pt(angles(i).mid, outer + 12).x"
                  :y="pt(angles(i).mid, outer + 12).y"
                  text-anchor="middle"
                  dominant-baseline="central"
                  class="text-[11px]"
                  :style="{ fill: active === i ? chartTheme.text : chartTheme.textMuted, fontWeight: active === i ? 600 : 400 }"
                  :data-label="i"
                >{{ s.label }}</text>
              </template>
            </g>

            <!-- 滑鼠目標：整個楔形（數值小的扇形也指得到） -->
            <g aria-hidden="true" data-hits>
              <path
                v-for="(_, i) in sectors"
                :key="`h${i}`"
                :d="arcPath(i, inner, outer + 6)"
                fill="transparent"
                class="cursor-pointer"
                :data-hit="i"
                @mouseenter="onPointer(i, $event)"
                @mousemove="onPointer(i, $event)"
                @click="emitClick(i)"
              />
            </g>
          </g>
        </svg>

        <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
          <div
            v-if="tooltipVisible && tooltipData && props.enableTooltip"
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

      <div v-if="grouped" class="flex flex-wrap justify-center gap-1 text-xs text-content-secondary" role="group" :aria-label="i18n.chart.legendToggle" data-legend>
        <button
          v-for="(g, gi) in allGroups"
          :key="g"
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus"
          :class="isHidden(g) ? 'line-through opacity-60' : ''"
          :aria-pressed="!isHidden(g)"
          :title="isHidden(g) ? i18n.chart.show(g) : i18n.chart.hide(g)"
          :data-legend-item="gi"
          @click="toggleGroup(g)"
        >
          <span class="inline-block size-2.5 rounded-sm" :style="{ background: isHidden(g) ? 'transparent' : colorOfGroup(g), boxShadow: `inset 0 0 0 1.5px ${colorOfGroup(g)}` }" aria-hidden="true"></span>{{ g }}
        </button>
      </div>

      <div class="sr-only">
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
import { polarAngles, polarAreaSectors, polarLabelStep, polarRadius, polarTicks, type PolarAreaDatum, type PolarAreaPart, type PolarAreaScale } from './utils/polarArea'
import { useLocale } from '../shared/config'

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
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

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
const diameter = computed(() => Math.max(160, Math.min(props.size, effectiveWidth.value)))
const center = computed(() => diameter.value / 2)
/** 外圈留給標籤 */
const outer = computed(() => Math.max(40, diameter.value / 2 - 30))
const inner = computed(() => outer.value * Math.min(0.6, Math.max(0, props.innerRadius)))
/** 刻度最大值：取「好讀」的上限，讓最外圈剛好是刻度 */
const ticks = computed(() => polarTicks(result.value.max || 1, 3))
const domainMax = computed(() => Math.max(result.value.max, ticks.value[ticks.value.length - 1] ?? 0) || 1)
const rOf = (v: number) => polarRadius(v, domainMax.value, inner.value, outer.value, props.scale)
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
const labelStep = computed(() => polarLabelStep(sectors.value.length, outer.value + 12))

const colorOfGroup = (g: string) => {
  if (props.colors[g]) return props.colors[g]
  if (!grouped.value) return chartPalette.primary
  const gi = allGroups.value.indexOf(g)
  return chartPalette.categorical[(gi < 0 ? 0 : gi) % chartPalette.categorical.length]
}

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const pct = (share: number) => d3.format('.1~%')(share)
const valueText = (v: number) => (props.unit ? `${fmt(v)} ${props.unit}` : fmt(v))
const peak = computed(() => sectors.value.reduce<(typeof sectors.value)[number] | null>((m, s) => (!m || s.total > m.total ? s : m), null))
const ariaLabel = computed(() => {
  const p = peak.value
  return `${t.value.summary(props.title || t.value.title, sectors.value.length, p?.label ?? '', p ? valueText(p.total) : '')}${t.value.keyHint}`
})

// === 互動 ===
const active = ref(-1)
const tooltipVisible = ref(false)
const tipPos = ref({ x: 0, y: 0 })
const liveText = ref('')
const tooltipStyle = computed(() => tooltipPlacement(tipPos.value.x, tipPos.value.y, diameter.value, diameter.value, 180, 110))

function sectorEvent(i: number): PolarAreaSectorEvent | null {
  const s = sectors.value[i]
  if (!s) return null
  return { label: s.label, index: s.index, total: s.total, share: grand.value ? s.total / grand.value : 0, parts: s.parts.map((p) => ({ ...p })) }
}
const tooltipData = computed(() => (tooltipVisible.value && active.value >= 0 ? sectorEvent(active.value) : null))

function show(i: number, x: number, y: number): void {
  const changed = i !== active.value
  active.value = i
  tooltipVisible.value = true
  tipPos.value = { x, y }
  if (!changed) return
  const ev = sectorEvent(i)
  if (ev) liveText.value = t.value.sectorText(ev.label, valueText(ev.total), pct(ev.share))
  emit('sector-hover', ev)
}
function onPointer(i: number, event: MouseEvent): void {
  const svg = (event.currentTarget as SVGElement | null)?.ownerSVGElement
  const rect = svg?.getBoundingClientRect()
  show(i, event.clientX - (rect?.left ?? 0), event.clientY - (rect?.top ?? 0))
}
/** 鍵盤移動時 tooltip 放在區段外緣 */
function showAtSector(i: number): void {
  const s = sectors.value[i]
  if (!s) return
  const p = pt(angles(i).mid, Math.max(rOf(s.total), inner.value + 8))
  show(i, center.value + p.x, center.value + p.y)
}
function emitClick(i: number): void {
  const ev = sectorEvent(i)
  if (ev) emit('sector-click', ev)
}
function clearHover(): void {
  if (active.value < 0) return
  active.value = -1
  tooltipVisible.value = false
  emit('sector-hover', null)
}
function onKeydown(event: KeyboardEvent): void {
  const n = sectors.value.length
  if (!n) return
  let i = active.value
  // 循環：最後一段的下一段回到第一段（23 時 → 0 時）
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') i = i < 0 ? 0 : (i + 1) % n
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') i = i < 0 ? n - 1 : (i - 1 + n) % n
  else if (event.key === 'Home') i = 0
  else if (event.key === 'End') i = n - 1
  else if ((event.key === 'Enter' || event.key === ' ') && i >= 0) {
    event.preventDefault()
    emitClick(i)
    return
  } else if (event.key === 'Escape') {
    clearHover()
    return
  } else return
  event.preventDefault()
  showAtSector(i)
}
// 🔧 資料或隱藏的組改變時，開著的 tooltip 跟著更新（區段變少時關掉）
watch(result, () => {
  if (active.value >= sectors.value.length) clearHover()
})

defineExpose({
  /** 各區段的合計與堆疊（只含顯示中的組） */
  sectors: () => sectors.value,
  /** 隱藏的組名 */
  hiddenGroups: () => [...hidden.value],
})
</script>

<style scoped>
.pa-svg {
  outline: none;
}

.pa-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
