<template>
  <section class="calibration-board flex flex-col gap-3 text-sm sr-only-parent" :aria-labelledby="`${uid}-title`">
    <div class="flex flex-wrap items-end gap-x-3 gap-y-2">
      <h3 :id="`${uid}-title`" class="self-center text-base font-semibold text-content-primary">{{ props.title || t.title }}</h3>
      <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t.filter">
        <button v-for="s in FILTERS" :key="s" type="button" :class="CHIP" :aria-pressed="filter === s" :data-filter="s" @click="filter = s">
          {{ s === 'all' ? t.all : t.status[s] }} <span class="tabular-nums">{{ s === 'all' ? props.gauges.length : summary[s] }}</span>
        </button>
      </div>
      <div class="ml-auto w-full sm:w-56">
        <ChptInput v-model="query" code size="sm" :label="t.search" :placeholder="t.searchPlaceholder" prefix-icon="search" clearable full-width data-search />
      </div>
    </div>

    <p v-if="!props.gauges.length" class="rounded-lg border border-dashed border-stroke-default p-6 text-center text-content-tertiary">{{ props.emptyText ?? t.empty }}</p>
    <div v-else class="relative overflow-x-auto rounded-lg border border-stroke-light">
      <table class="min-w-full text-xs">
        <caption class="sr-only">{{ props.title || t.title }}</caption>
        <thead class="bg-surface-secondary text-left text-content-secondary">
          <tr>
            <th scope="col" class="px-3 py-2 font-medium">{{ t.cols.id }}</th>
            <th scope="col" class="px-3 py-2 font-medium">{{ t.cols.name }}</th>
            <th scope="col" class="hidden px-3 py-2 font-medium sm:table-cell">{{ t.cols.owner }}</th>
            <th scope="col" class="hidden px-3 py-2 font-medium sm:table-cell">{{ t.cols.last }}</th>
            <th scope="col" class="hidden px-3 py-2 font-medium sm:table-cell">{{ t.cols.due }}</th>
            <th scope="col" class="hidden px-3 py-2 font-medium sm:table-cell">{{ t.cols.status }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!rows.length">
            <td colspan="6" class="px-3 py-6 text-center text-content-tertiary" data-none>{{ t.noMatch }}</td>
          </tr>
          <template v-for="g in rows" :key="g.id">
            <tr class="border-t border-stroke-light" :class="{ 'bg-surface-secondary': open === g.id }" :data-gauge="g.id" :data-status="statusOf(g)">
              <td class="whitespace-nowrap px-3 py-2">
                <button
                  type="button"
                  class="touch-target inline-flex items-center gap-1 rounded font-semibold text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                  :aria-expanded="open === g.id"
                  :aria-controls="`${uid}-d-${g.id}`"
                  data-open
                  @click="toggle(g)"
                >
                  <span class="material-symbols-outlined text-sm" aria-hidden="true">{{ open === g.id ? 'expand_less' : 'expand_more' }}</span>{{ g.id }}
                </button>
              </td>
              <td class="min-w-32 px-3 py-2 text-content-primary">
                {{ g.name }}<span v-if="g.type" class="ml-1 text-content-tertiary">{{ g.type }}</span>
                <span v-if="impactsOf(g).length" :class="[BADGE, 'ml-1 whitespace-nowrap bg-danger-subtle text-danger-on-subtle']" data-impact-flag>{{ t.outOfTolerance }}</span>
                <span :class="[BADGE, STATUS_BADGE[statusOf(g)], 'mt-1 flex w-fit sm:hidden']" data-badge-mobile>{{ statusText(g) }}</span>
              </td>
              <td class="hidden whitespace-nowrap px-3 py-2 text-content-secondary sm:table-cell">{{ g.owner ?? '—' }}</td>
              <td class="hidden whitespace-nowrap px-3 py-2 tabular-nums text-content-secondary sm:table-cell">{{ lastCalDate(g) ?? '—' }}</td>
              <td class="hidden whitespace-nowrap px-3 py-2 tabular-nums text-content-primary sm:table-cell">{{ nextDue(g) ?? '—' }}</td>
              <td class="hidden whitespace-nowrap px-3 py-2 sm:table-cell">
                <span :class="[BADGE, STATUS_BADGE[statusOf(g)]]" data-badge>{{ statusText(g) }}</span>
              </td>
            </tr>
            <tr v-if="open === g.id" :id="`${uid}-d-${g.id}`" class="bg-surface-secondary" data-detail>
              <td colspan="6" class="px-3 pb-3">
                <div class="grid gap-3 grid-cols-1 lg:grid-cols-2">
                  <!-- 校驗紀錄 -->
                  <div class="rounded-md border border-stroke-light bg-surface-primary p-3">
                    <h4 class="mb-1.5 text-xs font-semibold text-content-secondary">{{ t.results }}</h4>
                    <p class="mb-1.5 text-content-secondary" data-interval>{{ t.interval(g.interval) }}{{ t.listSep }}{{ t.cols.due }} <span class="tabular-nums">{{ nextDue(g) ?? '—' }}</span></p>
                    <ol v-if="g.results?.length" class="flex flex-col gap-1" data-results>
                      <li v-for="(r, i) in g.results.slice(0, props.resultLimit)" :key="i" class="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                        <span class="text-content-primary">{{ r.date }}</span>
                        <span :class="[BADGE, r.asFound === 'pass' ? 'bg-success-subtle text-success-on-subtle' : 'bg-danger-subtle text-danger-on-subtle']">{{ t.asFound }} {{ t.verdict[r.asFound] }}</span>
                        <span v-if="r.asLeft && r.asLeft !== r.asFound" :class="[BADGE, r.asLeft === 'pass' ? 'bg-success-subtle text-success-on-subtle' : 'bg-danger-subtle text-danger-on-subtle']">{{ t.asLeft }} {{ t.verdict[r.asLeft] }}</span>
                        <span v-if="r.certNo" class="text-content-secondary">{{ r.certNo }}</span>
                        <span v-if="r.by" class="text-content-tertiary">{{ r.by }}</span>
                        <span v-if="r.note" class="text-content-secondary">{{ r.note }}</span>
                      </li>
                    </ol>
                    <p v-else class="text-content-tertiary">{{ t.noResults }}</p>
                  </div>

                  <!-- 影響評估 -->
                  <div v-if="impactsOf(g).length" class="rounded-md border border-danger bg-surface-primary p-3" data-impacts>
                    <h4 class="mb-1.5 text-xs font-semibold text-danger">{{ t.impactTitle }}</h4>
                    <div v-for="im in impactsOf(g)" :key="im.result.date" class="mb-2 last:mb-0" :data-impact="im.result.date">
                      <p class="text-content-primary">{{ t.impactSummary(im.result.date, im.since, im.usage.length) }}</p>
                      <ul v-if="im.usage.length" class="mt-1 flex flex-col gap-0.5 tabular-nums">
                        <li v-for="(u, k) in im.usage" :key="k" class="flex flex-wrap gap-x-2" data-lot>
                          <span class="text-content-secondary">{{ u.date }}</span>
                          <span class="font-medium text-content-primary">{{ u.lot }}</span>
                          <span v-if="u.part" class="text-content-secondary">{{ u.part }}</span>
                          <span v-if="u.station" class="text-content-tertiary">{{ u.station }}</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <!-- 登錄 -->
                  <div v-if="!props.readonly && !g.retired" class="flex flex-col gap-2 rounded-md border border-stroke-light bg-surface-primary p-3" data-record-form>
                    <h4 class="text-xs font-semibold text-content-secondary">{{ t.record }}</h4>
                    <div class="grid grid-cols-2 gap-2">
                      <ChptInput v-model="form.date" code size="sm" :label="t.date" placeholder="YYYY-MM-DD" :error-text="dateError ? t.badDate : undefined" full-width data-record-date />
                      <ChptInput v-model="form.certNo" code size="sm" :label="t.certNo" full-width data-record-cert />
                    </div>
                    <div class="flex flex-wrap items-center gap-2" role="group" :aria-label="t.asFound">
                      <span class="w-16 text-xs text-content-secondary">{{ t.asFound }}</span>
                      <button v-for="v in VERDICTS" :key="v" type="button" :class="CHIP" :aria-pressed="form.asFound === v" :data-found="v" @click="form.asFound = v">{{ t.verdict[v] }}</button>
                    </div>
                    <div v-if="form.asFound === 'fail'" class="flex flex-wrap items-center gap-2" role="group" :aria-label="t.asLeft">
                      <span class="w-16 text-xs text-content-secondary">{{ t.asLeft }}</span>
                      <button v-for="v in VERDICTS" :key="v" type="button" :class="CHIP" :aria-pressed="form.asLeft === v" :data-left="v" @click="form.asLeft = v">{{ t.verdict[v] }}</button>
                    </div>
                    <p v-if="form.asFound === 'fail'" class="text-xs text-danger" data-record-warn>{{ t.failWarn }}</p>
                    <div class="flex justify-end">
                      <ChptButton size="xs" color="primary" icon="fact_check" :disabled="dateError" data-record @click="record(g)">{{ t.save }}</ChptButton>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useId } from 'vue'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  calibrationStatus,
  calibrationSummary,
  dayValue,
  daysUntilDue,
  impactedLots,
  lastCalDate,
  nextDue,
  recordCalibration,
  sortGauges,
  type CalResult,
  type CalStatus,
  type CalVerdict,
  type Gauge,
  type GaugeUsage,
} from '@/examples/utils/calibration'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

