<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="label || t.region" :data-phase="phase" data-chpt-counting-scale>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span v-if="label" class="text-base font-semibold text-content-primary">{{ label }}</span>
      <span class="inline-flex items-center gap-1.5 text-sm text-content-secondary" data-counting-phase>
        <span
          class="size-2 rounded-full"
          :class="phase === 'stable' ? 'bg-success-solid' : phase === 'moving' ? 'bg-warning-solid motion-safe:animate-pulse' : 'bg-stroke-default'"
          aria-hidden="true"
        ></span>
        {{ phase === 'stable' ? t.stable : phase === 'moving' ? t.unstable : t.noReading }}
      </span>
    </div>

    <!-- 數量 -->
    <div class="flex flex-col items-center gap-1 rounded-lg border border-stroke-light bg-surface-secondary p-3">
      <ChptSevenSegment
        :value="count === null ? '----' : count.count"
        :digits="digits"
        :decimals="0"
        :size="size === 'lg' ? 96 : 64"
        :tone="countTone"
        :unit="pieceUnit"
        :label="t.count"
        class="min-w-0 max-w-full"
        data-counting-value
      />
      <div class="flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-content-secondary">
        <span>{{ t.net }} <strong class="tabular-nums text-content-primary" data-counting-net>{{ net === null ? '\u2014' : fmtW(net) }}</strong> {{ unit }}</span>
        <span>{{ t.unitWeight }} <strong class="tabular-nums text-content-primary" data-counting-unit-weight>{{ pieceWeight ? fmtUw(pieceWeight) : '\u2014' }}</strong> {{ pieceWeight ? unit : '' }}</span>
        <span>{{ t.tare }} <span class="tabular-nums" data-counting-tare-value>{{ tareValue ? fmtW(tareValue) : '\u2014' }}</span> {{ tareValue ? unit : '' }}</span>
      </div>
    </div>

    <!-- 目標 -->
    <div v-if="target" class="flex flex-col gap-1" data-counting-target>
      <div class="flex items-baseline justify-between text-sm">
        <span class="text-content-secondary">{{ t.target(target, pieceUnit) }}</span>
        <span class="font-medium" :class="targetClass" data-counting-target-status>{{ targetText }}</span>
      </div>
      <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
        <div class="h-full rounded-full transition-[width]" :class="targetBar" :style="{ width: `${targetPct}%` }" />
      </div>
    </div>

    <!-- 提示 -->
    <p v-if="!pieceWeight" class="text-sm text-content-secondary" data-counting-hint>{{ t.sampleHint(sampleCount, pieceUnit) }}</p>
    <p v-if="warning" class="flex items-start gap-1.5 rounded-md bg-warning-subtle px-2.5 py-1.5 text-sm text-warning-on-subtle" data-counting-warning>
      <ChptIcon :size="16" color="current" class="mt-0.5 shrink-0">warning</ChptIcon>{{ warning }}
    </p>

    <!-- 操作 -->
    <div v-if="!disabled" class="flex flex-wrap items-end gap-2">
      <ChptSegmented v-model="sampleCount" :options="sampleOptions" size="sm" :aria-label="t.sampleSize" data-counting-sample-size />
      <ChptButton size="sm" :is-outline="Boolean(pieceWeight)" icon="scale" :disabled="!canSample" data-counting-sample @click="takeSample()">
        {{ pieceWeight ? t.resample(sampleCount) : t.sample(sampleCount) }}
      </ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="exposure_neg_1" :disabled="gross === null" data-counting-tare @click="tareNow">{{ t.tareAction }}</ChptButton>
      <ChptButton v-if="pieceWeight" size="sm" is-outline color="secondary" icon="restart_alt" data-counting-clear @click="clearUnitWeight">{{ t.clear }}</ChptButton>
      <ChptButton v-if="confirmable" size="sm" icon="check" :disabled="!canConfirm" data-counting-confirm @click="confirm()">{{ t.confirm }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSevenSegment from './ChptSevenSegment.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import { isStableSeries, netWeight, pushWeightSample, roundWeight, type WeightSample } from '../shared/weigh'
import { countPieces, enhanceUnitWeight, sampleQuality, unitWeightFromSample } from '../shared/countingScale'
import type { ScaleReading } from '../shared/useSerialPort'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptCountingScale（CHPT 主題） - 點數秤
 *
 * 螺絲、墊片、小零件用重量算數量：
 * - 先放 `sample-size` 個樣品按「取樣」得到單重（v-model:unit-weight，可存起來下次直接用）
 * - 之後數量 = 淨重 ÷ 單重，大字顯示；有 `target` 時顯示還差幾個 / 多幾個，剛好時提示並送出 `reach`
 * - 單重修正：數量還不多時自動用更多個數重算單重，越點越準（`enhance`）
 * - 樣品太輕（相對秤的刻度）、讀值落在兩個整數中間（可能混料、單重不準）時警示
 * - 扣重（容器）、確認數量（`confirm` 事件帶數量、淨重、單重）
 */

export interface CountingRecord {
  count: number
  net: number
  unitWeight: number
  at: number
}

interface ChptCountingScaleProps {
  /** 秤的讀值（parseScaleReading 的結果或數字） */
  reading?: ScaleReading | number | null
  /** 單重（v-model:unit-weight） */
  unitWeight?: number | null
  /** 扣重（v-model:tare） */
  tare?: number
  /** 樣品數（v-model:sample-size） */
  sampleSize?: number
  /** 樣品數選項 */
  sampleSizes?: number[]
  /** 重量單位；預設用讀值的 */
  unit?: string
  /** 數量單位（顯示用） */
  pieceUnit?: string
  /** 重量小數位數 */
  decimals?: number
  /** 秤的最小刻度；預設 10^-decimals（判斷樣品是否太輕） */
  resolution?: number | null
  /** 目標數量 */
  target?: number | null
  /** 單重修正 */
  enhance?: boolean
  /** 讀值離整數超過多少時警示（0–0.5） */
  offsetWarn?: number
  /** 穩定判斷：多久沒變（毫秒） */
  stableMs?: number
  /** 穩定判斷：容許變動；預設 2 個刻度 */
  stableDelta?: number | null
  /** 顯示確認按鈕 */
  confirmable?: boolean
  /** 數字位數 */
  digits?: number
  /** 標題 */
  label?: string
  size?: 'md' | 'lg'
  /** 提示音 */
  sound?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptCountingScaleProps>(), {
  reading: null,
  unitWeight: null,
  tare: 0,
  sampleSize: 10,
  sampleSizes: () => [5, 10, 20, 50],
  unit: '',
  pieceUnit: 'pcs',
  decimals: 3,
  resolution: null,
  target: null,
  enhance: true,
  offsetWarn: 0.3,
  stableMs: 800,
  stableDelta: null,
  confirmable: true,
  digits: 6,
  label: '',
  size: 'md',
  sound: true,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:unitWeight', value: number | null): void
  (e: 'update:tare', value: number): void
  (e: 'update:sampleSize', value: number): void
  /** 取樣完成（單重、樣品數） */
  (e: 'sample', unitWeight: number, pieces: number): void
  /** 剛好達到目標數量（穩定時） */
  (e: 'reach', count: number): void
  /** 按下確認 */
  (e: 'confirm', record: CountingRecord): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const sampleCount = useOwnValue<number>(() => props.sampleSize, (v) => emit('update:sampleSize', v), 'sampleSize')
/** 目前的值；沒綁 v-model 時自己記著 */
const tareNo = useOwnValue<number>(() => props.tare, (v) => emit('update:tare', v), 'tare')
/** 目前的值；沒綁 v-model 時自己記著 */
const savedWeight = useOwnValue<number | null>(() => props.unitWeight, (v) => emit('update:unitWeight', v), 'unitWeight')

const i18n = useLocale()
const t = computed(() => i18n.value.countingScale)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// ---- 讀值與穩定
const parsed = computed<ScaleReading | null>(() => {
  const r = props.reading
  if (r === null || r === undefined) return null
  if (typeof r === 'number') return Number.isFinite(r) ? { value: r, unit: '', stable: null, kind: null, raw: String(r) } : null
  return r
})
const unit = computed(() => props.unit || parsed.value?.unit || '')
const gross = computed(() => (parsed.value ? roundWeight(parsed.value.value, props.decimals) : null))
const tareValue = computed(() => tareNo.value || 0)
const net = computed(() => (gross.value === null ? null : netWeight(gross.value, tareValue.value, props.decimals)))

const samples = ref<WeightSample[]>([])
const now = ref(Date.now())
watch(
  () => props.reading,
  () => {
    now.value = Date.now()
    if (gross.value === null) samples.value = []
    else samples.value = pushWeightSample(samples.value, { at: now.value, value: gross.value })
  },
  { immediate: true },
)
let ticker: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  ticker = setInterval(() => (now.value = Date.now()), 200)
})
onBeforeUnmount(() => {
  if (ticker) clearInterval(ticker)
})
const resolution = computed(() => props.resolution ?? 10 ** -props.decimals)
const stable = computed(() => {
  if (!parsed.value) return false
  if (parsed.value.stable !== null) return parsed.value.stable
  return isStableSeries(samples.value, { windowMs: props.stableMs, delta: props.stableDelta ?? 2 * resolution.value, now: now.value })
})
const phase = computed<'stable' | 'moving' | 'none'>(() => (!parsed.value ? 'none' : stable.value ? 'stable' : 'moving'))

// ---- 數量
const pieceWeight = computed(() => (savedWeight.value && savedWeight.value > 0 ? savedWeight.value : null))
const count = computed(() => (net.value === null ? null : countPieces(net.value, pieceWeight.value)))
/** 單重是用幾個算出來的（取樣後為樣品數，修正後變大） */
const basis = ref(0)
const sampleNet = ref<number | null>(null)

const sampleOptions = computed(() => props.sampleSizes.map((n) => ({ label: String(n), value: n })))

const canSample = computed(() => stable.value && net.value !== null && net.value > 0 && !props.disabled)
const canConfirm = computed(() => stable.value && count.value !== null && count.value.count > 0)

const fmtW = (n: number): string => n.toFixed(Math.max(0, props.decimals))
const fmtUw = (n: number): string => {
  const digits = Math.max(props.decimals, Math.min(8, props.decimals + 3))
  return Number(n.toFixed(digits)).toString()
}

function takeSample(pieces: number = sampleCount.value): boolean {
  if (!canSample.value || !(pieces > 0)) {
    beep.play('ng')
    speak(t.value.cannotSample, { politeness: 'assertive' })
    return false
  }
  const uw = unitWeightFromSample(net.value as number, pieces)
  if (!uw) return false
  basis.value = pieces
  sampleNet.value = net.value
  savedWeight.value = uw
  emit('sample', uw, pieces)
  beep.play('ok')
  speak(t.value.sampled(fmtUw(uw), unit.value))
  return true
}

function tareNow(): void {
  if (gross.value === null || props.disabled) return
  tareNo.value = gross.value
  speak(t.value.tared)
}

function clearUnitWeight(): void {
  basis.value = 0
  sampleNet.value = null
  savedWeight.value = null
}

function confirm(): CountingRecord | null {
  if (!canConfirm.value || !count.value || !pieceWeight.value || net.value === null) return null
  const record: CountingRecord = { count: count.value.count, net: net.value, unitWeight: pieceWeight.value, at: Date.now() }
  emit('confirm', record)
  beep.play('done')
  speak(t.value.confirmed(record.count, props.pieceUnit))
  return record
}

// 單重修正（穩定時）
watch([stable, net], () => {
  if (!props.enhance || !stable.value || net.value === null || !pieceWeight.value || basis.value <= 0) return
  const c = count.value
  if (c && c.offset > props.offsetWarn) return
  const next = enhanceUnitWeight(net.value, pieceWeight.value, basis.value, { maxOffset: Math.min(0.2, props.offsetWarn) })
  if (!next) return
  basis.value = next.basis
  savedWeight.value = next.unitWeight
})
// 外部改了單重（例如載入存好的）：不知道用幾個算的，不做修正
watch(
  () => savedWeight.value,
  (v) => {
    if (!v) basis.value = 0
  },
)

// ---- 目標
const targetPct = computed(() => (props.target && count.value ? Math.min(100, (count.value.count / props.target) * 100) : 0))
const targetDiff = computed(() => (props.target && count.value ? count.value.count - props.target : null))
const targetText = computed(() => {
  const d = targetDiff.value
  if (d === null) return ''
  if (d === 0) return t.value.reached
  return d < 0 ? t.value.short(-d, props.pieceUnit) : t.value.over(d, props.pieceUnit)
})
const targetClass = computed(() => (targetDiff.value === 0 ? 'text-success' : (targetDiff.value ?? 0) > 0 ? 'text-danger' : 'text-content-secondary'))
const targetBar = computed(() => (targetDiff.value === 0 ? 'bg-success-solid' : (targetDiff.value ?? 0) > 0 ? 'bg-danger-solid' : 'bg-primary'))
const countTone = computed(() => {
  if (!props.target || targetDiff.value === null) return 'neutral'
  return targetDiff.value === 0 ? 'success' : targetDiff.value > 0 ? 'danger' : 'neutral'
})

let reached = false
watch([stable, () => count.value?.count, () => props.target], () => {
  const hit = Boolean(props.target) && stable.value && count.value?.count === props.target
  if (hit && !reached) {
    beep.play('done')
    speak(t.value.reachedAnnounce(props.target as number, props.pieceUnit))
    emit('reach', props.target as number)
  }
  if (stable.value) reached = hit
})

// ---- 警示
const warning = computed(() => {
  if (sampleNet.value !== null && sampleQuality(sampleNet.value, resolution.value) === 'poor') return t.value.lightSample
  if (stable.value && count.value && count.value.count > 0 && count.value.offset > props.offsetWarn) return t.value.offInteger
  return ''
})

defineExpose({ takeSample, tareNow, clearUnitWeight, confirm, count, stable })
</script>
