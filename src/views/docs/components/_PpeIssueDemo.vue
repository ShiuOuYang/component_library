<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-pp-demo>
    <p class="text-xs text-content-secondary">點人員模擬刷員工證。王小美的耳塞已到期、手套快到期；陳大明是新人什麼都還沒領。還在有效期內的項目要改選「損壞」或「遺失」才能補發。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in people" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-pp="p.id" @click="pp?.scan(p.id)">{{ p.name }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-pp-reset @click="reset()">重來</ChptButton>
    </div>
    <ChptPpeIssue ref="pp" v-model="records" :items="items" :roles="roles" :people="people" operator="EHS 吳" title="安衛室發放窗口" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：防護具發放 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptPpeIssue } from '@/components/library'

const items = [
  { id: 'HELMET', name: '安全帽', lifeDays: 730 },
  { id: 'GLASSES', name: '護目鏡', lifeDays: 180 },
  { id: 'GLOVE', name: '防切手套', lifeDays: 30, sizes: ['S', 'M', 'L', 'XL'] },
  { id: 'PLUG', name: '耳塞', lifeDays: 7 },
  { id: 'SHOE', name: '安全鞋', lifeDays: 365, sizes: ['24', '25', '26', '27', '28'] },
]
const roles = [
  { id: 'PRESS', name: '沖壓操作員', items: ['HELMET', 'GLASSES', 'GLOVE', 'PLUG', 'SHOE'] },
  { id: 'QC', name: '品檢員', items: ['GLASSES', 'SHOE'] },
]
const people = [
  { id: 'E1001', name: '王小美', role: 'PRESS', sizes: { GLOVE: 'M', SHOE: '24' } },
  { id: 'E1002', name: '陳大明', role: 'PRESS' },
  { id: 'E2001', name: '林品妤', role: 'QC', sizes: { SHOE: '23' } },
]
const DAY = 86_400_000
function seed() {
  const now = Date.now()
  const r = (id, item, days, size) => ({ id, at: now - days * DAY, person: 'E1001', item, reason: 'new', ...(size ? { size } : {}) })
  return [
    r('PPE-DEMO-001', 'HELMET', 200),
    r('PPE-DEMO-002', 'GLASSES', 60),
    r('PPE-DEMO-003', 'GLOVE', 26, 'M'),
    r('PPE-DEMO-004', 'PLUG', 9),
    r('PPE-DEMO-005', 'SHOE', 90, '24'),
  ]
}
const records = ref(seed())
const pp = useTemplateRef('pp')
function reset() {
  records.value = seed()
  pp.value?.cancel()
}
</script>
