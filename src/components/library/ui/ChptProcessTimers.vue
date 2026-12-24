<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-process-timers>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-content-secondary" data-timers-summary>
      <span>{{ t.countRunning(counts.running + counts.paused) }}</span>
      <span v-if="counts.done" class="font-medium text-danger">{{ t.countDone(counts.done) }}</span>
      <span>{{ t.countIdle(counts.idle) }}</span>
    </div>

    <ul class="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3" data-timers-list>
      <li
        v-for="v in views"
        :key="v.timer.id"
        class="relative flex flex-col gap-2 rounded-lg border-2 bg-surface-primary p-3"
        :class="cardClass(v)"
        :data-timer="v.timer.id"
        :data-state="v.state"
      >
        <span v-if="v.state === 'done' && !v.timer.acknowledged" class="pointer-events-none absolute -inset-0.5 rounded-lg ring-4 ring-danger/40 motion-safe:animate-pulse" aria-hidden="true" />
        <div class="flex items-start gap-2">
          <div class="min-w-0 flex-1">
            <div class="truncate text-base font-bold text-content-primary">{{ v.timer.label }}</div>
            <div v-if="v.timer.note && v.state !== 'idle'" class="truncate font-mono text-xs text-content-secondary" data-timer-note>{{ v.timer.note }}</div>
          </div>
          <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(v)" data-timer-state>{{ stateText(v) }}</span>
        </div>

        <div class="flex items-baseline justify-between gap-2">
          <span
            class="font-mono text-3xl font-bold tabular-nums"
            :class="v.state === 'done' ? 'text-danger' : v.state === 'idle' ? 'text-content-tertiary' : v.ending ? 'text-warning' : 'text-content-primary'"
            role="timer"
            :aria-label="clockLabel(v)"
            data-timer-clock
          >{{ clockText(v) }}</span>
          <span v-if="v.state !== 'idle'" class="text-xs tabular-nums text-content-tertiary">{{ t.of(formatTimerClock(v.total)) }}</span>
        </div>
        <div class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <div class="h-full rounded-full transition-[width] duration-500" :class="v.state === 'done' ? 'bg-danger' : v.ending ? 'bg-warning' : 'bg-primary'" :style="{ width: `${v.percent}%` }" />
        </div>

        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <template v-if="v.state === 'idle'">
            <template v-if="presets.length">
              <ChptButton
                v-for="p in presets"
                :key="p.label"
                size="sm"
                is-outline
                icon="play_arrow"
                :aria-label="t.startWith(v.timer.label, p.label)"
                data-timer-preset
                @click="start(v.timer.id, { duration: p.duration })"
              >{{ p.label }}</ChptButton>
            </template>
            <ChptButton v-else size="sm" icon="play_arrow" :disabled="!v.timer.duration" data-timer-start @click="start(v.timer.id)">{{ t.start }}</ChptButton>
          </template>
          <template v-else-if="v.state === 'done'">
            <ChptButton size="sm" color="danger" icon="outbox" data-timer-take @click="take(v.timer.id)">{{ t.take }}</ChptButton>
            <ChptButton v-if="!v.timer.acknowledged" size="sm" is-outline color="secondary" icon="notifications_off" data-timer-ack @click="acknowledge(v.timer.id)">{{ t.mute }}</ChptButton>
          </template>
          <template v-else>
            <ChptButton v-if="allowPause && v.state === 'running'" size="sm" is-outline color="secondary" icon="pause" data-timer-pause @click="pause(v.timer.id)">{{ t.pause }}</ChptButton>
            <ChptButton v-if="v.state === 'paused'" size="sm" icon="play_arrow" data-timer-resume @click="resume(v.timer.id)">{{ t.resume }}</ChptButton>
            <ChptButton size="sm" is-outline color="danger" icon="stop" data-timer-stop @click="stop(v.timer.id)">{{ confirmStop === v.timer.id ? t.stopConfirm : t.stop }}</ChptButton>
          </template>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptProcessTimers - 製程計時（多槽位）
 *
 * 烤箱、固化、靜置、回溫等好幾個槽位同時計時：選預設時間開始、暫停 / 繼續、到點警報（重複提醒直到靜音或取出）、
 * 逾時顯示超過多久。時間用開始時間算，休眠或重新整理後接回 v-model 仍然正確。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import {
  acknowledgeTimer,
  formatTimerClock,
  pauseTimer,
  resetTimer,
  resumeTimer,
  startTimer,
  timerElapsed,
  timerRemaining,
  timerState,
  type ProcessTimer,
  type ProcessTimerState,
  type StartTimerOptions,
} from '../shared/processTimers'
import { useKeepFocus } from '../shared/useKeepFocus'

