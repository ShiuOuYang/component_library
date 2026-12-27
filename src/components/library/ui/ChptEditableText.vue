<template>
  <component :is="props.tag" class="chpt-editable-text min-w-0" :class="textSize" data-chpt-editable-text>
    <!-- 顯示狀態：文字本身就是按鈕，點一下（或 Enter / Space）進入編輯 -->
    <button
      v-if="!editing"
      ref="display"
      type="button"
      v-disabled="props.disabled"
      class="group inline-flex max-w-full items-start gap-1 rounded px-1 -mx-1 text-left font-[inherit] text-inherit transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus hover:bg-surface-tertiary disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:hover:bg-transparent aria-disabled:hover:bg-transparent touch-target-y-sm sr-only-parent"
      :class="isEmpty ? 'text-content-tertiary italic' : ''"
      data-editable-display
      @click="startEdit"
    >
      <span class="min-w-0 break-words" :class="props.multiline ? 'whitespace-pre-wrap' : ''">{{ isEmpty ? props.placeholder || t.empty : model }}</span>
      <!-- 名稱以畫面上的文字開頭（WCAG 2.5.3），再補上「編輯 ○○」說明用途 -->
      <span class="sr-only">{{ t.sep }}{{ t.edit(props.label) }}</span>
      <ChptIcon
        v-if="!props.disabled"
        :size="16"
        color="current"
        class="mt-[0.2em] shrink-0 text-content-tertiary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 no-hover:opacity-100"
        aria-hidden="true"
      >edit</ChptIcon>
    </button>

    <!-- 編輯狀態 -->
    <!-- focusout 看整塊：焦點移到 ✓ / ✕ 不算離開，Tab 才走得到這兩顆按鈕 -->
    <span v-else ref="editor" class="flex w-full min-w-0 flex-col gap-1" @focusout="onFocusOut">
      <span class="flex w-full min-w-0 items-start gap-1">
        <textarea
          v-if="props.multiline"
          ref="field"
          v-live
          v-model="draft"
          :rows="3"
          :maxlength="props.maxlength"
          :aria-label="t.edit(props.label)"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          class="min-w-0 flex-1 resize-y rounded border bg-surface-primary px-2 py-1 font-[inherit] text-inherit text-content-primary focus:outline-none focus:ring-2"
          :class="error ? 'border-danger focus:ring-danger' : 'border-stroke-default focus:ring-stroke-focus'"
          data-editable-field
          @keydown="onKeydown"
        ></textarea>
        <input
          v-else
          ref="field"
          v-live
          v-model="draft"
          type="text"
          enterkeyhint="done"
          :maxlength="props.maxlength"
          :aria-label="t.edit(props.label)"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errorId : undefined"
          class="h-[1.9em] min-w-0 flex-1 rounded border bg-surface-primary px-2 font-[inherit] text-inherit text-content-primary focus:outline-none focus:ring-2"
          :class="error ? 'border-danger focus:ring-danger' : 'border-stroke-default focus:ring-stroke-focus'"
          data-editable-field
          @keydown="onKeydown"
        />
        <!-- mousedown.prevent：按鈕不搶焦點，輸入框就不會先 blur（blur 預設會儲存） -->
        <template v-if="props.showActions">
          <button
            type="button"
            :aria-label="t.save"
            class="inline-flex h-control-sm w-control-sm shrink-0 items-center justify-center rounded text-success hover:bg-success-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            data-editable-save
            @mousedown.prevent
            @click="commit()"
          >
            <ChptIcon :size="18" color="current" aria-hidden="true">check</ChptIcon>
          </button>
          <button
            type="button"
            :aria-label="t.cancel"
            class="inline-flex h-control-sm w-control-sm shrink-0 items-center justify-center rounded text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            data-editable-cancel
            @mousedown.prevent
            @click="cancel()"
          >
            <ChptIcon :size="18" color="current" aria-hidden="true">close</ChptIcon>
          </button>
        </template>
      </span>
      <span v-if="error" :id="errorId" class="text-xs font-normal not-italic text-danger" role="alert" data-editable-error>{{ error }}</span>
    </span>
  </component>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { isImeKey, vLive } from '../shared/typing'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptEditableText（CHPT 主題） - 行內文字編輯
 *
 * 不用另外開對話框就能改名：產線名稱、看板標題、配方名稱、備註。
 * 平常是普通文字（可當標題），點一下變成輸入框。
 *
 *   - 顯示時文字本身是按鈕（Tab 停得到、Enter / Space 進入編輯），名稱是「文字，編輯 ○○」
 *   - 編輯時 Enter 儲存（多行時 Ctrl / ⌘ + Enter）、Esc 取消；點到外面預設儲存（blurAction 可改成取消）
 *   - 另有 ✓ / ✕ 按鈕給觸控使用者
 *   - required / validate 不通過時留在編輯狀態，錯誤以 aria-describedby 連到輸入框
 *   - 值沒變不送事件；結束後焦點回到文字上
 */

