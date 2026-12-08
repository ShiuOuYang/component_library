<template>
  <div role="img" :aria-label="spoken" class="chpt-spec-gauge min-w-0" :data-status="status" data-spec-gauge>
    <div v-if="props.label || props.showValue" class="mb-1 flex min-w-0 items-baseline justify-between gap-2">
      <span class="min-w-0 truncate text-sm text-content-secondary" aria-hidden="true">{{ props.label }}</span>
      <span v-if="props.showValue" class="flex shrink-0 items-baseline gap-1.5" aria-hidden="true">
        <span class="font-semibold tabular-nums" :class="[look.text, props.size === 'lg' ? 'text-xl' : 'text-base']" data-spec-value>
          {{ valueText }}<span v-if="props.unit && hasValue" class="ml-0.5 text-xs font-normal">{{ props.unit }}</span>
        </span>
        <span v-if="statusText" class="text-xs font-medium" :class="look.text" data-spec-status>{{ statusText }}</span>
      </span>
    </div>

    <div class="relative pt-2.5" aria-hidden="true">
      <!-- 指針 -->
      <div v-if="hasValue" class="absolute inset-y-0 z-10 -translate-x-1/2" :class="look.marker" :style="{ left: `${markerPct}%` }" data-spec-marker :data-out="outside || undefined">
        <svg width="12" height="8" viewBox="0 0 12 8" class="absolute left-1/2 top-0 -translate-x-1/2" focusable="false">
          <path d="M0 0 H12 L6 8 Z" fill="currentColor" />
        </svg>
        <div class="absolute bottom-0 left-1/2 top-2 w-0.5 -translate-x-1/2 rounded-full bg-current"></div>
      </div>
      <!-- 色帶：外側為不合格 -->
      <div class="relative overflow-hidden rounded-full bg-danger-subtle" :class="BAR_H[props.size]" data-spec-bar>
        <div class="absolute inset-y-0 bg-warning-subtle" :style="zoneStyle(okFrom, okTo)" data-spec-zone="warn"></div>
        <div class="absolute inset-y-0 bg-success-subtle" :style="zoneStyle(innerFrom, innerTo)" data-spec-zone="ok"></div>
        <div v-if="spec.lsl !== null" class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-danger-solid" :style="{ left: `${okFrom}%` }" data-spec-line="lsl"></div>
        <div v-if="spec.usl !== null" class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-danger-solid" :style="{ left: `${okTo}%` }" data-spec-line="usl"></div>
        <div v-if="spec.target !== null" class="absolute inset-y-0 w-px -translate-x-1/2 bg-content-secondary" :style="{ left: `${pct(spec.target)}%` }" data-spec-line="target"></div>
      </div>
    </div>

    <div v-if="props.showLimits" class="mt-1 flex justify-between gap-2 text-xs tabular-nums text-content-tertiary" aria-hidden="true" data-spec-limits>
      <span>{{ spec.lsl !== null ? `${t.lsl} ${fmt(spec.lsl)}` : '' }}</span>
      <span v-if="spec.target !== null">{{ t.target }} {{ fmt(spec.target) }}</span>
      <span>{{ spec.usl !== null ? `${t.usl} ${fmt(spec.usl)}` : '' }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '../shared/config'
import { normalizeSpec, specDomain, specStatus, specTolerance, type SpecStatus } from '../shared/spec'

/**
 * ChptSpecGauge（CHPT 主題） - 規格量表
 *
 * 量測輸入、檢驗畫面：一眼看出這個值落在規格的哪裡。
 * 綠色是規格內、黃色是接近界限（`warnBand`）、紅色是規格外；指針依判定變色，超出顯示範圍時貼在邊上。
 * 雙邊（LSL ~ USL）、單邊（拉力 ≥ 50）都可以；有目標值時畫出目標線。
 * 判定邏輯在 `specStatus()`，送出前的檢查用同一個函式。
 */

interface ChptSpecGaugeProps {
  /** 量測值；null 表示尚未量測 */
  value?: number | null
  /** 規格下限 */
  lsl?: number | null
  /** 規格上限 */
  usl?: number | null
  /** 目標值 */
  target?: number | null
  /** 界限內側多寬算「接近界限」（公差的比例）；0 不判定 */
  warnBand?: number
  /** 數值的小數位數；不給時照原樣顯示 */
  decimals?: number
  unit?: string
  /** 名稱（例如「外徑」），顯示在左上並放進無障礙名稱 */
  label?: string
  /** 右上顯示數值與判定 */
  showValue?: boolean
  /** 下方顯示 LSL / 目標 / USL */
  showLimits?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const props = withDefaults(defineProps<ChptSpecGaugeProps>(), {
  value: null,
  lsl: null,
  usl: null,
  target: null,
  warnBand: 0.1,
  decimals: undefined,
  unit: '',
  label: '',
  showValue: true,
  showLimits: true,
  size: 'md',
})

const i18n = useLocale()
const t = computed(() => i18n.value.specGauge)

const BAR_H = { sm: 'h-2', md: 'h-3', lg: 'h-4' } as const

const limits = computed(() => ({ lsl: props.lsl, usl: props.usl, target: props.target }))
const spec = computed(() => normalizeSpec(limits.value))
const status = computed<SpecStatus>(() => specStatus(props.value, limits.value, { warnBand: props.warnBand }))
const hasValue = computed(() => typeof props.value === 'number' && Number.isFinite(props.value))
const domain = computed(() => specDomain(limits.value))

const pct = (x: number): number => {
  const [lo, hi] = domain.value
  return Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100))
}
const fmt = (x: number): string => (props.decimals !== undefined ? x.toFixed(Math.max(0, Math.min(20, Math.floor(props.decimals)))) : String(x))

