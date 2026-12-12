<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-scrap-demo>
    <p class="text-xs text-content-secondary">點料號模擬掃描，填數量、選原因後登錄。金額達 NT$5,000 要輸入主管工號（M01 或 M02）；下方依金額排出報廢原因。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in parts" :key="p.id" size="sm" is-outline color="secondary" icon="qr_code_scanner" :data-demo-scrap="p.id" @click="sl?.scan(p.id)">{{ p.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-scrap-reset @click="entries = []">重來</ChptButton>
    </div>
    <ChptScrapLog
      ref="sl"
      v-model="entries"
      v-model:station="station"
      :parts="parts"
      :reasons="reasons"
      :stations="['SMT', 'DIP', '組裝', '測試']"
      :approval-threshold="5000"
      :approvers="['M01', 'M02']"
      currency="NT$"
      operator="Q11"
      title="B 線報廢"
      :listen="false"
    />
  </div>
</template>

<script setup>
/* 文件示範：報廢登錄 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptScrapLog } from '@/components/library'

const parts = [
  { id: 'PCB-A100', name: '主機板 A100', unitCost: 1280, unit: 'pcs' },
  { id: 'HSG-22', name: '外殼（上蓋）', unitCost: 96, unit: 'pcs' },
  { id: 'CAB-USB', name: 'USB 排線', unitCost: 18.5, unit: 'pcs' },
]
const reasons = [
  { code: 'solder', label: '焊接不良' },
  { code: 'scratch', label: '刮傷' },
  { code: 'damage', label: '撞傷變形' },
  { code: 'setup', label: '換線試產' },
  { code: 'other', label: '其他' },
]
const station = ref('SMT')
const entries = ref([])
const sl = useTemplateRef('sl')
</script>
