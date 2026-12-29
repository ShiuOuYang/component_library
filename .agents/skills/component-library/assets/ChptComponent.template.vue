<!--
  模板：新的 UI 元件從這一份開始。它是做得完整、真的能用的元件（欄位加按鈕），
  CI 用跟正式元件一樣的規則檢查它、測試它，所以照著寫不會寫出過時的寫法。

  1. 複製成 src/components/library/ui/Chpt你的名稱.vue，把 ChptXxx 全部換成元件名稱
  2. 裡面要放一般的輸入框、下拉、按鈕、對話框：直接用 ChptInput、ChptSelect、ChptButton、ChptModal，
     下面這些事它們都做好了。現成的做不到、要自己畫時才照這裡的寫法
  3. 用不到的整段刪掉；「模板：」開頭的註解看完也刪掉
  4. 匯出、文字、文件、測試還要補哪些：SKILL.md 的「新增一個元件」
-->
<template>
  <div class="flex flex-col gap-1" :class="props.fullWidth ? 'w-full' : 'w-80 max-w-full'">
    <label v-if="props.label" :for="id" class="text-sm text-content-secondary">{{ props.label }}</label>

    <div class="flex items-center gap-2">
      <div class="relative flex min-w-0 flex-1 items-center">
        <!-- 模板：v-value 取代 :value（注音打到一半不會被改掉）；v-disabled 取代 :disabled（停用時鍵盤焦點不會掉到頁首） -->
        <input
          :id="id"
          ref="inputRef"
          v-value="model"
          v-disabled="props.disabled"
          type="text"
          v-bind="AS_TYPED"
          enterkeyhint="done"
          class="w-full rounded-md border pr-8 shadow-sm transition-colors placeholder:text-content-disabled focus:outline-none focus:ring-1"
          :class="[SIZES[size], fieldClass]"
          :placeholder="props.placeholder"
          :aria-invalid="invalid ? 'true' : undefined"
          :aria-describedby="describedBy"
          :aria-required="required || undefined"
          @input="model = ($event.target as HTMLInputElement).value"
          @keydown.enter="onEnter"
        />
        <!-- 模板：只有圖示的按鈕要有 aria-label；矮的小按鈕加 touch-target，手指才按得到；拿掉外框（outline-none）就要自己畫焦點框 -->
        <button
          v-if="model && !props.disabled"
          type="button"
          class="touch-target absolute right-2 inline-flex rounded text-content-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :aria-label="t.clear"
          @click="clear"
        >
          <ChptIcon :size="16" color="current">close</ChptIcon>
        </button>
      </div>

      <!-- 模板：停用的樣式 disabled: 與 aria-disabled: 都要寫（有焦點時 v-disabled 標的是 aria-disabled） -->
      <button
        v-disabled="props.disabled || !model"
        type="button"
        class="inline-flex shrink-0 items-center justify-center gap-1 rounded-md text-white shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-primary disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        :class="[SIZES[size], COLORS[props.color]]"
        @click="submit"
      >
        <ChptIcon v-if="props.icon" :size="18" color="current">{{ props.icon }}</ChptIcon>
        <slot>{{ t.common.confirm }}</slot>
      </button>
    </div>

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptXxx — 一句話說明用途（這一行會出現在元件清單）
 *
 * 跟相近的元件差在哪裡、什麼時候用。特別的行為才寫，看程式就知道的不寫。
 */
import { computed, ref } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { resolveSize, useConfig, useLocale } from '../shared/config'
import { vDisabled } from '../shared/disabled'
import { useFormField } from '../shared/formContext'
import { AS_TYPED, isImeKey, vValue } from '../shared/typing'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import type { ColorVariant, ComponentSize } from '../shared/types/ui.types'

export interface ChptXxxProps {
  /** 目前的內容（v-model）；不寫也能用 */
  modelValue?: string
  label?: string
  placeholder?: string
  /** 按鈕的圖示（Material Symbols 的名稱） */
  icon?: string
  /** 尺寸；沒給時照 ChptConfigProvider 的設定 */
  size?: ComponentSize
  /** 按鈕的顏色 */
  color?: Extract<ColorVariant, 'primary' | 'secondary' | 'success' | 'warning' | 'danger'>
  disabled?: boolean
  /** 撐滿外層的寬度 */
  fullWidth?: boolean
  /** 錯誤訊息；有的話欄位變紅框，並唸給螢幕閱讀器聽 */
  errorText?: string
}

const props = withDefaults(defineProps<ChptXxxProps>(), {
  modelValue: '',
  label: '',
  placeholder: undefined,
  icon: '',
  size: undefined,
  color: 'primary',
  disabled: false,
  fullWidth: false,
  errorText: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  /** 按了按鈕，或在欄位裡按 Enter */
  (e: 'submit', value: string): void
}>()

// 模板：介面文字不寫死。共用的短字已經有了（clear、common.confirm…）；元件自己的文字在 shared/locale.ts（型別、中文）
// 與 shared/locales/enUS.ts（英文）各加一段 xxx，這裡寫成 const t = computed(() => i18n.value.xxx)
const t = useLocale()
const config = useConfig()
const size = computed(() => resolveSize(props.size, config, 'md'))

// 模板：沒寫 v-model 時元件自己記著；有寫、外面沒收下時回到原本的。畫面一律讀 model，不直接讀 props.modelValue
const model = useOwnValue<string>(() => props.modelValue, (value) => emit('update:modelValue', value))
// 模板：有按鈕會不見（這裡是 ✕）就要呼叫，鍵盤焦點才不會跟著不見
useKeepFocus()
// 模板：放進 ChptFormItem 時，自動接上它的標籤、錯誤訊息、必填
const { id, errorId, invalid, describedBy, required } = useFormField(() => props.errorText)

/** 高度用 h-control-*，跟旁邊的 ChptButton、ChptInput 才會一樣高；不用 py-* 撐 */
const SIZES: Record<ComponentSize, string> = {
  xs: 'h-control-xs px-2 text-xs',
  sm: 'h-control-sm px-3 text-sm',
  md: 'h-control-md px-4 text-base',
  lg: 'h-control-lg px-6 text-lg',
  xl: 'h-control-xl px-5 text-xl',
}
/** class 要寫完整，用字串拼的不會有樣式。顏色用主題角色（accent、success…），不用 Tailwind 的色名或色碼：切到深色才會跟著換，改品牌色也只改一個地方 */
const COLORS: Record<NonNullable<ChptXxxProps['color']>, string> = {
  primary: 'bg-accent-solid hover:bg-accent-solid-hover',
  secondary: 'bg-secondary-500 hover:bg-secondary-600',
  success: 'bg-success-solid hover:bg-success-800',
  warning: 'bg-warning-solid hover:bg-warning-800',
  danger: 'bg-danger-solid hover:bg-danger-800',
}
const fieldClass = computed(() => [
  invalid.value ? 'border-danger focus:border-danger focus:ring-danger' : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus',
  props.disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : 'bg-surface-primary text-content-primary',
])

const inputRef = ref<HTMLInputElement | null>(null)

function clear(): void {
  model.value = ''
  inputRef.value?.focus()
}
function submit(): void {
  emit('submit', model.value)
}
/** 注音、拼音選字按的 Enter 不算 */
function onEnter(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  // 放在 <form> 裡時，不要連整張表單一起送出
  event.preventDefault()
  if (model.value) submit()
}

defineExpose({ focus: () => inputRef.value?.focus() })
</script>
