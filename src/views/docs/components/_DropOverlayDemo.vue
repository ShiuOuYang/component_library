<template>
  <div class="space-y-3" data-drop-demo>
    <div class="relative rounded-lg border border-stroke-light bg-surface-secondary p-4" data-drop-host>
      <ChptDropOverlay
        :contained="!page"
        accept="image/*,.pdf"
        :max-size="5 * 1024 * 1024"
        :max-files="5"
        @drop="onDrop"
        @reject="onReject"
      />
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-semibold text-content-primary">WO-2412 不良照片</h3>
        <ChptButton size="sm" is-outline icon="attach_file" @click="pick">選擇檔案</ChptButton>
        <input ref="picker" type="file" accept="image/*,.pdf" multiple class="sr-only" tabindex="-1" aria-hidden="true" @change="onPick" />
      </div>
      <p class="mt-1 text-sm text-content-secondary">{{ page ? '把檔案拖到頁面任何地方' : '把檔案拖進這個區塊' }}，或按「選擇檔案」。</p>
      <ul v-if="files.length" class="mt-3 space-y-1" aria-label="已加入的檔案" data-drop-files>
        <li v-for="f in files" :key="f.key" class="flex items-center justify-between gap-2 rounded-md bg-surface-primary px-3 py-1.5 text-sm">
          <span class="min-w-0 truncate text-content-primary">{{ f.name }}</span>
          <span class="shrink-0 tabular-nums text-content-tertiary">{{ formatFileSize(f.size) }}</span>
        </li>
      </ul>
      <ul v-if="rejected.length" class="mt-3 space-y-1 text-sm text-danger" role="alert" data-drop-rejected>
        <li v-for="r in rejected" :key="r.key">{{ r.name }}：{{ r.message }}</li>
      </ul>
    </div>
    <ChptSwitch v-model="page" label="整頁模式（拖到頁面任何地方）" />
  </div>
</template>

<script setup>
/* 文件示範：拖放只有滑鼠能用，所以旁邊一定要有「選擇檔案」按鈕 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptDropOverlay, ChptSwitch, filterDroppedFiles, formatFileSize, announce } from '@/components/library'

const page = ref(false)
const files = ref([])
const rejected = ref([])
let seq = 0
const picker = useTemplateRef('picker')

function onDrop(list) {
  files.value = [...files.value, ...list.map((f) => ({ key: ++seq, name: f.name, size: f.size }))]
  rejected.value = []
  announce(`已加入 ${list.length} 個檔案`)
}
function onReject(list) {
  rejected.value = list.map((r) => ({ key: ++seq, name: r.file.name, message: r.message }))
}
function pick() {
  picker.value?.click()
}
function onPick(e) {
  const { accepted } = filterDroppedFiles(Array.from(e.target.files ?? []), { accept: 'image/*,.pdf', maxSize: 5 * 1024 * 1024, maxFiles: 5 })
  if (accepted.length) onDrop(accepted)
  e.target.value = ''
}
</script>
