<template>
  <div class="flex flex-col gap-3" data-gr-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3">
          <ChptSelect v-model="pointId" :options="pointOptions" :label="t.point" :placeholder="t.pointPh" size="sm" full-width :disabled="disabled" data-gr-select />
          <span v-if="point" class="text-xs text-content-secondary" data-gr-limit>{{ t.limitText(t.kinds[point.kind], limit) }}</span>
          <span class="text-sm font-medium text-content-secondary">{{ t.readings }}</span>
          <div class="grid grid-cols-3 gap-2">
            <ChptInputNumber
              v-for="k in KEYS"
              :key="k"
              v-model="vals[k]"
              :label="t.at(POS[k])"
              unit="Ω"
              :min="0"
              :step="0.01"
              :controls="false"
              size="sm"
              full-width
              :invalid="evaluation ? !evaluation.valid && k !== 'r62' : false"
              :disabled="disabled"
              :data-gr-reading="k"
            />
          </div>
        </div>

        <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-gr-result :data-tone="tone">
          <div class="flex flex-wrap items-start gap-3">
            <span class="flex min-w-[11rem] flex-1 flex-col">
              <span class="text-xs text-content-secondary">{{ t.resistance }}</span>
              <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-gr-value>{{ evaluation ? `${evaluation.resistance} Ω` : '—' }}</span>
              <span v-if="evaluation" class="text-xs tabular-nums text-content-secondary" data-gr-spread>{{ t.spreadText(fmtSpread(evaluation.spread), tolerance) }}</span>
            </span>
            <svg v-if="evaluation && chart" viewBox="0 0 160 90" class="h-24 w-auto shrink-0" role="img" :aria-label="t.chart(String(readings.r52), String(readings.r62), String(readings.r72))" data-gr-chart>
              <rect x="10" :y="chart.y(chart.bandHi)" width="140" :height="Math.max(1, chart.y(chart.bandLo) - chart.y(chart.bandHi))" class="text-success" fill="currentColor" fill-opacity="0.12" />
              <line v-if="chart.showLimit" x1="10" :y1="chart.y(limit)" x2="150" :y2="chart.y(limit)" class="text-danger" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" data-gr-limit-line />
              <polyline :points="chart.line" fill="none" class="text-accent" stroke="currentColor" stroke-width="1.5" />
              <circle v-for="p in chart.points" :key="p.k" :cx="p.x" :cy="p.y" r="3" :class="p.ok ? 'text-accent' : 'text-danger'" fill="currentColor" />
              <text v-for="p in chart.points" :key="p.k + 't'" :x="p.x" y="86" font-size="8" text-anchor="middle" class="text-content-tertiary" fill="currentColor">{{ POS[p.k] }}%</text>
            </svg>
          </div>
          <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-gr-message>
            <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
            <span class="min-w-0 flex-1 break-words">{{ message }}</span>
          </p>
          <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-gr-record @click="record()">{{ t.record }}</ChptButton>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.points }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.points" data-gr-points>
            <li v-for="row in pointRows" :key="row.point.id" class="border-b border-stroke-light last:border-b-0">
              <button
                type="button"
                class="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-sm hover:bg-surface-secondary disabled:cursor-default aria-disabled:cursor-default"
                :class="row.point.id === pointId ? 'bg-surface-secondary' : ''"
                :aria-pressed="row.point.id === pointId"
                v-disabled="disabled"
                :data-gr-point="row.point.id"
                :data-due="row.due.state"
                @click="select(row.point.id)"
              >
                <span class="min-w-[8rem] flex-1">
                  <span class="block break-words text-content-primary">{{ row.point.name }}</span>
                  <span class="block text-xs text-content-secondary">{{ t.kinds[row.point.kind] }}</span>
                </span>
                <span v-if="row.last" class="tabular-nums" :class="row.last.pass ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ t.lastResult(String(row.last.resistance), row.last.limit) }}</span>
                <span class="rounded-full px-2 py-0.5 text-xs" :class="DUE[row.due.state]">{{ row.due.dueAt !== undefined && row.due.state !== 'overdue' ? t.dueText(day(row.due.dueAt)) : t.dueStates[row.due.state] }}</span>
              </button>
            </li>
          </ul>
        </div>

        <div v-if="recent.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-gr-history>
            <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-gr-entry="r.id" :data-pass="r.pass">
              <ChptIcon :size="20" :color="r.pass ? 'success' : 'danger'" class="shrink-0">{{ r.pass ? 'check_circle' : 'error' }}</ChptIcon>
              <span class="min-w-[8rem] flex-1">
                <span class="block break-words text-content-primary">{{ pointName(r.pointId) }}</span>
                <span class="block text-xs text-content-secondary">{{ r.id }}</span>
              </span>
              <span class="tabular-nums" :class="r.pass ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ t.lastResult(String(r.resistance), r.limit) }}</span>
              <span class="text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptGroundResistance - 接地電阻量測
 *
 * 以三點電位降法在 52%、62%、72% 位置量測，三個讀值接近才算有效，再以 62% 讀值與接地種類上限比較；
 * 右側列出各接地點最近一次結果與年度到期狀態。超過上限時發出 fail。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkGroundReadings,
  groundDue,
  groundEvaluate,
  groundLimit,
  latestGroundTests,
  nextGroundTestId,
  type GroundDueState,
  type GroundPoint,
  type GroundReadings,
  type GroundRejectKind,
  type GroundTest,
} from '../shared/groundResistance'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 接地點清單 */
    points: GroundPoint[]
    /** 量測紀錄（v-model） */
    modelValue?: GroundTest[]
    /** 52% / 72% 讀值容許偏離 62% 讀值的百分比 */
    tolerance?: number
    /** 定期量測間隔（天） */
    intervalDays?: number
    /** 到期前幾天標示即將到期 */
    soonDays?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    tolerance: 5,
    intervalDays: 365,
    soonDays: 30,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', tests: GroundTest[]): void
  /** 記錄一次量測 */
  (e: 'record', test: GroundTest): void
  /** 接地電阻超過上限 */
  (e: 'fail', test: GroundTest): void
  /** 未選接地點、讀值不齊或讀值不穩定 */
  (e: 'reject', kind: GroundRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.groundResistance)
