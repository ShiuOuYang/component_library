<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ri-demo>
    <p class="text-xs text-content-secondary">
      切換工站後點序號模擬掃描。PCB-1001 前站都完成；PCB-1002 跳過光學檢查；PCB-1003 在光學檢查判定不良；PCB-1004 已經過電測。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">工站</span>
      <ChptSegmented v-model="station" :options="route.map((s) => ({ label: s.id, value: s.id }))" size="sm" data-demo-ri-station />
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">序號</span>
      <ChptButton v-for="s in serials" :key="s" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-ri-serial="s" @click="ri?.scan(s)">{{ s }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-ri-reset @click="reset">重設</ChptButton>
    </div>
    <ChptRouteInterlock ref="ri" v-model="passes" :route="route" :station="station" operator="OP-07" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：工站掃序號，依途程擋下跳站、不良與重複過站 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptRouteInterlock, ChptSegmented } from '@/components/library'

const route = [
  { id: 'SMT', name: '打件' },
  { id: 'AOI', name: '光學檢查' },
  { id: 'ICT', name: '電測' },
  { id: 'FCT', name: '功能測試' },
]
const serials = ['PCB-1001', 'PCB-1002', 'PCB-1003', 'PCB-1004']
const base = Date.now() - 3 * 3600_000
const h = (serial, station, result, min) => ({ id: `${serial}-${station}`, serial, station, result, at: base + min * 60_000, by: 'OP-03' })
const initial = () => [
  h('PCB-1001', 'SMT', 'pass', 0),
  h('PCB-1001', 'AOI', 'pass', 20),
  h('PCB-1002', 'SMT', 'pass', 2),
  h('PCB-1003', 'SMT', 'pass', 4),
  h('PCB-1003', 'AOI', 'fail', 25),
  h('PCB-1004', 'SMT', 'pass', 6),
  h('PCB-1004', 'AOI', 'pass', 28),
  h('PCB-1004', 'ICT', 'pass', 60),
]
const passes = ref(initial())
const station = ref('ICT')
const ri = useTemplateRef('ri')
function reset() {
  passes.value = initial()
  ri.value?.cancel()
}
</script>
