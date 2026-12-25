<template>
  <div class="flex flex-col gap-4 sr-only-parent">
    <!-- 步驟列：走過的步驟可以點回去 -->
    <nav :aria-label="t.navLabel">
      <ol class="flex items-center gap-1 overflow-x-auto pb-1">
        <li v-for="(s, i) in props.steps" :key="s.key" class="flex min-w-0 shrink-0 items-center" :class="i < props.steps.length - 1 ? 'flex-1' : ''">
          <button
            type="button"
            class="group flex items-center gap-2 rounded-md px-1 py-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-default aria-disabled:cursor-default sr-only-parent"
            v-disabled="!canGoTo(i)"
            :aria-current="i === current ? 'step' : undefined"
            :data-step-nav="s.key"
            @click="goTo(i)"
          >
            <span
              class="flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold"
              :class="nodeClass(i)"
              aria-hidden="true"
            >
              <ChptIcon v-if="statusOf(i) === 'error'" :size="16" color="current">priority_high</ChptIcon>
              <ChptIcon v-else-if="statusOf(i) === 'done'" :size="16" color="current">check</ChptIcon>
              <template v-else>{{ i + 1 }}</template>
            </span>
            <span class="flex min-w-0 flex-col">
              <span class="whitespace-nowrap text-sm" :class="labelClass(i)">{{ s.title }}</span>
              <span v-if="s.description" class="hidden whitespace-nowrap text-xs text-content-tertiary sm:block">{{ s.description }}</span>
            </span>
            <span class="sr-only">{{ t.status[statusOf(i)] }}</span>
          </button>
          <span v-if="i < props.steps.length - 1" class="mx-2 h-0.5 min-w-[16px] flex-1 rounded-full" :class="statusOf(i) === 'done' ? 'bg-accent-solid' : 'bg-surface-muted'" aria-hidden="true"></span>
        </li>
      </ol>
    </nav>

    <ChptForm ref="formRef" :model="props.model" :rules="props.rules" :label-position="props.labelPosition" :label-width="props.labelWidth" :disabled="props.disabled">
      <!-- 每一步都留在 DOM（v-show）：欄位一直註冊在表單裡，最後送出才能一次驗證全部 -->
      <section
        v-for="(s, i) in props.steps"
        v-show="i === current"
        :key="s.key"
        :aria-labelledby="`${uid}-h-${i}`"
        class="flex flex-col gap-4"
        :data-step-panel="s.key"
        @keydown.enter="onEnter"
      >
        <h3 :id="`${uid}-h-${i}`" :ref="(el) => (headings[i] = el as HTMLElement | null)" tabindex="-1" class="text-base font-semibold text-content-primary focus:outline-none">
          {{ t.stepOf(i + 1, props.steps.length, s.title) }}
        </h3>
        <slot :name="`step-${s.key}`" :step="s" :index="i" />
      </section>
    </ChptForm>

    <div class="flex flex-wrap items-center gap-2 border-t border-stroke-light pt-4">
      <slot name="extra" :step="props.steps[current]" :index="current" />
      <ChptButton v-if="current > 0" class="ml-auto" color="secondary" is-outline icon="arrow_back" :disabled="props.disabled || busy" data-prev @click="prev">
        {{ props.prevText ?? t.prev }}
      </ChptButton>
      <ChptButton
        v-if="!isLast"
        :class="current > 0 ? '' : 'ml-auto'"
        color="primary"
        :disabled="props.disabled || busy"
        data-next
        @click="next"
      >
        {{ props.nextText ?? t.next }}
      </ChptButton>
      <ChptButton
        v-else
        :class="current > 0 ? '' : 'ml-auto'"
        color="primary"
        icon="check"
        :loading="props.submitting || busy"
        :disabled="props.disabled"
        data-submit
        @click="submit"
      >
        {{ props.submitText ?? t.submit }}
      </ChptButton>
    </div>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptForm from './ChptForm.vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import type { FormRules } from '../shared/formValidation'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isImeKey } from '../shared/typing'

/**
 * ChptStepForm（CHPT 主題） - 分步表單
 *
 * 把一張長表單拆成幾步：每一步放自己的 ChptFormItem（插槽 #step-<key>），「下一步」只驗證這一步的欄位（steps[].fields），
 * 最後「送出」驗證全部；若有前面步驟的欄位不合格，自動跳回那一步並聚焦第一個錯誤。
 * - 每一步都留在 DOM（v-show），所以欄位值與錯誤狀態都保留，送出時能一次驗證
 * - 在輸入框按 Enter 是「下一步」，不會直接送出整張表
 * - 步驟列：走過的步驟可以點回去（linear=false 時任何步驟都能點）；驗證失敗的步驟標驚嘆號
 * - 換步驟時焦點移到該步的標題，螢幕閱讀器會唸「第 2 步，共 4 步：…」
 */

export interface StepFormStep {
  key: string
  title: string
  description?: string
  /** 這一步要驗證的欄位（ChptFormItem 的 prop）；沒給就不驗證 */
  fields?: string[]
}

export type StepFormStatus = 'pending' | 'current' | 'done' | 'error'

export interface ChptStepFormProps {
  /** 表單資料（同 ChptForm） */
  model: Record<string, unknown>
  /** 驗證規則（同 ChptForm） */
  rules?: FormRules
  steps: StepFormStep[]
  /** 目前步驟（v-model:step，從 0 起算） */
  step?: number
  /** 只能依序前進（走過的步驟仍可點回去）；false 時步驟列任何步驟都能點 */
  linear?: boolean
  /** 送出中（使用端呼叫 API 時設 true，送出鈕顯示載入中） */
  submitting?: boolean
  disabled?: boolean
  labelPosition?: 'top' | 'left'
  labelWidth?: string
  prevText?: string
  nextText?: string
  submitText?: string
}

