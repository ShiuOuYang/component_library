<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-scan-listener-demo>
    <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <ChptSwitch v-model="on" label="接收掃描" />
      <span class="text-content-secondary">只收工單號（WO- 開頭）</span>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="qr_code_scanner" @click="simulate('WO-2611-0042')">模擬掃描 WO-2611-0042</ChptButton>
      <ChptButton size="sm" is-outline icon="qr_code_scanner" @click="simulate('LOT-88123')">模擬掃描 LOT-88123（格式不符）</ChptButton>
      <ChptButton size="sm" is-outline icon="keyboard" @click="simulate('WO-1', 150)">模擬手打 WO-1（太慢，不算）</ChptButton>
    </div>
    <div class="rounded-md bg-surface-primary p-3">
      <p class="text-sm text-content-secondary">目前工單</p>
      <p class="font-mono text-2xl font-bold text-content-primary" data-scan-listener-current>{{ current || '—' }}</p>
      <p class="mt-1 text-xs text-content-tertiary">{{ note }}</p>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：頁面上沒有輸入框，用按鈕模擬掃描槍（每個字 8ms）；真的掃描槍直接掃也收得到 */
import { ref } from 'vue'
import { ChptButton, ChptSwitch, useScanListener, announce } from '@/components/library'

const on = ref(true)
const current = ref('')
const note = ref('拿掃描槍直接掃（焦點不用在任何欄位），或按上面的模擬按鈕。')

useScanListener({
  enabled: on,
  pattern: /^WO-\d{4}-\d{4}$/,
  onScan(code) {
    current.value = code
    note.value = `${new Date().toTimeString().slice(0, 8)} 收到掃描`
    announce(`已切換到工單 ${code}`)
  },
})

function simulate(text, gap = 8) {
  // 焦點移到 body，模擬「沒有點任何欄位」
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  const send = (key) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  const chars = [...text]
  let i = 0
  const step = () => {
    if (i < chars.length) {
      send(chars[i++])
      setTimeout(step, gap)
    } else {
      send('Enter')
      if (gap > 40) note.value = '手打的速度不會被當成掃描；Enter 照常作用'
    }
  }
  step()
}
</script>
