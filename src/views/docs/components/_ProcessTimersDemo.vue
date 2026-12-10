<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-timers-demo>
    <p class="text-xs text-content-secondary">示範用的預設時間很短；「烤箱 2」一開始就已經超時，「固化爐」正在計時。</p>
    <ChptProcessTimers
      v-model="timers"
      :presets="presets"
      :warn-before="10_000"
      @start="(x) => log(`${x.label} 開始（${x.note || '未填批號'}）`)"
      @due="(x) => log(`${x.label} 時間到`)"
      @take="(x, ms) => log(`${x.label} 取出，超過 ${Math.round(ms / 1000)} 秒`)"
      @stop="(x) => log(`${x.label} 中途停止`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-timers-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：四個槽位 */
import { ref } from 'vue'
import { ChptProcessTimers } from '@/components/library'

const now = Date.now()
const presets = [
  { label: '15 秒', duration: 15_000 },
  { label: '1 分', duration: 60_000 },
  { label: '4 小時', duration: 4 * 3_600_000 },
]
const timers = ref([
  { id: 'oven-1', label: '烤箱 1' },
  { id: 'oven-2', label: '烤箱 2', target: 30_000, startedAt: now - 95_000, pausedTotal: 0, note: 'LOT-2412-018' },
  { id: 'cure', label: '固化爐', target: 45_000, startedAt: now - 20_000, pausedTotal: 0, note: 'WO-77031' },
  { id: 'thaw', label: '錫膏回溫' },
])
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
</script>
