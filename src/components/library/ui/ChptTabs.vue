<template>
  <div>
    <!-- 導覽列：分頁太多時水平捲動 -->
    <div class="flex items-end border-b border-stroke-light" :class="{ 'justify-center': props.centered }">
      <div
        ref="tabList"
        class="flex min-w-0 overflow-x-auto [scrollbar-width:thin]"
        role="tablist"
        :aria-label="props.ariaLabel || undefined"
        @keydown="onKeydown"
      >
        <div
          v-for="(tab, index) in props.tabs"
          :key="keyOf(tab, index)"
          class="relative flex shrink-0 items-center"
          :data-tab-wrap="index"
        >
          <button
            :id="tabId(index)"
            type="button"
            class="relative cursor-pointer whitespace-nowrap px-4 py-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
            :class="[
              isActive(index) ? 'text-accent font-medium' : 'text-content-tertiary hover:text-content-primary',
              isDisabled(tab) ? 'opacity-50 cursor-not-allowed' : '',
              isClosable(tab) ? 'pr-8' : '',
            ]"
            role="tab"
            :aria-selected="isActive(index)"
            :aria-controls="panelId(index)"
            :tabindex="index === tabStop ? 0 : -1"
            :aria-keyshortcuts="isClosable(tab) ? 'Delete' : undefined"
            v-disabled="isDisabled(tab)"
            @click="select(index, tab)"
            @focus="focusIndex = index"
          >
            <span class="flex items-center gap-2">
              <ChptIcon v-if="tab.icon" :size="16" :color="isActive(index) ? 'accent' : 'content-tertiary'">
                {{ tab.icon }}
              </ChptIcon>
              <span>{{ tab.label }}</span>
              <ChptBadge v-if="tab.badge !== undefined" :count="tab.badge" status="danger" size="sm" />
            </span>

            <!-- 底線 indicator -->
            <span
              class="absolute left-0 right-0 -bottom-[1px] h-0.5 rounded-full transition-all"
              :class="isActive(index) ? 'bg-accent-solid' : 'bg-transparent'"
            />
          </button>
          <!--
            關閉鈕：不放在 tab 按鈕裡（按鈕不能巢狀）；鍵盤用 Delete 關閉（tab 上標了 aria-keyshortcuts）。
            對輔助科技隱藏：tablist 底下只能有 tab，多一個按鈕會讓結構不合法（axe aria-required-children），
            螢幕閱讀器也會把它念成清單裡的一員
          -->
          <button
            v-if="isClosable(tab)"
            type="button"
            tabindex="-1"
            aria-hidden="true"
            class="absolute right-1.5 inline-flex size-5 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-content-primary touch-target"
            :aria-label="t.close(tab.label)"
            v-tap-guard="false"
            data-close-tab
            @click="close(index, tab)"
          >
            <ChptIcon :size="14" color="current">close</ChptIcon>
          </button>
        </div>
      </div>
      <button
        v-if="props.addable"
        type="button"
        class="mb-1 ml-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :aria-label="t.add"
        data-add-tab
        @click="emit('add')"
      >
        <ChptIcon :size="18" color="current">add</ChptIcon>
      </button>
    </div>

    <!-- 內容：keepAlive 時看過的分頁保留（v-show），否則只渲染目前這頁 -->
    <div class="pt-5">
      <template v-for="(tab, index) in props.tabs" :key="keyOf(tab, index)">
        <div
          v-if="isActive(index) || (props.keepAlive && visited.has(keyOf(tab, index)))"
          v-show="isActive(index)"
          :id="panelId(index)"
          role="tabpanel"
          :aria-labelledby="tabId(index)"
          :tabindex="hasPanel(tab, index) ? 0 : undefined"
          class="chpt-tabs-panel focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        >
          <slot :name="`panel-${index}`" :tab="tab" :index="index">
            <slot name="panel" :tab="tab" :index="index">
              {{ tab.content }}
            </slot>
          </slot>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, useSlots, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptBadge from './ChptBadge.vue'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { useActiveItem } from '../shared/useActiveItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isShortcut } from '../shared/typing'

/**
 * ChptTabs（CHPT 主題） - 選項卡元件
 *
 * 特性：
 * - tabs 陣列定義頁籤，可搭配 icon / badge
 * - v-model 控制目前 index
 * - 支援 panel-N 插槽自訂每個面板內容
 * - 照 WAI-ARIA tabs：tab ↔ tabpanel 以 aria-controls / aria-labelledby 關聯；
 *   ← → 切換（略過停用、頭尾循環）、Home / End，只有目前的頁籤在 Tab 順序裡（roving tabindex）
 * - closable（全部或單一頁籤）顯示關閉鈕，也可以在頁籤上按 Delete；add 鈕發 add 事件。
 *   元件不自己增刪 tabs，由使用端改陣列（關掉目前這頁時，使用端決定要切到哪一頁）
 * - 分頁太多時水平捲動，目前的頁籤自動捲到看得見
 * - keepAlive：看過的分頁保留在 DOM（表單輸入、捲動位置不會因切換而消失）
 */

export interface ChptTabItem {
  label: string
  icon?: string
  content?: string
  badge?: number
  disabled?: boolean
  /** 可關閉（覆蓋元件的 closable） */
  closable?: boolean
  /** 穩定的識別值；分頁會增刪時請給，避免面板狀態錯位 */
  key?: string | number
}

