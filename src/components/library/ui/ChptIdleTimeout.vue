<template>
  <Teleport :to="teleportTo">
    <Transition
      enter-active-class="transition-opacity duration-150 motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-100 motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <div v-if="open" v-top-layer v-tap-guard class="fixed inset-0 z-modal flex items-center justify-center p-4" data-idle-timeout>
        <div class="absolute inset-0 bg-black/50" aria-hidden="true"></div>
        <div
          ref="panel"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="messageId"
          tabindex="-1"
          class="relative flex w-full max-w-md flex-col gap-4 rounded-xl bg-surface-primary p-5 shadow-2xl focus:outline-none"
        >
          <div class="flex gap-3">
            <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-subtle" aria-hidden="true">
              <ChptIcon :size="22" :fill="1" color="current" class="text-warning">timer</ChptIcon>
            </span>
            <div class="min-w-0 flex-1 pt-1.5">
              <h2 :id="titleId" class="text-base font-semibold text-content-primary">{{ props.title || t.title }}</h2>
              <p :id="messageId" class="mt-1.5 text-sm text-content-secondary">
                <slot name="message" :remaining="remaining" :time="timeText">{{ t.message(timeText) }}</slot>
              </p>
            </div>
          </div>
          <!-- 大字倒數只是視覺強調；報讀靠上面的說明與下方分段的 live region，不每秒念一次 -->
          <p class="text-center font-mono text-3xl font-semibold tabular-nums text-content-primary" aria-hidden="true" data-idle-countdown>{{ clock }}</p>
          <div class="flex justify-end gap-2">
            <ChptButton size="sm" color="primary" is-outline data-idle-logout @click="logout">{{ props.logoutText || t.logout }}</ChptButton>
            <ChptButton ref="continueButton" size="sm" color="primary" data-idle-continue @click="keepAlive">{{ props.continueText || t.continue }}</ChptButton>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
  <span class="sr-only fixed" aria-live="assertive" data-idle-live>{{ announcement }}</span>
</template>

<script setup lang="ts">
import { computed, effectScope, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch, type EffectScope } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptButton from './ChptButton.vue'
import { vTapGuard } from '../shared/tapGuard'
import { useIdle, type UseIdleReturn } from '../shared/useIdle'
import { useOverlay } from '../shared/useOverlay'
import { useLocale } from '../shared/config'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptIdleTimeout（CHPT 主題） - 閒置自動登出提醒
 *
 * 使用者閒置太久時先跳出倒數對話框「系統將在 60 秒後自動登出」，按「繼續使用」延長；
 * 倒數到 0 送 timeout，由父層登出。放在 App 最外層一次即可。
 *
 * - 跨分頁同步（useIdle）：任何一個分頁有操作，其他分頁都不會登出；
 *   在某個分頁按了「繼續使用」，其他分頁的對話框也會一起關掉
 * - 對話框開著時，滑鼠晃過去不會自動延長（要明確按「繼續使用」或 Esc），避免人不在時被桌面上的動靜延長
 * - 無障礙（WCAG 2.2.1 計時可調整）：role="alertdialog"、焦點在「繼續使用」、Esc 等於繼續使用；
 *   倒數不每秒報讀，只在剩 30 秒、10 秒與登出時插話
 * - 倒數到 0 或按「立即登出」後停止偵測，父層登出後若留在同頁，呼叫 reset() 重新開始
 */

interface ChptIdleTimeoutProps {
  /** 閒置多久自動登出（毫秒，預設 15 分鐘） */
  timeout?: number
  /** 登出前多久跳出提醒（毫秒，預設 60 秒；WCAG 2.2.1 要求至少 20 秒） */
  warning?: number
  /** 跨分頁同步的名稱；false 不同步 */
  sync?: string | false
  /** 停用（例如尚未登入） */
  disabled?: boolean
  /** 標題（預設取語系） */
  title?: string
  /** 「繼續使用」按鈕文字 */
  continueText?: string
  /** 「立即登出」按鈕文字 */
  logoutText?: string
}

const props = withDefaults(defineProps<ChptIdleTimeoutProps>(), {
  timeout: 15 * 60_000,
  warning: 60_000,
  sync: 'default',
  disabled: false,
  title: '',
  continueText: '',
  logoutText: '',
})

