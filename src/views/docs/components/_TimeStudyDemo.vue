<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ts-demo>
    <p class="text-xs text-content-secondary">
      已預先量好 5 個循環（第 4 循環的鎖螺絲偏高，標成黃色）。按開始可以繼續量測，或按「範例資料」重來。
    </p>
    <div class="flex flex-wrap gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-ts-sample @click="readings = sample()">範例資料</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="delete" data-demo-ts-clear @click="readings = []">清空</ChptButton>
    </div>
    <ChptTimeStudy v-model="readings" :elements="elements" :allowance="12" :target-cycles="8" title="上蓋組裝" />
  </div>
</template>

<script setup>
/* 文件示範：要素別工時量測 */
import { ref } from 'vue'
import { ChptButton, ChptTimeStudy } from '@/components/library'

const elements = [
  { id: 'pick', name: '取上蓋' },
  { id: 'place', name: '對位放上', rating: 105 },
  { id: 'screw', name: '鎖 4 顆螺絲', rating: 95 },
  { id: 'check', name: '目視檢查' },
]
const base = {
  pick: [2100, 1950, 2050, 2000, 1980],
  place: [3200, 3350, 3100, 3250, 3300],
  screw: [8800, 9100, 8950, 13400, 9000],
  check: [1500, 1450, 1600, 1550, 1500],
}
function sample() {
  return Object.entries(base).flatMap(([element, list]) => list.map((ms, i) => ({ cycle: i + 1, element, ms })))
}
const readings = ref(sample())
</script>
