<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-rr-demo>
    <p class="text-xs text-content-secondary">示範日期固定為 2026-12-11、保固 1 年。點條碼模擬掃描，再選故障現象；試試不在 RMA 單上的序號。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="c in codes" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-rr="c" @click="rr?.scan(c)">{{ c }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-rr-reset @click="receipts = []">重來</ChptButton>
    </div>
    <ChptRmaReceive ref="rr" v-model="receipts" :order="order" :symptoms="symptoms" today="2026-12-11" :symptom-storage-key="false" operator="倉管 陳" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：依 RMA 單收客退品 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptRmaReceive } from '@/components/library'

const order = {
  rma: 'RMA-2612-0042',
  customer: '宏遠電子',
  warrantyDays: 365,
  lines: [
    { serial: 'PS65-24A0918', part: 'PSU-650W', shippedAt: '2026-04-02' },
    { serial: 'PS65-24A1033', part: 'PSU-650W', shippedAt: '2025-10-15' },
    { part: 'FAN-80MM', qty: 2, shippedAt: '2026-08-20' },
  ],
}
const codes = ['PS65-24A0918', 'PS65-24A1033', 'FAN-80MM', 'PS65-99Z0001']
const symptoms = [
  { code: 'NOPWR', label: '無法開機', tone: 'danger' },
  { code: 'NOISE', label: '異音', tone: 'warning' },
  { code: 'HOT', label: '過熱', tone: 'warning' },
  { code: 'DMG', label: '外觀損傷', tone: 'neutral' },
  { code: 'NFF', label: '客戶未說明', tone: 'neutral' },
]
const receipts = ref([])
const rr = useTemplateRef('rr')
</script>
