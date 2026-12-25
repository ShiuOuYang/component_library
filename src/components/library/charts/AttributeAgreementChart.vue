<template>
  <div class="attribute-agreement-chart flex flex-col gap-3 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="ready" class="text-xs text-content-secondary" data-overview>{{ t.overview(a.parts.length, a.appraisers.length, a.trials) }}</span>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!ready" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <div v-else class="flex flex-wrap gap-4">
        <div v-for="panel in panels" :key="panel.key" class="relative">
        <svg
          :width="panelW"
          :height="svgHeight"
          class="aa-svg block"
          role="img"
          tabindex="0"
          :aria-label="panel.aria"
          :aria-description="t.keyHint"
          :data-panel="panel.key"
          @keydown="onKeydown($event, panel.key)"
          @blur="clearHover"
          @mouseleave="clearHover"
        >
          <text :x="sideLabel ? M.l : 0" :y="12" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ panel.title }}</text>
          <!-- 圖窄時目標線的說明寫在標題下面，右邊不留空 -->
          <g v-if="!sideLabel && props.target > yDomain[0]" aria-hidden="true" data-target-legend>
            <line x1="0" x2="16" y1="23" y2="23" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" />
            <text x="20" y="23" dy="0.35em" font-size="10" :style="{ fill: chartTheme.danger }">{{ t.target(pct0(props.target)) }}</text>
          </g>
          <!-- 已選與滑過的評估者底色 -->
          <rect
            v-if="selIndex !== null"
            :x="bx(selIndex) - bandW / 2"
            :y="M.t"
            :width="bandW"
            :height="svgHeight - M.t"
            :style="{ fill: chartPalette.primary }"
            fill-opacity="0.1"
            pointer-events="none"
            data-selected-band
          />
          <rect
            v-if="hover && hover.index !== selIndex"
            :x="bx(hover.index) - bandW / 2"
            :y="M.t"
            :width="bandW"
            :height="svgHeight - M.t"
            :style="{ fill: chartTheme.text }"
            fill-opacity="0.05"
            pointer-events="none"
            data-hover-band
          />
          <g aria-hidden="true">
            <template v-for="tk in yTicks" :key="tk">
              <line :x1="M.l" :x2="panelW - M.r" :y1="ys(tk)" :y2="ys(tk)" :style="{ stroke: chartTheme.grid }" />
              <text :x="M.l - 6" :y="ys(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ pct0(tk) }}</text>
            </template>
            <line v-if="props.target > yDomain[0]" :x1="M.l" :x2="panelW - M.r" :y1="ys(props.target)" :y2="ys(props.target)" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" data-target />
            <text v-if="sideLabel && props.target > yDomain[0]" :x="panelW - M.r + 4" :y="ys(props.target)" dy="0.35em" font-size="10" :style="{ fill: chartTheme.danger }">{{ t.target(pct0(props.target)) }}</text>
          </g>
          <g v-for="(it, i) in panel.items" :key="it.appraiser" :data-item="it.appraiser" :opacity="selIndex !== null && selIndex !== i ? 0.35 : 1">
            <template v-if="it.rate">
              <line :x1="bx(i)" :x2="bx(i)" :y1="ys(it.rate.lo)" :y2="ys(it.rate.hi)" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
              <line :x1="bx(i) - 6" :x2="bx(i) + 6" :y1="ys(it.rate.lo)" :y2="ys(it.rate.lo)" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
              <line :x1="bx(i) - 6" :x2="bx(i) + 6" :y1="ys(it.rate.hi)" :y2="ys(it.rate.hi)" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
              <circle
                :cx="bx(i)"
                :cy="ys(it.rate.rate)"
                :r="hover && hover.index === i ? 7 : 5.5"
                :style="{ fill: it.rate.rate >= props.target ? chartPalette.primary : chartPalette.critical, stroke: selIndex === i ? chartTheme.text : chartTheme.surface }"
                :stroke-width="selIndex === i ? 2 : 1.5"
                :data-below="it.rate.rate < props.target || undefined"
              />
              <text :x="bx(i) + (rateOnRight(i) ? 9 : -9)" :y="ys(it.rate.rate)" dy="0.35em" :text-anchor="rateOnRight(i) ? 'start' : 'end'" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }" aria-hidden="true">{{ pct0(it.rate.rate) }}</text>
            </template>
            <text
              v-bind="bandNameAttrs(names.tilted, bx(i), svgHeight - M.b, 16)"
              font-size="11"
              :font-weight="selIndex === i || (hover && hover.index === i) ? 600 : 400"
              :style="{ fill: chartTheme.text }"
              aria-hidden="true"
            ><title v-if="names.full[i]">{{ names.full[i] }}</title>{{ names.texts[i] }}</text>
            <!-- 滑鼠感應區：整欄 -->
            <rect
              :x="bx(i) - bandW / 2"
              :y="M.t"
              :width="bandW"
              :height="svgHeight - M.t"
              fill="transparent"
              class="cursor-pointer"
              :data-band="it.appraiser"
              @mouseenter="setHover(panel.key, i)"
              @click="toggleSelected(i)"
            />
          </g>
        </svg>
        <slot v-if="hover && hover.panel === panel.key" name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="!!tooltipData">
          <div
            v-if="tooltipData && props.enableTooltip"
            v-tip
            class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
            role="tooltip"
            :style="tooltipStyle"
            data-tooltip
            data-export-ignore
          >
            <div class="font-semibold text-content-primary">{{ tooltipData.row.appraiser }}</div>
            <div class="tabular-nums text-content-secondary">{{ t.within }} {{ rateText(tooltipData.row.within) }}</div>
            <div v-if="a.hasStandard" class="tabular-nums text-content-secondary">{{ t.vsStandard }} {{ rateText(tooltipData.row.vsStandard) }}</div>
            <div class="tabular-nums text-content-secondary">{{ t.kappa }} {{ kappaText(tooltipData.panel === 'standard' ? tooltipData.row.vsStandardKappa : tooltipData.row.withinKappa) }}</div>
            <div v-if="tooltipData.misTotal || tooltipData.row.mixed" class="text-content-tertiary">{{ issueText(tooltipData.row) }}</div>
            <div v-if="tooltipData.rate && tooltipData.rate.rate < props.target" class="text-danger" data-tooltip-below>{{ t.belowTarget(pct0(props.target)) }}</div>
          </div>
        </slot>
        </div>
      </div>
    </div>

    <template v-if="ready">
      <!-- 摘要表 -->
      <div v-scroll-region.pin class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <table class="w-full whitespace-nowrap border-collapse text-xs" data-summary>
          <caption class="mb-1 text-left text-sm font-semibold text-content-primary"><span class="sticky left-0 inline-block">{{ t.summary }}</span></caption>
          <thead>
            <tr class="border-b border-stroke-default text-content-secondary">
              <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.appraiser }}</th>
              <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.within }}</th>
              <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.kappa }}</th>
              <template v-if="a.hasStandard">
                <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.vsStandard }}</th>
                <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.kappa }}</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in a.byAppraiser"
              :key="r.appraiser"
              class="border-b border-stroke-light"
              :class="selRow === r ? 'bg-accent-subtle' : ''"
              :data-row="r.appraiser"
              :data-selected="selRow === r || undefined"
            >
              <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary" :class="{ 'bg-accent-subtle': selRow === r }">
                <button type="button" class="aa-link aa-row-pick touch-target" :aria-pressed="selRow === r" :data-pick="r.appraiser" @click="toggleSelectedName(r.appraiser)">{{ r.appraiser }}</button>
              </th>
              <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary" data-within>{{ rateText(r.within) }}</td>
              <td class="whitespace-nowrap px-2 py-1 text-right tabular-nums" data-within-kappa><KappaCell :k="r.withinKappa" /></td>
              <template v-if="a.hasStandard">
                <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary" data-vs>{{ rateText(r.vsStandard) }}</td>
                <td class="whitespace-nowrap px-2 py-1 text-right tabular-nums" data-vs-kappa><KappaCell :k="r.vsStandardKappa" /></td>
              </template>
            </tr>
            <tr class="border-b border-stroke-light bg-surface-secondary" data-row="between">
              <th scope="row" class="bg-surface-secondary px-2 py-1 text-left font-semibold text-content-primary">{{ t.between }}</th>
              <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary">{{ rateText(a.between) }}</td>
              <td class="px-2 py-1 text-right tabular-nums"><KappaCell :k="a.betweenKappa" /></td>
              <td v-if="a.hasStandard" colspan="2"></td>
            </tr>
            <tr v-if="a.hasStandard" class="bg-surface-secondary" data-row="all">
              <th scope="row" class="bg-surface-secondary px-2 py-1 text-left font-semibold text-content-primary">{{ t.allVsStandard }}</th>
              <td colspan="2"></td>
              <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary">{{ rateText(a.allVsStandard) }}</td>
              <td class="px-2 py-1 text-right tabular-nums"><KappaCell :k="a.allVsStandardKappa" /></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 誤判 -->
      <div v-if="a.hasStandard" v-scroll-region.pin class="chart-scroller relative grid grid-cols-1 overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <table class="w-full whitespace-nowrap border-collapse text-xs" data-misclass>
          <caption class="mb-1 text-left text-sm font-semibold text-content-primary"><span class="sticky left-0 inline-block">{{ t.misclassification }}</span></caption>
          <thead>
            <tr class="border-b border-stroke-default text-content-secondary">
              <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.appraiser }}</th>
              <th v-for="p in misPairs" :key="p.key" scope="col" class="px-2 py-1 text-right font-medium">{{ t.misPair(p.standard, p.rating) }}</th>
              <th scope="col" class="px-2 py-1 text-right font-medium" :title="t.mixedHint">{{ t.mixed }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in a.byAppraiser" :key="r.appraiser" class="border-b border-stroke-light" :class="selRow === r ? 'bg-accent-subtle' : ''" :data-mis-row="r.appraiser" :data-selected="selRow === r || undefined">
              <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary" :class="{ 'bg-accent-subtle': selRow === r }">{{ r.appraiser }}</th>
              <td v-for="p in misPairs" :key="p.key" class="px-2 py-1 text-right tabular-nums" :class="count(r, p) ? 'font-semibold text-danger' : 'text-content-tertiary'" :data-mis="`${r.appraiser}:${p.key}`">
                {{ count(r, p) }}
              </td>
              <td class="px-2 py-1 text-right tabular-nums" :class="r.mixed ? 'font-semibold text-warning' : 'text-content-tertiary'" :data-mixed="r.appraiser">{{ r.mixed }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 放在表格下方：點表格裡的名字時，那一列不會往下掉 -->
      <p v-if="selRow" class="flex flex-wrap items-center gap-1 text-xs tabular-nums text-content-secondary pointer-coarse:gap-y-2" data-selected-text>
        {{ t.selectedAppraiser(selRow.appraiser) }}
        <button type="button" class="aa-link touch-target" data-export-ignore data-clear-selection @click="setSelected(null)">{{ t.clear }}</button>
      </p>

      <!-- 零件明細 -->
      <details v-if="props.showDetails" class="rounded-md border border-stroke-light" :open="detailsOpen" data-details @toggle="onDetailsToggle">
        <summary class="cursor-pointer px-3 py-2 text-sm font-semibold text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          {{ t.details }} <span class="ml-1 text-xs font-normal text-content-secondary">{{ t.detailsHint(problemParts) }}</span>
        </summary>
        <div v-if="selRow" class="flex flex-wrap items-center gap-2 border-t border-stroke-light px-3 py-1.5 text-xs text-content-secondary">
          <label class="inline-flex cursor-pointer items-center gap-1.5">
            <input v-model="onlyProblems" type="checkbox" data-only-problems />
            {{ t.onlyProblems(selRow.appraiser) }}
          </label>
          <span class="tabular-nums" data-problem-count>{{ t.problemCount(problemPartsOf(selRow.appraiser).length) }}</span>
        </div>
        <div v-scroll-region.pin="t.details" class="chart-scroller relative grid grid-cols-1 overflow-x-auto border-t border-stroke-light focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          <table class="w-full whitespace-nowrap border-collapse text-xs">
            <thead>
              <tr class="border-b border-stroke-default text-content-secondary">
                <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.part }}</th>
                <th v-if="a.hasStandard" scope="col" class="px-2 py-1 text-left font-medium">{{ t.standard }}</th>
                <th
                  v-for="ap in a.appraisers"
                  :key="ap"
                  scope="col"
                  class="px-2 py-1 text-left font-medium"
                  :class="selRow?.appraiser === ap ? 'text-content-primary underline decoration-2 underline-offset-4' : ''"
                  :data-col-selected="selRow?.appraiser === ap || undefined"
                >{{ ap }}</th>
                <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.result }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in shownDetails" :key="d.part" class="border-b border-stroke-light" :data-part="d.part">
                <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary">{{ d.part }}</th>
                <td v-if="a.hasStandard" class="px-2 py-1 text-content-primary">{{ d.standard ?? t.na }}</td>
                <td v-for="ap in a.appraisers" :key="ap" class="px-2 py-1" :class="cellClass(d, ap)">{{ d.ratings[ap].join(' / ') || t.na }}</td>
                <td class="px-2 py-1 font-medium" :class="d.allCorrect === false ? 'text-danger' : d.allAgree ? 'text-success' : 'text-warning'" :data-result="d.part">
                  {{ d.allCorrect === false && d.allAgree ? t.wrong : d.allAgree ? t.allAgree : t.disagree }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </template>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, ref, watch } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { MIN_CHART_WIDTH, useAutoResize } from './composables/useAutoResize'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { useFrameHeight } from './composables/useFrameHeight'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { usePresent } from './composables/usePresent'
