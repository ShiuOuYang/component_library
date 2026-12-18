<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-cs-demo>
    <p class="text-xs text-content-secondary">點化學品模擬掃描，系統會列出可以放的櫃子。試著把鹽酸放進已有氫氧化鈉的櫃子，或把雙氧水放進易燃品櫃，就會被擋下並說明原因。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="c in catalog" :key="c.id" size="sm" is-outline color="secondary" icon="science" :data-demo-cs="c.id" @click="cs?.scan(c.id)">{{ c.name }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-cs-reset @click="stock = seed()">重來</ChptButton>
    </div>
    <ChptChemStorage ref="cs" v-model="stock" :catalog="catalog" :cabinets="cabinets" operator="EHS 吳" title="化學品倉 2F" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：化學品相容存放 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptChemStorage } from '@/components/library'

const catalog = [
  { id: 'IPA-4L', name: '異丙醇', classes: ['flammable'], volume: 4 },
  { id: 'ACE-4L', name: '丙酮', classes: ['flammable'], volume: 4 },
  { id: 'H2O2-1L', name: '過氧化氫 30%', classes: ['oxidizer'], volume: 1 },
  { id: 'HCL-2.5L', name: '鹽酸 37%', classes: ['acid', 'toxic'], volume: 2.5 },
  { id: 'NAOH-2L', name: '氫氧化鈉 45%', classes: ['base'], volume: 2 },
]
const cabinets = [
  { id: 'FL-01', name: '易燃品櫃', allow: ['flammable'], capacity: 40 },
  { id: 'AC-01', name: '酸櫃', capacity: 20 },
  { id: 'BS-01', name: '鹼櫃', capacity: 20 },
  { id: 'OX-01', name: '氧化劑櫃', allow: ['oxidizer'], capacity: 10 },
]
function seed() {
  const at = Date.now() - 86_400_000
  return [
    { id: 'CS-DEMO-001', chemical: 'IPA-4L', cabinet: 'FL-01', qty: 6, at },
    { id: 'CS-DEMO-002', chemical: 'NAOH-2L', cabinet: 'BS-01', qty: 3, at },
    { id: 'CS-DEMO-003', chemical: 'HCL-2.5L', cabinet: 'AC-01', qty: 2, at },
  ]
}
const stock = ref(seed())
const cs = useTemplateRef('cs')
</script>
