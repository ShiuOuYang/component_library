<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-esd-demo>
    <p class="text-xs text-content-secondary">
      點識別證模擬刷卡（示範的有效時間縮短為 2 小時）。測試器亮綠燈按 PASS、紅燈按 FAIL。陳小華 1 小時 45 分前通過，快到期了。
    </p>
    <div class="flex flex-wrap gap-2">
      <ChptButton v-for="p in people" :key="p.badge" size="sm" is-outline color="secondary" icon="badge" :data-demo-esd-badge="p.badge" @click="esd?.scan(p.badge)">{{ p.name }}</ChptButton>
    </div>
    <ChptEsdCheck
      ref="esd"
      v-model="records"
      :lookup="lookup"
      :valid-for="2 * hour"
      :soon-ms="30 * 60_000"
      title="SMT 二線 ESD 管制區"
      @pass="(r) => log(`${r.name} 通過`)"
      @fail="(r) => log(`${r.name} 未通過`)"
      @expired="(s) => log(`${s.last?.name ?? s.operator} 點檢過期`)"
    />
    <ul v-if="logs.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-esd-log>
      <li v-for="(h, i) in logs" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：ESD 管制區入口 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptEsdCheck } from '@/components/library'

const hour = 3_600_000
const people = [
  { badge: 'CARD-1001', id: 'E1001', name: '王小明' },
  { badge: 'CARD-1002', id: 'E1002', name: '陳小華' },
  { badge: 'CARD-1003', id: 'E1003', name: '林大同' },
]
const records = ref([
  { operator: 'E1002', name: '陳小華', at: Date.now() - 1.75 * hour, results: { wrist: true, foot: true }, pass: true },
  { operator: 'E1003', name: '林大同', at: Date.now() - 20 * 60_000, results: { wrist: false, foot: true }, pass: false },
])
const esd = useTemplateRef('esd')
const lookup = (badge) => {
  const p = people.find((x) => x.badge === badge)
  return p ? { id: p.id, name: p.name } : null
}
const logs = ref([])
const log = (text) => (logs.value = [text, ...logs.value].slice(0, 5))
</script>
