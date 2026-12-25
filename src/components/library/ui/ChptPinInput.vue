<template>
  <div class="flex flex-col gap-1 w-fit max-w-full">
    <!-- 多個輸入框共用一個標籤：span + aria-labelledby 命名群組，點標籤時聚焦第一個空格 -->
    <span v-if="props.label" :id="labelId" class="text-sm text-content-secondary cursor-default" @click="focus()">
      {{ props.label }}
    </span>

    <div
      role="group"
      :aria-labelledby="groupLabelledBy"
      :aria-describedby="describedBy"
      class="grid max-w-full items-center"
      :class="gapClass"
      :style="{ gridTemplateColumns: gridColumns }"
    >
      <template v-for="i in props.length" :key="i">
        <span
          v-if="props.groupSize > 0 && i > 1 && (i - 1) % props.groupSize === 0"
          class="text-content-tertiary select-none"
          aria-hidden="true"
        >–</span>
        <input
          :id="i === 1 ? id : undefined"
          :ref="(el) => (cellEls[i - 1] = el as HTMLInputElement | null)"
          :type="props.mask ? 'password' : 'text'"
          :inputmode="props.type === 'numeric' ? 'numeric' : 'text'"
          :pattern="props.type === 'numeric' ? '[0-9]*' : undefined"
          :autocomplete="i === 1 ? 'one-time-code' : 'off'"
          autocapitalize="characters"
          spellcheck="false"
          v-value="chars[i - 1] ?? ''"
          v-disabled="props.disabled"
          :tabindex="i - 1 === tabStop ? 0 : -1"
          :aria-label="cellName(i)"
          :aria-invalid="invalid ? 'true' : undefined"
          :aria-required="i === 1 && required ? 'true' : undefined"
          class="w-full min-w-0 rounded-md border text-center font-mono tabular-nums shadow-sm transition-colors focus:outline-none focus:ring-2 caret-transparent"
          :class="[
            sizeClass,
            invalid
              ? 'border-danger focus:border-danger focus:ring-danger/40'
              : chars[i - 1]
                ? 'border-stroke-medium focus:border-stroke-focus focus:ring-stroke-focus/40'
                : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus/40',
            props.disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : 'bg-surface-primary text-content-primary',
          ]"
          data-pin-cell
          @focus="onFocus(i - 1, $event)"
          @blur="at = -1"
          @input="onInput(i - 1, $event)"
          @keydown="onKeydown(i - 1, $event)"
          @paste="onPaste(i - 1, $event)"
        />
      </template>
    </div>

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, nextTick, ref } from 'vue'
import { vDisabled } from '../shared/disabled'
import { isImeKey, isShortcut, vValue } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'
import { FORM_ITEM_KEY, useFormField } from '../shared/formContext'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptPinInput（CHPT 主題） - 驗證碼 / PIN 輸入
 *
 * 簡訊驗證碼、設備解鎖 PIN、主管授權碼：固定長度、一格一個字。v-model 是字串（已填的部分）。
 *
 *   - 打一個字自動跳下一格；在已填的格子打字是取代
 *   - 貼上（或手機簡訊自動填入，整串會進到第一格）自動拆到各格
 *   - Backspace：格子有字刪掉這個字；空格子刪前一個字並回到前一格
 *   - ← → 移動、Home / End 跳到頭尾
 *   - 只能從前往後填：點到後面的空格時焦點移到第一個空格，值不會有洞
 *   - 整組只有一個 Tab 停靠點（第一個空格），再按一次 Tab 就到下一個欄位
 *   - 全部填滿時送出 complete
 *
 * type：numeric（只收數字，手機叫出數字鍵盤）或 alphanumeric（英數，自動轉大寫）。
 * mask：用密碼框顯示圓點（PIN 碼）。
 */

interface ChptPinInputProps {
  /** v-model：已填的字 */
  modelValue?: string
  /** 格數 */
  length?: number
  /** 可輸入的字元 */
  type?: 'numeric' | 'alphanumeric'
  /** 遮蔽輸入（顯示圓點） */
  mask?: boolean
  /** 每幾格中間加一個分隔線（0 = 不分組），例如 3 → 123–456 */
  groupSize?: number
  label?: string
  disabled?: boolean
  size?: 'sm' | 'md' | 'lg'
  errorText?: string
}

