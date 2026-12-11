<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-dock-demo>
    <p class="text-xs text-content-secondary">示範已有三台車在排隊。月台空著時按「叫下一台」；車到了按「到位」，裝卸完按「完成離開」。也可以點車牌模擬在門口掃描：沒報到的車就報到，叫號的車就到位，作業中的車就離開。A1 只收貨，A3 暫停使用。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in plates" :key="p" size="sm" is-outline color="secondary" icon="qr_code_2" :data-demo-dock="p" @click="dq?.scan(p)">{{ p }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-dock-reset @click="visits = seed()">重來</ChptButton>
    </div>
    <ChptDockQueue ref="dq" v-model="visits" :docks="docks" :long-wait="30" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：月台排隊 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptDockQueue } from '@/components/library'

const docks = [
  { id: 'A1', name: 'A1', kinds: ['inbound'] },
  { id: 'A2', name: 'A2' },
  { id: 'B1', name: 'B1', kinds: ['outbound'] },
  { id: 'A3', name: 'A3', closed: true },
]
const plates = ['KEA-2231', 'RCD-0915', 'BTF-6620']
const seed = () => {
  const now = Date.now()
  return [
    { id: 's1', plate: 'KLA-7731', kind: 'outbound', ref: 'SO-88120', carrier: '全通物流', status: 'waiting', arrivedAt: now - 42 * 60_000 },
    { id: 's2', plate: 'TPE-5502', kind: 'inbound', ref: 'ASN-20261211-07', carrier: '大成電子', status: 'waiting', arrivedAt: now - 18 * 60_000 },
    { id: 's3', plate: 'HSZ-1180', kind: 'inbound', ref: 'ASN-20261211-09', status: 'waiting', arrivedAt: now - 6 * 60_000 },
    { id: 's4', plate: 'NTC-3307', kind: 'outbound', ref: 'SO-88117', status: 'docked', dock: 'B1', arrivedAt: now - 70 * 60_000, calledAt: now - 52 * 60_000, dockedAt: now - 48 * 60_000 },
  ]
}
const visits = ref(seed())
const dq = useTemplateRef('dq')
</script>
