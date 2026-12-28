<template>
  <div class="flex flex-col gap-3" data-chpt-meter-reading :data-phase="pending ? 'enter' : 'scan'" :data-complete="progress.complete || undefined">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-meter-progress>{{ t.progress(progress.done, progress.total) }}</span>
      <span v-if="progress.high" class="text-sm font-medium text-warning-on-subtle" data-meter-high-count>{{ t.highCount(progress.high) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-meter-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-meter-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : tone === 'success' ? 'check_circle' : pending ? 'edit_note' : 'speed' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <template v-if="pending && !disabled">
        <p class="text-sm text-content-secondary" data-meter-last>
          {{ pending.last !== undefined ? `${t.last} ${withUnit(pending.last, pending)}${pending.lastAt ? ` (${day(pending.lastAt)})` : ''}` : t.noLast }}
        </p>
        <form class="flex flex-col gap-2" @submit.prevent="submit()">
          <div class="flex flex-wrap items-end gap-2">
            <div class="w-56 max-w-full">
              <ChptInputNumber v-model="valueInput" :min="0" :unit="pending.unit" :label="t.reading" size="sm" full-width data-meter-value />
            </div>
            <span v-if="preview && preview.kind !== 'backward' && preview.kind !== 'first'" class="text-sm font-medium" :class="preview.kind === 'high' ? 'text-warning-on-subtle' : 'text-content-primary'" data-meter-preview :data-kind="preview.kind">
              {{ t.usagePreview(withUnit(preview.usage, pending)) }}<template v-if="preview.rolled"> · {{ t.rolledHint }}</template>
            </span>
          </div>
          <template v-if="preview?.kind === 'high'">
            <p class="text-sm font-medium text-warning-on-subtle" data-meter-high-hint>{{ t.highHint(withUnit(pending.maxUsage ?? 0, pending)) }}</p>
            <ChptInput v-model="remark" size="sm" full-width :placeholder="t.remark" :aria-label="t.remark" data-meter-remark />
          </template>
          <div class="flex flex-wrap gap-2">
            <ChptButton type="submit" size="sm" color="primary" icon="check" :disabled="valueInput === null || (preview?.kind === 'high' && !remark.trim())" data-meter-record>{{ t.record }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" icon="close" data-meter-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
          </div>
        </form>
      </template>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-meter-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.list" data-meter-list>
      <li
        v-for="{ m, r, state } in rows"
        :key="m.id"
        class="flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0"
        :class="state === 'current' ? 'bg-accent-subtle' : ''"
        :data-meter="m.id"
        :data-state="state"
      >
        <ChptIcon :size="20" :color="STATE[state].icon" class="mt-0.5 shrink-0">{{ STATE[state].glyph }}</ChptIcon>
        <span class="min-w-[10rem] flex-1">
          <span class="block break-words font-medium text-content-primary">{{ m.name }}</span>
          <span class="block break-words text-xs text-content-secondary">{{ m.id }}<template v-if="m.location"> · {{ m.location }}</template></span>
          <span v-if="r?.remark" class="block break-words text-xs font-medium text-warning-on-subtle" :data-meter-remark-of="m.id">{{ r.remark }}</span>
        </span>
        <span class="ml-auto text-right text-sm tabular-nums" :data-meter-reading="m.id">
          <template v-if="r">
            <span class="block font-medium text-content-primary">{{ withUnit(r.value, m) }}</span>
            <span class="block text-xs" :class="r.high ? 'font-medium text-warning-on-subtle' : 'text-content-secondary'" :data-meter-usage="m.id">
              {{ t.usage }} {{ withUnit(r.usage, m) }}<template v-if="r.rolled"> · {{ t.rolled }}</template><template v-if="r.high"> · {{ t.high }}</template>
            </span>
          </template>
          <span v-else class="block text-xs text-content-tertiary">{{ m.last !== undefined ? `${t.last} ${withUnit(m.last, m)}` : t.noLast }}</span>
        </span>
      </li>
    </ul>

    <div v-if="totalsText.length" class="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm" data-meter-totals>
      <span class="text-content-secondary">{{ t.totals }}</span>
      <span v-for="x in totalsText" :key="x" class="font-medium tabular-nums text-content-primary">{{ x }}</span>
    </div>

    <div v-if="list.length && !disabled" class="flex flex-wrap gap-2">
      <ChptButton is-outline color="secondary" icon="undo" data-meter-undo @click="undo()">{{ t.undo }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMeterReading - 抄表
 *
 * 掃錶頭標籤後輸入讀數，和上次讀數相減得到用量（含錶頭歸零重來與倍率）；
 * 讀數倒退擋下，用量超過 maxUsage 要寫原因。整輪抄完送出 complete。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkMeterReading,
  findMeter,
  findMeterReading,
  meterProgress,
  meterUsage,
  meterUsageTotals,
  type Meter,
  type MeterReadingEntry,
  type MeterRejectKind,
} from '../shared/meterReading'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 這一輪的抄表紀錄（v-model） */
    modelValue: MeterReadingEntry[]
    /** 要抄的錶（含上次讀數） */
    meters: Meter[]
    /** 抄表人 */
    operator?: string
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', readings: MeterReadingEntry[]): void
  /** 記錄一筆讀數 */
  (e: 'read', entry: MeterReadingEntry): void
  /** 用量偏高（已寫原因） */
  (e: 'high-usage', entry: MeterReadingEntry): void
  /** 撤銷最後一筆 */
  (e: 'undo', entry: MeterReadingEntry): void
  /** 被擋下 */
  (e: 'reject', kind: MeterRejectKind, code: string): void
  /** 所有錶都抄完 */
  (e: 'complete', readings: MeterReadingEntry[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.meterReading)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<MeterReadingEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: MeterReadingEntry[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const progress = computed(() => meterProgress(props.meters, list.value))
const readingOf = (m: Meter) => findMeterReading(list.value, m)
const withUnit = (n: number, m: Meter) => (m.unit ? `${n} ${m.unit}` : String(n))
const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const totalsText = computed(() =>
  Object.entries(meterUsageTotals(props.meters, list.value)).map(([unit, n]) => (unit ? `${n} ${unit}` : String(n))),
)

type RowState = 'done' | 'high' | 'current' | 'pending'
const rows = computed(() =>
  props.meters.map((m) => {
    const r = readingOf(m)
    const state: RowState = r ? (r.high ? 'high' : 'done') : pending.value?.id === m.id ? 'current' : 'pending'
    return { m, r, state }
  }),
)
const STATE: Record<RowState, { icon: string; glyph: string }> = {
  done: { icon: 'success', glyph: 'check_circle' },
  high: { icon: 'warning', glyph: 'trending_up' },
  current: { icon: 'accent', glyph: 'edit' },
  pending: { icon: 'content-tertiary', glyph: 'radio_button_unchecked' },
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

const pending = useHeldItem(() => props.meters, (m) => m.id)
const valueInput = ref<number | null>(null)
const remark = ref('')
const preview = computed(() => (pending.value && valueInput.value !== null ? meterUsage(pending.value, valueInput.value) : null))

type Tone = 'danger' | 'warning' | 'success'
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone): void {
  flash.value = { text, tone }
  speak(text, tone === 'success' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.tone
  return pending.value ? 'info' : 'neutral'
})
const prompt = computed(() => {
  if (pending.value) return t.value.enter(pending.value.name)
  if (progress.value.complete) return t.value.allDone
  const next = progress.value.pending[0]
  return next ? t.value.goTo(next.name) : t.value.scan
})

function reject(kind: MeterRejectKind, code: string): null {
  beep.play('ng')
  const meter = findMeter(props.meters, code)
  const name = meter?.name ?? code
  const text =
    kind === 'unknown' ? t.value.unknown(code)
    : kind === 'duplicate' ? t.value.duplicate(name)
    : kind === 'noValue' ? t.value.noValue
    : t.value.backward(name, meter ? withUnit(meter.last ?? 0, meter) : '')
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

function reset(): void {
  pending.value = null
  valueInput.value = null
  remark.value = ''
}

/** 掃描錶頭標籤 */
function scan(raw: string): Meter | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const kind = checkMeterReading(props.meters, list.value, code)
  if (kind) return reject(kind, code)
  const meter = findMeter(props.meters, code) as Meter
  reset()
  pending.value = meter
  flash.value = null
  beep.play('ok')
  speak(t.value.enter(meter.name))
  return meter
}

/** 記錄目前這個錶的讀數；用量偏高時要有原因 */
function submit(value?: number, note?: string): MeterReadingEntry | null {
  const meter = pending.value
  if (!meter || props.disabled) return null
  if (value !== undefined) valueInput.value = value
  if (note !== undefined) remark.value = note
  const v = valueInput.value
  const kind = checkMeterReading(props.meters, list.value, meter.id, v)
  if (kind) return reject(kind, meter.id)
  const u = meterUsage(meter, v as number)
  const text = remark.value.trim()
  if (u.kind === 'high' && !text) {
    show(t.value.highHint(withUnit(meter.maxUsage ?? 0, meter)), 'warning')
    return null
  }
  const entry: MeterReadingEntry = {
    meter: meter.id,
    at: Date.now(),
    value: v as number,
    usage: u.usage,
    ...(u.rolled ? { rolled: true } : {}),
    ...(u.kind === 'high' ? { high: true, remark: text } : text ? { remark: text } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const wasComplete = progress.value.complete
  commit([...list.value, entry])
  reset()
  emit('read', entry)
  if (entry.high) emit('high-usage', entry)
  if (progress.value.complete && !wasComplete) {
    beep.play('done')
    show(t.value.allDone, 'success')
    emit('complete', list.value)
  } else if (entry.high) {
    beep.play('ng')
    show(t.value.recordedHigh(meter.name, withUnit(entry.usage, meter)), 'warning')
  } else {
    beep.play('ok')
    show(t.value.recorded(meter.name, withUnit(entry.usage, meter)), 'success')
  }
  return entry
}

/** 取消目前這個錶 */
function cancel(): void {
  reset()
  flash.value = null
}

/** 撤銷最後一筆 */
function undo(): MeterReadingEntry | null {
  if (props.disabled) return null
  const last = list.value[list.value.length - 1]
  if (!last) return null
  commit(list.value.slice(0, -1))
  emit('undo', last)
  show(t.value.undone(findMeter(props.meters, last.meter)?.name ?? last.meter), 'success')
  return last
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !pending.value,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, submit, cancel, undo, progress })
</script>
