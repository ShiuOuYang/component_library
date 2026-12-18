<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-lk-demo>
    <p class="text-xs text-content-secondary">閥體氣密測試：容積 250 mL、填充 300 kPa、測 10 秒，上限 5 sccm（約可容許 0.338 kPa 壓降）。輸入序號與起始、結束壓力，試試 299.6 → 299.2 會判為洩漏。</p>
    <ChptLeakTest v-model="records" :volume="250" :seconds="10" :limit="5" :fill="300" operator="測漏站 1" title="閥體氣密測試" />
  </div>
</template>

<script setup>
/* 文件示範：壓降洩漏測試 */
import { ref } from 'vue'
import { ChptLeakTest } from '@/components/library'

const now = Date.now()
const conditions = { volume: 250, seconds: 10, limit: 5, fill: 300, grossPct: 10 }
const rows = [
  ['VB-2412-0101', 299.62, 299.48, 0.14, 2.07, 'pass'],
  ['VB-2412-0102', 299.58, 299.39, 0.19, 2.81, 'pass'],
  ['VB-2412-0103', 299.6, 299.15, 0.45, 6.66, 'fail'],
  ['VB-2412-0104', 299.65, 299.52, 0.13, 1.92, 'pass'],
]
const records = ref(
  rows.map(([serial, p1, p2, dp, rate, verdict], i) => ({
    id: `LK-DEMO-${String(i + 1).padStart(3, '0')}`,
    at: now - (rows.length - i) * 4 * 60_000,
    serial,
    conditions,
    readings: { p1, p2 },
    result: { dp, rate, maxDp: 0.338, verdict },
    by: '測漏站 1',
  })),
)
</script>
