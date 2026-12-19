<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-pv-demo>
    <p class="text-xs text-content-secondary">廠務課管理的壓力設備。鍋爐已逾期、安全閥快到期、新裝的壓力錶還沒檢查。按「登錄檢查」選結果後儲存，看到期日與排序更新。</p>
    <ChptPressureVessel v-model="items" v-model:records="records" operator="檢查員 吳" title="一廠壓力設備" />
  </div>
</template>

<script setup>
/* 文件示範：壓力容器定期檢查 */
import { ref } from 'vue'
import { ChptPressureVessel } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const items = ref([
  { id: 'v1', tag: 'PV-001', name: '空壓儲氣槽 2 m³', kind: 'vessel', location: '空壓機房', interval: 365, lastAt: now - 120 * DAY, lastResult: 'pass' },
  { id: 'v2', tag: 'PV-002', name: '氮氣緩衝槽', kind: 'vessel', location: 'SMT 線旁', interval: 365, lastAt: now - 200 * DAY, lastResult: 'conditional' },
  { id: 'b1', tag: 'BL-001', name: '燃氣蒸汽鍋爐', kind: 'boiler', location: '鍋爐房', interval: 365, lastAt: now - 372 * DAY, lastResult: 'pass' },
  { id: 's1', tag: 'SV-001', name: '儲氣槽安全閥', kind: 'valve', location: '空壓機房', interval: 365, lastAt: now - 352 * DAY, lastResult: 'pass' },
  { id: 's2', tag: 'SV-002', name: '鍋爐安全閥', kind: 'valve', location: '鍋爐房', interval: 365, lastAt: now - 90 * DAY, lastResult: 'pass' },
  { id: 'g1', tag: 'PG-014', name: '鍋爐壓力錶', kind: 'gauge', location: '鍋爐房', interval: 180 },
])
const records = ref([{ id: 'PV-D-001', item: 'v2', at: now - 200 * DAY, result: 'conditional', note: '人孔墊片滲漏，已更換待追蹤', by: '檢查員 吳' }])
</script>
