<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-torque-demo>
    <p class="text-xs text-content-secondary">
      模擬電動起子：按「鎖附」送出一筆結果（大多合格，偶爾扭力不足或過大）。每顆最多鎖 3 次；M5 的規格和其他顆不同。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" icon="build" data-demo-torque-run @click="run">鎖附</ChptButton>
      <ChptButton size="sm" is-outline color="danger" icon="trending_down" data-demo-torque-low @click="low">模擬扭力不足</ChptButton>
      <ChptSwitch v-model="manual" label="手動輸入" />
      <ChptSwitch v-model="ordered" label="依順序" />
    </div>
    <ChptTorqueSequence
      ref="seq"
      v-model="attempts"
      :points="points"
      :spec="{ min: 1.8, max: 2.2, angleMin: 20, angleMax: 120 }"
      :max-attempts="3"
      :manual="manual"
      :ordered="ordered"
      aspect="16 / 10"
      @pass="(list) => log(`整件合格（共鎖 ${list.length} 次）`)"
      @fail="(p) => log(`${p.label} 重鎖超過次數，整件 NG`)"
      @retry="(p, a) => log(`${p.label} ${a.torque} N·m，請重鎖`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-torque-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：外殼上 6 顆螺絲，對角順序 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptSwitch, ChptTorqueSequence } from '@/components/library'

const points = [
  { id: 's1', label: 'M4-1', x: 0.12, y: 0.18 },
  { id: 's2', label: 'M4-2', x: 0.88, y: 0.82 },
  { id: 's3', label: 'M4-3', x: 0.88, y: 0.18 },
  { id: 's4', label: 'M4-4', x: 0.12, y: 0.82 },
  { id: 's5', label: 'M5', x: 0.5, y: 0.5, min: 3.6, max: 4.2 },
  { id: 's6', label: 'M3', x: 0.5, y: 0.15, min: 0.8, max: 1.0 },
]
const attempts = ref([])
const manual = ref(false)
const ordered = ref(true)
const seq = useTemplateRef('seq')

function currentSpec() {
  const id = seq.value?.progress.current
  const p = points.find((x) => x.id === id) ?? points[0]
  return { min: p.min ?? 1.8, max: p.max ?? 2.2 }
}
function run() {
  const { min, max } = currentSpec()
  const r = Math.random()
  const torque = r < 0.12 ? min * 0.9 : r < 0.2 ? max * 1.08 : min + (max - min) * (0.3 + Math.random() * 0.4)
  seq.value?.submit({ torque: +torque.toFixed(2), angle: Math.round(40 + Math.random() * 50) })
}
function low() {
  const { min } = currentSpec()
  seq.value?.submit({ torque: +(min * 0.85).toFixed(2), angle: 35 })
}
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
</script>
