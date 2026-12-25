<template>
  <div class="flex flex-col gap-3" data-lk-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-lk-conditions>
          <span class="text-sm font-medium text-content-secondary">{{ t.conditions }}</span>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <ChptInputNumber v-model="volume" :label="t.volume" unit="mL" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-lk-volume />
            <ChptInputNumber v-model="seconds" :label="t.seconds" :unit="t.secUnit" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-lk-seconds />
            <ChptInputNumber v-model="limit" :label="t.limit" unit="sccm" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-lk-limit />
            <ChptInputNumber v-model="fill" :label="t.fill" unit="kPa" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-lk-fill />
          </div>
        </div>

        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3">
          <ChptInput v-model="serial" code size="sm" full-width :label="t.serial" :placeholder="t.serialPh" :disabled="disabled" data-lk-serial />
          <div class="grid grid-cols-2 gap-2">
            <ChptInputNumber v-model="p1" :label="t.p1" unit="kPa" :step="0.001" :controls="false" size="sm" full-width :disabled="disabled" data-lk-p1 />
            <ChptInputNumber v-model="p2" :label="t.p2" unit="kPa" :step="0.001" :controls="false" size="sm" full-width :invalid="result ? result.verdict !== 'pass' : false" :disabled="disabled" data-lk-p2 />
          </div>
        </div>

        <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-lk-result :data-tone="tone">
          <div class="flex flex-wrap items-start gap-3">
            <span class="flex min-w-[11rem] flex-1 flex-col">
              <span class="text-xs text-content-secondary">{{ t.rate }}</span>
              <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-lk-rate>{{ result ? `${fmt(result.rate)} sccm` : '—' }}</span>
              <span class="text-xs tabular-nums text-content-secondary" data-lk-limit-text>{{ limit !== null ? t.limitText(limit) : '' }}</span>
              <span v-if="result" class="mt-1 text-sm tabular-nums text-content-primary" data-lk-dp>{{ t.dp }} {{ result.dp }} kPa · {{ t.maxDpText(fmt(result.maxDp)) }}</span>
            </span>
            <svg v-if="result && chart" viewBox="0 0 160 84" class="h-24 w-auto shrink-0" role="img" :aria-label="t.chart(String(result.dp), fmt(result.maxDp))" data-lk-chart>
              <line x1="12" y1="6" x2="12" y2="70" class="text-content-tertiary" stroke="currentColor" stroke-width="0.5" />
              <line x1="12" y1="70" x2="156" y2="70" class="text-content-tertiary" stroke="currentColor" stroke-width="0.5" />
              <line x1="12" y1="8" x2="156" :y2="chart.allowY" class="text-success" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2" data-lk-allowed />
              <line x1="12" y1="8" x2="156" :y2="chart.actualY" :class="result.verdict === 'pass' ? 'text-accent' : 'text-danger'" stroke="currentColor" stroke-width="2" data-lk-actual />
              <text x="12" y="81" font-size="9" class="text-content-tertiary" fill="currentColor">0</text>
              <text x="156" y="81" font-size="9" text-anchor="end" class="text-content-tertiary" fill="currentColor">{{ seconds }} {{ t.secUnit }}</text>
            </svg>
          </div>
          <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-lk-message>
            <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
            <span class="min-w-0 flex-1 break-words">{{ message }}</span>
          </p>
          <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-lk-record @click="record()">{{ t.record }}</ChptButton>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-lk-summary>
          <span class="text-sm font-medium text-content-secondary">{{ t.summary }}</span>
          <dl class="grid grid-cols-4 gap-2 text-center">
            <div v-for="k in STAT_KEYS" :key="k" class="flex flex-col" :data-lk-stat="k">
              <dt class="text-xs text-content-secondary">{{ t.stats[k] }}</dt>
              <dd class="text-xl font-bold tabular-nums" :class="STAT_CLS[k]">{{ summary[k] }}</dd>
            </div>
          </dl>
          <span class="text-sm tabular-nums text-content-primary" data-lk-yield>{{ summary.yieldPct === null ? '—' : t.yieldText(String(summary.yieldPct)) }}</span>
        </div>

        <div v-if="recent.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-lk-history>
            <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-lk-entry="r.id" :data-verdict="r.result.verdict">
              <ChptIcon :size="20" :color="r.result.verdict === 'pass' ? 'success' : 'danger'" class="shrink-0">{{ r.result.verdict === 'pass' ? 'check_circle' : 'error' }}</ChptIcon>
              <span class="min-w-[7rem] flex-1">
                <span class="block break-words text-content-primary">{{ r.serial }}</span>
                <span class="block text-xs tabular-nums text-content-secondary">{{ hhmm(r.at) }}</span>
              </span>
              <span class="tabular-nums" :class="r.result.verdict === 'pass' ? 'text-success-on-subtle' : 'text-danger-on-subtle'">
                {{ r.result.verdict === 'gross' ? t.verdicts.gross : `${fmt(r.result.rate)} sccm` }}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLeakTest - 壓降洩漏測試
 *
 * 由測試容積、測試時間與起始／結束壓力換算洩漏率（sccm），與上限比較判定合格、洩漏或大漏；
 * 右側統計本批良率並列出最近結果。不合格時發出 fail。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkLeakInput,
  leakEvaluate,
  leakSummary,
  nextLeakId,
  type LeakConditions,
  type LeakReadings,
  type LeakRecord,
  type LeakRejectKind,
} from '../shared/leakTest'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 測試紀錄（v-model） */
    modelValue?: LeakRecord[]
    /** 測試容積 mL */
    volume?: number
    /** 測試時間（秒） */
    seconds?: number
    /** 洩漏率上限 sccm */
    limit?: number
    /** 填充壓力 kPa；起始壓力低於此值 grossPct% 以上判為大漏 */
    fill?: number
    grossPct?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    volume: undefined,
    seconds: 10,
    limit: 5,
    fill: undefined,
    grossPct: 10,
    operator: '',
    recentCount: 6,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: LeakRecord[]): void
  /** 記錄一次測試 */
  (e: 'record', record: LeakRecord): void
  /** 洩漏或大漏 */
  (e: 'fail', record: LeakRecord): void
  /** 欄位不完整或壓力異常 */
  (e: 'reject', kind: LeakRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.leakTest)
