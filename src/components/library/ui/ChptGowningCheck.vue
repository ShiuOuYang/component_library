<template>
  <div class="flex flex-col gap-3" data-chpt-gowning-check :data-phase="person ? 'gowning' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-gw-today>{{ t.today(todayList.length, avg === null ? t.none : fmtSec(avg)) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-gw-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-gw-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : person ? 'checkroom' : 'contactless' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
        <span v-if="person" class="shrink-0 text-sm font-medium tabular-nums text-content-secondary" data-gw-elapsed>{{ fmtSec(elapsed) }}</span>
      </p>
      <template v-if="person && !disabled">
        <div class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <div class="h-full rounded-full bg-accent-solid transition-all" :style="{ width: `${(done.length / list.length) * 100}%` }" />
        </div>
        <ol class="grid gap-2 grid-cols-1 sm:grid-cols-2" :aria-label="t.steps" data-gw-steps>
          <li v-for="(s, i) in list" :key="s.id" :data-gw-step="s.id" :data-state="stateOf(i)">
            <button
              type="button"
              class="flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
              :class="STEP[stateOf(i)].btn"
              :aria-current="stateOf(i) === 'current' ? 'step' : undefined"
              @click="tap(s.id)"
            >
              <span class="flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums" :class="STEP[stateOf(i)].badge">
                <ChptIcon v-if="stateOf(i) === 'done'" :size="18" color="success">check</ChptIcon>
                <template v-else>{{ i + 1 }}</template>
              </span>
              <span class="min-w-0 flex-1">
                <span class="block break-words text-sm font-medium" :class="stateOf(i) === 'todo' ? 'text-content-secondary' : 'text-content-primary'">{{ s.label }}</span>
                <span v-if="stateOf(i) === 'done'" class="block text-xs tabular-nums text-content-secondary">{{ clock(done[i].at) }}</span>
                <span v-else-if="s.minSeconds" class="block text-xs tabular-nums" :class="stateOf(i) === 'current' && timerAt !== null ? 'font-medium text-accent-on-subtle' : 'text-content-secondary'" :data-gw-timer="s.id">
                  {{ stateOf(i) === 'current' && timerAt !== null ? (left > 0 ? t.wait(left) : t.tapDone) : t.atLeast(s.minSeconds) }}
                </span>
              </span>
              <ChptIcon v-if="s.icon" :size="20" color="content-tertiary" class="shrink-0">{{ s.icon }}</ChptIcon>
            </button>
          </li>
        </ol>
        <div>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-gw-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </template>
    </div>

    <form v-if="manual && !disabled && !person" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="badge" :placeholder="t.manual" :aria-label="t.manual" data-gw-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-gw-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-gw-record="r.id">
          <span class="min-w-[6rem] flex-1 break-words text-content-primary">{{ personName(r.person) }}</span>
          <span class="tabular-nums text-content-secondary">{{ fmtSec(r.seconds) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ clock(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptGowningCheck - 無塵室著裝
 *
 * 刷證後依序點選著裝步驟，跳步驟會被擋下；洗手、風淋等有最短秒數的步驟要先點一下開始計時，滿時間再點完成。
 * 全部完成後記錄全程時間，可以進入無塵室。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import {
  checkGownStep,
  DEFAULT_GOWN_STEPS,
  findGownPerson,
  gownAverageSeconds,
  gownSecondsLeft,
  nextGownId,
  nextGownStep,
  type GownPerson,
  type GownRecord,
  type GownRejectKind,
  type GownStep,
  type GownStepDone,
} from '../shared/gowningCheck'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 著裝紀錄（v-model） */
    modelValue: GownRecord[]
    /** 人員 */
    people: GownPerson[]
    /** 著裝步驟；不給時用預設的十個步驟 */
    steps?: GownStep[]
    /** 操作人 */
    operator?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    steps: undefined,
    operator: '',
    recentCount: 5,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: GownRecord[]): void
  /** 完成一個步驟 */
  (e: 'step', step: GownStepDone): void
  /** 全部完成 */
  (e: 'complete', record: GownRecord): void
  /** 被擋下 */
  (e: 'reject', kind: GownRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.gowningCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const records = shallowRef<GownRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (records.value = v),
)

const list = computed<GownStep[]>(() => props.steps ?? DEFAULT_GOWN_STEPS.map((s) => ({ ...s, label: t.value.defaultSteps[s.id] })))

const person = useHeldItem(() => props.people, (p) => p.id)
const startedAt = ref(0)
const done = shallowRef<GownStepDone[]>([])
const timerAt = ref<number | null>(null)
const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | null = null
function startTicker(): void {
  if (!ticker) ticker = setInterval(() => (now.value = Date.now()), 1000)
}
function stopTicker(): void {
  if (ticker) clearInterval(ticker)
  ticker = null
}

const current = computed(() => nextGownStep(list.value, done.value))
const left = computed(() => (current.value ? gownSecondsLeft(current.value, timerAt.value, now.value) : 0))
const elapsed = computed(() => Math.max(0, Math.floor((now.value - startedAt.value) / 1000)))

type StepState = 'done' | 'current' | 'todo'
const stateOf = (i: number): StepState => (i < done.value.length ? 'done' : i === done.value.length ? 'current' : 'todo')
const STEP: Record<StepState, { btn: string; badge: string }> = {
  done: { btn: 'border-success bg-success-subtle', badge: 'bg-surface-primary text-content-primary' },
  current: { btn: 'border-accent bg-surface-primary shadow-sm', badge: 'bg-accent-solid text-content-on-solid' },
  todo: { btn: 'border-stroke-light bg-surface-primary', badge: 'bg-surface-tertiary text-content-secondary' },
}

const startOfDay = computed(() => {
  const d = new Date(now.value)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
})
const todayList = computed(() => records.value.filter((r) => r.at >= startOfDay.value))
const avg = computed(() => gownAverageSeconds(todayList.value))
const recent = computed(() => [...records.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const personName = (id: string) => props.people.find((p) => p.id === id)?.name ?? id

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const fmtSec = (s: number) => `${Math.floor(s / 60)}:${pad(s % 60)}`

const prompt = computed(() => {
  const p = person.value
  if (!p) return t.value.scan
  const c = current.value
  return c ? t.value.next(p.name, done.value.length + 1, list.value.length, c.label) : ''
})

const TONE = {
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-primary', icon: 'content-tertiary' },
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const
type Tone = keyof typeof TONE
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? 'neutral')
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone, ms = 5000): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), ms)
}

