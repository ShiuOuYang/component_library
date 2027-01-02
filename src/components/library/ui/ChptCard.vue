<template>
  <div
    :id="clickable() && !props.title ? contentId : undefined"
    class="rounded-xl border border-stroke-light bg-surface-primary text-content-primary shadow-sm sr-only-parent"
    :class="[
      props.fullWidth ? 'w-full' : '',
      paddingClass,
      props.hoverable ? 'transition-shadow hover:shadow-md cursor-pointer' : '',
    ]"
    @click="handleClick"
  >
    <!--
      有人聽 click 的卡片：鍵盤停在這顆看不見的按鈕上，按 Enter 的 click 冒泡到外層，跟用滑鼠點一樣。
      不把整張卡片做成 role="button"：裡面常常還有別的按鈕，按鈕裡面不能再有按鈕
    -->
    <template v-if="clickable()">
      <button
        type="button"
        class="sr-only"
        :aria-label="props.title || undefined"
        :aria-labelledby="props.title ? undefined : contentId"
        data-card-button
      ></button>
      <span class="focus-cover" aria-hidden="true"></span>
    </template>

    <slot name="header">
      <div
        v-if="props.title || $slots.extra"
        class="flex items-center justify-between border-b border-stroke-light px-5 py-3.5"
      >
        <div class="flex items-center gap-2">
          <ChptIcon v-if="props.icon" :size="18" color="content-tertiary">{{ props.icon }}</ChptIcon>
          <h3 v-if="props.title" class="font-semibold text-content-primary text-sm">
            {{ props.title }}
          </h3>
        </div>
        <slot name="extra" />
      </div>
    </slot>

    <slot />

    <div v-if="$slots.footer" class="border-t border-stroke-light bg-surface-secondary rounded-b-xl px-5 py-3">
      <slot name="footer" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, useAttrs, useId } from 'vue'
import ChptIcon from './ChptIcon.vue'

/**
 * ChptCard（CHPT 主題） - 卡片容器元件
 *
 * 特性：
 * - 統一的標題 / 內容 / 底部插槽結構
 * - 支援 header、extra、footer 插槽
 * - 有聽 click 時鍵盤也停得到、按 Enter 一樣會觸發（不用自己加 tabindex）
 * - 完整 Props 型別定義
 */

type CardPadding = 'none' | 'sm' | 'md' | 'lg'

interface ChptCardProps {
  /** 標題 */
  title?: string
  /** 前置圖示（Material Symbols） */
  icon?: string
  /** 內邊距 */
  padding?: CardPadding
  /** 是否全寬 */
  fullWidth?: boolean
  /** 是否可 hover 效果 */
  hoverable?: boolean
}

const props = withDefaults(defineProps<ChptCardProps>(), {
  title: '',
  icon: '',
  padding: 'sm',
  fullWidth: false,
  hoverable: false,
})

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void
}>()

const instance = getCurrentInstance()
const attrs = useAttrs()
/** 有人聽 click 才需要停在上面；自己寫了 tabindex 的是自己處理鍵盤，再加一個會按一次、觸發兩次 */
const clickable = (): boolean => Boolean(instance?.vnode.props?.onClick) && attrs.tabindex === undefined
const uid = useId()
/** 沒有標題時，用整張卡片的內容當按鈕的名稱（使用端自己寫了 id 就用它的） */
const contentId = computed(() => (attrs.id as string | undefined) ?? uid)

const paddingClass = computed(() => {
  // 若含 header/footer 結構，內容區縮排統一用 sm；none 代表內容零間距
  const map: Record<CardPadding, string> = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  }
  return map[props.padding]
})

function handleClick(event: MouseEvent): void {
  emit('click', event)
}
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
