<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-reprint-demo>
    <p class="text-xs text-content-secondary">
      免授權 1 次、上限 3 次。點序號模擬掃描：SN-2001 沒補印過、SN-2002 補印過 1 次（要授權）、SN-2003 已達上限、SN-9999 查無紀錄。
      破損、印錯要先掃回舊標籤（再點一次同一個序號）；遺失一律要授權。主管授權碼 1234（王主管）。
    </p>
    <div class="flex flex-wrap gap-2">
      <ChptButton v-for="s in samples" :key="s" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-reprint-scan="s" @click="reprint?.scan(s)">{{ s }}</ChptButton>
    </div>
    <ChptLabelReprint
      ref="reprint"
      v-model="history"
      :lookup="lookup"
      :free="1"
      :max="3"
      operator="E1001"
      :verify="verify"
      @reprint="(e, info) => log(`列印 ${e.serial}（${info.title}）第 ${e.copy} 張${e.approver ? `，${e.approver} 授權` : ''}`)"
      @blocked="(c) => log(`${c.serial} 不能補印`)"
    />
    <ul v-if="logs.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-reprint-log>
      <li v-for="(h, i) in logs" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：補印站；lookup 模擬查列印紀錄 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptLabelReprint } from '@/components/library'

const samples = ['SN-2001', 'SN-2002', 'SN-2003', 'SN-9999']
const labels = {
  'SN-2001': { title: 'PN-5521 電源模組', detail: '工單 WO-1188' },
  'SN-2002': { title: 'PN-5521 電源模組', detail: '工單 WO-1188' },
  'SN-2003': { title: 'PN-7310 控制板', detail: '工單 WO-1190' },
}
const day = 86_400_000
const history = ref([
  { serial: 'SN-2002', at: Date.now() - day, reason: 'fell-off', copy: 2, operator: 'E1002' },
  { serial: 'SN-2003', at: Date.now() - 3 * day, reason: 'damaged', copy: 2, returned: true },
  { serial: 'SN-2003', at: Date.now() - 2 * day, reason: 'lost', copy: 3, approver: '王主管' },
  { serial: 'SN-2003', at: Date.now() - day, reason: 'misprint', copy: 4, approver: '王主管', returned: true },
])
const reprint = useTemplateRef('reprint')
const lookup = (serial) => new Promise((resolve) => setTimeout(() => resolve(labels[serial.toUpperCase()] ?? null), 250))
const verify = (code) => (code === '1234' ? { id: 'S01', name: '王主管' } : null)
const logs = ref([])
const log = (text) => (logs.value = [text, ...logs.value].slice(0, 5))
</script>
