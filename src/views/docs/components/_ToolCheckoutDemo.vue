<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-tc-demo>
    <p class="text-xs text-content-secondary">
      先按人員卡，再按工具借出（也可以先按工具再按人員卡）；按借出中的工具就會進入歸還。示範每人最多同時借 3 件，量具的借用期限為 2 小時。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">人員卡</span>
      <ChptButton v-for="p in people" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-tc-badge="p.id" @click="tc?.scan(p.id)">{{ p.name }}</ChptButton>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">工具</span>
      <ChptButton v-for="tool in tools" :key="tool.id" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-tc-tool="tool.id" @click="tc?.scan(tool.id)">{{ tool.id }}</ChptButton>
    </div>
    <ChptToolCheckout ref="tc" v-model="loans" :tools="tools" :lookup="lookup" :max-per-person="3" title="二廠 工具室" operator="CRIB-01" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：工具室借還 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptToolCheckout } from '@/components/library'

const H = 3600_000
const people = [
  { id: 'E10231', name: '王小明' },
  { id: 'E10488', name: '林雅婷' },
]
const tools = [
  { id: 'TW-0501', name: '扭力扳手 5 N·m', category: '扭力' },
  { id: 'TW-1202', name: '扭力扳手 12 N·m', category: '扭力' },
  { id: 'CAL-0007', name: '游標卡尺 150mm', category: '量具', loanMs: 2 * H },
  { id: 'MM-0003', name: '三用電表', category: '量具', loanMs: 2 * H },
  { id: 'HG-0010', name: '熱風槍' },
]
const lookup = (code) => people.find((p) => p.id === code) ?? null
const loans = ref([
  { id: 'l1', toolId: 'HG-0010', borrower: 'E10488', borrowerName: '林雅婷', at: Date.now() - 9 * H, dueAt: Date.now() - H },
  { id: 'l2', toolId: 'TW-1202', borrower: 'E10231', borrowerName: '王小明', at: Date.now() - H, dueAt: Date.now() + 7 * H },
])
const tc = useTemplateRef('tc')
</script>
