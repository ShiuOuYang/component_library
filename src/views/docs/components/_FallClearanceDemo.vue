<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-fall-demo>
    <p class="text-xs text-content-secondary">夾層平台邊緣作業，掛點在欄杆底座（離作業面 1 m），使用 1.8 m 緩衝繫索，下方離地 4.5 m。把掛點改高到 2.5 m 看自由落下變短，或切換成自動捲揚式並加上水平偏移看擺盪下降。</p>
    <ChptFallClearance v-model="records" :initial="initial" operator="工安 林" title="夾層平台防墜評估" />
  </div>
</template>

<script setup>
/* 文件示範：墜落淨空距離 */
import { ref } from 'vue'
import { ChptFallClearance } from '@/components/library'

const initial = { location: '夾層平台 M2 東側', device: 'lanyard', anchorHeight: 1, lanyard: 1.8, available: 4.5 }
const records = ref([
  {
    id: 'FC-DEMO-001',
    at: Date.now() - 7 * 86_400_000,
    location: '屋頂 B 棟',
    worker: '吳俊傑',
    input: { device: 'srl', anchorHeight: 2.2, dRing: 1.5, stretch: 0.3, margin: 1, offset: 0 },
    result: { freeFall: 0.6, deceleration: 0.6, stretch: 0.3, margin: 1, swing: 0, required: 2.5 },
    available: 6,
    issues: [],
    pass: true,
  },
])
</script>