/**
 * ChptCalibrationBoard —— 量具校驗
 *
 * 量具清單依急迫程度排列：逾期、從未校驗、即將到期、正常、停用，可依狀態篩選與搜尋。
 * 展開一支量具看校驗紀錄並登錄新結果；as-found 超差時列出從上一次合格校驗以來用這支量具量過的批號，作為影響評估。
 */
export interface ChptCalibrationBoardProps {
  /** 量具（v-model:gauges，登錄校驗時寫回） */
  gauges: Gauge[]
  /** 使用紀錄（哪一天用哪支量具量了哪一批），影響評估用 */
  usage?: GaugeUsage[]
  /** 今天 YYYY-MM-DD（沒給時用本機日期） */
  today?: string
  /** 幾天內到期算「即將到期」 */
  dueSoonDays?: number
  /** 每支量具顯示的紀錄筆數 */
  resultLimit?: number
  /** 登錄時記錄的人員 */
  operator?: string
  readonly?: boolean
  title?: string
  emptyText?: string
}

const i18n = useLocale()
const t = computed(() => i18n.value.calibration)
const uid = useId()

const props = withDefaults(defineProps<ChptCalibrationBoardProps>(), {
  usage: () => [],
  today: undefined,
  dueSoonDays: 30,
  resultLimit: 6,
  operator: undefined,
  readonly: false,
  title: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:gauges', gauges: Gauge[]): void
  /** 登錄校驗結果 */
  (e: 'record', payload: { gauge: Gauge; result: CalResult }): void
}>()
useKeepFocus()

type Filter = 'all' | CalStatus
const FILTERS: Filter[] = ['all', 'overdue', 'due', 'never', 'ok', 'retired']
const VERDICTS: CalVerdict[] = ['pass', 'fail']
const BADGE = 'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium'
const CHIP =
  'touch-target rounded-full border border-stroke-default px-2.5 py-0.5 text-xs text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle'
const STATUS_BADGE: Record<CalStatus, string> = {
  overdue: 'bg-danger-subtle text-danger-on-subtle',
  never: 'bg-warning-subtle text-warning-on-subtle',
  due: 'bg-warning-subtle text-warning-on-subtle',
  ok: 'bg-success-subtle text-success-on-subtle',
  retired: 'bg-surface-tertiary text-content-secondary',
}

const localToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const today = computed(() => props.today ?? localToday())
const statusOf = (g: Gauge) => calibrationStatus(g, today.value, props.dueSoonDays)
const summary = computed(() => calibrationSummary(props.gauges, today.value, props.dueSoonDays))
const filter = ref<Filter>('all')
const query = ref('')
const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return sortGauges(props.gauges, today.value, props.dueSoonDays).filter(
    (g) => (filter.value === 'all' || statusOf(g) === filter.value) && (!q || [g.id, g.name, g.type, g.owner].some((x) => x?.toLowerCase().includes(q))),
  )
})
const impactCache = computed(() => new Map(props.gauges.map((g) => [g.id, impactedLots(g, props.usage)])))
const impactsOf = (g: Gauge) => impactCache.value.get(g.id) ?? []
const statusText = (g: Gauge) => {
  const s = statusOf(g)
  const d = daysUntilDue(g, today.value)
  if (s === 'overdue') return t.value.overdueDays(-(d ?? 0))
  if (s === 'due' || s === 'ok') return t.value.daysLeft(d ?? 0)
  return t.value.status[s]
}

