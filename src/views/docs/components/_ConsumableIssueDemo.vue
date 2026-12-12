<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ci-demo>
    <p class="text-xs text-content-secondary">
      選擇領用人模擬刷卡，再點耗材卡片領用。手套每人每天 2 雙；刀片要以舊換新，點了之後要再按「已繳回舊品」。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">領用人</span>
      <ChptSegmented v-model="person" :options="people" size="sm" aria-label="領用人" />
    </div>
    <ChptConsumableIssue v-model="records" :items="items" :person="person" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：耗材依人員配額領用 */
import { ref } from 'vue'
import { ChptConsumableIssue, ChptSegmented } from '@/components/library'

const people = [
  { label: '未刷卡', value: '' },
  { label: '王小明', value: '王小明' },
  { label: '林美華', value: '林美華' },
]
const items = [
  { code: 'GLV-NIT-M', name: '無塵手套 M', unit: '雙', quota: 2 },
  { code: 'BLD-SK2', name: '美工刀片', unit: '片', quota: 1, exchange: true },
  { code: 'TIP-T12', name: '烙鐵頭 T12', unit: '支', quota: 1, exchange: true },
  { code: 'WIPE-9', name: '無塵擦拭布', unit: '包' },
]
const person = ref('王小明')
const records = ref([])
</script>