export interface ChptTabsProps {
  /** 頁籤定義 */
  tabs?: ChptTabItem[]
  /** 目前 index（v-model） */
  modelValue?: number
  /** 是否水平置中 */
  centered?: boolean
  /**
   * 動態判斷某個頁籤是否停用。
   * 與 ChptTabItem.disabled 同時存在時，任一為 true 即停用。
   */
  disabledTab?: (tab: ChptTabItem) => boolean
  /** 頁籤可關閉 */
  closable?: boolean
  /** 顯示新增鈕 */
  addable?: boolean
  /** 看過的分頁保留在 DOM */
  keepAlive?: boolean
  /** tablist 的無障礙名稱 */
  ariaLabel?: string
}

const props = withDefaults(defineProps<ChptTabsProps>(), {
  tabs: () => [],
  modelValue: 0,
  centered: false,
  disabledTab: undefined,
  closable: false,
  addable: false,
  keepAlive: false,
  ariaLabel: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void
  (e: 'change', index: number): void
  /** 按下關閉（使用端從 tabs 移除） */
  (e: 'close', index: number, tab: ChptTabItem): void
  /** 按下新增 */
  (e: 'add'): void
}>()

const slots = useSlots()
const i18n = useLocale()
const t = computed(() => i18n.value.tabs)
useKeepFocus()
const uid = useId()
const tabId = (i: number) => `${uid}-tab-${i}`
const panelId = (i: number) => `${uid}-panel-${i}`
const keyOf = (tab: ChptTabItem, i: number) => tab.key ?? i

const activeIndex = ref(props.modelValue || 0)
const tabList = useTemplateRef<HTMLElement>('tabList')
/** 照畫面上的順序 */
const tabEls = () => tabList.value?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []
/** 鍵盤焦點所在的頁籤（roving tabindex）：頁籤增減、換順序時跟著它走 */
const active = useActiveItem(() => props.tabs.map((tab, i) => ({ tab, key: keyOf(tab, i) })), {
  keyOf: (row) => row.key,
  skip: (row) => isDisabled(row.tab),
  back: { box: () => tabList.value, focus: (i) => tabEls()[i]?.focus() },
})
const focusIndex = active.index
/** 按 Tab 進來停在哪一個；原本那個不見了就是目前這一頁 */
const tabStop = computed(() => (focusIndex.value >= 0 ? focusIndex.value : Math.max(0, Math.min(activeIndex.value, props.tabs.length - 1))))
const visited = ref(new Set<string | number>())

watch(
  () => props.modelValue,
  (value) => {
    activeIndex.value = value || 0
    focusIndex.value = activeIndex.value
  },
  { immediate: true }
)
// 記下看過的分頁。只在換了一頁時做：頁籤定時更新（徽章的數字）時，自己捲去看別的頁籤不會被拉回來
watch(
  [activeIndex, () => props.tabs[activeIndex.value] && keyOf(props.tabs[activeIndex.value], activeIndex.value)] as const,
  async ([, key]) => {
    if (key !== undefined) visited.value.add(key)
    await nextTick()
    // 目前的頁籤捲到看得見；等下一個影格（字重改變等版面更新完）再捲，連續新增分頁時才不會只露出一半
    const el = tabEls()[activeIndex.value]
    requestAnimationFrame(() => el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
  },
  { immediate: true }
)

function isActive(index: number): boolean {
  return activeIndex.value === index
}

/** 頁籤是否停用：item 自身的 disabled 或 disabledTab() 任一成立 */
function isDisabled(tab: ChptTabItem): boolean {
  return Boolean(tab.disabled) || Boolean(props.disabledTab?.(tab))
}

/** 內容寫在別的地方、只拿來當頁籤用時，面板是空的：不要讓 Tab 停在一個看不到的地方 */
function hasPanel(tab: ChptTabItem, index: number): boolean {
  return Boolean(tab.content || slots.panel || slots[`panel-${index}`])
}

function isClosable(tab: ChptTabItem): boolean {
  return tab.closable ?? props.closable
}

function select(index: number, tab: ChptTabItem): void {
  if (isDisabled(tab)) return
  activeIndex.value = index
  focusIndex.value = index
  emit('update:modelValue', index)
  emit('change', index)
}

function close(index: number, tab: ChptTabItem): void {
  emit('close', index, tab)
}

function focusTab(i: number) {
  if (i < 0) return
  focusIndex.value = i
  tabEls()[i]?.focus()
  // 選取跟著焦點（automatic activation）
  select(i, props.tabs[i])
}

function onKeydown(e: KeyboardEvent): void {
  if (isShortcut(e)) return
  switch (e.key) {
    case 'ArrowRight':
      e.preventDefault()
      return focusTab(active.next(1))
    case 'ArrowLeft':
      e.preventDefault()
      return focusTab(active.next(-1))
    case 'Home':
      e.preventDefault()
      return focusTab(active.first())
    case 'End':
      e.preventDefault()
      return focusTab(active.first(-1))
    case 'Delete': {
      const cur = focusIndex.value
      const tab = props.tabs[cur]
      if (tab && isClosable(tab)) {
        e.preventDefault()
        close(cur, tab)
      }
    }
  }
}
</script>
