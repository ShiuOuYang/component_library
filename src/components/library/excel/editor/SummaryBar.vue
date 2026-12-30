<template>
  <div class="flex flex-wrap items-center justify-end gap-x-1 px-2 py-1 text-xs" role="group" :aria-label="t.label" data-excel-summary>
    <button
      v-for="{ key, text, copy } in stats"
      :key="key"
      type="button"
      class="touch-target-y inline-flex min-h-6 items-center gap-1.5 rounded px-1.5 hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
      :title="t.copy(t.names[key])"
      :data-stat="key"
      @click="take(key, copy)"
    >
      <span :class="key === 'errors' ? 'text-danger' : 'text-content-tertiary'">{{ labelOf(key) }}</span>
      <span class="font-medium tabular-nums text-content-primary">{{ text }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { announce } from '../../shared/useAnnouncer'
import { useClipboard } from '../../shared/useClipboard'
import { useLocale } from '../../shared/config'
import type { Stat } from './summary'

/** ChptExcelEditor 下面那一列的平均值、個數、加總：按一下複製，貼到訊息、報告裡 */

defineProps<{ stats: Stat[] }>()

const i18n = useLocale()
const t = computed(() => i18n.value.excelEditor.summary)
const { copied, failed, copy: write } = useClipboard()
/** 剛按的是哪一個 */
const taken = ref<Stat['key'] | null>(null)

/** 是什麼；剛按的那個，兩秒內是有沒有複製到 */
function labelOf(key: Stat['key']): string {
  if (taken.value === key && copied.value) return i18n.value.copy.copied
  if (taken.value === key && failed.value) return i18n.value.copy.failed
  return t.value.names[key]
}

async function take(key: Stat['key'], text: string) {
  taken.value = key
  const done = await write(text)
  announce(done ? t.value.copied(t.value.names[key], text) : i18n.value.copy.failed)
}
</script>
