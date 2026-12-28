<template>
  <div class="flex flex-col gap-3" data-chpt-gas-bump-test :data-phase="detector ? 'test' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-gb-summary>{{ t.summary(summary.ok, detectors.length) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-gb-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-gb-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : detector ? 'sensors' : 'qr_code_scanner' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : detector ? t.testing(detector.name, detector.id) : t.scan }}</span>
      </p>
      <template v-if="detector && !disabled">
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4" data-gb-readings>
          <div v-for="s in detector.sensors" :key="s.id" class="flex min-w-0 flex-col gap-1">
            <ChptInputNumber
              v-model="readings[s.id]"
              :controls="false"
              :step="0.1"
              :unit="s.unit"
              :label="s.label"
              size="sm"
              full-width
              :invalid="deviationOf(s) !== null && Math.abs(deviationOf(s) as number) > tolerance + 1e-9"
              :data-gb-reading="s.id"
            />
            <span class="text-xs tabular-nums" :class="devClass(s)" :data-gb-dev="s.id">{{ devText(s) }}</span>
          </div>
        </div>
        <ChptSwitch v-model="alarm" :label="t.alarm" size="sm" data-gb-alarm />
        <div class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="fact_check" data-gb-submit @click="submit()">{{ t.submit }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-gb-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </template>
    </div>

    <form v-if="manual && !disabled && !detector" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="sensors" :placeholder="t.manual" :aria-label="t.manual" data-gb-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <div class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.fleet }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.fleet" data-gb-fleet>
        <li
          v-for="row in fleet"
          :key="row.d.id"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0"
          :data-gb-detector="row.d.id"
          :data-state="row.state"
        >
          <ChptIcon :size="20" :color="STATE[row.state].icon" class="shrink-0">{{ STATE[row.state].glyph }}</ChptIcon>
          <span class="min-w-[8rem] flex-1 break-words">
            <span class="text-content-primary">{{ row.d.name }}</span>
            <span class="ml-1 text-xs text-content-tertiary">{{ row.d.id }}</span>
          </span>
          <span class="text-xs tabular-nums text-content-secondary" :data-gb-last="row.d.id">{{ row.last ? t.lastTest(stamp(row.last.at)) : t.never }}</span>
          <span class="rounded border px-1.5 py-0.5 text-xs font-medium" :class="STATE[row.state].chip" :data-gb-state="row.d.id">{{ t.states[row.state] }}</span>
          <ChptButton v-if="!disabled && row.state !== 'calDue'" size="2xs" is-outline color="secondary" :data-gb-pick="row.d.id" @click="scan(row.d.id)">{{ t.test }}</ChptButton>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptGasBumpTest - 氣體偵測器功能測試
 *
 * 掃偵測器序號後逐感測器輸入通入標準氣體時的讀值，即時顯示偏差；偏差都在容許範圍內且警報有作動才算通過。
 * 下方列出所有偵測器的狀態：今日已測可用、待測、不合格、校正逾期。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import {
  checkGbTest,
  findGbDetector,
  gbDeviation,
  gbEvaluate,
  gbState,
  gbSummary,
  lastGbTest,
  nextGbId,
  type GbDetector,
  type GbRecord,
  type GbRejectKind,
  type GbSensor,
  type GbState,
} from '../shared/gasBumpTest'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 測試紀錄（v-model） */
    modelValue: GbRecord[]
    /** 偵測器 */
    detectors: GbDetector[]
    /** 允許偏差比例（0.1 = ±10%） */
    tolerance?: number
    /** 測試有效小時數 */
    intervalHours?: number
    /** 測試人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    tolerance: 0.1,
    intervalHours: 24,
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: GbRecord[]): void
  /** 完成一次測試（通過或不合格） */
  (e: 'test', record: GbRecord): void
  /** 測試不合格 */
  (e: 'fail', record: GbRecord): void
  /** 被擋下 */
  (e: 'reject', kind: GbRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.gasBumpTest)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<GbRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
const ticker = setInterval(() => (now.value = Date.now()), 60_000)

const detector = useHeldItem(() => props.detectors, (d) => d.id)
const readings = reactive<Record<string, number | null>>({})
const alarm = ref(false)

