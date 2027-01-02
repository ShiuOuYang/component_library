<template>
  <div
    v-if="variant === 'full'"
    class="flex items-center justify-between border-t border-stroke-light bg-surface-primary px-4 py-3 sm:px-6"
  >
    <div class="flex flex-1 justify-between sm:hidden">
      <button type="button" @click="prevPage" v-disabled="pageNo === 1" class="relative inline-flex items-center rounded-md border border-stroke-default bg-surface-primary h-control-sm px-4 text-sm font-medium text-content-primary hover:bg-surface-secondary disabled:opacity-50 aria-disabled:opacity-50 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed">{{ t.prev }}</button>
      <button type="button" @click="nextPage" v-disabled="pageNo === totalPages" class="relative ml-3 inline-flex items-center rounded-md border border-stroke-default bg-surface-primary h-control-sm px-4 text-sm font-medium text-content-primary hover:bg-surface-secondary disabled:opacity-50 aria-disabled:opacity-50 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed">{{ t.next }}</button>
    </div>
    <div class="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
      <div class="flex items-center gap-4">
        <p v-if="showSummary" class="text-sm text-content-primary">
          {{ givenPages === null ? t.range(startItem, endItem, totalItems) : t.total(totalItems) }}
        </p>
        <div v-if="showPageSize" class="flex items-center gap-2">
          <select :value="perPage" v-controlled :aria-label="t.perPageLabel" @change="updateItemsPerPage" class="block w-full rounded-md border-0 bg-surface-primary py-1 pl-2 pr-8 text-content-primary ring-1 ring-inset ring-stroke-default focus:ring-2 focus:ring-stroke-focus sm:text-sm sm:leading-6 cursor-pointer">
            <option v-for="option in pageSizeOptions" :key="option" :value="option">{{ t.pageSizeOption(option) }}</option>
          </select>
        </div>
      </div>
      <div>
        <nav class="isolate inline-flex -space-x-px rounded-md shadow-sm" :aria-label="props.ariaLabel || t.nav">
          <button type="button" @click="prevPage" v-disabled="pageNo === 1" class="relative inline-flex items-center focus-visible:z-20 rounded-l-md h-control-sm px-2 text-content-disabled ring-1 ring-inset ring-stroke-default hover:bg-surface-secondary disabled:opacity-50 aria-disabled:opacity-50 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed">
            <span class="sr-only">{{ t.prev }}</span>
            <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z" clip-rule="evenodd"/></svg>
          </button>
          <template v-for="page in displayedPages" :key="page">
            <button
              v-if="page !== '...'"
              type="button"
              :aria-label="t.page(Number(page))"
              :aria-current="page === pageNo ? 'page' : undefined"
              @click="changePage(page)"
              :class="[page === pageNo ? 'relative z-10 inline-flex items-center focus-visible:z-20 bg-accent-solid px-4 py-2 text-sm font-semibold text-white' : 'relative inline-flex items-center focus-visible:z-20 px-4 py-2 text-sm font-semibold text-content-primary ring-1 ring-inset ring-stroke-default hover:bg-surface-secondary']"
            >{{ page }}</button>
            <span v-else aria-hidden="true" class="relative inline-flex items-center px-4 py-2 text-sm font-semibold text-content-primary ring-1 ring-inset ring-stroke-default">...</span>
          </template>
          <button type="button" @click="nextPage" v-disabled="pageNo === totalPages" class="relative inline-flex items-center focus-visible:z-20 rounded-r-md h-control-sm px-2 text-content-disabled ring-1 ring-inset ring-stroke-default hover:bg-surface-secondary disabled:opacity-50 aria-disabled:opacity-50 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed">
            <span class="sr-only">{{ t.next }}</span>
            <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clip-rule="evenodd"/></svg>
          </button>
        </nav>
      </div>
    </div>
  </div>

  <!-- Compact 模式（原 PaginationControls） -->
  <!-- flex-wrap：放在窄的表格工具列裡時換行，不會超出容器 -->
  <nav v-else :aria-label="props.ariaLabel || t.nav" class="flex flex-wrap items-center justify-end gap-2.5">
    <div v-if="showSummary && totalItems > 0" class="text-xs text-content-tertiary mr-1 px-2 rounded h-control-sm flex items-center border border-stroke-default" :class="bgColor">{{ t.total(totalItems) }}</div>

    <div v-if="showPageSize" class="flex items-center gap-1 text-xs text-content-primary border border-stroke-default rounded px-2 h-control-sm" :class="bgColor">
      <span>{{ t.perPageBefore }}</span>
      <input type="number" inputmode="numeric" v-value.lazy="perPage" min="1" max="1000" :aria-label="t.perPageLabel" class="w-12 h-control-xs border border-stroke-default rounded-sm text-center px-1 text-xs bg-surface-primary focus:outline-none focus:border-stroke-focus focus:ring-1 focus:ring-stroke-focus" @change="handlePageSizeInput" />
      <span>{{ t.perPageAfter }}</span>
    </div>

    <div class="flex items-center rounded border border-stroke-default overflow-hidden" :class="bgColor">
      <button type="button" :class="btnClass" class="border-r" @click="changePage(1)" v-disabled="pageNo === 1" :title="t.first" :aria-label="t.first"><span aria-hidden="true" class="text-xs">«</span></button>
      <button type="button" :class="btnClass" class="border-r" @click="changePage(pageNo - 1)" v-disabled="pageNo === 1" :title="t.prev" :aria-label="t.prev"><span aria-hidden="true" class="text-xs">‹</span></button>
      <div class="flex items-center h-control-sm px-1 bg-surface-primary text-content-primary border-r border-stroke-default">
        <input type="number" inputmode="numeric" v-value.lazy="pageNo" min="1" :max="totalPages" :aria-label="t.current" class="w-10 h-control-xs text-center border border-stroke-default rounded-sm text-xs px-1 bg-surface-primary focus:outline-none focus:border-stroke-focus focus:ring-1 focus:ring-stroke-focus" @change="handlePageInput" />
        <span class="mx-1 text-content-primary text-xs">/</span>
        <span class="text-xs text-content-primary">{{ totalPages || 0 }}</span>
      </div>
      <button type="button" :class="btnClass" class="border-r" @click="changePage(pageNo + 1)" v-disabled="pageNo === totalPages || totalPages === 0" :title="t.next" :aria-label="t.next"><span aria-hidden="true" class="text-xs">›</span></button>
      <button type="button" :class="btnClass" @click="changePage(totalPages)" v-disabled="pageNo === totalPages || totalPages === 0" :title="t.last" :aria-label="t.last"><span aria-hidden="true" class="text-xs">»</span></button>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { vDisabled } from '../shared/disabled'
