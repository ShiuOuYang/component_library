<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-counting-demo>
    <div class="flex flex-wrap items-center gap-2">
      <span class="w-full text-xs text-content-secondary">模擬秤盤（每顆螺絲約 12.5 g，個體差 ±1%）：</span>
      <ChptButton size="sm" is-outline icon="inventory_2" :disabled="hasBox" data-demo-counting-box @click="putBox">放上空盒（85 g）</ChptButton>
      <ChptButton size="sm" is-outline data-demo-counting-add10 @click="add(10)">+10 顆</ChptButton>
      <ChptButton size="sm" is-outline data-demo-counting-add @click="add(1)">+1 顆</ChptButton>
      <ChptButton size="sm" is-outline @click="add(25)">+25 顆</ChptButton>
      <ChptButton size="sm" is-outline @click="add(-5)">拿掉 5 顆</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="delete_sweep" @click="clearPan">清空秤盤</ChptButton>
    </div>
    <ChptCountingScale
      v-model:unit-weight="unitWeight"
      v-model:tare="tare"
      v-model:sample-size="sampleSize"
      :reading="reading"
      unit="kg"
      piece-unit="顆"
      :decimals="3"
      :target="100"
      label="M4 螺絲"
      @confirm="records.unshift($event)"
    />
    <p class="text-xs text-content-secondary">秤盤上實際 {{ pieces }} 顆（示範用；真實情況看不到）</p>
    <ul v-if="records.length" class="space-y-1 text-sm" data-demo-counting-records>
      <li v-for="rec in records.slice(0, 5)" :key="rec.at" class="tabular-nums text-content-primary">
        {{ new Date(rec.at).toLocaleTimeString('zh-TW', { hour12: false }) }} — {{ rec.count }} 顆（{{ rec.net.toFixed(3) }} kg）
      </li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：每 150ms 產生一筆讀值，放東西時先晃動再穩定 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ChptButton, ChptCountingScale } from '@/components/library'

const reading = ref(0)
const unitWeight = ref(null)
const tare = ref(0)
const sampleSize = ref(10)
const records = ref([])
const pieces = ref(0)
const hasBox = ref(false)
const weights = []
let settleUntil = 0
let timer = null

const load = () => (hasBox.value ? 0.085 : 0) + weights.reduce((a, b) => a + b, 0)
const settle = () => (settleUntil = Date.now() + 900)

function add(n) {
  if (n > 0) for (let i = 0; i < n; i++) weights.push(0.0125 * (1 + (Math.random() - 0.5) * 0.02))
  else weights.splice(Math.max(0, weights.length + n))
  pieces.value = weights.length
  settle()
}
function putBox() {
  hasBox.value = true
  settle()
}
function clearPan() {
  weights.length = 0
  pieces.value = 0
  hasBox.value = false
  settle()
}

onMounted(() => {
  timer = setInterval(() => {
    const settling = Date.now() < settleUntil
    const noise = settling ? (Math.random() - 0.5) * 0.04 : (Math.random() - 0.5) * 0.0008
    reading.value = Math.round((load() + noise) * 1000) / 1000
  }, 150)
})
onBeforeUnmount(() => clearInterval(timer))
</script>
