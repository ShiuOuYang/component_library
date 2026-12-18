<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-mtbf-demo>
    <p class="text-xs text-content-secondary">沖壓課三台設備近三個月的停機紀錄，射出機目前停機中。切換設備與期間看 MTBF、MTTR 與可用率；按「復機」結束停機，或選設備與原因登錄新的停機。</p>
    <ChptMtbfTracker v-model="events" :assets="assets" :causes="causes" operator="保全 林" title="沖壓課設備稼動" />
  </div>
</template>

<script setup>
/* 文件示範：設備故障間隔 */
import { ref } from 'vue'
import { ChptMtbfTracker } from '@/components/library'

const H = 3_600_000
const D = 24 * H
const now = Date.now()
const assets = [
  { id: 'P1', name: '沖床 1 號' },
  { id: 'P2', name: '沖床 2 號' },
  { id: 'M3', name: '射出機 3 號' },
]
const causes = ['卡料', '模具破損', '馬達過熱', '感測器異常']
const events = ref([
  { id: 'FL-D-001', asset: 'P1', downAt: now - 80 * D, upAt: now - 80 * D + 3 * H, cause: '模具破損' },
  { id: 'FL-D-002', asset: 'P1', downAt: now - 52 * D, upAt: now - 52 * D + 1.5 * H, cause: '卡料' },
  { id: 'FL-D-003', asset: 'P2', downAt: now - 33 * D, upAt: now - 33 * D + 6 * H, cause: '馬達過熱' },
  { id: 'FL-D-004', asset: 'P1', downAt: now - 21 * D, upAt: now - 21 * D + 2 * H, cause: '卡料' },
  { id: 'FL-D-005', asset: 'M3', downAt: now - 12 * D, upAt: now - 12 * D + 9 * H, cause: '感測器異常' },
  { id: 'FL-D-006', asset: 'P1', downAt: now - 4 * D, upAt: now - 4 * D + 1 * H, cause: '卡料' },
  { id: 'FL-D-007', asset: 'M3', downAt: now - 2.5 * H, cause: '馬達過熱' },
])
</script>
