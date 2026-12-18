<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ev-demo>
    <p class="text-xs text-content-secondary">名單來自門禁系統的目前在場人員。按「開始疏散點名」後在集合點刷工號（例如 E103）或輸入姓名確認；同名時會列出候選。外出的人按「不在場」。</p>
    <ChptMusterRoll v-model="drills" :roster="roster" :points="['東側停車場', '南門廣場']" :target-minutes="5" operator="安衛 陳課長" title="二廠疏散點名" />
  </div>
</template>

<script setup>
/* 文件示範：緊急疏散點名 */
import { ref } from 'vue'
import { ChptMusterRoll } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const roster = [
  { id: 'E101', name: '王小明', area: 'SMT 線' },
  { id: 'E102', name: '王大同', area: 'SMT 線' },
  { id: 'E103', name: '李美玲', area: 'SMT 線' },
  { id: 'E104', name: '張志豪', area: '組裝區' },
  { id: 'E105', name: '陳怡君', area: '組裝區' },
  { id: 'E106', name: '林建宏', area: '倉庫' },
  { id: 'E107', name: '黃淑芬', area: '品保實驗室' },
  { id: 'V001', name: '訪客 吳先生', area: '會議室' },
]
const past = now - 30 * DAY
const drills = ref([
  {
    id: 'EV-D-01',
    startedAt: past,
    endedAt: past + 260_000,
    drill: true,
    reason: '年度疏散演練',
    roster,
    marks: Object.fromEntries(roster.map((p, i) => [p.id, { status: i === 7 ? 'away' : 'safe', at: past + 60_000 + i * 25_000 }])),
  },
])
</script>
