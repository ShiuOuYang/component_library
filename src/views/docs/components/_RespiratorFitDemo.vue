<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-rf-demo>
    <p class="text-xs text-content-secondary">輸入「陳建宏」看即將到期的狀態。選面體與尺寸後逐一填入定量密合測試儀量到的密合係數（做鬼臉不列入計算），整體密合係數是調和平均，任何一個動作偏低都會把結果拉下來。</p>
    <ChptRespiratorFit v-model="records" :masks="masks" operator="工安 李" title="年度密合度測試" />
  </div>
</template>

<script setup>
/* 文件示範：呼吸防護具密合度測試 */
import { ref } from 'vue'
import { ChptRespiratorFit } from '@/components/library'

const masks = [
  { id: 'hm-6200', name: 'HM-620', type: 'halfMask', sizes: ['S', 'M', 'L'] },
  { id: 'hm-7502', name: 'HM-750 矽膠', type: 'halfMask', sizes: ['S', 'M', 'L'] },
  { id: 'ff-6800', name: 'FF-680', type: 'fullFace', sizes: ['M', 'L'] },
]
const day = 86_400_000
const now = Date.now()
const records = ref([
  { id: 'FT-DEMO-001', at: now - 350 * day, person: '陳建宏', mask: 'hm-6200', maskName: 'HM-620', maskType: 'halfMask', size: 'M', factors: {}, overall: 186, pass: true, nextDue: now + 15 * day },
  { id: 'FT-DEMO-002', at: now - 40 * day, person: '林志明', mask: 'ff-6800', maskName: 'FF-680', maskType: 'fullFace', size: 'L', factors: {}, overall: 412, pass: false },
  { id: 'FT-DEMO-003', at: now - 39 * day, person: '林志明', mask: 'ff-6800', maskName: 'FF-680', maskType: 'fullFace', size: 'M', factors: {}, overall: 1240, pass: true, nextDue: now + 326 * day },
])
</script>
