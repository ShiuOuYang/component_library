<template>
  <div class="flex flex-col gap-3" data-chpt-dim-weight :data-phase="pending ? 'measure' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-dim-summary>{{ t.summary(summary.count, summary.chargeable) }}</span>
      <span v-if="summary.oversize" class="text-sm font-medium text-warning-on-subtle" data-dim-oversize-count>{{ t.oversizeCount(summary.oversize) }}</span>
    </div>

    <div v-if="carriers.length > 1" class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span class="text-sm text-content-secondary">{{ t.carrier }}</span>
      <ChptSegmented :model-value="carrierId" :options="carrierOptions" :disabled="disabled" :aria-label="t.carrier" data-dim-carrier @update:model-value="setCarrier" />
      <span v-if="carrierObj" class="text-xs text-content-secondary" data-dim-divisor>{{ t.divisor(carrierObj.divisor) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-dim-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-dim-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : tone === 'success' ? 'check_circle' : pending ? 'straighten' : 'package_2' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <form v-if="pending && !disabled" class="flex flex-col gap-3" @submit.prevent="record()">
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ChptInputNumber v-model="size.length" :min="0" :step="0.5" unit="cm" :controls="false" :label="t.length" size="sm" full-width data-dim-length />
          <ChptInputNumber v-model="size.width" :min="0" :step="0.5" unit="cm" :controls="false" :label="t.width" size="sm" full-width data-dim-width />
          <ChptInputNumber v-model="size.height" :min="0" :step="0.5" unit="cm" :controls="false" :label="t.height" size="sm" full-width data-dim-height />
          <ChptInputNumber v-model="weightInput" :min="0" :step="0.1" unit="kg" :controls="false" :label="t.weight" size="sm" full-width data-dim-weight />
        </div>
        <div v-if="measured || hasReading" class="flex flex-wrap gap-2">
          <ChptButton v-if="measured" size="sm" is-outline color="secondary" icon="straighten" data-dim-use-measured @click="useMeasured()">{{ t.useMeasured(`${measured.length}×${measured.width}×${measured.height} cm`) }}</ChptButton>
          <ChptButton v-if="hasReading" size="sm" is-outline color="secondary" icon="scale" data-dim-use-reading @click="weightInput = reading ?? null">{{ t.useReading(reading ?? 0) }}</ChptButton>
        </div>
        <div v-if="preview" class="flex flex-col gap-1 text-sm" data-dim-preview :data-by-volume="preview.byVolume || undefined">
          <span class="text-content-primary">
            {{ t.volumetric }} <strong class="tabular-nums" data-dim-preview-volumetric>{{ preview.volumetric }} kg</strong>
            · {{ t.chargeable }} <strong class="tabular-nums" data-dim-preview-chargeable>{{ preview.chargeable }} kg</strong>
            <span class="text-content-secondary">（{{ preview.byVolume ? t.byVolume : t.byWeight }}）</span>
          </span>
          <span v-if="preview.flags.length" class="font-medium text-warning-on-subtle" data-dim-preview-flags>{{ flagText(preview.flags) }}</span>
        </div>
        <div class="flex flex-wrap gap-2">
          <ChptButton type="submit" size="sm" color="primary" icon="check" :disabled="!preview" data-dim-record>{{ t.record }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-dim-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </form>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-dim-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <ul v-if="recent.length" class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.list" data-dim-list>
      <li v-for="p in recent" :key="p.id" class="flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-dim-package="p.id" :data-oversize="p.flags?.length ? 'true' : undefined">
        <ChptIcon :size="20" :color="p.flags?.length ? 'warning' : 'success'" class="mt-0.5 shrink-0">{{ p.flags?.length ? 'warning' : 'package_2' }}</ChptIcon>
        <span class="min-w-[10rem] flex-1">
          <span class="block break-words font-medium text-content-primary">{{ p.id }}</span>
          <span class="block break-words text-xs text-content-secondary">{{ sizeText(p) }} · {{ p.weight }} kg · {{ carrierName(p.carrier) }} · {{ clock(p.at) }}</span>
          <span v-if="p.flags?.length" class="block break-words text-xs font-medium text-warning-on-subtle" :data-dim-flags-of="p.id">{{ flagText(p.flags) }}</span>
        </span>
        <span class="ml-auto text-right text-sm tabular-nums" :data-dim-chargeable-of="p.id">
          <span class="block font-medium text-content-primary">{{ p.chargeable }} kg</span>
          <span class="block text-xs text-content-secondary">{{ t.volumetric }} {{ p.volumetric }} kg</span>
        </span>
      </li>
    </ul>

    <div v-if="list.length && !disabled" class="flex flex-wrap gap-2">
      <ChptButton is-outline color="secondary" icon="undo" data-dim-undo @click="undo()">{{ t.undo }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptDimWeight - 材積重量測
 *
 * 掃箱號後輸入（或帶入量測器、磅秤的）長寬高與實重，依承運商除數算出材積重與計費重；
 * 超過最長邊、周長或重量上限時標示超規並送出 oversize。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkDimEntry,
  dimSummary,
  dimWeight,
  type DimCarrier,
  type DimFlag,
  type DimPackage,
  type DimRejectKind,
  type DimSize,
} from '../shared/dimWeight'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 量過的箱子（v-model） */
    modelValue: DimPackage[]
    /** 承運商 */
    carriers: DimCarrier[]
    /** 目前的承運商（v-model:carrier），沒給時用第一個 */
    carrier?: string
    /** 磅秤讀數（kg） */
    reading?: number | null
    /** 量測器讀數（cm） */
    measured?: DimSize | null
    /** 量測人 */
    operator?: string
    /** 清單顯示最近幾筆 */
    recentCount?: number
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    carrier: '',
    reading: null,
    measured: null,
    operator: '',
    recentCount: 10,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', packages: DimPackage[]): void
  (e: 'update:carrier', carrier: string): void
  /** 記錄一箱 */
  (e: 'measure', pkg: DimPackage): void
  /** 超規 */
  (e: 'oversize', pkg: DimPackage, flags: DimFlag[]): void
  /** 撤銷最後一箱 */
  (e: 'undo', pkg: DimPackage): void
  /** 被擋下 */
  (e: 'reject', kind: DimRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.dimWeight)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<DimPackage[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: DimPackage[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const localCarrier = ref(props.carrier)
watch(
  () => props.carrier,
  (v) => (localCarrier.value = v),
)
const carrierObj = computed(() => props.carriers.find((c) => c.id === localCarrier.value) ?? props.carriers[0] ?? null)
const carrierId = computed(() => carrierObj.value?.id ?? '')
const carrierOptions = computed(() => props.carriers.map((c) => ({ label: c.name, value: c.id })))
const carrierName = (id: string) => props.carriers.find((c) => c.id === id)?.name ?? id
function setCarrier(id: string | number): void {
  if (props.disabled || typeof id !== 'string') return
  localCarrier.value = id
  emit('update:carrier', id)
}

const summary = computed(() => dimSummary(list.value))
const recent = computed(() => [...list.value].slice(-props.recentCount).reverse())
const hasReading = computed(() => typeof props.reading === 'number' && props.reading > 0)

const pending = ref<string | null>(null)
const size = reactive<Record<keyof DimSize, number | null>>({ length: null, width: null, height: null })
const weightInput = ref<number | null>(null)
const preview = computed(() => {
  const c = carrierObj.value
  if (!pending.value || !c || checkDimEntry([], pending.value, size, weightInput.value, c)) return null
  return dimWeight(c, size as DimSize, weightInput.value as number)
})

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const sizeText = (s: DimSize) => `${s.length} × ${s.width} × ${s.height} cm`
const flagText = (flags: readonly DimFlag[]) => flags.map((f) => t.value.flags[f]).join('、')

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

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
const prompt = computed(() => (pending.value ? t.value.enter(pending.value) : t.value.scan))

function reject(kind: DimRejectKind, code: string): null {
  beep.play('ng')
  const text =
    kind === 'noId' ? t.value.noId
    : kind === 'duplicate' ? t.value.duplicate(code)
    : kind === 'noCarrier' ? t.value.noCarrier
    : kind === 'noDims' ? t.value.noDims
    : t.value.noWeight
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

function reset(): void {
  pending.value = null
  size.length = null
  size.width = null
  size.height = null
  weightInput.value = null
}

/** 掃箱號開始量測 */
function scan(raw: string): string | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const kind = checkDimEntry(list.value, code, { length: 1, width: 1, height: 1 }, 1, carrierObj.value)
  if (kind) return reject(kind, code)
  reset()
  pending.value = code
  flash.value = null
  beep.play('ok')
  speak(t.value.enter(code))
  return code
}

/** 帶入量測器讀數 */
function useMeasured(): void {
  if (!props.measured) return
  size.length = props.measured.length
  size.width = props.measured.width
  size.height = props.measured.height
}

/** 記錄目前這一箱；可由程式帶入尺寸與重量 */
function record(dims?: DimSize, weight?: number): DimPackage | null {
  const code = pending.value
  if (!code || props.disabled) return null
  if (dims) Object.assign(size, dims)
  if (weight !== undefined) weightInput.value = weight
  const c = carrierObj.value
  const kind = checkDimEntry(list.value, code, size, weightInput.value, c)
  if (kind || !c) return reject(kind ?? 'noCarrier', code)
  const s = size as DimSize
  const w = weightInput.value as number
  const result = dimWeight(c, s, w)
  const pkg: DimPackage = {
    id: code,
    at: Date.now(),
    carrier: c.id,
    length: s.length,
    width: s.width,
    height: s.height,
    weight: w,
    volumetric: result.volumetric,
    chargeable: result.chargeable,
    ...(result.flags.length ? { flags: result.flags } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, pkg])
  reset()
  emit('measure', pkg)
  if (result.flags.length) {
    beep.play('ng')
    show(t.value.recordedOversize(code, flagText(result.flags)), 'warning')
    emit('oversize', pkg, result.flags)
  } else {
    beep.play('ok')
    show(t.value.recorded(code, result.chargeable), 'success')
  }
  return pkg
}

/** 取消目前這一箱 */
function cancel(): void {
  reset()
  flash.value = null
}

/** 撤銷最後一箱 */
function undo(): DimPackage | null {
  if (props.disabled) return null
  const last = list.value[list.value.length - 1]
  if (!last) return null
  commit(list.value.slice(0, -1))
  emit('undo', last)
  show(t.value.undone(last.id), 'success')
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

defineExpose({ scan, record, cancel, undo, useMeasured, summary })
</script>
