<template>
  <div class="flex flex-col gap-3" data-chpt-fire-watch>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-xs text-content-secondary" data-fw-rule>{{ t.rule(duration, interval) }}</span>
    </div>

    <form v-if="!disabled" class="grid items-end gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-3 grid-cols-1 sm:grid-cols-[1.4fr_1fr_1fr_auto]" :aria-label="t.start" data-fw-form @submit.prevent="start()">
      <ChptInput v-model="draft.location" size="sm" full-width :label="t.location" :placeholder="t.locationPh" data-fw-location />
      <ChptInput v-model="draft.permit" code size="sm" full-width :label="t.permit" :placeholder="t.permitPh" data-fw-permit />
      <ChptInput v-model="draft.watcher" size="sm" full-width :label="t.watcher" :placeholder="t.watcherPh" data-fw-watcher />
      <ChptButton type="submit" size="sm" color="primary" icon="local_fire_department" data-fw-start>{{ t.start }}</ChptButton>
    </form>

    <p v-if="flash" class="text-sm font-medium" :class="flash.ok ? 'text-success-on-subtle' : 'text-danger-on-subtle'" role="status" data-fw-message>{{ flash.text }}</p>

    <p v-if="!active.length" class="rounded-lg border border-dashed border-stroke-light px-3 py-4 text-center text-sm text-content-tertiary" data-fw-empty>{{ t.none }}</p>
    <ul v-else class="grid gap-3 grid-cols-1 lg:grid-cols-2" :aria-label="t.active" data-fw-active>
      <li v-for="w in active" :key="w.id" class="flex flex-col gap-2 rounded-lg border p-3" :class="STATE[stateOf(w)].panel" :data-fw-watch="w.id" :data-state="stateOf(w)">
        <div class="flex flex-wrap items-start gap-x-3 gap-y-1">
          <ChptIcon :size="22" :color="STATE[stateOf(w)].icon" class="shrink-0">{{ STATE[stateOf(w)].glyph }}</ChptIcon>
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words font-semibold text-content-primary">{{ w.location }}</span>
            <span class="block text-xs text-content-secondary">{{ w.id }}<template v-if="w.permit"> · {{ w.permit }}</template> · {{ t.watcherIs(w.watcher) }}<template v-if="w.restarts"> · {{ t.restarted(w.restarts) }}</template></span>
          </span>
          <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="STATE[stateOf(w)].chip" data-fw-state>{{ t.states[stateOf(w)] }}</span>
        </div>

        <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span class="text-2xl font-bold tabular-nums" :class="STATE[stateOf(w)].text" data-fw-remaining>{{ remainingText(w) }}</span>
          <span class="text-sm" :class="dueOf(w).cls" data-fw-due>{{ dueOf(w).text }}</span>
        </div>

        <ol class="flex gap-1" :aria-label="t.windows" data-fw-windows>
          <li
            v-for="(st, i) in windowsOf(w)"
            :key="i"
            class="flex h-7 min-w-0 flex-1 items-center justify-center rounded text-xs font-medium"
            :class="WIN[st]"
            :data-fw-window="i"
            :data-state="st"
            :aria-label="t.windowLabel(i + 1, t.windowStates[st])"
          >
            <ChptIcon v-if="st === 'done'" :size="16" color="current">check</ChptIcon>
            <ChptIcon v-else-if="st === 'missed'" :size="16" color="current">priority_high</ChptIcon>
            <span v-else aria-hidden="true">{{ (i + 1) * interval }}′</span>
          </li>
        </ol>

        <p v-if="w.alarm && w.alarm.resolvedAt === undefined" class="break-words rounded bg-danger-subtle px-2 py-1 text-sm text-danger-on-subtle" data-fw-alarm-note>{{ t.alarmAt(clock(w.alarm.at), w.alarm.note) }}</p>

        <div v-if="reporting === w.id" class="flex flex-col gap-2" data-fw-report-form>
          <ChptInput v-model="alarmNote" size="sm" full-width :label="t.alarmNote" :placeholder="t.alarmNotePh" data-fw-alarm-input />
          <div class="flex flex-wrap gap-2">
            <ChptButton size="sm" color="danger" icon="campaign" data-fw-alarm-confirm @click="raiseAlarm(w.id, alarmNote)">{{ t.alarmConfirm }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" data-fw-alarm-cancel @click="reporting = null">{{ t.cancel }}</ChptButton>
          </div>
        </div>
        <div v-else-if="!disabled" class="flex flex-wrap gap-2">
          <template v-if="stateOf(w) === 'alarm'">
            <ChptButton size="sm" color="primary" icon="restart_alt" data-fw-resolve @click="resolveAlarm(w.id)">{{ t.resolve }}</ChptButton>
          </template>
          <template v-else>
            <ChptButton v-if="stateOf(w) !== 'canClose'" size="sm" color="primary" icon="task_alt" data-fw-check @click="check(w.id)">{{ t.check }}</ChptButton>
            <ChptButton v-if="stateOf(w) === 'canClose'" size="sm" color="primary" icon="lock" data-fw-close @click="close(w.id)">{{ t.close }}</ChptButton>
            <ChptButton v-if="windowsOf(w).includes('missed')" size="sm" is-outline color="secondary" icon="restart_alt" data-fw-restart @click="restart(w.id)">{{ t.restart }}</ChptButton>
            <ChptButton size="sm" is-outline color="danger" icon="campaign" data-fw-report @click="openReport(w.id)">{{ t.report }}</ChptButton>
          </template>
        </div>
      </li>
    </ul>

    <div v-if="closed.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-fw-history>
        <li v-for="w in closed" :key="w.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-fw-closed="w.id">
          <ChptIcon :size="18" color="success" class="shrink-0">verified</ChptIcon>
          <span class="min-w-[8rem] flex-1 break-words text-content-primary">{{ w.location }}<template v-if="w.permit"> · {{ w.permit }}</template></span>
          <span class="text-xs text-content-secondary">{{ t.closedSummary(w.watcher, w.checks.length, w.restarts) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(w.startedAt) }}–{{ clock(w.closedAt ?? 0) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFireWatch - 動火後火警監視
 *
 * 動火作業結束後開始監視：倒數監視時間，每個巡查間隔都要按一次「巡查正常」，逾時標紅並發出 overdue。
 * 時間到且每個間隔都有巡查才能結案；漏掉的間隔只能重新計時；回報異常處理完畢後也要重新計時。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkFwClose,
  checkFwStart,
  fwNextDue,
  fwState,
  fwWindows,
  nextFwId,
  type FwRejectKind,
  type FwState,
  type FwWatch,
  type FwWindowState,
} from '../shared/fireWatch'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 監視紀錄（v-model） */
    modelValue?: FwWatch[]
    /** 監視分鐘數 */
    duration?: number
    /** 巡查間隔分鐘數 */
    interval?: number
    /** 每個間隔結束後的寬限分鐘數 */
    grace?: number
    /** 操作人 */
    operator?: string
    /** 顯示最近幾筆已結案 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    duration: 60,
    interval: 15,
    grace: 2,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', watches: FwWatch[]): void
  /** 開始監視 */
  (e: 'start', watch: FwWatch): void
  /** 巡查一次 */
  (e: 'check', watch: FwWatch): void
  /** 巡查逾時，每個間隔只發一次 */
  (e: 'overdue', watch: FwWatch): void
  /** 回報異常 */
  (e: 'alarm', watch: FwWatch): void
  /** 結案 */
  (e: 'close', watch: FwWatch): void
  /** 被擋下 */
  (e: 'reject', kind: FwRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.fireWatch)
useKeepFocus()

const list = shallowRef<FwWatch[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const opts = computed(() => ({ duration: props.duration, interval: props.interval, grace: props.grace }))
const now = ref(Date.now())
const stateOf = (w: FwWatch): FwState => fwState(w, now.value, opts.value)
const windowsOf = (w: FwWatch): FwWindowState[] => fwWindows(w, now.value, opts.value)

const active = computed(() => list.value.filter((w) => w.closedAt === undefined).sort((a, b) => a.startedAt - b.startedAt))
const closed = computed(() =>
  list.value
    .filter((w) => w.closedAt !== undefined)
    .sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))
    .slice(0, props.recentCount),
)

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${clock(at)}`
}
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}
function remainingText(w: FwWatch): string {
  const left = w.startedAt + props.duration * 60_000 - now.value
  return left > 0 ? t.value.remaining(mmss(left)) : t.value.elapsed
}
function dueOf(w: FwWatch): { text: string; cls: string } {
  const st = stateOf(w)
  if (st === 'alarm') return { text: t.value.alarmOpen, cls: 'font-medium text-danger' }
  if (st === 'canClose') return { text: t.value.readyToClose, cls: 'font-medium text-success-on-subtle' }
  if (windowsOf(w).includes('missed')) return { text: t.value.missed, cls: 'font-medium text-danger' }
  const due = fwNextDue(w, now.value, opts.value)
  if (due === null) return { text: t.value.allChecked, cls: 'text-content-secondary' }
  const left = due - now.value
  return left >= 0
    ? { text: t.value.nextCheck(clock(due), mmss(left)), cls: 'text-content-secondary' }
    : { text: t.value.checkLate(mmss(-left)), cls: 'font-medium text-warning-on-subtle' }
}

const STATE: Record<FwState, { panel: string; text: string; chip: string; icon: 'accent' | 'warning' | 'danger' | 'success' | 'content-tertiary'; glyph: string }> = {
  watching: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', chip: 'bg-accent-subtle text-accent-on-subtle', icon: 'accent', glyph: 'visibility' },
  checkDue: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', chip: 'bg-danger-solid text-content-on-solid', icon: 'danger', glyph: 'notification_important' },
  canClose: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', chip: 'bg-success-solid text-content-on-solid', icon: 'success', glyph: 'task_alt' },
  alarm: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', chip: 'bg-danger-solid text-content-on-solid', icon: 'danger', glyph: 'local_fire_department' },
  closed: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-secondary', chip: 'bg-surface-tertiary text-content-secondary', icon: 'content-tertiary', glyph: 'verified' },
}
const WIN: Record<FwWindowState, string> = {
  done: 'bg-success-solid text-content-on-solid',
  open: 'border-2 border-accent bg-accent-subtle text-accent-on-subtle',
  missed: 'bg-danger-solid text-content-on-solid',
  pending: 'bg-surface-tertiary text-content-tertiary',
}

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
function reject(kind: FwRejectKind): null {
  show(t.value[kind], false)
  emit('reject', kind)
  return null
}

function commit(next: FwWatch[]): void {
  list.value = next
  emit('update:modelValue', next)
}
function update(id: string, fn: (w: FwWatch) => FwWatch): FwWatch | null {
  const cur = list.value.find((w) => w.id === id)
  if (!cur) return null
  const nw = fn(cur)
  commit(list.value.map((w) => (w.id === id ? nw : w)))
  return nw
}
const by = () => (props.operator ? { by: props.operator } : {})

const draft = reactive({ location: '', permit: '', watcher: '' })

/** 開始監視（動火剛結束） */
function start(input?: { location: string; watcher: string; permit?: string }): FwWatch | null {
  if (props.disabled) return null
  const d = input ?? draft
  const kind = checkFwStart(d)
  if (kind) return reject(kind)
  now.value = Date.now()
  const w: FwWatch = {
    id: nextFwId(list.value, now.value),
    location: d.location.trim(),
    ...(d.permit?.trim() ? { permit: d.permit.trim() } : {}),
    watcher: d.watcher.trim(),
    startedAt: now.value,
    checks: [],
    restarts: 0,
    ...by(),
  }
  commit([...list.value, w])
  emit('start', w)
  show(t.value.started(w.location, props.duration), true)
  if (!input) {
    draft.location = ''
    draft.permit = ''
  }
  return w
}

/** 巡查正常 */
function check(id: string): FwWatch | null {
  if (props.disabled) return null
  now.value = Date.now()
  const w = update(id, (cur) => ({ ...cur, checks: [...cur.checks, { at: now.value, ...(props.operator ? { by: props.operator } : {}) }] }))
  if (w) {
    emit('check', w)
    show(t.value.checked(w.location, clock(now.value)), true)
  }
  return w
}

/** 重新計時（漏巡查或異常處理後） */
function restart(id: string): FwWatch | null {
  if (props.disabled) return null
  now.value = Date.now()
  const w = update(id, (cur) => ({ ...cur, startedAt: now.value, checks: [], restarts: cur.restarts + 1 }))
  if (w) show(t.value.restartedMsg(w.location, props.duration), true)
  return w
}

const reporting = ref<string | null>(null)
const alarmNote = ref('')
function openReport(id: string): void {
  reporting.value = id
  alarmNote.value = ''
}

/** 回報異常（冒煙、悶燒等） */
function raiseAlarm(id: string, note: string): FwWatch | null {
  if (props.disabled) return null
  now.value = Date.now()
  const w = update(id, (cur) => ({ ...cur, alarm: { at: now.value, note: note.trim() } }))
  reporting.value = null
  if (w) {
    emit('alarm', w)
    show(t.value.alarmRaised(w.location), false)
  }
  return w
}

/** 異常處理完畢，重新計時 */
function resolveAlarm(id: string): FwWatch | null {
  if (props.disabled) return null
  now.value = Date.now()
  const w = update(id, (cur) => ({
    ...cur,
    alarm: cur.alarm ? { ...cur.alarm, resolvedAt: now.value } : undefined,
    startedAt: now.value,
    checks: [],
    restarts: cur.restarts + 1,
  }))
  if (w) show(t.value.restartedMsg(w.location, props.duration), true)
  return w
}

/** 結案 */
function close(id: string): FwWatch | null {
  if (props.disabled) return null
  now.value = Date.now()
  const cur = list.value.find((w) => w.id === id)
  if (!cur) return null
  const kind = checkFwClose(cur, now.value, opts.value)
  if (kind) return reject(kind)
  const w = update(id, (c) => ({ ...c, closedAt: now.value }))
  if (w) {
    emit('close', w)
    show(t.value.closedMsg(w.location), true)
  }
  return w
}

// 每秒更新倒數，巡查逾時時每個間隔只提醒一次
const warned = new Set<string>()
function tick(): void {
  now.value = Date.now()
  for (const w of active.value) {
    if (w.alarm && w.alarm.resolvedAt === undefined) continue
    const ws = windowsOf(w)
    ws.forEach((st, i) => {
      const key = `${w.id}:${w.startedAt}:${i}`
      if (st === 'missed' && !warned.has(key)) {
        warned.add(key)
        emit('overdue', w)
        show(t.value.overdue(w.location, w.watcher), false)
      }
    })
  }
}
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ start, check, restart, raiseAlarm, resolveAlarm, close })
</script>
