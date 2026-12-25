<template>
  <ChptPopover
    :open="isOpen"
    :placement="props.placement"
    :width="props.width"
    :aria-label="t.title"
    :padded="false"
    v-bind="$attrs"
    data-sync-queue
    @update:open="setOpen"
  >
    <template #default="{ attrs }">
      <button
        v-show="!hidden"
        v-bind="attrs"
        type="button"
        :aria-label="props.label || triggerLabel"
        :title="triggerLabel"
        class="relative inline-flex size-9 items-center justify-center rounded-full transition-colors hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="state === 'failed' ? 'text-danger' : state === 'offline' ? 'text-warning' : 'text-content-secondary hover:text-content-primary'"
        :data-state="state"
        data-sync-trigger
      >
        <ChptIcon :size="22" color="current" aria-hidden="true" :class="state === 'sending' ? 'motion-safe:animate-spin' : ''">{{ ICON[state] }}</ChptIcon>
        <span
          v-if="total > 0"
          class="absolute -right-0.5 -top-0.5 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1 text-[0.6875rem] font-semibold leading-none text-white ring-2 ring-surface-primary"
          :class="failed ? 'bg-danger-solid' : 'bg-accent-solid'"
          aria-hidden="true"
          data-sync-badge
        >{{ total > props.max ? `${props.max}+` : total }}</span>
      </button>
    </template>

    <template #content>
      <div ref="panel" class="flex flex-col" data-fill data-sync-panel>
        <div class="border-b border-stroke-light px-3 py-2">
          <p class="text-sm font-semibold text-content-primary">{{ t.title }}</p>
          <p
            v-if="!online"
            class="mt-1.5 flex items-start gap-1.5 rounded-md bg-warning-subtle px-2 py-1.5 text-xs text-warning-on-subtle"
            data-sync-offline
          >
            <ChptIcon :size="16" color="current" aria-hidden="true">cloud_off</ChptIcon>
            <span>{{ t.offline }}</span>
          </p>
        </div>

        <ul v-if="rows.length" class="overflow-y-auto" :style="{ maxHeight: props.maxHeight }" data-sync-list>
          <li
            v-for="row in rows"
            :key="row.item.id"
            class="border-b border-stroke-light px-3 py-2 last:border-0"
            :data-sync-item="row.item.id"
            :data-status="row.item.status"
          >
            <div class="flex items-start gap-2">
              <span class="mt-0.5 inline-flex shrink-0" :class="row.tone" aria-hidden="true">
                <ChptIcon :size="18" color="current">{{ row.icon }}</ChptIcon>
              </span>
              <div class="min-w-0 flex-1">
                <p class="truncate text-sm text-content-primary" :title="row.label">{{ row.label }}</p>
                <p class="text-xs" :class="row.item.status === 'failed' ? 'text-danger' : 'text-content-secondary'" data-sync-status>
                  {{ row.status }}
                </p>
              </div>
              <div v-if="row.canRetry" class="flex shrink-0 items-center">
                <button
                  type="button"
                  class="inline-flex size-7 items-center justify-center rounded text-content-secondary hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-50 aria-disabled:opacity-50"
                  :aria-label="t.retryItem(row.label)"
                  :title="t.retry"
                  v-disabled="!online"
                  data-sync-retry
                  @click="queue.retry(row.item.id)"
                >
                  <ChptIcon :size="18" color="current">refresh</ChptIcon>
                </button>
                <button
                  v-if="row.item.status === 'failed'"
                  type="button"
                  class="inline-flex size-7 items-center justify-center rounded text-content-secondary hover:bg-surface-tertiary hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                  :aria-label="t.removeItem(row.label)"
                  :title="t.remove"
                  :aria-expanded="confirming === row.item.id"
                  data-sync-remove
                  @click="confirming = confirming === row.item.id ? null : row.item.id"
                >
                  <ChptIcon :size="18" color="current">delete</ChptIcon>
                </button>
              </div>
            </div>
            <div v-if="confirming === row.item.id" class="mt-2 rounded-md bg-danger-subtle p-2 text-xs text-danger-on-subtle" data-sync-confirm>
              <p>{{ t.confirmRemove(row.label) }}</p>
              <div class="mt-2 flex justify-end gap-2">
                <ChptButton size="2xs" is-outline color="secondary" @click="confirming = null">{{ t.cancel }}</ChptButton>
                <ChptButton size="2xs" color="danger" data-sync-confirm-remove @click="removeItem(row.item.id)">{{ t.remove }}</ChptButton>
              </div>
            </div>
          </li>
        </ul>
        <p v-else class="px-3 py-8 text-center text-sm text-content-secondary" data-sync-empty>{{ t.empty }}</p>

        <div v-if="confirmingClear" class="border-t border-stroke-light bg-danger-subtle px-3 py-2 text-xs text-danger-on-subtle" data-sync-confirm-clear>
          <p>{{ t.confirmClear(failed) }}</p>
          <div class="mt-2 flex justify-end gap-2">
            <ChptButton size="2xs" is-outline color="secondary" @click="confirmingClear = false">{{ t.cancel }}</ChptButton>
            <ChptButton size="2xs" color="danger" data-sync-clear-confirm @click="clearFailed">{{ t.clearFailed }}</ChptButton>
          </div>
        </div>
        <div v-if="rows.length" class="flex flex-wrap items-center justify-end gap-2 border-t border-stroke-light px-3 py-2">
          <ChptButton v-if="failed" size="xs" is-outline color="secondary" icon="delete_sweep" data-sync-clear @click="confirmingClear = !confirmingClear">
            {{ t.clearFailed }}
          </ChptButton>
          <ChptButton v-if="failed" size="xs" is-outline icon="refresh" :disabled="!online" data-sync-retry-all @click="queue.retry()">
            {{ t.retryAll }}
          </ChptButton>
          <ChptButton v-if="pending" size="xs" icon="cloud_upload" :disabled="!online || flushing" data-sync-flush @click="queue.flush()">
            {{ t.flush }}
          </ChptButton>
        </div>
      </div>
    </template>
  </ChptPopover>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptPopover from './ChptPopover.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import type { OfflineQueueItem, UseOfflineQueueReturn } from '../shared/useOfflineQueue'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptSyncQueue（CHPT 主題） - 離線佇列狀態
 *
 * 頁首的雲朵按鈕，搭配 useOfflineQueue：徽章是還沒送出的筆數，點開列出每一筆的狀態。
 * - 圖示：全部已上傳 / 待上傳 / 上傳中（旋轉，減少動態時不轉）/ 離線 / 有失敗（紅色）
 * - 等待重試的顯示倒數秒數，可以按重試提前送；失敗的顯示原因，可重試或移除（移除要在同一列再確認一次）
 * - 「立即上傳」「全部重試」「清除失敗項目」
 * - 有新的失敗時報讀；離線期間累積的資料全部送出後報讀「已全部送出」
 */

