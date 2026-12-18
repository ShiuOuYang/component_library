<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ext-demo>
    <p class="text-xs text-content-secondary">一廠的滅火器巡檢。倉庫的 CO2 月檢與水壓測試都逾期、鍋爐房快到期、餐廳那具已停用待更換。按「月檢」逐項確認，把任一項關閉看不合格停用的流程。</p>
    <ChptExtinguisherCheck v-model="units" v-model:records="records" operator="安衛 王" title="一廠滅火器" />
  </div>
</template>

<script setup>
/* 文件示範：滅火器檢查 */
import { ref } from 'vue'
import { ChptExtinguisherCheck } from '@/components/library'

const DAY = 86_400_000
const YEAR = 365 * DAY
const now = Date.now()
const units = ref([
  { id: 'FE-01', location: '一樓大廳', type: 'abc', size: '10P', madeAt: now - 3 * YEAR, lastMonthly: now - 10 * DAY, lastAnnual: now - 100 * DAY },
  { id: 'FE-02', location: '倉庫北門', type: 'co2', size: '10 lb', madeAt: now - 6 * YEAR, lastMonthly: now - 40 * DAY, lastAnnual: now - 200 * DAY },
  { id: 'FE-03', location: '鍋爐房', type: 'abc', size: '20P', madeAt: now - 2 * YEAR, lastMonthly: now - 27 * DAY, lastAnnual: now - 300 * DAY },
  { id: 'FE-04', location: '員工餐廳', type: 'water', size: '6 L', madeAt: now - YEAR, outOfService: true },
  { id: 'FE-05', location: 'SMT 線尾', type: 'co2', size: '5 lb', madeAt: now - 4 * YEAR, lastMonthly: now - 5 * DAY, lastAnnual: now - 362 * DAY },
])
const records = ref([])
</script>
