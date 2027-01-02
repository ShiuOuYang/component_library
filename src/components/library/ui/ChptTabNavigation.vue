<template>
  <div class="relative inline-block">
    <!-- 標籤頁導航 -->
    <div
      class="flex items-center p-1.5 bg-surface-tertiary/80 backdrop-blur-sm rounded-xl border border-stroke-light/50 on-dark:border-stroke-default/50 shadow-inner"
      role="tablist"
    >
      <component
        :is="link.tag"
        v-for="tab in props.tabs"
        :key="tab.path"
        v-bind="link.to(tab.path)"
        role="tab"
        :aria-selected="isActive(tab.path)"
        class="relative px-6 py-2 font-medium rounded-lg transition-all duration-300 ease-out group min-w-[100px] text-center"
        :class="[
          props.fontSize,
          isActive(tab.path)
            ? 'bg-surface-primary text-content-primary shadow-[0_2px_10px_-2px_rgba(0,0,0,0.1)] ring-1 ring-black/5 on-dark:ring-surface-primary/10 transform scale-[1.02]'
            : 'text-content-tertiary hover:text-content-primary hover:bg-surface-primary/40'
        ]"
        @click="handleSelect(tab, $event)"
      >
        <span class="relative z-10">{{ tab.label }}</span>
      </component>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getCurrentInstance } from 'vue'
import { useOptionalRouter } from '../shared/useOptionalRouter'
import { useRouterLink } from '../shared/useRouterLink'

/**
 * ChptTabNavigation（CHPT 主題）- 頁籤導航
 *
 * 兩種使用模式：
 *
 * 1. 路由模式（預設）—— 環境中有 vue-router 時，以 <router-link> 導航，
 *    目前頁籤由當前路由自動判斷：
 *    ```vue
 *    <ChptTabNavigation :tabs="tabs" />
 *    ```
 *
 * 2. 受控模式 —— 傳入 activePath 即由外部決定選中項，
 *    不需要 router 也能運作（Storybook / 測試 / 非路由頁面）：
 *    ```vue
 *    <ChptTabNavigation :tabs="tabs" :active-path="current" @select="current = $event.path" />
 *    ```
 *
 * 之所以不再直接呼叫 useRoute()：那會讓元件硬性要求使用端一定要有 router 實例，
 * 沒有的話直接拿到 undefined 而崩潰。
 */

interface TabNavigationItem {
  path: string
  label: string
}

interface ChptTabNavigationProps {
  /** 頁籤清單 */
  tabs?: TabNavigationItem[]
  /** 字體大小 class */
  fontSize?: string
  /**
   * 目前選中的路徑。提供時進入受控模式（不再讀取當前路由）。
   */
  activePath?: string
}

const props = withDefaults(defineProps<ChptTabNavigationProps>(), {
  tabs: () => [],
  fontSize: 'text-sm',
  activePath: undefined,
})

const emit = defineEmits<{
  (e: 'select', tab: TabNavigationItem): void
}>()

const { hasRouter, currentPath } = useOptionalRouter()
const link = useRouterLink()
const instance = getCurrentInstance()

/** 判斷頁籤是否為當前項：activePath 優先，其次才看路由 */
function isActive(path: string): boolean {
  return props.activePath !== undefined ? props.activePath === path : currentPath.value === path
}

function handleSelect(tab: TabNavigationItem, event: MouseEvent): void {
  // 🔧 沒有 router、選哪一個由外面決定時，頁籤是一般的連結：不擋下來的話，瀏覽器會整頁換到那個網址
  const newTab = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
  if (!hasRouter.value && props.activePath !== undefined && instance?.vnode.props?.onSelect && !newTab) event.preventDefault()
  emit('select', tab)
}
</script>
