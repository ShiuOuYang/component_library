<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-lw-demo>
    <p class="text-xs text-content-secondary">中控室監看夜間單獨作業。王師傅已經逾時，林工程師快要該回報了。試著按「報平安」重新計時，或登記一位新的作業人員。</p>
    <ChptLoneWorker v-model="sessions" :intervals="[15, 30, 60]" :grace-minutes="5" operator="中控 張" title="夜間單獨作業" />
  </div>
</template>

<script setup>
/* 文件示範：單獨作業定時回報 */
import { ref } from 'vue'
import { ChptLoneWorker } from '@/components/library'

const M = 60_000
const now = Date.now()
const sessions = ref([
  { id: 'LW-D-001', name: '王師傅', location: '屋頂冷卻水塔', startedAt: now - 52 * M, interval: 30, checks: [now - 37 * M], alarms: [], by: '中控 張' },
  { id: 'LW-D-002', name: '林工程師', location: 'B2 高壓配電室', startedAt: now - 28 * M, interval: 15, checks: [now - 14 * M], alarms: [], by: '中控 張' },
  { id: 'LW-D-003', name: '陳技術員', location: '廢水處理場', startedAt: now - 20 * M, interval: 60, checks: [], alarms: [], by: '中控 張' },
  { id: 'LW-D-000', name: '黃領班', location: '原料倉夜間巡查', startedAt: now - 180 * M, interval: 30, checks: [now - 150 * M, now - 122 * M], alarms: [], endedAt: now - 100 * M, by: '中控 張' },
])
</script>
