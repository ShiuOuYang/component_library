<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-env-demo>
    <p class="text-xs text-content-secondary">示範每 2 秒模擬一筆讀值；「乾燥箱 B」5 秒後停止更新（斷線），可以按按鈕讓溫度超限。</p>
    <div class="flex flex-wrap gap-2">
      <ChptButton size="sm" is-outline color="danger" icon="local_fire_department" data-demo-env-spike @click="spike">冷藏庫溫度升高</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-env-reset @click="reset">恢復</ChptButton>
      <ChptSwitch v-model="sortBySeverity" label="依嚴重程度排序" />
    </div>
    <ChptEnvMonitor
      :sensors="sensors"
      :stale-after="5_000"
      :alarm-interval="10_000"
      :sort-by-severity="sortBySeverity"
      @alarm="(s, level) => log(`${s.label} ${level === 'stale' ? '斷線' : '超限'}`)"
      @recover="(s) => log(`${s.label} 恢復`)"
      @acknowledge="(s) => log(`${s.label} 已靜音`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-env-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：五個感測點，定時模擬讀值 */
import { onBeforeUnmount, ref } from 'vue'
import { ChptButton, ChptEnvMonitor, ChptSwitch, pushEnvReading } from '@/components/library'

const now = Date.now()
const seed = (base, spread, n = 20) => Array.from({ length: n }, (_, i) => +(base + Math.sin(i / 3) * spread).toFixed(1))
const initial = () => [
  { id: 'cr-t', label: '無塵室 溫度', group: 'SMT 1F', unit: '°C', value: 22.4, updatedAt: now, min: 20, max: 25, warnMin: 20.5, warnMax: 24.5, history: seed(22.4, 0.6) },
  { id: 'cr-h', label: '無塵室 溼度', group: 'SMT 1F', unit: '%RH', value: 48, updatedAt: now, min: 40, max: 60, warnMin: 42, warnMax: 57, decimals: 0, history: seed(48, 4) },
  { id: 'fridge', label: '錫膏冷藏庫', group: '物料倉', unit: '°C', value: 5.1, updatedAt: now, min: 2, max: 10, warnMax: 8, history: seed(5, 0.8) },
  { id: 'dry-a', label: '乾燥箱 A', group: '物料倉', unit: '%RH', value: 4.2, updatedAt: now, max: 10, warnMax: 8, history: seed(4, 0.5) },
  { id: 'dry-b', label: '乾燥箱 B', group: '物料倉', unit: '%RH', value: 3.8, updatedAt: now, max: 10, warnMax: 8, history: seed(3.8, 0.4) },
]
const sensors = ref(initial())
const sortBySeverity = ref(false)
const drift = ref(0)

// 乾燥箱 B 不再更新，示範斷線
const timer = setInterval(() => {
  const at = Date.now()
  sensors.value = sensors.value.map((s) => {
    if (s.id === 'dry-b') return s
    const last = s.history.at(-1) ?? s.value
    const target = s.id === 'fridge' ? 5 + drift.value : s.history[0]
    const next = +(last + (target - last) * 0.5 + (Math.random() - 0.5) * (s.decimals === 0 ? 2 : 0.3)).toFixed(s.decimals ?? 1)
    return pushEnvReading(s, next, at, 30)
  })
}, 2000)
onBeforeUnmount(() => clearInterval(timer))

function spike() {
  drift.value = 8
}
function reset() {
  drift.value = 0
  sensors.value = initial().map((s) => ({ ...s, updatedAt: Date.now() }))
}
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
</script>
