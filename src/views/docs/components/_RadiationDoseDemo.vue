<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-rd-demo>
    <p class="text-xs text-content-secondary">非破壞檢測組的人員劑量計月讀值。點右側名單切換人員；試著幫張志豪登錄本月 2.5 mSv，看調查基準與累計警示。</p>
    <ChptRadiationDose v-model="readings" :people="people" operator="保健物理 周" title="NDT 組人員劑量" />
  </div>
</template>

<script setup>
/* 文件示範：輻射劑量累積 */
import { ref } from 'vue'
import { ChptRadiationDose } from '@/components/library'

const year = new Date().getFullYear()
const month = new Date().getMonth() + 1
const pad = (n) => String(n).padStart(2, '0')
const people = ['張志豪', '李美玲', '王建國', '陳怡君']
const monthly = {
  張志豪: [1.2, 0.9, 1.6, 2.4, 1.1, 1.8, 2.1, 1.3, 1.9, 1.4, 1.7],
  李美玲: [0.2, 0.1, 0.3, 0.2, 0.1, 0.2, 0.4, 0.3, 0.2, 0.1, 0.2],
  王建國: [0.6, 0.8, 0.5, 0.9, 2.2, 0.7, 0.6, 0.8, 0.5, 0.4, 0.6],
}
const readings = ref([
  ...Object.entries(monthly).flatMap(([person, list]) =>
    list.slice(0, Math.max(0, month - 1)).map((hp10, i) => ({ id: `RD-D-${person}-${i}`, person, period: `${year}-${pad(i + 1)}`, hp10, hp007: Math.round(hp10 * 130) / 100, at: 0 })),
  ),
  { id: 'RD-D-past-1', person: '張志豪', period: `${year - 1}-06`, hp10: 18.5, at: 0 },
  { id: 'RD-D-past-2', person: '張志豪', period: `${year - 2}-06`, hp10: 21, at: 0 },
])
</script>
