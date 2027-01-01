<template>
  <div class="relative">
    <slot name="header">
      <div class="flex justify-end" v-if="props.showSearch">
        <input
          type="text"
          v-bind="AS_TYPED"
          v-live
          v-model="internalSearchText"
          :placeholder="t.common.searchEllipsis"
          class="mb-4 text-sm p-2 border border-stroke-default rounded bg-surface-primary text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        />
      </div>
    </slot>

    <div class="relative rounded shadow-sm overflow-hidden">
      <div v-scroll-region="t.table.label" v-uncover-focus :style="tableContainerStyle" class="focus:outline-none" @scroll="handleScroll">
        <table :aria-rowcount="shown.long ? displayData.length + 1 : undefined">
          <thead class="bg-surface-secondary text-content-primary shadow-sm">
            <tr :aria-rowindex="shown.long ? 1 : undefined">
              <th
                class="py-[2px] px-[1px] bg-surface-primary border-b border-stroke-light"
                v-for="{ column, left } of shownColumns"
                :key="column.dataIndex"
                :class="headerStickyClass(column)"
                :style="{ width: `${column.width}px`, left: `${left}px` }"
              >
                <div
                  class="group relative flex items-center justify-center p-1 rounded transition-all duration-200 pointer-coarse:flex-col pointer-coarse:gap-1"
                  :class="[column.defaultFixed ? 'bg-accent-subtle' : 'hover:bg-surface-tertiary']"
                  :style="{ width: `${column.width}px` }"
                >
                  <div class="flex max-w-full items-center">
                    <span
                      class="truncate font-normal"
                      :class="[headerFontSizeClass, column.defaultFixed ? 'text-accent-on-subtle font-semibold' : 'text-content-primary']"
                      :title="column.title"
                    >
                      {{ column.title }}
                    </span>
                  </div>

                  <!-- 滑鼠：右上角固定（滑過才出現）、右下角篩選。手指按不到那麼小的，改成排在名稱下面 -->
                  <div v-if="props.isKeep || props.isFilter" class="pointer-coarse:flex pointer-coarse:gap-1">
                    <button
                      v-if="props.isKeep"
                      type="button"
                      class="right-0 top-0 z-50 opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 no-hover:opacity-100"
                      :class="[HEAD_BUTTON, { 'opacity-100': column.showUnfixedIcon }]"
                      :aria-label="column.defaultFixed ? t.fixedTable.unpin(column.title) : t.fixedTable.pin(column.title)"
                      data-pin
                      @click="column.defaultFixed ? unFixedColumn(column) : fixedColumn(column)"
                    >
                      <ChptIcon weight="500" color="content-tertiary" size="10" class="pointer-coarse:scale-150">{{ column.defaultFixed ? 'keep_off' : 'keep' }}</ChptIcon>
                    </button>
                    <button
                      v-if="props.isFilter"
                      type="button"
                      class="bottom-0 right-0"
                      :class="HEAD_BUTTON"
                      :aria-label="t.fixedTable.filter(column.title, hasActiveFilter(column.dataIndex))"
                      aria-haspopup="dialog"
                      :aria-expanded="tooltipInfo.column?.dataIndex === column.dataIndex"
                      data-filter
                      @click="clickHandler($event, column)"
                    >
                      <ChptIcon :weight="hasActiveFilter(column.dataIndex) ? '300' : '500'" color="content-tertiary" size="12" class="pointer-coarse:scale-150">{{ hasActiveFilter(column.dataIndex) ? 'filter_alt' : 'arrow_drop_down' }}</ChptIcon>
                    </button>
                  </div>
                </div>
                <span v-for="({ text }, i) in widest.get(column.dataIndex)" :key="i" class="invisible -mx-px block h-0 overflow-hidden whitespace-nowrap font-normal" :class="cellFontSizeClass" aria-hidden="true">{{ text }}</span>
              </th>
            </tr>
          </thead>

          <tbody ref="body" class="sticky top-4" :class="divideClasses">
            <template v-for="{ key, gap, row: entry, index } in shown.items" :key="key">
              <tr v-if="gap" v-bind="gap"></tr>
              <FixedRow
                v-else
                :row="entry.row"
                :index="index"
                :columns="shownColumns"
                :cell-class="cellFontSizeClass"
                :from="rowSlots()"
                :data-window-row="shown.long ? index : undefined"
                :aria-rowindex="shown.long ? index + 2 : undefined"
              />
            </template>
          </tbody>
        </table>
      </div>
      <span class="focus-cover" aria-hidden="true"></span>
    </div>

    <ChptDataTooltip
      :visible="tooltipInfo.opacity > 0"
      :position="{ x: tooltipInfo.x, y: tooltipInfo.y }"
      :data="{ items: [] }"
      theme="light"
      :show-arrow="false"
      :offset="{ x: 0, y: 0 }"
      max-width="none"
      :interactive="true"
      :auto-adjust-position="true"
      @close="closeFilter()"
    >
      <template #default>
        <div class="p-0 text-sm text-content-primary min-w-[200px]" role="dialog" :aria-label="filterLabel" data-filter-panel @keydown.esc="onFilterEscape">
          <div class="flex items-center justify-end gap-1 mb-1.5">
            <input
              ref="filterSearch"
              type="text"
              v-bind="AS_TYPED"
              v-live
              v-model="filterSearchText"
              :placeholder="t.common.searchEllipsis"
              class="text-sm p-1 border border-stroke-default rounded bg-surface-primary outline-none flex-1 min-w-0 focus:border-stroke-focus focus:ring-1 focus:ring-stroke-focus transition-all"
            />
            <button
              type="button"
              :title="t.common.selectAll"
              class="p-1 cursor-pointer hover:bg-surface-tertiary rounded transition-all active:scale-90 active:bg-surface-tertiary"
              @click="selectAllHandler"
            >
              <ChptIcon weight="500" size="20" color="content-disabled">done_all</ChptIcon>
            </button>
            <button
              type="button"
              :title="t.common.close"
              class="p-1 cursor-pointer hover:bg-surface-tertiary rounded transition-all active:scale-90 active:bg-surface-tertiary"
              @click="closeFilter()"
            >
              <ChptIcon weight="500" size="20" color="content-disabled">close</ChptIcon>
            </button>
          </div>

          <div class="max-h-60 overflow-auto custom-scrollbar">
            <ChptCheckbox
              direction="column"
              v-model="filterColumnValueArray"
              :items="uniqueColumnValueArray"
            ></ChptCheckbox>
          </div>
        </div>
      </template>
    </ChptDataTooltip>

    <!-- 分頁組件 -->
    <ChptPagination
      v-if="props.isPagination"
      v-model:current-page="currentPage"
      v-model:items-per-page="itemsPerPage"
      :total-items="finishedData.length"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, useTemplateRef, watch, onMounted } from 'vue'