interface ChptEditableTextProps {
  /** 目前的文字（v-model） */
  modelValue?: string
  /** 這段文字是什麼（輸入框名稱「編輯 ○○」） */
  label?: string
  /** 空白時顯示的提示 */
  placeholder?: string
  /** 外層標籤：當標題時用 h1–h4 */
  tag?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3' | 'h4'
  /** 字級 */
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'inherit'
  /** 多行（textarea；Ctrl / ⌘ + Enter 儲存） */
  multiline?: boolean
  /** 不可空白 */
  required?: boolean
  /** 自訂驗證：回傳字串表示錯誤訊息 */
  validate?: (value: string) => string | true | null | undefined
  /** 最大長度 */
  maxlength?: number
  /** 儲存前去掉頭尾空白 */
  trim?: boolean
  /** 輸入框失焦時要儲存還是取消 */
  blurAction?: 'save' | 'cancel'
  /** 顯示 ✓ / ✕ 按鈕 */
  showActions?: boolean
  /** 停用 */
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptEditableTextProps>(), {
  modelValue: '',
  label: '',
  placeholder: '',
  tag: 'span',
  size: 'inherit',
  multiline: false,
  required: false,
  validate: undefined,
  maxlength: undefined,
  trim: true,
  blurAction: 'save',
  showActions: true,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  /** 確定修改（值有變才送） */
  (e: 'change', value: string, oldValue: string): void
  /** 進入編輯 */
  (e: 'edit'): void
  /** 取消編輯 */
  (e: 'cancel'): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<string>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.editableText)
useKeepFocus()

const errorId = `${useId()}-error`
const display = ref<HTMLButtonElement | null>(null)
const editor = ref<HTMLElement | null>(null)
const field = ref<HTMLInputElement | HTMLTextAreaElement | null>(null)
const editing = ref(false)
const draft = ref('')
const error = ref('')

const isEmpty = computed(() => !model.value)

const textSize = computed(
  () =>
    ({
      sm: 'text-sm',
      md: 'text-base',
      lg: 'text-lg font-semibold',
      xl: 'text-2xl font-bold',
      inherit: '',
    })[props.size],
)

async function startEdit(): Promise<void> {
  if (props.disabled || editing.value) return
  draft.value = model.value
  error.value = ''
  editing.value = true
  emit('edit')
  await nextTick()
  field.value?.focus()
  field.value?.select()
}

/** 結束編輯；在元件裡結束（Enter、Esc、✓、✕）才把焦點還給文字，點到外面時不搶焦點 */
async function finish(returnFocus: boolean): Promise<void> {
  editing.value = false
  error.value = ''
  if (!returnFocus) return
  await nextTick()
  display.value?.focus()
}

function check(value: string): string {
  if (props.required && !value) return t.value.required
  const result = props.validate?.(value)
  return typeof result === 'string' ? result : ''
}

/** 儲存；驗證不過就留在編輯狀態並回傳 false */
function commit(returnFocus = true): boolean {
  if (!editing.value) return true
  const value = props.trim ? draft.value.trim() : draft.value
  const message = check(value)
  if (message) {
    error.value = message
    // 焦點已經離開時不硬拉回來（會變成鍵盤陷阱）；輸入與錯誤訊息都保留
    if (returnFocus) field.value?.focus()
    return false
  }
  const old = model.value
  if (value !== old) {
    model.value = value
    emit('change', value, old)
  }
  void finish(returnFocus)
  return true
}

function cancel(returnFocus = true): void {
  if (!editing.value) return
  emit('cancel')
  void finish(returnFocus)
}

function onKeydown(event: KeyboardEvent): void {
  if (isImeKey(event)) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation() // 放在 Modal / Drawer 裡時，不要連外層一起關掉
    cancel()
  } else if (event.key === 'Enter') {
    // 多行時 Enter 是換行，Ctrl / ⌘ + Enter 才儲存
    if (props.multiline && !(event.ctrlKey || event.metaKey)) return
    event.preventDefault()
    commit()
  }
}

function onFocusOut(event: FocusEvent): void {
  if (!editing.value) return
  const next = event.relatedTarget as Node | null
  if (next && editor.value?.contains(next)) return
  if (props.blurAction === 'cancel') cancel(false)
  else commit(false)
}

defineExpose({ edit: startEdit, save: () => commit(), cancel: () => cancel() })
</script>
