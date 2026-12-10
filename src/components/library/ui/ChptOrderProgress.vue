<template>
  <section
    class="chpt-order-progress flex min-w-0 flex-col gap-3 rounded-xl border border-stroke-light bg-surface-primary"
    :class="props.size === 'lg' ? 'p-5' : 'p-4'"
    :aria-label="regionLabel"
    :data-order-status="status"
    data-chpt-order-progress
  >
    <header class="flex min-w-0 flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <p v-if="props.title" class="break-words font-semibold text-content-primary" :class="props.size === 'lg' ? 'text-lg' : 'text-base'" data-order-title>{{ props.title }}</p>
        <p v-if="props.subtitle" class="break-words text-sm text-content-secondary">{{ props.subtitle }}</p>
      </div>
      <span
        class="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-medium"
        :class="STATUS[status].chip"
        data-order-badge
      >
        <ChptIcon :size="16" :fill="1" color="current" aria-hidden="true">{{ STATUS[status].icon }}</ChptIcon>{{ t.status[status] }}
      </span>
    </header>

    <div class="flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <p class="font-semibold tabular-nums leading-none text-content-primary" data-order-count>
        <span :class="props.size === 'lg' ? 'text-5xl' : 'text-4xl'">{{ fmt(props.good) }}</span>
        <span class="text-content-tertiary" :class="props.size === 'lg' ? 'text-2xl' : 'text-xl'"> / {{ fmt(props.target) }}</span>
        <span class="ml-1 text-sm font-normal text-content-secondary">{{ props.unit }}</span>
      </p>
      <p class="text-sm tabular-nums text-content-secondary" data-order-percent>{{ percentText }}</p>
    </div>

    <div
      class="relative flex h-3 w-full overflow-hidden rounded-full bg-surface-tertiary"
      role="progressbar"
      :aria-valuenow="Math.min(props.good, props.target)"
      aria-valuemin="0"
      :aria-valuemax="props.target"
      :aria-valuetext="t.valueText(fmt(props.good), fmt(props.target), percentText)"
      :aria-label="t.progress"
      data-order-bar
    >
      <span class="h-full transition-[width] duration-300" :class="STATUS[status].bar" :style="{ width: `${goodWidth}%` }" data-order-bar-good></span>
      <span v-if="props.showNg && ngWidth > 0" class="chpt-order-ng h-full bg-danger-solid" :style="{ width: `${ngWidth}%` }" data-order-bar-ng></span>
      <span
        v-if="expectedWidth !== null"
        class="absolute inset-y-0 w-0.5 bg-content-primary opacity-60"
        :style="{ left: `calc(${expectedWidth}% - 1px)` }"
        :title="t.expectedNow"
        aria-hidden="true"
        data-order-expected
      ></span>
    </div>

    <dl class="grid grid-cols-[repeat(auto-fit,minmax(5rem,1fr))] gap-x-3 gap-y-2 text-sm" data-order-stats>
      <div v-if="props.showNg" class="min-w-0">
        <dt class="text-content-tertiary">{{ t.ng }}</dt>
        <dd class="font-medium tabular-nums" :class="(props.ng ?? 0) > 0 ? 'text-danger-on-subtle' : 'text-content-primary'" data-order-ng>
          {{ fmt(props.ng) }}<span v-if="summary.yield !== null" class="block text-xs font-normal text-content-tertiary">{{ t.yield(pct(summary.yield)) }}</span>
        </dd>
      </div>
      <div class="min-w-0">
        <dt class="text-content-tertiary">{{ t.remaining }}</dt>
        <dd class="font-medium tabular-nums text-content-primary" data-order-remaining>{{ fmt(summary.remaining) }} {{ props.unit }}</dd>
      </div>
      <div class="min-w-0">
        <dt class="text-content-tertiary">{{ t.rate }}</dt>
        <dd class="font-medium tabular-nums text-content-primary" data-order-rate>
          {{ rate === null ? '—' : t.perHour(fmt(Math.round(rate)), props.unit) }}
          <span v-if="props.planRate" class="block text-xs font-normal text-content-tertiary">{{ t.plan(fmt(props.planRate)) }}</span>
        </dd>
      </div>
      <div class="min-w-0">
        <dt class="text-content-tertiary">{{ status === 'done' ? t.finishedAt : t.eta }}</dt>
        <dd class="font-medium tabular-nums text-content-primary" data-order-eta>
          {{ etaText }}
          <span v-if="etaHint" class="block text-xs font-normal" :class="status === 'late' ? 'text-danger-on-subtle' : 'text-content-tertiary'">{{ etaHint }}</span>
        </dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { formatDuration } from '../shared/duration'