import { AS_TYPED, isImeKey, vLive } from '../shared/typing'
import type { CSSProperties } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptCheckbox from './ChptCheckbox.vue'
import ChptPagination from './ChptPagination.vue'
import { vScrollRegion } from '../shared/scrollRegion'
import ChptDataTooltip from './ChptDataTooltip.vue'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useGiveBack } from '../shared/useOwnValue'
import { useRowKeys } from '../shared/useRowKeys'
import { useRowSlots } from '../shared/useRowSlots'
import { useRowWindow } from '../shared/useRowWindow'
import { pickWidest, useTextMeter, type WideText } from '../shared/useTextMeter'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { cellText, FixedRow, type ShownColumn } from './fixedTable/fixedRow'

/**
 * ChptFixedTable（CHPT 主題）- 固定欄位資料表格元件
 *
 * 原 ChptTable 改名保留。主打欄位固定（keep）與欄位篩選（filter）：
 * - 支援欄位固定（keep）與取消固定
 * - 內建欄位篩選（Filter）與全文搜尋
 * - 支援分頁
 * - 每個欄位可由外部透過 slot（td-<dataIndex>）自訂內容
 * - 上百列時只畫看得到的附近，不用另外設定
 */

/** 欄位定義 */
export interface ChptFixedTableColumn {
  title: string
  dataIndex: string
  width: number
  /** 一開始就固定；外面有給 v-model:fixed-columns 的照外面的 */
  defaultFixed?: boolean
  format?: (value: unknown) => string
  /** 固定／取消固定的圖示一直顯示。沒給時滑鼠移上去、鍵盤移到才出現；用手指時一直看得到 */
  showUnfixedIcon?: boolean
}

