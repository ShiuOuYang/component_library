<template>
  <div
    ref="rootEl"
    class="flex h-full min-h-0 min-w-0 overflow-hidden"
    :class="split ? '' : 'flex-col'"
    :data-master-detail="split ? 'split' : 'stack'"
  >
    <!-- 清單 -->
    <div
      v-show="split || !detailOpen"
      class="flex min-h-0 min-w-0 flex-col"
      :class="split ? 'shrink-0 border-r border-stroke-light' : 'flex-1'"
      :style="split ? { width: props.listWidth } : undefined"
      data-master-detail-list
    >
      <slot name="list-header" :count="props.items.length" />
      <ul
        v-if="props.items.length"
        ref="listEl"
        role="listbox"
        :aria-label="props.listLabel ?? t.list"
        class="min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none"
        @keydown="onListKeydown"
      >
        <template v-for="{ key, gap, row: item, index: i } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <MasterRow
            v-else
            :item="item"
            :index="i"
            :selected="key === model"
            :from="rowSlots()"
            :tabindex="i === tabStop ? 0 : -1"
            :data-key="key"
            :data-master-detail-item="i"
            :data-window-row="shown.long ? i : undefined"
            :aria-setsize="shown.long ? props.items.length : undefined"
            :aria-posinset="shown.long ? i + 1 : undefined"
            @choose="choose(i)"
            @stop="activeIndex = i"
          />
        </template>
      </ul>
      <div v-else class="flex flex-1 items-center justify-center p-6 text-center text-sm text-content-secondary" data-master-detail-list-empty>
        <slot name="list-empty">{{ props.listEmptyText ?? t.listEmpty }}</slot>
      </div>
    </div>

    <!-- 明細 -->
    <section
      v-show="split || detailOpen"
      ref="detailEl"
      tabindex="-1"
      :aria-label="props.detailLabel ?? t.detail"
      class="flex min-h-0 min-w-0 flex-1 flex-col focus:outline-none"
      data-master-detail-detail
      @keydown.esc="onDetailEscape"
    >
      <div v-if="!split" class="flex shrink-0 items-center gap-2 border-b border-stroke-light px-2 py-2">
        <button
          type="button"
          class="inline-flex h-control-md items-center gap-1 rounded-md px-2 text-sm font-medium text-content-secondary hover:bg-surface-secondary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-master-detail-back
          @click="back"
        >
          <span class="material-symbols-outlined text-xl" aria-hidden="true">arrow_back</span>
          {{ props.backText ?? t.back }}
        </button>
      </div>
      <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <slot v-if="selectedItem !== undefined" name="detail" :item="selectedItem" :index="selectedIndex" :back="back" :split="split" />
        <div v-else class="flex h-full min-h-32 items-center justify-center p-6 text-center text-sm text-content-secondary" data-master-detail-empty>
          <slot name="empty">{{ props.emptyText ?? t.empty }}</slot>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts" generic="T">
