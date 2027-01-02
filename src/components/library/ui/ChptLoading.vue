<template>
  <div class="relative" :aria-busy="props.loading ? 'true' : undefined" data-chpt-loading>
    <!-- 遮罩出現時內容 inert：滑鼠點不到、Tab 也進不去（不然看得到遮罩、鍵盤卻還能操作底下的按鈕） -->
    <div :inert="shown && props.blockInteraction ? true : undefined">
      <slot />
    </div>
    <Transition
      enter-active-class="transition-opacity duration-150 motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150 motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <div
        v-if="shown"
        class="absolute inset-0 z-10 flex items-center justify-center rounded-[inherit] bg-surface-primary/80 text-content-primary"
        data-loading-overlay
      >
        <slot name="indicator">
          <ChptSpinner loading center :size="props.size" :text="props.text" class="text-accent" />
        </slot>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import ChptSpinner from './ChptSpinner.vue'

/**
 * ChptLoading（CHPT 主題） - 區塊載入遮罩
 *
 * 包住一塊內容（卡片、圖表、表單），載入中時蓋上半透明遮罩與 Spinner，舊內容留在底下不閃白。
 *
 *   - 外層 aria-busy：螢幕閱讀器知道這塊正在更新
 *   - 遮罩出現時內容 inert（blockInteraction，預設開）：滑鼠點不到、Tab 進不去
 *   - delay：載入超過這麼久才顯示遮罩，快速的請求不會閃一下（aria-busy 仍立即設定）
 *
 * 不想多包一層元素時，用 v-loading 指令。
 */

interface ChptLoadingProps {
  /** 是否載入中 */
  loading?: boolean
  /** 遮罩上的文字（預設只有圖示，名稱取語系的「載入中」） */
  text?: string
  /** 載入超過幾毫秒才顯示遮罩 */
  delay?: number
  /** 遮罩出現時讓內容無法操作 */
  blockInteraction?: boolean
  /** 圖示大小（px） */
  size?: number
}

const props = withDefaults(defineProps<ChptLoadingProps>(), {
  loading: false,
  text: '',
  delay: 0,
  blockInteraction: true,
  size: 32,
})

const shown = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

watch(
  () => props.loading,
  (loading) => {
    clearTimeout(timer)
    if (!loading) {
      shown.value = false
      return
    }
    if (props.delay > 0) timer = setTimeout(() => (shown.value = true), props.delay)
    else shown.value = true
  },
  { immediate: true },
)

onBeforeUnmount(() => clearTimeout(timer))
</script>