useKeepFocus()

const list = shallowRef<LeakRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const volume = ref<number | null>(props.volume ?? null)
const seconds = ref<number | null>(props.seconds ?? null)
const limit = ref<number | null>(props.limit ?? null)
const fill = ref<number | null>(props.fill ?? null)
const serial = ref('')
const p1 = ref<number | null>(null)
const p2 = ref<number | null>(null)

const n = (v: number | null) => v ?? undefined
const conditions = computed<Partial<LeakConditions>>(() => ({
  volume: n(volume.value),
  seconds: n(seconds.value),
  limit: n(limit.value),
  ...(fill.value !== null ? { fill: fill.value } : {}),
  grossPct: props.grossPct,
}))
const inputError = computed(() => checkLeakInput(conditions.value, { p1: p1.value, p2: p2.value }))
const result = computed(() =>
  inputError.value ? null : leakEvaluate(conditions.value as LeakConditions, { p1: p1.value as number, p2: p2.value as number }),
)
const fmt = (v: number) => (Number.isFinite(v) ? String(v) : '∞')

const chart = computed(() => {
  const r = result.value
  if (!r) return null
  const span = Math.max(r.dp, Number.isFinite(r.maxDp) ? r.maxDp : 0) * 1.25 || 1
  const y = (drop: number) => 8 + (Math.min(drop, span) / span) * 62
  return { actualY: y(r.dp), allowY: y(Number.isFinite(r.maxDp) ? r.maxDp : span) }
})

const summary = computed(() => leakSummary(list.value))
const STAT_KEYS = ['total', 'pass', 'fail', 'gross'] as const
const STAT_CLS: Record<(typeof STAT_KEYS)[number], string> = {
  total: 'text-content-primary',
  pass: 'text-success-on-subtle',
  fail: 'text-danger-on-subtle',
  gross: 'text-danger-on-subtle',
}

const pad = (x: number) => String(x).padStart(2, '0')
const hhmm = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'compress' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const r = result.value
  if (inputError.value === 'pressureRise') return { text: t.value.pressureRise, tone: 'warn' }
  if (!r) return { text: t.value.start, tone: 'idle' }
  const lim = limit.value ?? 0
  if (r.verdict === 'gross') return { text: t.value.msgGross(String(p1.value), fill.value ?? 0), tone: 'bad' }
  if (r.verdict === 'fail') return { text: t.value.msgFail(fmt(r.rate), lim), tone: 'bad' }
  return { text: t.value.msgPass(fmt(r.rate), lim), tone: 'ok' }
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

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))

function reject(kind: LeakRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

/** 記錄測試結果 */
function record(): LeakRecord | null {
  if (props.disabled) return null
  if (!serial.value.trim()) return reject('noSerial')
  if (inputError.value) return reject(inputError.value)
  const res = result.value as NonNullable<typeof result.value>
  const at = Date.now()
  const rec: LeakRecord = {
    id: nextLeakId(list.value, at),
    at,
    serial: serial.value.trim(),
    conditions: { ...(conditions.value as LeakConditions) },
    readings: { p1: p1.value as number, p2: p2.value as number },
    result: res,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (res.verdict === 'pass') show(t.value.recorded(rec.serial, fmt(res.rate)), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(rec.serial, t.value.verdicts[res.verdict]), 'bad')
  }
  serial.value = ''
  p1.value = null
  p2.value = null
  return rec
}

/** 直接填入壓力讀值（可串接測漏儀） */
function setReadings(r: Partial<LeakReadings> & { serial?: string }): void {
  if (r.serial !== undefined) serial.value = r.serial
  if (r.p1 !== undefined) p1.value = r.p1
  if (r.p2 !== undefined) p2.value = r.p2
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, setReadings, result })
</script>
