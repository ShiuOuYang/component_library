<template>
  <div class="flex flex-col gap-3" data-chpt-hood-velocity>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <ChptInput v-model="hood" size="sm" full-width :label="t.hood" :placeholder="t.hoodPh" :disabled="disabled" data-hv-hood />
        <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ChptSelect v-model="standard" :options="standardOptions" :label="t.standard" size="sm" full-width :disabled="disabled" data-hv-standard />
          <ChptSelect v-model="type" :options="typeOptions" :label="t.type" size="sm" full-width :disabled="disabled" data-hv-type />
        </div>
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <ChptInputNumber v-model="width" :label="t.width" unit="m" :min="0" :step="0.05" :controls="false" size="sm" full-width :disabled="disabled" data-hv-width />
          <ChptInputNumber v-model="height" :label="t.height" unit="m" :min="0" :step="0.05" :controls="false" size="sm" full-width :disabled="disabled" data-hv-height />
          <div class="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span class="text-sm text-content-secondary">{{ t.points }}</span>
            <ChptSegmented v-model="count" size="sm" :options="countOptions" :aria-label="t.points" :disabled="disabled" data-hv-count />
          </div>
        </div>
        <span class="text-xs text-content-secondary" data-hv-hint>{{ type === 'enclosing' ? t.hintFace : t.hintCapture }}</span>
        <div class="grid gap-2" :class="count > 4 ? 'grid-cols-3' : 'grid-cols-2'" role="group" :aria-label="t.points" data-hv-grid>
          <div v-for="(_, i) in points" :key="i" :data-hv-point="i" :data-low="lowSet.has(i) || undefined">
            <ChptInputNumber
              :model-value="points[i]"
              :min="0"
              :step="0.05"
              unit="m/s"
              :controls="false"
              size="sm"
              full-width
              :invalid="lowSet.has(i)"
              :disabled="disabled"
              :aria-label="t.pointOf(i + 1)"
              @update:model-value="setPoint(i, $event)"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-hv-result :data-tone="tone">
        <span class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.min }}</span>
          <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-hv-min>{{ stats ? `${fmt(stats.min)} m/s` : '—' }}</span>
          <span class="text-xs text-content-secondary" data-hv-required>{{ t.required(t.types[type], fmt(required)) }}</span>
        </span>
        <div class="grid grid-cols-3 gap-2 text-sm">
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.avg }}</span>
            <span class="font-semibold tabular-nums text-content-primary" data-hv-avg>{{ stats ? fmt(stats.avg) : '—' }}</span>
          </span>
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.max }}</span>
            <span class="font-semibold tabular-nums text-content-primary" data-hv-max>{{ stats ? fmt(stats.max) : '—' }}</span>
          </span>
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.flow }}</span>
            <span class="font-semibold tabular-nums text-content-primary" data-hv-flow>{{ stats?.flow == null ? '—' : `${stats.flow} m³/min` }}</span>
          </span>
        </div>
        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-hv-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="save" data-hv-record @click="record()">{{ t.record }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-hv-reset @click="reset()">{{ t.reset }}</ChptButton>
        </div>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-hv-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-hv-entry="r.id" :data-pass="r.pass">
          <ChptIcon :size="20" :color="r.pass ? 'success' : 'danger'" class="shrink-0">{{ r.pass ? 'check_circle' : 'error' }}</ChptIcon>
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.hood }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ t.types[r.type] }}</span>
          </span>
          <span class="tabular-nums" :class="r.pass ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ t.compare(fmt(r.min), fmt(r.required)) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptHoodVelocity - 局部排氣控制風速
 *
 * 依氣罩型式（包圍式量開口面、外裝式量最遠作業位置）輸入多點風速，取最低值與法規控制風速比較，
 * 並以平均風速 × 開口面積估算排氣量；不合格時發出 fail。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkHoodRecord,
  HOOD_REQUIRED,
  hoodLowPoints,
  hoodPass,
  hoodStats,
  nextHoodId,
  type HoodRecord,
  type HoodRejectKind,
  type HoodStandard,
  type HoodType,
} from '../shared/hoodVelocity'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 量測紀錄（v-model） */
    modelValue?: HoodRecord[]
    /** 覆寫控制風速 m/s */
    required?: Partial<Record<HoodStandard, Partial<Record<HoodType, number>>>>
    /** 初始值 */
    initial?: { hood?: string; type?: HoodType; standard?: HoodStandard; width?: number; height?: number; points?: number }
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    required: () => ({}),
    initial: () => ({}),
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: HoodRecord[]): void
  /** 記錄一次量測 */
  (e: 'record', record: HoodRecord): void
  /** 控制風速不足 */
  (e: 'fail', record: HoodRecord): void
  /** 欄位不完整 */
  (e: 'reject', kind: HoodRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.hoodVelocity)