const props = withDefaults(defineProps<ChptPinInputProps>(), {
  modelValue: '',
  length: 6,
  type: 'numeric',
  mask: false,
  groupSize: 0,
  label: '',
  disabled: false,
  size: 'md',
  errorText: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  /** 全部填滿時（使用者輸入造成的） */
  (e: 'complete', value: string): void
}>()

/** 目前的內容；沒綁 v-model 時自己記著 */
const model = useOwnValue<string | undefined, string>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
useKeepFocus()
const { id, errorId, invalid, describedBy: fieldDescribedBy, required } = useFormField(() => props.errorText)
const labelId = `${id}-label`
const formItem = inject(FORM_ITEM_KEY, null)
const groupLabelledBy = computed(() => (props.label ? labelId : formItem?.labelId?.value))
const describedBy = computed(() => fieldDescribedBy.value)

const cellEls: (HTMLInputElement | null)[] = []

const allowed = computed(() => (props.type === 'numeric' ? /[0-9]/ : /[A-Za-z0-9]/))
/** 只留可輸入的字元；英數轉大寫 */
function clean(text: string): string {
  const out = [...text].filter((c) => allowed.value.test(c)).join('')
  return props.type === 'alphanumeric' ? out.toUpperCase() : out
}

const value = computed(() => clean(model.value ?? '').slice(0, props.length))
const chars = computed(() => [...value.value])

/** 第一個空格；全滿時最後一格 */
const firstEmpty = computed(() => Math.min(value.value.length, props.length - 1))
/** 有焦點的那一格，沒有是 -1 */
const at = ref(-1)
/** 🔧 每一格都停的話，停到後面的空格又被送回第一個空格：按 Tab 永遠出不去 */
const tabStop = computed(() => (at.value < 0 ? firstEmpty.value : at.value))

const cellName = (i: number) => {
  const name = i18n.value.pinInput.cell(i, props.length)
  return props.label ? `${props.label} ${name}` : name
}

function focusCell(index: number): void {
  const i = Math.max(0, Math.min(props.length - 1, index))
  const el = cellEls[i]
  if (!el) return
  el.focus()
  el.select()
}

function commit(next: string, focusAt: number): void {
  const v = next.slice(0, props.length)
  const was = value.value
  if (v !== was) model.value = v
  // 值沒變時 Vue 不會重畫，輸入框裡打錯的字要自己清掉
  nextTick(() => {
    cellEls.forEach((el, i) => {
      if (el && el.value !== (v[i] ?? '')) el.value = v[i] ?? ''
    })
    focusCell(focusAt)
  })
  if (v.length === props.length && v !== was) emit('complete', v)
}

/** 從第 index 格開始放入一串字（取代後面的字） */
function insertAt(index: number, text: string): void {
  const v = value.value
  const start = Math.min(index, v.length)
  const next = (v.slice(0, start) + text + v.slice(start + text.length)).slice(0, props.length)
  commit(next, Math.min(start + text.length, props.length - 1))
}

function onFocus(index: number, event: FocusEvent): void {
  // 只能從前往後填：跳到第一個空格
  if (index > firstEmpty.value) {
    focusCell(firstEmpty.value)
    return
  }
  at.value = index
  ;(event.target as HTMLInputElement).select()
}

function onInput(index: number, event: Event): void {
  const el = event.target as HTMLInputElement
  const raw = el.value
  // 取代模式下輸入框裡會同時有舊字與新字；舊字在前或在後都可能（看游標位置），去掉一個舊字
  const old = chars.value[index] ?? ''
  let typed = raw
  if (old && raw.length > 1) typed = raw.startsWith(old) ? raw.slice(old.length) : raw.endsWith(old) ? raw.slice(0, -old.length) : raw
  const text = clean(typed)
  if (!text) {
    el.value = old
    return
  }
  insertAt(index, text)
}

function onPaste(index: number, event: ClipboardEvent): void {
  event.preventDefault()
  const text = clean(event.clipboardData?.getData('text') ?? '')
  if (text) insertAt(index, text)
}

function onKeydown(index: number, event: KeyboardEvent): void {
  // Ctrl + Backspace 照樣刪字；Alt + ←（上一頁）這些交給瀏覽器
  if (isImeKey(event) || (isShortcut(event) && event.key !== 'Backspace' && event.key !== 'Delete')) return
  const v = value.value
  switch (event.key) {
    case 'Backspace': {
      event.preventDefault()
      if (index < v.length) commit(v.slice(0, index) + v.slice(index + 1), index)
      else if (index > 0) commit(v.slice(0, index - 1) + v.slice(index), index - 1)
      break
    }
    case 'Delete':
      event.preventDefault()
      if (index < v.length) commit(v.slice(0, index) + v.slice(index + 1), index)
      break
    case 'ArrowLeft':
      event.preventDefault()
      focusCell(index - 1)
      break
    case 'ArrowRight':
      event.preventDefault()
      if (index < v.length) focusCell(index + 1)
      break
    case 'Home':
      event.preventDefault()
      focusCell(0)
      break
    case 'End':
      event.preventDefault()
      focusCell(firstEmpty.value)
      break
  }
}

const sizeClass = computed(
  () =>
    ({
      sm: 'h-control-sm text-sm',
      md: 'h-control-md text-lg',
      lg: 'h-control-lg text-xl',
    })[props.size],
)
const gapClass = computed(() => (props.size === 'sm' ? 'gap-x-1.5' : 'gap-x-2'))

/**
 * 每格一欄 minmax(0, 格寬)：容器夠寬時是方正的格子，窄螢幕（手機）時一起縮小，不會超出容器。
 * （用 flex 加固定寬度時，容器的最小寬度就是所有格子加起來，縮不下去）
 */
const CELL_WIDTH = { sm: '2rem', md: '2.5rem', lg: '3rem' } as const
const gridColumns = computed(() => {
  const cell = `minmax(0, ${CELL_WIDTH[props.size]})`
  const cols: string[] = []
  for (let i = 1; i <= props.length; i++) {
    if (props.groupSize > 0 && i > 1 && (i - 1) % props.groupSize === 0) cols.push('auto')
    cols.push(cell)
  }
  return cols.join(' ')
})

/** 聚焦第一個空格（全滿時最後一格） */
function focus(): void {
  focusCell(firstEmpty.value)
}
function clear(): void {
  commit('', 0)
}

defineExpose({ focus, clear })
</script>
