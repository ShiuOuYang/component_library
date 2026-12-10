<template>
  <div class="space-y-6 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-reason-picker-demo>
    <div class="space-y-3">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 class="text-sm font-semibold text-content-primary">停機原因（單選、數字鍵 1 ~ 9）</h3>
        <ChptSegmented v-model="size" size="sm" :options="sizeOptions" aria-label="按鈕大小" />
      </div>
      <ChptReasonPicker
        v-model="downtime"
        :reasons="downtimeReasons"
        storage-key="demo-downtime-reasons"
        hotkeys
        :size="size"
        label="停機原因"
        @select="(r) => log(`select ${r.code} ${r.label}`)"
      />
      <p class="font-mono text-xs text-content-secondary" data-demo-downtime>v-model = {{ JSON.stringify(downtime) }}</p>
    </div>
    <div class="space-y-3">
      <h3 class="text-sm font-semibold text-content-primary">不良原因（複選、不分類、不記常用）</h3>
      <ChptReasonPicker
        v-model="defects"
        :reasons="defectReasons"
        multiple
        :storage-key="false"
        :recent-max="0"
        :tile-width="150"
        label="不良原因"
      />
      <p class="font-mono text-xs text-content-secondary" data-demo-defects>v-model = {{ JSON.stringify(defects) }}</p>
    </div>
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary">
      <li v-for="(line, i) in events" :key="i">{{ line }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：停機原因（分類、搜尋、常用、數字鍵）與不良原因（複選） */
import { ref } from 'vue'
import { ChptReasonPicker, ChptSegmented } from '@/components/library'

const downtimeReasons = [
  { code: 'DT-01', label: '換模換線', category: '計畫停機', icon: 'swap_horiz', tone: 'info', keywords: ['setup', 'changeover'] },
  { code: 'DT-02', label: '計畫保養', category: '計畫停機', icon: 'build', tone: 'info', keywords: ['pm'] },
  { code: 'DT-03', label: '休息 / 用餐', category: '計畫停機', icon: 'restaurant', tone: 'neutral' },
  { code: 'DT-11', label: '設備故障', category: '設備', icon: 'warning', tone: 'danger', keywords: ['breakdown'] },
  { code: 'DT-12', label: '治具損壞', category: '設備', icon: 'handyman', tone: 'danger' },
  { code: 'DT-13', label: '模具異常', category: '設備', icon: 'precision_manufacturing', tone: 'danger' },
  { code: 'DT-21', label: '待料', category: '物料', icon: 'inventory_2', tone: 'warning', keywords: ['shortage', '缺料'] },
  { code: 'DT-22', label: '來料不良', category: '物料', icon: 'report', tone: 'warning' },
  { code: 'DT-23', label: '標籤 / 包材不足', category: '物料', icon: 'label', tone: 'warning' },
  { code: 'DT-31', label: '品質異常停線', category: '品質', icon: 'gpp_bad', tone: 'danger', keywords: ['qa'] },
  { code: 'DT-32', label: '首件確認', category: '品質', icon: 'fact_check', tone: 'info' },
  { code: 'DT-41', label: '人員不足', category: '人員', icon: 'group_off', tone: 'warning' },
  { code: 'DT-42', label: '教育訓練', category: '人員', icon: 'school', tone: 'neutral' },
  { code: 'DT-99', label: '其他（停用）', category: '人員', icon: 'more_horiz', disabled: true },
]
const defectReasons = [
  { code: 'D01', label: '刮傷', tone: 'warning' },
  { code: 'D02', label: '尺寸超差', tone: 'danger' },
  { code: 'D03', label: '毛邊', tone: 'warning' },
  { code: 'D04', label: '缺件', tone: 'danger' },
  { code: 'D05', label: '色差', tone: 'info' },
  { code: 'D06', label: '髒污', tone: 'info' },
]
const sizeOptions = [
  { label: '一般', value: 'md' },
  { label: '大按鈕', value: 'lg' },
]
const size = ref('md')
const downtime = ref(null)
const defects = ref([])
const events = ref([])

function log(line) {
  events.value = [line, ...events.value].slice(0, 4)
}
</script>
