<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-weigh-demo>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm text-content-secondary">模擬電子秤：</span>
      <ChptButton size="sm" is-outline icon="inventory_2" :disabled="load > 0" data-demo-weigh-box @click="place(0.08)">放上空盒</ChptButton>
      <ChptButton size="sm" is-outline icon="add" :disabled="load === 0" data-demo-weigh-fill @click="place(load + 0.5 + (Math.random() - 0.5) * 0.03)">裝入 ≈ 500 g</ChptButton>
      <ChptButton size="sm" is-outline icon="eject" :disabled="load === 0" data-demo-weigh-remove @click="place(0)">拿走</ChptButton>
      <ChptSwitch v-model="auto" class="ml-auto" label="穩定就自動記錄" />
    </div>
    <ChptWeighStation
      v-model="records"
      v-model:tare="tare"
      :reading="reading"
      label="包裝秤 PK-02 · 每袋 500 g"
      unit="kg"
      :decimals="3"
      :spec="{ lsl: 0.49, usl: 0.51, target: 0.5 }"
      :min-weight="0.02"
      :auto-capture="auto"
      @zero="log('zero（把歸零指令寫給秤）')"
      @capture="(r) => log(`capture ${r.net.toFixed(3)} ${r.status}`)"
      @reject="(net, status) => log(`reject ${net.toFixed(3)} ${status}`)"
    />
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-weigh-log>
      <li v-for="(line, i) in events" :key="i">{{ line }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：每 150ms 產生一筆讀值（沒有穩定旗標，由元件看變動判斷），放東西時先晃動再穩定 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ChptButton, ChptSwitch, ChptWeighStation } from '@/components/library'

const reading = ref(0)
const records = ref([])
const tare = ref(0)
const auto = ref(false)
const load = ref(0)
const events = ref([])
let settleUntil = 0
let timer = null

const log = (line) => (events.value = [line, ...events.value].slice(0, 6))
function place(kg) {
  load.value = Math.max(0, Math.round(kg * 1000) / 1000)
  settleUntil = Date.now() + 1200
}

onMounted(() => {
  timer = setInterval(() => {
    const settling = Date.now() < settleUntil
    const noise = settling ? (Math.random() - 0.5) * 0.06 : (Math.random() - 0.5) * 0.0008
    reading.value = Math.round((load.value + noise) * 1000) / 1000
  }, 150)
})
onBeforeUnmount(() => clearInterval(timer))
</script>
