<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-cb-demo>
    <p class="text-xs text-content-secondary">
      綁定：按治具，再按序號放上去（治具容量 4）。切到解綁：按治具整個解綁，或按序號只解綁一件。
    </p>
    <ChptSegmented v-model="mode" :options="modes" size="sm" data-demo-cb-mode />
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">治具</span>
      <ChptButton v-for="c in carriers" :key="c.id" size="sm" is-outline color="secondary" icon="inventory_2" :data-demo-cb-carrier="c.id" @click="cb?.scan(c.id)">{{ c.id }}</ChptButton>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">序號</span>
      <ChptButton v-for="s in serials" :key="s" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-cb-serial="s" @click="cb?.scan(s)">{{ s }}</ChptButton>
    </div>
    <ChptCarrierBind ref="cb" v-model="bindings" :mode="mode" :carriers="carriers" title="回焊爐前 治具上板" operator="OP-Wu" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：治具綁定與解綁 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptCarrierBind, ChptSegmented } from '@/components/library'

const mode = ref('bind')
const modes = [
  { label: '綁定', value: 'bind' },
  { label: '解綁', value: 'unbind' },
]
const carriers = [
  { id: 'FX-0101', label: '治具 01', capacity: 4 },
  { id: 'FX-0102', label: '治具 02', capacity: 4 },
]
const serials = ['PCB-24120001', 'PCB-24120002', 'PCB-24120003', 'PCB-24120004', 'PCB-24120005']
const bindings = ref([{ id: 'b0', carrier: 'FX-0102', serial: 'PCB-24110998', at: Date.now() - 600_000, by: 'OP-Wu' }])
const cb = useTemplateRef('cb')
</script>
