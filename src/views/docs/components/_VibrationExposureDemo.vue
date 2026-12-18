<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-vb-demo>
    <p class="text-xs text-content-secondary">輸入人員與每項工具今天的扳機時間，即時換算 A(8) 與暴露點數；每項工具會顯示到行動值與限值還能用多久。試著讓破碎機用 2 小時以上。</p>
    <ChptVibrationExposure v-model="records" v-model:worker="worker" :tools="tools" operator="工安 吳" title="維修班手臂振動" />
  </div>
</template>

<script setup>
/* 文件示範：手臂振動暴露 */
import { ref } from 'vue'
import { ChptVibrationExposure } from '@/components/library'

const tools = [
  { id: 'grinder', name: '手提砂輪機 125mm', magnitude: 4 },
  { id: 'drill', name: '震動電鑽', magnitude: 9 },
  { id: 'breaker', name: '電動破碎機', magnitude: 12 },
  { id: 'impact', name: '氣動扳手', magnitude: 3.5 },
  { id: 'sander', name: '圓盤砂磨機', magnitude: 7 },
]
const worker = ref('')
const now = Date.now()
const records = ref([
  { id: 'HAV-DEMO-001', at: now - 86_400_000, worker: '陳建宏', uses: [{ tool: 'grinder', name: '手提砂輪機 125mm', magnitude: 4, minutes: 90 }, { tool: 'impact', name: '氣動扳手', magnitude: 3.5, minutes: 45 }], a8: 2.04, points: 66, level: 'ok' },
  { id: 'HAV-DEMO-002', at: now - 2 * 86_400_000, worker: '林志明', uses: [{ tool: 'breaker', name: '電動破碎機', magnitude: 12, minutes: 40 }], a8: 3.46, points: 192, level: 'action' },
])
</script>
