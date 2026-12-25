<template>
  <div class="flex flex-col gap-3" data-chpt-break-relief>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-br-summary>{{ t.summary(breaks.length, takenCount, operators.length) }}</span>
    </div>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-medium" :class="TONE[flash.tone]" role="status" data-br-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="flash.tone === 'danger' ? 'danger' : 'success'">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ flash.text }}</span>
    </p>

    <ul class="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" :aria-label="t.stations" data-br-stations>
      <li
        v-for="row in rows"
        :key="row.station.id"
        class="flex flex-col gap-2 rounded-lg border p-3"
        :class="STATE[row.state].card"
        :data-br-station="row.station.id"
        :data-state="row.state"
      >
        <div class="flex items-start gap-2">
          <span class="min-w-0 flex-1">
            <span class="block text-xs text-content-secondary">{{ row.station.name }}</span>
            <span class="block break-words text-sm font-medium text-content-primary">{{ row.person ? row.person.name : t.vacant }}</span>
          </span>
          <span class="shrink-0 rounded border px-1.5 py-0.5 text-xs font-medium" :class="STATE[row.state].chip">{{ t.states[row.state] }}</span>
        </div>
        <p v-if="row.brk" class="text-xs tabular-nums" :class="row.state === 'overdue' ? 'font-medium text-danger' : 'text-content-secondary'" :data-br-cover="row.station.id">
          {{ row.state === 'overdue' ? t.overdue(personName(row.brk.reliever), minutesOver(row.brk)) : t.covering(personName(row.brk.reliever), minutesLeft(row.brk)) }}
        </p>
        <template v-if="row.person && !disabled">
          <div v-if="picking === row.person.id" class="flex flex-wrap items-end gap-2" :data-br-pick="row.station.id">
            <div class="min-w-[8rem] flex-1">
              <ChptSelect v-model="relieverChoice" :options="relieverOptions(row.station.id)" :label="t.reliever" :placeholder="t.pick" size="sm" full-width :data-br-reliever="row.station.id" />
            </div>
            <ChptButton size="sm" color="primary" :data-br-confirm="row.station.id" @click="confirmPick(row.person.id)">{{ t.confirm }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" @click="picking = null">{{ t.cancel }}</ChptButton>
          </div>
          <div v-else-if="row.state === 'working'">
            <ChptButton size="sm" is-outline color="secondary" icon="free_breakfast" :data-br-out="row.person.id" @click="startPick(row.person.id, row.station.id)">{{ t.sendBreak }}</ChptButton>
          </div>
          <div v-else-if="row.brk">
            <ChptButton size="sm" :color="row.state === 'overdue' ? 'danger' : 'primary'" icon="login" :data-br-back="row.person.id" @click="back(row.person.id)">{{ t.back }}</ChptButton>
          </div>
        </template>
      </li>
    </ul>

    <div class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.relievers }}</span>
      <ul class="flex flex-wrap gap-2" :aria-label="t.relievers" data-br-relievers>
        <li
          v-for="r in relievers"
          :key="r.p.id"
          class="flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm"
          :class="r.covering ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-light bg-surface-primary text-content-primary'"
          :data-br-reliever-chip="r.p.id"
        >
          <ChptIcon :size="16" :color="r.covering ? 'accent' : 'content-tertiary'">{{ r.covering ? 'swap_horiz' : 'person' }}</ChptIcon>
          <span>{{ r.covering ? t.coveringAt(r.p.name, stationName(r.covering)) : t.standby(r.p.name) }}</span>
        </li>
      </ul>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="badge" :placeholder="t.manual" :aria-label="t.manual" data-br-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.go }}</ChptButton>
    </form>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptBreakRelief - 輪休頂班
 *
 * 各站作業員輪流休息：送去休息時要選一位會那一站、目前沒事的頂班員（預選頂班專員），休息逾時標紅提醒；
 * 同一班每人休一次。刷證可直接切換休息與回崗。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import {
  brAvailableRelievers,
  brOnBreak,
  brStationState,
  brTaken,
  checkBrOut,
  findBrPerson,
  nextBrId,
  type BrBreak,
  type BrEntry,
  type BrPerson,
  type BrRejectKind,
  type BrStation,
  type BrStationState,
} from '../shared/breakRelief'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 休息紀錄（v-model） */
    modelValue: BrEntry[]
    /** 站別 */
    stations: BrStation[]
    /** 人員：有 station 的是作業員，沒有的是頂班員 */
    people: BrPerson[]
    /** 休息分鐘數 */
    breakMinutes?: number
    /** 這一班開始時間；之前的紀錄不算；不給時用今天 0 點 */
    shiftStart?: number
    /** 操作人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    breakMinutes: 30,
    shiftStart: undefined,
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', log: BrEntry[]): void
  /** 去休息 */
  (e: 'break', entry: BrEntry): void
  /** 回崗 */
  (e: 'back', entry: BrEntry): void
  /** 休息逾時（每次休息只發一次） */
  (e: 'overdue', person: string): void
  /** 被擋下 */
  (e: 'reject', kind: BrRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.breakRelief)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const log = shallowRef<BrEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (log.value = v),
)

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 30_000)

