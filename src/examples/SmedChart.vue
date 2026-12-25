<template>
  <div class="smed-chart flex flex-col gap-2 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <dl v-if="props.elements.length" class="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs" data-summary>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.downtime }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary" data-downtime>
            <template v-if="base">{{ dur(base.downtime) }} → </template>{{ dur(layout.downtime) }}
            <span v-if="reduction !== null && reduction !== 0" class="ml-1" :style="{ color: reduction > 0 ? chartTheme.success : chartTheme.danger }" data-reduction>
              {{ reduction > 0 ? t.reduction(pct(reduction)) : t.increase(pct(-reduction)) }}
            </span>
          </dd>
        </div>
        <div class="flex gap-1"><dt class="text-content-secondary">{{ t.totalWork }}</dt><dd class="font-semibold tabular-nums text-content-primary">{{ dur(layout.totalWork) }}</dd></div>
        <div class="flex gap-1">
          <dt class="text-content-secondary">{{ t.internalShare }}</dt>
          <dd class="font-semibold tabular-nums text-content-primary" data-internal-share>{{ layout.totalWork ? pct(layout.internalWork / layout.totalWork) : '—' }}</dd>
        </div>
      </dl>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!props.elements.length" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <svg v-else :width="svgWidth" :height="svgHeight" class="block" role="group" :aria-label="ariaLabel">
        <!-- 停機區間 -->
        <g aria-hidden="true">
          <rect :x="sx(0)" :y="M.t - 4" :width="Math.max(0, sx(layout.downtime) - sx(0))" :height="plotH + 8" :style="{ fill: chartPalette.critical }" fill-opacity="0.08" data-downtime-band />
          <line v-for="x in [0, layout.downtime]" :key="x" :x1="sx(x)" :x2="sx(x)" :y1="M.t - 10" :y2="M.t + plotH + 4" stroke-dasharray="4 3" :style="{ stroke: chartPalette.critical }" />
          <text :x="(sx(0) + sx(layout.downtime)) / 2" :y="M.t - 14" text-anchor="middle" font-size="11" font-weight="600" :style="{ fill: chartTheme.danger }">
            {{ t.downtimeLabel(dur(layout.downtime)) }}
          </text>
          <template v-for="tk in xTicks" :key="tk">
            <line :x1="sx(tk)" :x2="sx(tk)" :y1="M.t + plotH + 4" :y2="M.t + plotH + 8" :style="{ stroke: chartTheme.axis }" />
            <text :x="sx(tk)" :y="M.t + plotH + 20" text-anchor="middle" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ num(tk) }}</text>
          </template>
          <text :x="svgWidth - M.r" :y="M.t + plotH + 34" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ t.axis(unitText) }}</text>
          <text v-for="l in layout.lanes" :key="l" :x="M.l - 8" :y="laneY(l - 1) + laneH / 2" dy="0.35em" text-anchor="end" font-size="11" :style="{ fill: chartTheme.text }">
            {{ clipText(laneLabel(l - 1), M.l - 12, { size: 11 }) }}
          </text>
        </g>
        <!--
          作業。條上的文字（名稱 分鐘，太窄會截斷）放在按鈕旁邊的 text（aria-hidden、不攔滑鼠）：
          放在按鈕裡，截斷的「調整成型參…」跟無障礙名稱對不上（WCAG 2.5.3）
        -->
        <template v-for="it in layout.items" :key="it.element.id">
        <g
          class="smed-bar outline-none"
          :role="interactive(it) ? 'button' : 'img'"
          :tabindex="interactive(it) ? 0 : undefined"
          :aria-label="itemAria(it)"
          :aria-pressed="interactive(it) ? it.element.type === 'external' : undefined"
          :data-item="it.element.id"
          :data-type="it.element.type"
          @click="toggle(it)"
          @keydown.enter.prevent="toggle(it)"
          @keydown.space.prevent="toggle(it)"
          @mouseenter="hover = it.element.id"
          @mouseleave="hover = null"
        >
          <title>{{ `${it.element.name}（${dur(dur0(it))}）` }}</title>
          <rect
            class="smed-rect"
            :x="sx(it.start) + 0.5"
            :y="laneY(it.lane) + 3"
            :width="Math.max(1, sx(it.end) - sx(it.start) - 1)"
            :height="laneH - 6"
            rx="3"
            :style="{ fill: it.element.type === 'internal' ? chartPalette.critical : chartPalette.good }"
            :fill-opacity="hover === null || hover === it.element.id ? 1 : 0.55"
          />
          <rect v-if="it.element.fixed" :x="sx(it.start) + 0.5" :y="laneY(it.lane) + 3" width="4" :height="laneH - 6" :style="{ fill: chartTheme.text }" aria-hidden="true" />
        </g>
        <text v-if="sx(it.end) - sx(it.start) >= 34" class="smed-label" :x="sx(it.start) + 7" :y="laneY(it.lane) + laneH / 2" dy="0.35em" font-size="11" aria-hidden="true" pointer-events="none" :data-label="it.element.id">
          {{ clipText(`${it.element.name} ${num(dur0(it))}`, sx(it.end) - sx(it.start) - 10, { size: 11 }) }}
        </text>
        </template>
      </svg>
    </div>

    <ul v-if="props.elements.length" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary" data-legend>
      <li class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :style="{ background: chartPalette.critical }" aria-hidden="true"></span>{{ t.internal }}</li>
      <li class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :style="{ background: chartPalette.good }" aria-hidden="true"></span>{{ t.external }}</li>
      <li class="inline-flex items-center gap-1"><span class="inline-block h-2.5 w-1 rounded-sm" :style="{ background: chartTheme.text }" aria-hidden="true"></span>{{ t.fixed }}</li>
      <li v-if="!props.readonly" class="text-content-tertiary">{{ t.hint }}</li>
    </ul>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from '@/components/library/charts/chartTheme'
