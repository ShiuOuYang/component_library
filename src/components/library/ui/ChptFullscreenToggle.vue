<template>
  <button
    v-if="state.isSupported"
    type="button"
    :aria-label="props.label ? undefined : text"
    :title="text"
    v-disabled="props.disabled"
    class="inline-flex shrink-0 items-center justify-center gap-1 rounded text-content-secondary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
    :class="props.label ? 'h-control-sm px-2 text-sm' : 'h-control-sm min-w-control-sm'"
    data-fullscreen-toggle
    @click="state.toggle"
  >
    <ChptIcon :size="20" color="current">{{ state.isFullscreen.value ? 'fullscreen_exit' : 'fullscreen' }}</ChptIcon>
    <span v-if="props.label">{{ text }}</span>
  </button>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useFullscreen } from '../shared/useFullscreen'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptFullscreenToggle（CHPT 主題） - 全螢幕切換按鈕
 *
 * 放在看板、儀表板、圖表卡片的右上角。target 不給時整頁全螢幕；
 * keepAwake 時全螢幕期間螢幕不會自動關閉（電視牆、產線看板）。
 * 瀏覽器不支援（例如 iPhone）時不顯示。
 */

interface ChptFullscreenToggleProps {
  /** 要全螢幕的元素；不給時整頁 */
  target?: HTMLElement | null
  /** 全螢幕期間保持螢幕常亮 */
  keepAwake?: boolean
  /** 顯示文字（「全螢幕」/「離開全螢幕」）；預設只有圖示 */
  label?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptFullscreenToggleProps>(), {
  target: null,
  keepAwake: false,
  label: false,
  disabled: false,
})

const emit = defineEmits<{
  /** 進入 / 離開全螢幕（包含按 Esc 離開） */
  (e: 'change', fullscreen: boolean): void
}>()

const i18n = useLocale()
useKeepFocus()
const state = useFullscreen(() => props.target, { keepAwake: () => props.keepAwake })
const text = computed(() => (state.isFullscreen.value ? i18n.value.fullscreen.exit : i18n.value.fullscreen.enter))

watch(state.isFullscreen, (v) => emit('change', v))

defineExpose({
  enter: state.enter,
  exit: state.exit,
  toggle: state.toggle,
  isFullscreen: state.isFullscreen,
})
</script>