export type ChptFixedTableRow = Record<string, unknown>

interface ChptFixedTableProps {
  /** 是否啟用欄位固定 */
  isKeep?: boolean
  /** 是否啟用欄位篩選 */
  isFilter?: boolean
  /** 已套用篩選的欄位（v-model:filter-columns） */
  filterColumns?: string[]
  /** 是否固定表格（垂直捲動） */
  isFixed?: boolean
  /** 欄位定義 */
  columns?: ChptFixedTableColumn[]
  /** 資料列 */
  data?: ChptFixedTableRow[]
  /** 捲動視口偏移（配合固定 header） */
  viewportOffset?: number | string
  /** 外部控制的已固定欄位（v-model:fixed-columns） */
  fixedColumns?: string[]
  /** 是否顯示搜尋框 */
  showSearch?: boolean
  /** 外部搜尋文字（v-model:search-text） */
  searchText?: string
  /** header 字級（'2xs'…'2xl'，或完整的 text-* class） */
  headerFontSize?: string
  /** cell 字級（同上） */
  cellFontSize?: string
  /**
   * 分隔線顏色：主題色名（例如 'stroke-light'、'stroke-default'），會組成 divide-{color}。
   * 預設原本是 neutral-200 色階，但那個 class 從沒被產生（格線退回固定灰色，深色模式不翻轉）
   */
  divideColor?: string
  /** 分隔線透明度（0、5、10、20、25 … 95、100） */
  divideOpacity?: string
  /** 分隔線方向 */
  divideDirection?: 'x' | 'y' | 'xy'
  /** 分隔線粗細（'x-2'、'y-4' 這類，會組成 divide-{size}） */
  divideSize?: string
  /** 是否啟用分頁 */
  isPagination?: boolean
  /** 預設每頁筆數 */
  defaultPageSize?: number
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptFixedTableProps>(), {
  isKeep: true,
  isFilter: true,
  filterColumns: () => [],
  isFixed: true,
  columns: () => [],
  data: () => [],
  viewportOffset: 0,
  fixedColumns: () => [],
  showSearch: true,
  searchText: '',
  headerFontSize: 'sm',
  cellFontSize: 'xs',
  divideColor: 'stroke-light',
  divideOpacity: '100',
  divideDirection: 'y',
  divideSize: '1',
  isPagination: false,
  defaultPageSize: 50,
})

const emit = defineEmits<{
  (e: 'update:fixedColumns', value: string[]): void
  (e: 'update:searchText', value: string): void
  (e: 'update:filterColumns', value: string[]): void
}>()
const slots = defineSlots<{
  /** 搜尋框那一排 */
  header?: () => unknown
  /** 某一欄的內容 */
  [name: `td-${string}`]: ((scope: { column: ChptFixedTableColumn; row: ChptFixedTableRow; rowIndex: number }) => unknown) | undefined
}>()
useKeepFocus()

/** 欄名旁的小按鈕：滑鼠時貼在角落，用手指時跟著排版、每邊 24px */
const HEAD_BUTTON =
  'absolute flex h-3 w-3 cursor-pointer items-center justify-center rounded-md border border-stroke-default bg-surface-primary hover:bg-surface-muted/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus pointer-coarse:static pointer-coarse:h-control-xs pointer-coarse:w-control-xs'

// ===== 字級 =====
const headerFontSizeClass = computed(() =>
  props.headerFontSize.startsWith('text-') ? props.headerFontSize : `text-${props.headerFontSize}`
)
const cellFontSizeClass = computed(() =>
  props.cellFontSize.startsWith('text-') ? props.cellFontSize : `text-${props.cellFontSize}`
)

// ===== 固定的欄位 =====
/** 外面沒有指定的，照欄位的 defaultFixed */
const byDefault = !props.fixedColumns.length
const defaultsIn = (columns: readonly ChptFixedTableColumn[]) => columns.filter((c) => c.defaultFixed).map((c) => c.dataIndex)
/**
 * 固定著的，照固定的順序。暫時沒有的欄位也留著，回來時還是固定的。
 *
 * 🔧 記在自己這裡：原本直接改傳進來的欄位，兩個表格共用同一份欄位時，一個固定了，另一個也跟著變
 */
