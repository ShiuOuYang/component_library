<template>
  <span ref="containerRef" class="relative inline-flex">
    <slot />

    <!-- 圓點 / 計數徽章 -->
    <span
      v-if="showBadge"
      class="inline-flex items-center justify-center rounded-full font-medium text-white"
      :class="[$slots.default ? 'absolute' : '', sizeClass, colorClass]"
      :style="$slots.default ? cornerStyle : undefined"
      data-badge
    >
      <template v-if="!props.isDot">{{ displayCount }}</template>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * ChptBadge（CHPT 主題） - 徽章 / 角標元件
 *
 * 特性：
 * - 疊在內容的角落（預設右上角）；沒有放內容時，跟旁邊的文字排在一起
 * - 支援計數、圓點、溢出上限
 * - 可自訂顏色、位置
 * - 完整 Props 型別定義
 */

type BadgeStatus = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'dark'

interface ChptBadgeProps {
  /** 顯示數量 */
  count?: number
  /** 是否為純圓點 */
  isDot?: boolean
  /** 顯示上限（超過顯示 max+） */
  max?: number
  /** 是否顯示（0 時可隱藏） */
  showZero?: boolean
  /** 狀態色 */
  status?: BadgeStatus
  /** 疊在內容的哪個角落 */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  /** 往外移多少（px） */
  offset?: number
  /** 自訂背景色 */
  color?: string
}

const props = withDefaults(defineProps<ChptBadgeProps>(), {
  count: undefined,
  isDot: false,
  max: 99,
  showZero: false,
  status: 'danger',
  position: 'top-right',
  offset: 0,
  color: '',
})

/** 是否顯示徽章 */
const showBadge = computed(() => {
  if (props.isDot) return true
  if (props.count === undefined) return false
  return props.showZero || props.count > 0
})

/** 顯示的計數 */
const displayCount = computed(() => {
  const count = props.count ?? 0
  return count > props.max ? `${props.max}+` : String(count)
})

/**
 * 貼在哪兩邊
 * 🔧 寫成行內樣式：接出來的 class（top-[-${n}px]）Tailwind 掃不到，不會有樣式，徽章會一直停在左上角
 */
const cornerStyle = computed(() => {
  const [vertical, horizontal] = props.position.split('-')
  const outwards = `${-props.offset}px`
  return { [vertical]: outwards, [horizontal]: outwards }
})

/** 尺寸 */
const sizeClass = computed(() => (props.isDot ? 'h-2.5 w-2.5' : 'min-w-[16px] h-[16px] px-1 text-[10px] leading-none'))

/** 顏色 */
const colorClass = computed(() => {
  if (props.color) return props.color
  const map: Record<BadgeStatus, string> = {
    primary: 'bg-accent-solid',
    success: 'bg-success-solid',
    warning: 'bg-warning-solid',
    danger: 'bg-danger-solid',
    info: 'bg-info-solid',
    dark: 'bg-neutral-700',
  }
  return map[props.status] ?? map.danger
})
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
