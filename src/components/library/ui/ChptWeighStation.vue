<template>
  <section
    class="chpt-weigh-station flex min-w-0 flex-col gap-3 rounded-xl border border-stroke-light bg-surface-primary p-4"
    :aria-label="props.label || t.region"
    :data-weigh-state="phase"
    :data-weigh-verdict="verdict"
    data-chpt-weigh-station
  >
    <header class="flex min-w-0 flex-wrap items-center justify-between gap-2">
      <p v-if="props.label" class="min-w-0 break-words font-semibold text-content-primary">{{ props.label }}</p>
      <div class="ml-auto flex flex-wrap items-center gap-1.5">
        <span v-if="tareValue" class="rounded-full border border-info-subtle-border bg-info-subtle px-2 py-0.5 text-xs font-semibold text-info-on-subtle" data-weigh-net-badge>
          {{ t.net }}
        </span>
        <span class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium" :class="STABLE_CHIP[phase]" data-weigh-stable>
          <span class="size-2 rounded-full" :class="phase === 'stable' ? 'bg-success-solid' : phase === 'moving' ? 'bg-warning-solid motion-safe:animate-pulse' : 'bg-stroke-default'" aria-hidden="true"></span>
          {{ phase === 'stable' ? t.stable : phase === 'moving' ? t.unstable : t.noReading }}
        </span>
      </div>
    </header>

    <!-- 重量 -->
    <div class="flex min-w-0 flex-wrap items-end justify-between gap-3">
      <ChptSevenSegment
        :value="net === null ? '----' : net"
        :digits="props.digits"
        :decimals="props.decimals"
        :size="props.size === 'lg' ? 96 : 64"
        :tone="verdict === 'low' || verdict === 'high' ? 'danger' : verdict === 'ok' ? 'success' : 'neutral'"
        :unit="unit"
        :label="tareValue ? t.net : t.region"
        class="min-w-0 max-w-full"
        data-weigh-value
      />
      <div class="flex min-w-0 flex-col items-end gap-1 text-sm">
        <!-- 一件接一件地秤：判定、扣重那兩行沒內容時位置也留著，下面的按鈕才不會每秤一次就跳一次 -->
        <span v-if="hasSpec" class="flex min-h-[2.125rem] items-center">
          <span
            v-if="verdict !== 'none'"
            class="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-base font-bold"
            :class="VERDICT_CHIP[verdict]"
            data-weigh-verdict-chip
          >
            <ChptIcon :size="20" :fill="1" color="current" aria-hidden="true">{{ VERDICT_ICON[verdict] }}</ChptIcon>{{ t.verdict[verdict] }}
          </span>
        </span>
        <span v-if="hasSpec" class="text-content-secondary" data-weigh-spec>{{ t.spec(specLabel) }}</span>
        <span class="min-h-5 tabular-nums text-content-tertiary" :class="{ 'sm:hidden': !tareValue }"><span v-if="tareValue" data-weigh-tare>{{ t.tareValue(fmt(tareValue), unit) }}</span></span>
      </div>
    </div>

    <p class="min-h-5 text-sm font-medium" :class="hint.tone" data-weigh-hint>{{ hint.text }}</p>

    <!-- 操作 -->
    <div class="flex flex-wrap gap-2">
      <ChptButton
        color="primary"
        icon="add_task"
        :size="props.size === 'lg' ? 'md' : 'sm'"
        :disabled="!canCapture"
        data-weigh-capture
        @click="capture()"
      >
        {{ t.capture }}
      </ChptButton>
      <ChptButton :size="props.size === 'lg' ? 'md' : 'sm'" is-outline icon="exposure_neg_1" :disabled="props.disabled || gross === null" data-weigh-tare-button @click="tareNow">
        {{ t.tare }}
      </ChptButton>
      <ChptButton v-if="tareValue" :size="props.size === 'lg' ? 'md' : 'sm'" is-outline icon="backspace" :disabled="props.disabled" data-weigh-clear-tare @click="clearTare">
        {{ t.clearTare }}
      </ChptButton>
      <ChptButton :size="props.size === 'lg' ? 'md' : 'sm'" is-outline icon="exposure_zero" :disabled="props.disabled" data-weigh-zero @click="emit('zero')">
        {{ t.zero }}
      </ChptButton>
    </div>

    <!-- 紀錄 -->
    <div v-if="model.length" class="flex min-w-0 flex-col gap-1.5 border-t border-stroke-light pt-3" data-weigh-records>
      <p class="flex flex-wrap justify-between gap-x-3 text-sm text-content-secondary">
        <span>{{ t.count(model.length) }}</span>
        <span class="tabular-nums" data-weigh-total>{{ t.total(fmt(total), unit) }}</span>
      </p>
      <ol class="flex max-h-56 flex-col gap-1 overflow-y-auto">
        <li
          v-for="(r, i) in recentRecords"
          :key="r.id"
          class="flex min-w-0 items-center gap-2 rounded-md border border-stroke-light bg-surface-secondary px-2 py-1 text-sm"
          :data-weigh-record="r.id"
        >
          <span class="w-7 shrink-0 text-right text-xs tabular-nums text-content-tertiary">{{ model.length - i }}</span>
          <span class="min-w-0 flex-1 truncate whitespace-nowrap font-mono tabular-nums text-content-primary">{{ fmt(r.net) }} {{ r.unit }}</span>
          <span v-if="r.status !== 'none'" class="text-xs font-semibold" :class="r.status === 'low' || r.status === 'high' ? 'text-danger-on-subtle' : 'text-success-on-subtle'">
            {{ t.verdict[r.status] }}
          </span>
          <span class="shrink-0 text-xs tabular-nums text-content-tertiary">{{ clock(r.at) }}</span>
          <button
            v-if="props.removable"
            type="button"
            class="inline-flex size-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :aria-label="t.remove(fmt(r.net), r.unit)"
            v-disabled="props.disabled"
            data-weigh-remove
            @click="remove(r.id)"
          >
            <ChptIcon :size="18" color="current" aria-hidden="true">close</ChptIcon>
          </button>
        </li>
      </ol>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptSevenSegment from './ChptSevenSegment.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import { normalizeSpec, specStatus, type SpecLimits, type SpecStatus } from '../shared/spec'