const pinned = ref<string[]>(byDefault ? defaultsIn(props.columns) : [...props.fixedColumns])

/** 固定的排最前面，其他照原本的順序 */
const shownColumns = computed<ShownColumn[]>(() => {
  const known = new Map(props.columns.map((column) => [column.dataIndex, column]))
  const front = new Set(pinned.value.filter((id) => known.has(id)))
  let left = 0
  return [...[...front].map((id) => known.get(id)!), ...props.columns.filter((c) => !front.has(c.dataIndex))].map((column) => {
    const defaultFixed = front.has(column.dataIndex)
    const at = defaultFixed ? left : 0
    // 欄名的左右各多 1px
    if (defaultFixed) left += (column.width ?? 0) + 2
    return { column: { ...column, defaultFixed }, left: at }
  })
})

const isSame = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, i) => id === b[i])
/** 跟外面的一樣；本來就一樣的不動，畫過的列才不用重畫 */
function follow(): void {
  if (!isSame(pinned.value, props.fixedColumns)) pinned.value = [...props.fixedColumns]
}
const giveBack = useGiveBack(follow, 'fixedColumns')
function setPinned(ids: string[]): void {
  pinned.value = ids
  emit('update:fixedColumns', [...ids])
}
function fixedColumn({ dataIndex }: ChptFixedTableColumn): void {
  setPinned([...pinned.value, dataIndex])
  giveBack()
}
function unFixedColumn({ dataIndex }: ChptFixedTableColumn): void {
  setPinned(pinned.value.filter((id) => id !== dataIndex))
  giveBack()
}

// 🔧 外面改了就照外面的：原本多一欄會重複，少一欄整欄不見
watch(
  () => [...props.fixedColumns],
  (now, before) => {
    if (!isSame(now, before)) follow()
  }
)

// 🔧 欄位晚到（跟資料一起載入）或換掉：原本一直停在掛載時的那幾欄。新來的照它的 defaultFixed
const seenColumns = new Set(props.columns.map((c) => c.dataIndex))
watch(
  () => props.columns,
  (columns) => {
    const added = defaultsIn(columns).filter((id) => !seenColumns.has(id) && !pinned.value.includes(id))
    columns.forEach((c) => seenColumns.add(c.dataIndex))
    if (byDefault && added.length) setPinned([...pinned.value, ...added])
  }
)

// ===== 搜尋 =====
const internalSearchText = ref(props.searchText)

watch(internalSearchText, (value) => {
  emit('update:searchText', value)
})

watch(
  () => props.searchText,
  (value) => {
    if (value !== internalSearchText.value) {
      internalSearchText.value = value
    }
  },
  { immediate: true }
)

// ===== 資料處理（篩選 + 搜尋） =====
const filterState = ref(new Map<string, Array<string | number | boolean>>())
/** ✅ 用 Set：按「全選」勾了兩千個值時，不用每一列都從頭找一次 */
const wanted = computed(() => [...filterState.value].map(([key, values]) => ({ key, values: new Set(values) })))

const finishedData = computed<ChptFixedTableRow[]>(() => {
  let result: ChptFixedTableRow[] = [...props.data]

  // 1. 欄位篩選
  if (props.isFilter && wanted.value.length) {
    result = result.filter((item) => wanted.value.every(({ key, values }) => values.has(normalizeCellValue(item[key]))))
  }

  // 2. 全文搜尋
  if (internalSearchText.value) {
    const lower = internalSearchText.value.toLowerCase()
    result = result.filter((item) =>
      Object.values(item).some((value) => String(value).toLowerCase().includes(lower))
    )
  }

  return result
})

// ===== 分頁 =====
const currentPage = ref(1)
const itemsPerPage = ref(props.defaultPageSize)

watch(internalSearchText, () => {
  if (props.isPagination) currentPage.value = 1
})

const displayData = computed<ChptFixedTableRow[]>(() => {
  if (!props.isPagination) return finishedData.value
  const start = (currentPage.value - 1) * itemsPerPage.value
  const end = start + itemsPerPage.value
  return finishedData.value.slice(start, end)
})
const rowKeys = useRowKeys(() => displayData.value)

// ===== 列很多時 =====
const body = useTemplateRef<HTMLElement>('body')
const entries = computed(() => displayData.value.map((row, i) => ({ row, key: rowKeys.value[i] })))

