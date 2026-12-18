<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-nd-demo>
    <p class="text-xs text-content-secondary">輸入人員，逐段加入作業的音壓級與分鐘就會累計劑量與 TWA。也可以點按鈕帶入典型的一班，或在下方查某個音壓級還能停留多久。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="precision_manufacturing" data-demo-nd-press @click="fill(press)">沖壓線一班</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="inventory_2" data-demo-nd-pack @click="fill(pack)">包裝線一班</ChptButton>
    </div>
    <ChptNoiseDose ref="nd" v-model="records" v-model:worker="worker" operator="工衛 黃" title="個人噪音暴露評估" />
  </div>
</template>

<script setup>
/* 文件示範：噪音暴露劑量 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptNoiseDose } from '@/components/library'

const press = [
  { label: '沖床操作', level: 96, minutes: 240 },
  { label: '換模', level: 92, minutes: 90 },
  { label: '休息室', level: 68, minutes: 60 },
  { label: '巡檢', level: 88, minutes: 90 },
]
const pack = [
  { label: '封箱機旁', level: 86, minutes: 300 },
  { label: '堆棧板', level: 82, minutes: 120 },
  { label: '休息室', level: 65, minutes: 60 },
]
const records = ref([])
const worker = ref('P0153 劉小安')
const nd = useTemplateRef('nd')
function fill(list) {
  nd.value?.clear()
  for (const s of list) nd.value?.addSegment(s)
}
</script>