export type SyncQueueSource = Pick<
  UseOfflineQueueReturn<unknown>,
  'pendingCount' | 'failedCount' | 'flushing' | 'online' | 'flush' | 'retry' | 'remove' | 'clearFailed'
> & {
  items: { readonly value: readonly OfflineQueueItem<unknown>[] }
}

type SyncState = 'idle' | 'pending' | 'sending' | 'offline' | 'failed'

interface ChptSyncQueueProps {
  /** useOfflineQueue() 的回傳值 */
  queue: SyncQueueSource
  /** 每一筆顯示的名稱；預設用 enqueue 時的 label，沒有時「第 N 筆」 */
  itemLabel?: (item: OfflineQueueItem<unknown>, index: number) => string
  /** 按鈕的無障礙名稱（預設依狀態：「離線中，3 筆待上傳」） */
  label?: string
  /** 佇列是空的而且在線時隱藏按鈕 */
  hideWhenEmpty?: boolean
  /** 徽章上限 */
  max?: number
  width?: string
  maxHeight?: string
  placement?: 'bottom-end' | 'bottom-start' | 'bottom'
  /** 失敗、全部送出時報讀 */
  announce?: boolean
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ChptSyncQueueProps>(), {
  itemLabel: undefined,
  label: '',
  hideWhenEmpty: false,
  max: 99,
  width: 'min(22rem, calc(100vw - 1rem))',
  maxHeight: '20rem',
  placement: 'bottom-end',
  announce: true,
})

