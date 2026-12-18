<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-hv-demo>
    <p class="text-xs text-content-secondary">調漆台的包圍式氣罩，開口 1.2 × 0.6 m，使用有機溶劑。把開口分 4 格量中心風速，最低值要達 0.4 m/s；試著把其中一點改成 0.35 看看不合格的樣子，或改成外裝式比較門檻。</p>
    <ChptHoodVelocity v-model="records" :initial="initial" operator="環測 黃" title="調漆室局部排氣量測" />
  </div>
</template>

<script setup>
/* 文件示範：局部排氣控制風速 */
import { ref } from 'vue'
import { ChptHoodVelocity } from '@/components/library'

const initial = { hood: '調漆台 1 號氣罩', type: 'enclosing', standard: 'organic', width: 1.2, height: 0.6, points: 4 }
const day = 86_400_000
const now = Date.now()
const records = ref([
  { id: 'HV-DEMO-001', at: now - 30 * day, hood: '噴塗台側吸罩', type: 'side', standard: 'organic', required: 0.5, points: [0.62], avg: 0.62, min: 0.62, flow: null, pass: true },
  { id: 'HV-DEMO-002', at: now - 30 * day, hood: '調漆台 1 號氣罩', type: 'enclosing', standard: 'organic', required: 0.4, points: [0.42, 0.38, 0.5, 0.47], width: 1.2, height: 0.6, avg: 0.44, min: 0.38, flow: 19.1, pass: false },
])
</script>
