<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-3" data-stopwatch-demo>
    <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-content-secondary">
      <label class="flex items-center gap-2">
        標準時間（秒）
        <input v-model.number="targetSec" type="number" min="0" step="0.5" class="h-control-sm w-20 rounded-md border border-stroke-default bg-surface-primary px-2 text-content-primary" />
      </label>
      <label class="flex items-center gap-2">
        量測次數
        <input v-model.number="count" type="number" min="1" max="50" class="h-control-sm w-20 rounded-md border border-stroke-default bg-surface-primary px-2 text-content-primary" />
      </label>
    </div>
    <div class="rounded-md bg-surface-primary p-4">
      <ChptStopwatch
        v-model:laps="laps"
        :target="targetSec > 0 ? targetSec * 1000 : undefined"
        :max-laps="count > 0 ? count : undefined"
        label="作業週期量測"
        @complete="onComplete"
      />
    </div>
    <p class="text-sm text-content-secondary" data-stopwatch-demo-status>{{ status }}</p>
  </div>
</template>

<script setup>
/* 文件示範：量 5 次週期，超過標準時間的標紅 */
import { ref } from 'vue'
import { ChptStopwatch, formatStopwatch, lapStats } from '@/components/library'

const targetSec = ref(4)
const count = ref(5)
const laps = ref([3820, 4150, 3690])
const status = ref('已帶入 3 筆先前的紀錄（v-model:laps），按「開始」接著量；按「分段」後用空白鍵連按。')

function onComplete(all) {
  const s = lapStats(all, targetSec.value * 1000)
  status.value = `量完 ${s.count} 次：平均 ${formatStopwatch(s.mean, 2)}、標準差 ${formatStopwatch(s.stdDev, 2)}，超過標準 ${s.overTarget} 次。`
}
</script>