const i18n = useLocale()
const t = computed(() => i18n.value.offlineQueue)
useKeepFocus()

const ICON: Record<SyncState, string> = {
  idle: 'cloud_done',
  pending: 'cloud_upload',
  sending: 'sync',
  offline: 'cloud_off',
  failed: 'sync_problem',
}

const items = computed(() => props.queue.items.value)
const pending = computed(() => props.queue.pendingCount.value)
const failed = computed(() => props.queue.failedCount.value)
const online = computed(() => props.queue.online.value)
const flushing = computed(() => props.queue.flushing.value)
const total = computed(() => pending.value + failed.value)

const state = computed<SyncState>(() => {
  if (failed.value) return 'failed'
  if (!online.value) return 'offline'
  if (flushing.value && pending.value) return 'sending'
  if (pending.value) return 'pending'
  return 'idle'
})
const hidden = computed(() => props.hideWhenEmpty && online.value && total.value === 0)
const triggerLabel = computed(() => t.value.trigger(pending.value, failed.value, !online.value))

// ---- 開關 ----
const isOpen = ref(false)
const confirming = ref<string | null>(null)
const confirmingClear = ref(false)
function setOpen(v: boolean): void {
  isOpen.value = v
  if (!v) {
    confirming.value = null
    confirmingClear.value = false
  }
}

// ---- 等待重試的倒數：面板開著才每秒更新 ----
const now = ref(Date.now())
let ticker: ReturnType<typeof setInterval> | undefined
watch(
  [isOpen, () => items.value.some((it) => it.status === 'pending' && it.nextAttemptAt > 0)],
  ([open, delayed]) => {
    clearInterval(ticker)
    ticker = undefined
    now.value = Date.now()
    if (open && delayed) ticker = setInterval(() => (now.value = Date.now()), 1000)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(ticker))

const rows = computed(() =>
  items.value.map((item, index) => {
    const label = props.itemLabel?.(item, index) || item.label || t.value.untitled(index + 1)
    const waiting = item.status === 'pending' && item.nextAttemptAt > now.value
    let status: string
    let icon: string
    let tone: string
    if (item.status === 'failed') {
      status = [t.value.failed, item.error].filter(Boolean).join(' · ')
      icon = 'error'
      tone = 'text-danger'
    } else if (item.status === 'sending') {
      status = t.value.sending
      icon = 'sync'
      tone = 'text-accent'
    } else if (waiting) {
      const sec = Math.max(1, Math.ceil((item.nextAttemptAt - now.value) / 1000))
      status = [t.value.retryIn(sec), t.value.attempts(item.attempts), item.error].filter(Boolean).join(' · ')
      icon = 'schedule'
      tone = 'text-warning'
    } else {
      status = t.value.pending
      icon = 'cloud_upload'
      tone = 'text-content-tertiary'
    }
    return { item, label, status, icon, tone, canRetry: item.status === 'failed' || waiting }
  }),
)
function removeItem(id: string): void {
  props.queue.remove(id)
  confirming.value = null
}
function clearFailed(): void {
  props.queue.clearFailed()
  confirmingClear.value = false
}

// 確認中的項目已經不在（重試成功、其他分頁移除）時收起確認
watch(items, (list) => {
  if (confirming.value && !list.some((it) => it.id === confirming.value && it.status === 'failed')) confirming.value = null
  if (!list.some((it) => it.status === 'failed')) confirmingClear.value = false
})

// ---- 報讀 ----
watch(failed, (n, old) => {
  if (props.announce && n > old) speak(t.value.failedAnnounce(n - old), { politeness: 'assertive' })
})
// 待上傳的都送完了（而且沒有失敗的）
watch(pending, (n, old) => {
  if (props.announce && n === 0 && old > 0 && failed.value === 0 && online.value) speak(t.value.allSent)
})
</script>
