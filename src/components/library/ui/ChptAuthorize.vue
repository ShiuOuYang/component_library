<template>
  <Teleport :to="teleportTo">
    <Transition
      enter-active-class="transition-opacity duration-150"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-100"
      leave-to-class="opacity-0"
    >
      <div v-if="isOpen" v-top-layer v-tap-guard v-above-keyboard class="fixed inset-0 z-modal flex items-center justify-center p-4" data-chpt-authorize>
        <div class="fixed inset-0 bg-black/50" aria-hidden="true"></div>
        <form
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="current.action ? actionId : undefined"
          tabindex="-1"
          class="relative flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-xl bg-surface-primary text-content-primary p-5 shadow-2xl focus:outline-none"
          novalidate
          @submit.prevent="submit('manual')"
        >
          <div class="flex gap-3">
            <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-subtle" aria-hidden="true">
              <ChptIcon :size="22" :fill="1" color="current" class="text-warning-on-subtle">admin_panel_settings</ChptIcon>
            </span>
            <div class="min-w-0 flex-1 pt-1">
              <h2 :id="titleId" class="text-base font-semibold text-content-primary" data-authorize-title>{{ current.title || t.title }}</h2>
              <p v-if="current.action" :id="actionId" class="mt-1 break-words text-sm text-content-secondary" data-authorize-action>{{ current.action }}</p>
            </div>
          </div>

          <slot />

          <fieldset v-if="reasonOptions.length" class="flex min-w-0 flex-col gap-2" data-authorize-reasons>
            <legend class="mb-1 text-sm font-medium text-content-primary">
              {{ t.reason }}<span v-if="props.requireReason" class="text-danger" aria-hidden="true"> *</span>
            </legend>
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label
                v-for="opt in reasonOptions"
                :key="opt.value"
                class="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-stroke-focus"
                :class="reason === opt.value ? 'border-accent bg-accent-subtle text-accent-on-subtle font-medium' : 'border-stroke-default text-content-primary hover:bg-surface-secondary'"
                data-authorize-reason
              >
                <input v-model="reason" type="radio" class="sr-only" :name="`${uid}-reason`" :value="opt.value" v-disabled="busy || locked" />
                <ChptIcon :size="18" color="current" aria-hidden="true">{{ reason === opt.value ? 'radio_button_checked' : 'radio_button_unchecked' }}</ChptIcon>
                <span class="min-w-0 break-words">{{ opt.label }}</span>
              </label>
            </div>
          </fieldset>

          <label v-if="props.note" class="flex flex-col gap-1.5 text-sm">
            <span class="font-medium text-content-primary">{{ t.note }}<span v-if="props.requireNote" class="text-danger" aria-hidden="true"> *</span></span>
            <textarea
              v-live
              v-model="noteText"
              rows="2"
              :placeholder="t.notePlaceholder"
              v-disabled="busy || locked"
              :aria-required="props.requireNote || undefined"
              class="rounded-md border border-stroke-default bg-surface-primary px-3 py-2 text-content-primary focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus disabled:opacity-60 aria-disabled:opacity-60"
              data-authorize-note
            ></textarea>
          </label>

          <label class="flex flex-col gap-1.5 text-sm">
            <span class="font-medium text-content-primary">{{ t.credential }}</span>
            <input
              ref="credentialEl"
              v-model="credential"
              type="password"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t.credentialPlaceholder"
              v-disabled="busy || locked"
              :aria-invalid="!!error || undefined"
              :aria-describedby="`${uid}-hint`"
              class="h-11 rounded-md border bg-surface-primary px-3 font-mono text-base text-content-primary focus:outline-none focus:ring-1 disabled:opacity-60 aria-disabled:opacity-60"
              :class="error ? 'border-danger focus:border-danger focus:ring-danger' : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus'"
              data-authorize-credential
            />
            <span :id="`${uid}-hint`" class="text-xs text-content-tertiary">{{ t.scanHint }}</span>
          </label>

          <p
            v-if="error || locked"
            class="flex items-start gap-1.5 rounded-md border border-danger-subtle-border bg-danger-subtle px-3 py-2 text-sm text-danger-on-subtle"
            data-authorize-error
          >
            <ChptIcon :size="18" color="current" class="mt-0.5 shrink-0" aria-hidden="true">{{ locked ? 'lock_clock' : 'error' }}</ChptIcon>
            <span>{{ locked ? t.locked(lockSeconds) : error }}</span>
          </p>

          <div class="flex justify-end gap-2">
            <ChptButton size="sm" color="primary" is-outline :disabled="busy" data-authorize-cancel @click="cancel">{{ t.cancel }}</ChptButton>
            <ChptButton type="submit" size="sm" color="primary" icon="verified_user" :loading="busy" :disabled="locked" data-authorize-submit>
              {{ busy ? t.verifying : t.submit }}
            </ChptButton>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { vLive } from '../shared/typing'
