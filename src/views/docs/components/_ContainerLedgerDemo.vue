<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-cl-demo>
    <p class="text-xs text-content-secondary">點容器條碼模擬掃描（數量 +1），確認後記錄。切到「收回」時，數量超過對方手上的結餘會被擋下。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="ty in types" :key="ty.code" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-cl="ty.code" @click="cl?.scan(ty.code)">{{ ty.code }}</ChptButton>
    </div>
    <ChptContainerLedger ref="cl" v-model="moves" v-model:partner="partner" :types="types" :partners="partners" operator="倉管 陳" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：周轉箱發出與收回 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptContainerLedger } from '@/components/library'

const types = [
  { code: 'TOTE-B60', name: '藍色周轉箱' },
  { code: 'PLT-1210', name: '塑膠棧板' },
  { code: 'RACK-A', name: '料架' },
]
const partners = [
  { id: 'C-HY', name: '宏遠電子' },
  { id: 'C-DX', name: '達欣科技' },
  { id: 'S-YX', name: '永信塑膠（供應商）' },
]
const moves = ref([
  { id: 'd1', type: 'TOTE-B60', partner: 'C-HY', kind: 'out', qty: 40, at: Date.now() - 864e5 * 6, doc: 'DN-2612-031' },
  { id: 'd2', type: 'PLT-1210', partner: 'C-HY', kind: 'out', qty: 4, at: Date.now() - 864e5 * 6, doc: 'DN-2612-031' },
  { id: 'd3', type: 'TOTE-B60', partner: 'C-HY', kind: 'in', qty: 25, at: Date.now() - 864e5 * 2 },
  { id: 'd4', type: 'TOTE-B60', partner: 'C-DX', kind: 'out', qty: 12, at: Date.now() - 864e5 * 3, doc: 'DN-2612-044' },
  { id: 'd5', type: 'RACK-A', partner: 'S-YX', kind: 'out', qty: 2, at: Date.now() - 864e5 * 9 },
])
const partner = ref('C-HY')
const cl = useTemplateRef('cl')
</script>
