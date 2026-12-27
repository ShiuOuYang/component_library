<template>
  <div
    class="chpt-verdict flex w-full flex-col items-center justify-center rounded-xl border text-center transition-colors duration-150"
    :class="[tone.box, SIZES[props.size].box, flashing ? 'chpt-verdict--flash' : '']"
    :data-verdict="current"
    data-chpt-verdict
    @animationend="flashing = false"
  >
    <p v-if="props.label" class="max-w-full truncate font-medium opacity-90" :class="SIZES[props.size].label" data-verdict-label>{{ props.label }}</p>
    <div class="flex max-w-full items-center justify-center gap-[0.15em] sr-only-parent" :class="SIZES[props.size].word">
      <ChptIcon
        v-if="props.icon && tone.icon"
        :size="SIZES[props.size].icon"
        :fill="1"
        :weight="600"
        color="current"
        :class="['!text-[0.85em] leading-none', current === 'pending' && !reduceMotion ? 'animate-spin' : '']"
        aria-hidden="true"
      >{{ tone.icon }}</ChptIcon>
      <span class="font-black leading-none tracking-tight" aria-hidden="true" data-verdict-word>{{ word }}</span>
      <span class="sr-only">{{ spokenName }}</span>
    </div>
    <p
      v-if="props.reason || $slots.default"
      class="mt-[0.4em] max-w-full font-medium break-words"
      :class="SIZES[props.size].reason"
      data-verdict-reason
    >
      <slot>{{ props.reason }}</slot>
    </p>
    <button
      v-if="showAcknowledge"
      type="button"
      class="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-danger-subtle-border bg-surface-primary px-5 text-base font-semibold text-danger-on-subtle shadow-sm hover:bg-danger-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stroke-focus"
      data-verdict-ack
      @click="acknowledgeNg"
    >
      <ChptIcon :size="20" color="current" aria-hidden="true">check</ChptIcon><span data-verdict-ack-text>{{ t.acknowledge }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { usePrefersReducedMotion } from '../shared/useMediaQuery'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptVerdict（CHPT 主題） - 判定大字
 *
 * 檢驗站、測試治具、出貨檢查的「這一件過不過」。整塊綠底 OK / 紅底 NG，遠遠就看得到；
 * 下面一行是原因（「外徑 10.14 超出上限 10.10」）。
 * - `v-model` 為判定：'ok' | 'ng' | 'warn' | 'pending'（判定中）| null（待測）
 * - 判定改變時報讀（NG 用 assertive）；`sound` 播放提示音（OK 一聲、NG 兩聲）；`flash` NG 出現時閃三下（減少動態效果時不閃）
 * - `autoReset`（毫秒）：OK / 注意 顯示這麼久後回到待測，換下一件；NG 預設不自動清除，要 `acknowledge` 按「確認」或由父層改值
 * - `text` 自訂大字（例如「PASS」）；`label` 上方的小字（序號、工站）
 */

export type VerdictValue = 'ok' | 'ng' | 'warn' | 'pending' | null

interface ChptVerdictProps {
  /** 判定 */
  modelValue?: VerdictValue
  /** 自訂大字（不給時依判定顯示 OK / NG…） */
  text?: string
  /** 判定原因或量測值 */
  reason?: string
  /** 上方小字（序號、工站、品名） */
  label?: string
  size?: 'sm' | 'md' | 'lg'
  /** solid 整塊實心色；subtle 淡色底 */
  variant?: 'solid' | 'subtle'
  /** 顯示圖示 */
  icon?: boolean
  /** 判定改變時報讀 */
  announce?: boolean
  /** 判定改變時播放提示音 */
  sound?: boolean
  /** NG 出現時閃爍 */
  flash?: boolean
  /** OK / 注意 顯示多久後回到待測（毫秒，0 不自動） */
  autoReset?: number
  /** NG 也自動回到待測 */
  autoResetNg?: boolean
  /** NG 時顯示「確認」按鈕 */
  acknowledge?: boolean
}

const props = withDefaults(defineProps<ChptVerdictProps>(), {
  modelValue: null,
  text: '',
  reason: '',
  label: '',
  size: 'md',
  variant: 'solid',
  icon: true,
  announce: true,
  sound: false,
  flash: true,
  autoReset: 0,
  autoResetNg: false,
  acknowledge: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: VerdictValue): void
  /** 判定改變（含回到待測） */
  (e: 'change', value: VerdictValue): void
  /** 自動或手動回到待測 */
  (e: 'reset'): void
  /** 按下 NG 的「確認」 */
  (e: 'acknowledge'): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<VerdictValue>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.verdict)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })
