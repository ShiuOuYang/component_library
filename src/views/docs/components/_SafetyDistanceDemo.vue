<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-sd-demo>
    <p class="text-xs text-content-secondary">沖床前裝了解析度 30 mm 的光柵，實測停止時間 210 ms。改停止時間或安裝距離，看最小安全距離與可接受的最長停止時間怎麼變；切到水平進入要再填偵測區離地高度。</p>
    <ChptSafetyDistance v-model="records" :initial="initial" :stop-factor="1.1" operator="設備 陳" title="沖床光柵安全距離" />
  </div>
</template>

<script setup>
/* 文件示範：光柵安全距離 */
import { ref } from 'vue'
import { ChptSafetyDistance } from '@/components/library'

const initial = { machine: '沖床 P-03', approach: 'normal', lightCurtainMs: 12, stopMs: 210, resolution: 30, actual: 520 }
const now = Date.now()
const records = ref([
  {
    id: 'SD-DEMO-001',
    at: now - 20 * 86_400_000,
    machine: '沖床 P-01',
    input: { approach: 'normal', lightCurtainMs: 12, stopMs: 180, stopFactor: 1.1, resolution: 14 },
    result: { totalMs: 210, k: 2000, c: 0, distance: 420 },
    actual: 450,
    issues: [],
    pass: true,
  },
])
</script>
