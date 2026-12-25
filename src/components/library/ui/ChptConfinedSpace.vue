<template>
  <div class="flex flex-col gap-3" data-chpt-confined-space :data-gas="gasState">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || space.name }}</span>
      <span class="text-sm tabular-nums" :class="inside.length >= space.maxEntrants ? 'font-medium text-warning-on-subtle' : 'text-content-secondary'" data-cse-count>{{ t.count(inside.length, space.maxEntrants) }}</span>
    </div>

    <div v-if="evacuate" class="flex items-start gap-2 rounded-lg border border-danger bg-danger-subtle p-3 text-base font-semibold text-danger-on-subtle" role="alert" data-cse-evacuate>
      <ChptIcon :size="24" color="danger">campaign</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ t.evacuate(inside.map((i) => personName(i.person)).join(t.sep)) }}</span>
    </div>

    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <div class="flex items-start gap-2 rounded-lg border p-3" :class="attendant ? 'border-stroke-light bg-surface-secondary' : 'border-danger bg-danger-subtle'" data-cse-attendant>
        <ChptIcon :size="20" :color="attendant ? 'success' : 'danger'" class="shrink-0">visibility</ChptIcon>
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <span class="text-xs text-content-secondary">{{ t.attendant }}</span>
          <span class="break-words text-sm font-medium" :class="attendant ? 'text-content-primary' : 'text-danger-on-subtle'" data-cse-attendant-name>{{ attendant ? personName(attendant) : t.noAttendantShort }}</span>
        </div>
        <ChptButton v-if="attendant && !disabled" size="2xs" is-outline color="secondary" data-cse-attendant-leave @click="setAttendant(null)">{{ t.leave }}</ChptButton>
      </div>
      <div class="flex items-start gap-2 rounded-lg border p-3" :class="GAS[gasState].panel" data-cse-gas-status>
        <ChptIcon :size="20" :color="GAS[gasState].icon" class="shrink-0">air</ChptIcon>
        <div class="flex min-w-0 flex-1 flex-col gap-1">
          <span class="text-xs text-content-secondary">{{ t.gas }}</span>
          <span class="break-words text-sm font-medium" :class="GAS[gasState].text" data-cse-gas-text>{{ gasText }}</span>
        </div>
      </div>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-cse-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-cse-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : 'contactless' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : mode === 'entry' ? t.scanEntry : t.scanAttendant }}</span>
      </p>
      <div v-if="!disabled" class="flex flex-wrap items-center gap-3">
        <ChptSegmented v-model="mode" size="sm" :options="modeOptions" :aria-label="t.mode" data-cse-mode />
        <form v-if="manual" class="flex min-w-[12rem] flex-1 gap-2" @submit.prevent="submitManual">
          <div class="min-w-0 flex-1">
            <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="badge" :placeholder="t.manual" :aria-label="t.manual" data-cse-manual />
          </div>
          <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.go }}</ChptButton>
        </form>
      </div>
    </div>

    <div v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light p-3" data-cse-gas-form>
      <span class="text-sm font-medium text-content-primary">{{ t.gasTest }}</span>
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <ChptInputNumber
          v-for="g in space.gases"
          :key="g.id"
          v-model="gasInput[g.id]"
          :controls="false"
          :step="0.1"
          :unit="g.unit"
          :label="`${g.label} ${gasRangeText(g)}`"
          size="sm"
          full-width
          :invalid="gasInput[g.id] != null && !gasInRange(g, gasInput[g.id] as number)"
          :data-cse-gas="g.id"
        />
      </div>
      <div>
        <ChptButton size="sm" color="primary" icon="air" data-cse-gas-record @click="recordGas()">{{ t.recordGas }}</ChptButton>
      </div>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.inside }}</span>
      <ul v-if="inside.length" class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.inside" data-cse-inside>
        <li v-for="i in inside" :key="i.person" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-cse-person="i.person">
          <span class="min-w-[8rem] flex-1 break-words text-content-primary">{{ personName(i.person) }}</span>
          <span class="tabular-nums text-content-secondary">{{ t.since(clock(i.since), Math.max(0, Math.floor((now - i.since) / 60000))) }}</span>
          <ChptButton v-if="!disabled" size="2xs" is-outline color="secondary" icon="logout" :data-cse-exit="i.person" @click="exit(i.person)">{{ t.exit }}</ChptButton>
        </li>
      </ul>
      <p v-else class="rounded-lg border border-dashed border-stroke-light px-3 py-2 text-sm text-content-tertiary" data-cse-empty>{{ t.empty }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptConfinedSpace - 局限空間進出管制
 *
 * 刷證進出局限空間：進入前要有監視人、氣體測定合格且未逾時、人數未滿；在內有人時監視人不能離開。
 * 測定結果不合格而裡面還有人時，立即顯示撤離警示。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { gasInRange, gasRangeText } from '../shared/workPermit'
import {
  checkCsAttendant,
  checkCsEntry,
  csAttendant,
  csGasFailures,
  csGasState,
  csInside,
  csLastGas,
  findCsPerson,
  nextCsEntryId,
  type CsEntry,
  type CsEntryKind,
  type CsGasState,
  type CsPerson,
  type CsRejectKind,
  type CsSpace,
} from '../shared/confinedSpace'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 進出、測定與監視人紀錄（v-model） */
    modelValue: CsEntry[]
    /** 局限空間設定 */
    space: CsSpace
    /** 人員 */
    people: CsPerson[]
    /** 測定到期前幾分鐘提醒 */
    warnMinutes?: number
    /** 操作人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    warnMinutes: 10,
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', log: CsEntry[]): void
  /** 進入 */
  (e: 'enter', entry: CsEntry): void
  /** 離開 */
  (e: 'exit', entry: CsEntry): void
  /** 氣體測定 */
  (e: 'gas', entry: CsEntry): void
  /** 監視人交接 */
  (e: 'attendant', entry: CsEntry): void
  /** 測定不合格且裡面有人 */
  (e: 'evacuate', persons: string[]): void
  /** 被擋下 */
  (e: 'reject', kind: CsRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.confinedSpace)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<CsEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 30_000)

