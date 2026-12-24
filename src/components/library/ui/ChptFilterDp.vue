<template>
  <div class="flex flex-col gap-3" data-fdp-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <p class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[tone].panel, TONE[tone].text]" role="status" data-fdp-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <form v-if="!disabled" class="flex flex-wrap items-end gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-fdp-form @submit.prevent="submit()">
      <ChptSelect v-model="filterId" :options="filterOptions" :label="t.filter" :placeholder="t.filterPh" size="sm" class="w-full sm:w-56" data-fdp-select />
      <ChptInputNumber v-model="dp" :label="t.dp" unit="Pa" :min="0" :step="1" :controls="false" size="sm" class="w-32" data-fdp-dp />
      <ChptButton type="submit" size="sm" color="primary" icon="speed" data-fdp-record>{{ t.recordBtn }}</ChptButton>
    </form>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <section
        v-for="s in statuses"
        :key="s.filter.id"
        class="flex flex-col gap-2 rounded-lg border bg-surface-primary p-3"
        :class="s.state === 'change' || s.state === 'drop' ? 'border-danger' : s.state === 'watch' ? 'border-warning' : 'border-stroke-light'"
        :data-fdp-filter="s.filter.id"
        :data-state="s.state"
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <span class="min-w-0 flex-1">
            <span class="block break-words font-semibold text-content-primary">{{ s.filter.name }}</span>
            <span v-if="s.filter.location" class="block text-xs text-content-secondary">{{ s.filter.location }}</span>
          </span>
          <span class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[s.state]" data-fdp-state>{{ t.states[s.state] }}</span>
        </div>

        <div class="flex items-baseline gap-2">
          <span class="text-2xl font-bold tabular-nums text-content-primary" data-fdp-value>{{ s.latest ? `${s.latest.dp} Pa` : '—' }}</span>
          <span v-if="s.load !== null" class="text-sm tabular-nums text-content-secondary" data-fdp-load>{{ t.loadText(s.load) }}</span>
        </div>

        <div class="flex flex-col gap-0.5">
          <div
            class="relative h-2 overflow-hidden rounded-full bg-surface-tertiary"
            role="meter"
            :aria-valuemin="0"
            :aria-valuemax="100"
            :aria-valuenow="Math.min(s.load ?? 0, 100)"
            :aria-label="t.meter(s.filter.name)"
          >
            <div class="h-full rounded-full" :class="BAR[s.state]" :style="{ width: `${Math.min(s.load ?? 0, 100)}%` }" />
            <div class="absolute inset-y-0 w-px bg-content-secondary" :style="{ left: `${watchPct}%` }" />
          </div>
          <span class="flex justify-between text-xs tabular-nums text-content-tertiary">
            <span>{{ s.filter.initialDp }} Pa</span>
            <span>{{ s.filter.finalDp }} Pa</span>
          </span>
        </div>

        <svg v-if="s.readings.length >= 2" viewBox="0 0 200 40" class="h-10 w-full" preserveAspectRatio="none" role="img" :aria-label="t.trend(s.filter.name)" data-fdp-spark>
          <line x1="0" :y1="sparkY(s, s.filter.finalDp)" x2="200" :y2="sparkY(s, s.filter.finalDp)" class="text-danger" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" vector-effect="non-scaling-stroke" />
          <polyline :points="sparkLine(s)" fill="none" class="text-accent" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke" />
        </svg>

        <p class="text-xs text-content-secondary" data-fdp-forecast>{{ forecastText(s) }}</p>
        <p v-if="s.state === 'drop'" class="text-xs font-semibold text-danger-on-subtle" data-fdp-drop>{{ t.dropText }}</p>

        <ChptButton v-if="!disabled" size="xs" color="secondary" icon="autorenew" class="self-start" :data-fdp-replace="s.filter.id" @click="replace(s.filter.id)">{{ t.replaceBtn }}</ChptButton>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFilterDp - 濾網壓差
 *
 * 記錄集塵機、空調箱等濾網的壓差，依初始與更換壓差換算負載百分比，以換新後讀值的線性趨勢推估更換日，
 * 並在壓差突然大幅下降（可能破損或旁通）時警示。更換濾網時記錄一筆新讀值作為新的起點。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { filterDpStatus, nextDpReadingId, type DpReading, type FilterDpRejectKind, type FilterDpState, type FilterDpStatus, type FilterUnit } from '../shared/filterDp'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 濾網清單 */
    filters: FilterUnit[]
    /** 壓差讀值（v-model） */
    modelValue?: DpReading[]
    /** 負載達幾 % 列為注意 */
    watchPct?: number
    /** 兩次讀值間壓差下降超過量程的幾 % 視為異常下降 */
    dropPct?: number
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    watchPct: 75,
    dropPct: 30,
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', readings: DpReading[]): void
  /** 記錄一筆讀值 */
  (e: 'record', reading: DpReading): void
  /** 更換濾網 */
  (e: 'replace', reading: DpReading): void
  /** 記錄後達到更換壓差或壓差異常下降 */
  (e: 'alert', status: FilterDpStatus): void
  (e: 'reject', kind: FilterDpRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.filterDp)
