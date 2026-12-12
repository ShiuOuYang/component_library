<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-cf-demo>
    <p class="text-xs text-content-secondary">點人員模擬刷證進出。先切到「監視人」刷阿明，再填氣體測定，才能讓其他人進入；新人沒有資格、裡面有人時監視人不能離開。把 O2 填 18 會觸發撤離警示。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in people" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-cf="p.id" @click="cf?.scan(p.id)">{{ p.name }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-cf-reset @click="log = []">重來</ChptButton>
    </div>
    <ChptConfinedSpace ref="cf" v-model="log" :space="space" :people="people" operator="工安 吳" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：局限空間進出管制 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptConfinedSpace } from '@/components/library'

const space = {
  id: 'T-101',
  name: '原料儲槽 T-101',
  maxEntrants: 2,
  gasMinutes: 60,
  gases: [
    { id: 'O2', label: 'O₂', unit: '%', min: 19.5, max: 23.5 },
    { id: 'LEL', label: 'LEL', unit: '%LEL', max: 10 },
    { id: 'CO', label: 'CO', unit: 'ppm', max: 35 },
    { id: 'H2S', label: 'H₂S', unit: 'ppm', max: 10 },
  ],
}
const people = [
  { id: 'A1001', name: '阿明', canAttend: true },
  { id: 'B2001', name: '小華' },
  { id: 'B2002', name: '大偉' },
  { id: 'B2003', name: '志強' },
  { id: 'N3001', name: '新人', canEnter: false },
]
const log = ref([])
const cf = useTemplateRef('cf')
</script>
