<template>
  <div class="flex flex-col gap-3" data-chpt-safety-distance>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid gap-3 grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <ChptInput v-model="machine" code size="sm" full-width :label="t.machine" :placeholder="t.machinePh" :disabled="disabled" data-sd-machine />
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-sm text-content-secondary">{{ t.approach }}</span>
          <ChptSegmented v-model="approach" size="sm" :options="approachOptions" :aria-label="t.approach" :disabled="disabled" data-sd-approach />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <ChptInputNumber v-model="lightCurtainMs" :label="t.lightCurtainMs" unit="ms" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-sd-lc />
          <ChptInputNumber v-model="stopMs" :label="t.stopMs" unit="ms" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-sd-stop />
          <ChptInputNumber v-model="resolution" :label="t.resolution" unit="mm" :min="1" :controls="false" size="sm" full-width :invalid="issues.includes('resolutionTooCoarse')" :disabled="disabled" data-sd-resolution />
          <ChptInputNumber v-if="approach === 'parallel'" v-model="height" :label="t.height" unit="mm" :min="0" :max="1000" :controls="false" size="sm" full-width :invalid="issues.includes('heightOutOfRange')" :disabled="disabled" data-sd-height />
          <ChptInputNumber v-model="actual" :label="t.actual" unit="mm" :min="0" :controls="false" size="sm" full-width :invalid="issues.includes('tooClose')" :disabled="disabled" data-sd-actual />
        </div>
        <span v-if="stopFactor !== 1" class="text-xs text-content-secondary" data-sd-factor>{{ t.factorNote(stopFactor) }}</span>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-sd-result :data-tone="tone">
        <span class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.minDistance }}</span>
          <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-sd-distance>{{ result ? `${result.distance} mm` : '—' }}</span>
          <span v-if="result" class="break-words text-xs tabular-nums text-content-secondary" data-sd-formula>{{ formula }}</span>
          <span v-if="result?.clamped" class="text-xs text-content-secondary" data-sd-clamped>{{ t.clamped[result.clamped] }}</span>
        </span>

        <svg v-if="result" viewBox="0 0 300 60" class="h-auto w-full" role="img" :aria-label="t.diagram" data-sd-diagram>
          <rect x="4" y="16" width="20" height="28" rx="3" class="text-danger" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.5" />
          <line x1="24" y1="30" x2="296" y2="30" class="text-content-tertiary" stroke="currentColor" stroke-width="2" />
          <g :transform="`translate(${xOf(result.distance)} 0)`" class="text-accent">
            <line y1="12" y2="48" stroke="currentColor" stroke-width="3" />
            <text y="9" text-anchor="middle" fill="currentColor" font-size="10">S</text>
          </g>
          <g v-if="typeof actual === 'number'" :transform="`translate(${xOf(actual)} 0)`" :class="issues.includes('tooClose') ? 'text-danger' : 'text-success'">
            <line y1="16" y2="44" stroke="currentColor" stroke-width="3" stroke-dasharray="4 2" />
            <text y="58" text-anchor="middle" fill="currentColor" font-size="10">{{ t.installed }}</text>
          </g>
        </svg>

        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-sd-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <ul v-if="issueTexts.length" class="list-disc pl-5 text-xs text-danger-on-subtle" data-sd-issues>
          <li v-for="(x, i) in issueTexts" :key="i">{{ x }}</li>
        </ul>
        <span v-if="maxStop !== undefined" class="text-xs text-content-secondary" data-sd-max-stop>{{ maxStop === null ? t.noStopFits : t.maxStop(maxStop) }}</span>
        <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-sd-record @click="record()">{{ t.record }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-sd-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-sd-entry="r.id" :data-pass="r.pass">
          <ChptIcon :size="20" :color="r.pass ? 'success' : 'danger'" class="shrink-0">{{ r.pass ? 'check_circle' : 'error' }}</ChptIcon>
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.machine }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ t.approaches[r.input.approach] }}</span>
          </span>
          <span class="tabular-nums text-content-primary">{{ t.compare(r.actual, r.result.distance) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSafetyDistance - 光柵安全距離
 *
 * 依 ISO 13855 由光柵反應時間、機台停止時間與解析度算出最小安全距離，
 * 比對實際安裝距離並記錄確認結果；距離不足時發出 fail。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkSdInput,
  nextSdId,
  safetyDistance,
  sdIssues,
  sdMaxStopMs,
  type SdApproach,
  type SdInput,
  type SdIssue,
  type SdRecord,
  type SdRejectKind,
} from '../shared/safetyDistance'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 確認紀錄（v-model） */
    modelValue?: SdRecord[]
    /** 初始輸入值 */
    initial?: Partial<SdInput> & { machine?: string; actual?: number }
    /** 停止時間餘裕係數 */
    stopFactor?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    initial: () => ({}),
    stopFactor: 1,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: SdRecord[]): void
  /** 記錄一次確認 */
  (e: 'record', record: SdRecord): void
  /** 安裝距離不足或條件不符 */
  (e: 'fail', record: SdRecord): void
  /** 欄位不完整 */
  (e: 'reject', kind: SdRejectKind | 'noMachine' | 'noActual'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.safetyDistance)