import { bandNameAttrs, bandNames } from './utils/axisLabels'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { analyzeAgreement, kappaLevel, type AgreementRate, type AppraiserAgreement, type PartAgreement } from './utils/attributeAgreement'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { isShortcut } from '../shared/typing'
import { minOf } from './utils/extent'

/**
 * AttributeAgreementChart —— 屬性一致性分析（目視檢查、良 / 不良判定的量測系統分析）
 *
 * 兩張圖：評估者內（自己前後一致嗎）與評估者 vs 標準（判得對嗎），每位評估者一個點與 95% 信賴區間，虛線是目標；
 * 下方是摘要表（含評估者之間、所有評估者 vs 標準與 Kappa）、誤判明細與零件明細。
 *
 * 互動：滑過一欄顯示該評估者的一致率、Kappa 與誤判次數；點一下（或摘要表的名字）選取該評估者，
 * 兩張圖與表格同步標示，零件明細可只看他有問題的零件。鍵盤 ←→ 切換、Enter 選取、Esc 清除。
 */

/** tooltip slot 的資料 */
export interface AttributeAgreementTooltip {
  /** 滑過的圖：within 評估者內、standard 評估者 vs 標準 */
  panel: string
  row: AppraiserAgreement
  /** 這張圖上的一致率 */
  rate: AgreementRate | null
  /** 誤判總次數（有標準時） */
  misTotal: number
}
export interface AttributeAgreementChartProps {
  /** 每一列是一次判定 */
  data: Record<string, unknown>[]
  /** 零件欄位 */
  part?: string
  /** 評估者欄位 */
  appraiser?: string
  /** 判定結果欄位 */
  rating?: string
  /** 標準答案欄位（沒有標準時只分析評估者內與之間） */
  standard?: string
  /** 類別順序（例如 ['OK', 'NG']） */
  categories?: string[]
  /** 一致率目標（0 ~ 1），低於目標的點以紅色標示 */
  target?: number
  showDetails?: boolean
  /** 已選的評估者（v-model:selected） */
  selected?: string | null
  enableTooltip?: boolean
  width?: number
  height?: number
  autoResize?: boolean
  debounceDelay?: number
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.attrAgreement)