const inside = computed(() => csInside(list.value))
const attendant = computed(() => csAttendant(list.value))
const lastGas = computed(() => csLastGas(list.value))
const gasState = computed<CsGasState>(() => csGasState(props.space, list.value, now.value))
const evacuate = computed(() => gasState.value === 'bad' && inside.value.length > 0)

const personName = (id: string) => props.people.find((p) => p.id === id)?.name ?? id
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const gasText = computed(() => {
  const g = lastGas.value
  if (!g) return t.value.gasNone
  if (gasState.value === 'bad') return t.value.gasBad(clock(g.at), csGasFailures(props.space.gases, g.values).map(gasLabel).join(t.value.sep))
  const due = g.at + props.space.gasMinutes * 60_000
  if (gasState.value === 'stale') return t.value.gasStale(clock(g.at))
  const left = Math.max(0, Math.ceil((due - now.value) / 60_000))
  return left <= props.warnMinutes ? t.value.gasSoon(clock(g.at), left) : t.value.gasOk(clock(g.at), clock(due))
})
const gasLabel = (id: string) => props.space.gases.find((g) => g.id === id)?.label ?? id

const soon = computed(() => {
  const g = lastGas.value
  return gasState.value === 'ok' && !!g && g.at + props.space.gasMinutes * 60_000 - now.value <= props.warnMinutes * 60_000
})
const GAS_STYLE = {
  none: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  stale: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  soon: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  ok: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-primary', icon: 'success' },
} as const
const GAS = computed(() => ({ ...GAS_STYLE, ok: soon.value ? GAS_STYLE.soon : GAS_STYLE.ok }))

type Mode = 'entry' | 'attendant'
const mode = ref<Mode>('entry')
const modeOptions = computed(() => [
  { label: t.value.modeEntry, value: 'entry' },
  { label: t.value.modeAttendant, value: 'attendant' },
])