import { vValue } from '../shared/typing'
import { useConfig } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useGiven, useOwnValue } from '../shared/useOwnValue'
import { vControlled } from '../shared/controlled'

/**
 * ChptPagination（CHPT 主題） - 分頁元件
 *
 * 整合原 Pagination 與 PaginationControls 兩種分頁風格：
 * - variant="full"：完整分頁（頁碼按鈕 + 省略號 + 每頁筆數下拉 + 顯示範圍）
 * - variant="compact"：精簡控制（第一/上/下/最後一頁 + 當前頁輸入 + 每頁筆數）
 *
 * 特性：
 * - v-model:current-page / v-model:items-per-page 雙向綁定
 * - 完整 Props / Emits 型別定義
 */

type ChptPaginationVariant = 'full' | 'compact'

interface ChptPaginationProps {
  /** 導航的名稱；同一頁有兩個分頁時要各自取不同名稱（預設取 locale） */
  ariaLabel?: string
  /** 分頁風格 */
  variant?: ChptPaginationVariant
  /** 目前頁數（v-model:current-page） */
  currentPage?: number
  /** 每頁筆數（v-model:items-per-page） */
  itemsPerPage?: number
  /** 總資料數 */
  totalItems?: number
  /** 總頁數；每頁不是剛好 itemsPerPage 筆時自己給（ChptTable 分組時，收合的組只算一列） */
  pageCount?: number
  /** full 模式：每頁筆數選項 */
  pageSizeOptions?: number[]
  /** 是否顯示總數摘要 */
  showSummary?: boolean
  /** 是否顯示每頁筆數選擇器 */
  showPageSize?: boolean
  /** compact 模式：背景色 class */
  bgColor?: string
}

const props = withDefaults(defineProps<ChptPaginationProps>(), {
  variant: 'full',
  ariaLabel: '',
  currentPage: 1,
  itemsPerPage: 20,
  totalItems: 0,
  pageCount: undefined,
  pageSizeOptions: () => [10, 20, 50, 100, 200],
  showSummary: true,
  showPageSize: true,
  bgColor: '',
})

/** 內建文字（ChptConfigProvider 的 locale.pagination；預設繁中） */
const config = useConfig()
const t = computed(() => config.value.locale.pagination)