import { isStableSeries, netWeight, pushWeightSample, roundWeight, type WeightSample } from '../shared/weigh'
import type { ScaleReading } from '../shared/useSerialPort'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptWeighStation（CHPT 主題） - 秤重站
 *
 * 秤重包裝、配料、出貨檢重：電子秤的讀值（useSerialPort + parseScaleReading，或任何來源）傳進 `reading`。
 * - 七段顯示器大字顯示重量；穩定 / 晃動中指示（秤有送 ST / US 就用秤的，沒有時看最近 `stable-ms` 內的變動）
 * - 扣重（軟體扣重，`v-model:tare`）；歸零送出 `zero` 事件，由父層把指令寫給電子秤
 * - `spec`（lsl / usl / target）判定過輕 / 合格 / 過重，數字變色
 * - 穩定時按「記錄」（或 `auto-capture` 穩定就自動記錄，拿走物品後才記下一筆），紀錄在 `v-model`
 */

export interface WeighRecord {
  id: string
  /** 淨重 */
  net: number
  /** 毛重 */
  gross: number
  /** 扣重 */
  tare: number
  unit: string
  /** 判定（沒有規格時 'none'） */
  status: SpecStatus
  /** 記錄時間（epoch 毫秒） */
  at: number
  /** auto 自動、manual 按鈕 */
  source: 'auto' | 'manual'
}

