<template>
  <div
    role="group"
    :aria-label="props.label || t.region"
    :class="props.variant === 'inline' ? 'chpt-badge-login inline-flex min-w-0 max-w-full items-center gap-2' : 'chpt-badge-login flex min-w-0 flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-4'"
    :data-state="state"
    data-badge-login
    @keydown.esc="onEscape"
  >
    <!-- 換人確認 -->
    <div
      v-if="pending && operator"
      role="group"
      :aria-labelledby="`${uid}-switch`"
      :class="props.variant === 'inline' ? 'flex min-w-0 flex-wrap items-center gap-2' : 'flex flex-col gap-3 rounded-md border border-warning-subtle-border bg-warning-subtle p-3'"
      data-badge-switch
    >
      <p :id="`${uid}-switch`" class="min-w-0 text-sm font-medium text-warning-on-subtle">{{ t.switchTitle(operator.name, pending.name) }}</p>
      <div class="flex flex-wrap gap-2">
        <ChptButton ref="confirmBtn" size="sm" icon="swap_horiz" data-badge-confirm @click="acceptSwitch">{{ t.confirmSwitch }}</ChptButton>
        <ChptButton size="sm" is-outline data-badge-cancel @click="cancelSwitch">{{ t.cancel }}</ChptButton>
      </div>
    </div>

    <!-- 已登入 -->
    <template v-else-if="operator">
      <div class="flex min-w-0 items-center gap-3" :class="props.variant === 'inline' ? 'gap-2' : ''">
        <ChptAvatar :src="operator.avatar || ''" :name="operator.name" :size="props.variant === 'inline' ? 'sm' : 'lg'" />
        <div class="min-w-0">
          <p v-if="props.variant !== 'inline'" class="text-xs text-content-tertiary">{{ t.current }}</p>
          <p class="truncate font-semibold text-content-primary" :class="props.variant === 'inline' ? 'text-sm' : 'text-lg'" data-badge-name>{{ operator.name }}</p>
          <p v-if="props.variant !== 'inline'" class="truncate text-sm text-content-secondary" data-badge-meta>
            {{ metaText }}
          </p>
        </div>
      </div>
      <p v-if="idleSeconds !== null" class="text-sm font-medium text-warning-on-subtle" data-badge-idle>{{ t.idleIn(idleSeconds) }}</p>
      <ChptButton
        :size="props.variant === 'inline' ? 'xs' : 'sm'"
        is-outline
        icon="logout"
        :class="props.variant === 'inline' ? '' : 'self-start'"
        :disabled="props.disabled"
        data-badge-logout
        @click="logout('manual')"
      >{{ t.logout }}</ChptButton>
    </template>

    <!-- 未登入 -->
    <template v-else>
      <div class="flex min-w-0 items-center gap-3" :class="props.variant === 'inline' ? 'gap-1.5' : ''">
        <ChptIcon :size="props.variant === 'inline' ? 20 : 40" color="current" class="shrink-0 text-content-tertiary" aria-hidden="true">badge</ChptIcon>
        <div class="min-w-0">
          <p class="font-semibold text-content-primary" :class="props.variant === 'inline' ? 'text-sm' : 'text-lg'" data-badge-prompt>
            {{ looking ? t.looking : t.prompt }}
          </p>
          <p v-if="props.variant !== 'inline'" class="text-sm text-content-secondary">{{ t.hint }}</p>
        </div>
      </div>
      <form v-if="props.manual && props.variant !== 'inline'" class="flex min-w-0 flex-wrap items-end gap-2" data-badge-form @submit.prevent="submitManual">
        <ChptInput
          v-model="manualCode"
          class="min-w-0 flex-1 basis-40"
          size="sm"
          :label="t.manualLabel"
          :placeholder="t.manualPlaceholder"
          :disabled="props.disabled || looking"
          :input-attrs="{ autocomplete: 'off', 'data-badge-input': '' }"
        />
        <ChptButton type="submit" size="sm" icon="login" :disabled="props.disabled || looking || !manualCode.trim()" data-badge-submit>{{ t.login }}</ChptButton>
      </form>
    </template>

    <p v-if="error && !pending" class="text-sm text-danger-on-subtle" data-badge-error>{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import ChptAvatar from './ChptAvatar.vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useIdle } from '../shared/useIdle'
import { useScanListener } from '../shared/useScanListener'
import { useOperator, type Operator, type OperatorLogoutReason } from '../shared/useOperator'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isImeKey } from '../shared/typing'

