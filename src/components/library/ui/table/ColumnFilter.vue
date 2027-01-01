<template>
  <!-- 表頭整格點了會排序：按鈕和面板裡點的都不要傳出去 -->
  <span class="column-filter" @click.stop>
    <ChptPopover v-model:open="open" placement="bottom-end" width="16rem" :aria-label="t.open(props.column.title, false)">
      <template #default="{ attrs }">
        <button
          type="button"
          v-bind="attrs"
          class="filter-toggle touch-target-sm"
          :class="{ 'is-on': active }"
          :aria-label="t.open(props.column.title, active)"
          :title="t.open(props.column.title, active)"
          data-filter-toggle
          @pointerdown="byTouch = isTouch($event)"
          @keydown="onKeydown"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
            <path d="M2.5 3.5h11L9.5 8.6v3.9l-3 1.5V8.6z" />
          </svg>
        </button>
      </template>
      <template #content="{ close }">
        <FilterPanel :source="props.source(props.column)" :filter="props.filter" :autofocus="!byTouch" @change="emit('change', $event)" @close="close" />
      </template>
    </ChptPopover>
  </span>
</template>

<script setup lang="ts">
/** ColumnFilter — ChptTable 欄名旁的漏斗按鈕，按了打開那一欄的篩選 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useLocale } from '../../shared/config'
import { isTouch } from '../../shared/touchDrag'
import ChptPopover from '../ChptPopover.vue'
import { isFiltering, type ColumnFilter, type FilterSource } from './columnFilters'
import FilterPanel from './FilterPanel.vue'

const props = defineProps<{
  column: { key?: string; title: string }
  filter?: ColumnFilter
  /** 面板要的內容；打開了才算 */
  source: (column: { key?: string; title: string }) => FilterSource
}>()
const emit = defineEmits<{
  change: [filter: ColumnFilter | undefined]
  toggle: [open: boolean]
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.table.filter)
const active = computed(() => isFiltering(props.filter))

const open = ref(false)
const byTouch = ref(false)
watch(open, (now) => emit('toggle', now))
// 開著的時候這一欄被藏起來、改成不給篩選
onBeforeUnmount(() => open.value && emit('toggle', false))

/** ↓（Alt + ↓ 也可以，跟 Excel 一樣）打開 */
function onKeydown(event: KeyboardEvent): void {
  byTouch.value = false
  if (event.key !== 'ArrowDown' || event.ctrlKey || event.metaKey || open.value) return
  event.preventDefault()
  open.value = true
}
</script>

<style scoped>
.column-filter {
  display: inline-flex;
  flex-shrink: 0;
}

.filter-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  color: rgb(var(--t-content-tertiary));
}

.filter-toggle path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linejoin: round;
}

/* 有在篩選：實心的漏斗，不只靠顏色 */
.filter-toggle.is-on {
  color: rgb(var(--t-accent));
}

.filter-toggle.is-on path {
  fill: currentColor;
}

.filter-toggle[aria-expanded='true'] {
  background-color: rgb(var(--t-surface-primary));
}

@media (hover: hover) and (pointer: fine) {
  .filter-toggle:hover {
    background-color: rgb(var(--t-surface-primary));
    color: rgb(var(--t-accent));
  }
}

.filter-toggle:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}
</style>