import { useLocale } from '../shared/config'
import { useOverlay } from '../shared/useOverlay'
import { vAboveKeyboard } from '../shared/visibleArea'
import { useScanListener } from '../shared/useScanListener'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import type { Operator } from '../shared/useOperator'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptAuthorize（CHPT 主題） - 主管授權（第二人確認）
 *
 * 放行 NG 品、跳過防錯、修改已鎖定的參數、作廢單據 —— 作業員自己不能決定，要主管刷卡或輸入授權碼。
 * - `v-model` 開關；或用 ref 的 `request({ action })` 取得 Promise（授權成功得到結果，取消得到 null）
 * - `reasons` 原因選項（大按鈕），`note` 補充說明；`require-reason` / `require-note` 必填
 * - 主管可以直接刷識別證（不必點輸入框），也可以輸入授權碼；`verify(credential, context)` 由父層驗證，
 *   回傳授權人（Operator）或 null（號碼錯誤 / 沒有權限）
 * - `requester`：發起人的工號，不能授權自己發起的操作
 * - 連續失敗 `max-attempts` 次鎖定 `lockout` 毫秒
 * - 授權結果帶時間、原因、說明、授權人與方式（刷卡 / 輸入），可直接寫進稽核紀錄
 */

export interface AuthorizeReason {
  value: string
  label: string
}

export interface AuthorizeContext {
  /** 要授權的操作（顯示文字） */
  action: string
  reason: string | null
  note: string
  /** scan 刷卡、manual 輸入後按授權 */
  method: 'scan' | 'manual'
}

export interface AuthorizeResult extends AuthorizeContext {
  approver: Operator
  /** 授權時間 */
  at: Date
}

export type AuthorizeError = 'denied' | 'self' | 'failed' | 'locked'

export interface AuthorizeRequest {
  /** 要授權的操作，例如「放行 NG 品 SN 1001」 */
  action?: string
  /** 標題（預設「需要主管授權」） */
  title?: string
}

interface ChptAuthorizeProps {
  /** 開關 */
  modelValue?: boolean
  /** 驗證：回傳授權人，或 null（號碼錯誤 / 沒有權限）；丟錯算驗證失敗 */
  verify: (credential: string, context: AuthorizeContext) => Operator | null | undefined | Promise<Operator | null | undefined>
  /** 要授權的操作（request() 可以每次給不同的） */
  action?: string
  /** 標題 */
  title?: string
  /** 原因選項 */
  reasons?: Array<string | AuthorizeReason>
  /** 有原因選項時必須選 */
  requireReason?: boolean
  /** 顯示補充說明 */
  note?: boolean
  /** 補充說明必填 */
  requireNote?: boolean
  /** 發起人工號：不能授權自己發起的操作 */
  requester?: string
  /** 刷卡的格式；不符合的掃描不理會 */
  pattern?: RegExp
  /** 刷卡後直接送出（原因、說明已填好時） */
  submitOnScan?: boolean
  /** 連續失敗幾次鎖定；0 不鎖 */
  maxAttempts?: number
  /** 鎖定多久（毫秒） */
  lockout?: number
  /** 成功、失敗的提示音 */
  sound?: boolean
}

const props = withDefaults(defineProps<ChptAuthorizeProps>(), {
  modelValue: false,
  action: '',
  title: '',
  reasons: () => [],
  requireReason: true,
  note: false,
  requireNote: false,
  requester: '',
  pattern: undefined,
  submitOnScan: true,
  maxAttempts: 3,
  lockout: 30000,
  sound: true,
})

defineSlots<{
  /** 標題下方的補充內容（NG 明細、目前的參數值） */
  default?(): unknown
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', open: boolean): void
  /** 授權成功 */
  (e: 'authorized', result: AuthorizeResult): void
  /** 取消（按取消、Escape） */
  (e: 'cancel'): void
  /** 驗證失敗：denied 號碼錯誤或沒有權限、self 授權自己、failed verify 丟錯、locked 失敗太多次 */
  (e: 'error', reason: AuthorizeError): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.authorize)
const uid = useId()
const titleId = `${uid}-title`
const actionId = `${uid}-action`
const beep = useBeep({ muted: () => !props.sound })

const teleportTo = useOverlayTarget()
const panel = useTemplateRef<HTMLElement>('panel')
const credentialEl = useTemplateRef<HTMLInputElement>('credentialEl')

const requestOpen = ref(false)
const requestInfo = ref<AuthorizeRequest>({})
const isOpen = computed(() => props.modelValue || requestOpen.value)
const current = computed(() => ({ action: requestInfo.value.action ?? props.action, title: requestInfo.value.title ?? props.title }))

const reason = ref<string | null>(null)
const noteText = ref('')
const credential = ref('')
const error = ref('')
const busy = ref(false)
const failures = ref(0)
const lockedUntil = ref(0)
const now = ref(Date.now())
let lockTimer: ReturnType<typeof setInterval> | null = null
let pendingResolve: ((result: AuthorizeResult | null) => void) | null = null

