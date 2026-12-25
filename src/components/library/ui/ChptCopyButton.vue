<template>
  <span class="inline-flex sr-only-parent">
  <button
    type="button"
    :aria-label="props.label ? undefined : copied ? t.copy.copiedSubject(ariaSubject) : t.copy.copySubject(ariaSubject)"
    :title="copied ? copiedLabel : (props.tooltip ?? t.copy.copy)"
    v-disabled="props.disabled"
    class="inline-flex items-center justify-center gap-1 rounded text-content-tertiary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
    :class="[props.label ? 'h-control-xs px-2 text-xs' : 'h-control-xs min-w-control-xs', copied ? '!text-success' : '']"
    @click="copy"
  >
    <ChptIcon :size="16" color="current">{{ copied ? 'check' : failed ? 'error' : 'content_copy' }}</ChptIcon>
    <span v-if="props.label">{{ copied ? copiedLabel : props.label }}</span>
  </button>
  <!-- 結果要唸出來：按鈕的文字變了但焦點沒動，螢幕閱讀器不會自己報讀。
       放在按鈕外面：放裡面會變成按鈕名稱的一部分（「已複製 已複製」） -->
  <span class="sr-only" aria-live="polite">{{ copied ? copiedLabel : failed ? t.copy.failed : '' }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useClipboard } from '../shared/useClipboard'

/**
 * ChptCopyButton（CHPT 主題） - 複製到剪貼簿
 *
 * 放在工單號、序號、API 金鑰、程式碼旁邊。按下後圖示變勾勾 2 秒，並以 live region 報讀「已複製」。
 *
 * 用 useClipboard：navigator.clipboard 不支援（非 https、舊瀏覽器）或被擋時退回 execCommand('copy')，
 * 兩者都失敗才顯示錯誤圖示並送出 error 事件。
 */

interface ChptCopyButtonProps {
  /** 要複製的文字 */
  text: string
  /** 按鈕上的文字；不給時只有圖示 */
  label?: string
  /** 只有圖示時，螢幕閱讀器要唸的對象（「工單號」）；不給時唸出內容本身 */
  subject?: string
  tooltip?: string
  copiedText?: string
  /** 「已複製」狀態維持多久（ms） */
  resetAfter?: number
  disabled?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptCopyButtonProps>(), {
  label: '',
  subject: '',
  tooltip: undefined,
  copiedText: undefined,
  resetAfter: 2000,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'copy', text: string): void
  (e: 'error', error: unknown): void
}>()

const { copied, failed, error, copy: writeClipboard } = useClipboard({ resetAfter: () => props.resetAfter })
const copiedLabel = computed(() => props.copiedText ?? t.value.copy.copied)
const ariaSubject = computed(() => props.subject || props.text)

async function copy(): Promise<void> {
  if (props.disabled) return
  const text = props.text
  if (await writeClipboard(text)) emit('copy', text)
  else emit('error', error.value)
}

defineExpose({ copy })
</script>
