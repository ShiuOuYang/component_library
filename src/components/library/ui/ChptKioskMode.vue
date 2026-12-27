<template>
  <Teleport :to="teleportTo">
    <div v-if="kiosk.active.value" data-chpt-kiosk>
      <!-- 離開全螢幕（按 Esc、系統手勢）：請使用者點一下回去 -->
      <div
        v-if="kiosk.fullscreenLost.value && !exitOpen"
        v-top-layer
        v-tap-guard
        class="fixed inset-0 z-modal flex items-center justify-center bg-black/70 p-4"
        data-kiosk-resume
      >
        <div class="flex w-full max-w-sm flex-col items-center gap-4 rounded-xl bg-surface-primary p-6 text-center shadow-2xl">
          <ChptIcon :size="40" color="current" class="text-accent" aria-hidden="true">fullscreen</ChptIcon>
          <p class="text-base font-semibold text-content-primary">{{ t.resumeTitle }}</p>
          <ChptButton color="primary" icon="fullscreen" data-kiosk-resume-button @click="resume">{{ t.resume }}</ChptButton>
        </div>
      </div>

      <!-- 隱藏角落：長按 hold-ms 後輸入 PIN 離開；鍵盤按 Enter / 空白直接開 PIN -->
      <button
        v-top-layer
        v-tap-guard
        type="button"
        class="chpt-kiosk-corner fixed z-modal flex items-center justify-center rounded-full bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :style="cornerStyle"
        :aria-label="t.corner"
        data-kiosk-corner
        @pointerdown="startHold"
        @pointerup="cancelHold"
        @pointerleave="cancelHold"
        @pointercancel="cancelHold"
        @click="onCornerClick"
        @contextmenu.prevent
      >
        <svg v-if="holding" class="size-3/4 -rotate-90" viewBox="0 0 36 36" aria-hidden="true" data-kiosk-hold>
          <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" stroke-width="4" class="text-content-tertiary opacity-30" />
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="currentColor"
            stroke-width="4"
            stroke-linecap="round"
            pathLength="100"
            stroke-dasharray="100"
            class="chpt-kiosk-ring text-accent"
            :style="{ animationDuration: `${props.holdMs}ms` }"
          />
        </svg>
      </button>

      <!-- 被擋下時的提示 -->
      <Transition
        enter-active-class="transition-opacity duration-150"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-300"
        leave-to-class="opacity-0"
      >
        <p
          v-if="hintVisible"
          v-top-layer
          v-above-keyboard
          class="pointer-events-none fixed bottom-6 left-1/2 z-modal flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-content-primary px-4 py-2 text-sm text-surface-primary shadow-lg"
          data-kiosk-hint
        >
          <ChptIcon :size="18" color="current" aria-hidden="true">lock</ChptIcon>{{ t.blocked }}
        </p>
      </Transition>

      <!-- 輸入 PIN 離開 -->
      <div v-if="exitOpen" v-top-layer v-tap-guard v-above-keyboard class="fixed inset-0 z-modal flex items-center justify-center p-4" data-kiosk-exit>
        <div class="fixed inset-0 bg-black/60" aria-hidden="true" @click="closeExit"></div>
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="`${uid}-title`"
          :aria-describedby="`${uid}-prompt`"
          tabindex="-1"
          class="relative flex max-h-full w-full max-w-sm flex-col items-center gap-4 overflow-y-auto rounded-xl bg-surface-primary p-6 text-center shadow-2xl focus:outline-none"
        >
          <span class="inline-flex size-12 items-center justify-center rounded-full bg-warning-subtle" aria-hidden="true">
            <ChptIcon :size="26" :fill="1" color="current" class="text-warning-on-subtle">lock_open</ChptIcon>
          </span>
          <div>
            <h2 :id="`${uid}-title`" class="text-lg font-semibold text-content-primary">{{ t.exitTitle }}</h2>
            <p :id="`${uid}-prompt`" class="mt-1 text-sm text-content-secondary">{{ t.exitPrompt }}</p>
          </div>
          <ChptPinInput
            ref="pinInput"
            v-model="pinValue"
            :length="pinLength"
            :type="pinType"
            mask
            size="lg"
            :label="t.pinLabel"
            :disabled="busy || locked"
            :error-text="locked ? t.locked(lockSeconds) : error"
            data-kiosk-pin
            @complete="submit"
          />
          <ChptButton size="sm" color="primary" is-outline :disabled="busy" data-kiosk-cancel @click="closeExit">{{ t.cancel }}</ChptButton>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptPinInput from './ChptPinInput.vue'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { useOverlay } from '../shared/useOverlay'
