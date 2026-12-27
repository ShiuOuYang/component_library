<template>
  <div
    role="group"
    :aria-label="t.label"
    class="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm sr-only-parent"
    data-refresh-control
  >
    <button
      type="button"
      class="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-stroke-default bg-surface-primary text-content-secondary shadow-sm transition-colors hover:bg-surface-secondary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:opacity-60"
      :aria-label="t.refresh"
      :title="t.refresh"
      v-disabled="props.disabled || loading"
      data-refresh-now
      @click="manualRefresh"
    >
      <ChptIcon :size="18" color="current" :class="loading ? 'motion-safe:animate-spin' : ''" aria-hidden="true">refresh</ChptIcon>
    </button>

    <span class="inline-flex min-w-0 items-center gap-1" :class="statusClass" data-refresh-status>
      <ChptIcon v-if="error" :size="16" color="current" class="shrink-0" aria-hidden="true">error</ChptIcon>
      <ChptIcon v-else-if="pausedBy" :size="16" color="current" class="shrink-0" aria-hidden="true">pause_circle</ChptIcon>
      <template v-if="loading && !lastUpdated">{{ t.updating }}</template>
      <template v-else-if="error">{{ autoInterval > 0 ? t.retrying : t.failed }}</template>
      <template v-else-if="pausedBy && autoInterval > 0">{{ t.paused[pausedBy] }}</template>
      <template v-else-if="lastUpdated">
        {{ t.updated }}{{ ' ' }}<ChptRelativeTime :value="lastUpdated" />
      </template>
      <template v-else>{{ t.never }}</template>
    </span>

    <label v-if="props.intervals.length > 1" class="inline-flex items-center gap-1.5 text-content-secondary">
      <span class="whitespace-nowrap">{{ t.auto }}</span>
      <select
        :value="autoInterval"
        v-controlled
        v-disabled="props.disabled"
        class="h-8 rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary shadow-sm focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus disabled:opacity-60 aria-disabled:opacity-60"
        data-refresh-interval
        @change="onIntervalChange"
      >
        <option v-for="ms in props.intervals" :key="ms" :value="ms">{{ intervalLabel(ms) }}</option>
      </select>
    </label>

    <span class="sr-only" aria-live="polite" data-refresh-live>{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRefreshControl — 自動更新控制
 *
 * 看板 / 監控頁右上角的「↻ 更新於 3 秒前 · 自動更新 [每 30 秒 ▾]」。
 * 背後是 usePolling：不重疊、分頁在背景或斷線時暫停、失敗時拉長間隔重試。
 * refresh 函式拿得到 AbortSignal，元件卸載時進行中的請求會被取消。
 */
import { computed, nextTick, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptRelativeTime from './ChptRelativeTime.vue'
import { vDisabled } from '../shared/disabled'
import { usePolling } from '../shared/usePolling'
import { readStoredString, writeStoredString } from '../shared/safeStorage'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vControlled } from '../shared/controlled'

interface ChptRefreshControlProps {
  /** 抓資料的函式（可以 async）；拿到 AbortSignal，丟錯算失敗 */
  refresh: (signal: AbortSignal | undefined) => unknown
  /** 自動更新間隔（毫秒，v-model:interval）；0 = 關閉。不綁時元件自己管 */
  interval?: number
  /** 可選的間隔（毫秒）；只有一個時不顯示選單 */
  intervals?: number[]
  /** 把使用者選的間隔記在 localStorage 的鍵 */
  persistKey?: string
  /** 一開始先抓一次 */
  immediate?: boolean
  /** 分頁在背景時暫停 */
  pauseWhenHidden?: boolean
  /** 斷線時暫停 */
  pauseWhenOffline?: boolean
  /** 失敗後間隔上限（毫秒） */
  maxBackoff?: number
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptRefreshControlProps>(), {
  interval: undefined,
  intervals: () => [0, 10_000, 30_000, 60_000, 300_000],
  persistKey: '',
  immediate: true,
  pauseWhenHidden: true,
  pauseWhenOffline: true,
  maxBackoff: 300_000,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:interval', ms: number): void
  /** 每次成功（帶 refresh 的回傳值） */
  (e: 'success', result: unknown): void
  (e: 'error', error: unknown): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.refreshControl)
useKeepFocus()

function initialInterval(): number {
  if (props.persistKey) {
    const stored = Number(readStoredString(props.persistKey))
    if (readStoredString(props.persistKey) !== null && Number.isFinite(stored) && props.intervals.includes(stored)) return stored
  }
  return props.interval ?? props.intervals.find((ms) => ms === 30_000) ?? props.intervals[0] ?? 0
}
/** 實際使用的間隔：受控時跟著父層；有記住的值時一開始以它為準並通知父層 */
const autoInterval = ref(initialInterval())
if (props.interval !== undefined && autoInterval.value !== props.interval) {
  void nextTick(() => emit('update:interval', autoInterval.value))
}
watch(
  () => props.interval,
  (v) => {
    if (v !== undefined) autoInterval.value = v
  },
)

function setAuto(ms: number): void {
  autoInterval.value = ms
  if (props.persistKey) writeStoredString(props.persistKey, String(ms))
  emit('update:interval', ms)
}
function onIntervalChange(e: Event): void {
  setAuto(Number((e.target as HTMLSelectElement).value))
}

function intervalLabel(ms: number): string {
  if (ms <= 0) return t.value.off
  return ms % 60_000 === 0 ? t.value.minutes(ms / 60_000) : t.value.seconds(Math.round(ms / 1000))
}

const announcement = ref('')
function say(text: string): void {
  announcement.value = ''
  void nextTick(() => {
    announcement.value = text
  })
}

const polling = usePolling((signal) => props.refresh(signal), {
  interval: () => (props.disabled ? 0 : autoInterval.value),
  immediate: props.immediate && !props.disabled,
  pauseWhenHidden: props.pauseWhenHidden,
  pauseWhenOffline: props.pauseWhenOffline,
  maxBackoff: props.maxBackoff,
  onSuccess: (r) => emit('success', r),
  onError: (e) => {
    emit('error', e)
    // 連續失敗只報讀第一次，不要每次重試都打斷
    if (polling.failures.value === 1 && !manual) say(t.value.failed)
  },
})
const { loading, lastUpdated, error, pausedBy } = polling

let manual = false
async function manualRefresh(): Promise<void> {
  manual = true
  const ok = await polling.refresh()
  manual = false
  say(ok ? t.value.refreshed : t.value.failed)
}

const statusClass = computed(() =>
  error.value ? 'text-danger-on-subtle' : pausedBy.value && autoInterval.value > 0 ? 'text-warning-on-subtle' : 'text-content-secondary',
)

defineExpose({
  /** 立刻更新一次 */
  refresh: () => polling.refresh(),
  pause: polling.pause,
  resume: polling.resume,
  loading,
  lastUpdated,
  error,
})
</script>