const reasonOptions = computed<AuthorizeReason[]>(() =>
  props.reasons.map((r) => (typeof r === 'string' ? { value: r, label: r } : r)),
)
const locked = computed(() => lockedUntil.value > now.value)
const lockSeconds = computed(() => Math.max(1, Math.ceil((lockedUntil.value - now.value) / 1000)))

function reset(): void {
  reason.value = null
  noteText.value = ''
  credential.value = ''
  error.value = ''
  busy.value = false
}

function setError(text: string, kind: AuthorizeError): void {
  error.value = text
  emit('error', kind)
  beep.play('ng')
  speak(text, { politeness: 'assertive' })
}

/** 送出前的檢查：原因、說明、授權碼 */
function missing(): string {
  if (reasonOptions.value.length && props.requireReason && !reason.value) return t.value.reasonRequired
  if (props.note && props.requireNote && !noteText.value.trim()) return t.value.noteRequired
  if (!credential.value.trim()) return t.value.credentialRequired
  return ''
}

function startLock(): void {
  lockedUntil.value = Date.now() + props.lockout
  now.value = Date.now()
  if (lockTimer) clearInterval(lockTimer)
  lockTimer = setInterval(() => {
    now.value = Date.now()
    if (!locked.value && lockTimer) {
      clearInterval(lockTimer)
      lockTimer = null
      failures.value = 0
      error.value = ''
    }
  }, 1000)
}

function fail(kind: AuthorizeError): void {
  failures.value += 1
  credential.value = ''
  const text = kind === 'self' ? t.value.self : kind === 'failed' ? t.value.failed : t.value.denied
  if (props.maxAttempts > 0 && failures.value >= props.maxAttempts) {
    startLock()
    setError(text, kind)
    emit('error', 'locked')
    speak(t.value.locked(lockSeconds.value), { politeness: 'assertive' })
    return
  }
  const left = props.maxAttempts > 0 ? ` ${t.value.attemptsLeft(props.maxAttempts - failures.value)}` : ''
  setError(`${text}${left}`, kind)
  void nextTick(() => credentialEl.value?.focus())
}

async function submit(method: AuthorizeContext['method']): Promise<void> {
  if (busy.value || locked.value || !isOpen.value) return
  const lack = missing()
  if (lack) {
    error.value = lack
    speak(lack, { politeness: 'assertive' })
    return
  }
  const context: AuthorizeContext = { action: current.value.action, reason: reason.value, note: noteText.value.trim(), method }
  const code = credential.value.trim()
  busy.value = true
  error.value = ''
  let approver: Operator | null | undefined
  try {
    approver = await props.verify(code, context)
  } catch {
    busy.value = false
    fail('failed')
    return
  }
  busy.value = false
  if (!approver) return fail('denied')
  if (props.requester && approver.id === props.requester) return fail('self')
  const result: AuthorizeResult = { ...context, approver, at: new Date() }
  failures.value = 0
  emit('authorized', result)
  beep.play('ok')
  speak(t.value.authorized(approver.name), { politeness: 'polite' })
  settle(result)
}

/** 關閉並回報結果給 request() */
function settle(result: AuthorizeResult | null): void {
  const resolve = pendingResolve
  pendingResolve = null
  requestOpen.value = false
  requestInfo.value = {}
  if (props.modelValue) emit('update:modelValue', false)
  reset()
  resolve?.(result)
}

function cancel(): void {
  if (busy.value) return
  emit('cancel')
  settle(null)
}

/** 開啟授權視窗；授權成功得到結果，取消得到 null */
function request(info: AuthorizeRequest = {}): Promise<AuthorizeResult | null> {
  pendingResolve?.(null)
  requestInfo.value = info
  requestOpen.value = true
  return new Promise((resolve) => (pendingResolve = resolve))
}

// 刷卡：焦點不在輸入框時也收得到（焦點在授權碼欄位時，掃描槍直接打進欄位、Enter 送出）
useScanListener({
  enabled: () => isOpen.value && !busy.value && !locked.value,
  pattern: () => props.pattern,
  onScan: (code) => {
    credential.value = code
    if (props.submitOnScan && !missing()) void submit('scan')
    else {
      const lack = missing()
      if (lack) {
        error.value = lack
        speak(lack, { politeness: 'assertive' })
      }
    }
  },
})

function initialFocus(): HTMLElement | null {
  if (reasonOptions.value.length && props.requireReason) return panel.value?.querySelector<HTMLElement>('input[type="radio"]') ?? panel.value
  return credentialEl.value ?? panel.value
}

useOverlay(() => isOpen.value, panel, { onEscape: cancel, initialFocus })

watch(isOpen, (open) => {
  if (open) {
    reset()
    now.value = Date.now()
  }
})

onBeforeUnmount(() => {
  if (lockTimer) clearInterval(lockTimer)
  pendingResolve?.(null)
  pendingResolve = null
})

defineExpose({ request, cancel })
</script>
