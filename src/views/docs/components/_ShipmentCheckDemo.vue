<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-sc-demo>
    <p class="text-xs text-content-secondary">
      按箱標籤點交（格式「箱號|料號|數量」）。試試掃同一箱兩次、不在單上的料號，或會超過出貨數量的箱；掃錯可以在下方移除。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">箱標籤</span>
      <ChptButton v-for="c in labels" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-sc-label="c.split('|')[0]" @click="sc?.scan(c)">{{ c.split('|')[0] }}<span class="ml-1 text-xs text-content-tertiary">{{ c.split('|').slice(1).join(' × ') }}</span></ChptButton>
    </div>
    <ChptShipmentCheck ref="sc" v-model="scans" :lines="lines" title="出貨單 DN-241211-07" operator="WH-Lee" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：依出貨單掃箱點交 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptShipmentCheck } from '@/components/library'

const lines = [
  { part: 'MB-2412-A', name: '主板 A', qty: 200, unit: 'pcs' },
  { part: 'PSU-65W', name: '電源模組', qty: 120, unit: 'pcs' },
  { part: 'CBL-USB-C', name: 'USB-C 線材', qty: 300, unit: 'pcs' },
]
const labels = ['CT-0001|MB-2412-A|100', 'CT-0002|MB-2412-A|100', 'CT-0003|PSU-65W|60', 'CT-0004|PSU-65W|60', 'CT-0005|CBL-USB-C|300', 'CT-0006|PSU-65W|60', 'CT-0099|FAN-40MM|50']
const scans = ref([])
const sc = useTemplateRef('sc')
</script>
