<template>
  <div class="flex flex-col gap-1" :class="props.fullWidth ? 'w-full' : ''">
    <label v-if="props.label" :for="id" class="text-sm text-content-secondary">
      {{ props.label }}
    </label>

    <!-- self-start：外框貼齊輸入框寬度（標籤比輸入框寬時，✕ 才不會跑到輸入框外面） -->
    <div class="relative flex items-center" :class="props.fullWidth ? 'w-full' : 'self-start'">
      <!-- 前綴：圖示或 #prefix；寬度量出來決定輸入框左邊留白 -->
      <div v-if="hasPrefix" ref="prefixEl" class="absolute left-2 flex items-center gap-1 text-content-tertiary" :class="props.disabled ? 'text-content-disabled' : ''" data-prefix>
        <slot name="prefix">
          <ChptIcon :size="16" color="current" class="pointer-events-none">{{ props.prefixIcon }}</ChptIcon>
        </slot>
      </div>

      <input
        v-bind="nativeAttrs()"
        :id="id"
        ref="inputRef"
        :type="nativeType"
        v-value="model"
        :placeholder="props.placeholder"
        v-disabled="props.disabled"
        :readonly="props.readonly"
        :maxlength="props.maxlength"
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-describedby="ariaDescribedBy"
        :aria-required="required || undefined"
        @input="handleInput"
        @blur="emit('blur', $event)"
        @focus="emit('focus', $event)"
        class="border rounded-md shadow-sm focus:outline-none focus:ring-1 transition-colors"
        :class="[
          sizeClass,
          props.fullWidth ? 'w-full' : '',
          hasPrefix ? 'pl-8' : '',
          hasSuffix ? 'pr-8' : '',
          invalid
            ? 'border-danger focus:border-danger focus:ring-danger'
            : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus',
          props.disabled ? 'bg-surface-tertiary cursor-not-allowed text-content-disabled' : 'bg-surface-primary text-content-primary',
        ]"
        :style="padStyle"
      />

      <!-- 後綴：清除、字數、顯示密碼、圖示或 #suffix -->
      <div v-if="hasSuffix" ref="suffixEl" class="absolute right-2 flex items-center gap-1 text-content-tertiary pointer-coarse:gap-2" data-suffix>
        <button
          v-if="showClear"
          type="button"
          :aria-label="t.clear"
          class="touch-target inline-flex rounded hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-clear
          @click="handleClear"
        >
          <ChptIcon :size="16" color="current">close</ChptIcon>
        </button>
        <span v-if="props.showCount" :id="countId" class="whitespace-nowrap text-xs tabular-nums" :class="overLimit ? 'text-danger' : ''" data-count>
          <span aria-hidden="true">{{ maxNumber ? `${length} / ${maxNumber}` : length }}</span>
          <span class="sr-only">{{ t.input.count(length, maxNumber) }}</span>
        </span>
        <button
          v-if="isPassword && props.showPassword"
          type="button"
          :aria-label="revealed ? t.input.hidePassword : t.input.showPassword"
          :aria-pressed="revealed"
          :aria-controls="id"
          v-disabled="props.disabled"
          class="touch-target inline-flex rounded hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
          data-reveal
          @mousedown.prevent
          @click="revealed = !revealed"
        >
          <ChptIcon :size="16" color="current">{{ revealed ? 'visibility_off' : 'visibility' }}</ChptIcon>
        </button>
        <slot name="suffix">
          <ChptIcon v-if="props.suffixIcon" :size="16" color="current" class="pointer-events-none">{{ props.suffixIcon }}</ChptIcon>
        </slot>
      </div>
    </div>

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">
      {{ props.errorText }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useSlots, watch } from 'vue'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, useEnterHint, vValue } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'
