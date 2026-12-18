<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-gr-demo>
    <p class="text-xs text-content-secondary">廠區四個接地點，配電盤 A 已超過一年沒量。選它並輸入 52%、62%、72% 三個位置的讀值；把 72% 改成差很多的數字，看系統要求拉遠電極重測。</p>
    <ChptGroundResistance v-model="tests" :points="points" operator="電機 吳" title="年度接地電阻量測" />
  </div>
</template>

<script setup>
/* 文件示範：接地電阻量測 */
import { ref } from 'vue'
import { ChptGroundResistance } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const points = [
  { id: 'P1', name: '配電盤 A 設備接地', kind: 'type3' },
  { id: 'P2', name: '屋頂避雷針', kind: 'lightning' },
  { id: 'P3', name: '變壓器中性點', kind: 'type2' },
  { id: 'P4', name: '無塵室靜電接地', kind: 'special' },
]
const test = (id, pointId, days, [r52, r62, r72], limit) => {
  const spread = Math.round((Math.max(Math.abs(r52 - r62), Math.abs(r72 - r62)) / r62) * 1000) / 10
  return { id, pointId, at: now - days * DAY, readings: { r52, r62, r72 }, limit, resistance: r62, spread, valid: true, pass: r62 <= limit, by: '電機 吳' }
}
const tests = ref([
  test('GR-DEMO-001', 'P1', 395, [36.8, 37.5, 38.2], 100),
  test('GR-DEMO-002', 'P2', 345, [8.6, 8.8, 9.1], 10),
  test('GR-DEMO-003', 'P3', 120, [21.5, 22.1, 22.6], 50),
])
</script>
