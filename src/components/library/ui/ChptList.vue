<template>
  <div
    class="chpt-list rounded-lg bg-surface-primary text-content-primary sr-only-parent"
    :class="props.bordered ? 'border border-stroke-light' : ''"
    :aria-busy="props.loading || undefined"
  >
    <div v-if="$slots.header || props.header" class="border-b border-stroke-light px-4 py-3 text-sm font-semibold text-content-primary">
      <slot name="header">{{ props.header }}</slot>
    </div>

    <!-- 第一次載入：骨架 -->
    <div v-if="props.loading && !props.items.length" class="space-y-3 px-4 py-4" role="status" :aria-label="config.locale.loading">
      <div v-for="i in 3" :key="i" class="flex items-center gap-3" aria-hidden="true">
        <div v-if="hasAvatar" class="h-10 w-10 shrink-0 animate-pulse rounded-full bg-surface-tertiary"></div>
        <div class="flex-1 space-y-2">
          <div class="h-3 w-1/3 animate-pulse rounded bg-surface-tertiary"></div>
          <div class="h-3 w-2/3 animate-pulse rounded bg-surface-tertiary"></div>
        </div>
      </div>
    </div>

    <!-- 第一頁就失敗 -->
    <div v-else-if="!props.items.length && hasError" class="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm" data-list-error>
      <span class="text-danger">{{ t.list.failed }}</span>
      <button type="button" :class="LINK_BUTTON" @click="requestMore">{{ t.list.retry }}</button>
    </div>

    <!-- 空狀態 -->
    <div v-else-if="!props.items.length" class="px-4 py-8 text-center text-sm text-content-tertiary">
      <slot name="empty">{{ props.emptyText ?? config.locale.empty }}</slot>
    </div>

    <ul
      v-else
      ref="listRef"
      role="list"
      tabindex="-1"
      class="focus:outline-none"
      :class="[props.split ? 'divide-y divide-stroke-light' : '', props.grid ? 'grid gap-3 p-3' : '']"
      :style="props.grid ? { gridTemplateColumns: `repeat(auto-fill, minmax(${props.grid}px, 1fr))` } : undefined"
    >
      <li
        v-for="(item, index) in props.items"
        :key="keys[index]"
        :tabindex="index === landing ? -1 : undefined"
        class="focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stroke-focus"
        :class="[paddingClass, props.grid ? 'rounded-lg border border-stroke-light' : '']"
      >
        <slot :item="item" :index="index">
          <!-- 預設版面：頭像 / 標題 + 說明 / 右側補充 -->
          <div class="flex items-start gap-3">
            <img
              v-if="field(item, 'avatar')"
              :src="String(field(item, 'avatar'))"
              alt=""
              class="h-10 w-10 shrink-0 rounded-full object-cover"
            />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-content-primary">{{ field(item, 'title') }}</p>
              <p v-if="field(item, 'description')" class="mt-0.5 text-sm text-content-secondary">{{ field(item, 'description') }}</p>
            </div>
            <div v-if="field(item, 'extra') || $slots.actions" class="flex shrink-0 items-center gap-2 text-sm text-content-tertiary">
              <span v-if="field(item, 'extra')">{{ field(item, 'extra') }}</span>
              <slot name="actions" :item="item" :index="index" />
            </div>
          </div>
        </slot>
      </li>
    </ul>

    <!-- 載入更多：按鈕（預設）或捲到底自動載入（infinite） -->
    <div v-if="props.items.length && (props.hasMore || props.loading || hasError || props.showEnd)" ref="footerRef" class="border-t border-stroke-light px-4 py-2 text-center">
      <span v-if="props.loading" class="inline-flex items-center gap-2 text-sm text-content-tertiary" role="status">
        <span class="h-4 w-4 animate-spin rounded-full border-2 border-stroke-default border-t-accent-solid" aria-hidden="true"></span>
        {{ config.locale.loading }}
      </span>
      <!-- 失敗：停在這裡等使用者按重試（infinite 也不再自動打） -->
      <span v-else-if="hasError" class="inline-flex flex-wrap items-center justify-center gap-2 text-sm" data-list-error>
        <span class="text-danger">{{ t.list.failed }}</span>
        <button type="button" :class="LINK_BUTTON" @click="requestMore">{{ t.list.retry }}</button>
      </span>
      <span v-else-if="!props.hasMore" class="text-sm text-content-tertiary" data-list-end>{{ t.list.end(props.items.length) }}</span>
      <button v-else-if="!props.infinite" type="button" :class="LINK_BUTTON" @click="requestMore">
        {{ props.loadMoreText ?? t.list.loadMore }}
      </button>
      <div v-else ref="sentinelRef" class="h-px" aria-hidden="true"></div>
    </div>
    <!-- 載入下一頁後報讀新增筆數（第一頁不報：內容本身就是結果） -->
    <span class="sr-only" aria-live="polite" data-list-live>{{ announce }}</span>

    <div v-if="$slots.footer || props.footer" class="border-t border-stroke-light px-4 py-3 text-sm text-content-secondary">
      <slot name="footer">{{ props.footer }}</slot>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useConfig, useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowKeys } from '../shared/useRowKeys'