const props = withDefaults(defineProps<ChptStepFormProps>(), {
  rules: () => ({}),
  step: undefined,
  linear: true,
  submitting: false,
  disabled: false,
  labelPosition: 'top',
  labelWidth: '8rem',
  prevText: undefined,
  nextText: undefined,
  submitText: undefined,
})

const emit = defineEmits<{
  (e: 'update:step', step: number): void
  /** 換步驟（to, from） */
  (e: 'change', to: number, from: number): void
  /** 全部驗證通過 */
  (e: 'submit', model: Record<string, unknown>): void
  /** 送出時驗證失敗（欄位 → 錯誤訊息） */
  (e: 'invalid', errors: Record<string, string>): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.stepForm)
useKeepFocus()
const uid = useId()

type FormApi = { validate: (fields?: string | string[], options?: { focus?: boolean }) => Promise<{ valid: boolean; errors: Record<string, string> }> }
const formRef = ref<FormApi | null>(null)
const headings: (HTMLElement | null)[] = []

const inner = ref(props.step ?? 0)
const current = computed(() => Math.min(Math.max(0, props.step ?? inner.value), Math.max(0, props.steps.length - 1)))
watch(
  () => props.step,
  (v) => {
    if (v !== undefined) inner.value = v
  },
)
const isLast = computed(() => current.value >= props.steps.length - 1)

/** 走到過的最遠步驟 */
const reached = ref(current.value)
/** 最近一次驗證失敗的步驟 */
const errorSteps = ref(new Set<number>())
const busy = ref(false)
const announcement = ref('')

function statusOf(i: number): StepFormStatus {
  if (errorSteps.value.has(i)) return 'error'
  if (i === current.value) return 'current'
  if (i < reached.value || (i < current.value)) return 'done'
  return 'pending'
}
const canGoTo = (i: number) => !props.disabled && i !== current.value && (!props.linear || i <= reached.value)

const nodeClass = (i: number) =>
  ({
    error: 'border-danger bg-danger-solid text-content-on-solid',
    current: 'border-accent-solid bg-surface-primary text-accent-on-subtle',
    done: 'border-accent-solid bg-accent-solid text-content-on-solid',
    pending: 'border-stroke-default bg-surface-primary text-content-tertiary',
  })[statusOf(i)]
const labelClass = (i: number) =>
  ({ error: 'font-semibold text-danger', current: 'font-semibold text-content-primary', done: 'text-content-primary', pending: 'text-content-tertiary' })[statusOf(i)]

async function setStep(i: number) {
  const from = current.value
  if (i === from || i < 0 || i >= props.steps.length) return
  inner.value = i
  reached.value = Math.max(reached.value, i)
  emit('update:step', i)
  emit('change', i, from)
  announcement.value = t.value.stepOf(i + 1, props.steps.length, props.steps[i].title)
  await nextTick()
  headings[i]?.focus()
}

/** 驗證這一步；回傳是否通過 */
async function validateStep(i = current.value, focus = true): Promise<boolean> {
  const fields = props.steps[i]?.fields
  if (!fields?.length || !formRef.value) {
    errorSteps.value.delete(i)
    return true
  }
  const { valid } = await formRef.value.validate(fields, { focus })
  const next = new Set(errorSteps.value)
  if (valid) next.delete(i)
  else next.add(i)
  errorSteps.value = next
  return valid
}

async function next() {
  if (busy.value || isLast.value) return
  busy.value = true
  try {
    if (await validateStep()) await setStep(current.value + 1)
  } finally {
    busy.value = false
  }
}

function prev() {
  if (current.value > 0) setStep(current.value - 1)
}

async function goTo(i: number) {
  if (!canGoTo(i)) return
  // 往後跳（非 linear）時先驗證目前這一步
  if (i > current.value && !(await validateStep())) return
  await setStep(i)
}

async function submit() {
  if (busy.value || props.submitting || !formRef.value) return
  busy.value = true
  try {
    const { valid, errors } = await formRef.value.validate(undefined, { focus: false })
    // 每一步重新標錯
    const bad = new Set<number>()
    props.steps.forEach((s, i) => {
      if (s.fields?.some((f) => f in errors)) bad.add(i)
    })
    errorSteps.value = bad
    if (valid) {
      emit('submit', props.model)
      return
    }
    emit('invalid', errors)
    // 跳到第一個有錯的步驟並聚焦錯誤欄位
    const first = Math.min(...bad)
    if (Number.isFinite(first) && first !== current.value) await setStep(first)
    await validateStep(Number.isFinite(first) ? first : current.value, true)
    announcement.value = t.value.hasErrors(Object.keys(errors).length)
  } finally {
    busy.value = false
  }
}

function onEnter(e: KeyboardEvent) {
  // 輸入法選字、欄位自己用掉的 Enter（加標籤、選建議、編輯器換行）不換步驟
  if (isImeKey(e) || e.defaultPrevented) return
  const el = e.target as HTMLElement
  // 多行文字與按鈕照常；其他輸入框按 Enter 是下一步（最後一步是送出）
  if (el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON' || el.getAttribute('role') === 'combobox') return
  e.preventDefault()
  if (isLast.value) submit()
  else next()
}

defineExpose({
  next,
  prev,
  /** 跳到某一步（受 linear 限制） */
  goTo,
  /** 驗證全部並送出 */
  submit,
  /** 驗證目前（或指定）步驟 */
  validateStep: (i?: number) => validateStep(i ?? current.value, false),
})
</script>
