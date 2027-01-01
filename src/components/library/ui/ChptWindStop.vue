<template>
  <div class="flex flex-col gap-3" data-wd-root>
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <span class="text-xs text-content-secondary" data-wd-limits>{{ t.limitsText(L.window, L.caution, L.stop, L.gust) }}</span>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-wd-status :data-state="status.state">
        <div class="flex flex-wrap items-center gap-3">
          <span class="flex items-center gap-2 text-2xl font-bold" :class="TONE[stateTone].text" data-wd-state>
            <ChptIcon :size="28" :color="TONE[stateTone].icon">{{ TONE[stateTone].glyph }}</ChptIcon>
            {{ t.states[status.state] }}
          </span>
          <dl class="ml-auto grid grid-cols-[auto_auto] gap-x-3 text-sm">
            <dt class="text-content-secondary">{{ t.avg(L.window) }}</dt>
            <dd class="text-right font-semibold tabular-nums text-content-primary" data-wd-avg>{{ fmt(status.avg) }}</dd>
            <dt class="text-content-secondary">{{ t.peak }}</dt>
            <dd class="text-right font-semibold tabular-nums text-content-primary" data-wd-peak>{{ fmt(status.peak) }}</dd>
            <dt class="text-content-secondary">{{ t.latest }}</dt>
            <dd class="text-right tabular-nums text-content-primary" data-wd-latest>{{ status.latest ? hhmm(status.latest.at) : '—' }}</dd>
          </dl>
        </div>

        <svg viewBox="0 0 300 124" class="w-full text-content-tertiary" role="img" :aria-label="t.chart(chartReadings.length)" data-wd-chart>
          <line x1="24" :y1="y(0)" x2="296" :y2="y(0)" class="text-content-tertiary" stroke="currentColor" stroke-width="0.5" />
          <g v-for="line in thresholdLines" :key="line.key" :class="line.cls" :data-wd-line="line.key">
            <line x1="24" :y1="y(line.v)" x2="296" :y2="y(line.v)" stroke="currentColor" stroke-width="0.8" :stroke-dasharray="line.dash" />
            <text x="20" :y="y(line.v) + 3" text-anchor="end" font-size="10" fill="currentColor">{{ line.v }}</text>
          </g>
          <polyline v-if="chartReadings.length > 1" :points="speedPoints" fill="none" class="text-accent" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
          <circle v-for="r in chartReadings" :key="r.id" :cx="x(r.at)" :cy="y(r.speed)" r="2" class="text-accent" fill="currentColor" />
          <template v-for="r in chartReadings" :key="r.id + 'g'">
            <circle v-if="r.gust !== undefined" :cx="x(r.at)" :cy="y(r.gust)" r="2.2" :class="r.gust >= L.gust ? 'text-danger' : 'text-content-tertiary'" fill="none" stroke="currentColor" stroke-width="1" />
          </template>
          <text x="24" y="122" font-size="10" class="text-content-tertiary" fill="currentColor">{{ t.minutesAgo(60) }}</text>
          <text x="160" y="122" font-size="10" text-anchor="middle" class="text-content-tertiary" fill="currentColor">{{ t.minutesAgo(30) }}</text>
          <text x="296" y="122" font-size="10" text-anchor="end" class="text-content-tertiary" fill="currentColor">{{ t.now }}</text>
        </svg>
        <ul class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-secondary" data-wd-legend>
          <li class="flex items-center gap-1"><span class="inline-block h-0.5 w-4 bg-accent" />{{ t.speed }}</li>
          <li class="flex items-center gap-1"><span class="inline-block h-2 w-2 rounded-full border border-stroke-dark" />{{ t.gust }}</li>
          <li class="flex items-center gap-1"><span class="inline-block h-0.5 w-4 bg-warning" />{{ t.cautionLine }}</li>
          <li class="flex items-center gap-1"><span class="inline-block h-0.5 w-4 bg-danger" />{{ t.stopLine }}</li>
        </ul>

        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-wd-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
      </div>

      <div class="flex flex-col gap-3">
        <div v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-wd-form>
          <div class="grid grid-cols-2 gap-2">
            <ChptInputNumber v-model="speed" :label="t.speed" unit="m/s" :min="0" :step="0.1" :controls="false" size="sm" full-width data-wd-speed />
            <ChptInputNumber v-model="gust" :label="t.gustOptional" unit="m/s" :min="0" :step="0.1" :controls="false" size="sm" full-width data-wd-gust />
          </div>
          <ChptButton size="sm" color="primary" icon="air" class="self-start" data-wd-add @click="add()">{{ t.add }}</ChptButton>
        </div>

        <div v-if="recent.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-wd-history>
            <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-wd-entry="r.id">
              <span class="tabular-nums text-content-secondary">{{ hhmm(r.at) }}</span>
              <span class="font-semibold tabular-nums" :class="r.speed >= L.stop ? 'text-danger-on-subtle' : r.speed >= L.caution ? 'text-warning-on-subtle' : 'text-content-primary'">{{ r.speed }} m/s</span>
              <span v-if="r.gust !== undefined" class="text-xs tabular-nums" :class="r.gust >= L.gust ? 'text-danger-on-subtle' : 'text-content-secondary'">{{ t.gustShort(String(r.gust)) }}</span>
              <span v-if="r.by" class="ml-auto text-xs text-content-secondary">{{ r.by }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptWindStop - 強風停工管制
 *
 * 記錄現場風速讀值，以時間窗平均與瞬間風速判斷可作業、注意或停工；
 * 停工後需連續一段時間未再觸發才可復工。狀態進入停工時發出 stop，解除時發出 resume。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkWindReading,
  nextWindId,
  windStatus,
  WIND_LIMITS,
  type WindLimits,
  type WindReading,
  type WindRejectKind,
  type WindState,
  type WindStatus,
} from '../shared/windStop'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 風速讀值（v-model） */
    modelValue?: WindReading[]
    /** 覆寫管制值 */
    limits?: Partial<WindLimits>
    /** 記錄人員 */
    operator?: string
    recentCount?: number
    /** 重新判斷狀態的間隔（毫秒） */
    tick?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    limits: () => ({}),
    operator: '',
    recentCount: 6,
    tick: 30_000,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', readings: WindReading[]): void
  /** 新增一筆讀值 */
  (e: 'add', reading: WindReading): void
  /** 狀態進入停工 */
  (e: 'stop', status: WindStatus): void
  /** 停工解除 */
  (e: 'resume', status: WindStatus): void
  /** 輸入不正確 */
  (e: 'reject', kind: WindRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.windStop)