const summary = computed(() => gbSummary(props.detectors, list.value, now.value, props.intervalHours))
const ORDER: Record<GbState, number> = { failed: 0, calDue: 1, due: 2, ok: 3 }
const fleet = computed(() =>
  props.detectors
    .map((d) => ({ d, state: gbState(d, list.value, now.value, props.intervalHours), last: lastGbTest(list.value, d.id) }))
    .sort((a, b) => ORDER[a.state] - ORDER[b.state]),
)

const deviationOf = (s: GbSensor): number | null => {
  const v = readings[s.id]
  return typeof v === 'number' && Number.isFinite(v) ? gbDeviation(s.span, v) : null
}
const pct = (d: number) => `${d > 0 ? '+' : ''}${Math.round(d * 1000) / 10}%`
function devText(s: GbSensor): string {
  const d = deviationOf(s)
  return d === null ? t.value.span(s.span, s.unit) : t.value.deviation(pct(d))
}
function devClass(s: GbSensor): string {
  const d = deviationOf(s)
  if (d === null) return 'text-content-tertiary'
  return Math.abs(d) > props.tolerance + 1e-9 ? 'font-medium text-danger' : 'text-success-on-subtle'
}

const STATE: Record<GbState, { icon: 'success' | 'warning' | 'danger'; glyph: string; chip: string }> = {
  ok: { icon: 'success', glyph: 'check_circle', chip: 'border-success bg-success-subtle text-success-on-subtle' },
  due: { icon: 'warning', glyph: 'schedule', chip: 'border-warning bg-warning-subtle text-warning-on-subtle' },
  failed: { icon: 'danger', glyph: 'cancel', chip: 'border-danger bg-danger-subtle text-danger-on-subtle' },
  calDue: { icon: 'danger', glyph: 'event_busy', chip: 'border-danger bg-danger-subtle text-danger-on-subtle' },
}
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

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const day = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

function reject(kind: GbRejectKind, code: string): null {
  const d = findGbDetector(props.detectors, code)
  const text =
    kind === 'unknownDetector' ? t.value.unknownDetector(code)
    : kind === 'calDue' ? t.value.calDue(d?.name ?? code, d?.calDueAt !== undefined ? day(d.calDueAt) : '')
    : t.value.incomplete
  beep.play('ng')
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

/** 掃偵測器序號 */
function scan(code: string): GbDetector | null {
  if (props.disabled || !code.trim()) return null
  now.value = Date.now()
  const d = findGbDetector(props.detectors, code)
  if (!d) return reject('unknownDetector', code.trim())
  if (d.calDueAt !== undefined && now.value > d.calDueAt) return reject('calDue', d.id)
  detector.value = d
  for (const k of Object.keys(readings)) delete readings[k]
  for (const s of d.sensors) readings[s.id] = null
  alarm.value = false
  flash.value = null
  beep.play('ok')
  return d
}

/** 判定並記錄；可由程式帶入讀值與警報 */
function submit(values?: Record<string, number>, alarmed?: boolean): GbRecord | null {
  const d = detector.value
  if (props.disabled || !d) return null
  if (values) Object.assign(readings, values)
  if (alarmed !== undefined) alarm.value = alarmed
  now.value = Date.now()
  const v: Record<string, number> = {}
  for (const s of d.sensors) {
    const x = readings[s.id]
    if (typeof x === 'number' && Number.isFinite(x)) v[s.id] = x
  }
  const kind = checkGbTest(d, v, now.value)
  if (kind) return reject(kind, d.id)
  const res = gbEvaluate(d, v, alarm.value, props.tolerance)
  const at = now.value
  const rec: GbRecord = {
    id: nextGbId(list.value, at),
    at,
    detector: d.id,
    readings: v,
    alarm: alarm.value,
    pass: res.pass,
    failed: res.failed,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('test', rec)
  detector.value = null
  if (rec.pass) {
    beep.play('ok')
    show(t.value.passed(d.name, stamp(at + props.intervalHours * 3_600_000)), 'success')
  } else {
    emit('fail', rec)
    beep.play('ng')
    const why = [
      ...res.failed.map((id) => {
        const s = d.sensors.find((x) => x.id === id) as GbSensor
        return t.value.sensorOff(s.label, pct(gbDeviation(s.span, v[id])))
      }),
      ...(rec.alarm ? [] : [t.value.noAlarm]),
    ]
    show(t.value.failed(d.name, why.join(t.value.sep)), 'danger')
  }
  return rec
}

/** 取消這台的測試 */
function cancel(): void {
  detector.value = null
  flash.value = null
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

defineExpose({ scan, submit, cancel, summary })
</script>
