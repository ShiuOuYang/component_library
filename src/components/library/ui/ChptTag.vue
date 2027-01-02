<template>
  <span
    class="inline-flex items-center gap-1 rounded-full font-medium transition-all"
    :class="[sizeClass, colorClass]"
  >
    <slot name="icon">
      <ChptIcon v-if="props.icon" :size="iconSize" color="current">{{ props.icon }}</ChptIcon>
    </slot>

    <slot>{{ props.label }}</slot>

    <button
      v-if="props.closable"
      type="button"
      class="relative flex items-center cursor-pointer rounded-full before:absolute before:-inset-1 before:content-[''] pointer-coarse:before:-inset-1.5 hover:bg-surface-primary/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus transition-colors"
      :aria-label="props.label ? t.tag.closeWithLabel(props.label) : t.tag.close"
      v-tap-guard="false"
      @click="handleClose"
    >
      <ChptIcon :size="closeSize" color="current">close</ChptIcon>
    </button>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ChptIcon from './ChptIcon.vue'
import type { ComponentSize, ColorVariant } from '../shared/types/ui.types'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptTag（CHPT 主題） - 標籤 / 膠囊元件
 *
 * 特性：
 * - 多種顏色語意、尺寸、可選圖示
 * - 支援可關閉（closable）與關閉事件
 * - 完整 Props / Emits 型別定義
 */

interface ChptTagProps {
  /** 標籤文字 */
  label?: string
  /** 顏色語意 */
  color?: ColorVariant | 'primary'
  /** 是否為輪廓樣式 */
  isOutline?: boolean
  /** 尺寸 */
  size?: ComponentSize
  /** 前置圖示（Material Symbols） */
  icon?: string
  /** 是否可關閉 */
  closable?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptTagProps>(), {
  label: '',
  color: 'primary',
  isOutline: false,
  size: 'sm',
  icon: '',
  closable: false,
})

const emit = defineEmits<{
  (e: 'close', event: MouseEvent): void
}>()
useKeepFocus(undefined, { siblings: true })

/** 尺寸對應 class */
const sizeClass = computed(() => {
  const map: Record<ComponentSize, string> = {
    xs: 'text-[10px] px-1.5 py-0.5',
    sm: 'text-xs px-2 py-1',
    md: 'text-sm px-2.5 py-1',
    lg: 'text-base px-3 py-1.5',
    xl: 'text-lg px-3.5 py-2',
  }
  return map[props.size]
})

/** 顏色對應 class（solid / outline） */
const colorClass = computed(() => {
  const solidMap: Record<string, string> = {
    primary: 'bg-accent-subtle text-accent-strong',
    secondary: 'bg-secondary-100 text-secondary-600',
    success: 'bg-success-subtle-hover text-success-on-subtle',
    warning: 'bg-warning-subtle-hover text-warning-on-subtle',
    danger: 'bg-danger-subtle-hover text-danger-on-subtle',
    info: 'bg-info-subtle-hover text-info-on-subtle',
    dark: 'bg-neutral-700 text-neutral-100',
    light: 'bg-surface-secondary text-content-secondary border border-stroke-light',
  }
  const outlineMap: Record<string, string> = {
    primary: 'bg-transparent text-accent border border-primary-400',
    secondary: 'bg-transparent text-secondary-600 on-dark:text-secondary-200 border border-secondary-300',
    success: 'bg-transparent text-success border border-success-400',
    warning: 'bg-transparent text-warning border border-warning-400',
    danger: 'bg-transparent text-danger border border-danger',
    info: 'bg-transparent text-info border border-info-400',
    dark: 'bg-transparent text-content-primary border border-neutral-500',
    light: 'bg-transparent text-content-tertiary border border-stroke-default',
  }
  const map = props.isOutline ? outlineMap : solidMap
  return map[props.color] ?? map.primary
})

/** 圖示尺寸 */
const iconSize = computed(() =>
  ({ xs: 12, sm: 14, md: 16, lg: 18, xl: 20 })[props.size] ?? 14
)

/** 關閉紐尺寸 */
const closeSize = computed(() =>
  ({ xs: 10, sm: 12, md: 14, lg: 16, xl: 18 })[props.size] ?? 12
)

/** 有圖示時的文字色彩 */

/** 關閉事件 */
function handleClose(event: MouseEvent): void {
  emit('close', event)
}
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