import { vAboveKeyboard } from '../shared/visibleArea'
import { announce as speak } from '../shared/useAnnouncer'
import { useKioskMode, type KioskBlock } from '../shared/useKioskMode'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptKioskMode（CHPT 主題） - 現場平板模式
 *
 * 工站平板、報工機進入「鎖定」狀態：全螢幕、螢幕常亮，擋掉上一頁、長按選單、縮放、重新整理。
 * - `v-model` 開關；從按鈕進入時建議直接呼叫 ref 的 `enter()`（瀏覽器只允許在點擊當下全螢幕）
 * - 離開：長按畫面角落（`corner`，預設右上）`hold-ms` 毫秒，輸入 PIN 碼
 * - `pin` 給字串直接比對；給函式由父層驗證（例如打 API），回傳 true / false
 * - 連續錯 `max-attempts` 次鎖定 `lockout` 毫秒
 * - 使用者按 Esc 離開全螢幕時蓋上「回到全螢幕」，點一下回去
 * - 被擋下時（上一頁、重新整理）在下方短暫提示怎麼離開
 *
 * 瀏覽器擋不掉 Home 鍵、切換 App；要完全鎖住請搭配 iPad「引導式存取」、Android「螢幕固定」或 Chrome kiosk 參數。
 */

type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

interface ChptKioskModeProps {
  /** 平板模式開著 */
  modelValue?: boolean
  /** 離開用的 PIN 碼；或驗證函式 */
  pin: string | ((pin: string) => boolean | Promise<boolean>)
  /** PIN 碼長度（pin 是函式時使用；字串時取字串長度） */
  pinLength?: number
  /** 長按哪個角落離開 */
  corner?: Corner
  /** 要按住多久（毫秒） */
  holdMs?: number
  /** 角落感應區大小（px） */
  cornerSize?: number
  /** 全螢幕 */
  fullscreen?: boolean
  /** 螢幕常亮 */
  keepAwake?: boolean
  /** 擋上一頁 */
  blockBack?: boolean
  /** 擋長按 / 右鍵選單 */
  blockContextMenu?: boolean
  /** 擋縮放 */
  blockZoom?: boolean
  /** 擋重新整理，關閉分頁時確認 */
  blockReload?: boolean
  /** 不能長按選取文字 */
  blockSelection?: boolean
  /** 被擋下時顯示怎麼離開 */
  showHint?: boolean
  /** 連續錯幾次鎖定（0 不鎖） */
  maxAttempts?: number
  /** 鎖定多久（毫秒） */
  lockout?: number
}

