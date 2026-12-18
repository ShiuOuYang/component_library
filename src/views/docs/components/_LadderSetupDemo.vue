<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ld-demo>
    <p class="text-xs text-content-secondary">4 m 延伸梯要上 2.8 m 的夾層。試著把底距改成 0.5 m 或 1.6 m 看角度判定，再把五項現場確認打勾後記錄。</p>
    <div class="flex flex-wrap gap-2">
      <ChptButton size="sm" color="secondary" @click="ld?.setMeasure({ length: 4, base: 1, landing: 2.8 })">帶入 4 m 梯、底距 1 m</ChptButton>
    </div>
    <ChptLadderSetup ref="ld" v-model="checks" operator="工務 李師傅" title="高處作業梯子點檢" />
  </div>
</template>

<script setup>
/* 文件示範：梯子架設角度 */
import { ref } from 'vue'
import { ChptButton, ChptLadderSetup } from '@/components/library'

const now = Date.now()
const ld = ref(null)
const all = { feet: true, secured: true, condition: true, ground: true, clear: true }
const checks = ref([
  { id: 'LD-D-001', location: 'A 棟屋頂檢修口', at: now - 26 * 3_600_000, length: 5, base: 1.25, landing: 3.8, extension: 1.04, angle: 75.5, items: all, pass: true, issues: [], by: '工務 李師傅' },
  { id: 'LD-D-002', location: '倉庫 3 號貨架', at: now - 3 * 3_600_000, length: 3, base: 1.2, angle: 66.4, items: { ...all, secured: false }, pass: false, issues: ['tooShallow', 'secured'], by: '倉管 王' },
])
</script>
