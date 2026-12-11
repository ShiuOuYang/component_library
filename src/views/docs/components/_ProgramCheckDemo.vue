<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-pc-demo>
    <p class="text-xs text-content-secondary">
      點選機台，再按「機台畫面上的程式條碼」。回焊爐載的是舊版程式，試試看會被擋下；切換工單後要求改變，已確認的機台會變成「需重新確認」。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">工單</span>
      <ChptSegmented v-model="order" :options="orders" size="sm" data-demo-pc-order />
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">程式條碼</span>
      <ChptButton v-for="c in codes" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-pc-code="c" @click="pc?.scan(c)">{{ c }}</ChptButton>
    </div>
    <ChptProgramCheck ref="pc" v-model="records" :requirements="requirements" title="SMT 二線 開工確認" operator="OP-Kao" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：開工前確認各機台程式版本 */
import { computed, ref, useTemplateRef } from 'vue'
import { ChptButton, ChptProgramCheck, ChptSegmented } from '@/components/library'

const order = ref('A')
const orders = [
  { label: 'WO-1203 Rev C', value: 'A' },
  { label: 'WO-1204 Rev D', value: 'B' },
]
const requirements = computed(() => {
  const rev = order.value === 'A' ? 'C' : 'D'
  return [
    { machine: 'PRN-01', label: '印刷機', program: 'MB-2412-PRN', rev },
    { machine: 'SPI-01', label: 'SPI 錫膏檢查', program: 'MB-2412-SPI', rev },
    { machine: 'RFL-01', label: '回焊爐', program: 'PROFILE-SAC305', rev: '7' },
  ]
})
const codes = ['MB-2412-PRN@C', 'MB-2412-PRN@D', 'MB-2412-SPI@C', 'MB-2412-SPI@D', 'PROFILE-SAC305@6', 'PROFILE-SAC305@7']
const records = ref([])
const pc = useTemplateRef('pc')
</script>
