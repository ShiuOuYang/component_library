<template>
  <nav :aria-label="t.breadcrumbNav.label" class="flex items-center flex-wrap gap-1">
    <template v-for="(item, index) in props.items" :key="index">
      <!-- 分隔符 -->
      <ChptIcon v-if="index > 0" :size="16" color="content-tertiary" class="mx-1">
        {{ props.separator }}
      </ChptIcon>

      <!-- 最後一項為目前位置 -->
      <span
        v-if="index === props.items.length - 1"
        class="text-content-primary font-medium text-sm"
        aria-current="page"
      >
        <slot :name="`item-${index}`" :item="item">
          {{ item.label }}
        </slot>
      </span>

      <!-- 可點擊項：沒有 vue-router 時是一般的連結 -->
      <component
        :is="link.tag"
        v-else-if="item.to && link.to(item.to)"
        v-bind="link.to(item.to)"
        class="touch-target text-content-tertiary hover:text-accent transition-colors text-sm cursor-pointer"
      >
        <slot :name="`item-${index}`" :item="item">
          {{ item.label }}
        </slot>
      </component>

      <!-- 沒有 to 的項目：用 button（原本是 span，鍵盤到不了） -->
      <button
        v-else
        type="button"
        class="rounded-sm text-content-tertiary hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus transition-colors text-sm cursor-pointer touch-target"
        @click="handleClick(item)"
      >
        <slot :name="`item-${index}`" :item="item">
          {{ item.label }}
        </slot>
      </button>
    </template>
  </nav>
</template>

<script setup lang="ts">
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRouterLink } from '../shared/useRouterLink'

/**
 * ChptBreadcrumb（CHPT 主題） - 麵包屑導覽元件
 *
 * 特性：
 * - 支援連結（有 vue-router 時是 router-link，沒有時是一般的 <a>）或點擊事件
 * - 可自訂分隔符與插槽
 * - 完整 Props / Emits 型別定義
 */

interface BreadcrumbItem {
  label: string
  to?: string | Record<string, unknown>
}

interface ChptBreadcrumbProps {
  /** 麵包屑項目 */
  items?: BreadcrumbItem[]
  /** 分隔符（Material Symbols 圖示名） */
  separator?: string
}

const props = withDefaults(defineProps<ChptBreadcrumbProps>(), {
  items: () => [],
  separator: 'chevron_right',
})

const t = useLocale()
const link = useRouterLink()
const emit = defineEmits<{
  (e: 'select', item: BreadcrumbItem): void
}>()
useKeepFocus()

function handleClick(item: BreadcrumbItem): void {
  emit('select', item)
}
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
