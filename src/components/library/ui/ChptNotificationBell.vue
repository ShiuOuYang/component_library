<template>
  <ChptPopover
    :open="isOpen"
    :placement="props.placement"
    :width="props.width"
    :aria-label="t.title"
    :padded="false"
    v-bind="$attrs"
    data-notification-bell
    @update:open="setOpen"
  >
    <template #default="{ attrs }">
      <button
        v-bind="attrs"
        type="button"
        :aria-label="props.label || t.bell(unreadCount)"
        class="relative inline-flex size-9 items-center justify-center rounded-full text-content-secondary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        data-notification-trigger
      >
        <ChptIcon :size="22" color="current" aria-hidden="true">notifications</ChptIcon>
        <span
          v-if="unreadCount > 0"
          class="absolute -right-0.5 -top-0.5 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-danger-solid px-1 text-[0.6875rem] font-semibold leading-none text-white ring-2 ring-surface-primary"
          aria-hidden="true"
          data-notification-badge
        >{{ badgeText }}</span>
      </button>
    </template>

    <template #content>
      <div ref="panelBody" class="flex flex-col text-content-primary" data-fill data-notification-panel>
        <div class="flex items-center gap-2 border-b border-stroke-light px-3 py-2">
          <p class="flex-1 text-sm font-semibold text-content-primary">{{ t.title }}</p>
          <button
            v-if="unreadCount > 0"
            type="button"
            class="rounded px-1.5 py-0.5 text-xs text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
            data-notification-read-all
            @click="markAll"
          >{{ t.markAllRead }}</button>
        </div>
        <div class="px-3 pt-2">
          <ChptSegmented v-model="tab" size="xs" block :aria-label="t.filter" :options="tabOptions" data-notification-tabs />
        </div>

        <ul v-if="visibleItems.length" ref="list" class="mt-1 overflow-y-auto" :style="{ maxHeight: props.maxHeight }" data-notification-list>
          <template v-for="{ key, gap, row: item, index } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else
            class="relative"
            :data-notification-item="item.id"
            :data-read="!!item.read"
            :data-window-row="shown.long ? index : undefined"
            :aria-setsize="shown.long ? visibleItems.length : undefined"
            :aria-posinset="shown.long ? index + 1 : undefined"
          >
            <div class="flex gap-3 px-3 py-2.5" :class="item.read ? 'hover:bg-surface-secondary' : 'bg-accent-subtle hover:bg-accent-subtle-hover'">
              <span
                class="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full"
                :class="TONE[item.tone ?? 'info']"
                aria-hidden="true"
              >
                <ChptIcon :size="18" color="current">{{ item.icon || ICON[item.tone ?? 'info'] }}</ChptIcon>
              </span>
              <!-- 整列可點：按鈕的 ::after 蓋滿整列；「標示為已讀」墊高在上面，兩個仍是各自的按鈕 -->
              <button
                type="button"
                class="min-w-0 flex-1 text-left after:absolute after:inset-0 after:content-[''] focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-stroke-focus"
                data-notification-open
                @click="select(item)"
              >
                <slot name="item" :item="item">
                  <span v-if="!item.read" class="sr-only">{{ t.unreadPrefix }}</span>
                  <span class="block text-sm text-content-primary" :class="item.read ? '' : 'font-semibold'">{{ item.title }}</span>
                  <span v-if="item.body" class="mt-0.5 line-clamp-2 block text-xs text-content-secondary">{{ item.body }}</span>
                  <ChptRelativeTime v-if="item.time !== undefined" :value="item.time" :now="props.now" class="mt-1 block text-xs text-content-secondary" />
                </slot>
              </button>
              <div class="flex w-6 shrink-0 flex-col items-center">
                <button
                  v-if="!item.read"
                  type="button"
                  :aria-label="t.markRead(item.title)"
                  :title="t.markRead(item.title)"
                  class="touch-target-sm group relative z-10 inline-flex size-6 items-center justify-center rounded-full hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                  data-notification-mark
                  @click="markOne(item)"
                >
                  <!-- 平常是未讀的藍點，滑過才換成打勾；沒有滑鼠時直接是打勾，才看得出來可以按 -->
                  <span class="size-2 rounded-full bg-accent-solid group-hover:hidden group-focus-visible:hidden no-hover:hidden" aria-hidden="true"></span>
                  <!-- ChptIcon 自帶 display，顯示 / 隱藏要放在外層 -->
                  <span class="hidden text-content-secondary group-hover:inline-flex group-focus-visible:inline-flex no-hover:inline-flex" aria-hidden="true">
                    <ChptIcon :size="16" color="current">done</ChptIcon>
                  </span>
                </button>
              </div>
            </div>
          </li>
          </template>
        </ul>
        <div v-else class="px-3 py-8 text-center text-sm text-content-secondary" data-notification-empty>
          <slot name="empty" :tab="tab">{{ tab === 'unread' ? t.emptyUnread : t.empty }}</slot>
        </div>

        <div v-if="$slots.footer" class="border-t border-stroke-light px-3 py-2 text-sm">
          <slot name="footer" :close="close"></slot>
        </div>
      </div>
    </template>
  </ChptPopover>
  <span v-if="props.announce" class="sr-only fixed" aria-live="polite" data-notification-live>{{ announcement }}</span>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptPopover from './ChptPopover.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptRelativeTime from './ChptRelativeTime.vue'
