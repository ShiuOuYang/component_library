<template>
  <div class="flex flex-col gap-3" data-chpt-stack-strength>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <ChptInput v-model="sku" code size="sm" full-width :label="t.sku" :placeholder="t.skuPh" :disabled="disabled" data-ss-sku />
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="text-sm text-content-secondary">{{ t.source }}</span>
          <ChptSegmented v-model="source" size="sm" :options="sourceOptions" :aria-label="t.source" :disabled="disabled" data-ss-source />
        </div>
        <div v-if="source === 'formula'" class="grid grid-cols-2 gap-2">
          <ChptInputNumber v-model="length" :label="t.length" unit="mm" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-ss-length />
          <ChptInputNumber v-model="width" :label="t.width" unit="mm" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-ss-width />
          <ChptInputNumber v-model="caliper" :label="t.caliper" unit="mm" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-ss-caliper />
          <ChptInputNumber v-model="ect" :label="t.ect" unit="kN/m" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-ss-ect />
        </div>
        <ChptInputNumber v-else v-model="measuredBct" :label="t.measured" unit="N" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-ss-measured />
        <div class="grid grid-cols-2 gap-2">
          <ChptInputNumber v-model="weight" :label="t.weight" unit="kg" :min="0" :step="0.1" :controls="false" size="sm" full-width :disabled="disabled" data-ss-weight />
          <ChptInputNumber v-model="layers" :label="t.layers" :unit="t.layerUnit" :min="1" :controls="false" size="sm" full-width :invalid="result ? !result.pass : false" :disabled="disabled" data-ss-layers />
          <ChptInputNumber v-model="days" :label="t.days" :unit="t.dayUnit" :min="0" :controls="false" size="sm" full-width :disabled="disabled" data-ss-days />
          <ChptInputNumber v-model="humidity" :label="t.humidity" unit="%" :min="0" :max="100" :controls="false" size="sm" full-width :disabled="disabled" data-ss-humidity />
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span class="flex flex-wrap items-center gap-2">
            <span class="text-sm text-content-secondary">{{ t.pattern }}</span>
            <ChptSegmented v-model="pattern" size="sm" :options="patternOptions" :aria-label="t.pattern" :disabled="disabled" data-ss-pattern />
          </span>
          <span class="flex flex-wrap items-center gap-2">
            <span class="text-sm text-content-secondary">{{ t.overhang }}</span>
            <ChptSegmented v-model="overhang" size="sm" :options="overhangOptions" :aria-label="t.overhang" :disabled="disabled" data-ss-overhang />
          </span>
        </div>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-ss-result :data-tone="tone">
        <div class="flex items-start gap-3">
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="text-xs text-content-secondary">{{ t.maxLayers }}</span>
            <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-ss-max>{{ result ? maxText : '—' }}</span>
            <span v-if="result" class="text-xs tabular-nums text-content-secondary" data-ss-ratio>{{ result.load > 0 ? t.ratio(result.ratio.toFixed(2), safety) : t.singleLayer }}</span>
          </span>
          <svg v-if="result" :viewBox="`0 0 60 ${stackH}`" class="h-28 w-auto shrink-0" role="img" :aria-label="t.diagram(shownLayers, maxText)" data-ss-diagram>
            <rect
              v-for="i in shownLayers"
              :key="i"
              x="4"
              :y="stackH - i * boxH"
              width="52"
              :height="boxH - 1"
              rx="1.5"
              :class="i > result.maxLayers ? 'text-danger' : 'text-accent'"
              fill="currentColor"
              :fill-opacity="i > result.maxLayers ? 0.55 : 0.25"
              stroke="currentColor"
              stroke-width="1"
            />
          </svg>
        </div>
        <dl v-if="result" class="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
          <dt class="text-content-secondary">{{ source === 'formula' ? t.bct : t.measured }}</dt>
          <dd class="text-right font-semibold tabular-nums text-content-primary" data-ss-bct>{{ result.bct }} N</dd>
          <dt class="text-content-secondary">{{ t.effective }}</dt>
          <dd class="text-right font-semibold tabular-nums text-content-primary" data-ss-effective>{{ result.effective }} N</dd>
          <dt class="text-content-secondary">{{ t.load }}</dt>
          <dd class="text-right font-semibold tabular-nums text-content-primary" data-ss-load>{{ result.load }} N</dd>
        </dl>
        <ul v-if="result" class="flex flex-wrap gap-1.5 text-xs" :aria-label="t.factors" data-ss-factors>
          <li v-for="k in FACTOR_KEYS" :key="k" class="rounded-full px-2 py-0.5 tabular-nums" :class="result.factors[k] < 1 ? 'bg-warning-subtle text-warning-on-subtle' : 'bg-surface-tertiary text-content-secondary'" :data-ss-factor="k">
            {{ t.factorNames[k] }} × {{ result.factors[k] }}
          </li>
        </ul>
        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-ss-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
        <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-ss-record @click="record()">{{ t.record }}</ChptButton>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-ss-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ss-entry="r.id" :data-pass="r.result.pass">
          <ChptIcon :size="20" :color="r.result.pass ? 'success' : 'danger'" class="shrink-0">{{ r.result.pass ? 'check_circle' : 'error' }}</ChptIcon>
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.sku }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }}</span>
          </span>
          <span class="tabular-nums" :class="r.result.pass ? 'text-success-on-subtle' : 'text-danger-on-subtle'">{{ t.compare(r.input.layers, fmtMax(r.result.maxLayers)) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ day(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptStackStrength - 紙箱堆疊強度
 *
 * 由紙箱尺寸、紙板厚度與邊壓強度（McKee 公式）或實測抗壓強度，乘上存放天數、溼度、堆疊方式、懸空等係數，
 * 求最底層紙箱能承受幾層並與預計層數比較；超過時發出 fail。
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
  checkStackInput,
  nextStackId,
  stackStrength,
  type StackFactors,
  type StackInput,
  type StackPattern,
  type StackRecord,
  type StackRejectKind,
} from '../shared/stackStrength'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 評估紀錄（v-model） */
    modelValue?: StackRecord[]
    /** 初始輸入值 */
    initial?: Partial<StackInput> & { sku?: string }
    /** 安全係數（有效強度 ÷ 承重至少要達到的倍數） */
    safety?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    initial: () => ({}),
    safety: 1.5,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: StackRecord[]): void
  /** 記錄一次評估 */
  (e: 'record', record: StackRecord): void
  /** 預計層數超過可堆層數 */
  (e: 'fail', record: StackRecord): void
  /** 欄位不完整 */
  (e: 'reject', kind: StackRejectKind | 'noSku'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.stackStrength)
useKeepFocus()

const list = shallowRef<StackRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const init = props.initial
const sku = ref(init.sku ?? '')
const source = ref<'formula' | 'measured'>(init.measuredBct !== undefined ? 'measured' : 'formula')
const length = ref<number | null>(init.length ?? null)
const width = ref<number | null>(init.width ?? null)
const caliper = ref<number | null>(init.caliper ?? null)
const ect = ref<number | null>(init.ect ?? null)
const measuredBct = ref<number | null>(init.measuredBct ?? null)
const weight = ref<number | null>(init.weight ?? null)
const layers = ref<number | null>(init.layers ?? null)
const days = ref<number | null>(init.days ?? null)
const humidity = ref<number | null>(init.humidity ?? null)
const pattern = ref<StackPattern>(init.pattern ?? 'column')
const overhang = ref<'no' | 'yes'>(init.overhang ? 'yes' : 'no')

const sourceOptions = computed(() => [
  { value: 'formula', label: t.value.formula },
  { value: 'measured', label: t.value.measuredShort },
])
const patternOptions = computed(() => (['column', 'interlock'] as const).map((v) => ({ value: v, label: t.value.patterns[v] })))
const overhangOptions = computed(() => [
  { value: 'no', label: t.value.no },
  { value: 'yes', label: t.value.yes },
])
const FACTOR_KEYS: (keyof StackFactors)[] = ['days', 'humidity', 'pattern', 'overhang']

const n = (v: number | null) => v ?? undefined
const input = computed<Partial<StackInput>>(() => ({
  ...(source.value === 'measured'
    ? { measuredBct: n(measuredBct.value) }
    : { length: n(length.value), width: n(width.value), caliper: n(caliper.value), ect: n(ect.value) }),
  weight: n(weight.value),
  layers: n(layers.value),
  days: n(days.value),
  humidity: n(humidity.value),
  pattern: pattern.value,
  overhang: overhang.value === 'yes',
  safety: props.safety,
}))
const inputError = computed(() => checkStackInput(input.value))
const result = computed(() => (inputError.value ? null : stackStrength(input.value as StackInput)))
const fmtMax = (m: number) => (Number.isFinite(m) ? String(m) : '∞')
const maxText = computed(() => (result.value ? fmtMax(result.value.maxLayers) : ''))

const boxH = 10
const shownLayers = computed(() => {
  const r = result.value
  if (!r) return 0
  return Math.max(1, Math.min(12, Math.max(layers.value ?? 1, Number.isFinite(r.maxLayers) ? r.maxLayers : 1)))
})
const stackH = computed(() => shownLayers.value * boxH + 2)

const pad = (x: number) => String(x).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'inventory_2' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const r = result.value
  if (!r) return { text: t.value.start, tone: 'idle' }
  if (!r.pass) return { text: t.value.tooHigh(layers.value ?? 0, maxText.value), tone: 'bad' }
  return { text: t.value.ok(layers.value ?? 0), tone: 'ok' }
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

/** 記錄評估 */
function record(): StackRecord | null {
  if (props.disabled) return null
  const kind = !sku.value.trim() ? 'noSku' : inputError.value
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const at = Date.now()
  const rec: StackRecord = {
    id: nextStackId(list.value, at),
    at,
    sku: sku.value.trim(),
    input: { ...(input.value as StackInput) },
    result: result.value as NonNullable<typeof result.value>,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  if (rec.result.pass) show(t.value.recorded(rec.sku), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(rec.sku, maxText.value), 'bad')
  }
  return rec
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, result })
</script>
