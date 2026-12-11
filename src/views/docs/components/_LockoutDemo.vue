<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-lo-demo>
    <p class="text-xs text-content-secondary">
      切換作業人員模擬不同人刷卡。每個人都要在每個能源點上鎖，全部上鎖後確認零能量才能作業；解鎖時只能解自己的鎖。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">刷卡</span>
      <ChptSegmented v-model="person" :options="people" size="sm" data-demo-lo-person />
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-lo-reset @click="entries = []">重設</ChptButton>
    </div>
    <ChptLockout v-model="entries" :points="points" :person="person" title="沖床 PR-03" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：沖床維修前上鎖掛牌，兩位作業人員各自上鎖 */
import { ref } from 'vue'
import { ChptButton, ChptLockout, ChptSegmented } from '@/components/library'

const points = [
  { id: 'MCB', name: '主電源 MCB-3', type: 'electrical', hint: '關斷並上鎖' },
  { id: 'AIR', name: '氣源閥 AV-12', type: 'pneumatic', hint: '關閉並洩壓' },
  { id: 'RAM', name: '滑塊', type: 'mechanical', hint: '放下並插入安全塊' },
]
const people = [
  { label: '王維修', value: '王維修' },
  { label: '李技術員', value: '李技術員' },
]
const person = ref('王維修')
const entries = ref([])
</script>