const TONE = {
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-primary', icon: 'content-tertiary' },
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const
type Tone = keyof typeof TONE
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? 'neutral')
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function reject(kind: CsRejectKind, code: string): null {
  const name = findCsPerson(props.people, code)?.name ?? code
  const m = t.value
  const texts: Record<CsRejectKind, () => string> = {
    unknownPerson: () => m.unknownPerson(code),
    notQualified: () => m.notQualified(name),
    alreadyInside: () => m.alreadyInside(name),
    notInside: () => m.notInside(name),
    isAttendant: () => m.isAttendant(name),
    notAttendant: () => m.notAttendant(name),
    noAttendant: () => m.noAttendant,
    full: () => m.full(props.space.maxEntrants),
    noGas: () => m.noGas,
    gasStale: () => m.gasStaleReject(props.space.gasMinutes),
    gasBad: () => m.gasBadReject,
    gasIncomplete: () => m.gasIncomplete,
    peopleInside: () => m.peopleInside,
  }
  const text = texts[kind]()
  beep.play('ng')
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

function append(kind: CsEntryKind, extra: Partial<CsEntry>): CsEntry {
  const at = Date.now()
  now.value = at
  const entry: CsEntry = { id: nextCsEntryId(list.value, at), at, kind, ...extra, ...(props.operator ? { by: props.operator } : {}) }
  const next = [...list.value, entry]
  list.value = next
  emit('update:modelValue', next)
  return entry
}

/** 進入 */
function enter(code: string): CsEntry | null {
  if (props.disabled) return null
  now.value = Date.now()
  const kind = checkCsEntry(props.space, props.people, list.value, code, now.value)
  if (kind) return reject(kind, code.trim())
  const p = findCsPerson(props.people, code) as CsPerson
  const entry = append('in', { person: p.id })
  emit('enter', entry)
  beep.play('ok')
  show(t.value.entered(p.name, inside.value.length, props.space.maxEntrants), 'success')
  return entry
}

/** 離開 */
function exit(code: string): CsEntry | null {
  if (props.disabled) return null
  const p = findCsPerson(props.people, code)
  if (!p || !inside.value.some((i) => i.person === p.id)) return reject('notInside', code.trim())
  const since = inside.value.find((i) => i.person === p.id)?.since ?? Date.now()
  const entry = append('out', { person: p.id })
  emit('exit', entry)
  beep.play('ok')
  show(t.value.exited(p.name, Math.max(0, Math.round((entry.at - since) / 60_000))), 'success')
  return entry
}

/** 指派或交接監視人；null 表示監視人離開 */
function setAttendant(code: string | null): CsEntry | null {
  if (props.disabled) return null
  const kind = checkCsAttendant(props.people, list.value, code)
  if (kind) return reject(kind, code?.trim() ?? attendant.value ?? '')
  const p = code === null ? null : (findCsPerson(props.people, code) as CsPerson)
  const entry = append('attendant', { person: p?.id ?? '' })
  emit('attendant', entry)
  beep.play('ok')
  show(p ? t.value.attendantSet(p.name) : t.value.attendantLeft, 'success')
  return entry
}

const gasInput = reactive<Record<string, number | null>>({})

/** 記錄氣體測定；不帶參數時用表單上的數值 */
function recordGas(values?: Record<string, number>): CsEntry | null {
  if (props.disabled) return null
  const v: Record<string, number> = {}
  for (const g of props.space.gases) {
    const x = values ? values[g.id] : gasInput[g.id]
    if (typeof x !== 'number' || !Number.isFinite(x)) return reject('gasIncomplete', g.id)
    v[g.id] = x
  }
  const entry = append('gas', { values: v })
  emit('gas', entry)
  for (const g of props.space.gases) gasInput[g.id] = null
  const fails = csGasFailures(props.space.gases, v)
  if (fails.length) {
    beep.play('ng')
    const persons = inside.value.map((i) => i.person)
    show(t.value.gasFailed(fails.map(gasLabel).join(t.value.sep)), 'danger')
    if (persons.length) emit('evacuate', persons)
  } else {
    beep.play('ok')
    show(t.value.gasPassed(props.space.gasMinutes), 'success')
  }
  return entry
}

/** 刷證：進出模式下在內就離開、不在內就進入；監視人模式下指派監視人 */
function scan(code: string): CsEntry | null {
  if (props.disabled || !code.trim()) return null
  if (mode.value === 'attendant') return setAttendant(code)
  const p = findCsPerson(props.people, code)
  if (p && inside.value.some((i) => i.person === p.id)) return exit(code)
  return enter(code)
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

defineExpose({ scan, enter, exit, setAttendant, recordGas, inside })
</script>