const props = withDefaults(defineProps<AttributeAgreementChartProps>(), {
  part: 'part',
  appraiser: 'appraiser',
  rating: 'rating',
  standard: 'standard',
  categories: undefined,
  target: 0.9,
  showDetails: true,
  selected: null,
  enableTooltip: true,
  width: 760,
  height: 260,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  /** 滑過某位評估者（離開時為 null） */
  (e: 'appraiser-hover', row: AppraiserAgreement | null): void
  /** 點某位評估者 */
  (e: 'appraiser-click', row: AppraiserAgreement): void
  (e: 'update:selected', appraiser: string | null): void
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))
useTouchHover(containerRef, { clear: clearHover, marks: '[data-band]' })

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())
const a = computed(() =>
  analyzeAgreement(
    props.data.map((r) => ({ part: str(r[props.part]), appraiser: str(r[props.appraiser]), rating: str(r[props.rating]), standard: str(r[props.standard]) || null })),
    props.categories,
  ),
)
const ready = computed(() => a.value.parts.length > 0 && a.value.appraisers.length > 0)

// ---- 圖 ----
const panels = computed(() => {
  const mk = (key: string, title: string, pick: (r: AppraiserAgreement) => AgreementRate | null) => {
    const items = a.value.byAppraiser.map((r) => ({ appraiser: r.appraiser, rate: pick(r) }))
    const aria = t.value.panelLabel(
      title,
      items
        .map((it) => (it.rate ? t.value.item(it.appraiser, pct0(it.rate.rate), pct0(it.rate.lo), pct0(it.rate.hi)) : `${it.appraiser} ${t.value.na}`))
        .join(t.value.listSep),
    )
    return { key, title, items, aria }
  }
  const out = [mk('within', t.value.within, (r) => r.within)]
  if (a.value.hasStandard) out.push(mk('standard', t.value.vsStandard, (r) => r.vsStandard))
  return out
})
const panelW = computed(() => {
  const w = Math.max(MIN_CHART_WIDTH, effectiveWidth.value)
  return panels.value.length > 1 && w >= 560 ? (w - 16) / 2 : w
})
/** 兩張圖放不下一排時上下排 */
const panelRows = computed(() => (panelW.value < effectiveWidth.value ? 1 : panels.value.length))
/** 圖區總高：在 ChptChartFrame 裡放得下時長高；底下還有明細表，不縮短 */
const plotArea = useFrameHeight(props, { natural: () => props.height * panelRows.value, min: () => props.height * panelRows.value })
const svgHeight = computed(() => plotArea.value / panelRows.value)
/** 目標線的標籤放右側留白（放在繪圖區裡會和最右邊的點標籤重疊）；圖窄時寫到標題下面，寬度留給圖 */
const sideLabel = computed(() => panelW.value >= 360)
const LEFT = 40
const right = computed(() => (sideLabel.value ? 64 : 12))
const bandW = computed(() => (panelW.value - LEFT - right.value) / Math.max(1, a.value.appraisers.length))
const bx = (i: number) => LEFT + bandW.value * (i + 0.5)
/** 評估者的名字：放不下時斜著寫 */
const names = computed(() => bandNames(a.value.appraisers.map((text, i) => ({ at: bx(i), text, width: bandW.value })), { fontSize: 11, left: 0, chartHeight: svgHeight.value, flat: 26 }))
const M = computed(() => ({ l: LEFT, r: right.value, t: sideLabel.value ? 26 : 40, b: names.value.height }))
/** 一致率寫在點的右邊；最右邊那一欄放不下時寫左邊 */
const rateOnRight = (i: number) => bx(i) + 37 <= panelW.value
const yDomain = computed<[number, number]>(() => {
  const lows = a.value.byAppraiser.flatMap((r) => [r.within?.lo, r.vsStandard?.lo]).filter((v): v is number => typeof v === 'number')
  const lo = minOf(lows, props.target)
  return [Math.max(0, Math.floor(lo * 10) / 10 - 0.05), 1]
})
const yScale = computed(() => d3.scaleLinear().domain(yDomain.value).range([svgHeight.value - M.value.b, M.value.t]))
const ys = (v: number) => yScale.value(v)
const yTicks = computed(() => yScale.value.ticks(5))

