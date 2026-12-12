<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-5s-demo>
    <p class="text-xs text-content-secondary">選區域後逐項打 0–4 分，1 分以下要寫缺失說明。「SMT 線」上週有一筆 78.1% 的紀錄，打完會顯示進步或退步多少。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="auto_fix_high" data-demo-5s-fill @click="fill">隨機帶入分數</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-5s-reset @click="audits = seed()">重來</ChptButton>
    </div>
    <ChptFiveSAudit ref="fs" v-model="audits" v-model:area="area" :items="items" :areas="['SMT 線', '組裝線', '成品倉', '辦公室']" auditor="QA 林" title="每週 5S 稽核" />
  </div>
</template>

<script setup>
/* 文件示範：5S 稽核 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptFiveSAudit } from '@/components/library'

const items = [
  { id: 'unneeded', category: 'sort', label: '現場沒有不要物', hint: '不用的治具、紙箱已移出' },
  { id: 'redtag', category: 'sort', label: '紅牌區有標示並定期清理' },
  { id: 'location', category: 'setInOrder', label: '物品有定位線與名稱' },
  { id: 'tools', category: 'setInOrder', label: '工具用完歸位' },
  { id: 'floor', category: 'shine', label: '地面無油污、無碎屑' },
  { id: 'machine', category: 'shine', label: '設備外觀清潔' },
  { id: 'standard', category: 'standardize', label: '清掃基準與責任區有公告' },
  { id: 'rules', category: 'sustain', label: '人員依規定穿戴' },
]
const H = 86_400_000
function seed() {
  return [{ id: '5S-DEMO-01', area: 'SMT 線', at: Date.now() - 7 * H, auditor: 'QA 林', scores: {}, notes: { floor: '回焊爐下方錫渣' }, score: 25, max: 32, pct: 78.1, grade: 'C' }]
}
const audits = ref(seed())
const area = ref('SMT 線')
const fs = useTemplateRef('fs')
function fill() {
  for (const i of items) fs.value?.setScore(i.id, 2 + Math.floor(Math.random() * 3))
}
</script>
