<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-batch-weighing :data-step="step">
    <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm text-content-secondary">
      <span data-batch-progress>{{ t.progress(progress.done, ingredients.length) }}</span>
      <span class="font-mono tabular-nums" data-batch-total>{{ t.total(fmt(progress.weighedTotal), fmt(progress.targetTotal), unit) }}</span>
    </div>
    <div class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
      <div class="h-full rounded-full bg-success-solid transition-[width] duration-300" :style="{ width: `${ingredients.length ? (progress.done / ingredients.length) * 100 : 0}%` }" />
    </div>

    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="panelClass" role="status" data-batch-panel>
      <template v-if="progress.complete">
        <div class="flex items-center gap-2 text-xl font-bold text-success">
          <ChptIcon :size="32" color="success">check_circle</ChptIcon>
          {{ t.complete }}
        </div>
        <div v-if="!disabled">
          <ChptButton icon="restart_alt" data-batch-reset @click="reset">{{ t.next }}</ChptButton>
        </div>
      </template>
      <template v-else-if="current">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="text-sm text-content-secondary">{{ t.step(progress.index + 1, ingredients.length) }}</span>
          <span class="text-2xl font-bold text-content-primary" data-batch-name>{{ current.name }}</span>
          <span v-if="current.code" class="font-mono text-sm text-content-secondary">{{ current.code }}</span>
        </div>
        <div class="text-sm text-content-secondary" data-batch-spec>{{ t.spec(fmt(current.target), fmt(limits.min), fmt(limits.max), unit) }}</div>

        <div v-if="step === 'scan'" class="flex items-center gap-2 text-lg font-medium text-content-primary" data-batch-scan-prompt>
          <ChptIcon :size="28" color="accent">qr_code_scanner</ChptIcon>
          {{ t.scanMaterial(current.name) }}
        </div>
        <template v-else>
          <div v-if="lot" class="flex items-center gap-1 text-sm text-success" data-batch-lot>
            <ChptIcon :size="16" color="success">verified</ChptIcon>
            <span class="font-mono">{{ lot }}</span>
          </div>
          <div class="flex flex-wrap items-baseline gap-x-2">
            <span class="font-mono text-5xl font-bold tabular-nums" :class="weightClass" data-batch-weight>{{ net === null ? '--' : fmt(net) }}</span>
            <span class="text-lg text-content-secondary">{{ unit }}</span>
            <span class="ml-auto text-sm font-medium" :class="weightClass" data-batch-status>{{ statusText }}</span>
          </div>
          <div class="relative h-3 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true" data-batch-bar>
            <div class="absolute inset-y-0 bg-success/25" :style="{ left: `${pct(limits.min)}%`, width: `${Math.max(0.5, pct(limits.max) - pct(limits.min))}%` }" />
            <div class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200" :class="barClass" :style="{ width: `${pct(net ?? 0)}%` }" />
          </div>
          <div v-if="!stableNow && net !== null && status !== 'empty'" class="text-xs text-content-tertiary">{{ t.unstable }}</div>
          <div v-if="!disabled" class="flex flex-wrap gap-2">
            <ChptButton icon="check" :disabled="!canCapture" data-batch-capture @click="capture()">{{ t.capture }}</ChptButton>
            <ChptButton v-if="requireLot" is-outline color="secondary" icon="qr_code_scanner" data-batch-rescan @click="rescan">{{ t.rescan }}</ChptButton>
          </div>
        </template>
      </template>
      <div v-else class="text-content-tertiary">{{ t.empty }}</div>
    </div>

    <p v-if="flash" class="rounded-md bg-danger-subtle px-3 py-2 text-sm font-medium text-danger-on-subtle" role="alert" data-batch-message>{{ flash }}</p>

    <form v-if="manual && requireLot && step === 'scan' && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-batch-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <ol class="divide-y divide-stroke-light rounded-lg border border-stroke-light bg-surface-primary text-sm" :aria-label="t.list" data-batch-list>
      <li
        v-for="(ing, i) in ingredients"
        :key="ing.id"
        class="flex items-center gap-2 px-3 py-1.5"
        :class="current && current.id === ing.id ? 'bg-accent-subtle' : ''"
        :data-batch-row="ing.id"
      >
        <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold" :class="lineOf(ing.id) ? 'border-success bg-success text-content-on-solid' : 'border-stroke-default text-content-secondary'">{{ i + 1 }}</span>
        <div class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          <span class="mr-auto truncate text-content-primary">{{ ing.name }}</span>
          <span class="whitespace-nowrap font-mono tabular-nums text-content-secondary">
            <template v-if="lineOf(ing.id)">{{ fmt(lineOf(ing.id)!.net) }} / </template>{{ fmt(ing.target) }} {{ unit }}
          </span>
        </div>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptBatchWeighing - 配料秤重
 *
 * 配方的原料依序：掃原料條碼確認拿對料 → 電子秤讀值到目標 ± 容差而且穩定 → 確認記錄，換下一種。
 * 累加模式所有原料倒在同一個容器，自動扣掉前面已秤的重量。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { ScaleReading } from '../shared/useSerialPort'
