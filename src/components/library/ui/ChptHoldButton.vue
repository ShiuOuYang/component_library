<template>
  <button
    ref="btn"
    type="button"
    class="chpt-hold-button relative inline-flex select-none items-center justify-center overflow-hidden border-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2"
    :class="[SIZE[props.size], TONE[props.color].base, props.block ? 'w-full' : '', props.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer']"
    v-disabled="props.disabled"
    :aria-describedby="hintId"
    :title="hint"
    :data-state="state"
    data-hold-button
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @pointercancel="onPointerCancel"
    @lostpointercapture="onPointerCancel"
    @contextmenu="onContextMenu"
    @keydown="onKeyDown"
    @keyup="onKeyUp"
    @blur="onBlur"
    @click="onClick"
  >
    <span class="relative inline-flex items-center gap-2" data-hold-label>
      <ChptIcon v-if="currentIcon" :size="iconSize" color="current">{{ currentIcon }}</ChptIcon>
      <span v-if="state === 'armed'">{{ t.confirmAgain }}</span>
      <span v-else-if="state === 'done' && !$slots.done && props.doneLabel">{{ props.doneLabel }}</span>
      <slot v-else-if="state === 'done' && $slots.done" name="done"></slot>
      <slot v-else>{{ props.label }}</slot>
    </span>
    <!-- 填滿的那一層：同樣的內容反白，依進度裁切 -->
    <span
      class="pointer-events-none absolute inset-0 flex items-center justify-center text-white"
      :class="[TONE[props.color].fill, holding ? '' : 'chpt-hold-button__fill--rewind']"
      :style="{ clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }"
      aria-hidden="true"
      data-hold-fill
    >
      <span class="inline-flex items-center gap-2">
        <ChptIcon v-if="currentIcon" :size="iconSize" color="current">{{ currentIcon }}</ChptIcon>
        <span v-if="state === 'armed'">{{ t.confirmAgain }}</span>
        <span v-else-if="state === 'done' && !$slots.done && props.doneLabel">{{ props.doneLabel }}</span>
        <slot v-else-if="state === 'done' && $slots.done" name="done"></slot>
        <slot v-else>{{ props.label }}</slot>
      </span>
    </span>
    <span :id="hintId" class="sr-only">{{ hint }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce } from '../shared/useAnnouncer'

/**
 * ChptHoldButton（CHPT 主題） - 長按確認按鈕
 *
 * 危險或不可復原的操作（報廢、清除設備計數、解除安全鎖、強制結單）用「按住不放」代替確認對話框：
 * 按住時由左往右填滿，放開就取消；填滿才送出 confirm。手套、觸控螢幕上比對話框好按，也不會被誤觸。
 *
 * - 滑鼠、觸控、筆：按住；手指滑出按鈕或系統取消觸控時取消
 * - 鍵盤：按住空白鍵或 Enter
 * - 螢幕閱讀器（送出的是沒有按壓過程的點擊）：改成兩段式，第一次點擊變成「再按一次確認」，5 秒內再按一次才送出
 * - 按鈕說明（aria-describedby）是「按住 1.5 秒確認」；確認時報讀並震動（支援的裝置）
 * - 確認後要放開才能再按一次，按住不放不會連續觸發
 */

type HoldState = 'idle' | 'holding' | 'done' | 'armed'

interface ChptHoldButtonProps {
  /** 按鈕文字（也可用預設插槽） */
  label?: string
  /** 要按住多久（ms） */
  duration?: number
  color?: 'danger' | 'warning' | 'primary' | 'success'
  size?: 'sm' | 'md' | 'lg'
  icon?: string
  /** 確認後短暫顯示的文字（也可用 #done 插槽）；不給時維持原文字 */
  doneLabel?: string
  /** 確認後的狀態維持多久（ms），之後恢復 */
  resetAfter?: number
  block?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptHoldButtonProps>(), {
  label: '',
  duration: 1500,
  color: 'danger',
  size: 'md',
  icon: '',
  doneLabel: '',
  resetAfter: 1500,
  block: false,
  disabled: false,
})

const emit = defineEmits<{
  /** 按滿了（或兩段式確認） */
  (e: 'confirm'): void
  /** 開始按住 */
  (e: 'start'): void
  /** 沒按滿就放開（progress 0–1） */
  (e: 'cancel', progress: number): void
}>()

defineSlots<{
  default?: () => unknown
  done?: () => unknown
}>()

const SIZE = {
  sm: 'h-control-sm rounded-md px-3 text-sm',
  md: 'h-control-md rounded-md px-4 text-base',
  lg: 'h-control-lg rounded-lg px-6 text-lg',
} as const
const TONE = {
  danger: { base: 'border-danger bg-surface-primary text-danger hover:bg-danger-subtle', fill: 'bg-danger-solid' },
  warning: { base: 'border-warning bg-surface-primary text-warning hover:bg-warning-subtle', fill: 'bg-warning-solid' },
  primary: { base: 'border-stroke-focus bg-surface-primary text-accent hover:bg-accent-subtle', fill: 'bg-accent-solid' },
  success: { base: 'border-success bg-surface-primary text-success hover:bg-success-subtle', fill: 'bg-success-solid' },
} as const

