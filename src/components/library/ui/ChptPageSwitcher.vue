<template>
  <!-- 左側邊緣的細長條：滑鼠移上去就打開；鍵盤、手指按一下打開 -->
  <div
    ref="root"
    class="fixed left-0 top-1/2 -translate-y-1/2 z-50 transition-all duration-300"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @focusout="onFocusOut"
    @keydown.esc="onEscape"
  >
    <!-- 永久可見的觸發條：只有 6px 寬，用手指時往右多 18px 都算 -->
    <button
      ref="trigger"
      type="button"
      class="relative block w-1.5 h-40 bg-gradient-to-b from-primary-400 via-primary-500 to-primary-400 opacity-50 hover:opacity-90 hover:w-2 transition-all duration-300 cursor-pointer rounded-r-full shadow-lg focus:outline-none focus-visible:w-2 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-stroke-focus pointer-coarse:before:absolute pointer-coarse:before:inset-y-0 pointer-coarse:before:left-0 pointer-coarse:before:w-6 pointer-coarse:before:content-['']"
      :aria-label="props.title ?? t.pageSwitcher.title"
      :aria-expanded="isExpanded"
      :aria-controls="isExpanded ? panelId : undefined"
      data-page-trigger
      @click="onTriggerClick"
    ></button>

    <!-- 展開的菜單面板 -->
    <transition name="slide-fade">
      <div
        v-if="isExpanded"
        :id="panelId"
        class="absolute left-2 top-0 bg-surface-primary/95 backdrop-blur-md rounded-r-xl shadow-2xl border-2 border-accent-subtle-border overflow-hidden"
        style="min-width: 220px"
      >
        <!-- 頂部標題 -->
        <div class="px-4 py-2.5 bg-gradient-to-r from-primary-500 to-primary-600 text-white text-sm font-semibold flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12M8 12h12M8 17h12M3 7h.01M3 12h.01M3 17h.01"/>
          </svg>
          {{ props.title ?? t.pageSwitcher.title }}
        </div>

        <!-- 頁面選項 -->
        <div class="py-1">
          <button type="button"
            v-for="page in resolvedPages"
            :key="page.path"
            @click="navigateToPage(page.path)"
            class="page-option"
            :aria-current="isCurrentPage(page.path) ? 'page' : undefined"
            :class="[
              'w-full px-4 py-2.5 text-left text-sm transition-all duration-200 flex items-center gap-3',
              isCurrentPage(page.path)
                ? 'bg-accent-subtle text-accent-strong font-medium border-l-4 border-stroke-focus'
                : 'text-content-primary hover:bg-surface-secondary hover:text-accent border-l-4 border-transparent'
            ]"
          >
            <!-- 圖標（未提供時留一個等寬的空位，讓各列標題仍然對齊） -->
            <component v-if="page.icon" :is="page.icon" class="w-4 h-4 flex-shrink-0" />
            <span v-else class="w-4 h-4 flex-shrink-0" aria-hidden="true" />

            <!-- 標題 -->
            <span class="flex-1">{{ page.title }}</span>

            <!-- 當前頁面指示器 -->
            <svg
              v-if="isCurrentPage(page.path)"
              class="w-4 h-4 text-accent"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
        </div>

        <!-- 底部提示 -->
        <div class="px-4 py-2 bg-surface-secondary text-xs text-content-tertiary border-t border-stroke-light">
          <template v-if="props.footerHint !== undefined">{{ props.footerHint }}</template>
          <template v-else>
            <span class="no-hover:hidden">{{ t.pageSwitcher.footerHint }}</span>
            <span class="hidden no-hover:inline">{{ t.pageSwitcher.footerHintTouch }}</span>
          </template>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onBeforeUnmount, useId, useTemplateRef, type VNode } from 'vue'
