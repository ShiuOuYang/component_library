<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-storage-demo>
    <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div role="group" aria-labelledby="storage-demo-prefs" class="min-w-0 space-y-3 rounded-md bg-surface-primary p-3">
        <h3 id="storage-demo-prefs" class="text-sm font-semibold text-content-primary">清單偏好（localStorage）</h3>
        <div class="flex flex-wrap items-center gap-3">
          <ChptSegmented v-model="prefs.density" :options="densityOptions" aria-label="列高" size="sm" />
          <ChptSegmented v-model="prefs.pageSize" :options="pageSizeOptions" aria-label="每頁筆數" size="sm" />
        </div>
        <ChptSwitch v-model="prefs.showClosed" label="顯示已結案工單" />
        <div class="flex flex-wrap items-center gap-2">
          <ChptButton label="回到預設" size="sm" is-outline icon="restart_alt" :disabled="!prefsStored" @click="resetPrefs" />
          <span class="text-xs text-content-tertiary">{{ prefsStored ? '已記住你的設定' : '使用預設值（還沒存過）' }}</span>
        </div>
      </div>
      <div role="group" aria-labelledby="storage-demo-draft-title" class="min-w-0 space-y-2 rounded-md bg-surface-primary p-3 sr-only-parent">
        <h3 id="storage-demo-draft-title" class="text-sm font-semibold text-content-primary">交接備註草稿（sessionStorage，30 分鐘失效）</h3>
        <label for="storage-demo-draft" class="sr-only">交接備註草稿</label>
        <textarea
          id="storage-demo-draft"
          v-model="draft"
          rows="3"
          class="block w-full resize-y rounded-md border border-stroke-default bg-surface-primary px-3 py-2 text-sm text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          placeholder="打字停 0.5 秒後存起來；重新整理頁面還在，關掉分頁就清掉"
        />
        <div class="flex flex-wrap items-center gap-2">
          <ChptButton label="清除草稿" size="sm" is-outline icon="delete" :disabled="!draftStored" @click="resetDraft" />
        </div>
      </div>
    </div>
    <div class="mt-3 rounded-md border border-stroke-light bg-surface-primary p-3 text-sm">
      <p class="text-xs text-content-tertiary">localStorage 裡實際存的內容（在另一個分頁打開這頁，改設定後這裡會同步）</p>
      <p class="mt-1 break-all font-mono text-content-primary" data-storage-raw>{{ rawText }}</p>
    </div>
    <p v-if="prefsError" role="alert" class="mt-2 text-sm text-danger">
      {{ prefsError.type === 'quota' ? '瀏覽器儲存空間已滿，設定只在這次有效' : '瀏覽器不允許儲存（例如私密瀏覽），設定只在這次有效' }}
    </p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ChptButton, ChptSegmented, ChptSwitch, useStorage } from '@/components/library'

const PREFS_KEY = 'chpt-docs:storage-demo'
const densityOptions = [
  { label: '舒適', value: 'comfortable' },
  { label: '緊湊', value: 'compact' },
]
const pageSizeOptions = [
  { label: '20 筆', value: 20 },
  { label: '50 筆', value: 50 },
  { label: '100 筆', value: 100 },
]

const {
  state: prefs,
  stored: prefsStored,
  error: prefsError,
  reset: resetPrefs,
} = useStorage(PREFS_KEY, { density: 'comfortable', pageSize: 20, showClosed: false }, { mergeDefaults: true })

const { state: draft, stored: draftStored, reset: resetDraft } = useStorage('chpt-docs:storage-draft', '', { storage: 'session', debounce: 500, ttl: 30 * 60_000 })

// 顯示 localStorage 裡的原始字串（自己寫入後、其他分頁改了之後都要更新）
const raw = ref(read())
function read() {
  try {
    return localStorage.getItem(PREFS_KEY)
  } catch {
    return null
  }
}
watch([prefs, prefsStored], () => setTimeout(() => (raw.value = read())), { deep: true })
const rawText = computed(() => raw.value ?? '（沒有資料）')
</script>
