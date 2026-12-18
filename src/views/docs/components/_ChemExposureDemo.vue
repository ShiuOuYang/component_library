<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ce-demo>
    <p class="text-xs text-content-secondary">塗裝線作業員一個班的採樣：甲苯與二甲苯都作用於神經系統，有相加效應。試著新增一筆 15 分鐘、甲苯 140 ppm 的短時間採樣，看 STEL 超標；或刪除採樣看時量平均重算。</p>
    <ChptChemExposure v-model="samples" :chemicals="chemicals" additive operator="環測 黃" title="塗裝線 B 作業員暴露評估" />
  </div>
</template>

<script setup>
/* 文件示範：化學品暴露評估 */
import { ref } from 'vue'
import { ChptChemExposure } from '@/components/library'

const chemicals = [
  { id: 'toluene', name: '甲苯', pel: 100, stel: 125 },
  { id: 'xylene', name: '二甲苯', pel: 100, stel: 125 },
  { id: 'mek', name: '丁酮', pel: 200, stel: 250 },
]
const now = Date.now()
const m = 60_000
const samples = ref([
  { id: 'CE-DEMO-001', chemical: 'toluene', conc: 42, minutes: 240, at: now - 300 * m },
  { id: 'CE-DEMO-002', chemical: 'toluene', conc: 36, minutes: 180, at: now - 60 * m },
  { id: 'CE-DEMO-003', chemical: 'xylene', conc: 28, minutes: 420, at: now - 300 * m },
  { id: 'CE-DEMO-004', chemical: 'xylene', conc: 95, minutes: 15, at: now - 120 * m },
])
</script>
