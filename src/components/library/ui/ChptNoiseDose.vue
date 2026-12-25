<template>
  <div class="flex flex-col gap-3" data-chpt-noise-dose>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-xs text-content-secondary" data-nd-rule>{{ t.rule(opts.criterion, opts.exchange, opts.ceiling) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="LEVEL[result.level].panel" role="status" data-nd-result :data-level="result.level">
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <span class="flex items-baseline gap-1">
          <span class="text-xs text-content-secondary">{{ t.dose }}</span>
          <span class="text-3xl font-bold tabular-nums" :class="LEVEL[result.level].text" data-nd-pct>{{ result.pct }}%</span>
        </span>
        <span class="flex items-baseline gap-1">
          <span class="text-xs text-content-secondary">TWA</span>
          <span class="text-xl font-semibold tabular-nums text-content-primary" data-nd-twa>{{ result.twa ?? '—' }}</span>
          <span v-if="result.twa !== null" class="text-sm text-content-secondary">dBA</span>
        </span>
        <span class="text-sm text-content-secondary" data-nd-total>{{ t.total(duration(result.totalMinutes)) }}</span>
      </div>
      <div class="relative h-2.5 rounded-full bg-surface-tertiary" role="meter" :aria-valuenow="result.pct" aria-valuemin="0" aria-valuemax="200" :aria-label="t.dose" data-nd-bar>
        <span class="absolute inset-y-0 left-0 rounded-full" :class="LEVEL[result.level].bar" :style="{ width: `${Math.min(100, result.pct / 2)}%` }" />
        <span class="absolute inset-y-[-3px] w-0.5 bg-content-secondary" :style="{ left: `${opts.actionDose * 50}%` }" aria-hidden="true" />
        <span class="absolute inset-y-[-3px] w-0.5 bg-content-primary" style="left: 50%" aria-hidden="true" />
      </div>
      <p class="flex items-start gap-2 text-sm font-semibold" :class="LEVEL[msgLevel].text" data-nd-message :data-level="msgLevel">
        <ChptIcon :size="20" :color="LEVEL[msgLevel].icon">{{ flash ? (msgLevel === 'ok' ? 'check_circle' : 'error') : LEVEL[msgLevel].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash?.text ?? levelText }}</span>
      </p>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
      <div class="w-64 max-w-full">
        <ChptInput :model-value="workerName" :label="t.worker" :placeholder="t.workerHint" :disabled="disabled" full-width data-nd-worker @update:model-value="setWorker(String($event ?? ''))" />
      </div>

      <div class="overflow-x-auto rounded-lg border border-stroke-light bg-surface-primary">
        <table class="w-full text-sm sr-only-parent" data-nd-segments>
          <caption class="sr-only">{{ t.segments }}</caption>
          <thead class="whitespace-nowrap bg-surface-secondary text-xs text-content-secondary">
            <tr>
              <th scope="col" class="px-2 py-1.5 text-left font-medium sm:px-3">{{ t.task }}</th>
              <th scope="col" class="px-2 py-1.5 text-right font-medium sm:px-3">dBA</th>
              <th scope="col" class="px-2 py-1.5 text-right font-medium sm:px-3">{{ t.minutes }}</th>
              <th scope="col" class="px-2 py-1.5 text-right font-medium sm:px-3">{{ t.dose }}</th>
              <th v-if="!disabled" scope="col" class="w-8 px-1 py-1.5 sr-only-parent"><span class="sr-only">{{ t.remove }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!segments.length">
              <td :colspan="disabled ? 4 : 5" class="px-3 py-4 text-center text-content-tertiary" data-nd-empty>{{ t.empty }}</td>
            </tr>
            <tr v-for="(s, i) in segments" :key="i" class="border-t border-stroke-light" :data-nd-segment="i" :data-over-ceiling="s.level > opts.ceiling || undefined">
              <th scope="row" class="min-w-[5.5rem] break-words px-2 py-1.5 text-left font-normal text-content-primary sm:px-3">{{ s.label || t.segmentN(i + 1) }}</th>
              <td class="whitespace-nowrap px-2 py-1.5 text-right tabular-nums sm:px-3" :class="s.level > opts.ceiling ? 'font-semibold text-danger' : s.level < opts.cutoff ? 'text-content-tertiary' : 'text-content-primary'">{{ s.level }}</td>
              <td class="whitespace-nowrap px-2 py-1.5 text-right tabular-nums text-content-primary sm:px-3">{{ s.minutes }}</td>
              <td class="whitespace-nowrap px-2 py-1.5 text-right tabular-nums text-content-secondary sm:px-3" :data-nd-segment-dose="i">{{ round1((result.segments[i] ?? 0) * 100) }}%</td>
              <td v-if="!disabled" class="px-1 py-1 text-right">
                <ChptButton size="2xs" rounded="full" is-outline color="secondary" icon="close" :aria-label="t.removeN(s.label || t.segmentN(i + 1))" :data-nd-remove="i" @click="removeSegment(i)" />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <form v-if="!disabled" class="grid grid-cols-2 items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]" :aria-label="t.addSegment" data-nd-add-form @submit.prevent="addSegment()">
        <div class="col-span-2 sm:col-span-1">
          <ChptInput v-model="newLabel" size="sm" :label="t.task" :placeholder="t.taskHint" full-width data-nd-new-label />
        </div>
        <ChptInputNumber v-model="newLevel" :controls="false" :min="0" :step="0.1" unit="dBA" :label="t.level" size="sm" full-width data-nd-new-level />
        <ChptInputNumber v-model="newMinutes" :controls="false" :min="0" :step="5" :unit="t.minuteUnit" :label="t.minutes" size="sm" full-width data-nd-new-minutes />
        <ChptButton type="submit" size="sm" is-outline color="secondary" icon="add" class="col-span-2 sm:col-span-1" data-nd-add>{{ t.add }}</ChptButton>
      </form>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-2" data-nd-left>
        <span class="text-sm text-content-secondary">{{ t.leftAt }}</span>
        <div class="w-36">
          <ChptInputNumber v-model="probeLevel" :controls="false" :min="0" :step="1" unit="dBA" size="sm" :aria-label="t.leftAt" full-width data-nd-probe />
        </div>
        <span class="text-sm font-medium text-content-primary" data-nd-left-text>{{ leftText }}</span>
      </div>

      <div v-if="!disabled" class="flex flex-wrap gap-2">
        <ChptButton color="primary" icon="save" data-nd-record @click="record()">{{ t.record }}</ChptButton>
        <ChptButton is-outline color="secondary" icon="restart_alt" data-nd-clear @click="clear()">{{ t.clear }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-nd-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-nd-record-row="r.id" :data-level="r.level">
          <ChptIcon :size="20" :color="LEVEL[r.level].icon" class="shrink-0">{{ LEVEL[r.level].glyph }}</ChptIcon>
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words text-sm font-medium text-content-primary">{{ r.worker }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ stamp(r.at) }} · {{ t.segmentCount(r.segments.length) }}</span>
          </span>
          <span class="ml-auto text-right text-sm font-semibold tabular-nums" :class="LEVEL[r.level].text">{{ r.pct }}%<template v-if="r.twa !== null"> · {{ r.twa }} dBA</template></span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptNoiseDose - 噪音暴露劑量
 *
 * 逐段輸入作業的音壓級（dBA）與暴露分鐘，即時累計劑量並換算八小時 TWA；
 * 達行動值（預設 50%）標示需實施聽力保護，超過 100% 或任何時間超過 ceiling 時送出 over。
 * 也可以查在某個音壓級下還能停留多久。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkNoiseSegment,
  nextNoiseId,
  noiseDose,
  noiseMinutesLeft,
  type NoiseLevel,
  type NoiseRecord,
  type NoiseRejectKind,
  type NoiseSegment,
} from '../shared/noiseDose'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 量測紀錄（v-model） */
    modelValue: NoiseRecord[]
    /** 人員（v-model:worker） */
    worker?: string
    /** 八小時容許音壓級 */
    criterion?: number
    /** 交換率（dB） */
    exchange?: number
    /** 低於這個音壓級不列入劑量 */
    cutoff?: number
    /** 任何時間不得超過的音壓級 */
    ceiling?: number
    /** 行動值（劑量比例） */
    actionDose?: number
    /** 記錄人 */
    operator?: string
    /** 顯示最近幾筆紀錄 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    worker: undefined,
    criterion: 90,
    exchange: 5,
    cutoff: 80,
    ceiling: 115,
    actionDose: 0.5,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: NoiseRecord[]): void
  (e: 'update:worker', worker: string): void
  /** 記錄一筆 */
  (e: 'record', record: NoiseRecord): void
  /** 劑量超過 100% 或超過 ceiling */
  (e: 'over', record: NoiseRecord): void
  /** 被擋下 */
  (e: 'reject', kind: NoiseRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.noiseDose)
useKeepFocus()

const list = shallowRef<NoiseRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const localWorker = ref(props.worker ?? '')
watch(
  () => props.worker,
  (v) => (localWorker.value = v ?? ''),
)
const workerName = computed(() => localWorker.value)
function setWorker(v: string): void {
  localWorker.value = v
  emit('update:worker', v)
}

const opts = computed(() => ({ criterion: props.criterion, exchange: props.exchange, cutoff: props.cutoff, ceiling: props.ceiling, actionDose: props.actionDose }))
const segments = ref<NoiseSegment[]>([])
const result = computed(() => noiseDose(segments.value, opts.value))

const newLabel = ref('')
const newLevel = ref<number | null>(null)
const newMinutes = ref<number | null>(null)
const probeLevel = ref<number | null>(null)

const round1 = (n: number) => Math.round(n * 10) / 10
const duration = (min: number) => (min >= 60 ? t.value.hoursMinutes(Math.floor(min / 60), Math.round(min % 60)) : t.value.minutesText(Math.round(min)))
const levelText = computed(() => {
  const r = result.value
  if (r.level === 'ceiling') return t.value.ceiling(props.ceiling)
  if (r.level === 'over') return t.value.over
  if (r.level === 'action') return t.value.action(Math.round(props.actionDose * 100))
  return segments.value.length ? t.value.ok : t.value.start
})
const leftText = computed(() => {
  const lv = probeLevel.value
  if (typeof lv !== 'number') return t.value.leftHint
  const m = noiseMinutesLeft(lv, result.value.dose, opts.value)
  if (m === Infinity) return t.value.notCounted(props.cutoff)
  if (lv > props.ceiling) return t.value.never(props.ceiling)
  return m <= 0 ? t.value.noTimeLeft : t.value.left(duration(m))
})

const recent = computed(() => [...list.value].sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const LEVEL: Record<NoiseLevel, { panel: string; text: string; bar: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', bar: 'bg-success', icon: 'success', glyph: 'hearing' },
  action: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', bar: 'bg-warning', icon: 'warning', glyph: 'hearing' },
  over: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', bar: 'bg-danger', icon: 'danger', glyph: 'hearing_disabled' },
  ceiling: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', bar: 'bg-danger', icon: 'danger', glyph: 'block' },
}

const flash = shallowRef<{ text: string; level: NoiseLevel } | null>(null)
const msgLevel = computed<NoiseLevel>(() => flash.value?.level ?? result.value.level)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, level: NoiseLevel): void {
  flash.value = { text, level }
  speak(text, level === 'ok' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

function reject(kind: NoiseRejectKind): null {
  const text = kind === 'noLevel' ? t.value.noLevel : kind === 'noMinutes' ? t.value.noMinutes : kind === 'noWorker' ? t.value.noWorker : t.value.noSegments
  show(text, 'over')
  emit('reject', kind)
  return null
}

/** 加一段暴露；不給時用輸入列的值 */
function addSegment(seg?: Partial<NoiseSegment>): NoiseSegment | null {
  if (props.disabled) return null
  const level = seg?.level ?? newLevel.value
  const minutes = seg?.minutes ?? newMinutes.value
  const kind = checkNoiseSegment({ level, minutes })
  if (kind) return reject(kind)
  const label = (seg?.label ?? newLabel.value).trim()
  const s: NoiseSegment = { ...(label ? { label } : {}), level: level as number, minutes: minutes as number }
  segments.value = [...segments.value, s]
  if (!seg) {
    newLabel.value = ''
    newLevel.value = null
    newMinutes.value = null
  }
  return s
}

/** 移除一段 */
function removeSegment(index: number): void {
  if (props.disabled) return
  segments.value = segments.value.filter((_, i) => i !== index)
}

/** 清掉目前的段落 */
function clear(): void {
  segments.value = []
}

/** 記錄這位人員這一班的劑量 */
function record(): NoiseRecord | null {
  if (props.disabled) return null
  const worker = workerName.value.trim()
  if (!worker) return reject('noWorker')
  if (!segments.value.length) return reject('noSegments')
  const r = result.value
  const at = Date.now()
  const rec: NoiseRecord = {
    id: nextNoiseId(list.value, at),
    at,
    worker,
    segments: segments.value.map((s) => ({ ...s })),
    dose: r.dose,
    pct: r.pct,
    twa: r.twa,
    level: r.level,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (r.level === 'over' || r.level === 'ceiling') {
    emit('over', rec)
    show(t.value.recordedOver(worker, r.pct), r.level)
  } else {
    show(t.value.recorded(worker, r.pct), r.level === 'action' ? 'action' : 'ok')
  }
  segments.value = []
  return rec
}

defineExpose({ addSegment, removeSegment, clear, record, result })
</script>