import { resolveSize, useConfig, useLocale } from '../shared/config'
import ChptIcon from './ChptIcon.vue'
import { useFormField } from '../shared/formContext'
import type { ComponentSize, InputNativeType } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptInput（CHPT 主題） - 通用輸入框元件
 *
 * 特性：
 * - v-model 支援（modelValue）
 * - 完整 Props / Emits 型別定義
 * - 前綴圖示、可清除、錯誤訊息
 * - 一致性寫法（interface + withDefaults + typed emits）
 * - showPassword：type="password" 時顯示「顯示 / 隱藏密碼」切換鈕（aria-pressed）
 * - showCount：右側顯示字數（有 maxlength 時「n / max」），並以 aria-describedby 讓報讀器讀到
 * - #prefix / #suffix 插槽、suffixIcon；左右留白依實際寬度計算，內容多寬都不會壓到文字
 * - code：批號、工號、條碼這類代碼，手機鍵盤打什麼就是什麼（不自動改大寫、不換字）
 * - inputAttrs：直接加在 <input> 上的原生屬性（name、autocomplete、inputmode…）。
 *   一般的 attrs 仍放在外框上（維持原本行為）
 */

interface ChptInputProps {
  /** v-model 值 */
  modelValue?: string | number
  /** 原生 input type */
  type?: InputNativeType
  /** Label */
  label?: string
  /** 佔位符 */
  placeholder?: string
  /** 尺寸 */
  size?: ComponentSize
  /** 是否禁用 */
  disabled?: boolean
  /** 是否唯讀 */
  readonly?: boolean
  /** 可否清除 */
  clearable?: boolean
  /** 是否全寬 */
  fullWidth?: boolean
  /** 前方圖示（Material Symbols） */
  prefixIcon?: string
  /** 最大長度 */
  maxlength?: number | string
  /** 錯誤訊息 */
  errorText?: string
  /** type="password" 時顯示「顯示 / 隱藏密碼」鈕 */
  showPassword?: boolean
  /** 顯示字數 */
  showCount?: boolean
  /** 後方圖示（Material Symbols）；有 #suffix 時以插槽為準 */
  suffixIcon?: string
  /** 編號、代碼（批號、工號、條碼、單號）：手機鍵盤打什麼就是什麼，不改大寫、不換字、不記住打過的。type="search" 一律如此 */
  code?: boolean
  /** 加在 <input> 上的原生屬性，例如 { name: 'password', autocomplete: 'current-password' } */
  inputAttrs?: Record<string, unknown>
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptInputProps>(), {
  modelValue: '',
  type: 'text',
  label: '',
  placeholder: '',
  // 沒傳時看 ChptConfigProvider，再沒有才是 'sm'（見 shared/config.ts）
  size: undefined,
  disabled: false,
  readonly: false,
  clearable: false,
  fullWidth: false,
  prefixIcon: '',
  maxlength: undefined,
  errorText: '',
  showPassword: false,
  showCount: false,
  suffixIcon: '',
  code: false,
  inputAttrs: () => ({}),
})

const config = useConfig()
const size = computed(() => resolveSize(props.size, config, 'sm'))

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'clear'): void
  (e: 'blur', event: FocusEvent): void
  (e: 'focus', event: FocusEvent): void
}>()

/** 目前的內容；沒綁 v-model 時自己記著 */
const model = useOwnValue<string | number | undefined, string>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()

const inputRef = ref<HTMLInputElement | null>(null)

const enterHint = useEnterHint()
/** 手機鍵盤用的屬性；inputAttrs 給的優先 */
const nativeAttrs = () => ({ ...(props.code || props.type === 'search' ? AS_TYPED : {}), enterkeyhint: enterHint(), ...props.inputAttrs })

/** 唯一 id */
/**
 * 元件內部使用的 id。
 * 原本是 computed(() => `…${Math.random()}`)：computed 沒有反應式相依所以值其實穩定，
 * 但 SSR 時伺服器與用戶端會算出不同的值，造成 hydration 不一致。
 * useId()（Vue 3.5+）就是為此設計的。
 */
/**
 * id 與錯誤狀態：放在 ChptFormItem 裡時用 FormItem 給的 id（它的 <label for> 才指得到），
 * 驗證失敗時自動變紅框並以 aria-describedby 指向 FormItem 的錯誤訊息。
 */
