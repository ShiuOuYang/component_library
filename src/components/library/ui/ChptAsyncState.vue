<template>
  <div
    class="relative"
    :style="props.minHeight ? { minHeight: props.minHeight } : undefined"
    :aria-busy="loading ? 'true' : undefined"
    :data-async-status="status"
    data-async-state
  >
    <!-- 已有資料、重新載入中：保留畫面，頂端細進度條 -->
    <div
      v-if="refreshing"
      class="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden rounded-full bg-accent-subtle"
      role="progressbar"
      :aria-label="t.refreshing"
      data-async-refreshing
    >
      <div class="async-bar h-full w-1/3 bg-accent" />
    </div>

    <template v-if="status === 'loading'">
      <slot name="loading">
        <ChptSkeleton loading :rows="props.skeletonRows" :row-width="[100, 92, 76, 88, 64]" full-width />
      </slot>
    </template>

    <template v-else-if="status === 'error'">
      <slot name="error" :error="error" :retry="retry">
        <ChptResult status="error" compact :title="props.errorTitle || t.errorTitle" :sub-title="errorText" data-async-error>
          <template v-if="retry" #extra>
            <ChptButton type="button" size="sm" icon="refresh" is-outline data-async-retry @click="retry()">{{ t.retry }}</ChptButton>
          </template>
        </ChptResult>
      </slot>
    </template>

    <template v-else-if="status === 'empty'">
      <slot name="empty" :retry="retry">
        <ChptEmpty :icon="props.emptyIcon" :title="props.emptyTitle || t.emptyTitle" :description="props.emptyDescription" full-width data-async-empty />
      </slot>
    </template>

    <slot v-else-if="status === 'success'" :data="data" :refreshing="refreshing" />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptAsyncState — 非同步區塊的四種狀態
 *
 * 搭配 useAsync：`<ChptAsyncState :state="orders">`，或自己給 loading / error / empty。
 * - 第一次載入：骨架（#loading 可換）
 * - 失敗：錯誤訊息 + 重試（#error 可換；有 retry 才有重試鈕）
 * - 載入完沒資料：空狀態（#empty 可換）
 * - 有資料：預設插槽拿到 data；重新載入時保留畫面，頂端顯示細進度條，aria-busy
 */
import { computed } from 'vue'
import ChptSkeleton from './ChptSkeleton.vue'
import ChptResult from './ChptResult.vue'
import ChptEmpty from './ChptEmpty.vue'
import ChptButton from './ChptButton.vue'
import { isEmptyData, type AsyncStatus } from '../shared/useAsync'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/** useAsync 回傳值裡用得到的部分（也可以自己組） */
export interface AsyncStateSource {
  status: { value: AsyncStatus }
  data: { value: unknown }
  error: { value: unknown }
  refreshing: { value: boolean }
  reload?: () => unknown
}

interface ChptAsyncStateProps {
  /** useAsync 的回傳值 */
  state?: AsyncStateSource
  /** 不用 useAsync 時：載入中 */
  loading?: boolean
  /** 不用 useAsync 時：錯誤（有值就顯示錯誤） */
  error?: unknown
  /** 不用 useAsync 時：資料 */
  data?: unknown
  /** 不用 useAsync 時：是否為空；不給時依 data 判斷（null / 空陣列 / items 為空） */
  empty?: boolean
  /** 重試；給 state 時預設是 state.reload */
  retry?: () => unknown
  /** 骨架列數 */
  skeletonRows?: number
  /** 最小高度（CSS），避免狀態切換時版面跳動 */
  minHeight?: string
  errorTitle?: string
  emptyTitle?: string
  emptyDescription?: string
  emptyIcon?: string
}

const props = withDefaults(defineProps<ChptAsyncStateProps>(), {
  state: undefined,
  loading: false,
  error: undefined,
  data: undefined,
  empty: undefined,
  retry: undefined,
  skeletonRows: 4,
  minHeight: '',
  errorTitle: '',
  emptyTitle: '',
  emptyDescription: '',
  emptyIcon: 'inbox',
})

const i18n = useLocale()
const t = computed(() => i18n.value.asyncState)
useKeepFocus()

const data = computed(() => (props.state ? props.state.data.value : props.data))
const error = computed(() => (props.state ? props.state.error.value : props.error))
const refreshing = computed(() => (props.state ? props.state.refreshing.value : props.loading && props.data !== undefined && !props.error))
const loading = computed(() => (props.state ? props.state.status.value === 'loading' || props.state.refreshing.value : props.loading))

const status = computed<AsyncStatus>(() => {
  if (props.state) return props.state.status.value
  if (props.loading && (props.data === undefined || props.error)) return 'loading'
  if (props.error) return 'error'
  if (props.data === undefined && props.empty === undefined) return 'idle'
  return (props.empty ?? isEmptyData(props.data)) ? 'empty' : 'success'
})

const retry = computed(() => props.retry ?? (props.state?.reload ? () => props.state!.reload!() : undefined))

const errorText = computed(() => {
  const e = error.value
  if (!e) return ''
  if (typeof e === 'string') return e
  if (e instanceof Error) return e.message
  const msg = (e as { message?: unknown }).message
  return typeof msg === 'string' ? msg : ''
})
</script>

<style scoped>
@keyframes async-bar {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(300%); }
}
@media (prefers-reduced-motion: no-preference) {
  .async-bar { animation: async-bar 1.1s ease-in-out infinite; }
}
</style>
