<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-3" data-selection-demo>
    <div class="overflow-hidden rounded-md border border-stroke-light bg-surface-primary">
      <div class="flex items-center gap-3 border-b border-stroke-light px-3 py-2 text-sm">
        <input
          type="checkbox"
          class="size-4 accent-[rgb(var(--t-accent))]"
          :checked="sel.allSelected.value"
          :indeterminate="sel.someSelected.value"
          :disabled="!lots.length"
          aria-label="全選可選的批號"
          data-selection-all
          @change="sel.toggleAll()"
        />
        <span class="text-content-secondary">已選 <span class="font-medium tabular-nums text-content-primary">{{ sel.count.value }}</span> / {{ lots.length }}</span>
        <span class="ml-auto hidden text-xs text-content-tertiary sm:inline">點選、Ctrl / ⌘ 加選、Shift 範圍</span>
      </div>
      <ul
        role="listbox"
        aria-multiselectable="true"
        aria-label="待出貨批號"
        class="max-h-72 overflow-auto focus:outline-none"
        @keydown="onKeydown"
      >
        <li
          v-for="(lot, i) in lots"
          :key="lot.id"
          :ref="(el) => (rowEls[i] = el)"
          role="option"
          :aria-selected="sel.isSelected(lot)"
          :aria-disabled="lot.hold || undefined"
          :tabindex="i === focusIndex ? 0 : -1"
          class="flex cursor-pointer select-none items-center gap-3 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="[sel.isSelected(lot) ? 'bg-accent-subtle' : 'hover:bg-surface-tertiary', lot.hold ? 'cursor-not-allowed opacity-60' : '']"
          data-selection-row
          @click="onClick(i, $event)"
        >
          <input
            type="checkbox"
            class="size-4 accent-[rgb(var(--t-accent))]"
            tabindex="-1"
            aria-hidden="true"
            :checked="sel.isSelected(lot)"
            :disabled="lot.hold"
            @click.stop="onCheckbox(i, $event)"
          />
          <span class="font-mono text-content-primary">{{ lot.id }}</span>
          <span class="min-w-0 flex-1 truncate text-content-secondary">{{ lot.part }}</span>
          <span v-if="lot.hold" class="shrink-0 rounded bg-warning-subtle px-1.5 py-0.5 text-xs text-warning-on-subtle">品質保留</span>
          <span v-else class="shrink-0 tabular-nums text-content-tertiary">{{ lot.qty }} pcs</span>
        </li>
      </ul>
    </div>
    <ChptBulkActionBar
      :count="sel.count.value"
      :total="selectableCount"
      :actions="[{ key: 'ship', label: '建立出貨單', icon: 'local_shipping' }]"
      strategy="static"
      @action="ship"
      @clear="sel.clear()"
      @select-all="sel.selectAll()"
    />
    <p class="text-sm text-content-secondary">最後出貨：<span class="font-mono text-content-primary">{{ shipped || '—' }}</span></p>
  </div>
</template>

<script setup>
/* 文件示範：檔案總管式的選取（clickBehavior: 'replace'）；勾選框是加選 */
import { computed, nextTick, ref } from 'vue'
import { ChptBulkActionBar, useSelection } from '@/components/library'

const PARTS = ['PCB-A12 主機板', 'PSU-650 電源', 'FAN-92 風扇', 'HSK-01 散熱片', 'CBL-30 排線', 'BRK-7 支架']
const lots = ref(
  Array.from({ length: 12 }, (_, i) => ({
    id: `LOT-2612-${String(i + 1).padStart(2, '0')}`,
    part: PARTS[i % PARTS.length],
    qty: 120 + ((i * 37) % 200),
    hold: i === 4 || i === 9,
  })),
)
const sel = useSelection(lots, { key: 'id', clickBehavior: 'replace', isSelectable: (l) => !l.hold })
const selectableCount = computed(() => lots.value.filter((l) => !l.hold).length)

const rowEls = []
const focusIndex = ref(0)
function focusRow(i) {
  focusIndex.value = Math.max(0, Math.min(lots.value.length - 1, i))
  void nextTick(() => rowEls[focusIndex.value]?.focus())
}

function onClick(i, event) {
  focusIndex.value = i
  sel.toggle(lots.value[i], event)
}
function onCheckbox(i, event) {
  focusIndex.value = i
  // 勾選框：像 Gmail 一樣是加選（Shift 仍是範圍）
  sel.toggle(lots.value[i], { ctrlKey: true, shiftKey: event.shiftKey })
}
function onKeydown(event) {
  const i = focusIndex.value
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const next = event.key === 'ArrowDown' ? i + 1 : i - 1
    if (next < 0 || next >= lots.value.length) return
    focusRow(next)
    // Shift + 方向鍵：延伸範圍
    if (event.shiftKey) sel.toggle(lots.value[next], { shiftKey: true })
    return
  }
  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    focusRow(event.key === 'Home' ? 0 : lots.value.length - 1)
    return
  }
  // Space 加選（鍵盤沒有「點一下只選這個」的需要）、Ctrl+A、Esc
  if (event.key === ' ') {
    event.preventDefault()
    sel.toggle(lots.value[i], { ctrlKey: true, shiftKey: event.shiftKey })
    return
  }
  sel.handleKey(event)
}

const shipped = ref('')
function ship() {
  shipped.value = sel.selectedKeys.value.join('、')
  lots.value = lots.value.filter((l) => !sel.isSelected(l))
  focusRow(0)
}
</script>
