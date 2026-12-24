<template>
  <div class="flex flex-col gap-3" data-chpt-lockout :data-phase="state.phase">
    <div class="flex flex-wrap items-center gap-3 rounded-lg border p-4" :class="PHASE[state.phase].panel" role="status" data-lockout-banner>
      <ChptIcon :size="32" :color="PHASE[state.phase].icon">{{ PHASE[state.phase].symbol }}</ChptIcon>
      <div class="flex min-w-[10rem] flex-1 flex-col">
        <span v-if="title" class="text-sm font-medium text-content-secondary">{{ title }}</span>
        <span class="text-lg font-bold" :class="PHASE[state.phase].text" data-lockout-title>{{ phaseTitle }}</span>
        <span class="text-sm text-content-secondary" data-lockout-detail>{{ phaseDetail }}</span>
      </div>
      <ChptButton v-if="state.phase === 'locked'" color="success" icon="power_off" size="lg" :disabled="disabled || !person" data-lockout-verify @click="verify()">{{ t.verify }}</ChptButton>
    </div>

    <p v-if="!person" class="flex items-center gap-2 text-sm text-warning-on-subtle" data-lockout-no-person>
      <ChptIcon :size="20" color="warning">badge</ChptIcon>{{ t.noPerson }}
    </p>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 15rem), 1fr))' }" :aria-label="t.points" data-lockout-points>
      <li
        v-for="p in points"
        :key="p.id"
        class="flex flex-col gap-2 rounded-lg border p-3"
        :class="state.byPoint[p.id]?.length ? 'border-danger bg-danger-subtle' : 'border-stroke-light bg-surface-primary'"
        :data-lockout-point="p.id"
        :data-locks="state.byPoint[p.id]?.length ?? 0"
      >
        <div class="flex items-start gap-2">
          <ChptIcon :size="24" :color="state.byPoint[p.id]?.length ? 'danger' : 'content-tertiary'">{{ TYPE_ICON[p.type ?? 'other'] }}</ChptIcon>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="font-semibold text-content-primary">{{ p.name }}</span>
            <span class="text-xs text-content-secondary">{{ typeLabel(p.type ?? 'other') }}<template v-if="p.hint"> · {{ p.hint }}</template></span>
          </span>
        </div>
        <ul v-if="state.byPoint[p.id]?.length" class="flex flex-wrap gap-1.5">
          <li
            v-for="l in state.byPoint[p.id]"
            :key="l.person"
            class="flex items-center gap-1 rounded-full bg-surface-primary px-2 py-0.5 text-xs font-medium text-content-primary"
            :data-lockout-lock="l.person"
          >
            <ChptIcon :size="14" color="danger">lock</ChptIcon>{{ l.person }}<template v-if="l.lock !== l.person"> · {{ l.lock }}</template>
          </li>
        </ul>
        <p v-else class="text-xs text-content-tertiary">{{ t.unlocked }}</p>
        <p v-if="person && missingFor(p.id)" class="text-xs font-medium text-danger-on-subtle">{{ t.youMissing }}</p>
        <div v-if="person && !disabled" class="flex flex-wrap gap-2">
          <ChptButton
            v-if="!hasMine(p.id)"
            size="sm"
            color="danger"
            icon="lock"
            :is-outline="pendingPoint !== p.id"
            :disabled="state.phase === 'unlocking'"
            :data-lockout-lock-btn="p.id"
            @click="onLockClick(p.id)"
          >
            {{ pendingPoint === p.id ? t.scanLock : t.lock }}
          </ChptButton>
          <ChptButton v-else size="sm" color="secondary" is-outline icon="lock_open" :data-lockout-unlock-btn="p.id" @click="unlock(p.id)">
            {{ t.unlock }}
          </ChptButton>
        </div>
      </li>
    </ul>

    <p v-if="flash" class="flex items-center gap-1.5 text-base font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-lockout-message>
      <ChptIcon :size="22" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
      {{ flash.text }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLockout - 上鎖掛牌（LOTO）
 *
 * 維修、清潔前隔離每個能源點：每位作業人員在每個點掛上自己的鎖（可掃鎖具編號），
 * 全部上鎖後試啟動確認零能量，才顯示「可以作業」。完工後每人只能解自己的鎖，全部解鎖才能復機。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkLock,
  checkUnlock,
  lockoutState,
  type EnergyPoint,
  type EnergyType,
  type LockoutEntry,
  type LockoutLock,
  type LockoutPhase,
  type LockoutRejectKind,
  type LockoutVerify,
} from '../shared/lockout'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 上鎖紀錄（v-model） */
    modelValue: LockoutEntry[]
    /** 能源點 */
    points: EnergyPoint[]
    /** 目前操作的人（例如 ChptBadgeLogin 刷卡的人）；沒有時只能看 */
    person?: string
    /** 每個人都要鎖住每個能源點（false 時每個點至少一把鎖） */
    perPerson?: boolean
    /** 上鎖時要掃鎖具編號（false 時以人名當鎖具編號） */
    requireLockId?: boolean
    /** 標題，例如設備名稱 */
    title?: string
    listen?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    person: '',
    perPerson: true,
    requireLockId: false,
    title: '',
    listen: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', entries: LockoutEntry[]): void
  /** 上鎖 */
  (e: 'lock', entry: LockoutLock): void
  /** 解鎖 */
  (e: 'unlock', entry: LockoutLock): void
  /** 確認零能量 */
  (e: 'verify', entry: LockoutVerify): void
  /** 進入可以作業 */
  (e: 'safe'): void
  /** 全部解鎖，可以復機 */
  (e: 'released'): void
  /** 被擋下 */
  (e: 'reject', kind: LockoutRejectKind, point: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.lockout)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<LockoutEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const state = computed(() => lockoutState(props.points, list.value, props.perPerson))
