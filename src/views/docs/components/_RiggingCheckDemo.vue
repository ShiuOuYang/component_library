<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-rg-demo>
    <p class="text-xs text-content-secondary">輸入吊物重量、選吊索支數與吊角，示意圖與每支吊索受力會即時更新。吊車額定 5 t；「圓形吊帶 1t」檢查已過期，選了會被擋下。試著把吊角調到 40° 看受力變化。</p>
    <ChptRiggingCheck v-model="records" :slings="slings" :crane-wll="5000" operator="吊掛手 陳" title="5 t 天車吊掛" />
  </div>
</template>

<script setup>
/* 文件示範：吊掛計算 */
import { ref } from 'vue'
import { ChptRiggingCheck } from '@/components/library'

const day = 86_400_000
const now = Date.now()
const slings = [
  { id: 'CH-2T-01', name: '鏈條吊索 2t', wll: 2000, inspectedUntil: now + 40 * day },
  { id: 'CH-32-02', name: '鏈條吊索 3.2t', wll: 3200, inspectedUntil: now + 12 * day },
  { id: 'RS-1T-07', name: '圓形吊帶 1t', wll: 1000, inspectedUntil: now - 3 * day },
  { id: 'WR-5T-01', name: '鋼索 5t', wll: 5000, inspectedUntil: now + 80 * day },
]
const records = ref([
  { id: 'RG-DEMO-001', at: now - 3 * 3_600_000, load: 1800, riggingWeight: 40, legs: 2, angle: 60, sling: 'CH-2T-01', slingName: '鏈條吊索 2t', tension: 1039, utilization: 0.52, hookLoad: 1840, note: '模具上模' },
])
</script>