import { onClickOutside } from '@vueuse/core'
import { isTouch } from '../shared/touchDrag'
import { useOptionalRouter } from '../shared/useOptionalRouter'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptPageSwitcher（CHPT 主題） - 側邊頁面切換器
 *
 * 左側邊緣滑出面板，支援自訂頁面清單與標題。
 * 滑鼠移到細長條上就打開、移開收起；鍵盤（Tab 到細長條按 Enter）與手指按一下打開，Esc 或點外面收起。
 *
 * 導覽方式（依序取用第一個可用的）：
 *   1. 監聽 @select 事件自行處理
 *   2. 環境中有 vue-router 時自動 router.push()
 *
 * 目前頁面由 activePath 決定；未提供時才回頭讀當前路由。
 *
 * 註：原本這裡內建了 /ncn-dashboard、/yield-monitor、/spc-monitor 三個預設頁面，
 * 那是某一個應用的路由設定，不屬於通用組件庫，已移除 —— pages 現在是必要輸入。
 */

interface PageSwitchItem {
  path: string
  title: string
  icon?: VNode
}

interface ChptPageSwitcherProps {
  /** 面板標題 */
  title?: string
  /** 頁面選項清單 */
  pages?: PageSwitchItem[]
  /** 底部提示文字 */
  footerHint?: string
  /** 目前頁面路徑。提供時進入受控模式（不再讀取當前路由） */
  activePath?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptPageSwitcherProps>(), {
  title: undefined,
  pages: () => [],
  footerHint: undefined,
  activePath: undefined,
})

const emit = defineEmits<{
  (e: 'select', page: PageSwitchItem): void
}>()
useKeepFocus()

const { router, currentPath } = useOptionalRouter()

// 狀態
const isExpanded = ref(false)
const panelId = `${useId()}-panel`
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLElement>('trigger')
/** 滑鼠在上面：面板是移上去打開的，按下細長條不要又收起來 */
let hovering = false
let hideTimeout: ReturnType<typeof setTimeout> | null = null
let collapseTimeout: ReturnType<typeof setTimeout> | null = null

const resolvedPages = computed<PageSwitchItem[]>(() => props.pages)

/** 判斷是否為當前頁面：activePath 優先，其次才看路由 */
function isCurrentPage(path: string): boolean {
  return props.activePath !== undefined ? props.activePath === path : currentPath.value === path
}

function clearTimers(): void {
  if (hideTimeout) clearTimeout(hideTimeout)
  if (collapseTimeout) clearTimeout(collapseTimeout)
  hideTimeout = null
  collapseTimeout = null
}

function open(): void {
  clearTimers()
  isExpanded.value = true
}

function close(): void {
  clearTimers()
  isExpanded.value = false
}

function onPointerEnter(event: PointerEvent): void {
  if (isTouch(event)) return
  hovering = true
  open()
}

function onPointerLeave(event: PointerEvent): void {
  if (isTouch(event)) return
  hovering = false
  // 正在用鍵盤選：滑鼠移走不收，不然焦點會不見
  if (root.value?.querySelector(':focus-visible')) return
  hideTimeout = setTimeout(close, 300)
}

function onTriggerClick(): void {
  if (hovering || !isExpanded.value) open()
  else close()
}

/** 用 Tab 離開：收起來（滑鼠還在上面就留著） */
function onFocusOut(event: FocusEvent): void {
  const to = event.relatedTarget as Node | null
  if (to && !root.value?.contains(to) && !hovering) close()
}

function onEscape(event: KeyboardEvent): void {
  if (!isExpanded.value) return
  event.stopPropagation()
  trigger.value?.focus()
  close()
}

onClickOutside(root, close)

function navigateToPage(path: string): void {
  const page = resolvedPages.value.find((p) => p.path === path)
  if (page) emit('select', page)

  // 有 router 就自動導航；沒有的話交給使用端在 @select 裡處理
  if (router && currentPath.value !== path) {
    router.push(path)
  }

  collapseTimeout = setTimeout(close, 200)
}

// 元件卸載時清掉計時器，避免在已銷毀的元件上改狀態
onBeforeUnmount(clearTimers)
</script>

<style scoped>
.slide-fade-enter-active {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-fade-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-fade-enter-from {
  transform: translateX(-10px);
  opacity: 0;
}
.slide-fade-leave-to {
  transform: translateX(-10px);
  opacity: 0;
}
.page-option {
  position: relative;
  overflow: hidden;
}
.page-option::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 100%;
  background: linear-gradient(90deg, transparent, rgb(var(--t-accent-solid) / 0.1), transparent);
  transition: width 0.3s ease;
}
@media (hover: hover) and (pointer: fine) {
  .page-option:hover::before {
    width: 100%;
  }
}
</style>
