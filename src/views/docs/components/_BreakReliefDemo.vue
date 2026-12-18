<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-br-demo>
    <p class="text-xs text-content-secondary">按「去休息」選頂班員，或點人員模擬刷證直接切換休息與回崗。休息時間示範設為 1 分鐘，逾時會標紅；測試站只有頂班二會做。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in operators" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-br="p.id" @click="br?.scan(p.id)">{{ p.name }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-br-reset @click="log = []">重來</ChptButton>
    </div>
    <ChptBreakRelief ref="br" v-model="log" :stations="stations" :people="people" :break-minutes="1" operator="組長 林" title="A 線早班" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：輪休頂班 */
import { ref, useTemplateRef } from 'vue'
import { ChptBreakRelief, ChptButton } from '@/components/library'

const stations = [
  { id: 'A1', name: '組裝 1' },
  { id: 'A2', name: '組裝 2' },
  { id: 'A3', name: '鎖螺絲' },
  { id: 'T1', name: '功能測試' },
  { id: 'P1', name: '包裝' },
]
const people = [
  { id: 'E101', name: '王小美', station: 'A1' },
  { id: 'E102', name: '陳大明', station: 'A2' },
  { id: 'E103', name: '林品妤', station: 'A3' },
  { id: 'E104', name: '張志強', station: 'T1' },
  { id: 'E105', name: '黃佩君', station: 'P1' },
  { id: 'R201', name: '頂班一', canCover: ['A1', 'A2', 'A3', 'P1'] },
  { id: 'R202', name: '頂班二', canCover: ['A3', 'T1', 'P1'] },
]
const operators = people.filter((p) => p.station)
const log = ref([])
const br = useTemplateRef('br')
</script>
