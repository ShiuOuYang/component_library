<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-al-demo>
    <p class="text-xs text-content-secondary">週末停機時用超音波檢漏，找到四處洩漏並掛上吊牌。試著再登記一處 2 mm 的洩漏，或把最貴的那處標記為已修復，看每年能省多少。</p>
    <ChptAirLeakCost v-model="leaks" :settings="{ pressure: 7, specificPower: 6.5, hours: 8000, price: 3.5 }" currency="NT$" operator="節能小組" title="一廠壓縮空氣洩漏巡檢" />
  </div>
</template>

<script setup>
/* 文件示範：壓縮空氣洩漏成本 */
import { ref } from 'vue'
import { ChptAirLeakCost } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const leaks = ref([
  { id: 'd1', tag: 'AL-001', location: 'A 線 3 號氣缸快速接頭', diameter: 1.5, foundAt: now - 6 * DAY, by: '節能小組' },
  { id: 'd2', tag: 'AL-002', location: '包裝區吹氣槍軟管破損', diameter: 3, foundAt: now - 6 * DAY, by: '節能小組' },
  { id: 'd3', tag: 'AL-003', location: '空壓機房排水閥', diameter: 2, foundAt: now - 6 * DAY, by: '節能小組' },
  { id: 'd4', tag: 'AL-004', location: 'B 線過濾調壓器', diameter: 1, foundAt: now - 6 * DAY, fixedAt: now - 2 * DAY, by: '節能小組' },
])
</script>
