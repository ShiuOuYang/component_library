<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-waste-demo>
    <p class="text-xs text-content-secondary">點分類開始登錄，可以按「帶入秤重」用秤的讀值。廢溶劑是有害廢棄物，要填聯單編號（可以按「掃描聯單」模擬）。紙類每月上限 50 kg，示範已先登錄 42 kg。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="qr_code_2" data-demo-waste-manifest @click="wl?.scan(`MF-2612-${String(++n).padStart(4, '0')}`)">掃描聯單</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="scale" data-demo-waste-weigh @click="reading = Math.round((2 + Math.random() * 10) * 10) / 10">重新秤重（{{ reading }} kg）</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-waste-reset @click="reset">重來</ChptButton>
    </div>
    <ChptWasteLog ref="wl" v-model="entries" v-model:source="source" :categories="categories" :reading="reading" :sources="['組裝線', '塗裝線', '倉庫', '實驗室']" operator="E1024" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：廢棄物登錄 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptWasteLog } from '@/components/library'

const categories = [
  { code: 'PAPER', name: '紙類', limit: 50 },
  { code: 'PLASTIC', name: '塑膠', limit: 80 },
  { code: 'METAL', name: '廢金屬' },
  { code: 'SOLVENT', name: '廢溶劑', hazardous: true, limit: 20 },
  { code: 'PCB', name: '廢電路板', hazardous: true },
]
// 示範資料放在本月內（月初時不要跑到上個月）
const monthStart = () => new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
const seed = () => [{ id: 'seed-1', category: 'PAPER', weight: 42, source: '倉庫', at: Math.max(monthStart(), Date.now() - 3 * 86_400_000) }]
const entries = ref(seed())
const source = ref('組裝線')
const reading = ref(8.6)
const n = ref(0)
const wl = useTemplateRef('wl')
function reset() {
  entries.value = seed()
  n.value = 0
}
</script>