// ---- 文字 ----
const pct0 = (v: number) => d3.format('.0%')(v)
const pct1 = (v: number) => d3.format('.1%')(v)
const rateText = (r: AgreementRate | null) => (r ? t.value.rate(pct1(r.rate), t.value.matched(r.matched, r.inspected), pct1(r.lo), pct1(r.hi)) : t.value.na)

/** Kappa 與判讀 */
const KappaCell = defineComponent({
  props: { k: { type: Number, required: true } },
  setup(p) {
    return () => {
      const level = kappaLevel(p.k)
      if (!level) return h('span', { class: 'text-content-tertiary' }, t.value.na)
      const cls = level === 'excellent' ? 'text-success' : level === 'acceptable' ? 'text-content-primary' : 'text-danger'
      return h('span', { class: cls, 'data-level': level }, [d3.format('.3f')(p.k), h('span', { class: 'ml-1 text-content-secondary' }, t.value.levels[level])])
    }
  },
})

// ---- 誤判 ----
const misPairs = computed(() => {
  const out: { key: string; standard: string; rating: string }[] = []
  for (const s of a.value.categories)
    for (const r of a.value.categories) {
      if (s === r) continue
      if (a.value.byAppraiser.some((x) => x.misclassified[s]?.[r])) out.push({ key: `${s}>${r}`, standard: s, rating: r })
    }
  return out
})
const count = (r: AppraiserAgreement, p: { standard: string; rating: string }) => r.misclassified[p.standard]?.[p.rating] ?? 0
const problemParts = computed(() => a.value.details.filter((d) => !d.allAgree || d.allCorrect === false).length)
function cellClass(d: PartAgreement, ap: string): string {
  const list = d.ratings[ap]
  if (d.standard !== null && list.some((v) => v !== d.standard)) return 'bg-danger-subtle text-danger-on-subtle'
  if (list.some((v) => v !== list[0])) return 'bg-warning-subtle text-warning-on-subtle'
  return 'text-content-primary'
}