import { useLocale } from '../shared/config'
import type { TimeInput } from '../shared/relativeTime'
import { useRowWindow } from '../shared/useRowWindow'

/**
 * ChptNotificationBell（CHPT 主題） - 通知中心
 *
 * 頁首的鈴鐺：徽章顯示未讀數，點開是通知清單（全部 / 未讀）。
 * 元件不保存已讀狀態：標示已讀時送 read / read-all，由父層更新 items（通常同時呼叫 API）。
 *
 * - 點通知送 select（未讀的同時送 read）；每則未讀有「標示為已讀」，標頭有「全部標示為已讀」
 * - 鈴鐺的名稱含未讀數（「通知，3 則未讀」），徽章本身對報讀器隱藏
 * - 新通知進來時禮貌報讀（「新通知：…」或「3 則新通知」）；載入時的既有通知不報讀
 * - 標示已讀後按鈕消失，焦點移到同一則（或下一則）通知，不會掉回頁面最上方
 */

export interface NotificationBellItem {
  id: string | number
  title: string
  body?: string
  /** 時間（Date、毫秒或 ISO 字串），顯示成相對時間 */
  time?: TimeInput
  read?: boolean
  /** 語氣：決定圖示與顏色 */
  tone?: 'info' | 'success' | 'warning' | 'danger'
  /** 自訂圖示（Material Symbols） */
  icon?: string
}

interface ChptNotificationBellProps {
  items: NotificationBellItem[]
  /** 鈴鐺的無障礙名稱（預設「通知，N 則未讀」） */
  label?: string
  /** 徽章上限，超過顯示「99+」 */
  max?: number
  /** 面板寬度 */
  width?: string
  /** 清單最大高度（超過捲動） */
  maxHeight?: string
  placement?: 'bottom-end' | 'bottom-start' | 'bottom'
  /** v-model:open */
  open?: boolean
  /** v-model:tab */
  tab?: 'all' | 'unread'
  /** 點未讀通知時同時送 read */
  markReadOnSelect?: boolean
  /** 新通知進來時報讀 */
  announce?: boolean
  /** 相對時間的「現在」（測試或伺服器時間校正用） */
  now?: TimeInput | null
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ChptNotificationBellProps>(), {
  label: '',
  max: 99,
  width: 'min(22rem, calc(100vw - 1rem))',
  maxHeight: '24rem',
  placement: 'bottom-end',
  open: undefined,
  tab: undefined,
  markReadOnSelect: true,
  announce: true,
  now: undefined,
})