const shift = computed(() => {
  if (props.shiftStart !== undefined) return props.shiftStart
  const d = new Date(now.value)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
})
const breaks = computed(() => brOnBreak(props.people, log.value, shift.value))
const taken = computed(() => brTaken(log.value, shift.value))
const operators = computed(() => props.people.filter((p) => p.station))
const takenCount = computed(() => operators.value.filter((p) => taken.value.has(p.id)).length)

const rows = computed(() =>
  props.stations.map((station) => {
    const person = props.people.find((p) => p.station === station.id) ?? null
    const state: BrStationState = person ? brStationState(person, props.people, log.value, now.value, props.breakMinutes, shift.value) : 'working'
    const brk = person ? (breaks.value.find((b) => b.person === person.id) ?? null) : null
    return { station, person, state, brk }
  }),
)
const relievers = computed(() =>
  props.people.filter((p) => !p.station).map((p) => ({ p, covering: breaks.value.find((b) => b.reliever === p.id)?.station ?? null })),
)

const personName = (id: string) => props.people.find((p) => p.id === id)?.name ?? id
const stationName = (id: string) => props.stations.find((s) => s.id === id)?.name ?? id
const minutesLeft = (b: BrBreak) => Math.max(0, Math.ceil((b.since + props.breakMinutes * 60_000 - now.value) / 60_000))
const minutesOver = (b: BrBreak) => Math.max(1, Math.floor((now.value - b.since - props.breakMinutes * 60_000) / 60_000))

const STATE: Record<BrStationState, { card: string; chip: string }> = {
  working: { card: 'border-stroke-light bg-surface-primary', chip: 'border-stroke-light bg-surface-secondary text-content-secondary' },
  onBreak: { card: 'border-accent bg-accent-subtle', chip: 'border-accent bg-surface-primary text-accent-on-subtle' },
  overdue: { card: 'border-danger bg-danger-subtle', chip: 'border-danger bg-surface-primary text-danger-on-subtle' },
  done: { card: 'border-success bg-success-subtle', chip: 'border-success bg-surface-primary text-success-on-subtle' },
}
const TONE = {
  danger: 'border-danger bg-danger-subtle text-danger-on-subtle',
  success: 'border-success bg-success-subtle text-success-on-subtle',
} as const
type Tone = keyof typeof TONE
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

// 逾時只通知一次
const warned = new Set<string>()
watch(
  rows,
  (list) => {
    for (const r of list) {
      if (r.state !== 'overdue' || !r.brk) continue
      const key = `${r.brk.person}@${r.brk.since}`
      if (warned.has(key)) continue
      warned.add(key)
      emit('overdue', r.brk.person)
      speak(t.value.overdueAlert(personName(r.brk.person), r.station.name), { politeness: 'assertive' })
    }
  },
  { immediate: true },
)