interface ChptWeighStationProps {
  /** 電子秤讀值：parseScaleReading 的結果，或直接給數字；null 表示沒有讀值（過載、斷線） */
  reading?: ScaleReading | number | null
  /** 已記錄的重量 */
  modelValue?: WeighRecord[]
  /** 扣重（v-model:tare） */
  tare?: number
  /** 單位；不給用讀值帶的單位 */
  unit?: string
  /** 小數位數 */
  decimals?: number
  /** 顯示位數 */
  digits?: number
  /** 規格：過輕 / 合格 / 過重 */
  spec?: SpecLimits | null
  /** 淨重大於這個值才算有放東西 */
  minWeight?: number
  /** 穩定就自動記錄 */
  autoCapture?: boolean
  /** 沒有秤的穩定旗標時：要穩定多久（毫秒） */
  stableMs?: number
  /** 沒有秤的穩定旗標時：容許的變動；不給時為最小位數的 2 倍 */
  stableDelta?: number | null
  /** 不合格也可以記錄 */
  allowNg?: boolean
  /** 紀錄可刪除 */
  removable?: boolean
  /** 顯示幾筆紀錄 */
  maxRecords?: number
  sound?: boolean
  size?: 'md' | 'lg'
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptWeighStationProps>(), {
  reading: null,
  modelValue: () => [],
  tare: 0,
  unit: '',
  decimals: 3,
  digits: 7,
  spec: null,
  minWeight: 0,
  autoCapture: false,
  stableMs: 800,
  stableDelta: null,
  allowNg: false,
  removable: true,
  maxRecords: 20,
  sound: true,
  size: 'md',
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', records: WeighRecord[]): void
  (e: 'update:tare', tare: number): void
  /** 記錄一筆 */
  (e: 'capture', record: WeighRecord): void
  /** 按下歸零（請把歸零指令寫給電子秤） */
  (e: 'zero'): void
  /** 想記錄但不合格（allow-ng 為 false） */
  (e: 'reject', net: number, status: SpecStatus): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const tareNo = useOwnValue<number>(() => props.tare, (v) => emit('update:tare', v), 'tare')
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<WeighRecord[]>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.weighStation)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const STABLE_CHIP = {
  stable: 'border-success-subtle-border bg-success-subtle text-success-on-subtle',
  moving: 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle',
  none: 'border-stroke-light bg-surface-secondary text-content-secondary',
}
type Verdict = 'ok' | 'warn' | 'low' | 'high' | 'none'
const VERDICT_CHIP: Record<Exclude<Verdict, 'none'>, string> = {
  ok: 'border-success-subtle-border bg-success-subtle text-success-on-subtle',
  warn: 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle',
  low: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle',
  high: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle',
}
const VERDICT_ICON: Record<Exclude<Verdict, 'none'>, string> = { ok: 'check_circle', warn: 'warning', low: 'arrow_downward', high: 'arrow_upward' }

// ---- 讀值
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

// ---- 穩定
const samples = ref<WeightSample[]>([])
const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | null = null
watch(
  () => props.reading,
  () => {
    now.value = Date.now()
    if (gross.value === null) samples.value = []
    else samples.value = pushWeightSample(samples.value, { at: now.value, value: gross.value })
  },
  { immediate: true },
)
const delta = computed(() => props.stableDelta ?? 2 * 10 ** -props.decimals)
const stable = computed(() => {
  if (!parsed.value) return false
  if (parsed.value.stable !== null) return parsed.value.stable
  return isStableSeries(samples.value, { windowMs: props.stableMs, delta: delta.value, now: now.value })
})
const phase = computed<'stable' | 'moving' | 'none'>(() => (!parsed.value ? 'none' : stable.value ? 'stable' : 'moving'))

// ---- 判定
const hasSpec = computed(() => {
  const s = normalizeSpec(props.spec ?? {})
  return s.lsl !== null || s.usl !== null
})
const verdict = computed<Verdict>(() => (net.value === null || !hasSpec.value ? 'none' : specStatus(net.value, props.spec ?? {}, { warnBand: 0 })))
const isNg = (s: SpecStatus) => s === 'low' || s === 'high'

const fmt = (n: number): string => n.toFixed(Math.max(0, props.decimals))
const specLabel = computed(() => {
  const { lsl, usl, target } = normalizeSpec(props.spec ?? {})
  const u = unit.value ? ` ${unit.value}` : ''
  const range = lsl !== null && usl !== null ? `${fmt(lsl)} ~ ${fmt(usl)}` : lsl !== null ? `≥ ${fmt(lsl)}` : usl !== null ? `≤ ${fmt(usl)}` : ''
  return target !== null ? `${range}${u} (${fmt(target)})` : `${range}${u}`
})

// ---- 記錄
const loaded = computed(() => net.value !== null && net.value > props.minWeight)
/** 自動記錄後要等物品拿走（淨重回到 min-weight 以下）才記下一筆 */
const waitingRemoval = ref(false)
watch(loaded, (on) => {
  if (!on) waitingRemoval.value = false
})
/** 自動記錄被擋下（不合格）後，要等重量變動（作業員增減內容物）再穩定才重試 */
const waitingChange = ref(false)
watch(stable, (on) => {
  if (!on) waitingChange.value = false
})

const canCapture = computed(() => !props.disabled && stable.value && loaded.value && !waitingRemoval.value)

let seq = 0
/** 記錄目前的重量；不穩定、沒放東西、不合格（allow-ng 為 false）時回傳 null */
function capture(source: 'auto' | 'manual' = 'manual'): WeighRecord | null {
  if (!canCapture.value || net.value === null || gross.value === null) return null
  const status: SpecStatus = hasSpec.value ? specStatus(net.value, props.spec ?? {}, { warnBand: 0 }) : 'none'
  if (isNg(status) && !props.allowNg) {
    emit('reject', net.value, status)
    beep.play('ng')
    speak(t.value.rejected(t.value.verdict[status as 'low' | 'high'], fmt(net.value), unit.value), { politeness: 'assertive' })
    if (source === 'auto') waitingChange.value = true
    return null
  }
  const record: WeighRecord = {
    id: `w-${Date.now().toString(36)}-${(++seq).toString(36)}`,
    net: net.value,
    gross: gross.value,
    tare: tareValue.value,
    unit: unit.value,
    status,
    at: Date.now(),
    source,
  }
  waitingRemoval.value = true
  const records = [...model.value, record]
  model.value = records
  emit('capture', record)
  beep.play(isNg(status) ? 'warn' : 'ok')
  speak(t.value.captured(records.length, fmt(record.net), record.unit))
  return record
}

watch(
  () => props.autoCapture && canCapture.value && !waitingChange.value,
  (ready) => {
    if (ready) capture('auto')
  },
)

function remove(id: string): void {
  model.value = model.value.filter((r) => r.id !== id)
}

/** 扣重：把目前毛重當容器重量 */
function tareNow(): void {
  if (props.disabled || gross.value === null) return
  tareNo.value = gross.value
  speak(t.value.tared(fmt(gross.value), unit.value))
}

function clearTare(): void {
  tareNo.value = 0
}

const total = computed(() => roundWeight(model.value.reduce((sum, r) => sum + r.net, 0), props.decimals))
const recentRecords = computed(() => model.value.slice(-props.maxRecords).reverse())

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (ms: number) => {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const hint = computed(() => {
  if (!parsed.value) return { text: t.value.noReadingHint, tone: 'text-content-tertiary' }
  if (waitingRemoval.value && loaded.value) return { text: t.value.removeLoad, tone: 'text-content-secondary' }
  if (!loaded.value) return { text: t.value.placeLoad, tone: 'text-content-tertiary' }
  if (!stable.value) return { text: t.value.waitStable, tone: 'text-warning-on-subtle' }
  if (verdict.value === 'low' || verdict.value === 'high') return { text: t.value.outOfSpec(t.value.verdict[verdict.value]), tone: 'text-danger-on-subtle' }
  return { text: props.autoCapture ? '' : t.value.ready, tone: 'text-success-on-subtle' }
})

onMounted(() => {
  // 秤沒有送穩定旗標、讀值又剛好停住時，靠時間判斷穩定
  ticker = setInterval(() => (now.value = Date.now()), 200)
})
onBeforeUnmount(() => {
  if (ticker) clearInterval(ticker)
})

defineExpose({ capture: () => capture('manual'), tareNow, clearTare, stable, net })
</script>
