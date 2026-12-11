<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-putaway-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptSegmented v-model="mode" :options="modes" size="sm" />
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" @click="reset">重來</ChptButton>
    </div>
    <div class="flex flex-wrap gap-2">
      <span class="w-full text-xs text-content-secondary">模擬掃描（物品 / 儲位）：</span>
      <ChptButton v-for="c in codes" :key="c" size="sm" is-outline icon="qr_code_scanner" @click="box?.scan(c)">{{ c }}</ChptButton>
    </div>
    <ChptPutaway
      :key="mode"
      ref="box"
      v-model="tasks"
      :mode="mode"
      allow-redirect
      @confirm="(t, loc, r) => log(`${t.item} → ${loc}${r ? '（改放）' : ''}`)"
      @complete="log('全部完成')"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-putaway-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：收料上架 / 備料揀貨 */
import { ref, watch } from 'vue'
import { ChptButton, ChptPutaway, ChptSegmented } from '@/components/library'

const modes = [
  { label: '上架', value: 'putaway' },
  { label: '揀貨', value: 'pick' },
]
const mode = ref('putaway')
const initial = () => [
  { id: '1', item: 'RES-0402-10K', name: '電阻 10K', qty: 5000, unit: 'pcs', location: 'R-A-03' },
  { id: '2', item: 'CAP-0603-1U', name: '電容 1µF', qty: 4000, unit: 'pcs', location: 'R-A-11' },
  { id: '3', item: 'IC-STM32F4', name: 'MCU', qty: 250, unit: 'pcs', location: 'R-C-02' },
  { id: '4', item: 'CON-USB-C', name: 'USB-C 連接器', qty: 500, unit: 'pcs', location: 'R-A-03' },
]
const tasks = ref(initial())
const codes = ['RES-0402-10K', 'CON-USB-C', 'IC-STM32F4', 'R-A-03', 'R-A-11', 'R-C-02', 'R-B-07']
const box = ref(null)
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 4))
function reset() {
  tasks.value = initial()
  history.value = []
}
watch(mode, reset)
</script>