import { isStableSeries, pushWeightSample, roundWeight, type WeightSample } from '../shared/weigh'
import {
  batchProgress,
  batchWeightStatus,
  currentNet,
  ingredientLimits,
  matchesMaterial,
  type BatchIngredient,
  type BatchLine,
  type BatchMode,
} from '../shared/batchWeighing'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 這一批已秤的原料（v-model）；換下一批時清空 */
    modelValue: BatchLine[]
    /** 配方原料（依順序） */
    ingredients: BatchIngredient[]
    /** 電子秤讀值：parseScaleReading 的結果或數字；null 為沒有讀值 */
    reading?: ScaleReading | number | null
    /** cumulative 累加（同一容器）、tare 每種各自扣重 */
    mode?: BatchMode
    /** 秤之前要先掃原料條碼 */
    requireLot?: boolean
    /** 料號比對；預設條碼以原料的 code 開頭 */
    matchMaterial?: (code: string, ingredient: BatchIngredient) => boolean
    unit?: string
    decimals?: number
    /** 沒有秤的穩定旗標時：要穩定多久（毫秒） */
    stableMs?: number
    /** 沒有秤的穩定旗標時：容許的變動 */
    stableDelta?: number
    /** 監聽掃描槍 */
    listen?: boolean
    /** 顯示手動輸入條碼 */
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    reading: null,
    mode: 'cumulative',
    requireLot: true,
    matchMaterial: undefined,
    unit: 'g',
    decimals: 1,
    stableMs: 800,
    stableDelta: 0,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', lines: BatchLine[]): void
  /** 掃到正確的原料 */
  (e: 'scan', code: string, ingredient: BatchIngredient): void
  /** 掃到的不是目前這一種原料 */
  (e: 'wrong-material', code: string, expected: BatchIngredient): void
  /** 記錄一種原料 */
  (e: 'capture', line: BatchLine, ingredient: BatchIngredient): void
  /** 全部原料秤完 */
  (e: 'complete', lines: BatchLine[]): void
  /** 清空（換下一批） */
  (e: 'reset'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.batchWeighing)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 同一個 tick 內連續記錄時 props 還沒更新，所以自己保留最新的清單