function reject(kind: GownRejectKind, code: string): null {
  const m = t.value
  const c = current.value
  const texts: Record<GownRejectKind, () => string> = {
    unknownPerson: () => m.unknownPerson(code),
    notTrained: () => m.notTrained(findGownPerson(props.people, code)?.name ?? code),
    outOfOrder: () => m.outOfOrder(c?.label ?? ''),
    notStarted: () => m.notStarted(c?.label ?? ''),
    tooShort: () => m.tooShort(c?.label ?? '', left.value),
  }
  beep.play('ng')
  show(texts[kind](), 'danger', 3000)
  emit('reject', kind, code)
  return null
}

/** 刷證開始著裝 */
function scan(code: string): GownPerson | null {
  if (props.disabled || !code.trim()) return null
  const p = findGownPerson(props.people, code)
  if (!p) return reject('unknownPerson', code.trim())
  if (p.trained === false) return reject('notTrained', p.id)
  person.value = p
  startedAt.value = Date.now()
  now.value = startedAt.value
  done.value = []
  timerAt.value = null
  flash.value = null
  startTicker()
  beep.play('ok')
  return p
}

/** 點一個步驟：計時步驟第一次點開始計時，滿時間後再點完成 */
function tap(stepId: string): GownStepDone | GownRecord | null {
  const p = person.value
  if (props.disabled || !p) return null
  now.value = Date.now()
  const c = current.value
  if (c && c.id === stepId && c.minSeconds && timerAt.value === null) {
    timerAt.value = now.value
    flash.value = null
    beep.play('ok')
    return null
  }
  const kind = checkGownStep(list.value, done.value, stepId, timerAt.value, now.value)
  if (kind) return reject(kind, stepId)
  const step: GownStepDone = { step: stepId, at: now.value }
  done.value = [...done.value, step]
  timerAt.value = null
  flash.value = null
  emit('step', step)
  if (done.value.length < list.value.length) {
    beep.play('ok')
    return step
  }
  return finish(p)
}

function finish(p: GownPerson): GownRecord {
  const at = now.value
  const rec: GownRecord = {
    id: nextGownId(records.value, at),
    person: p.id,
    startedAt: startedAt.value,
    at,
    seconds: Math.round((at - startedAt.value) / 1000),
    steps: done.value,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...records.value, rec]
  records.value = next
  emit('update:modelValue', next)
  emit('complete', rec)
  person.value = null
  done.value = []
  stopTicker()
  beep.play('ok')
  show(t.value.complete(p.name, fmtSec(rec.seconds)), 'success')
  return rec
}

/** 中止這位人員的著裝 */
function cancel(): void {
  person.value = null
  done.value = []
  timerAt.value = null
  flash.value = null
  stopTicker()
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !person.value,
})

onBeforeUnmount(() => {
  stopTicker()
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, tap, cancel })
</script>
