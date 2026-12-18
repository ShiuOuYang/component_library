<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-gb-demo>
    <p class="text-xs text-content-secondary">點「測試」或掃序號開始，輸入通入標準氣體後的讀值，偏差會即時顯示。容許偏差 ±10%；警報沒作動也算不合格。MX-004 校正已逾期，不能測試。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="science" data-demo-gb-good @click="good()">帶入合格讀值</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-gb-reset @click="records = seed()">重來</ChptButton>
    </div>
    <ChptGasBumpTest ref="gb" v-model="records" :detectors="detectors" operator="工安 吳" title="偵測器充電站" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：氣體偵測器功能測試 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptGasBumpTest } from '@/components/library'

const DAY = 86_400_000
const four = [
  { id: 'O2', label: 'O₂', unit: '%', span: 18 },
  { id: 'LEL', label: 'LEL', unit: '%LEL', span: 50 },
  { id: 'CO', label: 'CO', unit: 'ppm', span: 100 },
  { id: 'H2S', label: 'H₂S', unit: 'ppm', span: 25 },
]
const now = Date.now()
const detectors = [
  { id: 'MX-001', name: '四用偵測器 A', sensors: four, calDueAt: now + 120 * DAY },
  { id: 'MX-002', name: '四用偵測器 B', sensors: four, calDueAt: now + 40 * DAY },
  { id: 'MX-003', name: '四用偵測器 C', sensors: four, calDueAt: now + 200 * DAY },
  { id: 'MX-004', name: '四用偵測器 D', sensors: four, calDueAt: now - 3 * DAY },
  { id: 'CO-101', name: '單用 CO 偵測器', sensors: [four[2]], calDueAt: now + 60 * DAY },
]
function seed() {
  const t = Date.now()
  return [
    { id: 'BT-DEMO-001', at: t - 2 * 3_600_000, detector: 'MX-002', readings: { O2: 18.1, LEL: 49, CO: 97, H2S: 24 }, alarm: true, pass: true, failed: [] },
    { id: 'BT-DEMO-002', at: t - 3_600_000, detector: 'MX-003', readings: { O2: 18, LEL: 51, CO: 98, H2S: 18 }, alarm: true, pass: false, failed: ['H2S'] },
  ]
}
const records = ref(seed())
const gb = useTemplateRef('gb')
function good() {
  if (!gb.value) return
  gb.value.scan('MX-001')
  gb.value.submit({ O2: 18.2, LEL: 48, CO: 103, H2S: 24.1 }, true)
}
</script>