// ---- 互動：滑過、選取、鍵盤 ----
const hoverPanel = ref<string | null>(null)
const hoverIndex = useItemCursor(() => a.value.appraisers, clearHover)
const hover = computed(() => (hoverPanel.value === null || hoverIndex.value === null ? null : { panel: hoverPanel.value, index: hoverIndex.value }))
/** 換資料後選取的人不在了：不算，但先留著，資料回來時恢復 */
const sel = usePresent(ref<string | null>(props.selected), () => a.value.appraisers)
watch(
  () => props.selected,
  (v) => (sel.value = v),
)
const selIndex = computed(() => {
  const i = sel.value === null ? -1 : a.value.appraisers.indexOf(sel.value)
  return i < 0 ? null : i
})
const selRow = computed(() => (selIndex.value === null ? null : a.value.byAppraiser[selIndex.value]))
const lastAction = ref('')

function setHover(panel: string, index: number): void {
  const prev = hover.value
  if (prev && prev.panel === panel && prev.index === index) return
  hoverPanel.value = panel
  hoverIndex.value = index
  emit('appraiser-hover', a.value.byAppraiser[index])
}
function clearHover(): void {
  if (hoverPanel.value === null) return
  hoverPanel.value = null
  hoverIndex.value = null
  emit('appraiser-hover', null)
}
function setSelected(name: string | null): void {
  sel.value = name
  emit('update:selected', name)
  lastAction.value = name === null ? t.value.cleared : t.value.selectedAppraiser(name)
  if (name === null) onlyProblems.value = false
}
function toggleSelected(index: number): void {
  const row = a.value.byAppraiser[index]
  if (!row) return
  emit('appraiser-click', row)
  setSelected(selIndex.value === index ? null : row.appraiser)
}
function toggleSelectedName(name: string): void {
  toggleSelected(a.value.appraisers.indexOf(name))
}
function onKeydown(e: KeyboardEvent, panel: string): void {
  if (isShortcut(e)) return
  const n = a.value.appraisers.length
  if (!n) return
  const cur = hover.value?.panel === panel ? hover.value.index : selIndex.value
  let next: number | null = null
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = cur === null ? 0 : Math.min(n - 1, cur + 1)
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = cur === null ? 0 : Math.max(0, cur - 1)
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = n - 1
  else if (e.key === 'Enter' || e.key === ' ') {
    if (cur === null) return
    e.preventDefault()
    toggleSelected(cur)
    return
  } else if (e.key === 'Escape') {
    if (hover.value) clearHover()
    else if (sel.value !== null) setSelected(null)
    else return
    e.preventDefault()
    return
  } else return
  e.preventDefault()
  setHover(panel, next)
  lastAction.value = ''
}
const misTotalOf = (r: AppraiserAgreement) => Object.values(r.misclassified).reduce((s, m) => s + Object.values(m).reduce((x, y) => x + y, 0), 0)
const tooltipData = computed<AttributeAgreementTooltip | null>(() => {
  const h0 = hover.value
  const row = h0 ? a.value.byAppraiser[h0.index] : null
  if (!h0 || !row) return null
  return { panel: h0.panel, row, rate: h0.panel === 'standard' ? row.vsStandard : row.within, misTotal: misTotalOf(row) }
})
const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const d = tooltipData.value
  if (!d || !hover.value) return {}
  const y = d.rate ? ys(d.rate.rate) : svgHeight.value / 2
  return tooltipPlacement(bx(hover.value.index), y, panelW.value, svgHeight.value)
})
const kappaText = (k: number) => {
  const level = kappaLevel(k)
  return level ? `${d3.format('.3f')(k)} ${t.value.levels[level]}` : t.value.na
}
function issueText(r: AppraiserAgreement): string {
  const parts: string[] = []
  const mis = misTotalOf(r)
  if (mis) parts.push(t.value.misTotal(mis))
  if (r.mixed) parts.push(t.value.mixedCount(r.mixed))
  return parts.join(t.value.listSep)
}
const liveText = computed(() => {
  const d = tooltipData.value
  if (d) {
    const bits = [`${t.value.within} ${rateText(d.row.within)}`]
    if (a.value.hasStandard) bits.push(`${t.value.vsStandard} ${rateText(d.row.vsStandard)}`)
    const issue = issueText(d.row)
    if (issue) bits.push(issue)
    return t.value.panelLabel(d.row.appraiser, bits.join(t.value.listSep))
  }
  return lastAction.value
})

