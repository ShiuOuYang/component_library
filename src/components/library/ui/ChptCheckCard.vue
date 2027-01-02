<template>
  <fieldset
    :id="id"
    class="chpt-check-card min-w-0 border-0 p-0 m-0"
    :aria-labelledby="props.label ? undefined : formItem?.labelId?.value"
    :aria-describedby="groupDescribedBy"
    v-disabled="props.disabled"
    data-chpt-check-card
  >
    <legend v-if="props.label" class="mb-2 p-0 text-sm font-medium text-content-primary">{{ props.label }}</legend>
    <p v-if="limitText" :id="limitId" class="-mt-1 mb-2 text-xs text-content-secondary" data-check-card-limit>{{ limitText }}</p>

    <div class="grid gap-3" :style="{ gridTemplateColumns: `repeat(auto-fill, minmax(min(${props.minWidth}, 100%), 1fr))` }" v-bind="range.bind">
      <label
        v-for="(option, i) in props.options"
        :key="String(option.value)"
        class="relative flex min-w-0 gap-3 rounded-lg border-2 text-content-primary transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-stroke-focus has-[:focus-visible]:ring-offset-2"
        :class="[
          props.size === 'sm' ? 'p-3' : 'p-4',
          isChecked(option) ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-primary',
          isDisabled(option) ? 'cursor-not-allowed opacity-60' : isChecked(option) ? 'cursor-pointer' : 'cursor-pointer hover:border-stroke-medium',
        ]"
        data-check-card-option
        :data-checked="isChecked(option) || undefined"
      >
        <!-- 真正的 radio / checkbox：鍵盤（方向鍵 / 空白鍵）、表單、螢幕閱讀器都靠它 -->
        <input
          :type="props.multiple ? 'checkbox' : 'radio'"
          class="sr-only"
          :name="name"
          :value="String(option.value)"
          :checked="isChecked(option)"
          v-controlled
          v-disabled="isDisabled(option)"
          :aria-labelledby="`${id}-o${i}-title`"
          :aria-describedby="optionDescribedBy(option, i)"
          :aria-invalid="invalid ? 'true' : undefined"
          @change="toggle(option)"
        />
        <ChptIcon
          v-if="option.icon"
          :size="props.size === 'sm' ? 22 : 28"
          color="current"
          class="shrink-0"
          :class="isChecked(option) ? 'text-accent' : 'text-content-secondary'"
          aria-hidden="true"
        >{{ option.icon }}</ChptIcon>
        <span class="min-w-0 flex-1">
          <span class="flex flex-wrap items-center gap-x-2 gap-y-1 pr-6">
            <span :id="`${id}-o${i}-title`" class="font-medium text-content-primary" :class="props.size === 'sm' ? 'text-sm' : 'text-base'">{{ option.title }}</span>
            <span
              v-if="option.tag"
              :id="`${id}-o${i}-tag`"
              class="rounded-full bg-accent-solid px-2 py-0.5 text-xs font-medium text-white"
            >{{ option.tag }}</span>
          </span>
          <span v-if="option.description" :id="`${id}-o${i}-desc`" class="mt-1 block text-sm text-content-secondary">{{ option.description }}</span>
          <slot :option="option" :checked="isChecked(option)" />
        </span>
        <!-- 右上角的勾選記號（純視覺；狀態由 input 本身傳達） -->
        <span
          class="absolute right-3 top-3 flex h-5 w-5 items-center justify-center border-2 transition-colors"
          :class="[
            props.multiple ? 'rounded' : 'rounded-full',
            isChecked(option) ? 'border-accent bg-accent-solid text-white' : 'border-stroke-default bg-surface-primary',
          ]"
          aria-hidden="true"
        >
          <ChptIcon v-if="isChecked(option)" :size="14" color="current" weight="700">check</ChptIcon>
        </span>
      </label>
    </div>

    <p v-if="props.errorText" :id="errorId" class="mt-2 text-sm text-danger" data-check-card-error>{{ props.errorText }}</p>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { FORM_ITEM_KEY, useFormField } from '../shared/formContext'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRangeCheck } from '../shared/useRangeCheck'
import { useOwnValue } from '../shared/useOwnValue'
import { vControlled } from '../shared/controlled'

