<template>
  <div class="oee-chart flex flex-col gap-3 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }" @keydown.esc="onEscape">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="current" class="text-sm text-content-secondary" data-current>{{ current.name }}</span>
    </div>

    <p v-if="!current" class="py-8 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <template v-else>
      <!-- A × P × Q = OEE -->
      <!-- 欄數照畫面上看得到的寬度，不看視窗寬度：放在窄的卡片裡時，數字才不會超出格子 -->
      <dl class="grid gap-2" :class="shownWidth >= 480 ? 'grid-cols-4' : 'grid-cols-2'" data-kpis>
        <div v-for="k in KPIS" :key="k" class="rounded-lg border border-stroke-light bg-surface-secondary px-3 py-2" :data-kpi="k">
          <dt class="text-xs text-content-secondary">{{ t.metrics[k] }}</dt>
          <dd class="text-2xl font-semibold tabular-nums" :class="k === 'oee' ? '' : 'text-content-primary'" :style="kpiStyle(k)">{{ pct(result![k]) }}</dd>
          <dd v-if="target(k) !== null" class="text-[11px] tabular-nums" :style="{ color: meets(k) ? chartTheme.success : chartTheme.warning }">
            {{ t.target(pct(target(k)!)) }}{{ meets(k) ? '' : ` ${t.belowTarget}` }}
          </dd>
        </div>
      </dl>
      <p v-if="result!.biggestLoss" class="text-xs text-content-secondary" data-biggest>
        {{ t.biggestLoss(t.losses[result!.biggestLoss], num(result!.losses[result!.biggestLoss]), unitText, pct(result!.losses[result!.biggestLoss] / (result!.planned || 1))) }}
      </p>

      <!-- 圖例 -->
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-content-secondary" aria-hidden="true">
        <span v-for="g in GROUPS" :key="g" class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :style="{ background: groupColor(g) }"></span>{{ t.groups[g] }}</span>
        <span class="inline-flex items-center gap-1"><span class="inline-block size-2.5 rounded-sm" :style="{ background: chartPalette.good }"></span>{{ t.totals.valuable }}</span>
      </div>

      <!-- 瀑布圖 -->
      <div
        ref="containerRef"
        v-scroll-region
        class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :style="{ scrollPaddingLeft: `${M.l}px` }"
      >
        <svg :width="svgWidth" :height="svgHeight" class="block max-w-none" :role="props.simulatable ? 'group' : 'img'" :aria-label="t.waterfallLabel(current.name, pct(result!.oee))" @mouseleave="hover = null">
          <g aria-hidden="true">
            <line v-for="tk in yTicks" :key="tk" :x1="M.l" :x2="svgWidth - M.r" :y1="y(tk)" :y2="y(tk)" :style="{ stroke: chartTheme.grid }" />
          </g>
          <g aria-hidden="true">
            <text v-for="(tk, i) in axisTicks" :key="i" :x="M.l - 6" :y="tk.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tk.text }}</text>
          </g>
          <g
            v-for="(s, i) in result!.steps"
            :key="s.key"
            :data-step="s.key"
            :data-active="activeLoss === s.key ? '' : undefined"
            :class="{ 'oee-loss': isSimLoss(s) }"
            :tabindex="isSimLoss(s) ? 0 : undefined"
            :role="isSimLoss(s) ? 'button' : undefined"
            :aria-pressed="isSimLoss(s) ? activeLoss === s.key : undefined"
            :aria-label="isSimLoss(s) ? t.lossBarLabel(stepName(s), num(s.value), unitText) : undefined"
            @mouseenter="hover = i"
            @click="isSimLoss(s) && openLoss(s.key as OeeLossKey)"
            @keydown.enter.prevent="isSimLoss(s) && openLoss(s.key as OeeLossKey)"
            @keydown.space.prevent="isSimLoss(s) && openLoss(s.key as OeeLossKey)"
          >
            <!-- 連接線：上一段的結束高度 -->
            <line v-if="i > 0" :x1="barX(i - 1) + bandW * 0.8" :x2="barX(i)" :y1="y(levelBefore(i))" :y2="y(levelBefore(i))" stroke-dasharray="2 2" :style="{ stroke: chartTheme.axis }" aria-hidden="true" />
            <rect
              :x="barX(i)"
              :y="y(s.to)"
              :width="bandW * 0.8"
              :height="Math.max(s.value > 0 ? 1 : 0, y(s.from) - y(s.to))"
              rx="2"
              :style="{ fill: stepColor(s), opacity: hover === null || hover === i ? 1 : 0.55, stroke: activeLoss === s.key ? chartTheme.text : undefined, strokeWidth: activeLoss === s.key ? 2 : undefined }"
            />
            <!-- 模擬會減少的那一截：畫在損失長條頂端 -->
            <rect
              v-if="s.kind === 'loss' && cutOf(s.key) > 0"
              :x="barX(i)"
              :y="y(s.to)"
              :width="bandW * 0.8"
              :height="Math.max(1, y(s.to - s.value * cutOf(s.key)) - y(s.to))"
              rx="2"
              stroke-dasharray="3 2"
              :style="{ fill: chartPalette.good, fillOpacity: 0.35, stroke: chartPalette.good }"
              data-sim-recovered
              aria-hidden="true"
            />
            <!-- 有效時間的模擬值：虛線框 -->
            <rect
              v-if="s.key === 'valuable' && sim && hasImprovements && sim.recovered > 0"
              :x="barX(i)"
              :y="y(sim.simulated.valuable)"
              :width="bandW * 0.8"
              :height="Math.max(1, y(s.to) - y(sim.simulated.valuable))"
              rx="2"
              stroke-dasharray="4 3"
              :style="{ fill: 'none', stroke: chartPalette.good, strokeWidth: 1.5 }"
              data-sim-ghost
              aria-hidden="true"
            />
            <text :x="barX(i) + bandW * 0.4" :y="y(s.to) - 5" text-anchor="middle" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }" aria-hidden="true">
              {{ stepValue(s) }}
            </text>
            <text :x="barX(i) + bandW * 0.4" :y="svgHeight - M.b + 14" text-anchor="middle" font-size="10" :style="{ fill: s.kind === 'total' ? chartTheme.text : chartTheme.textMuted, fontWeight: s.kind === 'total' ? 600 : 400 }" aria-hidden="true">
              {{ clipText(stepName(s), bandW, { size: 10 }) }}
            </text>
          </g>
        </svg>
        <ChartAxisPin v-if="view[0] > 1" :ticks="axisTicks" :to="M.l" :content-width="svgWidth" :height="svgHeight" />
        <div
          v-if="hover !== null"
          v-tip
          class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
          :style="tipStyle"
          data-export-ignore
          data-tip
          role="tooltip"
          data-tooltip
        >
          <div class="font-medium">{{ stepName(result!.steps[hover]) }}</div>
          <div class="text-content-secondary">{{ num(result!.steps[hover].value) }} {{ unitText }} · {{ t.ofPlanned(pct(result!.steps[hover].value / (result!.planned || 1))) }}</div>
          <div v-if="result!.steps[hover].group" class="text-content-secondary">{{ t.groups[result!.steps[hover].group!] }}</div>
        </div>
      </div>

      <!-- 改善模擬面板 -->
      <div v-if="activeLoss && sim" class="oee-sim flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-secondary text-content-primary px-3 py-2 text-xs" data-sim-panel>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-semibold text-content-primary" data-sim-title>{{ t.simTitle(t.losses[activeLoss], num(sim.base.losses[activeLoss]), unitText) }}</span>
          <button type="button" class="oee-link touch-target" data-export-ignore data-sim-close @click="activeLoss = null">{{ t.simClose }}</button>
        </div>
        <div class="flex flex-wrap gap-1.5 pointer-coarse:gap-y-2" role="group" :aria-label="t.simTitle(t.losses[activeLoss], num(sim.base.losses[activeLoss]), unitText)">
          <button
            v-for="r in CUTS"
            :key="r"
            type="button"
            class="rounded-md border border-stroke-light bg-surface-primary px-2 py-0.5 text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:font-semibold aria-pressed:text-accent-on-subtle touch-target"
            :aria-pressed="Math.abs(cutOf(activeLoss) - r) < 1e-9"
            :aria-label="t.simCutLabel(t.losses[activeLoss], pct(r))"
            :data-sim-cut="r"
            @click="simulate(activeLoss, r)"
          >{{ t.simCut(pct(r)) }}</button>
          <button type="button" class="rounded-md border border-stroke-light bg-surface-primary px-2 py-0.5 text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:font-semibold aria-pressed:text-accent-on-subtle touch-target" :aria-pressed="cutOf(activeLoss) === 0" data-export-ignore data-sim-reset @click="simulate(activeLoss, 0)">{{ t.simReset }}</button>
        </div>
      </div>
      <!-- 改善模擬的結果 -->
      <div v-if="sim && hasImprovements" class="oee-sim-result flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pointer-coarse:gap-y-2" data-sim-result>
        <span class="font-semibold tabular-nums text-content-primary">{{ t.simResult(pct(sim.base.oee), pct(sim.simulated.oee), t.simPoints(signedPoints(sim.deltaOee))) }}</span>
        <span class="tabular-nums text-content-secondary">{{ t.simRecovered(num(sim.recovered), unitText) }}</span>
        <button type="button" class="oee-link touch-target" data-export-ignore data-sim-clear @click="clearImprovements">{{ t.simClear }}</button>
      </div>
      <p v-else-if="props.simulatable && !activeLoss" class="text-xs text-content-tertiary" data-export-ignore data-sim-hint>{{ t.simHint }}</p>
      <span class="sr-only" aria-live="polite" data-sim-announce>{{ simLive }}</span>

      <ChartHiddenTable>
        <table>
          <caption>{{ t.waterfallLabel(current.name, pct(result!.oee)) }}</caption>
          <thead>
            <tr><th scope="col">{{ t.item }}</th><th scope="col">{{ unitText }}</th><th scope="col">{{ t.share }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="s in result!.steps" :key="s.key">
              <th scope="row">{{ stepName(s) }}{{ s.group ? ` (${t.groups[s.group]})` : '' }}</th>
              <td>{{ stepValue(s) }}</td>
              <td>{{ pct(s.value / (result!.planned || 1)) }}</td>
            </tr>
          </tbody>
        </table>
      </ChartHiddenTable>
    </template>

    <!-- 多台設備比較 -->
    <section v-if="props.items.length > 1" :aria-labelledby="`${uid}-cmp`" class="flex flex-col gap-1.5">
      <h4 :id="`${uid}-cmp`" class="text-xs font-semibold text-content-secondary">{{ t.compareTitle }}<span data-export-ignore>{{ t.compareHint }}</span></h4>
      <ul class="flex flex-col gap-1">
        <li v-for="row in compareRows" :key="row.item.id">
          <button
            type="button"
            class="grid w-full grid-cols-[minmax(5rem,9rem)_minmax(0,1fr)_3.5rem] items-center gap-2 rounded-md px-2 py-1 text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
            :class="row.item.id === current?.id ? 'bg-accent-subtle' : 'hover:bg-surface-secondary'"
            :aria-pressed="row.item.id === current?.id"
            :aria-label="t.compareRow(row.item.name, pct(row.r.oee), pct(row.r.availability), pct(row.r.performance), pct(row.r.quality))"
            :data-item="row.item.id"
            @click="select(row.item)"
          >
            <!-- 名稱與 OEE 之間留空白：按鈕名稱以「名稱 OEE」開頭（WCAG 2.5.3），沒有空白會黏成「SMT-182.3%」 -->
            <span class="truncate font-medium text-content-primary" :title="row.item.name">{{ row.item.name }}</span>{{ ' ' }}
            <span class="flex h-3 overflow-hidden rounded-sm bg-surface-tertiary" aria-hidden="true">
              <span :style="{ width: share(row.r.valuable, row.r.planned), background: chartPalette.good }"></span>
              <span v-for="g in GROUPS" :key="g" :style="{ width: share(row.r.groupLoss[g], row.r.planned), background: groupColor(g) }"></span>
            </span>
            <span class="text-right font-semibold tabular-nums text-content-primary">{{ pct(row.r.oee) }}</span>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import * as d3 from 'd3'
import ChartAxisPin from './ChartAxisPin.vue'
import ChartHiddenTable from './ChartHiddenTable.vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useChartScroll } from './composables/useChartScroll'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { vScrollRegion } from '../shared/scrollRegion'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { OEE_LOSSES, OEE_WORLD_CLASS, computeOee, simulateOeeImprovement, type OeeImprovements, type OeeInput, type OeeLossGroup, type OeeLossKey, type OeeStep } from './utils/oee'
import { axisRoom } from './utils/axisLabels'
import { numberText, ticksFormat } from './utils/numberText'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'

/**
 * OeeChart —— OEE（設備綜合效率）損失瀑布
 *
 * 從計畫生產時間依序扣掉六大損失：設備故障、換線調整（稼動）→ 小停機、速度降低（性能）→ 啟動不良、製程不良（品質），
 * 剩下的就是有效時間。上方列出 OEE = 稼動率 × 性能稼動率 × 良率，並與世界級水準（85%）比較；
 * 多台設備時下方並排比較，點一台看它的瀑布圖。
 */
export interface OeeChartProps {
  /** 設備 / 產線 / 班別（每筆一個瀑布圖） */
  items: OeeInput[]
  /** 目前顯示的 id（v-model:selected；不給時顯示第一筆） */
  selected?: string | null
  /** 時間單位的顯示文字（預設「分」） */
  unit?: string
  /** 目標值；false 不比較。預設世界級水準：OEE 85%、稼動率 90%、性能 95%、良率 99.9% */
  benchmark?: Partial<typeof OEE_WORLD_CLASS> | false
  width?: number
  /** 瀑布圖高度 */
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  valueFormat?: ((v: number) => string) | null
  emptyText?: string
  /** 改善模擬：各項損失減少的比例（v-model:improvements；0.25 = 減少 25%），切換設備時沿用 */
  improvements?: OeeImprovements
  /** 點損失長條（或鍵盤 Enter）打開改善模擬面板 */
  simulatable?: boolean
}

const i18n = useLocale()
const t = computed(() => i18n.value.oee)

const props = withDefaults(defineProps<OeeChartProps>(), {
  selected: undefined,
  unit: '',
  benchmark: () => ({ ...OEE_WORLD_CLASS }),
  width: 760,
  height: 300,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  valueFormat: null,
  emptyText: undefined,
  improvements: undefined,
  simulatable: true,
})

const emit = defineEmits<{
  (e: 'update:selected', id: string | null): void
  (e: 'update:improvements', improvements: OeeImprovements): void
  (e: 'select', item: OeeInput): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const uid = useId()
const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: () => (hover.value = null), marks: '[data-step]' })
/** 圖的高度：在 ChptChartFrame 裡配合外框，其他地方就是 height */
const svgHeight = useFrameHeight(props, { min: () => 180 })