import { toTime } from '../shared/time'
import {
  estimateFinish,
  orderProgress,
  orderStatus,
  productionRate,
  pushRateSample,
  type OrderStatus,
  type RateSample,
} from '../shared/productionRate'

/**
 * ChptOrderProgress（CHPT 主題） - 工單進度
 *
 * 產線看板、工站頁面上的「這張工單做到哪了、什麼時候做得完」。
 * - 良品 / 目標的大數字與進度條（不良另外一段紅色），良率、剩餘數量
 * - 速率：元件記下數量變化，算最近 `window-minutes` 分鐘的每小時產出（停機時會往下掉）；也可以由 `rate` 直接給
 * - 預計完成時間與剩餘時間；給 `due-at` 時判斷會不會超過交期，給 `plan-rate` 時判斷是否落後
 * - 給 `started-at` 與 `plan-rate` 時，進度條上標出「現在應該做到哪」
 * - 達到目標時報讀並送出 `complete`
 */

type TimeInput = number | string | Date | null

interface ChptOrderProgressProps {
  /** 目標數量 */
  target: number
  /** 良品數 */
  good: number
  /** 不良數 */
  ng?: number
  /** 標題（工單號） */
  title?: string
  /** 副標（品名、機台） */
  subtitle?: string
  /** 單位 */
  unit?: string
  /** 每小時產出；不給時由數量變化自動計算 */
  rate?: number | null
  /** 自動計算速率時看最近幾分鐘 */
  windowMinutes?: number
  /** 計畫速率（每小時）：低於 90% 顯示落後 */
  planRate?: number | null
  /** 開工時間：與 planRate 一起標出「現在應該做到哪」 */
  startedAt?: TimeInput
  /** 交期：預計完成超過時顯示「將逾期」 */
  dueAt?: TimeInput
  /** 顯示不良數與良率 */
  showNg?: boolean
  size?: 'md' | 'lg'
  /** 達到目標時報讀 */
  announce?: boolean
  /** 數字的語系格式（千分位）；不給用目前語系 */
  numberLocale?: string
}

const props = withDefaults(defineProps<ChptOrderProgressProps>(), {
  ng: 0,
  title: '',
  subtitle: '',
  unit: '',
  rate: null,
  windowMinutes: 15,
  planRate: null,
  startedAt: null,
  dueAt: null,
  showNg: true,
  size: 'md',
  announce: true,
  numberLocale: undefined,
})

const emit = defineEmits<{
  /** 良品達到目標（每次從未達到變成達到時送一次） */
  (e: 'complete'): void
  /** 狀態改變 */
  (e: 'status', status: OrderStatus): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.orderProgress)