function reject(kind: BrRejectKind, code: string): null {
  const m = t.value
  const name = personName(code)
  const texts: Record<BrRejectKind, () => string> = {
    unknownPerson: () => m.unknownPerson(code),
    noStation: () => m.noStation(name),
    onBreak: () => m.onBreak(name),
    hadBreak: () => m.hadBreak(name),
    notOnBreak: () => m.notOnBreak(name),
    noReliever: () => m.noReliever(stationName(findBrPerson(props.people, code)?.station ?? '')),
    relieverBusy: () => m.relieverBusy(name),
    relieverNotQualified: () => m.relieverNotQualified(name),
  }
  beep.play('ng')
  show(texts[kind](), 'danger')
  emit('reject', kind, code)
  return null
}

function append(entry: Omit<BrEntry, 'id' | 'at' | 'by'>): BrEntry {
  const at = Date.now()
  now.value = at
  const e: BrEntry = { id: nextBrId(log.value, at), at, ...entry, ...(props.operator ? { by: props.operator } : {}) }
  const next = [...log.value, e]
  log.value = next
  emit('update:modelValue', next)
  return e
}

/** 送去休息；不指定頂班員時用第一位可用的 */
function sendBreak(code: string, reliever?: string): BrEntry | null {
  if (props.disabled) return null
  const kind = checkBrOut(props.people, log.value, code, reliever, shift.value)
  const p = findBrPerson(props.people, code)
  if (kind) {
    // 問題出在頂班員身上時，回報頂班員的工號
    const aboutReliever = !!p && !!reliever && (kind === 'relieverBusy' || kind === 'relieverNotQualified' || kind === 'unknownPerson')
    return reject(kind, aboutReliever ? (reliever as string).trim() : (p?.id ?? code.trim()))
  }
  const person = p as BrPerson
  const r = reliever ?? brAvailableRelievers(props.people, log.value, person.station as string, shift.value)[0].id
  const rid = (findBrPerson(props.people, r) as BrPerson).id
  const entry = append({ kind: 'out', person: person.id, reliever: rid })
  picking.value = null
  emit('break', entry)
  beep.play('ok')
  show(t.value.sent(person.name, personName(rid), stationName(person.station as string)), 'success')
  return entry
}

/** 回崗 */
function back(code: string): BrEntry | null {
  if (props.disabled) return null
  const p = findBrPerson(props.people, code)
  if (!p) return reject('unknownPerson', code.trim())
  const b = breaks.value.find((x) => x.person === p.id)
  if (!b) return reject('notOnBreak', p.id)
  const entry = append({ kind: 'back', person: p.id })
  emit('back', entry)
  beep.play('ok')
  show(t.value.backed(p.name, Math.round((entry.at - b.since) / 60_000)), 'success')
  return entry
}

const picking = ref<string | null>(null)
const relieverChoice = ref<string>('')
const relieverOptions = (station: string) => brAvailableRelievers(props.people, log.value, station, shift.value).map((p) => ({ label: p.name, value: p.id }))
function startPick(person: string, station: string): void {
  const opts = relieverOptions(station)
  if (!opts.length) {
    reject('noReliever', person)
    return
  }
  picking.value = person
  relieverChoice.value = opts[0].value
}
function confirmPick(person: string): void {
  sendBreak(person, relieverChoice.value || undefined)
}

/** 刷證：上班中就送去休息，休息中就回崗 */
function scan(code: string): BrEntry | null {
  if (props.disabled || !code.trim()) return null
  const p = findBrPerson(props.people, code)
  if (p && breaks.value.some((b) => b.person === p.id)) return back(p.id)
  return sendBreak(code)
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  clearInterval(ticker)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, sendBreak, back, onBreak: breaks })
</script>
