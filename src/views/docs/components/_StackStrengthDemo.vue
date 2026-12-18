<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ss-demo>
    <p class="text-xs text-content-secondary">外箱 400 × 300 mm、雙層瓦楞 4 mm、邊壓 7 kN/m，每箱 12 kg。倉庫預計堆 6 層、存放 30 天、梅雨季溼度 80%。試著改成對齊堆疊、縮短存放天數，看可堆層數怎麼變。</p>
    <ChptStackStrength v-model="records" :initial="initial" operator="包裝 陳" title="成品外箱堆疊評估" />
  </div>
</template>

<script setup>
/* 文件示範：紙箱堆疊強度 */
import { ref } from 'vue'
import { ChptStackStrength } from '@/components/library'

const initial = { sku: '成品外箱 CTN-4030', length: 400, width: 300, caliper: 4, ect: 7, weight: 12, layers: 6, days: 30, humidity: 80, pattern: 'interlock' }
const records = ref([
  {
    id: 'SS-DEMO-001',
    at: Date.now() - 12 * 86_400_000,
    sku: '配件盒 CTN-2015',
    input: { length: 200, width: 150, caliper: 3, ect: 5, weight: 4, layers: 8, days: 10, humidity: 60, pattern: 'column', overhang: false, safety: 1.5 },
    result: { bct: 1345, factors: { days: 0.65, humidity: 0.9, pattern: 1, overhang: 1 }, effective: 787, load: 275, ratio: 1.91, maxLayers: 14, pass: true },
  },
])
</script>
