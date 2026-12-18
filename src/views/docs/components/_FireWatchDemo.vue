<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-fw-demo>
    <p class="text-xs text-content-secondary">示範把時間縮短成監視 3 分鐘、每 1 分鐘巡查一次。「鍋爐房」已經監視快 3 分鐘，巡查齊全，時間到就能結案；新增一筆試試漏巡查與回報異常。</p>
    <ChptFireWatch v-model="watches" :duration="3" :interval="1" :grace="0.25" operator="工安 吳" title="動火後火警監視（示範：3 分鐘）" />
  </div>
</template>

<script setup>
/* 文件示範：動火後火警監視（縮短時間） */
import { ref } from 'vue'
import { ChptFireWatch } from '@/components/library'

const now = Date.now()
const s = 1000
const watches = ref([
  { id: 'FW-DEMO-01', location: '鍋爐房 2F 管線', permit: 'HW-0412', watcher: '林志明', startedAt: now - 170 * s, checks: [{ at: now - 140 * s }, { at: now - 80 * s }, { at: now - 20 * s }], restarts: 0 },
  { id: 'FW-DEMO-00', location: 'B 棟屋頂', permit: 'HW-0409', watcher: '張文華', startedAt: now - 3 * 3_600_000, checks: [{ at: now - 2.9 * 3_600_000 }, { at: now - 2.7 * 3_600_000 }, { at: now - 2.5 * 3_600_000 }, { at: now - 2.25 * 3_600_000 }], restarts: 1, closedAt: now - 2 * 3_600_000 },
])
</script>