// ---- 零件明細：只看已選評估者有問題的零件 ----
const onlyProblems = ref(false)
const detailsOpen = ref(false)
function onDetailsToggle(e: Event): void {
  detailsOpen.value = (e.target as HTMLDetailsElement).open
}
function partHasProblem(d: PartAgreement, ap: string): boolean {
  const list = d.ratings[ap] ?? []
  if (!list.length) return false
  if (d.standard !== null && list.some((v) => v !== d.standard)) return true
  return list.some((v) => v !== list[0])
}
const problemPartsOf = (ap: string) => a.value.details.filter((d) => partHasProblem(d, ap))
const shownDetails = computed(() => (onlyProblems.value && selRow.value ? problemPartsOf(selRow.value.appraiser) : a.value.details))
watch(onlyProblems, (v) => {
  if (v) detailsOpen.value = true
})

defineExpose({
  /** 完整的分析結果 */
  analysis: () => a.value,
  /** 某位評估者的結果；沒有這個人時為 null */
  appraiser: (name: string) => a.value.byAppraiser.find((r) => r.appraiser === name) ?? null,
})
</script>

<style scoped>
.aa-svg:focus {
  outline: none;
}
.aa-svg:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 2px;
  border-radius: 4px;
}
.aa-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}
@media (hover: hover) and (pointer: fine) {
  .aa-link:hover {
    text-decoration: underline;
  }
}
.aa-row-pick {
  padding: 0;
  color: inherit;
  font-weight: inherit;
  text-align: left;
}
.aa-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
  border-radius: 2px;
}
</style>
