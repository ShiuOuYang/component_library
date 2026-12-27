<template>
  <div class="flex flex-col gap-1" :class="props.fullWidth ? 'w-full' : 'w-fit'">
    <!-- 兩個輸入框共用一個標籤：用 span + aria-labelledby 命名群組，點標籤時聚焦開始時間 -->
    <span
      v-if="props.label"
      :id="labelId"
      class="text-sm text-content-secondary cursor-default"
      @click="focus"
    >{{ props.label }}</span>

    <div
      role="group"
      :aria-labelledby="groupLabelledBy"
      :aria-describedby="describedBy"
      class="flex flex-wrap items-center gap-x-2 gap-y-1"
      :class="props.fullWidth ? 'w-full' : ''"
    >
      <ChptTimePicker
        ref="startPicker"
        :model-value="start"
        :aria-label="sideName(t.rangeStart)"
        :show-seconds="props.showSeconds"
        :minute-step="props.minuteStep"
        :second-step="props.secondStep"
        :min="props.min"
        :max="startMax"
        :placeholder="props.startPlaceholder"
        :clearable="props.clearable"
        :disabled="props.disabled"
        :size="props.size"
        :full-width="props.fullWidth"
        :class="props.fullWidth ? 'min-w-0 flex-1' : ''"
        data-side="start"
        @update:model-value="(v: string | null) => set(0, v)"
        @change="emitChange"
      />
      <!-- 破折號跟著結束時間：窄螢幕換行時不會孤零零留在行尾 -->
      <span class="flex items-center gap-2" :class="props.fullWidth ? 'min-w-0 flex-1' : ''">
        <span class="text-content-tertiary" aria-hidden="true">–</span>
        <ChptTimePicker
          :model-value="end"
          :aria-label="sideName(t.rangeEnd)"
          :show-seconds="props.showSeconds"
          :minute-step="props.minuteStep"
          :second-step="props.secondStep"
          :min="endMin"
          :max="props.max"
          :placeholder="props.endPlaceholder"
          :clearable="props.clearable"
          :disabled="props.disabled"
          :size="props.size"
          :full-width="props.fullWidth"
          :class="props.fullWidth ? 'min-w-0 flex-1' : ''"
          data-side="end"
          @update:model-value="(v: string | null) => set(1, v)"
          @change="emitChange"
        />
      </span>
      <span v-if="summary" :id="summaryId" class="flex items-center gap-1.5 text-xs text-content-tertiary tabular-nums whitespace-nowrap">
        <span
          v-if="crossesMidnight"
          class="rounded bg-warning-subtle px-1.5 py-0.5 font-medium text-warning-on-subtle"
          data-next-day
        >{{ t.nextDay }}</span>
        <span>{{ durationText }}</span>
      </span>
    </div>

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, useId, useTemplateRef } from 'vue'
import ChptTimePicker from './ChptTimePicker.vue'
import { FORM_ITEM_KEY } from '../shared/formContext'
import { useLocale } from '../shared/config'
import type { ComponentSize } from '../shared/types/ui.types'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptTimeRangePicker（CHPT 主題） - 時間區間
 *
 * 班別、停機時段、可用時段這類「從幾點到幾點」。v-model 是 [開始, 結束]，
 * 每一邊是 'HH:mm'（showSeconds 時 'HH:mm:ss'）或 null。
 *
 * 兩邊各是一個完整的 ChptTimePicker（打字、面板、鍵盤操作都一樣），外層以標籤命名成一個群組。
 *
 * allowOvernight：
 *   - false（預設）：結束不能早於開始；開始的面板上限是結束、結束的下限是開始
 *   - true：夜班 22:00 – 06:00 這種跨午夜的區間；結束早於（或等於）開始時標「隔日」，
 *     時長以跨日計算
 *
 * 兩邊都有值時在右側顯示時長，並以 aria-describedby 讓螢幕閱讀器一起念出。
 */