// 規格內（綠＋黃）與扣掉警戒帶後的範圍（綠）
const okFrom = computed(() => (spec.value.lsl !== null ? pct(spec.value.lsl) : 0))
const okTo = computed(() => (spec.value.usl !== null ? pct(spec.value.usl) : 100))
const band = computed(() => Math.max(0, Math.min(0.5, props.warnBand)) * specTolerance(limits.value))
const innerFrom = computed(() => (spec.value.lsl !== null ? pct(spec.value.lsl + band.value) : 0))
const innerTo = computed(() => (spec.value.usl !== null ? pct(spec.value.usl - band.value) : 100))
const zoneStyle = (from: number, to: number) => ({ left: `${from}%`, width: `${Math.max(0, to - from)}%` })

const markerPct = computed(() => (hasValue.value ? pct(props.value as number) : 0))
const outside = computed(() => {
  if (!hasValue.value) return false
  const [lo, hi] = domain.value
  const v = props.value as number
  return v < lo || v > hi
})

const LOOKS: Record<SpecStatus, { text: string; marker: string }> = {
  ok: { text: 'text-success-on-subtle', marker: 'text-success-solid' },
  warn: { text: 'text-warning-on-subtle', marker: 'text-warning-solid' },
  low: { text: 'text-danger-on-subtle', marker: 'text-danger-solid' },
  high: { text: 'text-danger-on-subtle', marker: 'text-danger-solid' },
  none: { text: 'text-content-primary', marker: 'text-content-secondary' },
}
const look = computed(() => (hasValue.value ? LOOKS[status.value] : { text: 'text-content-tertiary', marker: '' }))

const valueText = computed(() => (hasValue.value ? fmt(props.value as number) : '—'))
const statusText = computed(() => {
  if (!hasValue.value) return t.value.none
  return status.value === 'none' ? '' : t.value[status.value]
})

const limitText = computed(() => {
  const { lsl, usl } = spec.value
  if (lsl !== null && usl !== null) return t.value.range(fmt(lsl), fmt(usl))
  if (lsl !== null) return t.value.atLeast(fmt(lsl))
  if (usl !== null) return t.value.atMost(fmt(usl))
  return ''
})
const spoken = computed(() => {
  const value = hasValue.value ? `${valueText.value}${props.unit ? ` ${props.unit}` : ''}` : ''
  return [props.label, value, statusText.value, limitText.value].filter(Boolean).join(', ')
})
</script>