useKeepFocus()

const list = shallowRef<SdRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const machine = ref(props.initial.machine ?? '')
const approach = ref<SdApproach>(props.initial.approach ?? 'normal')
const lightCurtainMs = ref<number | null>(props.initial.lightCurtainMs ?? null)
const stopMs = ref<number | null>(props.initial.stopMs ?? null)
const resolution = ref<number | null>(props.initial.resolution ?? null)
const height = ref<number | null>(props.initial.height ?? null)
const actual = ref<number | null>(props.initial.actual ?? null)
const approachOptions = computed(() => (['normal', 'parallel'] as const).map((v) => ({ value: v, label: t.value.approaches[v] })))

const input = computed<Partial<SdInput>>(() => ({
  approach: approach.value,
  lightCurtainMs: lightCurtainMs.value ?? undefined,
  stopMs: stopMs.value ?? undefined,
  stopFactor: props.stopFactor,
  resolution: resolution.value ?? undefined,
  height: approach.value === 'parallel' ? (height.value ?? undefined) : undefined,
}))
const inputError = computed(() => checkSdInput(input.value))
const result = computed(() => (inputError.value ? null : safetyDistance(input.value as SdInput)))
const issues = computed<SdIssue[]>(() => (result.value ? sdIssues(input.value as SdInput, result.value, actual.value) : []))
const maxStop = computed(() => {
  if (!result.value || typeof actual.value !== 'number') return undefined
  const ms = sdMaxStopMs(input.value as SdInput, actual.value)
  return ms === null ? null : Math.floor(ms)
})

const fmt = (n: number) => String(Math.round(n * 1000) / 1000)
const formula = computed(() => {
  const r = result.value
  if (!r) return ''
  return `S = K × T + C = ${r.k} × ${fmt(r.totalMs / 1000)} + ${fmt(r.c)} = ${Math.ceil(r.k * (r.totalMs / 1000) + r.c)} mm`
})
const issueTexts = computed(() => {
  const r = result.value
  return issues.value.map((x) =>
    x === 'tooClose' ? t.value.tooClose(r?.distance ?? 0) : x === 'resolutionTooCoarse' ? t.value.resolutionTooCoarse(r?.maxResolution ?? 0) : t.value.heightOutOfRange,
  )
})
// 尺規：0 到 max(S, 實際) × 1.2
const xOf = (mm: number) => {
  const span = Math.max(result.value?.distance ?? 0, actual.value ?? 0, 100) * 1.2
  return 24 + (Math.max(0, mm) / span) * 268
}

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'straighten' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  if (inputError.value) return { text: t.value.start, tone: 'idle' }
  if (issues.value.length) return { text: t.value.notOk, tone: 'bad' }
  if (typeof actual.value !== 'number') return { text: t.value.enterActual, tone: 'idle' }
  return { text: t.value.ok(actual.value - (result.value?.distance ?? 0)), tone: 'ok' }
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
const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

/** 記錄確認結果 */
function record(): SdRecord | null {
  if (props.disabled) return null
  const kind = !machine.value.trim() ? 'noMachine' : (inputError.value ?? (typeof actual.value !== 'number' ? 'noActual' : null))
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const at = Date.now()
  const rec: SdRecord = {
    id: nextSdId(list.value, at),
    at,
    machine: machine.value.trim(),
    input: { ...(input.value as SdInput) },
    result: result.value as NonNullable<typeof result.value>,
    actual: actual.value as number,
    issues: [...issues.value],
    pass: issues.value.length === 0,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (rec.pass) show(t.value.recorded(rec.machine), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(rec.machine), 'bad')
  }
  return rec
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, result, issues })
</script>
