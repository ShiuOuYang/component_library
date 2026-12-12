<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-nm-demo>
    <p class="text-xs text-content-secondary">填地點、類別、嚴重度與經過後送出，嚴重度決定改善期限（輕微 14 天、中等 7 天、嚴重 3 天）。清單裡先「填寫改善」再「結案」；NM-DEMO-01 已經逾期。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptSwitch v-model="canClose" size="sm" label="我是主管（可以結案）" data-demo-nm-can-close />
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-nm-reset @click="reports = seed()">重來</ChptButton>
    </div>
    <ChptNearMiss v-model="reports" :locations="locations" :categories="categories" reporter="王小明" :can-close="canClose" title="一廠虛驚事件" />
  </div>
</template>

<script setup>
/* 文件示範：虛驚事件回報 */
import { ref } from 'vue'
import { ChptButton, ChptNearMiss, ChptSwitch, nearMissDueAt } from '@/components/library'

const locations = ['成品倉', '原料倉', '產線 A', '產線 B', '卸貨月台', '樓梯間']
const categories = [
  { id: 'slip', label: '滑倒絆倒' },
  { id: 'vehicle', label: '車輛碰撞' },
  { id: 'falling', label: '物體掉落' },
  { id: 'pinch', label: '夾捲' },
  { id: 'electric', label: '感電' },
  { id: 'chemical', label: '化學品' },
]
const DAY = 86_400_000
function seed() {
  const now = Date.now()
  const a = now - 9 * DAY
  const b = now - 2 * DAY
  return [
    { id: 'NM-DEMO-01', at: a, location: '樓梯間', category: 'slip', severity: 'medium', description: '樓梯扶手鬆脫，下樓時抓扶手差點跌倒', immediate: '貼警示貼紙', reporter: '陳志偉', status: 'open', dueAt: nearMissDueAt(a, 'medium') },
    { id: 'NM-DEMO-02', at: b, location: '卸貨月台', category: 'vehicle', severity: 'high', description: '堆高機倒車時警示音沒響，差點撞到理貨員', anonymous: true, status: 'actioned', dueAt: nearMissDueAt(b, 'high'), action: '倒車警示改為強制鳴響，並加裝後視鏡', actionAt: now - DAY },
  ]
}
const reports = ref(seed())
const canClose = ref(true)
</script>
