<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-wd-demo>
    <p class="text-xs text-content-secondary">塔吊旁的風速計每隔幾分鐘回報一次，平均風速已接近注意值。試著記錄一筆瞬間風速 16 m/s，看狀態變成停工並算出最快復工時間。</p>
    <ChptWindStop v-model="readings" operator="吊掛 林" title="A 棟鋼構吊裝" />
  </div>
</template>

<script setup>
/* 文件示範：強風停工管制 */
import { ref } from 'vue'
import { ChptWindStop } from '@/components/library'

const M = 60_000
const now = Date.now()
const points = [
  [-55, 3.2, 5.1],
  [-48, 3.8, 6],
  [-41, 4.5, 7.2],
  [-34, 5.1, 8.4],
  [-27, 5.6, 9.8],
  [-20, 6.2, 10.5],
  [-13, 6.6, 11.8],
  [-8, 7.1, 12.6],
  [-3, 7.4, 13.1],
]
const readings = ref(points.map(([m, speed, gust], i) => ({ id: `WD-DEMO-${String(i + 1).padStart(3, '0')}`, at: now + m * M, speed, gust, by: '吊掛 林' })))
</script>