const i18n = useLocale()
const t = computed(() => i18n.value.holdButton)
const hintId = `chpt-hold-${useId()}`
const btn = useTemplateRef<HTMLButtonElement>('btn')

const seconds = computed(() => {
  const s = Math.max(0, props.duration) / 1000
  return String(Math.round(s * 10) / 10)
})
const hint = computed(() => t.value.hint(seconds.value))
const iconSize = computed(() => (props.size === 'lg' ? 24 : props.size === 'sm' ? 18 : 20))
const currentIcon = computed(() => (state.value === 'done' ? 'check' : props.icon))

const state = ref<HoldState>('idle')
const progress = ref(0)
const holding = computed(() => state.value === 'holding')

let startedAt = 0
let frame = 0
let completeTimer: ReturnType<typeof setTimeout> | undefined
let resetTimer: ReturnType<typeof setTimeout> | undefined
let armTimer: ReturnType<typeof setTimeout> | undefined
/** 確認後還沒放開：不能再觸發 */
let pressed = false

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())

function clearTimers(): void {
  clearTimeout(completeTimer)
  clearTimeout(resetTimer)
  clearTimeout(armTimer)
  if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
  frame = 0
}
onBeforeUnmount(clearTimers)

function tick(): void {
  if (state.value !== 'holding') return
  progress.value = Math.min(1, (now() - startedAt) / Math.max(1, props.duration))
  if (typeof requestAnimationFrame === 'function') frame = requestAnimationFrame(tick)
}

function start(): void {
  if (props.disabled || pressed || state.value === 'holding' || state.value === 'done') return
  clearTimers()
  pressed = true
  state.value = 'holding'
  startedAt = now()
  progress.value = 0
  emit('start')
  tick()
  // 以計時器為準（分頁在背景時 rAF 會停）
  completeTimer = setTimeout(complete, Math.max(0, props.duration))
}

function complete(): void {
  if (state.value !== 'holding' && state.value !== 'armed') return
  clearTimers()
  progress.value = 1
  state.value = 'done'
  emit('confirm')
  announce(props.doneLabel || t.value.confirmed)
  try {
    navigator.vibrate?.(30)
  } catch {
    /* 不支援震動 */
  }
  resetTimer = setTimeout(reset, Math.max(0, props.resetAfter))
}

/** 放開 */
function release(): void {
  pressed = false
  if (state.value !== 'holding') return
  const p = Math.min(1, (now() - startedAt) / Math.max(1, props.duration))
  clearTimers()
  state.value = 'idle'
  progress.value = 0
  emit('cancel', p)
}

function reset(): void {
  clearTimers()
  state.value = 'idle'
  progress.value = 0
}

// ---- 滑鼠 / 觸控 / 筆 ----
function onPointerDown(e: PointerEvent): void {
  if (e.button !== 0 || props.disabled) return
  try {
    btn.value?.setPointerCapture?.(e.pointerId)
  } catch {
    /* 有些環境不支援 */
  }
  start()
}
function onPointerUp(): void {
  release()
}
function onPointerCancel(): void {
  release()
}
function onContextMenu(e: Event): void {
  // 觸控長按會叫出系統選單
  if (pressed || state.value === 'holding') e.preventDefault()
}

// ---- 鍵盤 ----
const isActivationKey = (e: KeyboardEvent): boolean => e.key === ' ' || e.key === 'Enter'
function onKeyDown(e: KeyboardEvent): void {
  if (!isActivationKey(e)) return
  // 擋掉原生的點擊（Enter 在 keydown、空白鍵在 keyup 觸發）
  e.preventDefault()
  if (e.repeat) return
  start()
}
function onKeyUp(e: KeyboardEvent): void {
  if (!isActivationKey(e)) return
  e.preventDefault()
  release()
}
function onBlur(): void {
  release()
}

// ---- 輔助科技：沒有按壓過程的點擊（detail 為 0）→ 兩段式 ----
// 滑鼠、觸控的點擊 detail ≥ 1，已經由按住處理；鍵盤的原生點擊在 keydown / keyup 擋掉了
function onClick(e: MouseEvent): void {
  if (e.detail > 0 || props.disabled) return
  if (state.value === 'armed') {
    complete()
    return
  }
  if (state.value !== 'idle') return
  state.value = 'armed'
  announce(t.value.confirmAgain)
  clearTimeout(armTimer)
  armTimer = setTimeout(() => {
    if (state.value === 'armed') state.value = 'idle'
  }, 5000)
}

watch(
  () => props.disabled,
  (d) => {
    if (d && state.value !== 'done') {
      if (state.value === 'holding') release()
      else reset()
      pressed = false
    }
  },
)

defineExpose({
  /** 回到初始狀態（不送事件） */
  reset() {
    pressed = false
    reset()
  },
  state,
  progress,
})
</script>

<style scoped>
.chpt-hold-button {
  -webkit-touch-callout: none;
  touch-action: manipulation;
}
/* 放開後快速退回；按住時跟著 rAF 走，不加 transition */
.chpt-hold-button__fill--rewind {
  transition: clip-path 0.2s ease-out;
}
@media (prefers-reduced-motion: reduce) {
  .chpt-hold-button__fill--rewind {
    transition: none;
  }
}
</style>
