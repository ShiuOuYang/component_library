<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-hs-demo>
    <p class="text-xs text-content-secondary">年度特殊健檢的聽力檢查。輸入「陳志明」並填入下方帶入的數值，會與他去年的基準比較；也可以輸入新同仁的名字，第一次檢查會自動成為基準。</p>
    <div class="flex flex-wrap gap-2">
      <ChptButton size="sm" color="secondary" @click="fill(true)">帶入陳志明（有偏移）</ChptButton>
      <ChptButton size="sm" color="secondary" @click="fill(false)">帶入陳志明（無偏移）</ChptButton>
    </div>
    <ChptHearingShift ref="hs" v-model="tests" operator="職護 林小姐" title="噪音作業人員聽力追蹤" />
  </div>
</template>

<script setup>
/* 文件示範：聽力閾值偏移 */
import { ref } from 'vue'
import { ChptButton, ChptHearingShift } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const hs = ref(null)
const tests = ref([
  {
    id: 'HR-D-001',
    person: '陳志明',
    at: now - 380 * DAY,
    baseline: true,
    audiogram: {
      right: { 500: 10, 1000: 10, 2000: 15, 3000: 20, 4000: 25, 6000: 25, 8000: 20 },
      left: { 500: 10, 1000: 5, 2000: 10, 3000: 15, 4000: 20, 6000: 20, 8000: 15 },
    },
  },
  {
    id: 'HR-D-002',
    person: '黃美玲',
    at: now - 200 * DAY,
    baseline: true,
    audiogram: {
      right: { 500: 5, 1000: 5, 2000: 10, 3000: 10, 4000: 15, 6000: 15, 8000: 10 },
      left: { 500: 5, 1000: 5, 2000: 10, 3000: 10, 4000: 10, 6000: 15, 8000: 10 },
    },
  },
])

function fill(shifted) {
  const right = shifted ? { 500: 10, 1000: 15, 2000: 25, 3000: 35, 4000: 45, 6000: 40, 8000: 30 } : { 500: 10, 1000: 10, 2000: 15, 3000: 20, 4000: 30, 6000: 25, 8000: 20 }
  hs.value?.setLevels('right', right, '陳志明')
  hs.value?.setLevels('left', { 500: 10, 1000: 5, 2000: 15, 3000: 15, 4000: 25, 6000: 20, 8000: 15 })
}
</script>