/**
 * ChptMasterDetail — 清單＋明細
 *
 * 左邊清單、右邊明細（工單、警報、簽核單）；容器變窄時自動改成兩頁：先看清單，選了進明細，按「返回清單」回來。
 * ```vue
 * <ChptMasterDetail v-model="selectedId" :items="orders" item-key="no" class="h-[32rem]">
 *   <template #item="{ item }">{{ item.no }} · {{ item.product }}</template>
 *   <template #detail="{ item }"><OrderDetail :order="item" /></template>
 * </ChptMasterDetail>
 * ```
 * - 依「容器」寬度切換（breakpoint，預設 768px），放在側欄、對話框裡也正確；mode 可固定 split / stack
 * - 清單是 listbox：↑↓ Home End 移動，左右並排時選取跟著焦點走（右邊立刻顯示），Enter / 空白鍵選取
 * - 兩頁模式選取後焦點移到明細；「返回清單」或 Esc 回到清單，焦點回到剛才那一筆
 * - 外層要給高度（例如 h-[32rem] 或 flex-1），清單與明細各自捲動
 * - 上百筆時捲到附近才畫，不用另外設定
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import MasterRow from './masterDetail/MasterRow.vue'
import { useLocale } from '../shared/config'
import { useActiveItem } from '../shared/useActiveItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowSlots } from '../shared/useRowSlots'
import { useRowWindow } from '../shared/useRowWindow'
import { isImeKey, isInnerKey, isShortcut } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

defineOptions({ name: 'ChptMasterDetail' })

type ItemKey = string | number

const props = withDefaults(
  defineProps<{
    items?: T[]
    /** 每一筆的唯一識別：欄位名稱或函式（預設 'id'） */
    itemKey?: string | ((item: T) => ItemKey)
    /** 選取的那一筆的 key（v-model） */
    modelValue?: ItemKey | null
    /** auto：依容器寬度切換；split：固定左右並排；stack：固定兩頁 */
    mode?: 'auto' | 'split' | 'stack'
    /** 容器寬度達到多少（px）才左右並排 */
    breakpoint?: number
    /** 左右並排時清單的寬度 */
    listWidth?: string
    /** 左右並排、還沒選時自動選第一筆 */
    autoSelect?: boolean
    listLabel?: string
    detailLabel?: string
    backText?: string
    emptyText?: string
    listEmptyText?: string
  }>(),
  {
    items: () => [],
    itemKey: 'id',
    modelValue: null,
    mode: 'auto',
    breakpoint: 768,
    listWidth: '20rem',
    autoSelect: false,
    listLabel: undefined,
    detailLabel: undefined,
    backText: undefined,
    emptyText: undefined,
    listEmptyText: undefined,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', key: ItemKey | null): void
  /** 選了一筆（點擊、鍵盤） */
  (e: 'select', item: T): void
  /** 兩頁模式按「返回清單」 */
  (e: 'back'): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<ItemKey | null>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.masterDetail)
useKeepFocus()

function keyOf(item: T): ItemKey {
  const k = props.itemKey
  if (typeof k === 'function') return k(item)
  return (item as Record<string, unknown>)[k] as ItemKey
}
const keys = computed(() => props.items.map(keyOf))
const keyAt = (i: number): ItemKey => keys.value[i]
const selectedIndex = computed(() => (model.value === null || model.value === undefined ? -1 : keys.value.indexOf(model.value)))
const selectedItem = computed<T | undefined>(() => (selectedIndex.value >= 0 ? props.items[selectedIndex.value] : undefined))

// ---- 版面：依容器寬度 ----
const rootEl = ref<HTMLElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
const detailEl = ref<HTMLElement | null>(null)
const width = ref(typeof window === 'undefined' ? props.breakpoint : window.innerWidth)
const split = computed(() => (props.mode === 'auto' ? width.value >= props.breakpoint : props.mode === 'split'))
/** 兩頁模式下目前在明細頁 */
const detailOpen = ref(false)

let ro: ResizeObserver | null = null
function measure(): void {
  const w = rootEl.value?.getBoundingClientRect().width ?? 0
  // 還沒排版（或測試環境量不到）時用視窗寬度
  width.value = w > 0 ? w : typeof window === 'undefined' ? props.breakpoint : window.innerWidth
}
onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && rootEl.value) {
    ro = new ResizeObserver(measure)
    ro.observe(rootEl.value)
  }
  maybeAutoSelect()
})
onBeforeUnmount(() => ro?.disconnect())

// 從並排變成兩頁時：有選取就停在明細（使用者正在看它）
watch(split, (isSplit, wasSplit) => {
  if (!isSplit && wasSplit) detailOpen.value = selectedItem.value !== undefined
  if (isSplit) maybeAutoSelect()
})

function maybeAutoSelect(): void {
  if (props.autoSelect && split.value && selectedItem.value === undefined && props.items.length) select(0, false)
}
watch(() => props.items.length, () => maybeAutoSelect())