const list = shallowRef<BatchLine[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const progress = computed(() => batchProgress(props.ingredients, list.value))
const current = computed(() => progress.value.current)
const limits = computed(() => (current.value ? ingredientLimits(current.value) : { min: 0, max: 0 }))
const lot = ref<string | null>(null)
const step = computed(() => (progress.value.complete ? 'done' : props.requireLot && !lot.value ? 'scan' : 'weigh'))
// 換原料時要重新掃
watch(
  () => current.value?.id,
  () => (lot.value = null),
)

// ---- 讀值與穩定
const gross = computed<number | null>(() => {
  const r = props.reading
  if (r === null || r === undefined) return null
  const v = typeof r === 'number' ? r : r.value
  return Number.isFinite(v) ? v : null
})
const net = computed(() => (gross.value === null ? null : roundWeight(currentNet(gross.value, list.value, props.mode), props.decimals)))
const status = computed(() => (current.value ? batchWeightStatus(net.value, current.value) : 'empty'))
const samples = shallowRef<WeightSample[]>([])
const now = ref(Date.now())
watch(gross, (v) => {
  now.value = Date.now()
  if (v !== null) samples.value = pushWeightSample(samples.value, { at: now.value, value: v })
  else samples.value = []
})
const scaleStable = computed(() => (props.reading && typeof props.reading === 'object' ? props.reading.stable : null))
// 沒有新讀值時也要能判斷「穩定」：定時更新 now 重算
const ticker = setInterval(() => (now.value = Date.now()), 250)
onBeforeUnmount(() => clearInterval(ticker))
const stableNow = computed(() => scaleStable.value ?? isStableSeries(samples.value, { windowMs: props.stableMs, delta: props.stableDelta, now: now.value }))
const canCapture = computed(() => step.value === 'weigh' && status.value === 'ok' && stableNow.value && !props.disabled)

// ---- 顯示
const pad = (v: number) => (Number.isFinite(v) ? v : 0)
function fmt(v: number): string {
  return pad(v).toFixed(props.decimals)
}
function pct(v: number): number {
  const scale = Math.max(limits.value.max * 1.25, 1e-9)
  return Math.max(0, Math.min(100, (v / scale) * 100))
}
const statusText = computed(() => {
  if (status.value === 'empty') return t.value.statusEmpty
  if (status.value === 'under') return t.value.statusUnder(fmt(limits.value.min - (net.value ?? 0)), props.unit)
  if (status.value === 'over') return t.value.statusOver(fmt((net.value ?? 0) - limits.value.max), props.unit)
  return t.value.statusOk
})
const weightClass = computed(() => (status.value === 'ok' ? 'text-success' : status.value === 'over' ? 'text-danger' : status.value === 'under' ? 'text-warning' : 'text-content-tertiary'))
const barClass = computed(() => (status.value === 'ok' ? 'bg-success-solid' : status.value === 'over' ? 'bg-danger' : 'bg-warning'))
const panelClass = computed(() => {
  if (progress.value.complete) return 'border-success bg-success-subtle'
  if (step.value === 'weigh' && status.value === 'over') return 'border-danger bg-surface-primary'
  if (step.value === 'weigh' && status.value === 'ok') return 'border-success bg-surface-primary'
  return 'border-stroke-focus bg-surface-primary'
})
function lineOf(id: string): BatchLine | undefined {
  return list.value.find((l) => l.ingredientId === id)
}

// ---- 操作
const flash = ref('')
let flashTimer: ReturnType<typeof setTimeout> | null = null
function showError(text: string): void {
  flash.value = text
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = ''), 4000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

function scan(raw: string): boolean {
  const code = raw.trim()
  const ing = current.value
  if (!code || !ing || props.disabled || !props.requireLot) return false
  const ok = props.matchMaterial ? props.matchMaterial(code, ing) : matchesMaterial(code, ing)
  if (!ok) {
    beep.play('ng')
    const msg = t.value.wrongMaterial(code, ing.name)
    showError(msg)
    speak(msg, { politeness: 'assertive' })
    emit('wrong-material', code, ing)
    return false
  }
  flash.value = ''
  lot.value = code
  beep.play('ok')
  speak(t.value.materialOk(ing.name, fmt(ing.target), props.unit))
  emit('scan', code, ing)
  return true
}
function rescan(): void {
  lot.value = null
}

/** 記錄目前這一種原料；force 為 true 時不檢查穩定（例如手動確認） */
function capture(force = false): BatchLine | null {
  const ing = current.value
  if (!ing || props.disabled || step.value !== 'weigh' || net.value === null) return null
  if (status.value !== 'ok' || (!force && !stableNow.value)) return null
  const line: BatchLine = { ingredientId: ing.id, net: net.value, at: Date.now(), ...(lot.value ? { lot: lot.value } : {}) }
  const next = [...list.value, line]
  list.value = next
  lot.value = null
  emit('update:modelValue', next)
  emit('capture', line, ing)
  const after = batchProgress(props.ingredients, next)
  if (after.complete) {
    beep.play('done')
    speak(t.value.complete)
    emit('complete', next)
  } else {
    beep.play('ok')
    speak(t.value.captured(ing.name, fmt(line.net), props.unit, after.current?.name ?? ''))
  }
  return line
}

function reset(): void {
  list.value = []
  lot.value = null
  flash.value = ''
  emit('update:modelValue', [])
  emit('reset')
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && props.requireLot && !props.disabled,
})

defineExpose({ scan, capture, reset, progress, net, status, stable: stableNow })
</script>
