<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-asn-demo>
    <p class="text-xs text-content-secondary">點標籤模擬掃描。帶數量的標籤直接收；只有料號的標籤會要你輸入數量與破損數。容許多收 5%、短收 2%。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="c in codes" :key="c" size="sm" is-outline color="secondary" icon="qr_code_2" :data-demo-asn="c" @click="ar?.scan(c)">{{ c }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-asn-reset @click="receipts = []">重來</ChptButton>
    </div>
    <ChptAsnReceive ref="ar" v-model="receipts" :asn="asn" :tolerance="{ over: 5, under: 2 }" operator="E1024" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：進料收貨 */
import { ref, useTemplateRef } from 'vue'
import { ChptAsnReceive, ChptButton } from '@/components/library'

const asn = {
  asn: 'ASN-20261211-07',
  supplier: '大成電子',
  po: 'PO-55821',
  lines: [
    { part: 'RES-0402-10K', qty: 5000, name: '晶片電阻 10kΩ', unit: 'pcs' },
    { part: 'CAP-0603-1U', qty: 2000, name: '積層陶瓷電容 1µF', unit: 'pcs' },
    { part: 'CON-USB-C', qty: 300, name: 'USB-C 連接器', unit: 'pcs' },
  ],
}
const codes = ['RES-0402-10K|2500|L2611A', 'CAP-0603-1U|2000|L2611B', 'CON-USB-C', 'IC-MCU-32|100']
const receipts = ref([])
const ar = useTemplateRef('ar')
</script>
