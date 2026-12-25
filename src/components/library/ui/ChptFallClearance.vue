<template>
  <div class="flex flex-col gap-3" data-chpt-fall-clearance>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid gap-3 grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <div class="grid gap-2 grid-cols-1 sm:grid-cols-2">
          <ChptInput v-model="location" size="sm" full-width :label="t.location" :placeholder="t.locationPh" :disabled="disabled" data-fall-location />
          <ChptInput v-model="worker" size="sm" full-width :label="t.worker" :placeholder="t.optional" :disabled="disabled" data-fall-worker />
        </div>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-sm text-content-secondary">{{ t.device }}</span>
          <ChptSegmented v-model="device" size="sm" :options="deviceOptions" :aria-label="t.device" :disabled="disabled" data-fall-device />
        </div>
        <div class="grid grid-cols-2 gap-2">
          <ChptInputNumber v-model="anchorHeight" :label="t.anchorHeight" unit="m" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-fall-anchor />
          <ChptInputNumber v-if="device === 'lanyard'" v-model="lanyard" :label="t.lanyard" unit="m" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-fall-lanyard />
          <ChptInputNumber v-model="offset" :label="t.offset" unit="m" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-fall-offset />
          <ChptInputNumber v-model="available" :label="t.available" unit="m" :min="0" :step="0.1" :controls="false" size="sm" full-width :invalid="issues.includes('insufficient')" :disabled="disabled" data-fall-available />
        </div>
        <span class="text-xs text-content-secondary" data-fall-assume>{{ t.assume(fmt(dRingUsed), fmt(stretchUsed), fmt(marginUsed)) }}</span>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-fall-result :data-tone="tone">
        <span class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.required }}</span>
          <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-fall-required>{{ result ? `${fmt(result.required)} m` : '—' }}</span>
          <span v-if="result && typeof available === 'number'" class="text-xs tabular-nums text-content-secondary" data-fall-compare>{{ t.compare(fmt(available), fmt(available - result.required)) }}</span>
        </span>

        <div v-if="result" class="flex flex-col gap-1" data-fall-breakdown>
          <div class="flex h-4 w-full overflow-hidden rounded bg-surface-tertiary" aria-hidden="true">
            <span v-for="p in parts" :key="p.key" class="h-full" :class="p.cls" :style="{ width: `${(p.value / scale) * 100}%` }" />
          </div>
          <div v-if="typeof available === 'number'" class="relative h-2" aria-hidden="true">
            <span class="absolute top-0 h-2 w-0.5 bg-content-primary" :style="{ left: `${Math.min(100, (available / scale) * 100)}%` }" />
          </div>
          <ul class="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs sm:grid-cols-3">
            <li v-for="p in parts" :key="p.key" class="flex items-center gap-1.5" :data-fall-part="p.key">
              <span class="h-2.5 w-2.5 shrink-0 rounded-sm" :class="p.cls" />
              <span class="min-w-0 flex-1 text-content-secondary">{{ t.parts[p.key] }}</span>
              <span class="tabular-nums text-content-primary">{{ fmt(p.value) }}</span>
            </li>
          </ul>
        </div>

        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-fall-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <ul v-if="issues.length" class="flex flex-col gap-0.5 text-xs" data-fall-issues>
          <li v-for="x in issues" :key="x" :class="FALL_BLOCKING.includes(x) ? 'text-danger-on-subtle' : 'text-warning-on-subtle'" :data-fall-issue="x">{{ issueText(x) }}</li>
        </ul>
        <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-fall-record @click="record()">{{ t.record }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-fall-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-fall-entry="r.id" :data-pass="r.pass">
          <ChptIcon :size="20" :color="r.pass ? 'success' : 'danger'" class="shrink-0">{{ r.pass ? 'check_circle' : 'error' }}</ChptIcon>
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.location }}<template v-if="r.worker"> · {{ r.worker }}</template></span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ t.devices[r.input.device] }}</span>
          </span>
          <span class="tabular-nums text-content-primary">{{ t.recordCompare(fmt(r.available), fmt(r.result.required)) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFallClearance - 墜落淨空距離
 *
 * 由掛點高度、繫索長度（或自動捲揚式）與水平偏移算出墜落後需要的淨空，比對作業面下方實際淨空；
 * 自由落下超過 1.8 m 或淨空不足即不合格，掛點低於 D 環與擺盪則提出警示。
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
  checkFallInput,
  FALL_BLOCKING,
  FALL_DEFAULTS,
  FALL_MAX_FREE_FALL,
  fallClearance,
  fallIssues,
  nextFallId,
  type FallDevice,
  type FallInput,
  type FallIssue,
  type FallRecord,
  type FallRejectKind,
} from '../shared/fallClearance'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 評估紀錄（v-model） */
    modelValue?: FallRecord[]
    /** 初始輸入值 */
    initial?: Partial<FallInput> & { location?: string; worker?: string; available?: number }
    /** D 環離腳底高度 m */
    dRing?: number
    /** 背帶伸長 m */
    stretch?: number
    /** 安全餘裕 m */
    margin?: number
    /** 緩衝伸長 m；不給時依器材類型 */
    deceleration?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    initial: () => ({}),
    dRing: FALL_DEFAULTS.dRing,
    stretch: FALL_DEFAULTS.stretch,
    margin: FALL_DEFAULTS.margin,
    deceleration: undefined,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: FallRecord[]): void
  /** 記錄一次評估 */
  (e: 'record', record: FallRecord): void
  /** 評估不合格（自由落下過長或淨空不足） */
  (e: 'fail', record: FallRecord): void
  /** 欄位不完整 */
  (e: 'reject', kind: FallRejectKind | 'noLocation'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.fallClearance)
