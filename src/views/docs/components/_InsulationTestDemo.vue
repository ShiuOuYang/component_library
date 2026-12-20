<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ins-demo>
    <p class="text-xs text-content-secondary">保養課年度停機時量測馬達與電纜的絕緣電阻。選擇空壓機 C-1，輸入溫度 35°C、1 分鐘 900 MΩ、10 分鐘 1400 MΩ，看溫度修正後的讀值、PI 不足與較上次下降的提醒。</p>
    <ChptInsulationTest v-model="records" :equipment="equipment" operator="王電工" title="馬達絕緣電阻" />
  </div>
</template>

<script setup>
/* 文件示範：絕緣電阻量測 */
import { ref } from 'vue'
import { ChptInsulationTest, insulationEvaluate } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const equipment = [
  { id: 'c1', name: '空壓機 C-1（6.6 kV）', ratedVoltage: 6600, winding: 'form' },
  { id: 'p101', name: '冷卻水泵 P-101', ratedVoltage: 380, winding: 'random' },
  { id: 'f3', name: '排風機 F-3', ratedVoltage: 380, winding: 'random' },
  { id: 'cb2', name: '電纜 CB-2（3.3 kV）', ratedVoltage: 3300, winding: 'legacy' },
]
const rec = (id, equipmentId, days, testVoltage, readings) => ({
  id,
  equipmentId,
  at: now - days * DAY,
  testVoltage,
  readings,
  by: '陳技師',
  ...insulationEvaluate(readings, equipment.find((e) => e.id === equipmentId)),
})
const records = ref([
  rec('IR-DEMO-001', 'c1', 380, 2500, { temp: 32, r30: 1900, r1: 2400, r10: 6200 }),
  rec('IR-DEMO-002', 'p101', 200, 500, { temp: 28, r30: 600, r1: 780, r10: 1700 }),
  rec('IR-DEMO-003', 'f3', 120, 500, { temp: 30, r30: 45, r1: 50 }),
])
</script>