const reduceMotion = usePrefersReducedMotion()

const current = computed<'ok' | 'ng' | 'warn' | 'pending' | 'idle'>(() => {
  const v = model.value
  return v === 'ok' || v === 'ng' || v === 'warn' || v === 'pending' ? v : 'idle'
})

const word = computed(() => props.text || t.value[current.value])
const spokenName = computed(() => {
  const name = { ok: t.value.okName, ng: t.value.ngName, warn: t.value.warnName, pending: t.value.pending, idle: t.value.idle }[current.value]
  return props.text && props.text !== name ? `${props.text} (${name})` : name
})

const SIZES = {
  sm: { box: 'gap-0.5 px-4 py-3', label: 'text-xs', word: 'text-4xl', icon: 32, reason: 'text-sm' },
  md: { box: 'gap-1 px-6 py-6', label: 'text-sm', word: 'text-7xl', icon: 64, reason: 'text-base' },
  lg: { box: 'gap-2 px-4 py-8 sm:px-8 sm:py-10', label: 'text-lg', word: 'text-[clamp(4rem,16vw,9rem)]', icon: 112, reason: 'text-xl' },
} as const

const TONES = {
  solid: {
    ok: { box: 'border-transparent bg-success-solid text-white', icon: 'check_circle' },
    ng: { box: 'border-transparent bg-danger-solid text-white', icon: 'cancel' },
    warn: { box: 'border-transparent bg-warning-solid text-white', icon: 'warning' },
    pending: { box: 'border-stroke-light bg-surface-secondary text-content-secondary', icon: 'progress_activity' },
    idle: { box: 'border-dashed border-stroke-default bg-surface-primary text-content-tertiary', icon: '' },
  },
  subtle: {
    ok: { box: 'border-success-subtle-border bg-success-subtle text-success-on-subtle', icon: 'check_circle' },
    ng: { box: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle', icon: 'cancel' },
    warn: { box: 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle', icon: 'warning' },
    pending: { box: 'border-stroke-light bg-surface-secondary text-content-secondary', icon: 'progress_activity' },
    idle: { box: 'border-dashed border-stroke-default bg-surface-primary text-content-tertiary', icon: '' },
  },
} as const
const tone = computed(() => (TONES[props.variant] ?? TONES.solid)[current.value])

const showAcknowledge = computed(() => props.acknowledge && current.value === 'ng')

// ---- 改變時：報讀、提示音、閃爍、自動清除 ----
const flashing = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined

function reset(): void {
  clearTimeout(resetTimer)
  resetTimer = undefined
  if (model.value === null) return
  model.value = null
  emit('reset')
}

function acknowledgeNg(): void {
  emit('acknowledge')
  reset()
}

watch(
  () => model.value,
  (value, old) => {
    if (value === old) return
    clearTimeout(resetTimer)
    resetTimer = undefined
    flashing.value = false
    emit('change', value ?? null)
    const v = current.value
    if (v === 'idle') return
    if (props.announce && v !== 'pending') {
      const parts = [props.label, spokenName.value, props.reason].filter(Boolean)
      speak(parts.join(', '), { politeness: v === 'ng' ? 'assertive' : 'polite' })
    }
    if (v === 'ok' || v === 'ng' || v === 'warn') beep.play(v)
    if (v === 'ng' && props.flash && !reduceMotion.value) flashing.value = true
    const ms = Math.max(0, props.autoReset)
    if (ms && (v === 'ok' || v === 'warn' || (v === 'ng' && props.autoResetNg))) {
      resetTimer = setTimeout(reset, ms)
    }
  },
)
onBeforeUnmount(() => clearTimeout(resetTimer))

defineExpose({ reset })
</script>

<style scoped>
.chpt-verdict--flash {
  animation: chpt-verdict-flash 0.5s steps(1, end) 3;
}
@keyframes chpt-verdict-flash {
  50% {
    filter: brightness(1.35) saturate(1.2);
    transform: scale(1.015);
  }
}
@media (prefers-reduced-motion: reduce) {
  .chpt-verdict--flash {
    animation: none;
  }
}
</style>