export type TimeRange = [string | null, string | null]

interface ChptTimeRangePickerProps {
  /** v-model：[開始, 結束] */
  modelValue?: TimeRange | null
  /** 是否允許跨午夜（夜班） */
  allowOvernight?: boolean
  showSeconds?: boolean
  minuteStep?: number
  secondStep?: number
  /** 兩邊共同的最早 / 最晚時間 */
  min?: string
  max?: string
  label?: string
  startPlaceholder?: string
  endPlaceholder?: string
  clearable?: boolean
  disabled?: boolean
  size?: ComponentSize
  fullWidth?: boolean
  /** 是否在右側顯示時長 */
  showDuration?: boolean
  errorText?: string
}

const props = withDefaults(defineProps<ChptTimeRangePickerProps>(), {
  modelValue: null,
  allowOvernight: false,
  showSeconds: false,
  minuteStep: 1,
  secondStep: 1,
  min: '',
  max: '',
  label: '',
  startPlaceholder: '',
  endPlaceholder: '',
  clearable: true,
  disabled: false,
  size: 'sm',
  fullWidth: false,
  showDuration: true,
  errorText: '',
})

const emit = defineEmits<{
  /** 任一邊改變時 */
  (e: 'update:modelValue', value: TimeRange): void
  /** 任一邊確定改變時（同 ChptTimePicker 的 change） */
  (e: 'change', value: TimeRange): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<TimeRange | null, TimeRange>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.timePicker)

const uid = useId()
const labelId = `${uid}-label`
const summaryId = `${uid}-summary`
const errorId = `${uid}-error`
// 不認領 FormItem（讓開始時間的輸入框認領，FormItem 的 <label for> 才指得到它），只借用標籤命名群組
const formItem = inject(FORM_ITEM_KEY, null)
const groupLabelledBy = computed(() => (props.label ? labelId : formItem?.labelId?.value))

const start = computed(() => model.value?.[0] ?? null)
const end = computed(() => model.value?.[1] ?? null)

/** 'HH:mm(:ss)' → 一天中的第幾秒（值都是 ChptTimePicker 正規化過的） */
function toSeconds(text: string | null): number | null {
  const m = text ? /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(text) : null
  return m ? +m[1] * 3600 + +m[2] * 60 + (m[3] ? +m[3] : 0) : null
}

// 不跨日時：開始最晚到結束、結束最早從開始
const startMax = computed(() => (props.allowOvernight || !end.value ? props.max : end.value))
const endMin = computed(() => (props.allowOvernight || !start.value ? props.min : start.value))

const span = computed(() => {
  const a = toSeconds(start.value)
  const b = toSeconds(end.value)
  if (a === null || b === null) return null
  const overnight = props.allowOvernight && b <= a
  return { seconds: overnight ? b + 86400 - a : Math.max(0, b - a), overnight }
})
const crossesMidnight = computed(() => !!span.value?.overnight)
const durationText = computed(() => {
  if (!span.value) return ''
  const minutes = Math.floor(span.value.seconds / 60)
  return t.value.duration(Math.floor(minutes / 60), minutes % 60)
})
const summary = computed(() => props.showDuration && !!span.value)

const describedBy = computed(() => {
  const ids = [summary.value ? summaryId : '', props.errorText ? errorId : ''].filter(Boolean)
  return ids.length ? ids.join(' ') : undefined
})

const sideName = (side: string) => (props.label ? `${props.label} ${side}` : side)

let pending: TimeRange | null = null
function set(which: 0 | 1, value: string | null): void {
  const next: TimeRange = [start.value, end.value]
  next[which] = value
  pending = next
  model.value = next
}
function emitChange(): void {
  emit('change', pending ?? [start.value, end.value])
  pending = null
}

const startPicker = useTemplateRef<InstanceType<typeof ChptTimePicker>>('startPicker')
function focus(): void {
  startPicker.value?.focus()
}

defineExpose({ focus })
</script>
