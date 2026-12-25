<template>
  <div class="grid gap-4 rounded-lg border border-stroke-light bg-surface-secondary p-4 grid-cols-1 md:grid-cols-2" data-photo-capture-demo>
    <div class="min-w-0">
      <ChptPhotoCapture
        ref="capture"
        v-model="photos"
        v-model:active="cameraOn"
        :max="max"
        :stamp="stamp"
        stamp-text="NCR-2612-007"
        label="異常照片"
        @capture="(p) => log(`capture ${p.name}（${p.width}x${p.height}，${formatSize(p.size)}）`)"
        @remove="(p) => log(`remove ${p.name}`)"
        @error="(k) => log(`error ${k}`)"
      />
    </div>
    <div class="flex min-w-0 flex-col gap-3">
      <div class="flex flex-wrap items-center gap-3">
        <ChptSwitch v-model="cameraOn" label="開啟相機" />
        <ChptSwitch v-model="stamp" label="時間浮水印" />
        <ChptSegmented v-model="max" size="sm" :options="maxOptions" aria-label="張數上限" />
      </div>
      <div class="flex flex-wrap gap-2">
        <ChptButton size="sm" icon="image" is-outline data-demo-sample @click="addSample">加入範例圖片</ChptButton>
        <ChptButton size="sm" icon="cloud_upload" :disabled="!photos.length" data-demo-upload @click="upload">上傳（模擬）</ChptButton>
      </div>
      <p class="text-xs text-content-tertiary">沒有相機的電腦可以按「從相簿選擇」或「加入範例圖片」。總大小：{{ formatSize(totalSize) }}</p>
      <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-photo-log>
        <li v-for="(line, i) in events" :key="i" class="break-all">{{ line }}</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：拍照或選檔 → 壓縮後列出縮圖；上傳時用每張的 blob，上傳完釋放網址 */
import { computed, ref, useTemplateRef } from 'vue'
import { ChptButton, ChptPhotoCapture, ChptSegmented, ChptSwitch, releasePhotos } from '@/components/library'

const photos = ref([])
const cameraOn = ref(false)
const stamp = ref(true)
const max = ref(4)
const maxOptions = [
  { label: '上限 4', value: 4 },
  { label: '上限 8', value: 8 },
  { label: '不限', value: 0 },
]
const events = ref([])
const capture = useTemplateRef('capture')

const totalSize = computed(() => photos.value.reduce((sum, p) => sum + p.size, 0))

function formatSize(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`
}

function log(line) {
  events.value = [line, ...events.value].slice(0, 6)
}

/** 沒有相機時：畫一張範例圖片，經過同樣的壓縮流程 */
async function addSample() {
  const canvas = document.createElement('canvas')
  canvas.width = 2400
  canvas.height = 1800
  const ctx = canvas.getContext('2d')
  const g = ctx.createLinearGradient(0, 0, 2400, 1800)
  g.addColorStop(0, '#5b7db1')
  g.addColorStop(1, '#2f3e57')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 2400, 1800)
  ctx.fillStyle = '#e8b04b'
  ctx.beginPath()
  ctx.arc(1200, 900, 420, 0, Math.PI * 2)
  ctx.fill()
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  const file = new File([blob], 'sample.png', { type: 'image/png', lastModified: Date.now() })
  await capture.value?.addFiles([file])
}

async function upload() {
  const sent = photos.value
  log(`upload ${sent.length} 張（${formatSize(totalSize.value)}）`)
  // 實際專案：const form = new FormData(); sent.forEach((p) => form.append('files', p.blob, p.name)); await api.post(...)
  await new Promise((r) => setTimeout(r, 400))
  releasePhotos(sent)
  photos.value = []
  log('upload 完成，已釋放照片網址')
}
</script>
