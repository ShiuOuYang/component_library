<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-pr-demo>
    <p class="text-xs text-content-secondary">
      依序按產品序號 → 位置 → 舊零件 → 新零件。SN-24001 的電池換過一次（目前裝的是 BAT-0002）；試試拆下序號不符、新零件用過舊序號，或料號規則不符的情況。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">掃描</span>
      <ChptButton v-for="c in codes" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-pr-code="c" @click="pr?.scan(c)">{{ c }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="add" data-demo-pr-fresh @click="scanFresh">新零件（全新序號）</ChptButton>
    </div>
    <ChptPartReplace ref="pr" v-model="history" :positions="positions" :reasons="reasons" serial-pattern="SN-*" title="維修站 R1" operator="R-Chen" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：維修站換件 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptPartReplace } from '@/components/library'

const positions = [
  { id: 'BAT', label: '電池', pattern: 'BAT-*' },
  { id: 'U12', label: '主控 IC', pattern: 'IC-*' },
  { id: 'FAN', label: '風扇', pattern: 'FAN-*' },
]
const reasons = ['功能不良', '外觀損傷', '燒毀']
const codes = ['SN-24001', 'SN-24002', 'BAT-0001', 'BAT-0002', 'IC-5521']
const history = ref([
  { id: 'h1', serial: 'SN-24001', position: 'BAT', oldPart: 'BAT-0001', newPart: 'BAT-0002', at: Date.now() - 3 * 86_400_000, reason: '功能不良', by: 'R-Lin' },
])
let n = 100
const pr = useTemplateRef('pr')
// 依目前選的位置產生一個全新的零件序號
function scanFresh() {
  const prefix = { BAT: 'BAT', U12: 'IC', FAN: 'FAN' }
  n += 1
  pr.value?.scan(`${prefix[pr.value?.position?.id ?? 'BAT']}-${String(n).padStart(4, '0')}`)
}
</script>
