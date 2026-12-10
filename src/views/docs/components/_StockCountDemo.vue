<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-stock-count-demo>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChptSwitch v-model="blind" label="盲盤" />
      <ChptSegmented v-model="scanMode" :options="scanModes" size="sm" aria-label="掃描方式" />
      <ChptSwitch v-model="useTolerance" label="容差 ±2%" />
    </div>
    <div class="flex flex-wrap gap-2" data-demo-stock-scan>
      <span class="w-full text-xs text-content-secondary">模擬掃描（也可以直接用掃描槍）：</span>
      <ChptButton v-for="c in sampleScans" :key="c" size="sm" is-outline @click="count?.locate(c)">{{ c }}</ChptButton>
    </div>
    <ChptStockCount
      ref="count"
      v-model="counts"
      :items="items"
      :blind="blind"
      :scan-mode="scanMode"
      :tolerance="useTolerance ? { percent: 2 } : null"
      max-height="22rem"
      filename="盤點-A倉"
      @complete="done = $event"
    />
    <p v-if="done" class="text-sm text-success" data-demo-stock-done>
      盤點完成：{{ done.total }} 項，異常 {{ done.exceptions }} 項
    </p>
  </div>
</template>

<script setup>
/* 文件示範：A 倉電子料盤點 */
import { ref } from 'vue'
import { ChptButton, ChptSegmented, ChptStockCount, ChptSwitch } from '@/components/library'

const items = [
  { code: 'R-0402-10K', name: '電阻 10KΩ 0402', location: 'A-01-1', systemQty: 5000, unit: 'pcs', barcodes: ['BOX-778'] },
  { code: 'R-0603-4K7', name: '電阻 4.7KΩ 0603', location: 'A-01-2', systemQty: 4000, unit: 'pcs' },
  { code: 'C-0603-1U', name: '電容 1µF 0603', location: 'A-02-1', systemQty: 3000, unit: 'pcs' },
  { code: 'C-0805-10U', name: '電容 10µF 0805', location: 'A-02-2', systemQty: 2000, unit: 'pcs' },
  { code: 'IC-MCU-32', name: 'MCU 32-bit', location: 'B-01-1', systemQty: 120, unit: 'pcs' },
  { code: 'IC-LDO-33', name: 'LDO 3.3V', location: 'B-01-2', systemQty: 360, unit: 'pcs' },
  { code: 'CN-USB-C', name: 'USB-C 連接器', location: 'B-02-1', systemQty: 800, unit: 'pcs' },
  { code: 'PCB-MAIN-V3', name: '主板 PCB V3', location: 'C-01-1', systemQty: 250, unit: 'pcs' },
]
const sampleScans = ['BOX-778', 'IC-MCU-32', 'CN-USB-C', 'X-NOT-LISTED']
const scanModes = [
  { label: '跳到該項', value: 'locate' },
  { label: '每掃 +1', value: 'increment' },
]

const count = ref(null)
const counts = ref({ 'R-0402-10K': 5000, 'R-0603-4K7': 3920, 'C-0603-1U': 3030 })
const blind = ref(false)
const scanMode = ref('locate')
const useTolerance = ref(true)
const done = ref(null)
</script>
