<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-heat-demo>
    <p class="text-xs text-content-secondary">選區域與工作負荷，輸入三個溫度就會算出 WBGT 與每小時作息；下方表格標出目前落在哪一列。也可以點按鈕帶入幾組典型讀值。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in presets" :key="p.label" size="sm" is-outline color="secondary" icon="device_thermostat" :data-demo-heat="p.label" @click="hs?.record(p.values)">{{ p.label }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-heat-reset @click="readings = []">重來</ChptButton>
    </div>
    <ChptHeatStress ref="hs" v-model="readings" :areas="['鍋爐房', '鑄造區', '屋頂冷卻塔', '倉庫']" operator="安衛 陳" title="夏季熱危害巡查" />
  </div>
</template>

<script setup>
/* 文件示範：熱危害作息 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptHeatStress } from '@/components/library'

const presets = [
  { label: '倉庫 · 輕', values: { area: '倉庫', workload: 'light', sun: false, dry: 31, wet: 25.5, globe: 32 } },
  { label: '鍋爐房 · 中', values: { area: '鍋爐房', workload: 'moderate', sun: false, dry: 36, wet: 27, globe: 40 } },
  { label: '屋頂 · 重（日曬）', values: { area: '屋頂冷卻塔', workload: 'heavy', sun: true, dry: 35, wet: 29, globe: 52 } },
]
const readings = ref([])
const hs = useTemplateRef('hs')
</script>
