<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-fc-demo>
    <p class="text-xs text-content-secondary">選堆高機，輸入貨物重量、貨物深度（自動取一半當荷重中心）與揚升高度。FD25 揚升超過 3 m 會減額、超過 4.5 m 不可揚升；裝了夾具荷重中心會往前推。</p>
    <ChptForkliftCapacity v-model="records" :trucks="trucks" operator="駕駛 D07" title="倉庫堆高機負載換算" />
  </div>
</template>

<script setup>
/* 文件示範：堆高機負載換算 */
import { ref } from 'vue'
import { ChptForkliftCapacity } from '@/components/library'

const trucks = [
  {
    id: 'FD25-01',
    name: 'FD25 柴油堆高機',
    ratedLoad: 2500,
    ratedCenter: 500,
    axleToFace: 420,
    derate: [
      { height: 3000, load: 2500 },
      { height: 4000, load: 2300 },
      { height: 4500, load: 2000 },
    ],
    attachments: [
      { id: 'ss', name: '側移器', weight: 160, centerShift: 80 },
      { id: 'clamp', name: '紙捲夾具', weight: 650, centerShift: 220 },
    ],
  },
  { id: 'FB15-03', name: 'FB15 電動堆高機', ratedLoad: 1500, ratedCenter: 500, derate: [{ height: 3300, load: 1500 }] },
]
const records = ref([
  { id: 'FL-DEMO-001', at: Date.now() - 2 * 3_600_000, truck: 'FD25-01', truckName: 'FD25 柴油堆高機', weight: 1650, center: 600, height: 2400, capacity: 2254, utilization: 0.732 },
])
</script>