const STATUS: Record<OrderStatus, { icon: string; chip: string; bar: string }> = {
  done: { icon: 'check_circle', chip: 'border-success-subtle-border bg-success-subtle text-success-on-subtle', bar: 'bg-success-solid' },
  late: { icon: 'schedule', chip: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle', bar: 'bg-danger-solid' },
  behind: { icon: 'trending_down', chip: 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle', bar: 'bg-warning-solid' },
  onTrack: { icon: 'trending_up', chip: 'border-info-subtle-border bg-info-subtle text-info-on-subtle', bar: 'bg-accent-solid' },
  unknown: { icon: 'hourglass_empty', chip: 'border-stroke-light bg-surface-secondary text-content-secondary', bar: 'bg-accent-solid' },
}

const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | null = null
const samples = ref<RateSample[]>([{ at: Date.now(), done: props.good }])

watch(
  () => props.good,
  (good) => {
    now.value = Date.now()
    samples.value = pushRateSample(samples.value, { at: now.value, done: good })
  },
)

const summary = computed(() => orderProgress({ target: props.target, good: props.good, ng: props.ng }))
const rate = computed<number | null>(() => {
  if (props.rate != null) return Math.max(0, props.rate)
  // 加上「現在」這一點：一段時間沒有產出（停機）時速率會往下掉
  return productionRate([...samples.value, { at: now.value, done: props.good }], props.windowMinutes * 60_000)
})
const due = computed(() => toTime(props.dueAt))
const eta = computed(() => estimateFinish(summary.value.remaining, rate.value, now.value))
const status = computed(() =>
  orderStatus({ remaining: summary.value.remaining, rate: rate.value, eta: eta.value, dueAt: due.value, planRate: props.planRate, now: now.value }),
)
const finishedAt = ref<number | null>(props.good >= props.target && props.target > 0 ? Date.now() : null)

const numberFormat = computed(() => new Intl.NumberFormat(props.numberLocale ?? i18n.value.code))
const fmt = (n: number | null | undefined): string => numberFormat.value.format(n ?? 0)
const pct = (ratio: number): string => `${Math.floor(ratio * 1000) / 10}%`
const percentText = computed(() => pct(summary.value.ratio))

const scale = computed(() => Math.max(props.target, props.good + (props.showNg ? props.ng : 0), 1))
const goodWidth = computed(() => (Math.min(props.good, scale.value) / scale.value) * 100)
const ngWidth = computed(() => (Math.min(props.ng, scale.value - Math.min(props.good, scale.value)) / scale.value) * 100)
const expectedWidth = computed<number | null>(() => {
  const start = toTime(props.startedAt)
  if (start === null || !props.planRate || props.target <= 0 || status.value === 'done') return null
  const expected = ((now.value - start) / 3600_000) * props.planRate
  return Math.max(0, Math.min(100, (expected / scale.value) * 100))
})

const pad = (n: number) => String(n).padStart(2, '0')
function clockText(ms: number): string {
  const d = new Date(ms)
  const sameDay = new Date(now.value).toDateString() === d.toDateString()
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return sameDay ? time : `${d.getMonth() + 1}/${d.getDate()} ${time}`
}
const duration = (ms: number) => formatDuration(ms / 1000, { part: i18n.value.durationInput.part, largestUnit: 'd', smallestUnit: 'min' })

const etaText = computed(() => {
  if (status.value === 'done') return finishedAt.value ? clockText(finishedAt.value) : '—'
  return eta.value === null ? '—' : clockText(eta.value)
})
const etaHint = computed(() => {
  if (status.value === 'done') return ''
  if (due.value !== null && now.value > due.value) return t.value.overdue(duration(now.value - due.value))
  if (status.value === 'late' && eta.value !== null && due.value !== null) return t.value.lateBy(duration(eta.value - due.value))
  if (eta.value !== null) return t.value.left(duration(eta.value - now.value))
  return ''
})

const regionLabel = computed(() => [props.title, t.value.progress].filter(Boolean).join(' '))

watch(status, (next, prev) => {
  emit('status', next)
  if (next === 'done' && prev !== 'done') {
    finishedAt.value = Date.now()
    emit('complete')
    if (props.announce) speak(t.value.completeAnnounce(props.title, fmt(props.good)))
  }
  if (next !== 'done') finishedAt.value = null
})

onMounted(() => {
  clock = setInterval(() => (now.value = Date.now()), 30_000)
})
onBeforeUnmount(() => {
  if (clock) clearInterval(clock)
})

/** 清除速率紀錄（換工單、數量重設時） */
function resetRate(): void {
  now.value = Date.now()
  samples.value = [{ at: now.value, done: props.good }]
}

defineExpose({ resetRate })
</script>

<style scoped>
.chpt-order-ng {
  background-image: repeating-linear-gradient(135deg, rgb(0 0 0 / 0.18) 0 4px, transparent 4px 8px);
}
</style>
