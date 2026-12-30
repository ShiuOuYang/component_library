<template>
  <li
    role="option"
    :aria-selected="props.selected"
    class="relative cursor-pointer border-b border-stroke-light px-4 py-3 text-sm outline-none hover:bg-surface-secondary focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
    :class="props.selected ? 'bg-accent-subtle text-accent-on-subtle hover:bg-accent-subtle-hover' : 'text-content-primary'"
    @click="emit('choose')"
    @focus="emit('stop')"
  >
    <span v-if="props.selected" class="absolute inset-y-0 left-0 w-1 bg-accent-solid" aria-hidden="true" />
    <RowSlot :from="props.from" name="item" :scope="{ item: props.item, index: props.index, selected: props.selected }">{{ String(props.item) }}</RowSlot>
  </li>
</template>

<script setup lang="ts">
/**
 * ChptMasterDetail 清單裡的一筆。
 *
 * ✅ 一筆一個元件：上下移動時只重畫換了選取的那兩筆
 */
import { RowSlot, type RowSlots } from '../../shared/useRowSlots'

const props = defineProps<{
  item: unknown
  /** 第幾筆 */
  index: number
  selected: boolean
  /** 外面給的插槽 */
  from: RowSlots
}>()

const emit = defineEmits<{
  /** 按了這一筆 */
  (e: 'choose'): void
  /** 焦點停在這一筆 */
  (e: 'stop'): void
}>()
</script>
