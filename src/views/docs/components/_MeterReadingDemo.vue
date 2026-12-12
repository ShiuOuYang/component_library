<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-meter-demo>
    <p class="text-xs text-content-secondary">點錶號模擬掃描錶頭標籤，再輸入讀數。總電錶倍率 40，用量超過 8000 kWh 要寫原因；自來水錶到 99999 會歸零重來（試試輸入 12）。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="m in meters" :key="m.id" size="sm" is-outline color="secondary" icon="qr_code_scanner" :data-demo-meter="m.id" @click="mr?.scan(m.id)">{{ m.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-meter-reset @click="readings = []">重來</ChptButton>
    </div>
    <ChptMeterReading ref="mr" v-model="readings" :meters="meters" operator="U12" title="每月抄表 · 一廠" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：抄表 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptMeterReading } from '@/components/library'

const lastMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).getTime()
const meters = [
  { id: 'E-01', name: '一廠總電錶', unit: 'kWh', location: '高壓配電室', last: 18_240, lastAt: lastMonth, multiplier: 40, maxUsage: 8000 },
  { id: 'W-01', name: '自來水總錶', unit: 'm³', location: '廠區入口', last: 99_968, lastAt: lastMonth, rollover: 99_999, maxUsage: 200 },
  { id: 'A-03', name: '空壓機 3 號', unit: 'm³', location: '空壓機房', last: 532_100, lastAt: lastMonth, maxUsage: 60_000 },
  { id: 'G-01', name: '天然氣', unit: 'm³', location: '鍋爐房' },
]
const readings = ref([])
const mr = useTemplateRef('mr')
</script>
