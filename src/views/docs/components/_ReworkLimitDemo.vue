<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-rework-demo>
    <p class="text-xs text-content-secondary">
      上限 2 次。可以掃描、手動輸入，或點下面的序號模擬掃描：SN-1001 沒重工過、SN-1002 重工過 1 次、SN-1003 已達上限。
      主管授權碼 1234（王主管）。
    </p>
    <div class="flex flex-wrap gap-2">
      <ChptButton v-for="s in samples" :key="s" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-rework-scan="s" @click="rework?.scan(s)">{{ s }}</ChptButton>
    </div>
    <ChptReworkLimit
      ref="rework"
      v-model="history"
      :max="2"
      :reasons="reasons"
      station="重工站 A"
      operator="E1001"
      :verify="verify"
      @rework="(e) => log(`${e.serial} 記錄重工：${e.reason || '—'}${e.override ? `（${e.approver} 放行）` : ''}`)"
      @scrap="(c) => log(`${c.serial} 判報廢（已重工 ${c.count} 次）`)"
    />
    <ul v-if="logs.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-rework-log>
      <li v-for="(h, i) in logs" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：重工站 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptReworkLimit } from '@/components/library'

const day = 86_400_000
const now = Date.now()
const samples = ['SN-1001', 'SN-1002', 'SN-1003']
const reasons = ['錫橋', '空焊', '零件偏移', '缺件', '其他']
const history = ref([
  { serial: 'SN-1002', at: now - day, reason: '空焊', station: '重工站 A' },
  { serial: 'SN-1003', at: now - 3 * day, reason: '錫橋', station: '重工站 B' },
  { serial: 'SN-1003', at: now - day / 2, reason: '零件偏移', station: '重工站 A' },
])
const rework = useTemplateRef('rework')

/** 實際專案：呼叫後端驗證卡號 / 授權碼與權限 */
async function verify(code) {
  await new Promise((r) => setTimeout(r, 300))
  if (code === '1234' || code === 'S001') return { id: 'S001', name: '王主管', role: '品保主管' }
  return null
}
const logs = ref([])
const log = (text) => (logs.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...logs.value].slice(0, 5))
</script>
