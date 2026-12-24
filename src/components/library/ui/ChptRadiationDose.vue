<template>
  <div class="flex flex-col gap-3" data-rd-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3">
        <form v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-rd-form @submit.prevent="record()">
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ChptSelect v-if="people.length" v-model="person" size="sm" :label="t.person" :placeholder="t.pickPerson" :options="people.map((p) => ({ label: p, value: p }))" data-rd-person />
            <ChptInput v-else v-model="person" size="sm" full-width :label="t.person" :placeholder="t.personPh" data-rd-person />
            <ChptSelect v-model="period" size="sm" :label="t.period" :options="periodOptions" data-rd-period />
          </div>
          <div class="grid grid-cols-2 gap-2">
            <ChptInputNumber v-model="hp10" :label="t.hp10" unit="mSv" :min="0" :step="0.01" size="sm" full-width data-rd-hp10 />
            <ChptInputNumber v-model="hp007" :label="t.hp007" unit="mSv" :min="0" :step="0.01" size="sm" full-width data-rd-hp007 />
          </div>
          <ChptButton type="submit" size="sm" color="primary" icon="save" class="self-start" data-rd-record>{{ t.record }}</ChptButton>
        </form>

        <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-rd-detail :data-tone="tone">
          <template v-if="totals">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <span class="font-medium text-content-primary" data-rd-who>{{ totals.person }} · {{ t.yearOf(yr) }}</span>
              <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="BADGE[status]" data-rd-status>{{ t.states[status] }}</span>
            </div>
            <div v-for="m in meters" :key="m.key" class="flex flex-col gap-1" :data-rd-meter="m.key">
              <div class="flex items-baseline justify-between gap-2 text-sm">
                <span class="text-content-secondary">{{ m.label }}</span>
                <span class="tabular-nums" :class="m.value > m.limit ? 'font-bold text-danger-on-subtle' : 'text-content-primary'">{{ fmt(m.value) }} / {{ m.limit }} mSv</span>
              </div>
              <div class="relative h-2 w-full overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
                <div class="h-full rounded-full" :class="m.value > m.limit ? 'bg-danger' : m.warn !== null && m.value >= m.warn ? 'bg-warning' : 'bg-accent'" :style="{ width: `${Math.min(100, (m.value / m.limit) * 100)}%` }" />
                <div v-if="m.warn !== null" class="absolute top-0 h-full w-0.5 bg-content-secondary" :style="{ left: `${(m.warn / m.limit) * 100}%` }" />
              </div>
            </div>
            <svg viewBox="0 0 250 120" class="w-full max-w-sm" role="img" :aria-label="t.chart" data-rd-chart>
              <line x1="22" :y1="cy(lim.investigate)" x2="246" :y2="cy(lim.investigate)" class="text-warning" stroke="currentColor" stroke-width="0.8" stroke-dasharray="3 2" />
              <text x="20" :y="cy(lim.investigate) + 3" font-size="10" text-anchor="end" class="text-content-tertiary" fill="currentColor">{{ lim.investigate }}</text>
              <line x1="22" y1="100" x2="246" y2="100" class="text-stroke-dark" stroke="currentColor" stroke-width="0.8" />
              <template v-for="(v, i) in totals.months" :key="i">
                <rect v-if="v !== null" :x="26 + i * 18.5" :y="cy(v)" width="12" :height="100 - cy(v)" rx="1.5" :class="v >= lim.investigate ? 'text-danger' : 'text-accent'" fill="currentColor" :data-rd-bar="i + 1" />
                <text :x="32 + i * 18.5" y="113" font-size="10" text-anchor="middle" class="text-content-tertiary" fill="currentColor">{{ i + 1 }}</text>
              </template>
            </svg>
            <p class="text-xs text-content-secondary" data-rd-headroom>{{ t.headroom(fmt(doseHeadroom(totals, lim))) }}</p>
          </template>
          <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-rd-message>
            <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
            <span class="min-w-0 flex-1 break-words">{{ message }}</span>
          </p>
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <span class="text-sm font-medium text-content-secondary">{{ t.roster(yr) }}</span>
        <p v-if="!board.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-rd-empty>{{ t.empty }}</p>
        <ul v-else class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.roster(yr)" data-rd-board>
          <li v-for="b in board" :key="b.t.person" class="border-b border-stroke-light last:border-b-0" :data-rd-row="b.t.person" :data-status="b.s">
            <button type="button" class="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-sm hover:bg-surface-secondary" :class="b.t.person === person ? 'bg-surface-secondary' : ''" @click="person = b.t.person">
              <span class="min-w-[5rem] flex-1 break-words text-content-primary">{{ b.t.person }}</span>
              <span class="text-xs tabular-nums text-content-secondary">{{ t.row(fmt(b.t.ytd), fmt(b.t.fiveYear)) }}</span>
              <span class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[b.s]">{{ t.states[b.s] }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRadiationDose - 輻射劑量累積
 *
 * 登錄人員劑量計每月讀值，累計當年、連續五年與皮膚劑量並對照限值；
 * 單月超過調查基準或累計接近限值時提示，並列出全員當年劑量排行。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkDoseReading,
  DOSE_LIMITS,
  doseHeadroom,
  doseStatus,
  doseTotals,
  nextDoseId,
  type DoseLimits,
  type DoseReading,
  type DoseRejectKind,
  type DoseStatus,
} from '../shared/radiationDose'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 劑量讀值（v-model） */
    modelValue?: DoseReading[]
    /** 輻射工作人員名單；有值時以下拉選擇 */
    people?: string[]
    /** 限值與調查基準 */
    limits?: Partial<DoseLimits>
    /** 統計年度；預設今年 */
    year?: number
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    people: () => [],
    limits: () => ({}),
    year: undefined,
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', readings: DoseReading[]): void
  /** 登錄一筆讀值 */
  (e: 'record', reading: DoseReading, status: DoseStatus): void
  /** 登錄後該人狀態不是正常（需調查、警示或超限） */
  (e: 'alert', reading: DoseReading, status: DoseStatus): void
  (e: 'reject', kind: DoseRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.radiationDose)
