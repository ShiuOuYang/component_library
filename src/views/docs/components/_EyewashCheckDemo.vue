<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ew-demo>
    <p class="text-xs text-content-secondary">廠區四站洗眼與沖淋設備，每週檢查一次。點一站開始檢查，逐項選通過或不通過，填入量到的水溫與流量；任一項不通過或量測不符都會判定不合格。</p>
    <ChptEyewashCheck v-model="records" :stations="stations" operator="工安 林" title="洗眼器／沖淋每週檢查" />
  </div>
</template>

<script setup>
/* 文件示範：洗眼器／沖淋設備檢查 */
import { ref } from 'vue'
import { ChptEyewashCheck } from '@/components/library'

const stations = [
  { id: 'EW-01', name: '洗眼器 EW-01', kind: 'eyewash', location: '化學品倉入口' },
  { id: 'EW-02', name: '洗眼器 EW-02', kind: 'eyewash', location: '電鍍線 B' },
  { id: 'SH-01', name: '沖淋洗眼 SH-01', kind: 'combo', location: '酸鹼槽區' },
  { id: 'SH-02', name: '緊急沖淋 SH-02', kind: 'shower', location: '槽車卸料區' },
]
const day = 86_400_000
const now = Date.now()
const records = ref([
  { id: 'EW-DEMO-001', at: now - 3 * day, station: 'EW-01', failed: [], temp: 24, flow: 1.8, pass: true, by: '工安 林' },
  { id: 'EW-DEMO-002', at: now - 6.6 * day, station: 'EW-02', failed: [], temp: 22, pass: true, by: '工安 林' },
  { id: 'EW-DEMO-003', at: now - 9 * day, station: 'SH-01', failed: [], temp: 26, flow: 82, pass: true, by: '工安 林' },
  { id: 'EW-DEMO-004', at: now - 2 * day, station: 'SH-02', failed: ['covers'], temp: 21, flow: 80, pass: false, by: '工安 林' },
])
</script>