export interface ProcessTimerPreset {
  label: string
  /** 毫秒 */
  duration: number
}

const props = withDefaults(
  defineProps<{
    /** 槽位 */
    modelValue: ProcessTimer[]
    /** 開始時可選的時間（例如「烘烤 4 小時」「固化 30 分」）；沒給時用各槽位的 duration */
    presets?: ProcessTimerPreset[]
    /** 剩下多少毫秒時變成警示色（預設 60 秒） */
    warnBefore?: number
    /** 到點後每隔多久再響一次（毫秒）；0 不重複 */
    alarmInterval?: number
    /** 可以暫停 */
    allowPause?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    presets: () => [],
    warnBefore: 60_000,
    alarmInterval: 15_000,
    allowPause: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', timers: ProcessTimer[]): void
  /** 開始計時 */
  (e: 'start', timer: ProcessTimer): void
  (e: 'pause', timer: ProcessTimer): void
  (e: 'resume', timer: ProcessTimer): void
  /** 到點前停止；elapsed 為已計的毫秒 */
  (e: 'stop', timer: ProcessTimer, elapsed: number): void
  /** 時間到 */
  (e: 'due', timer: ProcessTimer): void
  /** 到點後靜音 */
  (e: 'acknowledge', timer: ProcessTimer): void
  /** 到點後取出；overdue 為超過的毫秒 */
  (e: 'take', timer: ProcessTimer, overdue: number): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.processTimers)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 同一個 tick 內連續操作時 props 還沒更新，所以自己保留最新的清單
const list = shallowRef<ProcessTimer[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: ProcessTimer[]): void {
  list.value = next
  emit('update:modelValue', next)
}
function update(id: string, fn: (x: ProcessTimer) => ProcessTimer): ProcessTimer | null {
  const cur = list.value.find((x) => x.id === id)
  if (!cur) return null
  const next = fn(cur)
  if (next !== cur) commit(list.value.map((x) => (x === cur ? next : x)))
  return next
}

const now = ref(Date.now())

interface TimerView {
  timer: ProcessTimer
  state: ProcessTimerState
  remaining: number
  total: number
  percent: number
  ending: boolean
}
const views = computed<TimerView[]>(() =>
  list.value.map((timer) => {
    const state = timerState(timer, now.value)
    const remaining = timerRemaining(timer, now.value)
    const total = timer.target ?? timer.duration ?? 0
    const percent = state === 'idle' ? 0 : total > 0 ? Math.min(100, (timerElapsed(timer, now.value) / total) * 100) : 100
    return { timer, state, remaining, total, percent, ending: state === 'running' && remaining <= props.warnBefore }
  }),
)
const counts = computed(() => {
  const c = { idle: 0, running: 0, paused: 0, done: 0 }
  for (const v of views.value) c[v.state]++
  return c
})

function stateText(v: TimerView): string {
  if (v.state === 'running' && v.ending) return t.value.ending
  return t.value.state[v.state]
}
function chipClass(v: TimerView): string {
  if (v.state === 'done') return 'bg-danger-subtle text-danger-on-subtle'
  if (v.state === 'paused' || v.ending) return 'bg-warning-subtle text-warning-on-subtle'
  if (v.state === 'running') return 'bg-success-subtle text-success-on-subtle'
  return 'bg-surface-tertiary text-content-secondary'
}
function cardClass(v: TimerView): string {
  if (v.state === 'done') return v.timer.acknowledged ? 'border-danger-subtle-border' : 'border-danger'
  if (v.ending) return 'border-warning-subtle-border'
  if (v.state === 'running') return 'border-stroke-focus'
  return 'border-stroke-light'
}
function clockText(v: TimerView): string {
  if (v.state === 'idle') return v.timer.duration ? formatTimerClock(v.timer.duration) : '--:--'
  return (v.state === 'done' ? '+' : '') + formatTimerClock(v.remaining)
}
function clockLabel(v: TimerView): string {
  if (v.state === 'idle') return v.timer.duration ? t.value.clockIdle(formatTimerClock(v.timer.duration)) : t.value.state.idle
  if (v.state === 'done') return t.value.clockOverdue(formatTimerClock(v.remaining))
  return t.value.clockRemaining(formatTimerClock(v.remaining))
}

// ---- 到點偵測與重複提醒
// 掛上時已經到點的（例如重新整理）不再送 due，只靠重複提醒
const notified = new Set<string>()
const keyOf = (x: ProcessTimer): string => `${x.id}@${x.startedAt}`
for (const v of views.value) if (v.state === 'done') notified.add(keyOf(v.timer))
let lastAlarm = 0

function tick(): void {
  now.value = Date.now()
  let fresh = false
  for (const v of views.value) {
    if (v.state !== 'done' || notified.has(keyOf(v.timer))) continue
    notified.add(keyOf(v.timer))
    fresh = true
    speak(t.value.due(v.timer.label), { politeness: 'assertive' })
    emit('due', v.timer)
  }
  if (fresh) {
    beep.play('done')
    lastAlarm = now.value
  } else if (props.alarmInterval > 0 && views.value.some((v) => v.state === 'done' && !v.timer.acknowledged) && now.value - lastAlarm >= props.alarmInterval) {
    beep.play('warn')
    lastAlarm = now.value
  }
}
const ticker = setInterval(tick, 500)

// ---- 操作
function start(id: string, options: Omit<StartTimerOptions, 'now'> = {}): boolean {
  if (props.disabled) return false
  const cur = list.value.find((x) => x.id === id)
  if (!cur || timerState(cur, Date.now()) !== 'idle') return false
  const duration = options.duration ?? cur.duration ?? 0
  if (duration <= 0) return false
  const next = update(id, (x) => startTimer(x, { ...options, duration, now: Date.now() }))
  if (!next) return false
  now.value = Date.now()
  beep.play('tap')
  speak(t.value.started(next.label, formatTimerClock(duration)))
  emit('start', next)
  return true
}
function pause(id: string): boolean {
  if (props.disabled || !props.allowPause) return false
  const before = list.value.find((x) => x.id === id)
  const next = update(id, (x) => pauseTimer(x, Date.now()))
  if (!next || next === before) return false
  speak(t.value.paused(next.label))
  emit('pause', next)
  return true
}
function resume(id: string): boolean {
  if (props.disabled) return false
  const before = list.value.find((x) => x.id === id)
  const next = update(id, (x) => resumeTimer(x, Date.now()))
  if (!next || next === before) return false
  speak(t.value.resumed(next.label))
  emit('resume', next)
  return true
}

// 停止要按兩次（3 秒內），避免誤觸把計時清掉
const confirmStop = ref<string | null>(null)
let stopTimer: ReturnType<typeof setTimeout> | null = null
onBeforeUnmount(() => {
  clearInterval(ticker)
  if (stopTimer) clearTimeout(stopTimer)
})
function stop(id: string, force = false): boolean {
  if (props.disabled) return false
  const cur = list.value.find((x) => x.id === id)
  if (!cur) return false
  const state = timerState(cur, Date.now())
  if (state !== 'running' && state !== 'paused') return false
  if (!force && confirmStop.value !== id) {
    confirmStop.value = id
    if (stopTimer) clearTimeout(stopTimer)
    stopTimer = setTimeout(() => (confirmStop.value = null), 3000)
    return false
  }
  confirmStop.value = null
  const elapsed = timerElapsed(cur, Date.now())
  update(id, resetTimer)
  speak(t.value.stopped(cur.label))
  emit('stop', cur, elapsed)
  return true
}
function acknowledge(id: string): boolean {
  const cur = list.value.find((x) => x.id === id)
  if (!cur || cur.acknowledged || timerState(cur, Date.now()) !== 'done') return false
  const next = update(id, acknowledgeTimer)
  if (next) emit('acknowledge', next)
  return true
}
function take(id: string): boolean {
  if (props.disabled) return false
  const cur = list.value.find((x) => x.id === id)
  if (!cur || timerState(cur, Date.now()) !== 'done') return false
  const overdue = -timerRemaining(cur, Date.now())
  update(id, resetTimer)
  beep.play('ok')
  speak(t.value.taken(cur.label, formatTimerClock(overdue)))
  emit('take', cur, overdue)
  return true
}

defineExpose({ start, pause, resume, stop: (id: string) => stop(id, true), acknowledge, take })
</script>
