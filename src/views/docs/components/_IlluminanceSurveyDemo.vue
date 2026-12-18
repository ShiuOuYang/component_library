<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-il-demo>
    <p class="text-xs text-content-secondary">選區域與作業類別，逐點輸入照度計讀值。低於要求的點會標紅；平均照度與均勻度（最低 ÷ 平均）都達標才算符合。預設類別的數值僅供示範，實際請依法規或公司標準設定 <code>standards</code>。</p>
    <ChptIlluminanceSurvey v-model="surveys" :areas="areas" operator="工安 吳" title="季度照度量測" />
  </div>
</template>

<script setup>
/* 文件示範：照度量測 */
import { ref } from 'vue'
import { ChptIlluminanceSurvey } from '@/components/library'

const areas = ['組裝線 A', '組裝線 B', '外觀檢驗站', '成品倉', '主通道']
const now = Date.now()
const surveys = ref([
  { id: 'IL-DEMO-001', at: now - 86_400_000, area: '外觀檢驗站', standard: 'inspection', rows: 2, cols: 2, values: [1120, 1080, 980, 1050], avg: 1058, min: 980, uniformity: 0.93, pass: true },
  { id: 'IL-DEMO-002', at: now - 2 * 86_400_000, area: '成品倉', standard: 'storage', rows: 3, cols: 3, values: [210, 190, 60, 220, 200, 180, 230, 210, 190], avg: 188, min: 60, uniformity: 0.32, pass: false, note: '第 3 排燈具故障' },
])
</script>
