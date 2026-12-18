<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-smed-demo>
    <p class="text-xs text-content-secondary">沖壓線一次換模的現況紀錄。把「預熱新模具」切成外部作業、把「找扳手與吊具」標記為可外部化，看改善後停機時間是否達到 10 分鐘目標；也可按「開始計時」在現場分段記錄。</p>
    <ChptSmedAnalysis v-model="steps" :target-minutes="10" title="沖壓 2 號線換模" />
  </div>
</template>

<script setup>
/* 文件示範：快速換模分析 */
import { ref } from 'vue'
import { ChptSmedAnalysis } from '@/components/library'

const steps = ref([
  { id: 'S1', name: '停機、清空料帶', seconds: 120, type: 'internal' },
  { id: 'S2', name: '找扳手與吊具', seconds: 300, type: 'internal' },
  { id: 'S3', name: '拆下舊模具', seconds: 420, type: 'internal' },
  { id: 'S4', name: '預熱新模具', seconds: 900, type: 'internal' },
  { id: 'S5', name: '吊入新模具並鎖固', seconds: 360, type: 'internal' },
  { id: 'S6', name: '試沖調整', seconds: 600, type: 'internal' },
  { id: 'S7', name: '舊模具送回模具庫', seconds: 240, type: 'external' },
])
</script>