useKeepFocus()

const list = shallowRef<DpReading[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const filterId = ref<string | number | null>(null)
const dp = ref<number | null>(null)
const filterOptions = computed(() => props.filters.map((f) => ({ value: f.id, label: f.name })))
const statuses = computed(() => filterDpStatus(props.filters, list.value, { watchPct: props.watchPct, dropPct: props.dropPct }))

const BADGE: Record<FilterDpState, string> = {
  none: 'bg-surface-tertiary text-content-secondary',
  ok: 'bg-success-subtle text-success-on-subtle',
  watch: 'bg-warning-subtle text-warning-on-subtle',
  change: 'bg-danger-subtle text-danger-on-subtle',
  drop: 'bg-danger text-content-on-solid',
}
const BAR: Record<FilterDpState, string> = { none: 'bg-success', ok: 'bg-success', watch: 'bg-warning', change: 'bg-danger', drop: 'bg-danger' }

function sparkRange(s: FilterDpStatus): [number, number, number, number] {
  const ats = s.readings.map((r) => r.at)
  const dps = [...s.readings.map((r) => r.dp), s.filter.finalDp, s.filter.initialDp]
  return [Math.min(...ats), Math.max(...ats), Math.min(...dps), Math.max(...dps)]
}
function sparkY(s: FilterDpStatus, v: number): number {
  const [, , lo, hi] = sparkRange(s)
  return 36 - ((v - lo) / Math.max(hi - lo, 1)) * 32
}
function sparkLine(s: FilterDpStatus): string {
  const [a0, a1] = sparkRange(s)
  return s.readings.map((r) => `${(((r.at - a0) / Math.max(a1 - a0, 1)) * 200).toFixed(1)},${sparkY(s, r.dp).toFixed(1)}`).join(' ')
}

const pad = (x: number) => String(x).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 60_000)
function forecastText(s: FilterDpStatus): string {
  if (!s.latest) return t.value.noReadings
  if (s.state === 'change') return t.value.changeNow
  if (s.dueAt === null) return s.slope === null ? t.value.needMore : t.value.stable
  return t.value.dueText(day(s.dueAt), Math.max(0, Math.ceil((s.dueAt - now.value) / 86_400_000)), s.slope ?? 0)
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'air' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const bad = statuses.value.filter((s) => s.state === 'change' || s.state === 'drop').length
  const warn = statuses.value.filter((s) => s.state === 'watch').length
  if (bad) return { text: t.value.summaryBad(bad), tone: 'bad' }
  if (warn) return { text: t.value.summaryWarn(warn), tone: 'warn' }
  if (statuses.value.every((s) => s.state === 'none')) return { text: t.value.start, tone: 'idle' }
  return { text: t.value.summaryOk, tone: 'ok' }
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
function reject(kind: FilterDpRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}

function add(id: string, value: number, replaced: boolean): DpReading {
  const at = Date.now()
  now.value = at
  const r: DpReading = {
    id: nextDpReadingId(list.value, at),
    filterId: id,
    at,
    dp: value,
    ...(replaced ? { replaced: true } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, r]
  list.value = next
  emit('update:modelValue', next)
  return r
}

/** 記錄一筆壓差 */
function record(id: string, value: number | null): DpReading | null {
  if (props.disabled) return null
  const f = props.filters.find((x) => x.id === id)
  if (!f) return reject('noFilter', t.value.noFilter)
  if (value === null || !Number.isFinite(value) || value < 0) return reject('noReading', t.value.noReading)
  const r = add(f.id, value, false)
  emit('record', r)
  const s = statuses.value.find((x) => x.filter.id === f.id)
  if (s && (s.state === 'change' || s.state === 'drop')) {
    emit('alert', s)
    show(s.state === 'drop' ? t.value.droppedMsg(f.name) : t.value.changeMsg(f.name, value), 'bad')
  } else if (s?.state === 'watch') show(t.value.recorded(f.name, value, s.load ?? 0), 'warn')
  else show(t.value.recorded(f.name, value, s?.load ?? 0), 'ok')
  return r
}

/** 更換濾網：以輸入的壓差（未輸入則用初始壓差）作為新起點 */
function replace(id: string, value?: number | null): DpReading | null {
  if (props.disabled) return null
  const f = props.filters.find((x) => x.id === id)
  if (!f) return reject('noFilter', t.value.noFilter)
  const v = value ?? (filterId.value === id && dp.value !== null ? dp.value : f.initialDp)
  const r = add(f.id, v, true)
  emit('replace', r)
  show(t.value.replaced(f.name, v), 'ok')
  if (filterId.value === id) dp.value = null
  return r
}

function submit(): void {
  if (record(String(filterId.value ?? ''), dp.value)) dp.value = null
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, replace, statuses })
</script>
