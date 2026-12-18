<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-gw-demo>
    <p class="text-xs text-content-secondary">點人員模擬刷證，再依序點著裝步驟。跳步驟會被擋下；洗手與風淋要先點一下開始計時，滿時間再點完成。「新人」還沒受過訓練。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in people" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-gw="p.id" @click="gw?.scan(p.id)">{{ p.name }}</ChptButton>
    </div>
    <ChptGowningCheck ref="gw" v-model="records" :people="people" operator="無塵室管制" title="Class 1000 更衣室" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：無塵室著裝 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptGowningCheck } from '@/components/library'

const people = [
  { id: 'E1001', name: '王小美' },
  { id: 'E1002', name: '陳大明' },
  { id: 'N3001', name: '新人', trained: false },
]
const now = Date.now()
const records = ref([
  { id: 'GW-DEMO-001', person: 'E1002', startedAt: now - 30 * 60_000 - 168_000, at: now - 30 * 60_000, seconds: 168, steps: [] },
])
const gw = useTemplateRef('gw')
</script>
