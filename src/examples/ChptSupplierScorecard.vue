<template>
  <section class="supplier-scorecard flex flex-col gap-3 text-sm" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h3 :id="`${uid}-title`" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <span v-if="periodLabel" class="text-xs text-content-secondary">{{ t.period(periodLabel) }}</span>
      <ul class="ml-auto flex flex-wrap gap-1.5" data-grades>
        <li v-for="g in GRADES" :key="g" :class="[BADGE, GRADE_BADGE[g]]" :data-grade-count="g">{{ t.gradeCount(g, counts[g]) }}</li>
      </ul>
    </div>

    <!-- 權重 -->
    <fieldset v-if="!props.readonly" class="flex min-w-0 flex-wrap items-end gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-weights>
      <legend class="px-1 text-xs font-semibold text-content-secondary">{{ t.weights }}</legend>
      <div v-for="k in SCORE_KEYS" :key="k" class="w-32">
        <ChptInputNumber size="sm" :label="t.keys[k]" :model-value="weights[k]" :min="0" :max="100" :step="5" unit="%" full-width :data-weight="k" @update:model-value="(v) => setWeight(k, v ?? 0)" />
      </div>
      <span class="pb-2 text-xs tabular-nums" :class="weightSum === 100 ? 'text-content-secondary' : 'text-warning-on-subtle'" data-weight-sum>{{ t.weightSum(weightSum) }}</span>
    </fieldset>

    <p v-if="!props.suppliers.length" class="rounded-lg border border-dashed border-stroke-default p-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative overflow-x-auto rounded-lg border border-stroke-light">
      <table class="min-w-full border-collapse text-xs">
        <caption class="sr-only">{{ props.title || t.title }}</caption>
        <thead class="whitespace-nowrap bg-surface-secondary text-left text-content-secondary">
          <tr>
            <th scope="col" class="px-2 py-2 text-right font-medium">{{ t.cols.rank }}</th>
            <th scope="col" class="px-2 py-2 font-medium">{{ t.cols.supplier }}</th>
            <th scope="col" class="px-2 py-2 text-right font-medium">{{ t.cols.total }}</th>
            <th scope="col" class="px-2 py-2 text-right font-medium">{{ t.cols.delta }}</th>
            <th v-for="k in SCORE_KEYS" :key="k" scope="col" class="px-2 py-2 text-right font-medium">{{ t.keys[k] }}</th>
            <th scope="col" class="px-2 py-2 font-medium">{{ t.cols.trend }}</th>
            <th scope="col" class="px-2 py-2 font-medium">{{ t.cols.status }}</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="s in scored" :key="s.id">
            <tr class="border-t border-stroke-light" :class="{ 'bg-surface-secondary': open === s.id }" :data-supplier="s.id" :data-grade="s.grade ?? 'none'">
              <td class="px-2 py-1.5 text-right tabular-nums text-content-secondary">{{ s.rank }}</td>
              <th scope="row" class="min-w-32 whitespace-nowrap px-2 py-1.5 text-left font-normal">
                <button
                  type="button"
                  class="touch-target inline-flex items-center gap-1 rounded text-left font-semibold text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                  :aria-expanded="open === s.id"
                  :aria-controls="`${uid}-d-${s.id}`"
                  data-open
                  @click="open = open === s.id ? null : s.id"
                >
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">{{ open === s.id ? 'expand_less' : 'expand_more' }}</span>{{ s.name }}
                </button>
                <span v-if="s.category" class="block pl-5 text-content-tertiary">{{ s.category }}</span>
              </th>
              <td class="whitespace-nowrap px-2 py-1.5 text-right">
                <span class="mr-1 font-semibold tabular-nums text-content-primary" data-total>{{ fmt(s.latest?.total ?? null) }}</span>
                <span v-if="s.grade" :class="[BADGE, GRADE_BADGE[s.grade]]">{{ s.grade }}</span>
              </td>
              <td class="whitespace-nowrap px-2 py-1.5 text-right tabular-nums" :class="deltaClass(s.delta)" data-delta>
                <span v-if="s.delta !== null" :aria-label="t.deltaLabel(fmtSigned(s.delta))">{{ s.delta > 0 ? '▲' : s.delta < 0 ? '▼' : '–' }} {{ fmt(Math.abs(s.delta)) }}</span>
                <span v-else class="text-content-tertiary">—</span>
              </td>
              <td v-for="k in SCORE_KEYS" :key="k" class="px-2 py-1.5 text-right tabular-nums" :class="scoreClass(s.latest?.scores[k] ?? null)" :data-score="k">
                {{ fmt(s.latest?.scores[k] ?? null) }}
              </td>
              <td class="px-2 py-1.5">
                <svg width="72" height="22" role="img" :aria-label="t.trend(s.history.map((h) => `${h.period} ${fmt(h.total)}`).join(t.listSep))" data-spark>
                  <line x1="0" x2="72" :y1="sparkY(cfg.thresholds.C)" :y2="sparkY(cfg.thresholds.C)" stroke-dasharray="2 2" :style="{ stroke: chartTheme.grid }" />
                  <polyline :points="sparkPoints(s)" fill="none" stroke-width="1.5" :style="{ stroke: chartTheme.accent }" />
                  <circle v-if="s.latest?.total !== null && s.latest" :cx="70" :cy="sparkY(s.latest.total!)" r="2.5" :style="{ fill: chartTheme.accent }" />
                </svg>
              </td>
              <td class="whitespace-nowrap px-2 py-1.5">
                <span v-if="s.needsImprovement" :class="[BADGE, 'bg-danger-subtle text-danger-on-subtle']" data-improve>{{ t.needsImprovement }}</span>
              </td>
            </tr>
            <tr v-if="open === s.id" :id="`${uid}-d-${s.id}`" class="bg-surface-secondary" data-detail>
              <td :colspan="5 + SCORE_KEYS.length + 1" class="px-3 pb-3">
                <table class="min-w-full text-xs tabular-nums">
                  <caption class="py-1 text-left text-xs font-semibold text-content-secondary">{{ t.detailTitle(s.name) }}</caption>
                  <thead class="text-content-secondary">
                    <tr>
                      <th scope="col" class="px-2 py-1 text-left font-medium">{{ t.cols.period }}</th>
                      <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.raw.quality }}</th>
                      <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.raw.delivery }}</th>
                      <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.keys.cost }}</th>
                      <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.keys.service }}</th>
                      <th scope="col" class="px-2 py-1 text-right font-medium">{{ t.cols.total }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(h, i) in s.history" :key="h.period" class="border-t border-stroke-light">
                      <th scope="row" class="px-2 py-1 text-left font-normal text-content-primary">{{ h.period }}</th>
                      <td class="px-2 py-1 text-right text-content-primary">{{ rawQuality(s.id, i) }}</td>
                      <td class="px-2 py-1 text-right text-content-primary">{{ rawDelivery(s.id, i) }}</td>
                      <td class="px-2 py-1 text-right text-content-primary">{{ fmt(h.scores.cost) }}</td>
                      <td class="px-2 py-1 text-right text-content-primary">{{ fmt(h.scores.service) }}</td>
                      <td class="px-2 py-1 text-right font-semibold text-content-primary">
                        {{ fmt(h.total) }} <span v-if="gradeOf(h.total, cfg.thresholds)" class="font-normal text-content-secondary">{{ gradeOf(h.total, cfg.thresholds) }}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <p class="text-xs text-content-tertiary">{{ t.legend(cfg.thresholds.A, cfg.thresholds.B, cfg.thresholds.C) }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import { chartTheme } from '@/components/library/charts/chartTheme'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  DEFAULT_SCORE_CONFIG,
  SCORE_KEYS,
  gradeCounts,
  gradeOf,
  rankSuppliers,
  type ScoreConfig,
  type ScoreKey,
  type SupplierGrade,
  type SupplierRecord,
  type SupplierScore,
} from '@/examples/utils/supplierScore'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { localeNumber } from '@/components/library/shared/intl'

/**
 * ChptSupplierScorecard —— 供應商評鑑
 *
 * 品質（PPM / 批退率）、交期（準交率）、成本、服務依權重算總分，分成 A / B / C / D 級並排名；
 * 顯示與上期的變化、各期趨勢小圖，最近兩期都在 C 級以下的標示「需要改善」。權重可以即時調整（v-model:weights）。
 */
export interface ChptSupplierScorecardProps {
  suppliers: SupplierRecord[]
  /** 權重（v-model:weights）；沒給時用預設 40 / 30 / 20 / 10 */
  weights?: Record<ScoreKey, number> | null
  /** 其他設定（PPM 換算、準交率下限、分級門檻） */
  config?: Partial<Omit<ScoreConfig, 'weights'>> | null
  readonly?: boolean
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.supplierScore)
const uid = useId()

const props = withDefaults(defineProps<ChptSupplierScorecardProps>(), {
  weights: null,
  config: null,
  readonly: false,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:weights', weights: Record<ScoreKey, number>): void
}>()
useKeepFocus()

const GRADES: SupplierGrade[] = ['A', 'B', 'C', 'D']
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold'
const GRADE_BADGE: Record<SupplierGrade, string> = {
  A: 'bg-success-subtle text-success-on-subtle',
  B: 'bg-accent-subtle text-accent-on-subtle',
  C: 'bg-warning-subtle text-warning-on-subtle',
  D: 'bg-danger-subtle text-danger-on-subtle',
}

const innerWeights = ref<Record<ScoreKey, number> | null>(null)
const weights = computed(() => props.weights ?? innerWeights.value ?? DEFAULT_SCORE_CONFIG.weights)
const weightSum = computed(() => SCORE_KEYS.reduce((s, k) => s + (weights.value[k] || 0), 0))
const cfg = computed<ScoreConfig>(() => ({
  ...DEFAULT_SCORE_CONFIG,
  ...(props.config ?? {}),
  thresholds: { ...DEFAULT_SCORE_CONFIG.thresholds, ...(props.config?.thresholds ?? {}) },
  weights: weights.value,
}))
const scored = computed(() => rankSuppliers(props.suppliers, cfg.value))
const counts = computed(() => gradeCounts(scored.value))
const periodLabel = computed(() => scored.value.find((s) => s.latest)?.latest?.period ?? '')
const open = ref<string | null>(null)

function setWeight(k: ScoreKey, v: number) {
  const next = { ...weights.value, [k]: Math.max(0, v) }
  innerWeights.value = next
  emit('update:weights', next)
}

// ---- 文字與樣式 ----
const fmt = (v: number | null) => (v === null ? '—' : localeNumber(v, i18n.value.code, { maximumFractionDigits: 1, minimumFractionDigits: 1 }))
const fmtSigned = (v: number) => `${v > 0 ? '+' : ''}${fmt(v)}`
const pct = (v: number) => localeNumber(v, i18n.value.code, { style: 'percent', maximumFractionDigits: 1 })
const deltaClass = (d: number | null) => (d === null || d === 0 ? 'text-content-secondary' : d > 0 ? 'text-success' : 'text-danger')
const scoreClass = (v: number | null) => (v === null ? 'text-content-tertiary' : v < cfg.value.thresholds.C ? 'font-semibold text-danger' : 'text-content-primary')
const recordOf = (id: string) => props.suppliers.find((s) => s.id === id)!
const rawQuality = (id: string, i: number) => {
  const p = recordOf(id).periods[i]
  if (typeof p.ppm === 'number') return t.value.ppm(localeNumber(p.ppm, i18n.value.code))
  if (typeof p.lotReject === 'number') return t.value.reject(pct(p.lotReject))
  return '—'
}
const rawDelivery = (id: string, i: number) => {
  const p = recordOf(id).periods[i]
  return typeof p.onTime === 'number' ? pct(p.onTime) : '—'
}

// ---- 趨勢小圖 ----
const sparkY = (v: number) => 20 - (Math.min(100, Math.max(0, v)) / 100) * 18
const sparkPoints = (s: SupplierScore) => {
  const n = s.history.length
  return s.history
    .map((h, i) => (h.total === null ? null : `${n === 1 ? 70 : (i / (n - 1)) * 68 + 2},${sparkY(h.total)}`))
    .filter(Boolean)
    .join(' ')
}

defineExpose({
  /** 評分與排名 */
  scores: () => scored.value,
})
</script>