const pendingPoint = ref<string | null>(null)

watch(
  () => state.value.phase,
  (phase: LockoutPhase, old: LockoutPhase) => {
    if (phase === 'safe' && old !== 'safe') {
      beep.play('done')
      speak(t.value.safe)
      emit('safe')
    }
    if (phase === 'idle' && (old === 'unlocking' || old === 'safe')) {
      beep.play('done')
      speak(t.value.released)
      emit('released')
    }
  },
)

const PHASE = {
  idle: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-primary', icon: 'content-tertiary', symbol: 'lock_open' },
  locking: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', symbol: 'lock_clock' },
  locked: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', symbol: 'lock' },
  safe: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success', symbol: 'verified_user' },
  unlocking: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', symbol: 'lock_reset' },
} as const
const TYPE_ICON: Record<EnergyType, string> = {
  electrical: 'bolt',
  pneumatic: 'air',
  hydraulic: 'water_drop',
  mechanical: 'settings',
  thermal: 'local_fire_department',
  chemical: 'science',
  other: 'power_settings_new',
}
function typeLabel(type: EnergyType): string {
  return t.value.types[type]
}

const lockedPoints = computed(() => props.points.filter((p) => state.value.byPoint[p.id]?.length).length)
const phaseTitle = computed(() => t.value.phase[state.value.phase])
const phaseDetail = computed(() => {
  const s = state.value
  switch (s.phase) {
    case 'idle':
      return t.value.idleDetail
    case 'locking': {
      const missing = Object.entries(s.missing).map(([who, pts]) => t.value.personMissing(who, pts.length))
      return [t.value.pointsLocked(lockedPoints.value, props.points.length), ...missing].join(' · ')
    }
    case 'locked':
      return t.value.lockedDetail(s.persons.length)
    case 'safe':
      return t.value.safeDetail(s.persons.join('、'))
    case 'unlocking':
      return t.value.unlockingDetail(s.active.length, s.persons.join('、'))
  }
  return ''
})

const same = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase()
function hasMine(point: string): boolean {
  return !!state.value.byPoint[point]?.some((l) => same(l.person, props.person))
}
function missingFor(point: string): boolean {
  const key = Object.keys(state.value.missing).find((k) => same(k, props.person))
  return !!key && state.value.missing[key]!.includes(point)
}
function pointName(id: string): string {
  return props.points.find((p) => p.id === id)?.name ?? id
}

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
function reject(kind: LockoutRejectKind, point: string): null {
  const text = {
    point: t.value.badPoint(point),
    already: t.value.already(pointName(point)),
    lockInUse: t.value.lockInUse,
    notLocked: t.value.notLocked(pointName(point)),
    notOwner: t.value.notOwner(pointName(point)),
    notReady: t.value.notReady,
  }[kind]
  beep.play('ng')
  show(text, false)
  emit('reject', kind, point)
  return null
}

function commit(next: LockoutEntry[]): void {
  list.value = next
  emit('update:modelValue', next)
}
let seq = 0
const nextId = (p: string, at: number) => `${p}-${at}-${++seq}`

/** 目前的人在能源點上鎖；requireLockId 時要給鎖具編號 */
function lock(point: string, lockId?: string): LockoutLock | null {
  if (props.disabled || !props.person) return null
  if (state.value.phase === 'unlocking') return reject('notReady', point)
  const id = (lockId ?? '').trim() || (props.requireLockId ? '' : props.person)
  if (!id) {
    pendingPoint.value = point
    return null
  }
  const kind = checkLock(props.points, list.value, point, props.person, id)
  if (kind) return reject(kind, point)
  const at = Date.now()
  const e: LockoutLock = { id: nextId('lock', at), type: 'lock', point, person: props.person, lock: id, at }
  commit([...list.value, e])
  pendingPoint.value = null
  beep.play('ok')
  show(t.value.locked(pointName(point)), true)
  emit('lock', e)
  return e
}

/** 目前的人解開自己在能源點的鎖 */
function unlock(point: string): LockoutLock | null {
  if (props.disabled || !props.person) return null
  const kind = checkUnlock(list.value, point, props.person)
  if (kind) return reject(kind, point)
  const mine = state.value.byPoint[point]!.find((l) => same(l.person, props.person))!
  const at = Math.max(Date.now(), mine.at)
  const e: LockoutLock = { id: nextId('unlock', at), type: 'unlock', point, person: mine.person, lock: mine.lock, at }
  commit([...list.value, e])
  beep.play('tap')
  show(t.value.unlockedMsg(pointName(point)), true)
  emit('unlock', e)
  return e
}

/** 全部上鎖後確認零能量（試啟動不動作） */
function verify(): LockoutVerify | null {
  if (props.disabled || !props.person) return null
  if (state.value.phase !== 'locked') return reject('notReady', '')
  const at = Date.now()
  const e: LockoutVerify = { id: nextId('verify', at), type: 'verify', person: props.person, at }
  commit([...list.value, e])
  emit('verify', e)
  return e
}

function onLockClick(point: string): void {
  if (props.requireLockId) {
    pendingPoint.value = pendingPoint.value === point ? null : point
    if (pendingPoint.value) speak(t.value.scanLockFor(pointName(point)))
    return
  }
  lock(point)
}

useScanListener({
  onScan: (code) => {
    if (pendingPoint.value) void lock(pendingPoint.value, code)
  },
  enabled: () => props.listen && !props.disabled && !!pendingPoint.value,
})

watch(
  () => props.person,
  () => (pendingPoint.value = null),
)

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ lock, unlock, verify, state })
</script>