const emit = defineEmits<{
  /** 跳出提醒 */
  (e: 'warn'): void
  /** 使用者按了「繼續使用」（或 Esc） */
  (e: 'continue'): void
  /** 該登出了：idle 倒數到 0；manual 按了「立即登出」 */
  (e: 'timeout', reason: 'idle' | 'manual'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.idleTimeout)

const uid = useId()
const titleId = `${uid}-title`
const messageId = `${uid}-message`

const open = ref(false)
const expired = ref(false)
const now = ref(Date.now())
const announcement = ref('')

// 倒數計時器與分段報讀（宣告要在 immediate watch 之前）
let ticker: ReturnType<typeof setInterval> | null = null
let lastSpoken = Infinity
const SPEAK_AT = [30, 10]

// ---- 閒置偵測：在 timeout - warning 時進入提醒 ----
const api = shallowRef<UseIdleReturn | null>(null)
let scope: EffectScope | null = null
const warnAfter = computed(() => Math.max(0, props.timeout - Math.min(props.warning, props.timeout)))

function setup(): void {
  scope?.stop()
  scope = null
  api.value = null
  closeDialog()
  expired.value = false
  if (props.disabled) return
  scope = effectScope()
  api.value = scope.run(() => useIdle({ timeout: warnAfter.value, sync: props.sync })) ?? null
}
watch([() => props.timeout, () => props.warning, () => props.sync, () => props.disabled], setup, { immediate: true })

const deadline = computed(() => (api.value ? api.value.lastActive.value + props.timeout : 0))
const remaining = computed(() => Math.max(0, Math.ceil((deadline.value - now.value) / 1000)))
const timeText = computed(() => t.value.duration(remaining.value))
const clock = computed(() => {
  const s = remaining.value
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
})

// 來源連同 api 本身：reset() 換了新的 useIdle 時，就算新舊 idle 值相同也要重新判斷
watch(
  () => [api.value, api.value?.idle.value ?? false] as const,
  ([, idle]) => {
    if (expired.value) return
    if (idle) openDialog()
    else if (open.value) closeDialog() // 其他分頁有操作 / 按了繼續使用
  },
)

// ---- 倒數 ----

function tick(): void {
  now.value = Date.now()
  if (!open.value) return
  const s = remaining.value
  if (s <= 0) {
    expire('idle')
    return
  }
  const mark = SPEAK_AT.find((m) => s <= m && lastSpoken > m)
  if (mark !== undefined) {
    lastSpoken = mark
    announcement.value = t.value.remaining(t.value.duration(s))
  }
}
function onVisibility(): void {
  if (document.visibilityState === 'visible') tick()
}

function openDialog(): void {
  if (open.value) return
  now.value = Date.now()
  lastSpoken = remaining.value
  announcement.value = ''
  open.value = true
  api.value?.pause()
  ticker = setInterval(tick, 1000)
  document.addEventListener('visibilitychange', onVisibility)
  emit('warn')
}
function closeDialog(): void {
  if (ticker) clearInterval(ticker)
  ticker = null
  if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
  if (!open.value) return
  open.value = false
  api.value?.resume()
}

function keepAlive(): void {
  if (!open.value) return
  api.value?.reset() // 會通知其他分頁
  closeDialog()
  emit('continue')
}
function expire(reason: 'idle' | 'manual'): void {
  closeDialog()
  expired.value = true
  api.value?.stop()
  if (reason === 'idle') announcement.value = t.value.timedOut
  emit('timeout', reason)
}
function logout(): void {
  expire('manual')
}

// ---- 對話框 ----
const teleportTo = useOverlayTarget()
const panel = useTemplateRef<HTMLElement>('panel')
const continueButton = useTemplateRef<{ $el?: HTMLElement }>('continueButton')
useOverlay(() => open.value, panel, {
  onEscape: keepAlive,
  initialFocus: () => continueButton.value?.$el ?? panel.value,
})

onBeforeUnmount(() => {
  closeDialog()
  scope?.stop()
})

/** 重新開始偵測（登出後留在同頁、或重新登入時） */
function reset(): void {
  if (expired.value || !api.value) setup()
  else api.value.reset()
}

defineExpose({ reset, remaining, open })
</script>