const KPIS = ['oee', 'availability', 'performance', 'quality'] as const
type Kpi = (typeof KPIS)[number]
const GROUPS: OeeLossGroup[] = ['availability', 'performance', 'quality']

// ---- 選取 ----
const inner = ref<string | null>(null)
const selectedId = computed(() => (props.selected !== undefined ? props.selected : inner.value))
const current = computed(() => props.items.find((it) => it.id === selectedId.value) ?? props.items[0] ?? null)
const result = computed(() => (current.value ? computeOee(current.value) : null))
const compareRows = computed(() => props.items.map((item) => ({ item, r: computeOee(item) })))
function select(item: OeeInput) {
  inner.value = item.id
  emit('update:selected', item.id)
  emit('select', item)
}

// ---- 目標 ----
const target = (k: Kpi): number | null => (props.benchmark === false ? null : (props.benchmark[k] ?? null))
const meets = (k: Kpi) => {
  const tg = target(k)
  return tg === null || (result.value?.[k] ?? 0) >= tg - 1e-9
}
const kpiStyle = (k: Kpi) => (k === 'oee' ? { color: target(k) === null ? chartTheme.text : meets(k) ? chartTheme.success : chartTheme.warning } : undefined)

// ---- 格式 ----
const unitText = computed(() => props.unit || t.value.minutes)
/** 一位小數（100 以上取整數）；小於 1 的留兩位有效數字，不會寫成 0 */
const num = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 2, 0, Math.abs(v) >= 100 ? 0 : 1))
/** 損失寫成負的；沒有損失就是 0，不寫 −0 */
const stepValue = (s: OeeStep) => (s.kind === 'loss' && s.value > 0 ? `−${num(s.value)}` : num(s.value))
const pct = (r: number) => `${d3.format('.1~f')(r * 100)}%`
const share = (v: number, total: number) => `${total > 0 ? (v / total) * 100 : 0}%`
function stepName(s: OeeStep): string {
  return s.kind === 'total' ? t.value.totals[s.key as keyof typeof t.value.totals] : t.value.losses[s.key as keyof typeof t.value.losses]
}
const groupColor = (g: OeeLossGroup) => (g === 'availability' ? chartPalette.critical : g === 'performance' ? chartPalette.warning : chartPalette.categorical[4])
const stepColor = (s: OeeStep) => (s.kind === 'loss' ? groupColor(s.group!) : s.key === 'valuable' ? chartPalette.good : chartPalette.primary)