import { useAutoResize } from '@/components/library/charts/composables/useAutoResize'
import { smedLayout, smedReduction, toggleSmedType, type SmedElement, type SmedItem } from '@/examples/utils/smed'
import { useExampleLocale as useLocale } from '@/examples/locale'
import { clipText } from '@/components/library/shared/textClip'

/**
 * SmedChart —— 換線時間分析（SMED）
 *
 * 每位人員一列時間軸：停機期間（紅底）裡是內部作業，停機前後是外部作業。點選（或 Enter）一項作業就在內部 / 外部之間切換，
 * 立即重算停機時間；給了 baseline 時顯示改善前後的停機時間與縮短比例。
 */
export interface SmedChartProps {
  /** 換線作業（v-model:elements，切換內部 / 外部時寫回） */
  elements: SmedElement[]
  /** 改善前的作業（比較用） */
  baseline?: SmedElement[] | null
  /** 人員名稱（依 crew 順序） */
  crewLabels?: string[]
  /** 時間單位（顯示用） */
  unit?: string
  readonly?: boolean
  width?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.smed)

const props = withDefaults(defineProps<SmedChartProps>(), {
  baseline: null,
  crewLabels: () => [],
  unit: undefined,
  readonly: false,
  width: 760,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:elements', elements: SmedElement[]): void
  /** 切換一項作業 */
  (e: 'toggle', payload: { element: SmedElement; type: SmedElement['type'] }): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

const layout = computed(() => smedLayout(props.elements))
const base = computed(() => (props.baseline?.length ? smedLayout(props.baseline) : null))
const reduction = computed(() => (base.value ? smedReduction(base.value, layout.value) : null))
const unitText = computed(() => props.unit ?? t.value.unit)

// ---- 版面 ----
const laneH = 32
const M = { l: 72, r: 12, t: 28, b: 38 }
const svgWidth = computed(() => Math.max(effectiveWidth.value, 320))
const plotH = computed(() => layout.value.lanes * laneH)
const svgHeight = computed(() => M.t + plotH.value + M.b)
const xScale = computed(() =>
  d3
    .scaleLinear()
    .domain([-layout.value.pre, Math.max(layout.value.downtime + layout.value.post, 1)])
    .range([M.l, svgWidth.value - M.r]),
)
const sx = (v: number) => xScale.value(v)
const xTicks = computed(() => xScale.value.ticks(Math.max(3, Math.floor((svgWidth.value - M.l) / 70))))
const laneY = (lane: number) => M.t + lane * laneH

// ---- 文字 ----
const num = (v: number) => d3.format(',.4~g')(v)
const dur = (v: number) => t.value.duration(num(v), unitText.value)
const dur0 = (it: SmedItem) => it.end - it.start
const pct = (v: number) => d3.format('.0%')(v)
const laneLabel = (lane: number) => props.crewLabels[lane] ?? t.value.crew(lane + 1)
const interactive = (it: SmedItem) => !props.readonly && !it.element.fixed
const itemAria = (it: SmedItem) =>
  t.value.itemLabel(
    it.element.name,
    it.element.type === 'internal' ? t.value.internal : t.value.external,
    dur(dur0(it)),
    laneLabel(it.lane),
    it.element.fixed ? t.value.fixed : interactive(it) ? (it.element.type === 'internal' ? t.value.toExternal : t.value.toInternal) : '',
  )
const ariaLabel = computed(() => t.value.chartLabel(props.title || t.value.title, dur(layout.value.downtime)))

// ---- 切換 ----
const hover = ref<string | null>(null)
const announcement = ref('')
function toggle(it: SmedItem) {
  if (!interactive(it)) return
  const next = toggleSmedType(props.elements, it.element.id)
  const type = it.element.type === 'internal' ? 'external' : 'internal'
  emit('update:elements', next)
  emit('toggle', { element: it.element, type })
  announcement.value = t.value.toggled(it.element.name, type === 'internal' ? t.value.internal : t.value.external, dur(smedLayout(next).downtime))
}

defineExpose({
  /** 目前的時間軸配置 */
  layout: () => layout.value,
  /** 與改善前相比的停機縮短比例 */
  reduction: () => reduction.value,
})
</script>

<style scoped>
.smed-label {
  fill: rgb(var(--t-content-on-solid));
}
.smed-bar[role='button'] {
  cursor: pointer;
}
.smed-bar:focus-visible .smed-rect {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 3;
}
</style>