const { id, errorId, invalid, describedBy, required } = useFormField(() => props.errorText)
const countId = `${id}-count`
/** inputAttrs 裡的 aria-describedby（例如指向密碼強度）會一起保留，不會被內部的值蓋掉 */
const ariaDescribedBy = computed(() => {
  const extra = props.inputAttrs['aria-describedby']
  return [describedBy.value, props.showCount ? countId : '', typeof extra === 'string' ? extra : ''].filter(Boolean).join(' ') || undefined
})

// ---- 密碼顯示 ----
const isPassword = computed(() => props.type === 'password')
const revealed = ref(false)
const nativeType = computed(() => (isPassword.value && revealed.value ? 'text' : props.type))

// ---- 字數 ----
const length = computed(() => String(model.value ?? '').length)
const maxNumber = computed(() => {
  const n = Number(props.maxlength)
  return Number.isFinite(n) && n > 0 ? n : undefined
})
const overLimit = computed(() => maxNumber.value !== undefined && length.value > maxNumber.value)

// ---- 前後綴 ----
const slots = useSlots()
/** 0 也是值（原本 0 不會出現清除鈕） */
const hasValue = computed(() => model.value !== '' && model.value !== null && model.value !== undefined)
const showClear = computed(() => props.clearable && hasValue.value && !props.disabled && !props.readonly)
const hasPrefix = computed(() => !!props.prefixIcon || !!slots.prefix)
const hasSuffix = computed(
  () => showClear.value || props.showCount || (isPassword.value && props.showPassword) || !!props.suffixIcon || !!slots.suffix
)

/**
 * 左右留白：量前後綴的實際寬度（字數、插槽內容寬度不固定）。
 * 量不到（尚未渲染、測試環境）時退回 pl-8 / pr-8。
 */
const prefixEl = ref<HTMLElement | null>(null)
const suffixEl = ref<HTMLElement | null>(null)
const prefixW = ref(0)
const suffixW = ref(0)
function measure(): void {
  prefixW.value = prefixEl.value?.offsetWidth ?? 0
  suffixW.value = suffixEl.value?.offsetWidth ?? 0
}
let ro: ResizeObserver | null = null
watch(
  [prefixEl, suffixEl],
  (els) => {
    ro?.disconnect()
    ro = null
    measure()
    if (typeof ResizeObserver === 'undefined') return
    ro = new ResizeObserver(measure)
    for (const el of els) if (el) ro.observe(el)
  },
  { flush: 'post', immediate: true }
)
onBeforeUnmount(() => ro?.disconnect())
/** 8px（left-2 / right-2）+ 內容寬 + 8px 間距 */
const padStyle = computed(() => ({
  paddingLeft: hasPrefix.value && prefixW.value ? `${prefixW.value + 16}px` : undefined,
  paddingRight: hasSuffix.value && suffixW.value ? `${suffixW.value + 16}px` : undefined,
}))

/** 尺寸對應 class */
/**
 * 尺寸對應的幾何，高度取自 design tokens 的 control
 * （xs 24 / sm 32 / md 40 / lg 48 / xl 56px），與按鈕同一套。
 *
 * ⚠️ 原本靠 py-* 撐高度，算出來是 22 / 30 / 38 / 46px —— 比同尺寸的按鈕
 *    各矮 2px。工具列上輸入框與按鈕並排時，就是這 2px 讓整列看起來沒對齊。
 *    改用 h-control-* 後兩者完全一致（Tailwind 的 border-box 已把邊框算進去）。
 */
const sizeClass = computed(() => {
  const map: Record<ComponentSize, string> = {
    xs: 'text-xs h-control-xs px-2',
    sm: 'text-sm h-control-sm px-3',
    md: 'text-base h-control-md px-4',
    lg: 'text-lg h-control-lg px-6',
    xl: 'text-xl h-control-xl px-5',
  }
  return map[size.value]
})

/** 輸入事件 */
function handleInput(event: Event): void {
  const value = (event.target as HTMLInputElement).value
  model.value = value
}

/** 清除事件 */
function handleClear(): void {
  model.value = ''
  emit('clear')
  inputRef.value?.focus()
}

defineExpose({
  /** 原生 input */
  input: inputRef,
  focus: () => inputRef.value?.focus(),
  blur: () => inputRef.value?.blur(),
  select: () => inputRef.value?.select(),
})
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>