// ---- 版面 ----
const MY = { t: 24, b: 26 }
/** 左邊照最長的刻度留 */
const M = computed(() => ({ ...MY, r: 12, l: axisRoom(axisTicks.value.map((tk) => tk.text), 10, { min: 52, max: effectiveWidth.value * 0.35 }) }))
const n = computed(() => result.value?.steps.length ?? 0)
const svgWidth = computed(() => Math.max(effectiveWidth.value, M.value.l + M.value.r + n.value * 56))
const bandW = computed(() => (svgWidth.value - M.value.l - M.value.r) / Math.max(1, n.value))
const barX = (i: number) => M.value.l + i * bandW.value + bandW.value * 0.1
const yScale = computed(() =>
  d3
    .scaleLinear()
    .domain([0, Math.max(1, result.value?.planned ?? 1)])
    .range([svgHeight.value - MY.b, MY.t])
    .nice(),
)
const y = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))
/** 左邊的刻度：原圖與捲動時固定在左邊的那一份共用（單位寫在上面，y 是文字的中間） */
const axisTicks = computed(() => {
  const text = ticksFormat(yTicks.value, props.valueFormat)
  return [...yTicks.value.map((v) => ({ y: y(v), text: text(v) })), { y: MY.t - 13.5, text: unitText.value }]
})
const { view } = useChartScroll(containerRef, { width: () => svgWidth.value })
/** 畫面上看得到多寬：沒開 autoResize 時，容器可能比 width 還窄 */
const shownWidth = computed(() => Math.min(effectiveWidth.value, view.value[1] - view.value[0]))
/** 第 i 段開始前的高度（連接線用）：總計段從上一段的底部接過來 */
const levelBefore = (i: number) => {
  const prev = result.value!.steps[i - 1]
  return prev.kind === 'total' ? prev.to : prev.from
}