/**
 * ChptList —— 通知、待辦、最近活動這類「一筆一行」的清單
 *
 * - 沒給插槽時用預設版面：item.avatar / title / description / extra
 * - loading 且還沒有資料：骨架；已有資料時在底部顯示「載入中」，不會整個清單閃掉
 * - hasMore：底部「載入更多」按鈕；加 infinite 則捲到底自動送出 load-more（IntersectionObserver）
 * - error：底部（或第一頁就失敗時在中間）顯示「載入失敗・重試」；showEnd：到底時顯示「已經到底了，共 N 筆」
 * - 分頁狀態可以交給 useInfiniteScroll：`<ChptList v-bind="feed.bind.value" infinite />`
 * - grid：卡片格狀排列（每張卡最小寬度 px）
 *
 * 上萬筆請用 ChptVirtualList；這個元件會把所有項目都畫出來。
 */
export interface ChptListProps<T> {
  items?: T[]
  /** 每筆的唯一鍵欄位（預設用 id，沒有時用索引） */
  itemKey?: string
  header?: string
  footer?: string
  bordered?: boolean
  /** 項目之間的分隔線 */
  split?: boolean
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  hasMore?: boolean
  infinite?: boolean
  loadMoreText?: string
  /** 載入失敗（有值時底部顯示「載入失敗・重試」，按重試送出 load-more；infinite 不會再自動載入） */
  error?: unknown
  /** 沒有下一頁時在底部顯示「已經到底了，共 N 筆」 */
  showEnd?: boolean
  emptyText?: string
  /** 格狀排列：每張卡片的最小寬度（px） */
  grid?: number
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptListProps<T>>(), {
  items: () => [],
  itemKey: 'id',
  header: '',
  footer: '',
  bordered: true,
  split: true,
  size: 'md',
  loading: false,
  hasMore: false,
  infinite: false,
  loadMoreText: undefined,
  error: undefined,
  showEnd: false,
  emptyText: undefined,
  grid: undefined,
})

const emit = defineEmits<{ 'load-more': [] }>()
useKeepFocus()
const config = useConfig()

const paddingClass = computed(() => ({ sm: 'px-3 py-2', md: 'px-4 py-3', lg: 'px-5 py-4' })[props.size])

function field(item: T, name: string): unknown {
  return item && typeof item === 'object' ? (item as Record<string, unknown>)[name] : name === 'title' ? item : undefined
}

const keys = useRowKeys(() => props.items, (item) => {
  const v = field(item, props.itemKey)
  return typeof v === 'string' || typeof v === 'number' ? v : undefined
})

const hasAvatar = computed(() => props.items.length === 0 || props.items.some((i) => !!field(i, 'avatar')))

const hasError = computed(() => props.error !== undefined && props.error !== null && props.error !== false)
const LINK_BUTTON =
  'inline-flex h-control-sm items-center rounded-md px-3 text-sm font-medium text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

// ----- 報讀 -----
const announce = ref('')
watch(
  () => props.items.length,
  (now, before) => {
    if (!before || now <= before) return
    announce.value = ''
    void nextTick(() => {
      announce.value = t.value.list.loaded(now - before, now)
    })
  },
)
watch(hasError, (bad) => {
  if (!bad) return
  announce.value = ''
  void nextTick(() => {
    announce.value = t.value.list.failed
  })
})

// ----- 按鈕載入後的焦點 -----
// 按「載入更多」/「重試」後按鈕會換成「載入中」，焦點會掉到 body；載完停在第一筆新的，按 Tab 從這裡往後走。
// 🔧 不放回底部按鈕：它被新的資料推到最底下，焦點跟過去畫面就一起捲到底，新的都沒看到就略過了
const listRef = ref<HTMLElement | null>(null)
const footerRef = ref<HTMLElement | null>(null)
/** 剛載入的第一筆是第幾筆；其他列不能聚焦，點文字時焦點才不會停在列上 */
const landing = ref(-1)
/** 按下去之前就有的 */
let known: ReadonlySet<number> | null = null
function requestMore(): void {
  known = new Set(keys.value)
  emit('load-more')
}
watch(
  () => [props.loading, props.items.length, hasError.value] as const,
  ([loading]) => {
    if (!known || loading) return
    void nextTick(async () => {
      if (props.loading || !known) return
      const before = known
      known = null
      // 等的時候已經去做別的事了，不把焦點搶回來；還停在按鈕上的（沒有給 loading）一樣要移
      const active = document.activeElement
      if (active && active !== document.body && active.isConnected && !footerRef.value?.contains(active)) return
      // 接在最後面的才是剛載入的：等的時候可能又有新的插在最前面
      const old = keys.value.map((key) => before.has(key))
      const next = old.lastIndexOf(true) + 1
      landing.value = next < old.length ? next : old.indexOf(false, old.indexOf(true))
      await nextTick()
      const row = listRef.value?.children[landing.value] as HTMLElement | undefined
      if (row) {
        // 只捲到剛好看得到那一筆（focus 自己捲會把它放到中間，用滑鼠的人畫面會跳）
        row.focus({ preventScroll: true })
        row.scrollIntoView?.({ block: 'nearest' })
        return
      }
      // 沒有新的（又失敗了、已經到底）：回到底部按鈕，沒有按鈕就停在清單上
      const target = footerRef.value?.querySelector<HTMLElement>('button') ?? listRef.value
      target?.focus()
    })
  },
)

// ----- 無限捲動 -----
const sentinelRef = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | null = null

watch(
  sentinelRef,
  (el) => {
    observer?.disconnect()
    observer = null
    if (!el || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && props.hasMore && !props.loading && !hasError.value) emit('load-more')
    })
    observer.observe(el)
  },
  { flush: 'post' }
)

onBeforeUnmount(() => observer?.disconnect())
</script>