useKeepFocus()

const list = shallowRef<GroundTest[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const KEYS = ['r52', 'r62', 'r72'] as const
const POS: Record<keyof GroundReadings, number> = { r52: 52, r62: 62, r72: 72 }

const pointId = ref<string | undefined>(undefined)
const vals = reactive<Record<keyof GroundReadings, number | null>>({ r52: null, r62: null, r72: null })

const pointOptions = computed(() => props.points.map((p) => ({ value: p.id, label: p.name })))
const point = computed(() => props.points.find((p) => p.id === pointId.value))
const limit = computed(() => (point.value ? groundLimit(point.value) : 0))
const pointName = (id: string) => props.points.find((p) => p.id === id)?.name ?? id

function select(id: string): void {
  if (props.disabled) return
  pointId.value = id
}
watch(pointId, () => {
  for (const k of KEYS) vals[k] = null
})

const readings = computed(() => ({ r52: vals.r52 ?? 0, r62: vals.r62 ?? 0, r72: vals.r72 ?? 0 }))
const evaluation = computed(() => (point.value && !checkGroundReadings(vals) ? groundEvaluate(readings.value, limit.value, props.tolerance) : null))
const fmtSpread = (s: number) => (Number.isFinite(s) ? String(s) : '∞')

const chart = computed(() => {
  const ev = evaluation.value
  if (!ev) return null
  const r = readings.value
  const tol = props.tolerance / 100
  const bandLo = r.r62 * (1 - tol)
  const bandHi = r.r62 * (1 + tol)
  const vs = [r.r52, r.r62, r.r72, bandLo, bandHi]
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  const span = Math.max(hi - lo, r.r62 * 0.2, 0.1)
  const top = hi + span * 0.2
  const bottom = Math.max(0, lo - span * 0.2)
  const y = (v: number) => 6 + (1 - (v - bottom) / (top - bottom)) * 70
  const x = (p: number) => 10 + ((p - 42) / 40) * 140
  const points = KEYS.map((k) => ({ k, x: x(POS[k]), y: y(r[k]), ok: k === 'r62' || Math.abs(r[k] - r.r62) <= r.r62 * tol }))
  return {
    y,
    bandLo,
    bandHi,
    points,
    line: points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
    showLimit: limit.value >= bottom && limit.value <= top,
  }
})

const now = ref(Date.now())
const pointRows = computed(() => {
  const last = latestGroundTests(list.value)
  return props.points.map((p) => {
    const l = last.get(p.id)
    return { point: p, last: l, due: groundDue(l?.at, now.value, props.intervalDays, props.soonDays) }
  })
})
const DUE: Record<GroundDueState, string> = {
  never: 'bg-surface-tertiary text-content-secondary',
  ok: 'bg-surface-tertiary text-content-secondary',
  soon: 'bg-warning-subtle text-warning-on-subtle',
  overdue: 'bg-danger-subtle text-danger-on-subtle',
}

const pad = (x: number) => String(x).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'electrical_services' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const ev = evaluation.value
  if (!ev) return { text: t.value.start, tone: 'idle' }
  if (!ev.valid) return { text: t.value.unstable(fmtSpread(ev.spread), props.tolerance), tone: 'warn' }
  if (!ev.pass) return { text: t.value.over(String(ev.resistance), limit.value), tone: 'bad' }
  return { text: t.value.ok(String(ev.resistance), limit.value), tone: 'ok' }
})
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' || tn === 'warn' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))

function reject(kind: GroundRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}

/** 記錄量測 */
function record(): GroundTest | null {
  if (props.disabled) return null
  const p = point.value
  const ev = evaluation.value
  if (!p) return reject('noPoint', t.value.noPoint)
  if (!ev) return reject('noReadings', t.value.noReadings)
  if (!ev.valid) return reject('unstable', t.value.unstable(fmtSpread(ev.spread), props.tolerance))
  const at = Date.now()
  const test: GroundTest = {
    id: nextGroundTestId(list.value, at),
    pointId: p.id,
    at,
    readings: { ...readings.value },
    limit: limit.value,
    ...ev,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, test]
  list.value = next
  now.value = at
  emit('update:modelValue', next)
  emit('record', test)
  if (test.pass) show(t.value.recorded(p.name, String(test.resistance)), 'ok')
  else {
    emit('fail', test)
    show(t.value.recordedFail(p.name, String(test.resistance), test.limit), 'bad')
  }
  return test
}

/** 直接設定讀值（測試或與量測儀器串接用） */
function setReadings(r: Partial<Record<keyof GroundReadings, number | null>>): void {
  for (const k of KEYS) if (k in r) vals[k] = r[k] ?? null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, select, setReadings, evaluation })
</script>