/** 按了「返回清單」的那一筆 */
let left: ItemKey | null = null
// 兩頁模式：外部改了選取（網址 /orders/123、程式指定）就進明細；選取的那一筆不見了（被刪除、篩掉）就回清單
// 🔧 看的是 key 不是物件：資料定時更新時每一筆都是新的物件，已經回到清單的不能自己又跳進明細
watch(
  () => (selectedIndex.value >= 0 ? model.value : null),
  (key) => {
    if (key === null) detailOpen.value = false
    else if (!split.value && key !== left) detailOpen.value = true
    if (key !== null && key !== left) left = null
  },
  { immediate: true },
)

// ---- 焦點（roving tabindex）----
/** 停著的那一筆：前面多了幾筆、重新排序時跟著它走 */
const active = useActiveItem(() => props.items, { keyOf, back: { box: () => listEl.value, focus: (i) => optionEl(i)?.focus() } })
const activeIndex = active.index
const tabStop = computed(() => (activeIndex.value >= 0 ? activeIndex.value : Math.max(0, selectedIndex.value)))
// 外面換了選取的：從那一筆接著移動
watch(model, () => {
  if (selectedIndex.value >= 0) activeIndex.value = selectedIndex.value
})

const rowSlots = useRowSlots()
// ✅ 上百筆時捲到附近才畫；停著的不管捲到哪裡都在。用插槽放自己的內容的，畫過的就留著
const shown = useRowWindow({
  rows: () => props.items,
  keyOf,
  box: () => listEl.value,
  estimate: () => 45,
  keep: () => [tabStop.value],
  stay: () => !!rowSlots().slots.item,
  find: true,
})
function optionEl(i: number): HTMLElement | null {
  return listEl.value?.querySelector<HTMLElement>(`:scope > [data-master-detail-item="${i}"]`) ?? null
}

function select(i: number, fromUser = true): void {
  const item = props.items[i]
  if (item === undefined) return
  activeIndex.value = i
  if (keyAt(i) !== model.value) model.value = keyAt(i)
  if (fromUser) emit('select', item)
}

/** 點擊、Enter：選取；兩頁模式進明細並把焦點移過去 */
function choose(i: number): void {
  select(i)
  if (!split.value) {
    left = null
    detailOpen.value = true
    void nextTick(() => detailEl.value?.focus())
  }
}

function moveTo(i: number): void {
  const n = props.items.length
  if (!n) return
  const next = Math.min(n - 1, Math.max(0, i))
  activeIndex.value = next
  // 很遠的這時候才畫出來：等這一輪更新完
  void nextTick(() => {
    optionEl(next)?.focus()
    optionEl(next)?.scrollIntoView?.({ block: 'nearest' })
  })
  // 並排時選取跟著焦點走：右邊立刻顯示
  if (split.value) select(next)
}

function onListKeydown(e: KeyboardEvent): void {
  if (isInnerKey(e) || isShortcut(e)) return
  switch (e.key) {
    case 'ArrowDown':
      moveTo(active.from(1) + 1)
      break
    case 'ArrowUp':
      moveTo(active.from(-1) - 1)
      break
    case 'Home':
      moveTo(0)
      break
    case 'End':
      moveTo(props.items.length - 1)
      break
    case 'Enter':
    case ' ':
      // 停著的那一筆更新後不見了：不要選到補上來的那一筆
      if (activeIndex.value >= 0) choose(activeIndex.value)
      break
    default:
      return
  }
  e.preventDefault()
}

function back(): void {
  if (split.value) return
  left = model.value
  detailOpen.value = false
  emit('back')
  void nextTick(() => optionEl(tabStop.value)?.focus())
}

function onDetailEscape(e: KeyboardEvent): void {
  if (isImeKey(e)) return
  if (split.value || e.defaultPrevented) return
  // 明細裡的對話框、選單自己處理 Esc 時不要跟著返回
  const target = e.target as HTMLElement | null
  if (target && target !== detailEl.value && target.closest('[role="dialog"],[role="menu"],[role="listbox"]')) return
  e.preventDefault()
  back()
}

defineExpose({
  /** 兩頁模式回到清單 */
  back,
  /** 把焦點放到清單（目前那一筆） */
  focusList: () => optionEl(tabStop.value)?.focus(),
  /** 把焦點放到明細 */
  focusDetail: () => detailEl.value?.focus(),
})
</script>