useKeepFocus()
const L = computed<WindLimits>(() => ({ ...WIND_LIMITS, ...props.limits }))

const list = shallowRef<WindReading[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), props.tick)

const status = computed(() => windStatus(list.value, now.value, L.value))

const speed = ref<number | null>(null)
const gust = ref<number | null>(null)

const pad = (x: number) => String(x).padStart(2, '0')
const hhmm = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const fmt = (v: number | null) => (v === null ? '—' : `${v} m/s`)

const M = 60_000
const chartReadings = computed(() =>
  list.value.filter((r) => r.at <= now.value && r.at >= now.value - 60 * M).sort((a, b) => a.at - b.at),
)
const yMax = computed(() => {
  const top = Math.max(L.value.gust, ...chartReadings.value.map((r) => r.gust ?? r.speed))
  return Math.ceil((top + 3) / 5) * 5
})
const x = (at: number) => 24 + ((at - (now.value - 60 * M)) / (60 * M)) * 272
const y = (v: number) => 4 + (1 - v / yMax.value) * 106
const speedPoints = computed(() => chartReadings.value.map((r) => `${x(r.at).toFixed(1)},${y(r.speed).toFixed(1)}`).join(' '))
const thresholdLines = computed(() => [
  { key: 'caution', v: L.value.caution, cls: 'text-warning', dash: '3 2' },
  { key: 'stop', v: L.value.stop, cls: 'text-danger', dash: '' },
  { key: 'gust', v: L.value.gust, cls: 'text-danger', dash: '1 2' },
])

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'air' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'block' },
}
const STATE_TONE: Record<WindState, Tone> = { noData: 'idle', normal: 'ok', caution: 'warn', stop: 'bad' }
const stateTone = computed(() => STATE_TONE[status.value.state])

function stopText(s: WindStatus): string {
  return t.value.stopMsg(t.value.triggers[s.trigger ?? 'average'], s.resumeAt ? hhmm(s.resumeAt) : '—')
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const s = status.value
  if (s.state === 'stop') return { text: stopText(s), tone: 'bad' }
  if (s.state === 'caution') return { text: t.value.caution, tone: 'warn' }
  if (s.state === 'normal') return { text: t.value.normal, tone: 'ok' }
  return { text: list.value.length ? t.value.noData(L.value.stale) : t.value.start, tone: list.value.length ? 'warn' : 'idle' }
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

watch(
  () => status.value.state,
  (cur, prev) => {
    if (cur === 'stop' && prev !== 'stop') {
      emit('stop', status.value)
      show(stopText(status.value), 'bad')
    } else if (prev === 'stop' && cur !== 'stop') {
      emit('resume', status.value)
      show(t.value.resumed(L.value.hold), 'ok')
    }
  },
)

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))

/** 新增讀值；不帶參數時用表單欄位 */
function add(v: number | null = speed.value, g: number | null = gust.value): WindReading | null {
  if (props.disabled) return null
  const kind = checkWindReading(v, g)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const at = Date.now()
  const reading: WindReading = {
    id: nextWindId(list.value, at),
    at,
    speed: v as number,
    ...(typeof g === 'number' ? { gust: g } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, reading]
  list.value = next
  now.value = at
  emit('update:modelValue', next)
  emit('add', reading)
  show(t.value.added(String(reading.speed)), 'ok')
  speed.value = null
  gust.value = null
  return reading
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ add, status })
</script>
