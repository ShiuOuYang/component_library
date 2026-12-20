<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-thg-demo>
    <p class="text-xs text-content-secondary">廠務課每季對電氣室做紅外線熱像巡檢。選擇巡檢點，輸入熱點與參考溫度（可切換同類元件或環境溫度）與負載率，看等級與修復期限；右側可把已處理的熱點標記為已修復。</p>
    <ChptThermography v-model="findings" :points="points" operator="林工程師" title="電氣室熱像巡檢" />
  </div>
</template>

<script setup>
/* 文件示範：紅外線熱影像巡檢 */
import { ref } from 'vue'
import { ChptThermography, THERMO_DUE_DAYS, thermoEvaluate } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const points = [
  { id: 'tr1', name: '1 號變壓器二次側', component: 'transformer', location: '變電站', maxTemp: 105 },
  { id: 'mcc1', name: 'MCC-1 進線斷路器', component: 'breaker', location: '一樓電氣室', maxTemp: 90 },
  { id: 'bus2', name: '低壓盤 B 匯流排', component: 'busbar', location: '一樓電氣室' },
  { id: 'c3', name: '空壓機 C-3 電纜端子', component: 'connection', location: '空壓機房', maxTemp: 90 },
  { id: 'm7', name: '冷卻水泵 P-7 馬達', component: 'motor', location: '冷卻水塔' },
]
const finding = (id, pointId, days, reading, note, resolvedDays) => {
  const e = thermoEvaluate(reading, points.find((p) => p.id === pointId))
  const at = now - days * DAY
  return {
    id,
    pointId,
    at,
    reading,
    ...e,
    ...(e.priority > 0 ? { dueAt: at + THERMO_DUE_DAYS[e.priority] * DAY } : {}),
    ...(note ? { note } : {}),
    ...(resolvedDays !== undefined ? { resolvedAt: now - resolvedDays * DAY } : {}),
    by: '林工程師',
  }
}
const findings = ref([
  finding('TH-DEMO-001', 'tr1', 20, { hot: 61, ref: 58, refKind: 'similar', load: 80 }),
  finding('TH-DEMO-002', 'bus2', 45, { hot: 49, ref: 41, refKind: 'similar' }, 'B 相接頭氧化'),
  finding('TH-DEMO-003', 'c3', 1, { hot: 64, ref: 32, refKind: 'ambient', load: 85 }, 'T 相端子螺絲鬆動'),
  finding('TH-DEMO-004', 'mcc1', 60, { hot: 50, ref: 44, refKind: 'similar', load: 60 }, '負載側接點', 50),
])
</script>