useKeepFocus()

const list = shallowRef<DoseReading[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const lim = computed<DoseLimits>(() => ({ ...DOSE_LIMITS, ...props.limits }))
const yr = computed(() => props.year ?? new Date().getFullYear())
const pad = (n: number) => String(n).padStart(2, '0')
const thisMonth = () => {
  const d = new Date()
  return d.getFullYear() === yr.value ? d.getMonth() + 1 : 12
}
const periodOptions = computed(() => Array.from({ length: 12 }, (_, i) => `${yr.value}-${pad(12 - i)}`).map((p) => ({ label: p, value: p })))

const person = ref('')
const period = ref(`${yr.value}-${pad(thisMonth())}`)
const hp10 = ref<number | null>(null)
const hp007 = ref<number | null>(null)

const fmt = (v: number) => (Math.round(v * 100) / 100).toFixed(2)
const totals = computed(() => (person.value.trim() ? doseTotals(list.value, person.value.trim(), yr.value, lim.value) : null))
const status = computed<DoseStatus>(() => (totals.value ? doseStatus(totals.value, lim.value) : 'ok'))
const meters = computed(() => {
  const tt = totals.value
  if (!tt) return []
  const l = lim.value
  return [
    { key: 'ytd', label: t.value.ytd, value: tt.ytd, limit: l.annual, warn: l.annualWarn },
    { key: 'fiveYear', label: t.value.fiveYear, value: tt.fiveYear, limit: l.fiveYear, warn: l.fiveYear * 0.8 },
    { key: 'skin', label: t.value.skin, value: tt.skin, limit: l.skin, warn: null },
  ]
})
const chartMax = computed(() => Math.max(lim.value.investigate * 1.5, ...(totals.value?.months.map((v) => v ?? 0) ?? [0])))
const cy = (v: number) => 100 - (Math.min(v, chartMax.value) / chartMax.value) * 90

const names = computed(() => [...new Set([...props.people, ...list.value.map((r) => r.person)])])
const RANK: Record<DoseStatus, number> = { over: 0, warn: 1, investigate: 2, ok: 3 }
const board = computed(() =>
  names.value
    .map((n) => {
      const tt = doseTotals(list.value, n, yr.value, lim.value)
      return { t: tt, s: doseStatus(tt, lim.value) }
    })
    .sort((a, b) => RANK[a.s] - RANK[b.s] || b.t.ytd - a.t.ytd),
)

const BADGE: Record<DoseStatus, string> = {
  ok: 'bg-success-subtle text-success-on-subtle',
  investigate: 'bg-accent-subtle text-accent-on-subtle',
  warn: 'bg-warning-subtle text-warning-on-subtle',
  over: 'bg-danger-subtle text-danger-on-subtle',
}
type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'badge' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'gpp_maybe' },
}
const statusText = (s: DoseStatus, months: number[]) => {
  if (s === 'over') return t.value.overMsg
  if (s === 'warn') return t.value.warnMsg(lim.value.annualWarn)
  if (s === 'investigate') return t.value.investigateMsg(months.join(t.value.sep), lim.value.investigate)
  return t.value.okMsg
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const tt = totals.value
  if (!tt) return { text: t.value.start, tone: 'idle' }
  const s = status.value
  return { text: statusText(s, tt.flagged), tone: s === 'over' ? 'bad' : s === 'ok' ? 'ok' : 'warn' }
})
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

/** 登錄一筆讀值；不帶參數時用表單欄位 */
function record(input?: { person: string; period: string; hp10: number; hp007?: number }): DoseReading | null {
  if (props.disabled) return null
  const r = input ?? { person: person.value, period: period.value, hp10: hp10.value ?? Number.NaN, ...(hp007.value !== null ? { hp007: hp007.value } : {}) }
  const err = checkDoseReading(list.value, r)
  if (err) {
    show(t.value[err], 'bad')
    emit('reject', err)
    return null
  }
  const who = r.person.trim()
  const reading: DoseReading = {
    id: nextDoseId(list.value, r.period),
    person: who,
    period: r.period,
    hp10: r.hp10,
    ...(r.hp007 !== undefined ? { hp007: r.hp007 } : {}),
    at: Date.now(),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, reading]
  list.value = next
  emit('update:modelValue', next)
  const s = doseStatus(doseTotals(next, who, yr.value, lim.value), lim.value)
  emit('record', reading, s)
  person.value = who
  hp10.value = null
  hp007.value = null
  if (s === 'ok') show(t.value.recorded(who, r.period), 'ok')
  else {
    emit('alert', reading, s)
    show(t.value.recordedAlert(who, t.value.states[s]), s === 'over' ? 'bad' : 'warn')
  }
  return reading
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, totals, status })
</script>