useKeepFocus()

const list = shallowRef<FallRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const location = ref(props.initial.location ?? '')
const worker = ref(props.initial.worker ?? '')
const device = ref<FallDevice>(props.initial.device ?? 'lanyard')
const anchorHeight = ref<number | null>(props.initial.anchorHeight ?? null)
const lanyard = ref<number | null>(props.initial.lanyard ?? null)
const offset = ref<number | null>(props.initial.offset ?? null)
const available = ref<number | null>(props.initial.available ?? null)
const deviceOptions = computed(() => (['lanyard', 'srl'] as const).map((v) => ({ value: v, label: t.value.devices[v] })))

const dRingUsed = computed(() => props.initial.dRing ?? props.dRing)
const stretchUsed = computed(() => props.initial.stretch ?? props.stretch)
const marginUsed = computed(() => props.initial.margin ?? props.margin)

const input = computed<Partial<FallInput>>(() => ({
  device: device.value,
  anchorHeight: anchorHeight.value ?? undefined,
  ...(device.value === 'lanyard' ? { lanyard: lanyard.value ?? undefined } : {}),
  ...(props.deceleration !== undefined ? { deceleration: props.deceleration } : {}),
  ...(props.initial.srlFreeFall !== undefined ? { srlFreeFall: props.initial.srlFreeFall } : {}),
  dRing: dRingUsed.value,
  stretch: stretchUsed.value,
  margin: marginUsed.value,
  offset: offset.value ?? 0,
}))
const inputError = computed(() => checkFallInput(input.value))
const result = computed(() => (inputError.value ? null : fallClearance(input.value as FallInput)))
const issues = computed<FallIssue[]>(() => (result.value ? fallIssues(input.value as FallInput, result.value, available.value) : []))
const blocking = computed(() => issues.value.some((x) => FALL_BLOCKING.includes(x)))

type PartKey = 'freeFall' | 'deceleration' | 'stretch' | 'margin' | 'swing'
const PART_CLASS: Record<PartKey, string> = {
  freeFall: 'bg-danger-solid',
  deceleration: 'bg-warning-solid',
  stretch: 'bg-accent-solid',
  margin: 'bg-success-solid',
  swing: 'bg-content-tertiary',
}
const parts = computed(() => {
  const r = result.value
  if (!r) return []
  return (['freeFall', 'deceleration', 'stretch', 'margin', 'swing'] as const).filter((k) => k !== 'swing' || r.swing > 0).map((k) => ({ key: k, value: r[k], cls: PART_CLASS[k] }))
})
const scale = computed(() => Math.max(result.value?.required ?? 0, available.value ?? 0, 0.1) * 1.1)

const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2)
const issueText = (x: FallIssue) => {
  const r = result.value
  if (x === 'freeFallOver') return t.value.freeFallOver(fmt(r?.freeFall ?? 0), fmt(FALL_MAX_FREE_FALL))
  if (x === 'insufficient') return t.value.insufficient(fmt(r?.required ?? 0))
  if (x === 'anchorBelowDRing') return t.value.anchorBelowDRing
  return t.value.swing(fmt(r?.swing ?? 0))
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'height' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  if (inputError.value) return { text: t.value.start, tone: 'idle' }
  if (blocking.value) return { text: t.value.notOk, tone: 'bad' }
  if (typeof available.value !== 'number') return { text: t.value.enterAvailable, tone: 'idle' }
  if (issues.value.length) return { text: t.value.okWithWarnings, tone: 'warn' }
  return { text: t.value.ok, tone: 'ok' }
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

/** 記錄評估 */
function record(): FallRecord | null {
  if (props.disabled) return null
  const kind = !location.value.trim() ? 'noLocation' : checkFallInput(input.value, available.value)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const at = Date.now()
  const rec: FallRecord = {
    id: nextFallId(list.value, at),
    at,
    location: location.value.trim(),
    ...(worker.value.trim() ? { worker: worker.value.trim() } : {}),
    input: { ...(input.value as FallInput) },
    result: result.value as NonNullable<typeof result.value>,
    available: available.value as number,
    issues: [...issues.value],
    pass: !blocking.value,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (rec.pass) show(t.value.recorded(rec.location), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(rec.location), 'bad')
  }
  return rec
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, result, issues })
</script>