const rowSlots = useRowSlots()
const isOwn = (column: ChptFixedTableColumn) => !!slots[`td-${column.dataIndex}`]
// ✅ 上百列時只畫看得到的附近。用插槽放自己的內容的，捲到附近才畫、畫過的就留著：裡面可能有打到一半的字
const shown = useRowWindow({
  rows: () => entries.value,
  keyOf: (entry) => entry.key,
  box: () => body.value,
  estimate: () => 20,
  stay: () => props.columns.some(isOwn),
})

const meter = useTextMeter(() => body.value)
/** 每一欄最寬的幾段文字，放在欄名下面（看不見）：欄寬會被內容撐開，沒畫出來的也要算進去，不然一捲動就忽寬忽窄 */
const widest = computed(() => {
  const measure = meter.value
  if (!measure || !shown.long) return new Map<string, WideText[]>()
  const texts = (column: ChptFixedTableColumn) => {
    const best = pickWidest(measure)
    for (const row of displayData.value) best.see(cellText(column, row))
    return best.texts()
  }
  return new Map(props.columns.filter((c) => !isOwn(c)).map((c) => [c.dataIndex, texts(c)]))
})

// ===== 分隔線樣式 =====
const divideClasses = computed(() => {
  const classes: string[] = []
  const { divideDirection, divideColor, divideOpacity, divideSize } = props
  if (divideDirection === 'x' || divideDirection === 'xy') classes.push('divide-x')
  if (divideDirection === 'y' || divideDirection === 'xy') classes.push('divide-y')
  if (divideColor) classes.push(`divide-${divideColor}`)
  if (divideOpacity && divideOpacity !== '100') classes.push(`divide-opacity-${divideOpacity}`)
  if (divideSize && divideSize !== '1') classes.push(`divide-${divideSize}`)
  return classes
})

// ===== 捲動方向 =====
type ScrollDirection = '' | 'horizontal' | 'vertical'
const currentScrollDirection = ref<ScrollDirection>('')
const prevScrollLeft = ref(0)
const prevScrollTop = ref(0)

function handleScroll(event: Event): void {
  const target = event.target as HTMLElement
  const { scrollLeft, scrollTop } = target
  if (prevScrollLeft.value !== scrollLeft) currentScrollDirection.value = 'horizontal'
  else if (prevScrollTop.value !== scrollTop) currentScrollDirection.value = 'vertical'
  prevScrollLeft.value = scrollLeft
  prevScrollTop.value = scrollTop
}

const tableContainerStyle = computed<CSSProperties>(() => {
  if (!props.isFixed) return {}
  return {
    maxHeight: `calc(100vh - ${props.viewportOffset}px)`,
    overflowY: 'auto',
  }
})

/** header 固定 class */
function headerStickyClass(column: ChptFixedTableColumn): string[] {
  if (currentScrollDirection.value === 'vertical') {
    return [column.defaultFixed ? 'sticky top-0 bg-surface-primary z-20' : 'sticky top-0 bg-surface-primary z-10']
  }
  if (currentScrollDirection.value === 'horizontal') {
    return [column.defaultFixed ? 'sticky top-0 left-0 bg-surface-primary z-20' : 'sticky top-0 bg-surface-primary z-10']
  }
  return []
}

// ===== 篩選 Tooltip =====
interface TooltipInfo {
  x: number
  y: number
  opacity: number
  column: ChptFixedTableColumn | null
}

const tooltipInfo = ref<TooltipInfo>({ x: 0, y: 0, opacity: 0, column: null })
const filterColumnValueArray = ref<Array<string | number | boolean>>([])
const filterSearchText = ref('')

/** 欄位篩選用的選項。label 必須是 string —— ChptCheckbox 的 items 要求如此 */
interface ColumnFilterOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
}

/**
 * 把儲存格的值正規化為可比較 / 可顯示的原始值。
 *
 * 資料列型別是 Record<string, unknown>，值可能是 null / undefined / 物件。
 * 原本兩處各自寫 `item ?? ''`，物件值會被當成選項的 value 直接存起來，
 * 之後 includes() 以參考比對必定落空 —— 篩選會無聲失效，label 也會顯示
 * [object Object]。統一走這個函式後兩邊規則一致。
 */
