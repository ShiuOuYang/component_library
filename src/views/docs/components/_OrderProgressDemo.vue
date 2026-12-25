<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-order-progress-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" icon="add" data-demo-good @click="produce(1)">良品 +1</ChptButton>
      <ChptButton size="sm" icon="add" is-outline data-demo-good10 @click="produce(10)">良品 +10</ChptButton>
      <ChptButton size="sm" icon="remove_circle" color="danger" is-outline data-demo-ng @click="ng++">不良 +1</ChptButton>
      <ChptSwitch v-model="running" label="模擬生產（每秒 2 個）" />
      <ChptButton size="sm" icon="restart_alt" is-outline @click="reset">重設</ChptButton>
    </div>
    <div class="grid gap-4 grid-cols-1 lg:grid-cols-2">
      <ChptOrderProgress
        ref="order"
        title="WO-2612-0451"
        subtitle="外殼 A 款 · 射出機 IM-03"
        unit="pcs"
        :target="500"
        :good="good"
        :ng="ng"
        :plan-rate="120"
        :started-at="startedAt"
        :due-at="dueAt"
        @complete="log('complete')"
        @status="(s) => log(`status ${s}`)"
      />
      <ChptOrderProgress
        title="WO-2612-0452"
        subtitle="速率由後端提供（rate）"
        unit="箱"
        :target="80"
        :good="62"
        :ng="0"
        :rate="9"
        :due-at="tightDue"
        :show-ng="false"
      />
    </div>
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-order-log>
      <li v-for="(line, i) in events" :key="i">{{ line }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：按鈕加數量或開啟模擬生產；速率由數量變化自動計算，停下來時會往下掉 */
import { onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { ChptButton, ChptOrderProgress, ChptSwitch } from '@/components/library'

const HOUR = 3600_000
const good = ref(312)
const ng = ref(5)
const startedAt = ref(Date.now() - 2.75 * HOUR)
const dueAt = ref(Date.now() + 2 * HOUR)
const tightDue = Date.now() + 1.5 * HOUR
const running = ref(false)
const events = ref([])
const order = useTemplateRef('order')
let timer = null

function log(line) {
  events.value = [line, ...events.value].slice(0, 5)
}

function produce(n) {
  good.value = Math.min(500, good.value + n)
}

function reset() {
  good.value = 312
  ng.value = 5
  order.value?.resetRate()
  log('reset')
}

watch(running, (on) => {
  clearInterval(timer)
  if (on) timer = setInterval(() => produce(2), 1000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>
