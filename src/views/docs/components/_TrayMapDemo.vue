<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-tray-demo>
    <div class="flex flex-wrap gap-2">
      <span class="w-full text-xs text-content-secondary">JEDEC 托盤 5 × 10（右下角兩格缺）。點格子、Shift + 點擊選一整塊，或用方向鍵與數字鍵；也可以模擬測試機一顆一顆放：</span>
      <ChptButton size="sm" is-outline icon="add_task" data-demo-tray-pass @click="place('pass')">放一顆 PASS</ChptButton>
      <ChptButton size="sm" is-outline color="danger" icon="cancel" @click="place('fail')">放一顆 FAIL</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="fast_forward" @click="placeMany(12)">連放 12 顆</ChptButton>
    </div>
    <ChptTrayMap
      ref="tray"
      v-model="marks"
      :rows="5"
      :cols="10"
      :statuses="statuses"
      :missing="['E9', 'E10']"
      order="serpentine"
      show-next
      @full="log('整盤放滿，換下一盤')"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-tray-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：測試分 BIN 放托盤 */
import { ref } from 'vue'
import { ChptButton, ChptTrayMap } from '@/components/library'

const statuses = [
  { value: 'pass', label: 'PASS', short: 'P', tone: 'success' },
  { value: 'fail', label: 'FAIL', short: 'F', tone: 'danger' },
  { value: 'retest', label: '重測', tone: 'warning' },
  { value: 'empty', label: '空穴', short: '—', tone: 'neutral' },
]
const tray = ref(null)
const marks = ref({ A1: 'pass', A2: 'pass', A3: 'fail', A4: 'pass' })
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 4))
function place(value) {
  const at = tray.value?.markNext(value)
  if (at) log(`${value.toUpperCase()} → ${at}`)
}
function placeMany(n) {
  for (let i = 0; i < n; i++) place(Math.random() < 0.85 ? 'pass' : 'fail')
}
</script>
