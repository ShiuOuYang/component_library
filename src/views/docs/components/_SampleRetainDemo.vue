<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-sr-demo>
    <p class="text-xs text-content-secondary">
      示範日期固定為 2026-12-11、保存 2 年。登記：先點批號、再點儲位；查詢或待銷毀模式下點批號即可。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">批號</span>
      <ChptButton v-for="l in lots" :key="l" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-sr-lot="l" @click="sr?.scan(l)">{{ l }}</ChptButton>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">儲位</span>
      <ChptButton v-for="l in [...locations, 'X-99']" :key="l" size="sm" is-outline color="secondary" icon="shelves" :data-demo-sr-loc="l" @click="sr?.scan(l)">{{ l }}</ChptButton>
    </div>
    <ChptSampleRetain
      ref="sr"
      v-model="samples"
      today="2026-12-11"
      :retain-days="730"
      :locations="locations"
      operator="品保 王小明"
      :listen="false"
    />
  </div>
</template>

<script setup>
/* 文件示範：留樣登記、查詢、到期銷毀 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptSampleRetain } from '@/components/library'

const locations = ['RS-A1', 'RS-A2', 'RS-B1']
const lots = ['LT-2612A', 'LT-2410C', 'LT-2501D', 'LT-2412B']
const samples = ref([
  { id: 's1', lot: 'LT-2410C', location: 'RS-A1', retainedAt: '2024-10-02', until: '2026-10-02', by: '品保 林' },
  { id: 's2', lot: 'LT-2411A', location: 'RS-A1', retainedAt: '2024-11-15', until: '2026-11-15', by: '品保 林' },
  { id: 's3', lot: 'LT-2412B', location: 'RS-A2', retainedAt: '2024-12-20', until: '2026-12-20', by: '品保 林' },
  { id: 's4', lot: 'LT-2501D', location: 'RS-B1', retainedAt: '2025-01-08', until: '2027-01-08', by: '品保 陳' },
])
const sr = useTemplateRef('sr')
</script>
