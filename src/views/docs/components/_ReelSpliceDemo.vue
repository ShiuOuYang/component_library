<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-rs-demo>
    <p class="text-xs text-content-secondary">
      點選站位或直接按料捲標籤。標籤格式為「料捲|料號|批號|數量」；兩個站位都用 RES-0402-1K 時要先選站位。試試料號不符、已用過的料捲。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">料捲標籤</span>
      <ChptButton v-for="c in labels" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-rs-label="c" @click="rs?.scan(c)">{{ c.split('|')[0] }}<span class="ml-1 text-xs text-content-tertiary">{{ c.split('|')[1] }}</span></ChptButton>
    </div>
    <ChptReelSplice ref="rs" v-model="records" :points="points" title="SMT 二線 NXT 模組 3" operator="OP-Huang" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：SMT 站位接料 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptReelSplice } from '@/components/library'

const points = [
  { id: '3-01', part: 'CAP-0603-10U', reel: 'RL-24110' },
  { id: '3-02', part: 'RES-0402-1K', reel: 'RL-24187' },
  { id: '3-03', part: 'RES-0402-1K', reel: 'RL-24188' },
  { id: '3-04', part: 'LED-0603-R', reel: 'RL-23990' },
]
const labels = ['RL-25001|CAP-0603-10U|L2412A|4000', 'RL-25002|RES-0402-1K|L2412B|10000', 'RL-25003|LED-0603-R|L2411C|3000', 'RL-24110|CAP-0603-10U|L2410A|4000']
const records = ref([{ id: 's0', point: '3-04', fromReel: 'RL-23950', toReel: 'RL-23990', part: 'LED-0603-R', at: Date.now() - 2 * 3600_000, by: 'OP-Lee' }])
const rs = useTemplateRef('rs')
</script>
