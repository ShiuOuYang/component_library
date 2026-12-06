<template>
  <div class="attribute-agreement-chart flex flex-col gap-3" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px`, maxWidth: '100%' }">
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <span v-if="ready" class="text-xs text-content-secondary" data-overview>{{ t.overview(a.parts.length, a.appraisers.length, a.trials) }}</span>
    </div>

    <div ref="containerRef" class="relative">
      <p v-if="!ready" class="py-10 text-center text-sm text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
      <div v-else class="flex flex-wrap gap-4">
        <svg
          v-for="panel in panels"
          :key="panel.key"
          :width="panelW"
          :height="props.height"
          class="block"
          role="img"
          :aria-label="panel.aria"
          :data-panel="panel.key"
        >
          <text :x="M.l" :y="12" font-size="12" font-weight="600" :style="{ fill: chartTheme.text }">{{ panel.title }}</text>
          <g aria-hidden="true">
            <template v-for="tk in yTicks" :key="tk">
              <line :x1="M.l" :x2="panelW - M.r" :y1="ys(tk)" :y2="ys(tk)" :style="{ stroke: chartTheme.grid }" />
              <text :x="M.l - 6" :y="ys(tk)" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ pct0(tk) }}</text>
            </template>
            <line v-if="props.target > yDomain[0]" :x1="M.l" :x2="panelW - M.r" :y1="ys(props.target)" :y2="ys(props.target)" stroke-dasharray="5 3" :style="{ stroke: chartPalette.critical }" data-target />
            <text v-if="props.target > yDomain[0]" :x="panelW - M.r + 4" :y="ys(props.target)" dy="0.35em" font-size="10" :style="{ fill: chartTheme.danger }">{{ t.target(pct0(props.target)) }}</text>
          </g>
          <g v-for="(it, i) in panel.items" :key="it.appraiser" :data-item="it.appraiser">
            <template v-if="it.rate">
              <line :x1="bx(i)" :x2="bx(i)" :y1="ys(it.rate.lo)" :y2="ys(it.rate.hi)" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
              <line :x1="bx(i) - 6" :x2="bx(i) + 6" :y1="ys(it.rate.lo)" :y2="ys(it.rate.lo)" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
              <line :x1="bx(i) - 6" :x2="bx(i) + 6" :y1="ys(it.rate.hi)" :y2="ys(it.rate.hi)" stroke-width="1.5" :style="{ stroke: chartTheme.text }" aria-hidden="true" />
              <circle
                :cx="bx(i)"
                :cy="ys(it.rate.rate)"
                r="5.5"
                :style="{ fill: it.rate.rate >= props.target ? chartPalette.primary : chartPalette.critical, stroke: chartTheme.surface }"
                stroke-width="1.5"
                :data-below="it.rate.rate < props.target || undefined"
              />
              <text :x="bx(i) + 9" :y="ys(it.rate.rate)" dy="0.35em" font-size="10" font-weight="600" :style="{ fill: chartTheme.text }" aria-hidden="true">{{ pct0(it.rate.rate) }}</text>
            </template>
            <text :x="bx(i)" :y="props.height - M.b + 16" text-anchor="middle" font-size="11" :style="{ fill: chartTheme.text }" aria-hidden="true">{{ clipText(it.appraiser, bandW - 4) }}</text>
          </g>
        </svg>
      </div>
    </div>

    <template v-if="ready">
      <!-- 摘要表 -->
      <div v-scroll-region class="relative overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <table class="w-full min-w-[36rem] border-collapse text-xs" data-summary>
          <caption class="mb-1 text-left text-sm font-semibold text-content-primary">{{ t.summary }}</caption>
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
            <tr v-for="r in a.byAppraiser" :key="r.appraiser" class="border-b border-stroke-light" :data-row="r.appraiser">
              <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary">{{ r.appraiser }}</th>
              <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary" data-within>{{ rateText(r.within) }}</td>
              <td class="whitespace-nowrap px-2 py-1 text-right tabular-nums" data-within-kappa><KappaCell :k="r.withinKappa" /></td>
              <template v-if="a.hasStandard">
                <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary" data-vs>{{ rateText(r.vsStandard) }}</td>
                <td class="whitespace-nowrap px-2 py-1 text-right tabular-nums" data-vs-kappa><KappaCell :k="r.vsStandardKappa" /></td>
              </template>
            </tr>
            <tr class="border-b border-stroke-light bg-surface-secondary" data-row="between">
              <th scope="row" class="px-2 py-1 text-left font-semibold text-content-primary">{{ t.between }}</th>
              <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary">{{ rateText(a.between) }}</td>
              <td class="px-2 py-1 text-right tabular-nums"><KappaCell :k="a.betweenKappa" /></td>
              <td v-if="a.hasStandard" colspan="2"></td>
            </tr>
            <tr v-if="a.hasStandard" class="bg-surface-secondary" data-row="all">
              <th scope="row" class="px-2 py-1 text-left font-semibold text-content-primary">{{ t.allVsStandard }}</th>
              <td colspan="2"></td>
              <td class="whitespace-nowrap px-2 py-1 tabular-nums text-content-primary">{{ rateText(a.allVsStandard) }}</td>
              <td class="px-2 py-1 text-right tabular-nums"><KappaCell :k="a.allVsStandardKappa" /></td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 誤判 -->
      <div v-if="a.hasStandard" v-scroll-region class="relative overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <table class="w-full border-collapse text-xs" data-misclass>
          <caption class="mb-1 text-left text-sm font-semibold text-content-primary">{{ t.misclassification }}</caption>
          <thead>
            <tr class="border-b border-stroke-default text-content-secondary">
              <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.appraiser }}</th>
              <th v-for="p in misPairs" :key="p.key" scope="col" class="px-2 py-1 text-right font-medium">{{ t.misPair(p.standard, p.rating) }}</th>
              <th scope="col" class="px-2 py-1 text-right font-medium" :title="t.mixedHint">{{ t.mixed }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in a.byAppraiser" :key="r.appraiser" class="border-b border-stroke-light">
              <th scope="row" class="px-2 py-1 text-left font-medium text-content-primary">{{ r.appraiser }}</th>
              <td v-for="p in misPairs" :key="p.key" class="px-2 py-1 text-right tabular-nums" :class="count(r, p) ? 'font-semibold text-danger' : 'text-content-tertiary'" :data-mis="`${r.appraiser}:${p.key}`">
                {{ count(r, p) }}
              </td>
              <td class="px-2 py-1 text-right tabular-nums" :class="r.mixed ? 'font-semibold text-warning' : 'text-content-tertiary'" :data-mixed="r.appraiser">{{ r.mixed }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- 零件明細 -->
      <details v-if="props.showDetails" class="rounded-md border border-stroke-light" data-details>
        <summary class="cursor-pointer px-3 py-2 text-sm font-semibold text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          {{ t.details }} <span class="ml-1 text-xs font-normal text-content-secondary">{{ t.detailsHint(problemParts) }}</span>
        </summary>
        <div v-scroll-region="t.details" class="relative overflow-x-auto border-t border-stroke-light focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
          <table class="w-full border-collapse text-xs">
            <thead>
              <tr class="border-b border-stroke-default text-content-secondary">
                <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.part }}</th>
                <th v-if="a.hasStandard" scope="col" class="px-2 py-1 text-left font-medium">{{ t.standard }}</th>
                <th v-for="ap in a.appraisers" :key="ap" scope="col" class="px-2 py-1 text-left font-medium">{{ ap }}</th>
                <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.result }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in a.details" :key="d.part" class="border-b border-stroke-light" :data-part="d.part">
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
  </div>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, ref } from 'vue'
import * as d3 from 'd3'
import { chartPalette, chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { analyzeAgreement, kappaLevel, type AgreementRate, type AppraiserAgreement, type PartAgreement } from './utils/attributeAgreement'
import { useLocale } from '../shared/config'
import { clipText } from '../shared/textClip'
import { vScrollRegion } from '../shared/scrollRegion'

/**
 * AttributeAgreementChart —— 屬性一致性分析（目視檢查、良 / 不良判定的量測系統分析）
 *
 * 兩張圖：評估者內（自己前後一致嗎）與評估者 vs 標準（判得對嗎），每位評估者一個點與 95% 信賴區間，虛線是目標；
 * 下方是摘要表（含評估者之間、所有評估者 vs 標準與 Kappa）、誤判明細與零件明細。
 */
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
  width: 760,
  height: 260,
  autoResize: false,
  debounceDelay: 100,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'chart-resize', size: { width: number; height: number }): void
}>()

const containerRef = ref<HTMLElement | null>(null)
const { effectiveWidth } = useAutoResize(containerRef, props, (s) => emit('chart-resize', s))

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim())
const a = computed(() =>
  analyzeAgreement(
    props.data.map((r) => ({ part: str(r[props.part]), appraiser: str(r[props.appraiser]), rating: str(r[props.rating]), standard: str(r[props.standard]) || null })),
    props.categories,
  ),
)
const ready = computed(() => a.value.parts.length > 0 && a.value.appraisers.length > 0)

// ---- 圖 ----
// 右側留白放目標線的標籤（放在繪圖區裡會和最右邊的點標籤重疊）
const M = { l: 40, r: 64, t: 26, b: 26 }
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
  const w = Math.max(effectiveWidth.value, 280)
  return panels.value.length > 1 && w >= 560 ? (w - 16) / 2 : w
})
const bandW = computed(() => (panelW.value - M.l - M.r) / Math.max(1, a.value.appraisers.length))
const bx = (i: number) => M.l + bandW.value * (i + 0.5)
const yDomain = computed<[number, number]>(() => {
  const lows = a.value.byAppraiser.flatMap((r) => [r.within?.lo, r.vsStandard?.lo]).filter((v): v is number => typeof v === 'number')
  const lo = Math.min(props.target, ...lows)
  return [Math.max(0, Math.floor(lo * 10) / 10 - 0.05), 1]
})
const yScale = computed(() => d3.scaleLinear().domain(yDomain.value).range([props.height - M.b, M.t]))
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

defineExpose({
  /** 完整的分析結果 */
  analysis: () => a.value,
})
</script>
