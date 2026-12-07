<template>
  <div class="bg-surface-secondary rounded-lg p-4 space-y-3" data-job-demo>
    <div class="flex items-center gap-3 rounded-lg border border-stroke-light bg-surface-primary px-3 py-2">
      <span class="font-semibold text-content-primary">MES</span>
      <span class="flex-1"></span>
      <ChptJobCenter :center="center">
        <template #actions="{ job }">
          <a
            v-if="job.status === 'success' && job.meta.file"
            href="#"
            class="inline-flex items-center gap-1 rounded text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            @click.prevent="downloaded = job.meta.file"
          >
            <ChptIcon :size="14" color="current" aria-hidden="true">download</ChptIcon>下載 {{ job.meta.file }}
          </a>
        </template>
      </ChptJobCenter>
      <span class="inline-flex size-8 items-center justify-center rounded-full bg-accent-subtle text-sm font-semibold text-accent" aria-hidden="true">王</span>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="table_view" @click="startExport">匯出工單</ChptButton>
      <ChptButton size="sm" is-outline icon="summarize" @click="startReport">產生月報</ChptButton>
      <ChptButton size="sm" is-outline icon="upload_file" @click="startImport">批次匯入（第一次會失敗）</ChptButton>
    </div>
    <p class="text-sm text-content-secondary">
      同時最多跑 2 個，其餘排隊；進行中 <span class="font-medium tabular-nums text-content-primary">{{ center.activeCount.value }}</span> 個。
      最後下載：<span class="font-medium text-content-primary">{{ downloaded || '—' }}</span>
    </p>
  </div>
</template>

<script setup>
/* 文件示範：模擬的背景作業（用計時器假裝在跑） */
import { ref } from 'vue'
import { ChptButton, ChptIcon, ChptJobCenter, createJobCenter } from '@/components/library'

const center = createJobCenter({ concurrency: 2 })
const downloaded = ref('')
let exportNo = 0
let importTries = 0

/** 等 ms 毫秒；取消時提早結束 */
function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('cancelled', 'AbortError'))
    })
  })
}

function startExport() {
  const n = ++exportNo
  const file = `工單_${String(n).padStart(2, '0')}.xlsx`
  center.start({
    title: `匯出工單（第 ${n} 批，10 萬筆）`,
    meta: { file },
    run: async ({ signal, progress }) => {
      for (let page = 1; page <= 10; page++) {
        await wait(450, signal)
        progress(page * 10, `第 ${page} / 10 頁`)
      }
      return file
    },
  })
}

function startReport() {
  center.start({
    id: 'monthly-report', // 進行中時重複按不會再開一個
    title: '產生 11 月品質月報',
    message: '彙總中',
    meta: { file: '品質月報_11月.pdf' },
    run: async ({ signal, progress }) => {
      progress(null) // 不確定要多久
      await wait(3500, signal)
      progress(100, '共 18 頁') // 完成時的說明
    },
  })
}

function startImport() {
  center.start({
    title: '批次匯入 BOM（842 筆）',
    run: async ({ signal, progress }) => {
      const attempt = ++importTries
      for (let i = 1; i <= 5; i++) {
        await wait(400, signal)
        if (attempt === 1 && i === 3) throw new Error('第 512 列料號不存在')
        progress(i * 20)
      }
    },
  })
}
</script>
