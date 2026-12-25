<template>
  <Teleport :to="teleportTo">
    <div
      ref="region"
      v-top-layer="newest"
      v-above-keyboard
      class="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2 pointer-events-none"
      role="region"
      :aria-label="t.toast.label"
    >
      <TransitionGroup
        enter-active-class="transition-all duration-300 ease-out"
        enter-from-class="opacity-0 -translate-y-3"
        enter-to-class="opacity-100 translate-y-0"
        leave-active-class="transition-all duration-200 ease-in"
        leave-to-class="opacity-0 translate-y-3"
      >
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="pointer-events-auto flex items-center gap-3 rounded-lg shadow-lg px-4 py-3 border border-stroke-light bg-surface-primary"
          :class="borderColor(toast.type)"
          :role="toast.type === 'danger' ? 'alert' : 'status'"
          :aria-live="toast.type === 'danger' ? 'assertive' : 'polite'"
        >
          <ChptIcon :size="18" :color="iconColor(toast.type)" aria-hidden="true">
            {{ iconName(toast.type) }}
          </ChptIcon>

          <!-- 訊息本體：原本整個元件從未渲染 toast.content，
               提示只會顯示一個圖示和關閉鈕，使用者看不到任何文字 -->
          <span class="text-sm text-content-primary whitespace-pre-line">{{ toast.content }}</span>

          <button
            type="button"
            class="flex items-center text-content-tertiary hover:text-content-primary transition-colors touch-target-md"
            :aria-label="t.toast.close"
            v-tap-guard="false"
            @click="remove(toast.id)"
          >
            <ChptIcon :size="16" aria-hidden="true">close</ChptIcon>
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useToast } from '../shared/useToast'
import type { ChptToastItem } from '../shared/useToast'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vAboveKeyboard } from '../shared/visibleArea'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptToast（CHPT 主題） - 全域輕提示容器
 *
 * 在全域掛載一次（例如 App.vue）：
 * ```vue
 * <ChptToast />
 * ```
 * 之後任何頁面皆可：
 * ```ts
 * const toast = useToast()
 * toast.success('成功') / toast.error('失敗') / toast.info(...) / toast.warning(...)
 * ```
 */

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const { toasts, remove } = useToast()
const teleportTo = useOverlayTarget()
const region = useTemplateRef<HTMLElement>('region')
useKeepFocus(() => region.value, { back: true })
/** 最新的一則：多了一則就再看一次有沒有被最上層的清單蓋住；沒有訊息時不用留在最上層 */
const newest = computed(() => toasts[toasts.length - 1]?.id ?? false)

function iconName(type: ChptToastItem['type']): string {
  const map: Record<string, string> = {
    success: 'check_circle',
    info: 'info',
    warning: 'warning',
    danger: 'error',
  }
  return map[type]
}

function iconColor(type: ChptToastItem['type']): string {
  const map: Record<string, string> = {
    success: 'success-500',
    info: 'info-500',
    warning: 'warning-600',
    danger: 'danger-500',
  }
  return map[type]
}

/** 左側色條（只靠圖示顏色區分類型，對色覺障礙者辨識度不足） */
function borderColor(type: ChptToastItem['type']): string {
  const map: Record<string, string> = {
    success: 'border-l-4 border-l-success-500',
    info: 'border-l-4 border-l-info-500',
    warning: 'border-l-4 border-l-warning-600',
    danger: 'border-l-4 border-l-danger-500',
  }
  return map[type]
}
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