// ---- 提示 ----
const hover = ref<number | null>(null)
const vTip = useTooltipFit()
useKeepFocus()
const tipStyle = computed(() => {
  if (hover.value === null || !result.value) return {}
  const s = result.value.steps[hover.value]
  return tooltipPlacement(barX(hover.value) + bandW.value * 0.4, y(s.to), svgWidth.value, svgHeight.value)
})

// ---- 改善模擬 ----
const CUTS = [0.1, 0.25, 0.5, 1] as const
const impLocal = ref<OeeImprovements>({ ...(props.improvements ?? {}) })
watch(
  () => props.improvements,
  (v) => {
    impLocal.value = { ...(v ?? {}) }
  },
)
const activeLoss = ref<OeeLossKey | null>(null)
const simLive = ref('')
const cutOf = (k: string): number => impLocal.value[k as OeeLossKey] ?? 0
const hasImprovements = computed(() => OEE_LOSSES.some((k) => (impLocal.value[k] ?? 0) > 0))
const sim = computed(() => (current.value ? simulateOeeImprovement(current.value, impLocal.value) : null))
const isSimLoss = (s: OeeStep) => props.simulatable && s.kind === 'loss'
const signedPoints = (r: number) => d3.format('+.1f')(r * 100)
/** 開始看某項損失、模擬改善時記住是哪一台：沒選過時顯示的是第一台，資料重新排過就換成別台了 */
function hold() {
  inner.value ??= current.value?.id ?? null
}
function openLoss(k: OeeLossKey) {
  hold()
  activeLoss.value = activeLoss.value === k ? null : k
}
/** 設定某項損失要減少的比例；0 代表不改善 */
function simulate(k: OeeLossKey, fraction: number) {
  hold()
  const next: OeeImprovements = { ...impLocal.value }
  const r = Math.min(1, Math.max(0, Number(fraction) || 0))
  if (r > 0) next[k] = r
  else delete next[k]
  impLocal.value = next
  emit('update:improvements', { ...next })
  const after = current.value ? simulateOeeImprovement(current.value, next) : null
  simLive.value = after ? t.value.simApplied(t.value.losses[k], pct(r), pct(after.simulated.oee)) : ''
}
function clearImprovements() {
  if (!hasImprovements.value) return
  impLocal.value = {}
  emit('update:improvements', {})
  simLive.value = t.value.simCleared
}
/** Esc：先關面板，再清除模擬 */
function onEscape(event: KeyboardEvent) {
  if (event.defaultPrevented) return
  if (activeLoss.value) activeLoss.value = null
  else if (hasImprovements.value) clearImprovements()
  else return
  event.preventDefault()
}

defineExpose({
  /** 目前設備的計算結果 */
  result: () => result.value,
  /** 模擬某項損失減少的比例（0～1） */
  simulate,
  /** 清除所有改善模擬 */
  clearImprovements,
  /** 目前設備的模擬結果（含改善前後與差值） */
  simulation: () => sim.value,
})
</script>

<style scoped>
.oee-loss {
  cursor: pointer;
}

.oee-loss:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
}

.oee-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .oee-link:hover {
    text-decoration: underline;
  }
}

.oee-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}

</style>