// ---- 展開與登錄 ----
const open = ref<string | null>(null)
const form = reactive<{ date: string; certNo: string; asFound: CalVerdict; asLeft: CalVerdict }>({ date: '', certNo: '', asFound: 'pass', asLeft: 'pass' })
const dateError = computed(() => Number.isNaN(dayValue(form.date)))
const announcement = ref('')
function toggle(g: Gauge) {
  open.value = open.value === g.id ? null : g.id
  Object.assign(form, { date: today.value, certNo: '', asFound: 'pass', asLeft: 'pass' })
}
function record(g: Gauge) {
  if (props.readonly || dateError.value) return
  const result: CalResult = {
    date: form.date,
    asFound: form.asFound,
    ...(form.asFound === 'fail' ? { asLeft: form.asLeft } : {}),
    ...(form.certNo.trim() ? { certNo: form.certNo.trim() } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = recordCalibration(g, result)
  emit('update:gauges', props.gauges.map((x) => (x.id === g.id ? next : x)))
  emit('record', { gauge: g, result })
  announcement.value = t.value.recorded(g.id, t.value.verdict[result.asFound])
}

defineExpose({
  /** 各狀態的數量 */
  summary: () => summary.value,
  /** 某支量具的影響評估 */
  impacts: (id: string) => {
    const g = props.gauges.find((x) => x.id === id)
    return g ? impactsOf(g) : []
  },
})
</script>