/**
 * ChptBadgeLogin（CHPT 主題） - 刷卡登入
 *
 * 共用工站電腦：作業員用掃描槍刷識別證就登入，不用打帳號密碼。
 * - 不需要點輸入框：整頁監聽掃描（useScanListener），人手按鍵不受影響；`pattern` 只接受識別證格式，掃到其他條碼不理會
 * - `resolve(code)` 由父層查詢工號（可回傳 Promise），找不到回傳 null
 * - 已登入時別人刷卡：先確認要不要換人（再刷一次也算確認）；刷自己的卡登出
 * - `idleTimeout` 閒置自動登出，最後 60 秒顯示倒數
 * - 登入狀態存在 localStorage（`storageKey`），重新整理、其他分頁都看得到；`useOperator()` 在任何地方取得目前作業員
 */

export type BadgeLoginError = 'unknown' | 'invalid' | 'failed'

interface ChptBadgeLoginProps {
  /** 依刷到的號碼查詢作業員；找不到回傳 null */
  resolve: (code: string) => Operator | null | undefined | Promise<Operator | null | undefined>
  /** 識別證號碼格式；不符合的掃描不理會、手動輸入顯示錯誤 */
  pattern?: RegExp
  /** localStorage 的 key；false 不保存（預設 'chpt-operator'） */
  storageKey?: string | false
  /** 保存的登入多久後失效（毫秒）；0 不限 */
  maxAge?: number
  /** 閒置多久自動登出（毫秒）；0 不登出 */
  idleTimeout?: number
  /** 已登入時別人刷卡，先確認再換人 */
  confirmSwitch?: boolean
  /** 整頁監聽掃描槍；同一頁有好幾個時只讓一個監聽（例如頁首的 inline 版設 false） */
  listen?: boolean
  /** 刷自己的卡登出 */
  scanToLogout?: boolean
  /** 顯示手動輸入工號（卡片版） */
  manual?: boolean
  /** 登入、登出、錯誤的提示音 */
  sound?: boolean
  variant?: 'card' | 'inline'
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptBadgeLoginProps>(), {
  pattern: undefined,
  storageKey: undefined,
  maxAge: 0,
  idleTimeout: 0,
  confirmSwitch: true,
  scanToLogout: true,
  listen: true,
  manual: true,
  sound: false,
  variant: 'card',
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'login', operator: Operator): void
  (e: 'logout', operator: Operator, reason: OperatorLogoutReason): void
  /** 換人：新的與原本的作業員（之前會先送 logout(prev, 'switch') 與 login(next)） */
  (e: 'switch', next: Operator, previous: Operator): void
  (e: 'error', code: string, reason: BadgeLoginError): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.badgeLogin)
useKeepFocus()
const uid = useId()
const beep = useBeep({ muted: () => !props.sound })
const session = useOperator({ storageKey: props.storageKey, maxAge: props.maxAge })
const operator = session.operator

const looking = ref(false)
const pending = shallowRef<Operator | null>(null)
const error = ref('')
const manualCode = ref('')

const state = computed(() => (pending.value ? 'confirm' : operator.value ? 'in' : looking.value ? 'looking' : 'out'))

const pad = (n: number) => String(n).padStart(2, '0')
const metaText = computed(() => {
  const op = operator.value
  if (!op) return ''
  const since = session.since.value
  const parts = [op.id, op.role, since ? t.value.since(`${pad(new Date(since).getHours())}:${pad(new Date(since).getMinutes())}`) : '']
  return parts.filter(Boolean).join(' · ')
})

function matches(code: string): boolean {
  const re = props.pattern
  if (!re) return true
  re.lastIndex = 0
  return re.test(code)
}