const emit = defineEmits<{
  /** 點了某則通知 */
  (e: 'select', item: NotificationBellItem): void
  /** 這些通知要標示為已讀 */
  (e: 'read', ids: (string | number)[]): void
  /** 全部標示為已讀（ids 為目前所有未讀） */
  (e: 'read-all', ids: (string | number)[]): void
  (e: 'update:open', open: boolean): void
  (e: 'update:tab', tab: 'all' | 'unread'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.notificationBell)

const TONE = {
  info: 'bg-info-subtle text-info-on-subtle',
  success: 'bg-success-subtle text-success-on-subtle',
  warning: 'bg-warning-subtle text-warning-on-subtle',
  danger: 'bg-danger-subtle text-danger-on-subtle',
} as const
const ICON = { info: 'info', success: 'check_circle', warning: 'warning', danger: 'error' } as const

// ---- 開關 / 頁籤（可受控） ----
const innerOpen = ref(false)
const isOpen = computed(() => props.open ?? innerOpen.value)
function setOpen(v: boolean): void {
  innerOpen.value = v
  emit('update:open', v)
}
function close(): void {
  setOpen(false)
}

const innerTab = ref<'all' | 'unread'>('all')
const tab = computed<'all' | 'unread'>({
  get: () => props.tab ?? innerTab.value,
  set: (v) => {
    innerTab.value = v
    emit('update:tab', v)
  },
})

const unread = computed(() => props.items.filter((i) => !i.read))
const unreadCount = computed(() => unread.value.length)
const badgeText = computed(() => (unreadCount.value > props.max ? `${props.max}+` : String(unreadCount.value)))
const visibleItems = computed(() => (tab.value === 'unread' ? unread.value : props.items))
const tabOptions = computed(() => [
  { label: t.value.all, value: 'all' },
  { label: unreadCount.value ? `${t.value.unread} ${unreadCount.value}` : t.value.unread, value: 'unread' },
])

// ---- 動作 ----
const panelBody = useTemplateRef<HTMLElement>('panelBody')
const list = useTemplateRef<HTMLElement>('list')
/** ✅ 累積上百則時只畫看得到的附近；第一則一定在，「全部標示為已讀」之後焦點要回到那裡 */
const shown = useRowWindow({
  rows: () => visibleItems.value,
  keyOf: (item) => item.id,
  box: () => list.value,
  estimate: (item) => 40 + (item.body ? 34 : 0) + (item.time !== undefined ? 20 : 0),
  keep: () => [0],
})

/** 標示已讀後按鈕會消失（未讀頁籤連整則都消失）：把焦點放到同一則或原位置的下一則 */
async function refocus(id: string | number, index: number): Promise<void> {
  await nextTick()
  const body = panelBody.value
  if (!body) return
  const items = visibleItems.value
  const next = items.find((i) => i.id === id) ?? items[Math.min(index, items.length - 1)]
  const rows = Array.from(body.querySelectorAll<HTMLElement>('[data-notification-item]'))
  const target = next && rows.find((r) => r.dataset.notificationItem === String(next.id))
  const btn = target?.querySelector<HTMLElement>('[data-notification-open]') ?? body.querySelector<HTMLElement>('[data-notification-tabs] [tabindex="0"], [data-notification-tabs] button, [data-notification-tabs] input')
  btn?.focus()
}

function markOne(item: NotificationBellItem): void {
  const index = visibleItems.value.indexOf(item)
  emit('read', [item.id])
  void refocus(item.id, index)
}
function markAll(): void {
  const ids = unread.value.map((i) => i.id)
  if (!ids.length) return
  emit('read-all', ids)
  void refocus(visibleItems.value[0]?.id ?? '', 0)
}
function select(item: NotificationBellItem): void {
  if (!item.read && props.markReadOnSelect) emit('read', [item.id])
  emit('select', item)
}

// ---- 新通知報讀 ----
const announcement = ref('')
const seen = new Set(props.items.map((i) => i.id))
watch(
  () => props.items.map((i) => i.id),
  () => {
    const fresh = props.items.filter((i) => !seen.has(i.id))
    for (const i of props.items) seen.add(i.id)
    const newUnread = fresh.filter((i) => !i.read)
    if (!newUnread.length) return
    announcement.value = newUnread.length === 1 ? t.value.newOne(newUnread[0].title) : t.value.newMany(newUnread.length)
  },
)

defineExpose({ open: () => setOpen(true), close, unreadCount })
</script>
