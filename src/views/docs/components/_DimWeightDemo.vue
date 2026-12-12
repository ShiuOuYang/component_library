<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-dim-demo>
    <p class="text-xs text-content-secondary">點箱號模擬掃描，再「帶入量測」「帶入秤重」或自己輸入。輕泡貨（材積重大於實重）以材積計費；長邊超過 150 cm 或超過 30 kg 會標示超規。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="b in boxes" :key="b.id" size="sm" is-outline color="secondary" icon="qr_code_scanner" :data-demo-dim="b.id" @click="pick(b)">{{ b.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-dim-reset @click="packages = []">重來</ChptButton>
    </div>
    <ChptDimWeight ref="dw" v-model="packages" v-model:carrier="carrier" :carriers="carriers" :reading="reading" :measured="measured" operator="S02" title="出貨量測站" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：材積重量測（假的量測器與磅秤讀數跟著箱子變） */
import { ref, shallowRef, useTemplateRef } from 'vue'
import { ChptButton, ChptDimWeight } from '@/components/library'

const carriers = [
  { id: 'express', name: '宅配快遞', divisor: 5000, roundTo: 0.5, maxLength: 150, maxGirth: 300, maxWeight: 30 },
  { id: 'air', name: '國際空運', divisor: 6000, roundTo: 0.5, maxLength: 270, maxWeight: 68 },
  { id: 'truck', name: '零擔貨運', divisor: 3000, roundTo: 1 },
]
const boxes = [
  { id: 'CTN-24120801', size: { length: 60, width: 40, height: 30 }, weight: 8.2 },
  { id: 'CTN-24120802', size: { length: 35, width: 25, height: 20 }, weight: 6.8 },
  { id: 'CTN-24120803', size: { length: 165, width: 45, height: 40 }, weight: 33.5 },
]
const carrier = ref('express')
const packages = ref([])
const reading = ref(null)
const measured = shallowRef(null)
const dw = useTemplateRef('dw')
function pick(b) {
  measured.value = b.size
  reading.value = b.weight
  dw.value?.scan(b.id)
}
</script>