function fail(code: string, reason: BadgeLoginError): void {
  error.value = reason === 'failed' ? t.value.failed : reason === 'invalid' ? t.value.invalid(code) : t.value.unknown(code)
  emit('error', code, reason)
  beep.play('ng')
  speak(error.value, { politeness: 'assertive' })
}

function login(next: Operator): void {
  const prev = operator.value
  pending.value = null
  error.value = ''
  if (prev && prev.id === next.id) return
  session.login(next)
  if (prev) emit('logout', prev, 'switch')
  emit('login', next)
  if (prev) emit('switch', next, prev)
  beep.play('ok')
  speak(t.value.loginAnnounce(next.name), { politeness: 'polite' })
}

function logout(reason: OperatorLogoutReason = 'manual'): void {
  const prev = operator.value
  pending.value = null
  error.value = ''
  if (!prev) return
  session.logout()
  emit('logout', prev, reason)
  beep.play('tap')
  speak(reason === 'idle' ? t.value.idleAnnounce(prev.name) : t.value.logoutAnnounce(prev.name), { politeness: 'polite' })
}

const confirmBtn = useTemplateRef<{ $el: HTMLElement }>('confirmBtn')
let lookupSeq = 0

async function lookup(raw: string, source: 'scan' | 'manual' = 'manual'): Promise<void> {
  const code = String(raw ?? '').trim()
  if (!code || props.disabled || looking.value) return
  if (!matches(code)) return fail(code, 'invalid')
  const seq = ++lookupSeq
  looking.value = true
  error.value = ''
  let found: Operator | null | undefined
  try {
    found = await props.resolve(code)
  } catch {
    if (seq === lookupSeq) {
      looking.value = false
      fail(code, 'failed')
    }
    return
  }
  if (seq !== lookupSeq) return
  looking.value = false
  if (!found) return fail(code, 'unknown')
  if (source === 'manual') manualCode.value = ''

  const cur = operator.value
  if (pending.value) {
    // 換人確認中：同一張卡再刷一次 = 確認；刷目前的人 = 取消
    if (found.id === pending.value.id) return login(found)
    if (cur && found.id === cur.id) return cancelSwitch()
  }
  if (cur && cur.id === found.id) {
    if (source === 'scan' && props.scanToLogout) logout('scan')
    return
  }
  if (cur && props.confirmSwitch) {
    pending.value = found
    beep.play('warn')
    speak(t.value.switchTitle(cur.name, found.name), { politeness: 'assertive' })
    await nextTick()
    confirmBtn.value?.$el?.focus?.()
    return
  }
  login(found)
}

function acceptSwitch(): void {
  if (pending.value) login(pending.value)
}
function onEscape(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (!pending.value) return
  event.preventDefault()
  cancelSwitch()
}
function cancelSwitch(): void {
  pending.value = null
}
function submitManual(): void {
  void lookup(manualCode.value, 'manual')
}

useScanListener({
  onScan: (code) => void lookup(code, 'scan'),
  enabled: () => props.listen && !props.disabled,
  pattern: () => props.pattern,
})

// 閒置自動登出
const idleMs = Math.max(0, props.idleTimeout)
const idler = idleMs > 0 ? useIdle({ timeout: idleMs, sync: false, immediate: false }) : null
const clock = ref(Date.now())
let clockTimer: ReturnType<typeof setInterval> | undefined
watch(
  () => operator.value !== null,
  (inNow) => {
    if (!idler) return
    clearInterval(clockTimer)
    if (inNow) {
      idler.start()
      clock.value = Date.now()
      clockTimer = setInterval(() => (clock.value = Date.now()), 1000)
    } else {
      idler.stop()
    }
  },
  { immediate: true },
)
if (idler) {
  watch(idler.idle, (isIdle) => {
    if (isIdle && operator.value) logout('idle')
  })
}
const idleSeconds = computed(() => {
  if (!idler || !operator.value) return null
  const left = idleMs - (clock.value - idler.lastActive.value)
  return left <= 60_000 ? Math.max(0, Math.ceil(left / 1000)) : null
})
onBeforeUnmount(() => clearInterval(clockTimer))

defineExpose({
  /** 查詢並登入（等同刷卡 / 手動輸入） */
  lookup,
  login,
  logout,
  operator,
})
</script>