const props = withDefaults(defineProps<ChptKioskModeProps>(), {
  modelValue: false,
  pinLength: 4,
  corner: 'top-right',
  holdMs: 3000,
  cornerSize: 64,
  fullscreen: true,
  keepAwake: true,
  blockBack: true,
  blockContextMenu: true,
  blockZoom: true,
  blockReload: true,
  blockSelection: true,
  showHint: true,
  maxAttempts: 5,
  lockout: 60_000,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  /** 進入平板模式 */
  (e: 'enter'): void
  /** 離開平板模式 */
  (e: 'exit'): void
  /** 擋下了某個操作 */
  (e: 'blocked', kind: KioskBlock): void
  /** PIN 碼錯誤 / 錯太多次被鎖定 */
  (e: 'error', kind: 'pin' | 'locked'): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<boolean>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.kioskMode)
const uid = useId()

const kiosk = useKioskMode({
  fullscreen: () => props.fullscreen,
  keepAwake: () => props.keepAwake,
  blockBack: () => props.blockBack,
  blockContextMenu: () => props.blockContextMenu,
  blockZoom: () => props.blockZoom,
  blockReload: () => props.blockReload,
  blockSelection: () => props.blockSelection,
  onBlocked,
})

// ---- 被擋下的提示
const hintVisible = ref(false)
let hintTimer: ReturnType<typeof setTimeout> | null = null
function onBlocked(kind: KioskBlock): void {
  emit('blocked', kind)
  if (!props.showHint || kind === 'zoom' || kind === 'contextMenu') return
  hintVisible.value = true
  if (hintTimer) clearTimeout(hintTimer)
  hintTimer = setTimeout(() => (hintVisible.value = false), 2500)
}

// ---- 進入 / 離開
async function doEnter(): Promise<boolean> {
  if (kiosk.active.value) return kiosk.resumeFullscreen()
  const promise = kiosk.enter()
  emit('enter')
  speak(t.value.entered)
  return promise
}

async function doExit(): Promise<void> {
  if (!kiosk.active.value) return
  exitOpen.value = false
  cancelHold()
  await kiosk.exit()
  emit('exit')
  speak(t.value.exited)
}

watch(
  () => model.value,
  (v) => {
    if (v && !kiosk.active.value) void doEnter()
    else if (!v && kiosk.active.value) void doExit()
  },
)
onMounted(() => {
  if (model.value) void doEnter()
})

/** 進入平板模式（在點擊當下呼叫才能全螢幕） */
function enter(): Promise<boolean> {
  if (!model.value) model.value = true
  return doEnter()
}

/** 不用 PIN 直接離開（例如後台遠端解除） */
function exit(): Promise<void> {
  if (model.value) model.value = false
  return doExit()
}

function resume(): void {
  void kiosk.resumeFullscreen()
}

// ---- 角落長按
const holding = ref(false)
let holdTimer: ReturnType<typeof setTimeout> | null = null

const cornerStyle = computed(() => {
  const size = `${props.cornerSize}px`
  const [v, h] = props.corner.split('-')
  return { width: size, height: size, [v]: '0', [h]: '0', touchAction: 'none' }
})

function startHold(e: PointerEvent): void {
  if (e.button !== 0 || exitOpen.value) return
  cancelHold()
  holding.value = true
  holdTimer = setTimeout(() => {
    holding.value = false
    holdTimer = null
    openExit()
  }, props.holdMs)
}

function cancelHold(): void {
  holding.value = false
  if (holdTimer) {
    clearTimeout(holdTimer)
    holdTimer = null
  }
}

function onCornerClick(e: MouseEvent): void {
  // 滑鼠 / 觸控的單擊不算（要長按）；鍵盤按 Enter / 空白（detail 為 0）直接開 PIN
  if (e.detail === 0) openExit()
}

// ---- PIN
const exitOpen = ref(false)
const teleportTo = useOverlayTarget()
const panel = useTemplateRef<HTMLElement>('panel')
const pinInput = useTemplateRef<InstanceType<typeof ChptPinInput>>('pinInput')
const pinValue = ref('')
const busy = ref(false)
const error = ref('')
const failures = ref(0)
const lockedUntil = ref(0)
const now = ref(Date.now())
let lockTimer: ReturnType<typeof setInterval> | null = null

const pinLength = computed(() => (typeof props.pin === 'string' ? Math.max(1, props.pin.length) : props.pinLength))
const pinType = computed(() => (typeof props.pin === 'string' && /\D/.test(props.pin) ? 'alphanumeric' : 'numeric'))
const locked = computed(() => lockedUntil.value > now.value)
const lockSeconds = computed(() => Math.max(1, Math.ceil((lockedUntil.value - now.value) / 1000)))

/** 打開輸入 PIN 的視窗 */
function openExit(): void {
  if (!kiosk.active.value) return
  pinValue.value = ''
  error.value = ''
  now.value = Date.now()
  exitOpen.value = true
}

function closeExit(): void {
  if (busy.value) return
  exitOpen.value = false
  pinValue.value = ''
  error.value = ''
}

useOverlay(() => exitOpen.value, panel, { onEscape: closeExit, initialFocus: () => panel.value?.querySelector<HTMLElement>('[data-pin-cell]') })

function startLock(): void {
  lockedUntil.value = Date.now() + props.lockout
  now.value = Date.now()
  if (lockTimer) clearInterval(lockTimer)
  lockTimer = setInterval(() => {
    now.value = Date.now()
    if (!locked.value && lockTimer) {
      clearInterval(lockTimer)
      lockTimer = null
      void nextTick(() => pinInput.value?.focus())
    }
  }, 1000)
}

async function submit(value: string): Promise<void> {
  if (busy.value || locked.value) return
  busy.value = true
  let ok = false
  try {
    ok = typeof props.pin === 'string' ? value === props.pin : await props.pin(value)
  } catch {
    ok = false
  }
  busy.value = false
  if (ok) {
    failures.value = 0
    error.value = ''
    if (model.value) model.value = false
    await doExit()
    return
  }
  failures.value++
  pinValue.value = ''
  if (props.maxAttempts > 0 && failures.value >= props.maxAttempts) {
    failures.value = 0
    error.value = ''
    startLock()
    emit('error', 'locked')
    speak(t.value.locked(lockSeconds.value), { politeness: 'assertive' })
    return
  }
  error.value = t.value.wrongPin(props.maxAttempts > 0 ? props.maxAttempts - failures.value : 0)
  emit('error', 'pin')
  speak(error.value, { politeness: 'assertive' })
  await nextTick()
  pinInput.value?.focus()
}

onBeforeUnmount(() => {
  cancelHold()
  if (hintTimer) clearTimeout(hintTimer)
  if (lockTimer) clearInterval(lockTimer)
})

defineExpose({ enter, exit, openExit, resumeFullscreen: () => kiosk.resumeFullscreen() })
</script>

<style scoped>
.chpt-kiosk-ring {
  stroke-dashoffset: 100;
  animation-name: chpt-kiosk-fill;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}
@keyframes chpt-kiosk-fill {
  to {
    stroke-dashoffset: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .chpt-kiosk-ring {
    animation: none;
    stroke-dashoffset: 0;
  }
}
</style>
