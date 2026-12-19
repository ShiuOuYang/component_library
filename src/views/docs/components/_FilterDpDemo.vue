<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-fdp-demo>
    <p class="text-xs text-content-secondary">廠務課每週抄錄集塵機與空調箱的壓差錶。選擇濾網輸入讀值，看負載與預估更換日；輸入比上次低很多的值會觸發驟降警示，按「已更換濾網」可重新開始計算。</p>
    <ChptFilterDp v-model="readings" :filters="filters" operator="陳技師" title="濾網壓差巡檢" />
  </div>
</template>

<script setup>
/* 文件示範：濾網壓差 */
import { ref } from 'vue'
import { ChptFilterDp } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const filters = [
  { id: 'dc1', name: '集塵機 DC-1', location: '研磨區', initialDp: 500, finalDp: 1500 },
  { id: 'dc2', name: '集塵機 DC-2', location: '噴砂房', initialDp: 500, finalDp: 1500 },
  { id: 'ahu2', name: '空調箱 AHU-2 中效濾網', location: '無塵室機房', initialDp: 100, finalDp: 300 },
]
const series = (filterId, points) => points.map(([d, dp], i) => ({ id: `DP-${filterId}-${i}`, filterId, at: now - d * DAY, dp, by: '陳技師', ...(i === 0 ? { replaced: true } : {}) }))
const readings = ref([
  ...series('dc1', [[56, 560], [49, 640], [42, 700], [35, 790], [28, 850], [21, 930], [14, 1000], [7, 1080]]),
  ...series('dc2', [[60, 520], [45, 900], [30, 1150], [15, 1280], [1, 1390]]),
  ...series('ahu2', [[90, 110], [60, 130], [30, 150], [2, 165]]),
])
</script>
