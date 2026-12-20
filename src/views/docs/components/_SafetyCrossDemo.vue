<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-scx-demo>
    <p class="text-xs text-content-secondary">組裝課每天下班前在看板平板上記錄當日最嚴重的安全事件。點選某一天選擇等級並儲存，看十字格顏色與無災害天數的變化；可切換到上個月查看。</p>
    <ChptSafetyCross v-model="days" :goal="365" since="2025-06-01" title="組裝課安全十字" />
  </div>
</template>

<script setup>
/* 文件示範：安全十字 */
import { ref } from 'vue'
import { ChptSafetyCross } from '@/components/library'

const DAY = 86_400_000
const pad = (n) => String(n).padStart(2, '0')
const ymd = (ms) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const now = Date.now()
const days = ref([])
for (let i = 45; i >= 1; i--) {
  const date = ymd(now - i * DAY)
  const level = i === 40 ? 'lostTime' : i === 18 ? 'recordable' : i === 9 || i === 27 ? 'nearMiss' : i === 4 ? 'firstAid' : i === 2 ? null : 'safe'
  if (level) days.value.push({ date, level, ...(level === 'lostTime' ? { note: '堆高機倒車撞傷腳踝' } : level === 'recordable' ? { note: '搬運時手指夾傷就醫' } : {}) })
}
</script>
