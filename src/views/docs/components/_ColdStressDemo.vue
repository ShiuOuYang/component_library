<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-cw-demo>
    <p class="text-xs text-content-secondary">冷凍庫 -28°C，堆高機與冷風機造成約 16 km/h 的氣流。輸入工號登記進入冷區，倒數每段最長作業時間；出冷區後要暖身滿 10 分鐘才能再進入。改氣溫或風速看作息怎麼變。</p>
    <ChptColdStress v-model="entries" v-model:temperature="temperature" v-model:wind="wind" operator="組長 王" title="冷凍倉 A 寒冷作業" />
  </div>
</template>

<script setup>
/* 文件示範：寒冷作業 */
import { ref } from 'vue'
import { ChptColdStress } from '@/components/library'

const temperature = ref(-28)
const wind = ref(16)
const now = Date.now()
const m = 60_000
const entries = ref([
  { id: 'CW-DEMO-001', person: '陳建宏', at: now - 62 * m, out: now - 6 * m, maxWork: 75 },
  { id: 'CW-DEMO-002', person: '林志明', at: now - 48 * m, maxWork: 75 },
  { id: 'CW-DEMO-003', person: '張文華', at: now - 12 * m, maxWork: 75 },
])
</script>
