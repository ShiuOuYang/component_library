<template>
  <span
    class="inline-flex max-w-full items-center gap-1.5 sr-only-parent"
    :class="props.size === 'sm' ? 'text-xs' : 'text-sm'"
    data-save-status
    :data-status="status"
  >
    <template v-if="visible">
      <span class="inline-flex min-w-0 items-center gap-1" :class="TONE[status]" :title="status === 'error' ? errorText : undefined" data-save-status-text>
        <ChptIcon
          :size="props.size === 'sm' ? 14 : 16"
          color="current"
          class="shrink-0"
          :class="status === 'saving' ? 'motion-safe:animate-spin' : ''"
          aria-hidden="true"
          >{{ ICON[status] }}</ChptIcon
        >
        <span class="truncate">{{ label }}</span>
        <template v-if="status === 'saved' && savedAt !== null">
          <span aria-hidden="true">{{ t.sep.trim() }}</span>
          <ChptRelativeTime :value="savedAt" />
        </template>
      </span>
      <button
        v-if="status === 'error' && props.retryable"
        type="button"
        class="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1 font-medium text-accent underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
        data-save-status-retry
        @click="onRetry"
      >
        <ChptIcon :size="props.size === 'sm' ? 14 : 16" color="current" aria-hidden="true">refresh</ChptIcon>
        {{ t.retry }}
      </button>
    </template>
    <!-- 報讀區一直掛著：只報失敗、離線、恢復；「儲存中」「已儲存」每隔幾秒就變，不打斷螢幕閱讀器 -->
    <span class="sr-only" aria-live="polite" data-save-status-live>{{ announce }}</span>
  </span>
</template>

<script setup lang="ts">
/**
 * ChptSaveStatus — 自動儲存狀態
 *
 * 放在表單標題列或編輯器工具列旁，告訴使用者「改的東西存了沒」：
 * ```vue
 * <ChptSaveStatus :state="useAutosave(() => form, saveDraft)" />
 * ```
 * - 尚未儲存 / 儲存中（轉圈）/ 已儲存 · 3 分鐘前 / 儲存失敗＋重試 / 離線中
 * - 沒有變更也還沒存過（idle）時不顯示，可用 showIdle 改成顯示
 * - 失敗時滑過顯示錯誤訊息；按「重試」呼叫 state.retry 並送出 retry 事件
 * - 螢幕閱讀器只報讀失敗、離線，以及從失敗 / 離線恢復成已儲存
 * - 不用 useAutosave 時可以直接給 status / savedAt / error
 */
import { computed, isRef, nextTick, ref, unref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptRelativeTime from './ChptRelativeTime.vue'
import { useLocale } from '../shared/config'
import { toTime, type TimeInput } from '../shared/relativeTime'
import type { AutosaveStatus, SaveStatusSource } from '../shared/useAutosave'
import { useKeepFocus } from '../shared/useKeepFocus'

defineOptions({ name: 'ChptSaveStatus' })

const props = withDefaults(
  defineProps<{
    /** useAutosave 的回傳值（或同樣形狀的物件） */
    state?: SaveStatusSource | null
    /** 不用 state 時直接給狀態 */
    status?: AutosaveStatus
    /** 最後儲存時間（不用 state 時） */
    savedAt?: TimeInput | null
    /** 錯誤（不用 state 時）；Error 取 message 顯示在提示 */
    error?: unknown
    /** 沒有變更也還沒存過時也顯示（顯示「已儲存」） */
    showIdle?: boolean
    /** 失敗時顯示「重試」按鈕 */
    retryable?: boolean
    size?: 'sm' | 'md'
  }>(),
  { state: null, status: 'idle', savedAt: null, error: undefined, showIdle: false, retryable: true, size: 'md' },
)

const emit = defineEmits<{
  /** 按下「重試」 */
  (e: 'retry'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.saveStatus)
useKeepFocus()

const status = computed<AutosaveStatus>(() => (props.state ? unref(props.state.status) : props.status))
const savedAt = computed<number | null>(() => {
  const raw = props.state ? unref(props.state.lastSavedAt ?? null) : props.savedAt
  if (raw === null || raw === undefined) return null
  const ms = toTime(raw)
  return Number.isFinite(ms) ? ms : null
})
const error = computed<unknown>(() => {
  const raw = props.state ? props.state.error : props.error
  return isRef(raw) ? raw.value : raw
})
const visible = computed(() => status.value !== 'idle' || props.showIdle)
const errorMessage = computed(() => {
  const e = error.value
  if (!e) return ''
  if (typeof e === 'string') return e
  if (e instanceof Error) return e.message
  const msg = (e as { message?: unknown }).message
  return typeof msg === 'string' ? msg : ''
})
const errorText = computed(() => (errorMessage.value ? t.value.errorWith(errorMessage.value) : t.value.error))

const label = computed(() => {
  switch (status.value) {
    case 'pending':
      return t.value.pending
    case 'saving':
      return t.value.saving
    case 'error':
      return t.value.error
    case 'offline':
      return t.value.offline
    default:
      return t.value.saved
  }
})

const ICON: Record<AutosaveStatus, string> = {
  idle: 'cloud_done',
  pending: 'edit',
  saving: 'progress_activity',
  saved: 'cloud_done',
  error: 'error',
  offline: 'cloud_off',
}
const TONE: Record<AutosaveStatus, string> = {
  idle: 'text-content-tertiary',
  pending: 'text-content-tertiary',
  saving: 'text-content-tertiary',
  saved: 'text-content-tertiary',
  error: 'text-danger',
  offline: 'text-warning-on-subtle',
}

function onRetry(): void {
  void props.state?.retry?.()
  emit('retry')
}

// ---- 報讀 ----
const announce = ref('')
let troubled = false
function say(text: string): void {
  // 先清空再設定：同一句話連續出現也會再報讀一次
  announce.value = ''
  void nextTick(() => {
    announce.value = text
  })
}
watch(status, (now) => {
  if (now === 'error') {
    troubled = true
    say(errorText.value)
  } else if (now === 'offline') {
    troubled = true
    say(t.value.offline)
  } else if (now === 'saved' && troubled) {
    troubled = false
    say(t.value.saved)
  }
})
</script>
