<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-mr-demo>
    <p class="text-xs text-content-secondary">
      按料捲標籤（格式「料捲|料號|批號|發料數量」），輸入剩餘數量並選原因。選「不良」會退到隔離區且要填備註；RL-24990 今天已退過料。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">料捲標籤</span>
      <ChptButton v-for="c in labels" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-mr-label="c.split('|')[0]" @click="mr?.scan(c)">{{ c.split('|')[0] }}</ChptButton>
    </div>
    <ChptMaterialReturn ref="mr" v-model="records" title="SMT 二線 退料" operator="OP-Tsai" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：工單結案退料 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptMaterialReturn } from '@/components/library'

const labels = ['RL-25001|CAP-0603-10U|L2412A|4000', 'RL-25002|RES-0402-1K|L2412B|10000', 'RL-25003|IC-MCU-32|L2411C|250', 'RL-24990|LED-0603-R|L2411D|3000']
const records = ref([
  { id: 'r0', item: 'RL-24990', part: 'LED-0603-R', lot: 'L2411D', issuedQty: 3000, returnQty: 820, usedQty: 2180, reason: 'closed', destination: 'stock', at: Date.now() - 40 * 60_000, by: 'OP-Tsai' },
])
const mr = useTemplateRef('mr')
</script>
