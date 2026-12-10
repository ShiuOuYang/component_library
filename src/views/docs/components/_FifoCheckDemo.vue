<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-fifo-demo>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChptSegmented v-model="rule" :options="rules" size="sm" aria-label="規則" />
      <ChptSwitch v-model="sameWeek" label="同一週入庫可以混用" />
    </div>
    <div class="flex flex-wrap gap-2" data-demo-fifo-scan>
      <span class="w-full text-xs text-content-secondary">模擬掃描批號：</span>
      <ChptButton v-for="lot in lots" :key="lot.lotId" size="sm" is-outline @click="fifo?.check(lot.lotId)">{{ lot.lotId }}</ChptButton>
    </div>
    <ChptFifoCheck
      ref="fifo"
      :lots="lots"
      :rule="rule"
      :tolerance-days="sameWeek ? 7 : 0"
      :override-reasons="['舊批在別的倉庫', '客戶指定批號', '舊批包裝破損待處理']"
      @accept="(l) => log(`發料 ${l.lotId}`)"
      @override="(l, reason) => log(`強制使用 ${l.lotId}：${reason}`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-fifo-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：同一料號（環氧樹脂）的庫存批，日期依今天往前推 */
import { ref } from 'vue'
import { ChptButton, ChptFifoCheck, ChptSegmented, ChptSwitch } from '@/components/library'

const DAY = 86_400_000
const ago = (d) => new Date(Date.now() - d * DAY).toISOString().slice(0, 10)
const later = (d) => new Date(Date.now() + d * DAY).toISOString().slice(0, 10)
const lots = [
  { lotId: 'EP-2411-07', date: ago(32), expiry: later(150), qty: 12, unit: 'kg', location: 'R-02' },
  { lotId: 'EP-2411-21', date: ago(18), expiry: later(60), qty: 40, unit: 'kg', location: 'R-03' },
  { lotId: 'EP-2411-25', date: ago(14), expiry: later(170), qty: 40, unit: 'kg', location: 'R-03' },
  { lotId: 'EP-2412-02', date: ago(6), expiry: later(180), qty: 60, unit: 'kg', location: 'R-05' },
  { lotId: 'EP-2410-30', date: ago(40), expiry: ago(2), qty: 5, unit: 'kg', location: 'R-01' },
  { lotId: 'EP-2411-11', date: ago(28), expiry: later(120), qty: 20, unit: 'kg', location: 'QA-HOLD', hold: true },
]
const rules = [
  { label: '先進先出 FIFO', value: 'fifo' },
  { label: '先到期先出 FEFO', value: 'fefo' },
]
const rule = ref('fifo')
const sameWeek = ref(false)
const fifo = ref(null)
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
</script>
