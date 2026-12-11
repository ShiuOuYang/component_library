<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-kr-demo>
    <p class="text-xs text-content-secondary">
      兩個畫面共用同一份需求：左邊是線邊（掃空箱的看板卡叫料），右邊是物料員（送到後掃卡結案）。示範的補料時限為 2 分鐘。
    </p>
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div class="space-y-2">
        <div class="flex flex-wrap gap-2">
          <ChptButton v-for="c in cards" :key="c.id" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-kr-line="c.id" @click="line?.scan(c.id)">{{ c.id }}</ChptButton>
        </div>
        <ChptKanbanReplenish ref="line" v-model="requests" :cards="cards" :lead-time="2 * 60_000" title="SMT 二線 線邊" operator="L-Wang" :listen="false" :manual="false" />
      </div>
      <div class="space-y-2">
        <div class="flex flex-wrap gap-2">
          <ChptButton v-for="c in cards" :key="c.id" size="sm" is-outline color="secondary" icon="local_shipping" :data-demo-kr-wh="c.id" @click="wh?.scan(c.id)">{{ c.id }}</ChptButton>
        </div>
        <ChptKanbanReplenish ref="wh" v-model="requests" :cards="cards" mode="deliver" :lead-time="2 * 60_000" title="物料員" operator="W-Lin" :listen="false" :manual="false" />
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：線邊叫料與物料員送料 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptKanbanReplenish } from '@/components/library'

const cards = [
  { id: 'KB-0101', part: 'SCR-M3x6', name: '螺絲 M3×6', qty: 500, location: 'A-01' },
  { id: 'KB-0102', part: 'CAP-0603-10U', name: '電容 10µF 0603', qty: 4000, location: 'A-02' },
  { id: 'KB-0205', part: 'BOX-S', name: '小紙箱', qty: 50, location: 'B-05' },
]
const requests = ref([
  { id: 'r1', cardId: 'KB-0205', at: Date.now() - 3 * 60_000, status: 'open', by: 'L-Wang' },
  { id: 'r0', cardId: 'KB-0101', at: Date.now() - 50 * 60_000, status: 'delivered', deliveredAt: Date.now() - 38 * 60_000 },
])
const line = useTemplateRef('line')
const wh = useTemplateRef('wh')
</script>