useKeepFocus()

const list = shallowRef<HoodRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const hood = ref(props.initial.hood ?? '')
const type = ref<HoodType>(props.initial.type ?? 'enclosing')
const standard = ref<HoodStandard>(props.initial.standard ?? 'organic')
const width = ref<number | null>(props.initial.width ?? null)
const height = ref<number | null>(props.initial.height ?? null)
const count = ref<number>(props.initial.points ?? 4)
const points = ref<(number | null)[]>(Array.from({ length: count.value }, () => null))
watch(count, (n) => {
  points.value = Array.from({ length: n }, (_, i) => points.value[i] ?? null)
})

const typeOptions = computed(() => (['enclosing', 'side', 'down', 'up'] as const).map((v) => ({ value: v, label: t.value.types[v] })))
const standardOptions = computed(() => (['organic', 'specificGas', 'particulate'] as const).map((v) => ({ value: v, label: t.value.standards[v] })))
const countOptions = [1, 4, 6, 9]

const required = computed(() => props.required[standard.value]?.[type.value] ?? HOOD_REQUIRED[standard.value][type.value])
const stats = computed(() => hoodStats(points.value, width.value, height.value))
const lowSet = computed(() => new Set(hoodLowPoints(points.value, required.value)))

const fmt = (n: number) => (Math.round(n * 100) / 100).toFixed(2)
const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'air' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  if (lowSet.value.size) return { text: t.value.low(lowSet.value.size, fmt(required.value)), tone: 'bad' }
  if (!stats.value) {
    const n = points.value.filter((p) => typeof p === 'number').length
    return { text: n ? t.value.progress(n, points.value.length) : t.value.start, tone: 'idle' }
  }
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

/** 填某一點的風速 */
function setPoint(i: number, v: number | null): void {
  if (props.disabled || i < 0 || i >= points.value.length) return
  const next = [...points.value]
  next[i] = typeof v === 'number' && Number.isFinite(v) ? v : null
  points.value = next
  if (flash.value?.tone === 'bad') flash.value = null
}

/** 清空各點風速 */
function reset(): void {
  points.value = points.value.map(() => null)
  flash.value = null
}

/** 記錄量測 */
function record(): HoodRecord | null {
  if (props.disabled) return null
  const kind = checkHoodRecord(hood.value, points.value)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const s = stats.value as NonNullable<typeof stats.value>
  const at = Date.now()
  const rec: HoodRecord = {
    id: nextHoodId(list.value, at),
    at,
    hood: hood.value.trim(),
    type: type.value,
    standard: standard.value,
    required: required.value,
    points: points.value.map((p) => p as number),
    ...(typeof width.value === 'number' ? { width: width.value } : {}),
    ...(typeof height.value === 'number' ? { height: height.value } : {}),
    avg: s.avg,
    min: s.min,
    flow: s.flow,
    pass: hoodPass(s, required.value),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  reset()
  if (rec.pass) show(t.value.recorded(rec.hood, fmt(rec.min)), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(rec.hood, fmt(rec.min), fmt(rec.required)), 'bad')
  }
  return rec
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ setPoint, record, reset, stats })
</script>
