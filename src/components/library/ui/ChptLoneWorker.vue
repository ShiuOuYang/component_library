<template>
  <div class="flex flex-col gap-3" data-lw-root>
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <span class="text-xs text-content-secondary" data-lw-summary>{{ t.summary(active.length, alarmCount) }}</span>
    </div>

    <form v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-lw-form @submit.prevent="start()">
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] sm:items-end">
        <ChptInput v-model="name" size="sm" full-width :label="t.name" :placeholder="t.namePh" data-lw-name />
        <ChptInput v-model="location" size="sm" full-width :label="t.location" :placeholder="t.locationPh" data-lw-location />
        <ChptSelect v-model="interval" size="sm" :label="t.interval" :options="intervalOptions" data-lw-interval />
      </div>
      <ChptButton type="submit" size="sm" color="primary" icon="person_pin_circle" class="self-start" data-lw-start>{{ t.start }}</ChptButton>
    </form>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[flash.tone].panel, TONE[flash.tone].text]" role="status" data-lw-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ TONE[flash.tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ flash.text }}</span>
    </p>

    <p v-if="!active.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-lw-empty>{{ t.empty }}</p>
    <ul v-else class="grid grid-cols-1 gap-2 sm:grid-cols-2" :aria-label="t.active" data-lw-list>
      <li v-for="c in cards" :key="c.s.id" class="flex flex-col gap-2 rounded-lg border p-3" :class="STATE[c.state].panel" :data-lw-session="c.s.id" :data-state="c.state">
        <div class="flex items-start justify-between gap-2">
          <span class="min-w-0">
            <span class="block break-words font-medium text-content-primary">{{ c.s.name }}</span>
            <span class="block break-words text-xs text-content-secondary">{{ c.s.location }}</span>
          </span>
          <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="STATE[c.state].badge">{{ t.states[c.state] }}</span>
        </div>
        <div class="flex items-end justify-between gap-2">
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ c.left > 0 ? t.nextIn : t.lateBy }}</span>
            <span class="text-2xl font-bold tabular-nums" :class="STATE[c.state].text" data-lw-clock>{{ loneClock(c.left) }}</span>
          </span>
          <span class="text-right text-xs tabular-nums text-content-secondary">{{ t.every(c.s.interval) }}<br />{{ t.checks(c.s.checks.length) }}</span>
        </div>
        <div v-if="!disabled" class="flex flex-wrap gap-1.5">
          <ChptButton size="sm" color="success" icon="verified_user" :data-lw-check="c.s.id" @click="checkIn(c.s.id)">{{ t.checkIn }}</ChptButton>
          <ChptButton size="sm" color="danger" icon="sos" :data-lw-panic="c.s.id" @click="panic(c.s.id)">{{ t.panic }}</ChptButton>
          <ChptButton size="sm" color="secondary" :data-lw-end="c.s.id" @click="end(c.s.id)">{{ t.end }}</ChptButton>
        </div>
      </li>
    </ul>

    <div v-if="ended.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-lw-history>
        <li v-for="s in ended" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-lw-entry="s.id">
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words text-content-primary">{{ s.name }} · {{ s.location }}</span>
            <span class="block text-xs tabular-nums text-content-secondary">{{ hm(s.startedAt) }}–{{ hm(s.endedAt as number) }} · {{ t.checks(s.checks.length) }}</span>
          </span>
          <span v-if="s.alarms.length" class="rounded-full bg-danger-subtle px-2 py-0.5 text-xs text-danger-on-subtle">{{ t.alarms(s.alarms.length) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLoneWorker - 單獨作業定時回報
 *
 * 登記單獨作業的人員與地點，依設定間隔倒數；按「報平安」重新計時，
 * 逾時進入寬限期，寬限期後仍未回報即發出 overdue；也可一鍵求救。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { loneClock, loneLastCheck, loneRemaining, loneState, nextLoneId, type LoneRejectKind, type LoneSession, type LoneState } from '../shared/loneWorker'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 作業紀錄（v-model） */
    modelValue?: LoneSession[]
    /** 可選的回報間隔（分鐘） */
    intervals?: number[]
    /** 逾時後的寬限分鐘數 */
    graceMinutes?: number
    operator?: string
    /** 倒數更新間隔 ms */
    tick?: number
    historyCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    intervals: () => [15, 30, 60],
    graceMinutes: 5,
    operator: '',
    tick: 1000,
    historyCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', sessions: LoneSession[]): void
  (e: 'start', session: LoneSession): void
  /** 報平安 */
  (e: 'check-in', session: LoneSession): void
  /** 寬限期後仍未回報（每次逾時只發一次） */
  (e: 'overdue', session: LoneSession): void
  /** 主動求救 */
  (e: 'panic', session: LoneSession): void
  (e: 'end', session: LoneSession): void
  (e: 'reject', kind: LoneRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.loneWorker)
useKeepFocus()

const list = shallowRef<LoneSession[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const name = ref('')
const location = ref('')
const interval = ref<number>(props.intervals[1] ?? props.intervals[0] ?? 30)
const intervalOptions = computed(() => props.intervals.map((m) => ({ label: t.value.minutes(m), value: m })))

const now = ref(Date.now())
const active = computed(() => list.value.filter((s) => s.endedAt === undefined))
const ended = computed(() =>
  list.value
    .filter((s) => s.endedAt !== undefined)
    .slice()
    .sort((a, b) => (b.endedAt as number) - (a.endedAt as number))
    .slice(0, props.historyCount),
)
const RANK: Record<LoneState, number> = { panic: 0, overdue: 1, due: 2, ok: 3, ended: 4 }
const cards = computed(() =>
  active.value
    .map((s) => ({ s, state: loneState(s, now.value, props.graceMinutes), left: loneRemaining(s, now.value) }))
    .sort((a, b) => RANK[a.state] - RANK[b.state] || a.left - b.left),
)
const alarmCount = computed(() => cards.value.filter((c) => c.state === 'panic' || c.state === 'overdue').length)

const STATE: Record<LoneState, { panel: string; badge: string; text: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', badge: 'bg-success-subtle text-success-on-subtle', text: 'text-content-primary' },
  due: { panel: 'border-warning bg-warning-subtle', badge: 'bg-warning-subtle text-warning-on-subtle', text: 'text-warning-on-subtle' },
  overdue: { panel: 'border-danger bg-danger-subtle', badge: 'bg-danger-subtle text-danger-on-subtle', text: 'text-danger-on-subtle' },
  panic: { panel: 'border-danger bg-danger-subtle', badge: 'bg-danger text-content-on-solid', text: 'text-danger-on-subtle' },
  ended: { panel: 'border-stroke-light bg-surface-primary', badge: 'bg-surface-tertiary text-content-secondary', text: 'text-content-secondary' },
}

type Tone = 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'schedule' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'crisis_alert' },
}
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone, sticky = false): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = sticky ? null : setTimeout(() => (flash.value = null), 5000)
}

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function reject(kind: LoneRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

function commit(next: LoneSession): void {
  const arr = list.value.slice()
  const i = arr.findIndex((s) => s.id === next.id)
  if (i >= 0) arr[i] = next
  else arr.push(next)
  list.value = arr
  emit('update:modelValue', arr)
}

function find(id: string): LoneSession | null {
  const s = list.value.find((x) => x.id === id)
  if (!s) return reject('notFound')
  if (s.endedAt !== undefined) return reject('ended')
  return s
}

/** 開始一段單獨作業 */
function start(input?: { name: string; location: string; interval?: number }): LoneSession | null {
  if (props.disabled) return null
  const who = (input?.name ?? name.value).trim()
  const where = (input?.location ?? location.value).trim()
  if (!who) return reject('noName')
  if (!where) return reject('noLocation')
  if (active.value.some((s) => s.name === who)) return reject('duplicate')
  const at = Date.now()
  now.value = at
  const s: LoneSession = {
    id: nextLoneId(list.value, at),
    name: who,
    location: where,
    startedAt: at,
    interval: input?.interval ?? interval.value,
    checks: [],
    alarms: [],
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit(s)
  emit('start', s)
  show(t.value.started(who, s.interval), 'ok')
  name.value = ''
  location.value = ''
  return s
}

/** 報平安：重新開始倒數 */
function checkIn(id: string): LoneSession | null {
  if (props.disabled) return null
  const s = find(id)
  if (!s) return null
  const at = Date.now()
  now.value = at
  const next: LoneSession = { ...s, checks: [...s.checks, at] }
  commit(next)
  emit('check-in', next)
  show(t.value.checkedIn(s.name), 'ok')
  return next
}

/** 主動求救 */
function panic(id: string): LoneSession | null {
  if (props.disabled) return null
  const s = find(id)
  if (!s) return null
  const at = Date.now()
  now.value = at
  const next: LoneSession = { ...s, alarms: [...s.alarms, { kind: 'panic', at }] }
  commit(next)
  emit('panic', next)
  show(t.value.panicMsg(s.name, s.location), 'bad', true)
  return next
}

/** 結束作業 */
function end(id: string): LoneSession | null {
  if (props.disabled) return null
  const s = find(id)
  if (!s) return null
  const at = Date.now()
  const next: LoneSession = { ...s, endedAt: at }
  commit(next)
  emit('end', next)
  show(t.value.endedMsg(s.name), 'ok')
  return next
}

/** 每次逾時只升級一次：以最後回報時間判斷是否已發過 overdue */
function sweep(): void {
  now.value = Date.now()
  if (props.disabled) return
  for (const s of active.value) {
    if (loneState(s, now.value, props.graceMinutes) !== 'overdue') continue
    const last = loneLastCheck(s)
    if (s.alarms.some((a) => a.kind === 'overdue' && a.at >= last)) continue
    const next: LoneSession = { ...s, alarms: [...s.alarms, { kind: 'overdue', at: now.value }] }
    commit(next)
    emit('overdue', next)
    show(t.value.overdueMsg(s.name, s.location), 'bad', true)
  }
}

let timer: ReturnType<typeof setInterval> | null = null
watch(
  () => active.value.length > 0,
  (on) => {
    if (on && !timer) timer = setInterval(sweep, props.tick)
    else if (!on && timer) {
      clearInterval(timer)
      timer = null
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ start, checkIn, panic, end })
</script>