/**
 * ChptCheckCard（CHPT 主題） - 選擇卡片
 *
 * 選項需要多一點說明時，用卡片取代一排小圓點：選方案、選產線、選報表範本、選出貨方式。
 *
 *   - 每張卡片裡是真正的 radio（單選）或 checkbox（multiple）：
 *     單選用方向鍵切換、多選用 Tab + 空白鍵，表單與螢幕閱讀器行為都是原生的
 *   - 名稱是卡片標題，說明與標籤（例如「推薦」）以 aria-describedby 補充
 *   - 外層是 fieldset + legend；放在 ChptFormItem 裡時以 FormItem 的標籤命名
 *   - multiple 時可設 max：選滿後其他卡片暫時停用，並顯示「最多 N 項，已選 M 項」
 */

export interface CheckCardOption {
  value: string | number
  title: string
  description?: string
  /** Material Symbols 圖示 */
  icon?: string
  /** 標題旁的小標籤，例如「推薦」 */
  tag?: string
  disabled?: boolean
}
export type CheckCardValue = string | number | null | (string | number)[]

interface ChptCheckCardProps {
  /** 單選時是一個值；multiple 時是陣列 */
  modelValue?: CheckCardValue
  options: CheckCardOption[]
  /** 多選 */
  multiple?: boolean
  /** 多選上限（0 表示不限） */
  max?: number
  /** 群組標籤（legend） */
  label?: string
  /** 每張卡片的最小寬度；容器夠寬時自動排成多欄 */
  minWidth?: string
  size?: 'sm' | 'md'
  disabled?: boolean
  errorText?: string
}

const props = withDefaults(defineProps<ChptCheckCardProps>(), {
  modelValue: null,
  multiple: false,
  max: 0,
  label: '',
  minWidth: '14rem',
  size: 'md',
  disabled: false,
  errorText: '',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: CheckCardValue): void
  /** 使用者改變選擇 */
  (e: 'change', value: CheckCardValue): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<CheckCardValue | undefined, CheckCardValue>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
useKeepFocus()
const formItem = inject(FORM_ITEM_KEY, null)
const { id, errorId, invalid, describedBy } = useFormField(() => props.errorText)
const name = `${id}-name`
const limitId = `${id}-limit`

const selected = computed<(string | number)[]>(() => {
  const v = model.value
  if (Array.isArray(v)) return v
  return v === null || v === undefined ? [] : [v]
})

const isChecked = (option: CheckCardOption) => selected.value.includes(option.value)
const full = computed(() => props.multiple && props.max > 0 && selected.value.length >= props.max)
const isDisabled = (option: CheckCardOption) => props.disabled || !!option.disabled || (full.value && !isChecked(option))

const limitText = computed(() => (props.multiple && props.max > 0 ? i18n.value.checkCard.limit(props.max, selected.value.length) : ''))
const groupDescribedBy = computed(() => [limitText.value ? limitId : '', describedBy.value ?? ''].filter(Boolean).join(' ') || undefined)

function optionDescribedBy(option: CheckCardOption, i: number): string | undefined {
  const ids = [option.tag ? `${id}-o${i}-tag` : '', option.description ? `${id}-o${i}-desc` : '', invalid.value ? describedBy.value ?? '' : '']
  return ids.filter(Boolean).join(' ') || undefined
}

/** 按住 Shift 勾：從上一次勾的到這一張一起改，一樣不超過 max */
const range = useRangeCheck<CheckCardOption['value']>(() => props.options.filter((o) => !o.disabled).map((o) => o.value))

function toggle(option: CheckCardOption): void {
  if (isDisabled(option)) return
  let next: CheckCardValue
  if (props.multiple) {
    const set = new Set(selected.value)
    const { keys, on } = range.pick(option.value, (v) => set.has(v))
    for (const v of keys) {
      if (!on) set.delete(v)
      else if (!(props.max > 0) || set.size < props.max) set.add(v)
    }
    // 照選項順序排，不照點的順序：存檔、比對都比較穩定
    next = props.options.filter((o) => set.has(o.value)).map((o) => o.value)
  } else {
    next = option.value
  }
  model.value = next
  emit('change', next)
}
</script>
