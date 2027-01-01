<template>
  <div class="flex items-center gap-3 px-1 flex-wrap">
    <!-- 篩選器循環渲染 -->
    <div v-for="filter in props.filters" :key="filter.key" class="flex items-center gap-2">
      <!-- 標籤原本沒有 for，下拉選單沒有名稱（axe：select-name，critical） -->
      <label :for="`${uid}-${filter.key}`" class="text-sm font-medium text-content-primary whitespace-nowrap">
        {{ filter.label }}:
      </label>
      <select
        :id="`${uid}-${filter.key}`"
        :value="model[filter.key]"
        v-controlled
        @change="handleChange(filter.key, ($event.target as HTMLSelectElement).value)"
        class="px-3 py-1.5 text-sm border border-stroke-default rounded-lg focus:outline-none focus:ring-2 focus:ring-stroke-focus focus:border-stroke-focus bg-surface-primary text-content-primary transition-all shadow-sm hover:border-primary-400"
      >
        <option value="All">
          {{ filter.allLabel || t.common.all }}
          <template v-if="filter.allCount !== undefined"> ({{ filter.allCount }})</template>
        </option>
        <option
          v-for="option in filter.options"
          :key="option.value"
          :value="option.value"
        >
          {{ option.label }}
          <template v-if="option.count !== undefined"> ({{ option.count }})</template>
        </option>
      </select>
    </div>

    <!-- 顯示計數（可選） -->
    <div v-if="props.showCount" class="ml-auto text-sm text-content-secondary">
      {{ t.filterBar.totalBefore }} <span class="font-semibold text-accent">{{ props.count }}</span> {{ t.filterBar.totalAfter }}{{ props.countLabel ?? t.filterBar.countLabel }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { vControlled } from '../shared/controlled'

const uid = useId()
/**
 * ChptFilterBar（CHPT 主題） - 多欄位過濾橫列
 *
 * 整合原 FilterBar：以 filters 陣列描述多個單選過濾器，
 * 並以單一物件 modelValue 雙向綁定所有欄位的值。
 *
 * 與單一過濾元件 ChptFilter（type="select"）搭配使用。
 */

interface FilterOption {
  value: string | number
  label: string
  count?: number
}

interface FilterConfig {
  key: string
  label: string
  allLabel?: string
  allCount?: number
  options: FilterOption[]
}

interface ChptFilterBarProps {
  /** 過濾器配置 */
  filters?: FilterConfig[]
  /** v-model 綁定值（{ key: value }） */
  modelValue?: Record<string, string>
  /** 是否顯示計數 */
  showCount?: boolean
  /** 計數數值 */
  count?: number
  /** 計數標籤 */
  countLabel?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptFilterBarProps>(), {
  filters: () => [],
  modelValue: () => ({}),
  showCount: true,
  count: 0,
  countLabel: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, string>): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<Record<string, string>>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()

function handleChange(key: string, value: string): void {
  model.value = {
    ...model.value,
    [key]: value,
  }
}
</script>

<style scoped>
/* ⚠️ 原本是舊品牌的綠色（#33A276）—— 品牌色 2026-09-06 已改成藍色，這裡沒跟著改 */
@media (hover: hover) and (pointer: fine) {
  select:hover {
    border-color: rgb(var(--t-stroke-medium));
  }
}
select:focus { box-shadow: 0 0 0 3px rgb(var(--t-stroke-focus) / 0.25); }
</style>