function normalizeCellValue(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return ''
  const t = typeof value
  if (t === 'string' || t === 'number' || t === 'boolean') return value as string | number | boolean
  return String(value)
}

/** 這一欄現在有的值。🔧 原本只記掛載時的資料：資料晚到的話，選單一直是空的 */
const columnValues = computed<ColumnFilterOption[]>(() => {
  const column = tooltipInfo.value.column
  if (!column) return []
  return [...new Set(props.data.map((item) => normalizeCellValue(item[column.dataIndex])))].map((value) => ({ value, label: String(value) }))
})
/** 依搜尋文字過濾 */
const uniqueColumnValueArray = computed(() => {
  const word = filterSearchText.value.toLowerCase()
  return word ? columnValues.value.filter((option) => option.label.toLowerCase().includes(word)) : columnValues.value
})

watch(filterColumnValueArray, (newValue) => {
  const column = tooltipInfo.value.column
  if (!column) return
  const columnKey = column.dataIndex
  if (newValue.length > 0) {
    filterState.value.set(columnKey, [...newValue])
  } else {
    filterState.value.delete(columnKey)
  }
  emit('update:filterColumns', Array.from(filterState.value.keys()))
})

function selectAllHandler(): void {
  const column = tooltipInfo.value.column
  if (!column) return
  if (filterColumnValueArray.value.length !== uniqueColumnValueArray.value.length) {
    filterColumnValueArray.value = uniqueColumnValueArray.value.map((item) => item.value)
  } else {
    filterColumnValueArray.value = []
  }
}

/** 打開篩選的那顆按鈕：關掉時焦點還給它 */
let opener: HTMLElement | null = null
const filterSearch = useTemplateRef<HTMLInputElement>('filterSearch')
const filterLabel = computed(() => {
  const column = tooltipInfo.value.column
  return column ? t.value.fixedTable.filter(column.title, false) : undefined
})

function closeFilter(): void {
  // 焦點在面板裡才還：滑鼠點欄名旁的按鈕關掉時本來就在那裡
  if (filterSearch.value?.closest('[data-filter-panel]')?.contains(document.activeElement)) opener?.focus()
  tooltipInfo.value = { x: 0, y: 0, opacity: 0, column: null }
  filterSearchText.value = ''
}

function onFilterEscape(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  event.stopPropagation()
  closeFilter()
}

function clickHandler(event: MouseEvent, column: ChptFixedTableColumn): void {
  if (column.dataIndex === tooltipInfo.value.column?.dataIndex) {
    closeFilter()
    return
  }
  opener = event.currentTarget as HTMLElement
  // 用鍵盤按的沒有座標：開在按鈕下面，焦點直接到搜尋框
  const byKey = event.detail === 0
  const box = opener.getBoundingClientRect()
  tooltipInfo.value.x = byKey ? box.left + box.width / 2 : event.clientX
  tooltipInfo.value.y = (byKey ? box.bottom : event.clientY) - Number(props.viewportOffset)
  tooltipInfo.value.opacity = 1
  tooltipInfo.value.column = column
  if (byKey) nextTick(() => filterSearch.value?.focus())

  if (filterState.value.has(column.dataIndex)) {
    filterColumnValueArray.value = [...filterState.value.get(column.dataIndex)!]
  } else {
    filterColumnValueArray.value = []
  }
}

function hasActiveFilter(columnKey: string): boolean {
  const values = filterState.value.get(columnKey)
  return Boolean(values && values.length > 0)
}

// 外面沒有指定的，告訴它一開始固定了哪幾欄
onMounted(() => {
  if (byDefault) emit('update:fixedColumns', [...pinned.value])
})
</script>

<style scoped>
/* 篩選選單淡入淡出動畫 */
.filter-fade-enter-active,
.filter-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.filter-fade-enter-from,
.filter-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.filter-fade-enter-to,
.filter-fade-leave-from {
  opacity: 1;
  transform: translateY(0);
}

/* 自定義滾動條樣式 */
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: rgb(var(--t-surface-tertiary));
  border-radius: 3px;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgb(var(--t-stroke-default));
  border-radius: 3px;
  transition: background 0.2s;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--t-stroke-medium));
}

.custom-scrollbar::-webkit-scrollbar-thumb:active {
  background: rgb(var(--t-stroke-dark));
}
</style>