const emit = defineEmits<{
  (e: 'update:currentPage', value: number): void
  (e: 'update:itemsPerPage', value: number): void
  (e: 'change', page: number): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const perPage = useOwnValue<number>(() => props.itemsPerPage, (v) => emit('update:itemsPerPage', v), 'itemsPerPage')
/** 目前的值；沒綁 v-model 時自己記著 */
const pageNo = useOwnValue<number>(() => props.currentPage, (v) => emit('update:currentPage', v), 'currentPage')
useKeepFocus()

/** 每頁筆數的合法範圍，與 compact 模式輸入框的 min / max 一致 */
const MIN_PAGE_SIZE = 1
const MAX_PAGE_SIZE = 1000

/**
 * 實際生效的每頁筆數。
 *
 * ⚠️ 不能直接信任 perPage.value：compact 模式的 <input type="number">
 *    上的 min/max 只是瀏覽器提示，使用者照樣能打 0 或負數送出 change。
 *    itemsPerPage = 0 會讓 Math.ceil(n / 0) 變成 Infinity，而 `|| 0` 擋不掉
 *    （Infinity 是 truthy），畫面上的總頁數就會直接顯示 "Infinity"，
 *    上一頁／下一頁的 disabled 判斷也跟著失效。
 */
const effectivePageSize = computed(() => {
  const size = Math.floor(Number(perPage.value))
  if (!Number.isFinite(size) || size < MIN_PAGE_SIZE) return MIN_PAGE_SIZE
  return Math.min(size, MAX_PAGE_SIZE)
})

/** 另外給的總頁數；沒給、算不出來的是 null */
const givenPages = computed(() => (Number.isFinite(props.pageCount) ? Math.max(0, Math.ceil(props.pageCount!)) : null))

/** 總頁數 */
const totalPages = computed(() => {
  if (givenPages.value !== null) return givenPages.value
  if (props.totalItems <= 0) return 0
  return Math.ceil(props.totalItems / effectivePageSize.value)
})

/** 起始項目 */
const startItem = computed(() => {
  if (props.totalItems <= 0) return 0
  return (pageNo.value - 1) * effectivePageSize.value + 1
})

/** 結束項目 */
const endItem = computed(() => {
  const end = pageNo.value * effectivePageSize.value
  return end > props.totalItems ? props.totalItems : end
})

/** full 模式顯示的頁碼（含省略號） */
const displayedPages = computed<(number | string)[]>(() => {
  const total = totalPages.value
  const current = pageNo.value
  const delta = 2
  const range: number[] = []
  const rangeWithDots: (number | string)[] = []
  let l: number | undefined

  range.push(1)
  if (total <= 1) return range

  for (let i = current - delta; i <= current + delta; i++) {
    if (i < total && i > 1) range.push(i)
  }
  range.push(total)

  for (const i of range) {
    if (l) {
      if (i - l === 2) rangeWithDots.push(l + 1)
      else if (i - l !== 1) rangeWithDots.push('...')
    }
    rangeWithDots.push(i)
    l = i
  }
  return rangeWithDots
})

const btnClass =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus h-control-sm min-w-control-sm flex items-center justify-center bg-transparent border-none border-stroke-default cursor-pointer px-1.5 text-content-primary transition-colors text-xs hover:bg-accent-subtle hover:text-accent-on-subtle disabled:text-content-disabled aria-disabled:text-content-disabled disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:bg-surface-tertiary aria-disabled:bg-surface-tertiary'

/**
 * 切換頁碼。
 * displayedPages 的型別是 (number | string)[]（含省略號 '...'），
 * 模板的 v-if="page !== '...'" 收窄無法傳遞到事件處理器，因此這裡自行容錯：
 * 非數字一律忽略，不要送出 NaN 的頁碼。
 */
function changePage(page: number | string): void {
  const n = Number(page)
  if (!Number.isFinite(n)) return
  const p = Math.max(1, Math.min(n, totalPages.value))
  if (p !== pageNo.value) {
    pageNo.value = p
    emit('change', p)
  }
}
// 資料變少（刪掉幾筆、換了篩選），自己記著的那一頁不見了：退到最後一頁。有綁頁碼的由外面決定
const { bound: pageGiven } = useGiven('currentPage')
watch(totalPages, (total) => {
  if (total > 0 && pageNo.value > total && !pageGiven()) changePage(total)
})
const prevPage = () => changePage(pageNo.value - 1)
const nextPage = () => changePage(pageNo.value + 1)

function updateItemsPerPage(event: Event): void {
  const size = parseInt((event.target as HTMLSelectElement).value, 10)
  perPage.value = size
  pageNo.value = 1
  emit('change', 1)
}

function handlePageInput(event: Event): void {
  const val = parseInt((event.target as HTMLInputElement).value, 10)
  if (!isNaN(val)) changePage(val)
}

/**
 * compact 模式的每頁筆數輸入。
 *
 * 輸入框上的 min="1" max="1000" 只是瀏覽器提示，使用者仍可打 0、負數或
 * 極大值送出，所以這裡自己夾在合法範圍內再送出去 —— 不要把壞值丟給使用端。
 * 切換每頁筆數會改變總頁數，因此一併把頁碼歸零回第 1 頁，
 * 行為與 full 模式的 updateItemsPerPage 一致。
 */
function handlePageSizeInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const val = parseInt(input.value, 10)
  if (isNaN(val)) {
    // 清空或打了非數字：把輸入框還原成目前生效的值，不要送出 NaN
    input.value = String(effectivePageSize.value)
    return
  }
  const size = Math.min(Math.max(val, MIN_PAGE_SIZE), MAX_PAGE_SIZE)
  // 夾過之後要把畫面上的值同步回來，否則輸入框會停在使用者打的 0
  if (size !== val) input.value = String(size)
  if (size === perPage.value) return
  perPage.value = size
  if (pageNo.value !== 1) {
    pageNo.value = 1
    emit('change', 1)
  }
}
</script>

<style scoped>
input[type="number"]::-webkit-outer-spin-button,
input[type="number"]::-webkit-inner-spin-button {
  -webkit-appearance: none;
  appearance: none;
  margin: 0;
}
input[type="number"] {
  -moz-appearance: textfield;
  appearance: textfield;
}
</style>
