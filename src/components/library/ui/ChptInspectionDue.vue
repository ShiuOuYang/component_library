<template>
  <div
    class="relative flex flex-col gap-3 rounded-lg border-2 bg-surface-primary p-4"
    :class="frameClass"
    role="group"
    :aria-label="label || t.region"
    data-chpt-inspection-due
    :data-state="status.state"
  >
    <span v-if="status.state === 'overdue'" class="pointer-events-none absolute -inset-0.5 rounded-lg ring-4 ring-danger/40 motion-safe:animate-pulse" aria-hidden="true" />
    <div class="flex flex-col gap-1">
      <div class="flex items-center gap-2">
        <ChptIcon :size="24" :color="iconColor">{{ status.state === 'ok' ? 'fact_check' : status.state === 'soon' ? 'schedule' : 'notification_important' }}</ChptIcon>
        <div class="min-w-0 flex-1 truncate text-base font-bold text-content-primary">{{ label || t.region }}</div>
        <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass" data-inspection-state>{{ t.state[status.state] }}</span>
      </div>
      <div class="text-lg font-bold" :class="headlineClass" role="status" data-inspection-headline>{{ headline }}</div>
      <div class="text-xs text-content-tertiary" data-inspection-last>{{ t.last(clock(modelValue.at)) }}</div>
    </div>

    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <div v-if="everyQty > 0" class="flex flex-col gap-1" data-inspection-qty>
        <div class="flex items-baseline justify-between gap-2 text-sm">
          <span class="text-content-secondary">{{ t.byQty(everyQty) }}</span>
          <span class="font-mono tabular-nums text-content-primary">{{ status.sinceQty }} / {{ everyQty }}</span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <div class="h-full rounded-full transition-[width] duration-500" :class="barClass(status.qtyLeft !== null && status.qtyLeft <= 0, status.sinceQty / everyQty)" :style="{ width: `${Math.min(100, (status.sinceQty / everyQty) * 100)}%` }" />
        </div>
        <span class="text-xs" :class="status.qtyLeft !== null && status.qtyLeft <= 0 ? 'font-medium text-danger' : 'text-content-tertiary'">{{ qtyText }}</span>
      </div>
      <div v-if="everyMs > 0" class="flex flex-col gap-1" data-inspection-time>
        <div class="flex items-baseline justify-between gap-2 text-sm">
          <span class="text-content-secondary">{{ t.byTime(intervalText(everyMs)) }}</span>
          <span class="font-mono tabular-nums text-content-primary">{{ duration(status.sinceMs) }}</span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <div class="h-full rounded-full transition-[width] duration-500" :class="barClass(status.msLeft !== null && status.msLeft <= 0, status.sinceMs / everyMs)" :style="{ width: `${Math.min(100, (status.sinceMs / everyMs) * 100)}%` }" />
        </div>
        <span class="text-xs" :class="status.msLeft !== null && status.msLeft <= 0 ? 'font-medium text-danger' : 'text-content-tertiary'">{{ timeText }}</span>
      </div>
    </div>

    <div v-if="!disabled" class="flex flex-wrap gap-2">
      <ChptButton :color="status.state === 'ok' || status.state === 'soon' ? 'primary' : 'danger'" icon="task_alt" data-inspection-pass @click="inspect('pass')">{{ t.pass }}</ChptButton>
      <ChptButton is-outline color="danger" icon="report" data-inspection-fail @click="inspect('fail')">{{ t.fail }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptInspectionDue - 巡檢時機
 *
 * 「每做 N 件或每隔 T 分鐘（先到者）」要抽檢一次：顯示離下一次還有多少，到期提醒、逾期警報並重複提示，
 * 按「檢驗合格 / 不合格」記錄後重新起算。只存上次檢驗的時間與產量，重新整理不會重算。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import { inspectionStatus, markInspected, type InspectionAnchor, type InspectionState, type InspectionStatus } from '../shared/inspectionDue'
import { useKeepFocus } from '../shared/useKeepFocus'

export type InspectionResult = 'pass' | 'fail'

const props = withDefaults(
  defineProps<{
    /** 上次檢驗的時間與當時的累計產量（v-model） */
    modelValue: InspectionAnchor
    /** 目前的累計產量 */
    qty: number
    /** 每做幾件檢驗一次；0 不用這條 */
    everyQty?: number
    /** 每隔幾毫秒檢驗一次；0 不用這條 */
    everyMs?: number
    /** 到期後再做幾件仍未檢驗算逾期 */
    graceQty?: number
    /** 到期後再過多久（毫秒）仍未檢驗算逾期 */
    graceMs?: number
    /** 進度超過這個比例顯示「快到了」 */
    soonRatio?: number
    /** 名稱（例如「IPQC 巡檢」「首件後抽檢」） */
    label?: string
    /** 每次抽幾件（顯示在提示裡） */
    sampleSize?: number
    /** 逾期時每隔多久再響（毫秒）；0 不重複 */
    alarmInterval?: number
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    everyQty: 0,
    everyMs: 0,
    graceQty: 0,
    graceMs: 0,
    soonRatio: 0.8,
    label: '',
    sampleSize: 0,
    alarmInterval: 60_000,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', anchor: InspectionAnchor): void
  /** 到期（每一輪送一次） */
  (e: 'due', status: InspectionStatus): void
  /** 逾期（每一輪送一次） */
  (e: 'overdue', status: InspectionStatus): void
  /** 記錄檢驗結果；status 為記錄前的狀態 */
  (e: 'inspect', result: InspectionResult, status: InspectionStatus): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.inspectionDue)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 1000)
onBeforeUnmount(() => clearInterval(ticker))

const rule = computed(() => ({ everyQty: props.everyQty, everyMs: props.everyMs, graceQty: props.graceQty, graceMs: props.graceMs }))
const status = computed(() => inspectionStatus(rule.value, props.modelValue, props.qty, now.value, props.soonRatio))

const pad = (n: number) => String(n).padStart(2, '0')
function clock(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function duration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

function intervalText(ms: number): string {
  if (ms >= 3_600_000 && ms % 3_600_000 === 0) return t.value.hours(ms / 3_600_000)
  if (ms >= 60_000 && ms % 60_000 === 0) return t.value.minutes(ms / 60_000)
  return duration(ms)
}

const qtyText = computed(() => {
  const left = status.value.qtyLeft
  if (left === null) return ''
  return left > 0 ? t.value.qtyLeft(left) : t.value.qtyOver(-left)
})
const timeText = computed(() => {
  const left = status.value.msLeft
  if (left === null) return ''
  return left > 0 ? t.value.timeLeft(duration(left)) : t.value.timeOver(duration(-left))
})
const headline = computed(() => {
  const s = status.value
  if (s.state === 'due' || s.state === 'overdue') return props.sampleSize > 0 ? t.value.dueSample(props.sampleSize) : t.value.due
  const parts: string[] = []
  if (s.qtyLeft !== null) parts.push(t.value.nextQty(s.qtyLeft))
  if (s.msLeft !== null) parts.push(t.value.nextTime(duration(s.msLeft)))
  return parts.length ? t.value.next(parts.join(t.value.or)) : t.value.noRule
})

const iconColor = computed(() => (status.value.state === 'overdue' || status.value.state === 'due' ? 'danger' : status.value.state === 'soon' ? 'warning' : 'accent'))
const headlineClass = computed(() => (status.value.state === 'overdue' || status.value.state === 'due' ? 'text-danger' : status.value.state === 'soon' ? 'text-warning' : 'text-content-primary'))
const frameClass = computed(() => {
  const s: InspectionState = status.value.state
  if (s === 'overdue') return 'border-danger'
  if (s === 'due') return 'border-danger-subtle-border'
  if (s === 'soon') return 'border-warning-subtle-border'
  return 'border-stroke-light'
})
const chipClass = computed(() => {
  const s = status.value.state
  if (s === 'overdue' || s === 'due') return 'bg-danger-subtle text-danger-on-subtle'
  if (s === 'soon') return 'bg-warning-subtle text-warning-on-subtle'
  return 'bg-success-subtle text-success-on-subtle'
})
function barClass(reached: boolean, ratio: number): string {
  if (reached) return 'bg-danger'
  if (ratio >= props.soonRatio) return 'bg-warning'
  return 'bg-primary'
}

// ---- 到期、逾期提示（每一輪各一次；掛上時已經到期也提示）
let lastAlarm = 0
watch(
  () => status.value.state,
  (state, before) => {
    if (state === before) return
    if (state === 'due') {
      beep.play('warn')
      speak(`${props.label || t.value.region}: ${headline.value}`, { politeness: 'assertive' })
      lastAlarm = now.value
      emit('due', status.value)
    } else if (state === 'overdue') {
      beep.play('ng')
      speak(`${props.label || t.value.region}: ${t.value.state.overdue}`, { politeness: 'assertive' })
      lastAlarm = now.value
      emit('overdue', status.value)
    }
  },
  { immediate: true },
)
watch(now, (n) => {
  if (status.value.state === 'overdue' && props.alarmInterval > 0 && n - lastAlarm >= props.alarmInterval) {
    beep.play('ng')
    lastAlarm = n
  }
})

function inspect(result: InspectionResult): boolean {
  if (props.disabled) return false
  const before = status.value
  const at = Date.now()
  now.value = at
  emit('update:modelValue', markInspected(props.qty, at))
  if (result === 'pass') {
    beep.play('ok')
    speak(t.value.recordedPass)
  } else {
    beep.play('ng')
    speak(t.value.recordedFail, { politeness: 'assertive' })
  }
  emit('inspect', result, before)
  return true
}

defineExpose({ inspect, status })
</script>
