<template>
  <div ref="containerRef" class="ternary-chart flex flex-col gap-2" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary">
      <h3 v-if="props.title" class="mr-1 text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-for="z in zoneViews" :key="z.key" class="inline-flex items-center gap-1 tabular-nums" data-zone-count>
        <span class="inline-block h-2.5 w-2.5 rounded-sm" :style="{ background: z.color, opacity: 0.5 }" aria-hidden="true" />{{ t.zoneCount(z.label, z.count, points.length) }}
      </span>
      <span v-if="selPoint" class="inline-flex items-center gap-1" data-selected-text>
        {{ t.selected(selPoint.label) }}
        <button
          type="button"
          class="rounded px-1 text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear-selection
          @click="setSelected(null)"
        >{{ t.clear }}</button>
      </span>
    </div>

    <!-- 圖例：點擊隱藏 / 顯示群組，滑過強調該群組 -->
    <ul v-if="allGroups.length > 1" class="flex flex-wrap gap-x-1 gap-y-1 text-xs" :aria-label="t.legend" data-legend>
      <li v-for="g in legend" :key="g.key">
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="g.hidden ? 'text-content-tertiary line-through' : 'text-content-secondary'"
          :aria-pressed="!g.hidden"
          :data-group="g.key"
          @click="toggleGroup(g.key)"
          @mouseenter="legendHover = g.hidden ? null : g.key"
          @mouseleave="legendHover = null"
          @focus="legendHover = g.hidden ? null : g.key"
          @blur="legendHover = null"
        >
          <span class="inline-block h-2.5 w-2.5 rounded-full" :style="{ background: g.hidden ? 'transparent' : g.color, border: `1.5px solid ${g.color}` }" aria-hidden="true" />{{ g.label }}
        </button>
      </li>
    </ul>

    <p v-if="!points.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative">
      <svg
        :width="svgWidth"
        :height="svgHeight"
        class="tc-svg block"
        role="img"
        tabindex="0"
        :aria-label="ariaLabel"
        data-plot
        @keydown="onKeydown"
        @blur="clearHover"
        @mouseleave="clearHover"
      >
        <g :transform="`translate(${origin.x},${origin.y})`">
          <!-- 區域（某成分 ≥ 門檻）；名稱與落點數寫在標題列，避免壓到點 -->
          <g aria-hidden="true">
            <polygon
              v-for="z in zoneViews"
              :key="z.key"
              :points="z.polygon"
              :style="{ fill: z.color }"
              fill-opacity="0.12"
              :data-zone="z.key"
            />
          </g>

          <!-- 格線與刻度 -->
          <g aria-hidden="true">
            <line
              v-for="g in gridLines"
              :key="g.key"
              :x1="g.x1"
              :y1="g.y1"
              :x2="g.x2"
              :y2="g.y2"
              :style="{ stroke: chartTheme.grid }"
              stroke-width="1"
            />
            <text
              v-for="g in gridLines"
              :key="`t-${g.key}`"
              :x="g.tx"
              :y="g.ty"
              :text-anchor="g.anchor"
              dy="0.35em"
              font-size="10"
              :style="{ fill: chartTheme.textMuted }"
              :opacity="tickHidden(g.axis, g.v) ? 0 : 1"
              :data-tick="g.axis"
            >{{ g.label }}</text>
            <polygon :points="frame" fill="none" :style="{ stroke: chartTheme.axis }" stroke-width="1.25" />
            <text :x="side / 2" :y="-12" text-anchor="middle" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-vertex="a">{{ axisName('a') }}</text>
            <text :x="-4" :y="triH + 34" text-anchor="start" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-vertex="b">{{ axisName('b') }}</text>
            <text :x="side + 4" :y="triH + 34" text-anchor="end" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }" data-vertex="c">{{ axisName('c') }}</text>
          </g>

          <!-- 滑過時：從點沿三條格線走到刻度邊，讀出三個佔比 -->
          <g v-if="guides" aria-hidden="true" data-guides>
            <g v-for="gd in guides" :key="gd.axis">
              <line :x1="gd.x1" :y1="gd.y1" :x2="gd.x2" :y2="gd.y2" :style="{ stroke: chartTheme.text }" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="3 3" />
              <text
                :x="gd.tx"
                :y="gd.ty"
                :text-anchor="gd.anchor"
                dy="0.35em"
                font-size="10"
                font-weight="600"
                :style="{ fill: chartTheme.text, paintOrder: 'stroke', stroke: chartTheme.surface }"
                stroke-width="3"
                :data-guide="gd.axis"
              >{{ gd.label }}</text>
            </g>
          </g>

          <!-- 點 -->
          <g>
            <g
              v-for="(pv, i) in pointViews"
              :key="`${pv.p.index}`"
              class="cursor-pointer"
              :data-point="pv.p.key"
              :data-selected="pv.selected ? '' : undefined"
              @mouseenter="show(i)"
              @click="toggleSelect(i)"
            >
              <circle :cx="pv.x" :cy="pv.y" :r="props.pointRadius + 5" fill="transparent" data-hit />
              <circle
                :cx="pv.x"
                :cy="pv.y"
                :r="pv.strong ? props.pointRadius + 2 : props.pointRadius"
                :style="{ fill: pv.color, stroke: pv.strong || pv.selected ? chartTheme.text : chartTheme.surface, opacity: pv.dim ? 0.2 : 0.9 }"
                :stroke-width="pv.strong || pv.selected ? 2 : 1.25"
              />
            </g>
          </g>

          <!-- 各群組平均 -->
          <g v-if="props.showMeans" aria-hidden="true">
            <path
              v-for="m in meanViews"
              :key="m.group"
              :d="`M${m.x},${m.y - 7}L${m.x + 7},${m.y}L${m.x},${m.y + 7}L${m.x - 7},${m.y}Z`"
              :style="{ fill: chartTheme.surface, stroke: m.color, opacity: m.dim ? 0.25 : 1 }"
              stroke-width="2.5"
              :data-mean="m.group"
            />
          </g>
        </g>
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
          <div class="mb-0.5 flex items-center gap-1.5 font-medium text-content-primary">
            <span class="inline-block h-2 w-2 rounded-full" :style="{ background: colorOfGroup(tooltipData.group) }" aria-hidden="true" />
            {{ tooltipData.label }}
            <span v-if="tooltipData.group" class="font-normal text-content-tertiary">{{ tooltipData.group }}</span>
          </div>
          <div v-for="ax in AXES" :key="ax" class="flex gap-3 tabular-nums text-content-secondary">
            <span>{{ axisName(ax) }}</span>
            <span class="ml-auto font-semibold text-content-primary">{{ pct(tooltipData[ax]) }}</span>
            <span class="w-14 text-right">{{ withUnit(fmt(tooltipData.raw[ax])) }}</span>
          </div>
          <div class="mt-0.5 flex border-t border-stroke-light pt-0.5 tabular-nums text-content-secondary">
            <span>{{ t.total }}</span><span class="ml-auto">{{ withUnit(fmt(tooltipData.total)) }}</span>
          </div>
          <div v-for="z in tooltipZones" :key="z.key" class="tabular-nums" :style="{ color: z.color }">{{ t.inZone(z.label) }}</div>
        </div>
      </slot>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ t.tableCaption(props.title || t.title) }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t.item }}</th>
            <th v-if="props.groupField" scope="col">{{ t.group }}</th>
            <th v-for="ax in AXES" :key="ax" scope="col">{{ axisName(ax) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in points" :key="p.index">
            <th scope="row">{{ p.label }}</th>
            <td v-if="props.groupField">{{ p.group }}</td>
            <td v-for="ax in AXES" :key="ax">{{ pct(p[ax]) }}</td>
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
import {
  ternaryGridLine,
  ternaryGroups,
  ternaryGuideEnd,
  ternaryMeans,
  ternaryPoints,
  ternaryStep,
  ternaryTicks,
  ternaryXY,
  ternaryZone,
  type TernaryAxis,
  type TernaryMove,
  type TernaryPoint,
  type TernaryShares,
} from './utils/ternary'
import { useLocale } from '../shared/config'

/**
 * TernaryChart —— 三元圖
 *
 * 三個成分加起來是 100% 時，用等邊三角形裡的一個點表示一筆資料：越靠近哪個頂點，那個成分越多。
 * 適合看各機台的運轉 / 待機 / 停機時間比例、三種不良原因的佔比、配方三成分。
 *
 * - 可畫區域（某成分 ≥ 門檻，例如「運轉 ≥ 85%」），標題列顯示落在區域裡的點數
 * - 滑過一點：畫出三條讀數輔助線到刻度邊，提示框列出三個佔比與原始數值
 * - 圖例點擊隱藏 / 顯示群組（v-model:hidden-groups），滑過圖例強調該群組；可畫各群組平均
 * - 點一下選取（v-model:selected）；鍵盤：Tab 進入後方向鍵往該方向找最近的點、Home / End、Enter 選取、Esc 關閉
 * - 附隱藏的完整資料表給螢幕閱讀器
 */

export interface TernaryZoneDef {
  /** 哪個成分 */
  axis: TernaryAxis
  /** 門檻（0–1）：該成分 ≥ 門檻的區域 */
  min: number
  label?: string
  /** 顏色語意：good 綠、warning 黃、critical 紅 */
  tone?: 'good' | 'warning' | 'critical'
}

export interface TernaryChartProps {
  /** 每筆一個點，例如 { machine: 'CNC-01', run: 620, idle: 80, down: 20 } */
  data: Record<string, unknown>[]
  aField?: string
  bField?: string
  cField?: string
  /** 三個成分的名稱（頂點與提示框）；不給時用欄位名 */
  aLabel?: string
  bLabel?: string
  cLabel?: string
  /** 點的名稱欄位 */
  labelField?: string
  /** 群組欄位（依群組上色與篩選） */
  groupField?: string
  /** 群組顏色 */
  groupColors?: Record<string, string>
  /** 隱藏的群組（可 v-model:hidden-groups） */
  hiddenGroups?: string[]
  /** 區域 */
  zones?: TernaryZoneDef[]
  /** 格線間距（0–1） */
  gridStep?: number
  /** 畫出各群組的平均組成 */
  showMeans?: boolean
  pointRadius?: number
  /** 選取的點（labelField 的值；可 v-model:selected） */
  selected?: string | null
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  /** 原始數值的單位 */
  unit?: string
  valueFormat?: ((value: number) => string) | null
  /** 佔比的小數位數 */
  percentDigits?: number
  enableTooltip?: boolean
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.ternary)

const props = withDefaults(defineProps<TernaryChartProps>(), {
  aField: 'a',
  bField: 'b',
  cField: 'c',
  aLabel: '',
  bLabel: '',
  cLabel: '',
  labelField: 'label',
  groupField: '',
  groupColors: () => ({}),
  hiddenGroups: () => [],
  zones: () => [],
  gridStep: 0.2,
  showMeans: false,
  pointRadius: 5,
  selected: null,
  width: 480,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  unit: '',
  valueFormat: null,
  percentDigits: 0,
  enableTooltip: true,
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'point-click', point: TernaryPoint): void
  (e: 'point-hover', point: TernaryPoint | null): void
  (e: 'update:selected', label: string | null): void
  (e: 'update:hiddenGroups', groups: string[]): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

const AXES: TernaryAxis[] = ['a', 'b', 'c']

// === 資料 ===
const allGroups = computed(() => ternaryGroups(props.data, props.groupField || undefined))
const hidden = computed(() => new Set(props.hiddenGroups))
const colorOfGroup = (g: string) => {
  if (props.groupColors[g]) return props.groupColors[g]
  const i = allGroups.value.indexOf(g)
  return i < 0 || allGroups.value.length <= 1 ? chartPalette.primary : chartPalette.categorical[i % chartPalette.categorical.length]
}
const legend = computed(() => allGroups.value.map((g) => ({ key: g, label: g || '—', color: colorOfGroup(g), hidden: hidden.value.has(g) })))
const points = computed(() =>
  ternaryPoints(props.data, {
    aField: props.aField,
    bField: props.bField,
    cField: props.cField,
    labelField: props.labelField,
    groupField: props.groupField || undefined,
    hidden: props.hiddenGroups,
  })
)

// === 文字 ===
const defaultFormat = d3.format(',~f')
const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : defaultFormat(Number(v.toPrecision(6))))
const withUnit = (s: string) => (props.unit ? `${s} ${props.unit}` : s)
const pct = (v: number) => `${(v * 100).toFixed(Math.max(0, props.percentDigits))}%`
const axisName = (ax: TernaryAxis) => {
  const label = ax === 'a' ? props.aLabel : ax === 'b' ? props.bLabel : props.cLabel
  return label || (ax === 'a' ? props.aField : ax === 'b' ? props.bField : props.cField)
}

// === 版面 ===
const M = { l: 34, r: 34, t: 28, b: 44 }
const svgWidth = computed(() => Math.max(260, effectiveWidth.value))
/** 三角形邊長（太寬時置中，不無限放大） */
const side = computed(() => Math.min(560, svgWidth.value - M.l - M.r))
const triH = computed(() => (side.value * Math.sqrt(3)) / 2)
const svgHeight = computed(() => M.t + triH.value + M.b)
const origin = computed(() => ({ x: M.l + (svgWidth.value - M.l - M.r - side.value) / 2, y: M.t }))
const xy = (s: TernaryShares) => ternaryXY(s, side.value)
const frame = computed(() => [xy({ a: 1, b: 0, c: 0 }), xy({ a: 0, b: 1, c: 0 }), xy({ a: 0, b: 0, c: 1 })].map((p) => `${p.x},${p.y}`).join(' '))

/** 刻度文字往三角形外推：左邊往左上、底邊往下、右邊往右上 */
const OUT: Record<TernaryAxis, { dx: number; dy: number; anchor: string }> = {
  a: { dx: -7, dy: -4, anchor: 'end' },
  b: { dx: 0, dy: 12, anchor: 'middle' },
  c: { dx: 7, dy: -4, anchor: 'start' },
}
const gridLines = computed(() => {
  const out: Array<{ key: string; axis: TernaryAxis; v: number; x1: number; y1: number; x2: number; y2: number; tx: number; ty: number; anchor: string; label: string }> = []
  for (const axis of AXES) {
    for (const v of ternaryTicks(props.gridStep)) {
      const [p0, p1] = ternaryGridLine(axis, v)
      const a = xy(p0)
      const b = xy(p1)
      out.push({ key: `${axis}${v}`, axis, v, x1: a.x, y1: a.y, x2: b.x, y2: b.y, tx: a.x + OUT[axis].dx, ty: a.y + OUT[axis].dy, anchor: OUT[axis].anchor, label: pct(v) })
    }
  }
  return out
})

const toneColor = (tone: TernaryZoneDef['tone']) => (tone === 'good' ? chartPalette.good : tone === 'critical' ? chartPalette.critical : chartPalette.warning)
const zoneViews = computed(() =>
  props.zones.map((z, i) => {
    const corners = ternaryZone(z.axis, z.min).map(xy)
    return {
      key: `${z.axis}-${i}`,
      def: z,
      color: toneColor(z.tone),
      label: z.label || t.value.zoneDefault(axisName(z.axis), pct(z.min)),
      polygon: corners.map((p) => `${p.x},${p.y}`).join(' '),
      count: points.value.filter((p) => p[z.axis] >= z.min).length,
    }
  })
)

// === 互動狀態 ===
const active = ref<number | null>(null)
const tooltipVisible = ref(false)
const legendHover = ref<string | null>(null)
const liveText = ref('')
const cur = computed(() => (tooltipVisible.value ? active.value : null))
const selPoint = computed(() => (props.selected === null ? null : (points.value.find((p) => p.key === String(props.selected)) ?? null)))

const positions = computed(() => points.value.map((p) => xy(p)))
const pointViews = computed(() =>
  points.value.map((p, i) => {
    const selected = !!selPoint.value && selPoint.value.index === p.index
    const strong = cur.value === i
    return {
      p,
      x: positions.value[i].x,
      y: positions.value[i].y,
      color: colorOfGroup(p.group),
      selected,
      strong,
      dim: legendHover.value !== null ? p.group !== legendHover.value : !!selPoint.value && !selected && !strong,
    }
  })
)
const meanViews = computed(() =>
  ternaryMeans(points.value).map((m) => ({ ...m, ...xy(m), color: colorOfGroup(m.group), dim: legendHover.value !== null && m.group !== legendHover.value }))
)

const guides = computed(() => {
  if (cur.value === null) return null
  const p = points.value[cur.value]
  if (!p) return null
  const from = xy(p)
  return AXES.map((axis) => {
    const to = xy(ternaryGuideEnd(p, axis))
    return { axis, x1: from.x, y1: from.y, x2: to.x, y2: to.y, tx: to.x + OUT[axis].dx, ty: to.y + OUT[axis].dy, anchor: OUT[axis].anchor, label: pct(p[axis]) }
  })
})

const tooltipData = computed(() => (cur.value === null ? null : (points.value[cur.value] ?? null)))
/** 🔧 滑過時，和讀數輔助線數值太接近的刻度文字先藏起來，避免疊字 */
const tickHidden = (axis: TernaryAxis, v: number) => {
  const p = guides.value ? tooltipData.value : null
  return !!p && Math.abs(p[axis] - v) < Math.max(0.05, props.gridStep * 0.45)
}
const tooltipZones = computed(() => {
  const p = tooltipData.value
  return p ? zoneViews.value.filter((z) => p[z.def.axis] >= z.def.min) : []
})
const tooltipStyle = computed(() => {
  if (cur.value === null) return {}
  const pos = positions.value[cur.value]
  if (!pos) return {}
  return tooltipPlacement(pos.x + origin.value.x, pos.y + origin.value.y, svgWidth.value, svgHeight.value, 200, 110)
})

function pointText(p: TernaryPoint): string {
  return t.value.pointText(p.label, AXES.map((ax) => `${axisName(ax)} ${pct(p[ax])}`).join(t.value.listSeparator))
}
function show(i: number): void {
  const p = points.value[i]
  if (!p) return
  if (active.value === i && tooltipVisible.value) return
  active.value = i
  tooltipVisible.value = true
  liveText.value = pointText(p)
  emit('point-hover', p)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('point-hover', null)
}
watch(points, (l) => {
  if (active.value !== null && !l[active.value]) {
    clearHover()
    active.value = null
  }
})

function setSelected(label: string | null): void {
  emit('update:selected', label)
  if (label === null) liveText.value = t.value.cleared
}
function toggleSelect(i: number): void {
  const p = points.value[i]
  if (!p) return
  emit('point-click', p)
  const was = selPoint.value?.index === p.index
  emit('update:selected', was ? null : p.key)
  liveText.value = `${p.label}${t.value.separator}${was ? t.value.unselected : t.value.isSelected}`
}
function toggleGroup(key: string): void {
  const next = new Set(hidden.value)
  if (next.has(key)) next.delete(key)
  else {
    if (allGroups.value.length - next.size <= 1) return
    next.add(key)
  }
  legendHover.value = null
  emit('update:hiddenGroups', allGroups.value.filter((g) => next.has(g)))
  liveText.value = next.has(key) ? t.value.hiddenText(key) : t.value.shownText(key)
}

function onKeydown(event: KeyboardEvent): void {
  const l = points.value
  if (!l.length) return
  const moves: Record<string, TernaryMove> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Home: 'first', End: 'last' }
  const k = event.key
  if (k in moves) {
    event.preventDefault()
    if (cur.value === null) {
      const s = selPoint.value ? l.findIndex((p) => p.index === selPoint.value!.index) : -1
      show(s >= 0 ? s : 0)
      return
    }
    show(ternaryStep(positions.value, cur.value, moves[k]))
    return
  }
  if ((k === 'Enter' || k === ' ') && cur.value !== null) {
    event.preventDefault()
    toggleSelect(cur.value)
    return
  }
  if (k === 'Escape') clearHover()
}

const ariaLabel = computed(() => `${t.value.summary(props.title || t.value.title, points.value.length, AXES.map(axisName).join(t.value.listSeparator))}${t.value.keyHint}`)

defineExpose({
  /** 換算成佔比後的點 */
  points: () => points.value,
  /** 各群組的平均組成 */
  means: () => ternaryMeans(points.value),
})
</script>

<style scoped>
.tc-svg {
  overflow: visible;
  outline: none;
}

.tc-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
